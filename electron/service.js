'use strict';
const crypto = require('node:crypto');
const db = require('./db');

function pad(n) { return String(n).padStart(2, '0'); }
function nowLocal() {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
    pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}
function todayLocal() { return nowLocal().slice(0, 10); }
function dayStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function addDays(day, n) {
  const d = new Date(day + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return dayStr(d);
}
function num(v, def = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}
function money(v) { return Math.round(num(v) * 100) / 100; }

const ORDER_SELECT = `
  SELECT o.*,
         g.name_ar AS gov_ar, g.name_en AS gov_en,
         a.name_ar AS area_ar, a.name_en AS area_en,
         d.name AS driver_name, d.name_en AS driver_name_en, d.phone AS driver_phone, d.code AS driver_code,
         ROUND(o.items_total + o.delivery_fee, 2) AS total_due
  FROM orders o
  LEFT JOIN governorates g ON g.id = o.gov_id
  LEFT JOIN areas a ON a.id = o.area_id
  LEFT JOIN drivers d ON d.id = o.driver_id
`;

/* ------------------------------------------------------------------ meta */

function settings() {
  const rows = db.all('SELECT key, value FROM settings');
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}
function saveSettings(patch) {
  db.tx(() => {
    for (const [k, v] of Object.entries(patch || {})) {
      db.run('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [k, String(v)]);
    }
  });
  return settings();
}
function meta() {
  return {
    settings: settings(),
    governorates: db.all('SELECT * FROM governorates ORDER BY sort'),
    areas: db.all('SELECT * FROM areas ORDER BY name_ar'),
    drivers: db.all('SELECT * FROM drivers ORDER BY id')
  };
}

/* -------------------------------------------------------------- dashboard */

function dashboard(day) {
  const today = day || todayLocal();
  const k = db.one(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_orders,
      SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) AS assigned,
      SUM(CASE WHEN status = 'out_for_delivery' THEN 1 ELSE 0 END) AS on_road,
      SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
      IFNULL(SUM(CASE WHEN status = 'delivered' THEN collected_amount ELSE 0 END),0) AS cod_today,
      IFNULL(SUM(CASE WHEN status = 'delivered' THEN delivery_fee ELSE 0 END),0) AS fees_today
    FROM orders WHERE date(created_at) = ?`, [today]);

  const open = db.one(`
    SELECT COUNT(*) AS open_orders,
           IFNULL(SUM(CASE WHEN status IN ('assigned','out_for_delivery') THEN cod_amount ELSE 0 END),0) AS cash_on_road
    FROM orders WHERE status IN ('new','assigned','out_for_delivery')`);

  const drivers = db.all(`
    SELECT d.id, d.code, d.name, d.name_en, d.phone, d.status, d.vehicle,
           g.name_ar AS gov_ar, g.name_en AS gov_en,
           IFNULL(SUM(CASE WHEN o.status IN ('assigned','out_for_delivery') THEN 1 ELSE 0 END),0) AS active_orders,
           IFNULL(SUM(CASE WHEN o.status = 'delivered' AND date(o.delivered_at) = ? THEN o.collected_amount ELSE 0 END),0) AS cash_today,
           IFNULL(SUM(CASE WHEN o.status = 'delivered' AND date(o.delivered_at) = ? THEN 1 ELSE 0 END),0) AS delivered_today
    FROM drivers d
    LEFT JOIN governorates g ON g.id = d.gov_id
    LEFT JOIN orders o ON o.driver_id = d.id
    GROUP BY d.id ORDER BY d.status DESC, d.id`, [today, today]);

  const series = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(today, -i);
    const row = db.one(`
      SELECT (SELECT COUNT(*) FROM orders WHERE date(created_at) = ?) AS created,
             (SELECT COUNT(*) FROM orders WHERE status='delivered' AND date(delivered_at) = ?) AS delivered,
             (SELECT IFNULL(SUM(collected_amount),0) FROM orders WHERE status='delivered' AND date(delivered_at) = ?) AS cod`, [d, d, d]);
    series.push({ day: d, created: row.created, delivered: row.delivered, cod: row.cod });
  }

  const areas = db.all(`
    SELECT g.name_ar AS gov_ar, g.name_en AS gov_en, COUNT(*) AS orders,
           IFNULL(SUM(CASE WHEN o.status='delivered' THEN o.collected_amount ELSE 0 END),0) AS cod
    FROM orders o JOIN governorates g ON g.id = o.gov_id
    WHERE date(o.created_at) = ?
    GROUP BY g.id ORDER BY orders DESC LIMIT 6`, [today]);

  const avg = db.one(`
    SELECT AVG((julianday(delivered_at) - julianday(created_at)) * 1440.0) AS minutes
    FROM orders WHERE status='delivered' AND delivered_at IS NOT NULL AND date(delivered_at) = ?
      AND julianday(delivered_at) >= julianday(created_at)`, [today]);

  const recent = db.all(ORDER_SELECT + ` ORDER BY o.created_at DESC LIMIT 8`);

  const feed = db.all(`
    SELECT e.*, o.code AS order_code, o.customer_name
    FROM order_events e JOIN orders o ON o.id = e.order_id
    ORDER BY e.created_at DESC, e.id DESC LIMIT 10`);

  const unassigned = db.all(ORDER_SELECT + ` WHERE o.status = 'new' ORDER BY o.priority DESC, o.created_at ASC LIMIT 8`);

  return {
    day: today, kpi: k, open, drivers, series, areas, recent, feed, unassigned,
    avg_minutes: avg && avg.minutes ? Math.round(avg.minutes) : 0
  };
}

/* ----------------------------------------------------------------- orders */

function ordersList(f) {
  f = f || {};
  const where = [];
  const params = [];
  if (f.status && f.status !== 'all') {
    if (Array.isArray(f.status)) { where.push(`o.status IN (${f.status.map(() => '?').join(',')})`); params.push(...f.status); }
    else { where.push('o.status = ?'); params.push(f.status); }
  }
  if (f.driver_id) { where.push('o.driver_id = ?'); params.push(num(f.driver_id)); }
  if (f.gov_id) { where.push('o.gov_id = ?'); params.push(num(f.gov_id)); }
  if (f.source && f.source !== 'all') { where.push('o.source = ?'); params.push(f.source); }
  if (f.day) { where.push('date(o.created_at) = ?'); params.push(f.day); }
  if (f.from) { where.push('date(o.created_at) >= ?'); params.push(f.from); }
  if (f.to) { where.push('date(o.created_at) <= ?'); params.push(f.to); }
  if (f.q) {
    where.push('(o.code LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ? OR o.address LIKE ?)');
    const like = '%' + f.q + '%';
    params.push(like, like, like, like);
  }
  if (f.unsettled) where.push("o.status = 'delivered' AND o.settlement_id IS NULL");
  const sql = ORDER_SELECT + (where.length ? ' WHERE ' + where.join(' AND ') : '') +
    ` ORDER BY CASE o.status WHEN 'new' THEN 0 WHEN 'out_for_delivery' THEN 1 WHEN 'assigned' THEN 2 ELSE 3 END, o.created_at DESC LIMIT ?`;
  params.push(num(f.limit, 200));
  const rows = db.all(sql, params);
  const counts = db.all('SELECT status, COUNT(*) AS n FROM orders GROUP BY status');
  return { orders: rows, counts: Object.fromEntries(counts.map(c => [c.status, c.n])) };
}

function orderGet(id) {
  const order = db.one(ORDER_SELECT + ' WHERE o.id = ?', [num(id)]);
  if (!order) throw new Error('الأوردر غير موجود / order not found');
  const events = db.all('SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at, id', [num(id)]);
  return { order, events };
}

function nextCode() {
  const row = db.one("SELECT code FROM orders WHERE code LIKE 'ORD-%' ORDER BY CAST(SUBSTR(code,5) AS INTEGER) DESC LIMIT 1");
  const n = row ? parseInt(row.code.slice(4), 10) : 1000;
  return 'ORD-' + (n + 1);
}

function orderCreate(data) {
  const d = data || {};
  if (!d.customer_name || !String(d.customer_name).trim()) throw new Error('اسم العميل مطلوب / customer name is required');
  if (!d.customer_phone || !String(d.customer_phone).trim()) throw new Error('رقم التليفون مطلوب / phone is required');
  if (!d.gov_id) throw new Error('المحافظة مطلوبة / governorate is required');
  if (!d.address || !String(d.address).trim()) throw new Error('العنوان مطلوب / address is required');

  const items = money(d.items_total);
  const fee = money(d.delivery_fee);
  const prepaid = d.payment_method === 'prepaid';
  const cod = prepaid ? 0 : money(items + fee);
  const code = nextCode();
  const driverId = d.driver_id ? num(d.driver_id) : null;
  const status = driverId ? 'assigned' : 'new';

  const id = db.tx(() => {
    const r = db.run(`INSERT INTO orders (code,source,status,customer_name,customer_phone,gov_id,area_id,address,notes,items_text,items_total,delivery_fee,payment_method,cod_amount,driver_id,priority,created_at,assigned_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
      code, d.source || 'manual', status, String(d.customer_name).trim(), String(d.customer_phone).trim(),
      num(d.gov_id), d.area_id ? num(d.area_id) : null, String(d.address).trim(), d.notes || null,
      d.items_text || null, items, fee, prepaid ? 'prepaid' : 'cod', cod, driverId, num(d.priority), nowLocal(),
      driverId ? nowLocal() : null
    ]);
    db.run('INSERT INTO order_events (order_id,type,note,actor) VALUES (?,?,?,?)', [r.id, 'new', 'استلام أوردر (' + (d.source || 'manual') + ')', 'dispatcher']);
    if (driverId) db.run('INSERT INTO order_events (order_id,type,note,actor) VALUES (?,?,?,?)', [r.id, 'assigned', 'توزيع على مندوب', 'dispatcher']);
    return r.id;
  });
  return orderGet(id);
}

