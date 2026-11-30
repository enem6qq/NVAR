import "server-only";
import { db } from "./db";

export type Customer = { id: number; name: string; phone: string; email: string | null; address: string | null; city: string | null; notes: string | null; created_at: string };
export type Inquiry = { id: number; customer_id: number | null; name: string; phone: string; email: string | null; address: string | null; category: string | null; message: string | null; preferred_contact: string; source: string; config_json: string | null; locale: string | null; status: string; order_id: number | null; created_at: string };
export type Order = { id: number; number: string; customer_id: number; inquiry_id: number | null; title: string; address: string | null; status: string; currency: string; discount: number; due_date: string | null; notes: string | null; created_at: string; updated_at: string };
export type OrderRow = Order & { customer_name: string; customer_phone: string; total: number; paid: number };
export type Appointment = { id: number; inquiry_id: number | null; order_id: number | null; name: string; phone: string | null; address: string | null; starts_at: string; duration_min: number; kind: string; status: string; assignee: string | null; notes: string | null; order_number?: string | null };
export type Measurement = { id: number; order_id: number; room: string; item_type: string; width_cm: number | null; height_cm: number | null; depth_cm: number | null; quantity: number; decor: string | null; notes: string | null; measured_by: string | null; created_at: string };
export type Photo = { id: number; order_id: number; measurement_id: number | null; file: string; created_at: string };
export type QuoteItem = { id: number; order_id: number; description: string; qty: number; unit_price: number };
export type Payment = { id: number; order_id: number; amount: number; method: string; paid_at: string; note: string | null };
export type OrderEvent = { id: number; order_id: number; at: string; text: string };

const ORDER_SELECT = `
  SELECT o.*, c.name AS customer_name, c.phone AS customer_phone,
    COALESCE((SELECT SUM(qty * unit_price) FROM quote_items q WHERE q.order_id = o.id), 0) - o.discount AS total,
    COALESCE((SELECT SUM(amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid
  FROM orders o JOIN customers c ON c.id = o.customer_id`;

