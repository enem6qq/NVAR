"use server";
import { z } from "zod";
import { repo } from "./repo";
import { notify } from "./notify";
import { isBookable } from "./booking";
import { BOOKING, CATEGORIES } from "./constants";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40).regex(/^[+\d\s()\-]+$/),
  email: z.union([z.literal(""), z.string().trim().email().max(160)]).optional(),
  address: z.string().trim().max(240).optional(),
  category: z.enum(CATEGORIES).optional().or(z.literal("")),
  message: z.string().trim().max(4000).optional(),
  preferred: z.enum(["phone", "whatsapp", "email"]).default("phone"),
  slot: z.string().optional(),
  config: z.string().max(6000).optional(),
  ref: z.string().max(40).optional(),
  locale: z.string().max(5).optional(),
  website: z.string().max(0).optional(), // Honeypot
});

export type PublicFormState = { ok: boolean; booking?: boolean; error?: string; values?: Record<string, string> } | null;

export async function submitInquiry(_prev: PublicFormState, fd: FormData): Promise<PublicFormState> {
  const raw = Object.fromEntries(Array.from(fd.entries()).map(([k, v]) => [k, typeof v === "string" ? v : ""]));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid", values: raw };
  const d = parsed.data;

  let config: string | null = null;
  if (d.config) {
    try {
      config = JSON.stringify(JSON.parse(d.config));
    } catch {
      config = null;
    }
  }
  const message = [d.ref ? `Referenz: ${d.ref}` : null, d.message || null].filter(Boolean).join("\n") || null;

  const inquiryId = await repo.createInquiry({
    name: d.name,
    phone: d.phone,
    email: d.email || null,
    address: d.address || null,
    category: d.category || null,
    message,
    preferred_contact: d.preferred,
    source: config ? "configurator" : "web",
    config_json: config,
    locale: d.locale ?? null,
  });

  let booking = false;
  if (d.slot) {
    const booked = await repo.bookedSlots(new Date().toISOString().slice(0, 10));
    if (!isBookable(d.slot, booked)) return { ok: false, error: "slot", values: raw };
    await repo.createAppointment({
      inquiry_id: inquiryId,
      order_id: null,
      name: d.name,
      phone: d.phone,
      address: d.address || null,
      starts_at: d.slot,
      duration_min: BOOKING.durationMin,
      kind: "measure",
      status: "requested",
      assignee: null,
      notes: null,
    });
    await repo.setInquiryStatus(inquiryId, "scheduled");
    booking = true;
  }

  await notify(`Neue ${booking ? "Terminanfrage" : "Anfrage"}: ${d.name}`, [
    `Name: ${d.name}`,
    `Telefon: ${d.phone} (bevorzugt: ${d.preferred})`,
    d.email ? `E-Mail: ${d.email}` : null,
    d.address ? `Adresse: ${d.address}` : null,
    d.category ? `Kategorie: ${d.category}` : null,
    d.slot ? `Wunschtermin: ${d.slot}` : null,
    message ? `\n${message}` : null,
    config ? `\nKonfiguration: ${config}` : null,
  ]);

  return { ok: true, booking };
}