function orderAssign(id, driverId) {
  const o = db.one('SELECT * FROM orders WHERE id = ?', [num(id)]);
  if (!o) throw new Error('الأوردر غير موجود / order not found');
  db.tx(() => {
    db.run('UPDATE orders SET driver_id = ?, status = ?, assigned_at = ? WHERE id = ?',
      [num(driverId), o.status === 'new' ? 'assigned' : o.status, nowLocal(), num(id)]);
    db.run('INSERT INTO order_events (order_id,type,note,actor) VALUES (?,?,?,?)', [num(id), 'assigned', 'توزيع على مندوب', 'dispatcher']);
  });
  return orderGet(id);
}

function orderSetStatus(id, status, extra) {
  extra = extra || {};
  const o = db.one('SELECT * FROM orders WHERE id = ?', [num(id)]);
  if (!o) throw new Error('الأوردر غير موجود / order not found');
  const ts = nowLocal();
  const sets = ['status = ?'];
  const params = [status];
  if (status === 'out_for_delivery') { sets.push('picked_at = ?'); params.push(ts); }
  if (status === 'delivered') {
    const collected = extra.collected_amount != null ? money(extra.collected_amount) : money(o.cod_amount);
    sets.push('delivered_at = ?', 'collected_amount = ?');
    params.push(ts, collected);
  }
  if (status === 'failed') { sets.push('failed_at = ?', 'fail_reason = ?'); params.push(ts, extra.fail_reason || 'غير محدد'); }
  if (extra.driver_id) { sets.push('driver_id = ?'); params.push(num(extra.driver_id)); }
  params.push(num(id));
  db.tx(() => {
    db.run('UPDATE orders SET ' + sets.join(', ') + ' WHERE id = ?', params);
    const note = status === 'delivered'
      ? 'تم التسليم وتحصيل ' + money(extra.collected_amount != null ? extra.collected_amount : o.cod_amount) + ' ج.م'
      : status === 'failed' ? (extra.fail_reason || 'فشل التسليم')
      : status === 'out_for_delivery' ? 'المندوب استلم الشحنة' : status;
    db.run('INSERT INTO order_events (order_id,type,note,actor) VALUES (?,?,?,?)',
      [num(id), status, note, extra.actor || 'dispatcher']);
  });
  return orderGet(id);
}

