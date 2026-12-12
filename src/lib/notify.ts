import "server-only";
import { SITE } from "./site";

/**
 * E-Mail-Benachrichtigung an das Unternehmen über Resend (https://resend.com).
 * Empfänger: NOTIFY_EMAIL (Standard siehe unten). Ohne RESEND_API_KEY wird nichts gesendet –
 * Anfragen landen trotzdem im Dashboard.
 * Hinweis: Solange keine eigene Domain bei Resend verifiziert ist (NOTIFY_FROM), stellt Resend
 * nur an die E-Mail-Adresse zu, mit der das Resend-Konto angelegt wurde.
 */
export const NOTIFY_TO = process.env.NOTIFY_EMAIL ?? "ayarrashid80@gmail.com";

export type Mail = { subject: string; rows: [string, string | null | undefined][]; text?: string | null; links?: [string, string][]; replyTo?: string | null };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function notify(mail: Mail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const rows = mail.rows.filter((r): r is [string, string] => Boolean(r[1]));
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;color:#151412;max-width:560px">
<h2 style="margin:0 0 12px">${esc(mail.subject)}</h2>
<table style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#6e675e;vertical-align:top">${esc(k)}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`).join("")}</table>
${mail.text ? `<p style="white-space:pre-line;background:#f3efe7;padding:12px;border-radius:8px">${esc(mail.text)}</p>` : ""}
${(mail.links ?? []).map(([l, u]) => `<p><a href="${esc(u)}" style="display:inline-block;background:#151412;color:#f3efe7;padding:10px 16px;border-radius:999px;text-decoration:none">${esc(l)}</a></p>`).join("")}
</div>`;
  const text = [...rows.map(([k, v]) => `${k}: ${v}`), mail.text ? `\n${mail.text}` : "", ...(mail.links ?? []).map(([l, u]) => `\n${l}: ${u}`)].join("\n");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM ?? "NVAR Website <onboarding@resend.dev>",
        to: [NOTIFY_TO],
        subject: mail.subject,
        html,
        text,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
    });
    if (!res.ok) console.error("notify failed", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("notify failed", e);
    return false;
  }
}

export const siteLink = (path: string) => `${SITE.url}${path}`;
