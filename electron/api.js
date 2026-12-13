'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const svc = require('./service');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json'
};

let server = null;
let boundPort = 0;
let onMutate = () => {};

function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'cache-control': 'no-store'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}

function auth(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  return svc.driverByToken(token);
}

function serveStatic(res, urlPath) {
  const root = path.join(__dirname, '..', 'driver-app', 'dist');
  let rel = urlPath.replace(/^\/driver\/?/, '');
  if (!rel || rel === '') rel = 'index.html';
  const file = path.join(root, rel);
  if (!file.startsWith(root)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) {
      // SPA fallback
      fs.readFile(path.join(root, 'index.html'), (e2, idx) => {
        if (e2) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('driver app bundle not built'); }
        res.writeHead(200, { 'content-type': MIME['.html'] });
        res.end(idx);
      });
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
}

async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  if (req.method === 'OPTIONS') return send(res, 204, {});

  if (p === '/api/health') {
    const s = svc.settings();
    return send(res, 200, {
      ok: true, app: 'Masar Delivery', version: require('../package.json').version,
      company: s.company_name, company_en: s.company_name_en, port: boundPort,
      server_time: svc.nowLocal()
    });
  }

  if (p === '/api/driver/login' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      return send(res, 200, { ok: true, ...svc.driverLogin(body.code, body.pin) });
    } catch (e) { return send(res, 401, { ok: false, error: e.message }); }
  }

  if (p === '/api/driver/logout' && req.method === 'POST') {
    const h = (req.headers.authorization || '').replace('Bearer ', '');
    svc.driverLogout(h);
    return send(res, 200, { ok: true });
  }

  if (p.startsWith('/api/driver/')) {
    const driver = auth(req);
    if (!driver) return send(res, 401, { ok: false, error: 'الجلسة انتهت، سجّل الدخول تاني / session expired' });

    try {
      if (p === '/api/driver/me') return send(res, 200, { ok: true, driver });
      if (p === '/api/driver/orders') return send(res, 200, { ok: true, ...svc.driverOrders(driver.id) });
      if (p === '/api/driver/summary') return send(res, 200, { ok: true, ...svc.driverSummary(driver.id) });

      const m = p.match(/^\/api\/driver\/orders\/(\d+)\/status$/);
      if (m && req.method === 'POST') {
        const body = await readBody(req);
        const status = body.status;
        if (!['out_for_delivery', 'delivered', 'failed'].includes(status)) {
          return send(res, 400, { ok: false, error: 'حالة غير مسموحة / status not allowed' });
        }
        const result = svc.orderSetStatus(Number(m[1]), status, {
          collected_amount: body.collected_amount, fail_reason: body.fail_reason, actor: 'driver'
        });
        onMutate('driver');
        return send(res, 200, { ok: true, ...result });
      }
      return send(res, 404, { ok: false, error: 'not found' });
    } catch (e) {
      return send(res, 400, { ok: false, error: e.message });
    }
  }

  if (p === '/driver' || p.startsWith('/driver/')) return serveStatic(res, p);

  if (p === '/' ) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end('<html><body style="font-family:sans-serif;padding:40px"><h2>Masar Delivery API</h2><p>هذا سيرفر تطبيق المندوب. <a href="/driver/">افتح تطبيق المندوب</a></p></body></html>');
  }

  return send(res, 404, { ok: false, error: 'not found' });
}

function start(preferredPort, mutateCb) {
  onMutate = mutateCb || (() => {});
  return new Promise((resolve, reject) => {
    let port = Number(preferredPort) || 7717;
    let attempts = 0;
    const tryListen = () => {
      server = http.createServer((req, res) => { handler(req, res).catch(e => send(res, 500, { ok: false, error: e.message })); });
      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE' && attempts < 8) { attempts++; port++; tryListen(); }
        else reject(err);
      });
      server.listen(port, '0.0.0.0', () => { boundPort = port; resolve({ port }); });
    };
    tryListen();
  });
}

function stop() { if (server) { server.close(); server = null; } }
function port() { return boundPort; }

module.exports = { start, stop, port };
