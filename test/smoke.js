// Headless smoke test: launches the real Electron app, drives it over CDP and captures screenshots.
const path = require('path');
const puppeteer = require('/tmp/harness/node_modules/puppeteer-core');

const SHOT_DIR = process.env.SHOT_DIR || path.join(__dirname, '..', 'screenshots');
const BASE = process.env.API_BASE || 'http://127.0.0.1:7717';

async function main() {
  const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null });
  const pages = await browser.pages();
  const page = pages.find((p) => !p.url().startsWith('devtools://'));
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.bringToFront();
  await page.setViewport({ width: 1500, height: 940 });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('[data-testid="dashboard"]', { timeout: 20000 });
  console.log('dashboard loaded');
  await new Promise((r) => setTimeout(r, 800));
  await page.screenshot({ path: path.join(SHOT_DIR, '01-dashboard-ar.png') });
  console.log('errors:', JSON.stringify(errors, null, 1));
  browser.disconnect();
}
main().catch((e) => { console.error('FAIL', e); process.exit(1); });
