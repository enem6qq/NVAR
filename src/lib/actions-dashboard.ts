"use server";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { repo } from "./repo";
import { requireUser } from "./auth";
import { createSession, SESSION_COOKIE } from "./session";
import { saveUpload, uploadTarget, removeFile, FILE_EXTENSIONS, MAX_FILE_MB } from "./storage";
import { encodeConfig, sanitize } from "./configurator";
import { APPOINTMENT_KINDS, APPOINTMENT_STATUSES, CATEGORIES, CURRENCIES, INQUIRY_STATUSES, ITEM_TYPES, ORDER_STATUSES, PAYMENT_METHODS } from "./constants";

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};
const numOrNull = (fd: FormData, k: string) => {
  const v = str(fd, k)?.replace(",", ".");
  const n = v == null ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
};
const id = (fd: FormData, k = "id") => z.coerce.number().int().positive().parse(fd.get(k));
const refresh = () => revalidatePath("/[locale]/dashboard", "layout");
const loc = (fd: FormData) => (str(fd, "locale") ?? "de").replace(/[^a-z]/g, "");

/* ---------- Login ---------- */
export async function login(_: unknown, fd: FormData) {
  if (process.env.NODE_ENV === "production" && (!process.env.DASHBOARD_PASSWORD || (process.env.SESSION_SECRET ?? "").length < 16)) {
    return { error: true, setup: true, user: "", db: "" };
  }
  const pw = str(fd, "password") ?? "";
  const user = (str(fd, "user") ?? "Team").slice(0, 40);
  const expected = process.env.DASHBOARD_PASSWORD ?? (process.env.NODE_ENV === "production" ? "" : "nvar");
  const a = Buffer.from(pw), b = Buffer.from(expected);
  if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    await new Promise((r) => setTimeout(r, 600));
    return { error: true, setup: false, user, db: "" };
  }
  // Erst prüfen, ob die Datenbank erreichbar ist – sonst bliebe das Dashboard einfach leer
  const dbProblem = await (await import("./db")).dbError();
  if (dbProblem) return { error: true, setup: false, user, db: dbProblem };
  const s = await createSession(user);
  (await cookies()).set(SESSION_COOKIE, s.value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: s.maxAge, path: "/" });
  const next = str(fd, "next");
  redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : `/${loc(fd)}/dashboard`);
}

export async function logout(fd: FormData) {
  (await cookies()).delete(SESSION_COOKIE);
  redirect(`/${loc(fd)}/dashboard/login`);
}

/* ---------- Anfragen ---------- */
export async function createInquiryManual(fd: FormData) {
  await requireUser();
  const name = z.string().min(2).parse(str(fd, "name"));
  const phone = z.string().min(5).parse(str(fd, "phone"));
  await repo.createInquiry({
    name,
    phone,
    email: str(fd, "email"),
    address: str(fd, "address"),
    category: z.enum(CATEGORIES).nullable().catch(null).parse(str(fd, "category")),
    message: str(fd, "message"),
    preferred_contact: "phone",
    source: z.enum(["phone", "walkin", "whatsapp", "web"]).catch("phone").parse(str(fd, "source")),
    config_json: null,
    locale: null,
  });
  refresh();
}

export async function setInquiryStatus(fd: FormData) {
  await requireUser();
  await repo.setInquiryStatus(id(fd), z.enum(INQUIRY_STATUSES).parse(str(fd, "status")));
  refresh();
}

export async function convertInquiry(fd: FormData) {
  const user = await requireUser();
  const inq = await repo.inquiry(id(fd));
  if (!inq) throw new Error("Anfrage nicht gefunden");
  const customerId = await repo.findOrCreateCustomer(inq);
  const orderId = await repo.createOrder({
    customer_id: customerId,
    inquiry_id: inq.id,
    title: str(fd, "title") ?? (inq.message?.split("\n")[0].slice(0, 80) || "Neuer Auftrag"),
    address: inq.address,
    currency: z.enum(CURRENCIES).catch("IQD").parse(str(fd, "currency")),
    notes: [inq.message, inq.config_json ? `Konfiguration: ${inq.config_json}` : null].filter(Boolean).join("\n\n") || null,
  });
  await repo.addEvent(orderId, `Aus Anfrage #${inq.id} erstellt (${user})`);
  await repo.setInquiryStatus(inq.id, "converted");
  // offene Termine der Anfrage an den Auftrag hängen
  for (const a of (await repo.appointments()).filter((a) => a.inquiry_id === inq.id)) await repo.updateAppointment(a.id, { order_id: orderId });
  await repo.linkInquiry(inq.id, customerId, orderId);
  refresh();
  redirect(`/${loc(fd)}/dashboard/orders/${orderId}`);
}

