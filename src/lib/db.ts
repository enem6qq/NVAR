import "server-only";
import path from "node:path";
import { seedDemo } from "./seed";

/**
 * Datenbank: Postgres.
 * - Mit DATABASE_URL (Vercel/Neon, Supabase, eigener Server) → echte Postgres-Verbindung
 * - Ohne DATABASE_URL (lokale Entwicklung) → eingebettete Postgres (PGlite) in ./data/pglite
 * SQL nutzt `?` als Platzhalter; sie werden automatisch zu $1, $2 … umgeschrieben.
 */
export type Row = Record<string, unknown>;
export type Query = (text: string, params: unknown[]) => Promise<Row[]>;

export const DATA_DIR = process.env.NVAR_DATA_DIR ?? path.join(process.cwd(), "data");

// Zeitstempel als Text in UTC ("YYYY-MM-DD HH:MM:SS"), wie im ganzen Projekt verwendet
export const NOW = `to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS')`;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT,
  city TEXT DEFAULT 'Sulaymaniyah',
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE IF NOT EXISTS inquiries (
  id SERIAL PRIMARY KEY,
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
  created_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  inquiry_id INTEGER,
  title TEXT NOT NULL,
  address TEXT,
  status TEXT NOT NULL DEFAULT 'measure',
  currency TEXT NOT NULL DEFAULT 'IQD',
  discount DOUBLE PRECISION NOT NULL DEFAULT 0,
  due_date TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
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
  created_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE IF NOT EXISTS measurements (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  room TEXT NOT NULL,
  item_type TEXT NOT NULL,
  width_cm DOUBLE PRECISION,
  height_cm DOUBLE PRECISION,
  depth_cm DOUBLE PRECISION,
  quantity INTEGER NOT NULL DEFAULT 1,
  decor TEXT,
  notes TEXT,
  measured_by TEXT,
  created_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE IF NOT EXISTS photos (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  measurement_id INTEGER REFERENCES measurements(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE IF NOT EXISTS quote_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  qty DOUBLE PRECISION NOT NULL DEFAULT 1,
  unit_price DOUBLE PRECISION NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount DOUBLE PRECISION NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash',
  paid_at TEXT NOT NULL,
  note TEXT
);
CREATE TABLE IF NOT EXISTS order_events (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at TEXT NOT NULL DEFAULT ${NOW},
  text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS designs (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  config_json TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE IF NOT EXISTS files (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  size INTEGER NOT NULL DEFAULT 0,
  is_public INTEGER NOT NULL DEFAULT 0,
  public_title TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE INDEX IF NOT EXISTS idx_appt_start ON appointments(starts_at);
CREATE INDEX IF NOT EXISTS idx_meas_order ON measurements(order_id)
`;

function toDollar(text: string) {
  let i = 0;
  return text.replace(/\?/g, () => "$" + String(++i));
}

/** SQL-Literal für einen Wert (für das einfache Abfrageprotokoll) */
function literal(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error("Ungültige Zahl in Datenbank-Abfrage");
    return String(v);
  }
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  const str = String(v);
  if (str.includes("\0")) throw new Error("Ungültiges Zeichen in Datenbank-Abfrage");
  const quoted = str.replace(/'/g, "''");
  return str.includes("\\") ? `E'${quoted.replace(/\\/g, "\\\\")}'` : `'${quoted}'`;
}

/**
 * Platzhalter `?` durch sicher maskierte Werte ersetzen. So läuft jede Abfrage als eine einzige
 * Nachricht (einfaches Protokoll) – das funktioniert zuverlässig hinter Transaction-Poolern wie
 * Supabase, bei denen vorbereitete Abfragen parallel hängen bleiben können.
 */
function inline(text: string, params: unknown[]) {
  let i = 0;
  const out = text.replace(/\?/g, () => {
    if (i >= params.length) throw new Error("Zu wenige Parameter für Datenbank-Abfrage");
    return literal(params[i++]);
  });
  if (i !== params.length) throw new Error("Zu viele Parameter für Datenbank-Abfrage");
  return out;
}

async function createQuery(): Promise<Query> {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const sql = postgres(url, {
      max: Number(process.env.DB_POOL_MAX ?? 5),
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
      ...({ max_pipeline: 0 } as object),
      onnotice: () => {},
      // Supabase/Neon verlangen bzw. empfehlen TLS
      ...(local || /sslmode=/.test(url) ? {} : { ssl: "require" as const }),
    });
    return (text, params) => {
      // Keine Abfrage darf endlos hängen – lieber ein sichtbarer Fehler
      const q = sql.unsafe(inline(text, params)).simple();
      let timer: ReturnType<typeof setTimeout> | undefined;
      return Promise.race([
        q.then((rows) => [...rows] as Row[]),
        new Promise<Row[]>((_, reject) => {
          timer = setTimeout(() => {
            q.cancel();
            reject(new Error("Datenbank-Abfrage: Zeitüberschreitung nach 15 s"));
          }, 15000);
        }),
      ]).finally(() => clearTimeout(timer));
    };
  }
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL fehlt – bitte in Vercel unter Storage eine Postgres-Datenbank (Neon) verbinden.");
  }
  const fs = await import("node:fs");
  const { PGlite } = await import("@electric-sql/pglite");
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const pg = new PGlite(path.join(DATA_DIR, "pglite"));
  return async (text, params) => (await pg.query<Row>(toDollar(text), params)).rows;
}

async function init(): Promise<Query> {
  const q = await createQuery();
  for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) await q(stmt, []);
  const [{ n }] = (await q("SELECT COUNT(*)::int AS n FROM customers", [])) as { n: number }[];
  const demo =
    process.env.NVAR_DEMO_DATA === "1" ||
    (process.env.NODE_ENV !== "production" && process.env.NVAR_DEMO_DATA !== "0");
  if (n === 0 && demo) await seedDemo(q);
  return q;
}

const g = globalThis as unknown as { __nvarDb?: Promise<Query> };

function query() {
  if (!g.__nvarDb) {
    g.__nvarDb = init();
    g.__nvarDb.catch(() => {
      g.__nvarDb = undefined;
    });
  }
  return g.__nvarDb;
}

export async function all<T = Row>(text: string, ...params: unknown[]): Promise<T[]> {
  return (await (await query())(text, params)) as T[];
}
export async function one<T = Row>(text: string, ...params: unknown[]): Promise<T | undefined> {
  return (await all<T>(text, ...params))[0];
}
export async function run(text: string, ...params: unknown[]) {
  await all(text, ...params);
}
/** Nicht geheime Eckdaten der Verbindung für Fehlermeldungen (ohne Passwort) */
function dbTarget() {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!url) return "lokale Datenbank";
  try {
    const u = new URL(url);
    return `Host ${u.hostname}, Port ${u.port || "5432"}, Benutzer ${decodeURIComponent(u.username)}`;
  } catch {
    return "DATABASE_URL ist keine gültige Adresse (Sonderzeichen im Passwort oder eckige Klammern?)";
  }
}

/** Verbindung prüfen – liefert null oder die Fehlermeldung. Bricht nach 12 s hart ab. */
export async function dbError(withTarget = true): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      all("SELECT 1"),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Zeitüberschreitung: keine Antwort nach 12 Sekunden")), 12000);
      }),
    ]);
    return null;
  } catch (e) {
    console.error("database check failed", e);
    g.__nvarDb = undefined; // nächster Versuch baut die Verbindung neu auf
    const msg = (e instanceof Error ? e.message : String(e)).replace(/postgres(ql)?:\/\/\S+/gi, "[URL]").slice(0, 300);
    return withTarget ? `${msg} · ${dbTarget()}` : msg;
  } finally {
    clearTimeout(timer);
  }
}

/** INSERT … RETURNING id */
export async function insert(text: string, ...params: unknown[]): Promise<number> {
  const r = await one<{ id: number }>(`${text} RETURNING id`, ...params);
  return Number(r!.id);
}
