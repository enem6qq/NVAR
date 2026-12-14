import "server-only";
import { all, one, run, insert, NOW } from "./db";

export type Customer = { id: number; name: string; phone: string; email: string | null; address: string | null; city: string | null; notes: string | null; created_at: string };
export type Inquiry = { id: number; customer_id: number | null; name: string; phone: string; email: string | null; address: string | null; category: string | null; message: string | null; preferred_contact: string; source: string; config_json: string | null; locale: string | null; status: string; order_id: number | null; created_at: string };
export type Order = { id: number; number: string; customer_id: number; inquiry_id: number | null; title: string; address: string | null; status: string; currency: string; discount: number; due_date: string | null; notes: string | null; created_at: string; updated_at: string };
export type OrderRow = Order & { customer_name: string; customer_phone: string; total: number; paid: number };
export type Appointment = { id: number; inquiry_id: number | null; order_id: number | null; name: string; phone: string | null; address: string | null; starts_at: string; duration_min: number; kind: string; status: string; assignee: string | null; notes: string | null; order_number?: string | null };
export type Measurement = { id: number; order_id: number; room: string; item_type: string; width_cm: number | null; height_cm: number | null; depth_cm: number | null; quantity: number; decor: string | null; notes: string | null; measured_by: string | null; created_at: string };
export type Photo = { id: number; order_id: number; measurement_id: number | null; file: string; created_at: string };
export type QuoteItem = { id: number; order_id: number; description: string; qty: number; unit_price: number };
export type Payment = { id: number; order_id: number; amount: number; method: string; paid_at: string; note: string | null };
export type Design = { id: number; order_id: number | null; name: string; config_json: string; created_by: string | null; created_at: string; updated_at: string; order_number?: string | null };
export type OrderFile = { id: number; order_id: number | null; name: string; path: string; size: number; is_public: number; public_title: string | null; created_by: string | null; created_at: string };
export type OrderEvent = { id: number; order_id: number; at: string; text: string };

const ORDER_SELECT = `
  SELECT o.*, c.name AS customer_name, c.phone AS customer_phone,
    (COALESCE((SELECT SUM(qty * unit_price) FROM quote_items q WHERE q.order_id = o.id), 0) - o.discount)::float8 AS total,
    COALESCE((SELECT SUM(amount) FROM payments p WHERE p.order_id = o.id), 0)::float8 AS paid
  FROM orders o JOIN customers c ON c.id = o.customer_id`;

// Nur bekannte Spalten dürfen dynamisch aktualisiert werden
const ORDER_FIELDS = ["title", "address", "status", "currency", "discount", "due_date", "notes"] as const;
const APPT_FIELDS = ["status", "assignee", "order_id"] as const;

async function update(table: string, allowed: readonly string[], id: number, f: Record<string, unknown>, touch = false) {
  const keys = Object.keys(f).filter((k) => allowed.includes(k) && f[k] !== undefined);
  if (!keys.length) return;
  const set = keys.map((k) => `${k} = ?`).join(", ") + (touch ? `, updated_at = ${NOW}` : "");
  await run(`UPDATE ${table} SET ${set} WHERE id = ?`, ...keys.map((k) => f[k]), id);
}