/* ---------- Aufträge ---------- */
export async function createOrder(fd: FormData) {
  await requireUser();
  const customerId = await repo.findOrCreateCustomer({
    name: z.string().min(2).parse(str(fd, "name")),
    phone: z.string().min(5).parse(str(fd, "phone")),
    address: str(fd, "address"),
  });
  const orderId = await repo.createOrder({
    customer_id: customerId,
    title: z.string().min(2).parse(str(fd, "title")),
    address: str(fd, "address"),
    currency: z.enum(CURRENCIES).catch("IQD").parse(str(fd, "currency")),
  });
  refresh();
  redirect(`/${loc(fd)}/dashboard/orders/${orderId}`);
}

export async function updateOrderStatus(fd: FormData) {
  const user = await requireUser();
  const orderId = id(fd);
  const status = z.enum(ORDER_STATUSES).parse(str(fd, "status"));
  await repo.updateOrder(orderId, { status });
  await repo.addEvent(orderId, `Status → ${str(fd, "label") ?? status} (${user})`);
  refresh();
}

export async function updateOrder(fd: FormData) {
  await requireUser();
  await repo.updateOrder(id(fd), {
    title: z.string().min(2).parse(str(fd, "title")),
    address: str(fd, "address"),
    currency: z.enum(CURRENCIES).parse(str(fd, "currency")),
    due_date: str(fd, "due_date"),
    discount: Math.max(0, Math.round(numOrNull(fd, "discount") ?? 0)),
    notes: str(fd, "notes"),
  });
  refresh();
}

/* ---------- Aufmaß ---------- */
export async function addMeasurement(fd: FormData) {
  const user = await requireUser();
  const orderId = id(fd, "order_id");
  const mId = await repo.addMeasurement({
    order_id: orderId,
    room: z.string().min(1).max(60).parse(str(fd, "room")),
    item_type: z.enum(ITEM_TYPES).parse(str(fd, "item_type")),
    width_cm: numOrNull(fd, "width_cm"),
    height_cm: numOrNull(fd, "height_cm"),
    depth_cm: numOrNull(fd, "depth_cm"),
    quantity: Math.max(1, Math.round(numOrNull(fd, "quantity") ?? 1)),
    decor: str(fd, "decor"),
    notes: str(fd, "notes"),
    measured_by: user,
  });
  await savePhotos(fd, orderId, mId);
  refresh();
}

