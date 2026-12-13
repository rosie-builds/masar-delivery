'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

let db = null;

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS governorates (
  id           INTEGER PRIMARY KEY,
  name_ar      TEXT NOT NULL,
  name_en      TEXT NOT NULL,
  default_fee  REAL NOT NULL DEFAULT 40,
  sort         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS areas (
  id      INTEGER PRIMARY KEY,
  gov_id  INTEGER NOT NULL REFERENCES governorates(id),
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS drivers (
  id              INTEGER PRIMARY KEY,
  code            TEXT NOT NULL UNIQUE,
  pin             TEXT NOT NULL DEFAULT '1234',
  name            TEXT NOT NULL,
  name_en         TEXT,
  phone           TEXT NOT NULL,
  vehicle         TEXT NOT NULL DEFAULT 'motorcycle',
  gov_id          INTEGER REFERENCES governorates(id),
  area_id         INTEGER REFERENCES areas(id),
  status          TEXT NOT NULL DEFAULT 'active',
  commission_rate REAL NOT NULL DEFAULT 5,
  hired_at        TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS settlements (
  id              INTEGER PRIMARY KEY,
  driver_id       INTEGER NOT NULL REFERENCES drivers(id),
  day             TEXT NOT NULL,
  orders_delivered INTEGER NOT NULL DEFAULT 0,
  orders_failed   INTEGER NOT NULL DEFAULT 0,
  cod_collected   REAL NOT NULL DEFAULT 0,
  fees_total      REAL NOT NULL DEFAULT 0,
  expenses_total  REAL NOT NULL DEFAULT 0,
  commission      REAL NOT NULL DEFAULT 0,
  net_due         REAL NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'open',
  closed_at       TEXT,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  UNIQUE (driver_id, day)
);

CREATE TABLE IF NOT EXISTS orders (
  id              INTEGER PRIMARY KEY,
  code            TEXT NOT NULL UNIQUE,
  source          TEXT NOT NULL DEFAULT 'manual',
  status          TEXT NOT NULL DEFAULT 'new',
  customer_name   TEXT NOT NULL,
  customer_phone  TEXT NOT NULL,
  gov_id          INTEGER NOT NULL REFERENCES governorates(id),
  area_id         INTEGER REFERENCES areas(id),
  address         TEXT NOT NULL,
  notes           TEXT,
  items_text      TEXT,
  items_total     REAL NOT NULL DEFAULT 0,
  delivery_fee    REAL NOT NULL DEFAULT 0,
  payment_method  TEXT NOT NULL DEFAULT 'cod',
  cod_amount      REAL NOT NULL DEFAULT 0,
  collected_amount REAL NOT NULL DEFAULT 0,
  driver_id       INTEGER REFERENCES drivers(id),
  priority        INTEGER NOT NULL DEFAULT 0,
  fail_reason     TEXT,
  settlement_id   INTEGER REFERENCES settlements(id),
  created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  assigned_at     TEXT,
  picked_at       TEXT,
  delivered_at    TEXT,
  failed_at       TEXT,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS order_events (
  id         INTEGER PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  note       TEXT,
  actor      TEXT NOT NULL DEFAULT 'dispatcher',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id         INTEGER PRIMARY KEY,
  driver_id  INTEGER REFERENCES drivers(id),
  kind       TEXT NOT NULL DEFAULT 'fuel',
  amount     REAL NOT NULL,
  note       TEXT,
  spent_at   TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_orders_status  ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_driver  ON orders(driver_id);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_events_order   ON order_events(order_id);
CREATE INDEX IF NOT EXISTS idx_expenses_day   ON expenses(spent_at);

-- ---------------------------------------------------------------------------
-- Database-level rules. These are enforced by SQLite itself, not by the UI:
-- any client (this app, the driver API, a sqlite3 shell) hits the same wall.
-- ---------------------------------------------------------------------------

CREATE TRIGGER IF NOT EXISTS trg_order_status_guard
BEFORE UPDATE OF status ON orders
FOR EACH ROW WHEN OLD.status <> NEW.status
BEGIN
  SELECT CASE
    WHEN NEW.status NOT IN ('new','assigned','out_for_delivery','delivered','failed','cancelled')
      THEN RAISE(ABORT, 'status غير معروف / unknown order status')
    WHEN OLD.status = 'delivered'
      THEN RAISE(ABORT, 'الأوردر اتسلّم بالفعل ومش ممكن يتفتح تاني / a delivered order cannot be reopened')
    WHEN OLD.status = 'cancelled'
      THEN RAISE(ABORT, 'الأوردر ملغي ومش ممكن يترجع / a cancelled order cannot be reopened')
    WHEN NEW.status IN ('assigned','out_for_delivery') AND NEW.driver_id IS NULL
      THEN RAISE(ABORT, 'لازم مندوب قبل الخروج للتسليم / a driver must be assigned before dispatch')
    WHEN NEW.status = 'delivered' AND NEW.driver_id IS NULL
      THEN RAISE(ABORT, 'مفيش تسليم بدون مندوب / cannot deliver without a driver')
    WHEN NEW.status = 'delivered' AND NEW.payment_method = 'cod' AND NEW.collected_amount <= 0
      THEN RAISE(ABORT, 'لازم مبلغ محصّل للتسليم كاش / a cash delivery needs a collected amount')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_driver_active
BEFORE UPDATE OF driver_id ON orders
FOR EACH ROW WHEN NEW.driver_id IS NOT NULL AND NEW.driver_id IS NOT OLD.driver_id
BEGIN
  SELECT CASE
    WHEN (SELECT status FROM drivers WHERE id = NEW.driver_id) IS NULL
      THEN RAISE(ABORT, 'مندوب غير موجود / driver does not exist')
    WHEN (SELECT status FROM drivers WHERE id = NEW.driver_id) <> 'active'
      THEN RAISE(ABORT, 'المندوب مش في الشيفت / driver is off shift')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_driver_active_insert
BEFORE INSERT ON orders
FOR EACH ROW WHEN NEW.driver_id IS NOT NULL
BEGIN
  SELECT CASE
    WHEN (SELECT status FROM drivers WHERE id = NEW.driver_id) <> 'active'
      THEN RAISE(ABORT, 'المندوب مش في الشيفت / driver is off shift')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_status_event
AFTER UPDATE OF status ON orders
FOR EACH ROW WHEN OLD.status <> NEW.status
BEGIN
  INSERT INTO order_events (order_id, type, note, actor)
  VALUES (NEW.id, NEW.status, OLD.status || ' -> ' || NEW.status, 'database');
END;

CREATE TRIGGER IF NOT EXISTS trg_settlement_locked
BEFORE UPDATE ON settlements
FOR EACH ROW WHEN OLD.status = 'closed'
BEGIN
  SELECT RAISE(ABORT, 'التسوية مقفولة / settlement is closed');
END;

CREATE TRIGGER IF NOT EXISTS trg_order_settlement_locked
BEFORE UPDATE OF settlement_id ON orders
FOR EACH ROW WHEN NEW.settlement_id IS NOT NULL AND NEW.settlement_id IS NOT OLD.settlement_id
BEGIN
  SELECT CASE
    WHEN (SELECT status FROM settlements WHERE id = NEW.settlement_id) = 'closed'
      THEN RAISE(ABORT, 'التسوية مقفولة / settlement is closed')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_expense_after_settlement
BEFORE INSERT ON expenses
FOR EACH ROW WHEN NEW.driver_id IS NOT NULL
BEGIN
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM settlements s
                 WHERE s.driver_id = NEW.driver_id AND s.day = NEW.spent_at AND s.status = 'closed')
      THEN RAISE(ABORT, 'يوم المندوب ده اتقفل / that driver day is already settled')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_updated_at
AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
  UPDATE orders SET updated_at = datetime('now','localtime') WHERE id = NEW.id;
END;
`;

function dbPath() {
  if (process.env.MASAR_DB) return process.env.MASAR_DB;
  const { app } = require('electron');
  return path.join(app.getPath('userData'), 'masar.db');
}

function open() {
  if (db) return db;
  const file = dbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec(SCHEMA);
  return db;
}

function get() { return db || open(); }

function all(sql, params = []) { return get().prepare(sql).all(...params); }
function one(sql, params = []) { return get().prepare(sql).get(...params); }
function run(sql, params = []) {
  const r = get().prepare(sql).run(...params);
  return { changes: Number(r.changes), id: Number(r.lastInsertRowid) };
}
function tx(fn) {
  const d = get();
  d.exec('BEGIN');
  try { const out = fn(); d.exec('COMMIT'); return out; }
  catch (e) { try { d.exec('ROLLBACK'); } catch (_) {} throw e; }
}

module.exports = { open, get, all, one, run, tx, dbPath, SCHEMA };
