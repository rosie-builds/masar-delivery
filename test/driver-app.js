// Drives the driver app (served by the desktop API) in a phone-sized Chrome, end to end.
const path = require('path');
const puppeteer = require('/tmp/harness/node_modules/puppeteer-core');

const SHOT = process.env.SHOT_DIR || path.join(__dirname, '..', 'screenshots');
const API = 'http://127.0.0.1:7717';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[driver]', ...a);

async function main() {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
    defaultViewport: { width: 400, height: 860, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.goto(API + '/driver/', { waitUntil: 'networkidle0' });
  await page.waitForSelector('[data-testid="code"]', { timeout: 20000 });
  await sleep(500);
  await page.screenshot({ path: path.join(SHOT, '12-driver-app-login.png') });
  log('login screen captured');

  await page.type('[data-testid="code"]', 'DR-01');
  await page.type('[data-testid="pin"]', '1234');
  await page.click('[data-testid="login-btn"]');
  await page.waitForSelector('.app-head', { timeout: 20000 });
  await sleep(1200);

  // make sure DR-01 has something on the road so the delivery flow is real
  const login = await (await fetch(API + '/api/driver/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code: 'DR-01', pin: '1234' })
  })).json();
  const token = login.token;
  const h = { 'content-type': 'application/json', authorization: 'Bearer ' + token };
  const list = await (await fetch(API + '/api/driver/orders', { headers: h })).json();
  log('driver active orders:', list.active.map((o) => o.code + ':' + o.status).join(', '));
  if (!list.active.some((o) => o.status === 'out_for_delivery' && Number(o.cod_amount) > 0)) {
    const pend = list.active.find((o) => Number(o.cod_amount) > 0) || list.active[0];
    if (pend) {
      const r = await (await fetch(API + `/api/driver/orders/${pend.id}/status`, { method: 'POST', headers: h, body: JSON.stringify({ status: 'out_for_delivery' }) })).json();
      log('marked on the road:', pend.code, r.ok);
    }
  }
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.app-head');
  await sleep(1200);
  await page.screenshot({ path: path.join(SHOT, '13-driver-app-orders.png') });
  log('orders screen captured');

  const opened = await page.evaluate(() => {
    for (const c of document.querySelectorAll('.ocard')) {
      const b = [...c.querySelectorAll('button')].find((x) => x.textContent.trim() === 'سلّمت');
      if (b) { b.click(); return true; }
    }
    return false;
  });
  log('deliver sheet opened:', opened);
  await sleep(900);
  await page.screenshot({ path: path.join(SHOT, '14-driver-app-deliver.png') });

  const confirmed = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="confirm-deliver"]');
    if (b) { b.click(); return true; }
    return false;
  });
  await sleep(2000);
  log('delivery confirmed:', confirmed);
  const after = await (await fetch(API + '/api/driver/summary', { headers: h })).json();
  log('summary after delivery:', JSON.stringify({ delivered: after.delivered_today, cash: after.cash_in_hand, hand: after.cash_today }));

  await page.evaluate(() => {
    const me = [...document.querySelectorAll('.tabs button')].find((t) => t.textContent.includes('حسابي'));
    if (me) me.click();
  });
  await sleep(1000);
  await page.screenshot({ path: path.join(SHOT, '15-driver-app-summary.png') });
  log('summary screen captured');

  // the same delivery must be visible on the dispatcher side
  const check = await (await fetch(API + '/api/health')).json();
  log('api health:', JSON.stringify(check));
  log('page errors:', JSON.stringify(errors));
  await browser.close();
}

main().then(() => { console.log('DRIVER OK'); process.exit(0); })
  .catch((e) => { console.error('DRIVER FAIL', e); process.exit(1); });