async function savePhotos(fd: FormData, orderId: number, measurementId: number | null) {
  const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  for (const f of files.slice(0, 10)) {
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type) || f.size > 12 * 1024 * 1024) continue;
    const ext = f.type.split("/")[1].replace("jpeg", "jpg");
    const name = `${orderId}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    await saveUpload(name, Buffer.from(await f.arrayBuffer()), f.type);
    await repo.addPhoto(orderId, measurementId, name);
  }
}

export async function addOrderPhotos(fd: FormData) {
  await requireUser();
  await savePhotos(fd, id(fd, "order_id"), null);
  refresh();
}

export async function deleteMeasurement(fd: FormData) {
  await requireUser();
  await repo.deleteMeasurement(id(fd));
  refresh();
}

/* ---------- Dateien (SketchUp, PDF, 3D-Modelle) ---------- */
const FILE_PATH = /^files\/(\d+)-[a-z0-9]+\.[a-z0-9]+$/;

/** Schritt 1: Ziel für den direkten Upload aus dem Browser anfordern */
export async function prepareFileUpload(orderId: number, name: string, size: number) {
  await requireUser();
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  if (!FILE_EXTENSIONS.includes(ext)) return { error: "type" as const };
  if (!(size > 0) || size > MAX_FILE_MB * 1024 * 1024) return { error: "size" as const };
  if (!(await repo.order(orderId))) return { error: "order" as const };
  const filePath = `files/${orderId}-${Date.now().toString(36)}${crypto.randomBytes(5).toString("hex")}.${ext}`;
  try {
    return { path: filePath, url: await uploadTarget(filePath) };
  } catch (e) {
    console.error("prepareFileUpload", e);
    return { error: "storage" as const };
  }
}

/** Schritt 2: nach erfolgreichem Upload in der Datenbank eintragen */
export async function registerFile(orderId: number, name: string, filePath: string, size: number) {
  const user = await requireUser();
  const m = FILE_PATH.exec(filePath);
  if (!m || Number(m[1]) !== orderId) throw new Error("Ungültiger Dateipfad");
  await repo.addFile({ order_id: orderId, name: name.slice(0, 200), path: filePath, size: Math.round(size), created_by: user });
  await repo.touchOrder(orderId);
  refresh();
}

export async function unpublishFile(fd: FormData) {
  fd.set("public", "0");
  return setFilePublic(fd);
}
export async function setFilePublic(fd: FormData) {
  await requireUser();
  const f = await repo.file(id(fd));
  if (!f || !f.name.toLowerCase().endsWith(".glb")) return;
  const publish = str(fd, "public") !== "0";
  await repo.setFilePublic(f.id, publish, publish ? (str(fd, "title") ?? f.name.replace(/\.glb$/i, "")).slice(0, 120) : f.public_title);
  refresh();
  revalidatePath("/[locale]/projects", "page");
}

export async function deleteFile(fd: FormData) {
  await requireUser();
  const f = await repo.file(id(fd));
  if (!f) return;
  await removeFile(f.path);
  await repo.deleteFile(f.id);
  refresh();
}

/* ---------- 3D-Entwürfe ---------- */
export async function saveDesign(fd: FormData) {
  const user = await requireUser();
  const config = sanitize(JSON.parse(z.string().max(20000).parse(str(fd, "config"))));
  const data = {
    order_id: numOrNull(fd, "order_id"),
    name: z.string().min(1).max(120).parse(str(fd, "name")),
    config_json: JSON.stringify(config),
  };
  let designId = numOrNull(fd, "id");
  if (designId && !str(fd, "copy")) await repo.updateDesign(designId, data);
  else designId = await repo.createDesign({ ...data, created_by: user });
  if (data.order_id) await repo.touchOrder(data.order_id);
  refresh();
  redirect(`/${loc(fd)}/dashboard/planner?design=${designId}&saved=1&c=${encodeConfig(config)}`);
}
// Werte von Absende-Knöpfen kommen bei Server-Aktionen nicht an → eigene Aktion für „Als Kopie“
export async function saveDesignCopy(fd: FormData) {
  fd.set("copy", "1");
  return saveDesign(fd);
}
export async function deleteDesign(fd: FormData) {
  await requireUser();
  await repo.deleteDesign(id(fd));
  refresh();
}

/* ---------- Angebot ---------- */
export async function addQuoteItem(fd: FormData) {
  await requireUser();
  await repo.addQuoteItem({
    order_id: id(fd, "order_id"),
    description: z.string().min(1).max(300).parse(str(fd, "description")),
    qty: numOrNull(fd, "qty") ?? 1,
    unit_price: Math.round(numOrNull(fd, "unit_price") ?? 0),
  });
  refresh();
}
export async function deleteQuoteItem(fd: FormData) {
  await requireUser();
  await repo.deleteQuoteItem(id(fd));
  refresh();
}

/* ---------- Zahlungen ---------- */
export async function addPayment(fd: FormData) {
  const user = await requireUser();
  const orderId = id(fd, "order_id");
  const amount = Math.round(z.number().positive().parse(numOrNull(fd, "amount")));
  await repo.addPayment({
    order_id: orderId,
    amount,
    method: z.enum(PAYMENT_METHODS).parse(str(fd, "method")),
    paid_at: str(fd, "paid_at") ?? new Date().toISOString().slice(0, 10),
    note: str(fd, "note"),
  });
  await repo.addEvent(orderId, `Zahlung erfasst: ${amount} (${user})`);
  refresh();
}
export async function deletePayment(fd: FormData) {
  await requireUser();
  await repo.deletePayment(id(fd));
  refresh();
}

/* ---------- Termine ---------- */
export async function createAppointment(fd: FormData) {
  await requireUser();
  const when = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).parse(str(fd, "starts_at"));
  const orderId = numOrNull(fd, "order_id");
  await repo.createAppointment({
    inquiry_id: null,
    order_id: orderId,
    name: z.string().min(2).parse(str(fd, "name")),
    phone: str(fd, "phone"),
    address: str(fd, "address"),
    starts_at: `${when}:00+03:00`,
    duration_min: Math.round(numOrNull(fd, "duration_min") ?? 90),
    kind: z.enum(APPOINTMENT_KINDS).parse(str(fd, "kind")),
    status: "confirmed",
    assignee: str(fd, "assignee"),
    notes: str(fd, "notes"),
  });
  refresh();
}
export async function setAppointmentStatus(fd: FormData) {
  await requireUser();
  await repo.updateAppointment(id(fd), { status: z.enum(APPOINTMENT_STATUSES).parse(str(fd, "status")) });
  refresh();
}