/* ---------------------------------------------------------------- drivers */

function driversList() {
  const today = todayLocal();
  return db.all(`
    SELECT d.*, g.name_ar AS gov_ar, g.name_en AS gov_en, a.name_ar AS area_ar, a.name_en AS area_en,
      (SELECT COUNT(*) FROM orders o WHERE o.driver_id = d.id AND o.status IN ('assigned','out_for_delivery')) AS active_orders,
      (SELECT COUNT(*) FROM orders o WHERE o.driver_id = d.id AND o.status='delivered' AND date(o.delivered_at)=?) AS delivered_today,
      (SELECT IFNULL(SUM(o.collected_amount),0) FROM orders o WHERE o.driver_id = d.id AND o.status='delivered' AND date(o.delivered_at)=?) AS cash_today,
      (SELECT IFNULL(SUM(o.collected_amount),0) FROM orders o WHERE o.driver_id = d.id AND o.status='delivered' AND o.settlement_id IS NULL) AS cash_in_hand
    FROM drivers d
    LEFT JOIN governorates g ON g.id = d.gov_id
    LEFT JOIN areas a ON a.id = d.area_id
    ORDER BY d.status DESC, d.id`, [today, today]);
}

function driverSave(d) {
  d = d || {};
  if (!d.name || !String(d.name).trim()) throw new Error('اسم المندوب مطلوب / driver name is required');
  if (!d.phone || !String(d.phone).trim()) throw new Error('رقم المندوب مطلوب / driver phone is required');
  if (d.id) {
    db.run(`UPDATE drivers SET name=?, name_en=?, phone=?, vehicle=?, gov_id=?, area_id=?, commission_rate=?, pin=? WHERE id=?`,
      [d.name, d.name_en || null, d.phone, d.vehicle || 'motorcycle', d.gov_id ? num(d.gov_id) : null,
        d.area_id ? num(d.area_id) : null, num(d.commission_rate, 5), d.pin || '1234', num(d.id)]);
    return db.one('SELECT * FROM drivers WHERE id = ?', [num(d.id)]);
  }
  const row = db.one('SELECT COUNT(*) AS n FROM drivers');
  const code = d.code || 'DR-' + pad(row.n + 1);
  const r = db.run(`INSERT INTO drivers (code,pin,name,name_en,phone,vehicle,gov_id,area_id,status,commission_rate,hired_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [code, d.pin || '1234', d.name, d.name_en || null, d.phone, d.vehicle || 'motorcycle',
      d.gov_id ? num(d.gov_id) : null, d.area_id ? num(d.area_id) : null, 'active', num(d.commission_rate, 5), todayLocal()]);
  return db.one('SELECT * FROM drivers WHERE id = ?', [r.id]);
}

function driverSetStatus(id, status) {
  if (!['active', 'off'].includes(status)) throw new Error('حالة غير معروفة / unknown status');
  db.run('UPDATE drivers SET status = ? WHERE id = ?', [status, num(id)]);
  return db.one('SELECT * FROM drivers WHERE id = ?', [num(id)]);
}

/* ------------------------------------------------------------ settlements */

function settlementPreview(driverId, day) {
  day = day || todayLocal();
  const driver = db.one('SELECT * FROM drivers WHERE id = ?', [num(driverId)]);
  if (!driver) throw new Error('المندوب غير موجود / driver not found');
  const agg = db.one(`
    SELECT COUNT(*) AS delivered,
      IFNULL(SUM(collected_amount),0) AS cod,
      IFNULL(SUM(delivery_fee),0) AS fees,
      IFNULL(SUM(items_total),0) AS goods
    FROM orders WHERE driver_id = ? AND status='delivered' AND date(delivered_at) = ?`, [num(driverId), day]);
  const failed = db.one(`SELECT COUNT(*) AS n FROM orders WHERE driver_id = ? AND status='failed' AND date(failed_at) = ?`, [num(driverId), day]);
  const exp = db.one(`SELECT IFNULL(SUM(amount),0) AS total FROM expenses WHERE driver_id = ? AND spent_at = ?`, [num(driverId), day]);
  const commission = money(agg.fees * driver.commission_rate / 100);
  const existing = db.one('SELECT * FROM settlements WHERE driver_id = ? AND day = ?', [num(driverId), day]);
  return {
    driver, day, delivered: agg.delivered, failed: failed.n, cod: money(agg.cod), fees: money(agg.fees),
    goods: money(agg.goods), expenses: money(exp.total), commission,
    net_due: money(agg.cod - commission - exp.total),
    existing,
    orders: db.all(ORDER_SELECT + " WHERE o.driver_id = ? AND o.status='delivered' AND date(o.delivered_at) = ? ORDER BY o.delivered_at", [num(driverId), day]),
    expenses_list: db.all('SELECT * FROM expenses WHERE driver_id = ? AND spent_at = ? ORDER BY id', [num(driverId), day])
  };
}

function settlementCreate(driverId, day, notes) {
  const p = settlementPreview(driverId, day);
  if (p.existing) throw new Error('فيه تسوية بالفعل للمندوب في اليوم ده / settlement already exists for that day');
  const r = db.run(`INSERT INTO settlements (driver_id,day,orders_delivered,orders_failed,cod_collected,fees_total,expenses_total,commission,net_due,status,notes)
    VALUES (?,?,?,?,?,?,?,?,?,'open',?)`,
    [num(driverId), p.day, p.delivered, p.failed, p.cod, p.fees, p.expenses, p.commission, p.net_due, notes || null]);
  db.run("UPDATE orders SET settlement_id = ? WHERE driver_id = ? AND status='delivered' AND date(delivered_at) = ? AND settlement_id IS NULL",
    [r.id, num(driverId), p.day]);
  return db.one('SELECT * FROM settlements WHERE id = ?', [r.id]);
}

function settlementClose(id, notes) {
  const s = db.one('SELECT * FROM settlements WHERE id = ?', [num(id)]);
  if (!s) throw new Error('التسوية غير موجودة / settlement not found');
  db.run("UPDATE settlements SET status='closed', closed_at=?, notes=COALESCE(?, notes) WHERE id = ?", [nowLocal(), notes || null, num(id)]);
  return db.one('SELECT * FROM settlements WHERE id = ?', [num(id)]);
}

function settlementsList(f) {
  f = f || {};
  const where = [];
  const params = [];
  if (f.driver_id) { where.push('s.driver_id = ?'); params.push(num(f.driver_id)); }
  if (f.status) { where.push('s.status = ?'); params.push(f.status); }
  if (f.from) { where.push('s.day >= ?'); params.push(f.from); }
  if (f.to) { where.push('s.day <= ?'); params.push(f.to); }
  return db.all(`SELECT s.*, d.name AS driver_name, d.name_en AS driver_name_en, d.code AS driver_code
    FROM settlements s JOIN drivers d ON d.id = s.driver_id` +
    (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY s.day DESC, s.id DESC LIMIT 200', params);
}

/* --------------------------------------------------------------- expenses */

function expensesList(f) {
  f = f || {};
  const where = [];
  const params = [];
  if (f.driver_id) { where.push('e.driver_id = ?'); params.push(num(f.driver_id)); }
  if (f.kind) { where.push('e.kind = ?'); params.push(f.kind); }
  if (f.from) { where.push('e.spent_at >= ?'); params.push(f.from); }
  if (f.to) { where.push('e.spent_at <= ?'); params.push(f.to); }
  return db.all(`SELECT e.*, d.name AS driver_name, d.name_en AS driver_name_en, d.code AS driver_code
    FROM expenses e LEFT JOIN drivers d ON d.id = e.driver_id` +
    (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY e.spent_at DESC, e.id DESC LIMIT 300', params);
}

function expenseCreate(d) {
  d = d || {};
  if (!num(d.amount)) throw new Error('المبلغ مطلوب / amount is required');
  const r = db.run('INSERT INTO expenses (driver_id,kind,amount,note,spent_at) VALUES (?,?,?,?,?)',
    [d.driver_id ? num(d.driver_id) : null, d.kind || 'fuel', money(d.amount), d.note || null, d.spent_at || todayLocal()]);
  return db.one('SELECT * FROM expenses WHERE id = ?', [r.id]);
}
function expenseRemove(id) { return db.run('DELETE FROM expenses WHERE id = ?', [num(id)]); }

/* ---------------------------------------------------------------- reports */

function reports(f) {
  f = f || {};
  const to = f.to || todayLocal();
  const from = f.from || addDays(to, -6);
  const range = [from, to];
  const totals = db.one(`
    SELECT COUNT(*) AS orders,
      SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) AS delivered,
      SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS cancelled,
      IFNULL(SUM(CASE WHEN status='delivered' THEN collected_amount ELSE 0 END),0) AS cod,
      IFNULL(SUM(CASE WHEN status='delivered' THEN delivery_fee ELSE 0 END),0) AS fees,
      IFNULL(SUM(CASE WHEN status='delivered' THEN items_total ELSE 0 END),0) AS goods,
      AVG(CASE WHEN status='delivered' AND delivered_at IS NOT NULL AND julianday(delivered_at) >= julianday(created_at) THEN (julianday(delivered_at)-julianday(created_at))*1440.0 END) AS avg_minutes
    FROM orders WHERE date(created_at) BETWEEN ? AND ?`, range);
  const expenses = db.one('SELECT IFNULL(SUM(amount),0) AS total FROM expenses WHERE spent_at BETWEEN ? AND ?', range);

  const byDriver = db.all(`
    SELECT d.id, d.name, d.name_en, d.code, d.status AS driver_status, d.commission_rate,
      COUNT(o.id) AS orders,
      SUM(CASE WHEN o.status='delivered' THEN 1 ELSE 0 END) AS delivered,
      SUM(CASE WHEN o.status='failed' THEN 1 ELSE 0 END) AS failed,
      IFNULL(SUM(CASE WHEN o.status='delivered' THEN o.collected_amount ELSE 0 END),0) AS cod,
      IFNULL(SUM(CASE WHEN o.status='delivered' THEN o.delivery_fee ELSE 0 END),0) AS fees,
      AVG(CASE WHEN o.status='delivered' AND o.delivered_at IS NOT NULL AND julianday(o.delivered_at) >= julianday(o.created_at) THEN (julianday(o.delivered_at)-julianday(o.created_at))*1440.0 END) AS avg_minutes
    FROM drivers d LEFT JOIN orders o ON o.driver_id = d.id AND date(o.created_at) BETWEEN ? AND ?
    GROUP BY d.id ORDER BY delivered DESC`, range);

  const byGov = db.all(`
    SELECT g.name_ar AS gov_ar, g.name_en AS gov_en, COUNT(o.id) AS orders,
      SUM(CASE WHEN o.status='delivered' THEN 1 ELSE 0 END) AS delivered,
      IFNULL(SUM(CASE WHEN o.status='delivered' THEN o.collected_amount ELSE 0 END),0) AS cod,
      IFNULL(SUM(CASE WHEN o.status='delivered' THEN o.delivery_fee ELSE 0 END),0) AS fees
    FROM orders o JOIN governorates g ON g.id = o.gov_id
    WHERE date(o.created_at) BETWEEN ? AND ? GROUP BY g.id ORDER BY orders DESC`, range);

  const byDay = db.all(`
    SELECT date(created_at) AS day, COUNT(*) AS orders,
      SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) AS delivered,
      SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed,
      IFNULL(SUM(CASE WHEN status='delivered' THEN collected_amount ELSE 0 END),0) AS cod,
      IFNULL(SUM(CASE WHEN status='delivered' THEN delivery_fee ELSE 0 END),0) AS fees
    FROM orders WHERE date(created_at) BETWEEN ? AND ? GROUP BY day ORDER BY day`, range);

  const bySource = db.all(`SELECT source, COUNT(*) AS n FROM orders WHERE date(created_at) BETWEEN ? AND ? GROUP BY source ORDER BY n DESC`, range);

  const byHour = db.all(`SELECT CAST(strftime('%H', created_at) AS INTEGER) AS hour, COUNT(*) AS n
    FROM orders WHERE date(created_at) BETWEEN ? AND ? GROUP BY hour ORDER BY hour`, range);

  const closedSettlements = db.all(`SELECT s.*, d.name AS driver_name FROM settlements s JOIN drivers d ON d.id=s.driver_id
    WHERE s.day BETWEEN ? AND ? ORDER BY s.day DESC`, range);

  return { from, to, totals, expenses: expenses.total, byDriver, byGov, byDay, bySource, byHour, settlements: closedSettlements };
}

/* ---------------------------------------------------------- driver mobile */

const tokens = new Map();

function driverLogin(code, pin) {
  const d = db.one('SELECT * FROM drivers WHERE UPPER(code) = UPPER(?)', [String(code || '').trim()]);
  if (!d) throw new Error('كود المندوب غير صحيح / unknown driver code');
  if (String(d.pin) !== String(pin || '')) throw new Error('الرقم السري غير صحيح / wrong PIN');
  if (d.status !== 'active') throw new Error('المندوب مش في الشيفت، كلّم الديسپاتشر / you are off shift');
  const token = crypto.randomBytes(18).toString('hex');
  tokens.set(token, d.id);
  return { token, driver: { id: d.id, code: d.code, name: d.name, name_en: d.name_en, phone: d.phone, vehicle: d.vehicle, commission_rate: d.commission_rate } };
}
function driverByToken(token) {
  const id = tokens.get(token);
  if (!id) return null;
  return db.one('SELECT * FROM drivers WHERE id = ?', [id]) || null;
}
function driverLogout(token) { tokens.delete(token); }

function driverOrders(driverId) {
  const today = todayLocal();
  const active = db.all(ORDER_SELECT + " WHERE o.driver_id = ? AND o.status IN ('assigned','out_for_delivery') ORDER BY o.priority DESC, o.created_at", [num(driverId)]);
  const done = db.all(ORDER_SELECT + " WHERE o.driver_id = ? AND o.status IN ('delivered','failed') AND date(COALESCE(o.delivered_at, o.failed_at)) = ? ORDER BY COALESCE(o.delivered_at,o.failed_at) DESC", [num(driverId), today]);
  return { active, done };
}

function driverSummary(driverId) {
  const today = todayLocal();
  const d = db.one('SELECT * FROM drivers WHERE id = ?', [num(driverId)]);
  const agg = db.one(`
    SELECT
      SUM(CASE WHEN status='delivered' AND date(delivered_at)=? THEN 1 ELSE 0 END) AS delivered_today,
      SUM(CASE WHEN status='failed' AND date(failed_at)=? THEN 1 ELSE 0 END) AS failed_today,
      IFNULL(SUM(CASE WHEN status='delivered' AND date(delivered_at)=? THEN collected_amount ELSE 0 END),0) AS cash_today,
      IFNULL(SUM(CASE WHEN status='delivered' AND date(delivered_at)=? THEN delivery_fee ELSE 0 END),0) AS fees_today,
      IFNULL(SUM(CASE WHEN status='delivered' AND settlement_id IS NULL THEN collected_amount ELSE 0 END),0) AS cash_in_hand,
      SUM(CASE WHEN status IN ('assigned','out_for_delivery') THEN 1 ELSE 0 END) AS active_orders
    FROM orders WHERE driver_id = ?`, [today, today, today, today, num(driverId)]);
  const commission = money((agg.fees_today || 0) * (d ? d.commission_rate : 5) / 100);
  return {
    driver: d, day: today, delivered_today: agg.delivered_today || 0, failed_today: agg.failed_today || 0,
    cash_today: money(agg.cash_today), cash_in_hand: money(agg.cash_in_hand), active_orders: agg.active_orders || 0,
    commission_today: commission,
    expenses_today: money(db.one('SELECT IFNULL(SUM(amount),0) AS t FROM expenses WHERE driver_id=? AND spent_at=?', [num(driverId), today]).t),
    settlements: db.all('SELECT * FROM settlements WHERE driver_id = ? ORDER BY day DESC LIMIT 7', [num(driverId)])
  };
}

module.exports = {
  nowLocal, todayLocal, settings, saveSettings, meta,
  dashboard,
  ordersList, orderGet, orderCreate, orderAssign, orderSetStatus,
  driversList, driverSave, driverSetStatus,
  settlementPreview, settlementCreate, settlementClose, settlementsList,
  expensesList, expenseCreate, expenseRemove,
  reports,
  driverLogin, driverByToken, driverLogout, driverOrders, driverSummary
};