export const repo = {
  // ---------- Anfragen ----------
  inquiries(status?: string) {
    return status
      ? all<Inquiry>("SELECT * FROM inquiries WHERE status = ? ORDER BY created_at DESC", status)
      : all<Inquiry>("SELECT * FROM inquiries ORDER BY created_at DESC");
  },
  inquiry(id: number) {
    return one<Inquiry>("SELECT * FROM inquiries WHERE id = ?", id);
  },
  createInquiry(i: Omit<Inquiry, "id" | "customer_id" | "status" | "order_id" | "created_at">) {
    return insert(
      `INSERT INTO inquiries (name, phone, email, address, category, message, preferred_contact, source, config_json, locale)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      i.name, i.phone, i.email, i.address, i.category, i.message, i.preferred_contact, i.source, i.config_json, i.locale,
    );
  },
  setInquiryStatus(id: number, status: string) {
    return run("UPDATE inquiries SET status = ? WHERE id = ?", status, id);
  },
  linkInquiry(id: number, customerId: number, orderId: number) {
    return run("UPDATE inquiries SET customer_id = ?, order_id = ? WHERE id = ?", customerId, orderId, id);
  },

  // ---------- Kunden ----------
  customers() {
    return all<Customer & { order_count: number }>(
      `SELECT c.*, (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id)::int AS order_count
       FROM customers c ORDER BY c.name`,
    );
  },
  customer(id: number) {
    return one<Customer>("SELECT * FROM customers WHERE id = ?", id);
  },
  async findOrCreateCustomer(c: { name: string; phone: string; email?: string | null; address?: string | null }) {
    const digits = c.phone.replace(/\D/g, "").slice(-10);
    const existing = await one<Customer>(
      "SELECT * FROM customers WHERE regexp_replace(phone, '[^0-9]', '', 'g') LIKE ?",
      `%${digits}`,
    );
    if (existing) return existing.id;
    return insert("INSERT INTO customers (name, phone, email, address) VALUES (?,?,?,?)", c.name, c.phone, c.email ?? null, c.address ?? null);
  },

  // ---------- Aufträge ----------
  orders(status?: string) {
    return status
      ? all<OrderRow>(`${ORDER_SELECT} WHERE o.status = ? ORDER BY o.updated_at DESC`, status)
      : all<OrderRow>(`${ORDER_SELECT} ORDER BY o.updated_at DESC`);
  },
  ordersForCustomer(customerId: number) {
    return all<OrderRow>(`${ORDER_SELECT} WHERE o.customer_id = ? ORDER BY o.created_at DESC`, customerId);
  },
  order(id: number) {
    return one<OrderRow>(`${ORDER_SELECT} WHERE o.id = ?`, id);
  },
  async nextOrderNumber() {
    const year = new Date().getFullYear();
    const row = await one<{ number: string }>("SELECT number FROM orders WHERE number LIKE ? ORDER BY number DESC LIMIT 1", `NV-${year}-%`);
    const n = row ? Number(row.number.split("-")[2]) + 1 : 1;
    return `NV-${year}-${String(n).padStart(3, "0")}`;
  },
  async createOrder(o: { customer_id: number; inquiry_id?: number | null; title: string; address?: string | null; currency?: string; notes?: string | null }) {
    const id = await insert(
      "INSERT INTO orders (number, customer_id, inquiry_id, title, address, currency, notes) VALUES (?,?,?,?,?,?,?)",
      await this.nextOrderNumber(), o.customer_id, o.inquiry_id ?? null, o.title, o.address ?? null, o.currency ?? "IQD", o.notes ?? null,
    );
    await this.addEvent(id, "Auftrag angelegt");
    return id;
  },
  updateOrder(id: number, f: Partial<Pick<Order, "title" | "address" | "status" | "currency" | "discount" | "due_date" | "notes">>) {
    return update("orders", ORDER_FIELDS, id, f, true);
  },
  touchOrder(id: number) {
    return run(`UPDATE orders SET updated_at = ${NOW} WHERE id = ?`, id);
  },
  events(orderId: number) {
    return all<OrderEvent>("SELECT * FROM order_events WHERE order_id = ? ORDER BY at DESC, id DESC", orderId);
  },
  addEvent(orderId: number, text: string) {
    return run("INSERT INTO order_events (order_id, text) VALUES (?, ?)", orderId, text);
  },

  // ---------- Aufmaß ----------
  measurements(orderId: number) {
    return all<Measurement>("SELECT * FROM measurements WHERE order_id = ? ORDER BY room, id", orderId);
  },
  async addMeasurement(m: Omit<Measurement, "id" | "created_at">) {
    const id = await insert(
      `INSERT INTO measurements (order_id, room, item_type, width_cm, height_cm, depth_cm, quantity, decor, notes, measured_by)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      m.order_id, m.room, m.item_type, m.width_cm, m.height_cm, m.depth_cm, m.quantity, m.decor, m.notes, m.measured_by,
    );
    await this.touchOrder(m.order_id);
    return id;
  },
  deleteMeasurement(id: number) {
    return run("DELETE FROM measurements WHERE id = ?", id);
  },
  photos(orderId: number) {
    return all<Photo>("SELECT * FROM photos WHERE order_id = ? ORDER BY id", orderId);
  },
  photoExists(file: string) {
    return one<{ id: number }>("SELECT id FROM photos WHERE file = ?", file);
  },
  addPhoto(orderId: number, measurementId: number | null, file: string) {
    return run("INSERT INTO photos (order_id, measurement_id, file) VALUES (?,?,?)", orderId, measurementId, file);
  },

  // ---------- 3D-Entwürfe ----------
  designs(orderId?: number) {
    const base = "SELECT d.*, o.number AS order_number FROM designs d LEFT JOIN orders o ON o.id = d.order_id";
    return orderId
      ? all<Design>(`${base} WHERE d.order_id = ? ORDER BY d.updated_at DESC`, orderId)
      : all<Design>(`${base} ORDER BY d.updated_at DESC LIMIT 60`);
  },
  design(id: number) {
    return one<Design>("SELECT * FROM designs WHERE id = ?", id);
  },
  createDesign(d: { order_id: number | null; name: string; config_json: string; created_by: string | null }) {
    return insert("INSERT INTO designs (order_id, name, config_json, created_by) VALUES (?,?,?,?)", d.order_id, d.name, d.config_json, d.created_by);
  },
  updateDesign(id: number, d: { order_id: number | null; name: string; config_json: string }) {
    return run(`UPDATE designs SET order_id = ?, name = ?, config_json = ?, updated_at = ${NOW} WHERE id = ?`, d.order_id, d.name, d.config_json, id);
  },
  deleteDesign(id: number) {
    return run("DELETE FROM designs WHERE id = ?", id);
  },

  // ---------- Dateien (SketchUp, PDF, 3D-Modelle …) ----------
  files(orderId: number) {
    return all<OrderFile>("SELECT * FROM files WHERE order_id = ? ORDER BY id DESC", orderId);
  },
  file(id: number) {
    return one<OrderFile>("SELECT * FROM files WHERE id = ?", id);
  },
  publicModels() {
    return all<OrderFile>("SELECT * FROM files WHERE is_public = 1 AND lower(name) LIKE '%.glb' ORDER BY id DESC LIMIT 24");
  },
  addFile(f: { order_id: number; name: string; path: string; size: number; created_by: string | null }) {
    return insert("INSERT INTO files (order_id, name, path, size, created_by) VALUES (?,?,?,?,?)", f.order_id, f.name, f.path, f.size, f.created_by);
  },
  setFilePublic(id: number, isPublic: boolean, title: string | null) {
    return run("UPDATE files SET is_public = ?, public_title = ? WHERE id = ?", isPublic ? 1 : 0, title, id);
  },
  deleteFile(id: number) {
    return run("DELETE FROM files WHERE id = ?", id);
  },

  // ---------- Angebot ----------
  quoteItems(orderId: number) {
    return all<QuoteItem>("SELECT * FROM quote_items WHERE order_id = ? ORDER BY id", orderId);
  },
  async addQuoteItem(q: Omit<QuoteItem, "id">) {
    await run("INSERT INTO quote_items (order_id, description, qty, unit_price) VALUES (?,?,?,?)", q.order_id, q.description, q.qty, q.unit_price);
    await this.touchOrder(q.order_id);
  },
  deleteQuoteItem(id: number) {
    return run("DELETE FROM quote_items WHERE id = ?", id);
  },

  // ---------- Zahlungen ----------
  payments(orderId?: number) {
    type P = Payment & { order_number?: string; currency?: string; customer_name?: string };
    return orderId
      ? all<P>("SELECT * FROM payments WHERE order_id = ? ORDER BY paid_at DESC", orderId)
      : all<P>(
          `SELECT p.*, o.number AS order_number, o.currency, c.name AS customer_name
           FROM payments p JOIN orders o ON o.id = p.order_id JOIN customers c ON c.id = o.customer_id
           ORDER BY p.paid_at DESC, p.id DESC`,
        );
  },
  async addPayment(p: Omit<Payment, "id">) {
    await run("INSERT INTO payments (order_id, amount, method, paid_at, note) VALUES (?,?,?,?,?)", p.order_id, p.amount, p.method, p.paid_at, p.note);
    await this.touchOrder(p.order_id);
  },
  deletePayment(id: number) {
    return run("DELETE FROM payments WHERE id = ?", id);
  },

  // ---------- Termine ----------
  appointments(fromIso?: string, toIso?: string) {
    const base = "SELECT a.*, o.number AS order_number FROM appointments a LEFT JOIN orders o ON o.id = a.order_id";
    return fromIso && toIso
      ? all<Appointment>(`${base} WHERE a.starts_at >= ? AND a.starts_at < ? ORDER BY a.starts_at`, fromIso, toIso)
      : all<Appointment>(`${base} ORDER BY a.starts_at`);
  },
  appointmentsForOrder(orderId: number) {
    return all<Appointment>("SELECT * FROM appointments WHERE order_id = ? ORDER BY starts_at", orderId);
  },
  async bookedSlots(fromIso: string) {
    const rows = await all<{ starts_at: string }>("SELECT starts_at FROM appointments WHERE starts_at >= ? AND status IN ('requested','confirmed')", fromIso);
    return rows.map((r) => r.starts_at);
  },
  createAppointment(a: Omit<Appointment, "id" | "order_number">) {
    return insert(
      `INSERT INTO appointments (inquiry_id, order_id, name, phone, address, starts_at, duration_min, kind, status, assignee, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      a.inquiry_id, a.order_id, a.name, a.phone, a.address, a.starts_at, a.duration_min, a.kind, a.status, a.assignee, a.notes,
    );
  },
  updateAppointment(id: number, f: Partial<Pick<Appointment, "status" | "assignee" | "order_id">>) {
    return update("appointments", APPT_FIELDS, id, f);
  },

  // ---------- Kennzahlen ----------
  async stats() {
    const n = async (sql: string, ...p: unknown[]) => (await one<{ n: number }>(sql, ...p))!.n;
    const now = new Date().toISOString();
    const week = new Date(Date.now() + 7 * 86400000).toISOString();
    const [newInquiries, activeOrders, appointmentsWeek, openRequests, outstanding, byStatus] = await Promise.all([
      n("SELECT COUNT(*)::int n FROM inquiries WHERE status = 'new'"),
      n("SELECT COUNT(*)::int n FROM orders WHERE status NOT IN ('done','cancelled')"),
      n("SELECT COUNT(*)::int n FROM appointments WHERE starts_at >= ? AND starts_at < ? AND status != 'cancelled'", now.slice(0, 10), week),
      n("SELECT COUNT(*)::int n FROM appointments WHERE status = 'requested'"),
      all<{ currency: string; open: number }>(
        `SELECT currency, SUM(total - paid)::float8 AS open FROM (${ORDER_SELECT} WHERE o.status NOT IN ('cancelled')) t GROUP BY currency`,
      ),
      all<{ status: string; n: number }>("SELECT status, COUNT(*)::int n FROM orders GROUP BY status"),
    ]);
    return { newInquiries, activeOrders, appointmentsWeek, openRequests, outstanding, byStatus };
  },
};
