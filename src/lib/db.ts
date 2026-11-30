import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { seedDemo } from "./seed";

const DATA_DIR = process.env.NVAR_DATA_DIR ?? path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT,
  city TEXT DEFAULT 'Sulaymaniyah',
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER REFERENCES customers(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT,
  category TEXT,
  message TEXT,
  preferred_contact TEXT DEFAULT 'phone',
  source TEXT NOT NULL DEFAULT 'web',
  config_json TEXT,
  locale TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  order_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  inquiry_id INTEGER,
  title TEXT NOT NULL,
  address TEXT,
  status TEXT NOT NULL DEFAULT 'measure',
  currency TEXT NOT NULL DEFAULT 'IQD',
  discount INTEGER NOT NULL DEFAULT 0,
  due_date TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inquiry_id INTEGER,
  order_id INTEGER,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  starts_at TEXT NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 90,
  kind TEXT NOT NULL DEFAULT 'measure',
  status TEXT NOT NULL DEFAULT 'requested',
  assignee TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS measurements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  room TEXT NOT NULL,
  item_type TEXT NOT NULL,
  width_cm REAL,
  height_cm REAL,
  depth_cm REAL,
  quantity INTEGER NOT NULL DEFAULT 1,
  decor TEXT,
  notes TEXT,
  measured_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  measurement_id INTEGER REFERENCES measurements(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS quote_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  qty REAL NOT NULL DEFAULT 1,
  unit_price INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash',
  paid_at TEXT NOT NULL,
  note TEXT
);
CREATE TABLE IF NOT EXISTS order_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_appt_start ON appointments(starts_at);
CREATE INDEX IF NOT EXISTS idx_meas_order ON measurements(order_id);
`;

const g = globalThis as unknown as { __nvarDb?: Database.Database };

export function db(): Database.Database {
  if (g.__nvarDb) return g.__nvarDb;
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const conn = new Database(path.join(DATA_DIR, "nvar.db"));
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");
  conn.exec(SCHEMA);
  const empty = (conn.prepare("SELECT COUNT(*) AS n FROM customers").get() as { n: number }).n === 0;
  const demo =
    process.env.NVAR_DEMO_DATA === "1" ||
    (process.env.NODE_ENV !== "production" && process.env.NVAR_DEMO_DATA !== "0");
  if (empty && demo) seedDemo(conn);
  g.__nvarDb = conn;
  return conn;
}
