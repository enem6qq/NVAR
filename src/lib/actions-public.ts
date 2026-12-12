"use server";
import { z } from "zod";
import { repo } from "./repo";
import { notify, siteLink } from "./notify";
import { encodeConfig, sanitize } from "./configurator";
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

  // 1) In der Datenbank speichern (Dashboard)
  let saved = false;
  let booking = false;
  try {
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
    saved = true;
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
  } catch (e) {
    console.error("inquiry could not be stored", e);
  }

  // 2) E-Mail an das Unternehmen
  let configLine: string | null = null;
  let configLink: [string, string][] = [];
  if (config) {
    const c = sanitize(JSON.parse(config));
    configLine =
      c.type === "kitchen"
        ? `Küche (${c.layout}) ${c.width} cm${c.island ? ` + Insel ${c.islandWidth}×${c.islandDepth}` : ""}`
        : c.type === "table"
          ? `Tisch ${c.width}×${c.depth}×${c.height} cm`
          : `Schrank ${c.width}×${c.height}×${c.depth} cm, ${c.doors} Türen`;
    configLink = [["Konfiguration in 3D öffnen", siteLink(`/de/dashboard/planner?c=${encodeConfig(c)}`)]];
  }
  const mailed = await notify({
    subject: `${config ? "Neue Konfiguration" : d.slot ? "Neue Terminanfrage" : "Neue Anfrage"}: ${d.name}`,
    rows: [
      ["Name", d.name],
      ["Telefon", d.phone],
      ["Kontakt per", d.preferred],
      ["E-Mail", d.email],
      ["Adresse", d.address],
      ["Kategorie", d.category],
      ["Wunschtermin", d.slot ? d.slot.replace("T", " ").slice(0, 16) : null],
      ["Konfiguration", configLine],
    ],
    text: message,
    links: [...configLink, ["Anfragen im Dashboard", siteLink("/de/dashboard/inquiries")]],
    replyTo: d.email || null,
  });

  // Nur wenn weder Speichern noch E-Mail geklappt hat, bekommt der Kunde einen Fehler
  if (!saved && !mailed) return { ok: false, error: "server", values: raw };
  return { ok: true, booking };
}
