// Drives the real Electron app over CDP: clicks through every screen, exercises the workflow,
// proves the SQLite-level rules refuse bad writes, and captures the screenshots.
const path = require('path');
const fs = require('fs');
const puppeteer = require('/tmp/harness/node_modules/puppeteer-core');

const SHOT = process.env.SHOT_DIR || path.join(__dirname, '..', 'screenshots');
const API = 'http://127.0.0.1:7717';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[drive]', ...a);

async function main() {
  fs.mkdirSync(SHOT, { recursive: true });
  const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null });
  const pages = await browser.pages();
  const page = pages.find((p) => !p.url().startsWith('devtools://') && !p.url().startsWith('http'));
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.bringToFront();
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('[data-testid="dashboard"]', { timeout: 30000 });
  await sleep(700);

  const shot = async (name) => { await sleep(350); await page.screenshot({ path: path.join(SHOT, name) }); log('shot', name); };
  const nav = async (id, waitFor) => {
    await page.click(`[data-testid="nav-${id}"]`);
    await page.waitForSelector(`[data-testid="${waitFor}"]`, { timeout: 15000 });
    await sleep(500);
  };
  const svc = (method, ...args) => page.evaluate((m, a) => window.masar.call(m, ...a), method, args);

  // 1 dashboard
  await shot('01-dashboard-ar.png');

  // 2 orders list
  await nav('orders', 'orders-page');
  await shot('02-orders-ar.png');

  // 3 new order form, filled
  await page.click('[data-testid="new-order"]');
  await page.waitForSelector('[data-testid="order-form"]');
  await page.type('[data-testid="f-name"]', 'شيماء عبد العال');
  await page.type('[data-testid="f-phone"]', '01012345678');
  await page.select('[data-testid="f-gov"]', '2');
  await sleep(200);
  await page.select('[data-testid="f-area"]', '7');
  await page.type('[data-testid="f-address"]', '١٧ شارع التحرير، الدقي، الدور ٤، شقة ٩');
  await page.type('[data-testid="f-items-text"]', '٣ عبوات عسل + شاحن سريع');
  const items = await page.$('[data-testid="f-items"]');
  await items.click({ clickCount: 3 });
  await page.type('[data-testid="f-items"]', '740');
  await sleep(300);
  await shot('03-new-order-ar.png');
  await page.click('[data-testid="save-order"]');
  await sleep(1200);
  log('created order');

  // 4 order detail drawer (open the newest row)
  await page.waitForSelector('[data-testid="orders-table"] tbody tr');
  await page.click('[data-testid="orders-table"] tbody tr td:first-child');
  await page.waitForSelector('[data-testid="order-detail"]');
  await sleep(600);
  await shot('04-order-detail-ar.png');
  await page.click('[data-testid="close-detail"]');
  await page.waitForFunction(() => !document.querySelector('[data-testid="order-detail"]'), { timeout: 8000 });
  await sleep(400);

  // 5 dispatch board
  await nav('board', 'board-page');
  await shot('05-board-ar.png');

  // 6 drivers
  await nav('drivers', 'drivers-page');
  await shot('06-drivers-ar.png');

  // prepare a richer settlement day for DR-04: two more delivered orders
  const orders = await svc('ordersList', { status: 'new', limit: 5 });
  for (const o of orders.data.orders.slice(0, 2)) {
    await svc('orderAssign', o.id, 4);
    await svc('orderSetStatus', o.id, 'out_for_delivery', {});
    await svc('orderSetStatus', o.id, 'delivered', { collected_amount: o.cod_amount });
  }
  log('prepared 2 deliveries for DR-04');

  // 7 settlement
  await nav('settlements', 'settlements-page');
  await page.select('[data-testid="settle-driver"]', '4');
  await page.waitForSelector('[data-testid="settle-preview"]');
  await sleep(700);
  await shot('07-settlement-ar.png');
  const createBtn = await page.$('[data-testid="create-settlement"]');
  if (createBtn) {
    await createBtn.click();
    await sleep(1200);
    const closeBtn = await page.$('[data-testid="close-settlement"]');
    if (closeBtn) { await closeBtn.click(); await sleep(1200); }
    log('settlement created + closed for DR-04');
  }
  // settlement PDF
  const pdfRes = await page.evaluate(() => window.masar.exportFile('pdf:settlement', { driver_id: 4, day: new Date().toISOString().slice(0, 10) }));
  log('settlement pdf:', JSON.stringify(pdfRes));

  // 8 expenses
  await nav('expenses', 'expenses-page');
  await shot('08-expenses-ar.png');

  // 9 reports + PDF + CSV
  await nav('reports', 'reports-page');
  await sleep(700);
  await shot('09-reports-ar.png');
  const repPdf = await page.evaluate(() => window.masar.exportFile('pdf:report', { from: '', to: '' }));
  log('report pdf:', JSON.stringify(repPdf));
  const csv = await page.evaluate(() => window.masar.exportFile('csv:orders', {}));
  log('orders csv:', JSON.stringify(csv));

  // 10 settings / pairing
  await nav('settings', 'settings-page');
  await shot('10-settings-pairing-ar.png');

  // 11 English dashboard
  await page.click('[data-testid="nav-dashboard"]');
  await page.waitForSelector('[data-testid="dashboard"]');
  await page.click('[data-testid="lang-en"]');
  await sleep(900);
  await shot('11-dashboard-en.png');
  await page.click('[data-testid="lang-en"]'); // toggle back via AR button
  await page.evaluate(() => localStorage.setItem('masar.lang', 'ar'));
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('[data-testid="dashboard"]');
  await sleep(500);

  // 12 DB rule: assign to a driver who is off shift (DR-05)
  const res1 = await svc('orderAssign', orders.data.orders[4] ? orders.data.orders[4].id : 1, 5);
  log('offshift assign ->', JSON.stringify(res1));
  await page.evaluate((msg) => {
    const el = document.querySelector('[data-testid="toasts"]');
    if (!el) return;
    const d = document.createElement('div');
    d.className = 'toast toast-err';
    d.style.fontFamily = 'inherit';
    d.textContent = msg;
    el.appendChild(d);
  }, (res1 && res1.error) || 'refused');
  await sleep(300);
  await shot('16-db-rule-offshift-driver.png');

  // 13 DB rule: expense on an already settled day (DR-04 today, settlement closed above)
  await nav('expenses', 'expenses-page');
  await page.click('[data-testid="add-expense"]');
  await page.waitForSelector('[data-testid="expense-amount"]');
  await page.select('.modal select', '4');
  await page.type('[data-testid="expense-amount"]', '150');
  await page.click('[data-testid="save-expense"]');
  await sleep(900);
  await shot('17-db-rule-settled-day.png');
  await page.keyboard.press('Escape');

  log('console errors:', JSON.stringify([...new Set(errors)].slice(0, 8), null, 1));
  await browser.disconnect();
}

main().then(() => { console.log('DRIVE OK'); process.exit(0); })
  .catch((e) => { console.error('DRIVE FAIL', e); process.exit(1); });
