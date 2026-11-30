import "server-only";

// Optionale E-Mail-Benachrichtigung über Resend. Ohne API-Key passiert nichts –
// Anfragen landen trotzdem im Dashboard.
export async function notify(subject: string, lines: (string | null | undefined)[]) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL;
  if (!key || !to) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM ?? "NVAR Website <onboarding@resend.dev>",
        to: [to],
        subject,
        text: lines.filter(Boolean).join("\n"),
      }),
    });
  } catch (e) {
    console.error("notify failed", e);
  }
}