export const repo = {
  // ---------- Anfragen ----------
  inquiries(status?: string) {
    return (status
      ? db().prepare("SELECT * FROM inquiries WHERE status = ? ORDER BY created_at DESC").all(status)
      : db().prepare("SELECT * FROM inquiries ORDER BY created_at DESC").all()) as Inquiry[];
  },
  inquiry(id: number) {
    return db().prepare("SELECT * FROM inquiries WHERE id = ?").get(id) as Inquiry | undefined;
  },
  createInquiry(i: Omit<Inquiry, "id" | "customer_id" | "status" | "order_id" | "created_at">) {
    const r = db()
      .prepare(
        `INSERT INTO inquiries (name, phone, email, address, category, message, preferred_contact, source, config_json, locale)
         VALUES (@name, @phone, @email, @address, @category, @message, @preferred_contact, @source, @config_json, @locale)`,
      )
      .run(i);
    return Number(r.lastInsertRowid);
  },
  setInquiryStatus(id: number, status: string) {
    db().prepare("UPDATE inquiries SET status = ? WHERE id = ?").run(status, id);
  },

  // ---------- Kunden ----------
  customers() {
    return db()
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id) AS order_count
         FROM customers c ORDER BY c.name`,
      )
      .all() as (Customer & { order_count: number })[];
  },
  customer(id: number) {
    return db().prepare("SELECT * FROM customers WHERE id = ?").get(id) as Customer | undefined;
  },
  findOrCreateCustomer(c: { name: string; phone: string; email?: string | null; address?: string | null }) {
    const digits = c.phone.replace(/\D/g, "").slice(-10);
    const existing = db()
      .prepare("SELECT * FROM customers WHERE replace(replace(replace(phone,' ',''),'+',''),'-','') LIKE ?")
      .get(`%${digits}`) as Customer | undefined;
    if (existing) return existing.id;
    return Number(
      db()
        .prepare("INSERT INTO customers (name, phone, email, address) VALUES (?,?,?,?)")
        .run(c.name, c.phone, c.email ?? null, c.address ?? null).lastInsertRowid,
    );
  },

  // ---------- Aufträge ----------
  orders(status?: string) {
    return (status
      ? db().prepare(`${ORDER_SELECT} WHERE o.status = ? ORDER BY o.updated_at DESC`).all(status)
      : db().prepare(`${ORDER_SELECT} ORDER BY o.updated_at DESC`).all()) as OrderRow[];
  },
  ordersForCustomer(customerId: number) {
    return db().prepare(`${ORDER_SELECT} WHERE o.customer_id = ? ORDER BY o.created_at DESC`).all(customerId) as OrderRow[];
  },
  order(id: number) {
    return db().prepare(`${ORDER_SELECT} WHERE o.id = ?`).get(id) as OrderRow | undefined;
  },
  nextOrderNumber() {
    const year = new Date().getFullYear();
    const row = db()
      .prepare("SELECT number FROM orders WHERE number LIKE ? ORDER BY number DESC LIMIT 1")
      .get(`NV-${year}-%`) as { number: string } | undefined;
    const n = row ? Number(row.number.split("-")[2]) + 1 : 1;
    return `NV-${year}-${String(n).padStart(3, "0")}`;
  },
  createOrder(o: { customer_id: number; inquiry_id?: number | null; title: string; address?: string | null; currency?: string; notes?: string | null }) {
    const id = Number(
      db()
        .prepare("INSERT INTO orders (number, customer_id, inquiry_id, title, address, currency, notes) VALUES (?,?,?,?,?,?,?)")
        .run(this.nextOrderNumber(), o.customer_id, o.inquiry_id ?? null, o.title, o.address ?? null, o.currency ?? "IQD", o.notes ?? null).lastInsertRowid,
    );
    this.addEvent(id, "Auftrag angelegt");
    return id;
  },
  updateOrder(id: number, f: Partial<Pick<Order, "title" | "address" | "status" | "currency" | "discount" | "due_date" | "notes">>) {
    const keys = Object.keys(f) as (keyof typeof f)[];
    if (!keys.length) return;
    const set = keys.map((k) => `${k} = @${k}`).join(", ");
    db().prepare(`UPDATE orders SET ${set}, updated_at = datetime('now') WHERE id = @id`).run({ ...f, id });
  },
  touchOrder(id: number) {
    db().prepare("UPDATE orders SET updated_at = datetime('now') WHERE id = ?").run(id);
  },
  events(orderId: number) {
    return db().prepare("SELECT * FROM order_events WHERE order_id = ? ORDER BY at DESC, id DESC").all(orderId) as OrderEvent[];
  },
  addEvent(orderId: number, text: string) {
    db().prepare("INSERT INTO order_events (order_id, text) VALUES (?, ?)").run(orderId, text);
  },

  // ---------- Aufmaß ----------
  measurements(orderId: number) {
    return db().prepare("SELECT * FROM measurements WHERE order_id = ? ORDER BY room, id").all(orderId) as Measurement[];
  },
  addMeasurement(m: Omit<Measurement, "id" | "created_at">) {
    const r = db()
      .prepare(
        `INSERT INTO measurements (order_id, room, item_type, width_cm, height_cm, depth_cm, quantity, decor, notes, measured_by)
         VALUES (@order_id, @room, @item_type, @width_cm, @height_cm, @depth_cm, @quantity, @decor, @notes, @measured_by)`,
      )
      .run(m);
    this.touchOrder(m.order_id);
    return Number(r.lastInsertRowid);
  },
  deleteMeasurement(id: number) {
    db().prepare("DELETE FROM measurements WHERE id = ?").run(id);
  },
  photos(orderId: number) {
    return db().prepare("SELECT * FROM photos WHERE order_id = ? ORDER BY id").all(orderId) as Photo[];
  },
  addPhoto(orderId: number, measurementId: number | null, file: string) {
    db().prepare("INSERT INTO photos (order_id, measurement_id, file) VALUES (?,?,?)").run(orderId, measurementId, file);
  },

  // ---------- Angebot ----------
  quoteItems(orderId: number) {
    return db().prepare("SELECT * FROM quote_items WHERE order_id = ? ORDER BY id").all(orderId) as QuoteItem[];
  },
  addQuoteItem(q: Omit<QuoteItem, "id">) {
    db().prepare("INSERT INTO quote_items (order_id, description, qty, unit_price) VALUES (@order_id, @description, @qty, @unit_price)").run(q);
    this.touchOrder(q.order_id);
  },
  deleteQuoteItem(id: number) {
    db().prepare("DELETE FROM quote_items WHERE id = ?").run(id);
  },

  // ---------- Zahlungen ----------
  payments(orderId?: number) {
    return (orderId
      ? db().prepare("SELECT * FROM payments WHERE order_id = ? ORDER BY paid_at DESC").all(orderId)
      : db()
          .prepare(
            `SELECT p.*, o.number AS order_number, o.currency, c.name AS customer_name
             FROM payments p JOIN orders o ON o.id = p.order_id JOIN customers c ON c.id = o.customer_id
             ORDER BY p.paid_at DESC, p.id DESC`,
          )
          .all()) as (Payment & { order_number?: string; currency?: string; customer_name?: string })[];
  },
  addPayment(p: Omit<Payment, "id">) {
    db().prepare("INSERT INTO payments (order_id, amount, method, paid_at, note) VALUES (@order_id, @amount, @method, @paid_at, @note)").run(p);
    this.touchOrder(p.order_id);
  },
  deletePayment(id: number) {
    db().prepare("DELETE FROM payments WHERE id = ?").run(id);
  },

  // ---------- Termine ----------
  appointments(fromIso?: string, toIso?: string) {
    const base = `SELECT a.*, o.number AS order_number FROM appointments a LEFT JOIN orders o ON o.id = a.order_id`;
    if (fromIso && toIso)
      return db().prepare(`${base} WHERE a.starts_at >= ? AND a.starts_at < ? ORDER BY a.starts_at`).all(fromIso, toIso) as Appointment[];
    return db().prepare(`${base} ORDER BY a.starts_at`).all() as Appointment[];
  },
  appointmentsForOrder(orderId: number) {
    return db().prepare("SELECT * FROM appointments WHERE order_id = ? ORDER BY starts_at").all(orderId) as Appointment[];
  },
  bookedSlots(fromIso: string) {
    return (
      db()
        .prepare("SELECT starts_at FROM appointments WHERE starts_at >= ? AND status IN ('requested','confirmed')")
        .all(fromIso) as { starts_at: string }[]
    ).map((r) => r.starts_at);
  },
  createAppointment(a: Omit<Appointment, "id" | "order_number">) {
    return Number(
      db()
        .prepare(
          `INSERT INTO appointments (inquiry_id, order_id, name, phone, address, starts_at, duration_min, kind, status, assignee, notes)
           VALUES (@inquiry_id, @order_id, @name, @phone, @address, @starts_at, @duration_min, @kind, @status, @assignee, @notes)`,
        )
        .run(a).lastInsertRowid,
    );
  },
  updateAppointment(id: number, f: Partial<Pick<Appointment, "status" | "assignee" | "order_id">>) {
    const keys = Object.keys(f);
    if (!keys.length) return;
    db().prepare(`UPDATE appointments SET ${keys.map((k) => `${k} = @${k}`).join(", ")} WHERE id = @id`).run({ ...f, id });
  },

  // ---------- Kennzahlen ----------
  stats() {
    const d = db();
    const one = <T,>(sql: string, ...p: unknown[]) => d.prepare(sql).get(...p) as T;
    const now = new Date().toISOString();
    const week = new Date(Date.now() + 7 * 86400000).toISOString();
    return {
      newInquiries: one<{ n: number }>("SELECT COUNT(*) n FROM inquiries WHERE status = 'new'").n,
      activeOrders: one<{ n: number }>("SELECT COUNT(*) n FROM orders WHERE status NOT IN ('done','cancelled')").n,
      appointmentsWeek: one<{ n: number }>("SELECT COUNT(*) n FROM appointments WHERE starts_at >= ? AND starts_at < ? AND status != 'cancelled'", now.slice(0, 10), week).n,
      openRequests: one<{ n: number }>("SELECT COUNT(*) n FROM appointments WHERE status = 'requested'").n,
      outstanding: d
        .prepare(
          `SELECT currency, SUM(total - paid) AS open FROM (${ORDER_SELECT} WHERE o.status NOT IN ('cancelled')) GROUP BY currency`,
        )
        .all() as { currency: string; open: number }[],
      byStatus: d.prepare("SELECT status, COUNT(*) n FROM orders GROUP BY status").all() as { status: string; n: number }[],
    };
  },
};
