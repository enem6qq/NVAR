const intlLocale = (l: string) => (l === "ckb" ? "ar-IQ" : l === "ar" ? "ar-IQ" : l === "en" ? "en-GB" : "de-DE");

export function money(amount: number, currency: string, locale = "de") {
  try {
    return new Intl.NumberFormat(intlLocale(locale), {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "IQD" ? 0 : 2,
      minimumFractionDigits: 0,
      numberingSystem: "latn",
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

// Termine/Zeitstempel immer in Ortszeit Sulaimaniyya anzeigen
export function dateTime(iso: string, locale = "de", opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) {
  const d = new Date(iso.includes("T") || iso.includes("+") ? iso : iso.replace(" ", "T") + "Z");
  return new Intl.DateTimeFormat(intlLocale(locale), { ...opts, timeZone: "Asia/Baghdad", numberingSystem: "latn" }).format(d);
}
export const dateOnly = (iso: string, locale = "de") => dateTime(iso.length === 10 ? `${iso}T12:00:00+03:00` : iso, locale, { day: "2-digit", month: "2-digit", year: "numeric" });

export const num = (n: number | null | undefined) => (n == null ? "–" : Number.isInteger(n) ? String(n) : n.toFixed(1));
