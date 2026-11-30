import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";

type Messages = Record<string, unknown>;

function deepMerge(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base };
  for (const [k, v] of Object.entries(override)) {
    const b = out[k];
    out[k] =
      v && typeof v === "object" && !Array.isArray(v) && b && typeof b === "object"
        ? deepMerge(b as Messages, v as Messages)
        : v;
  }
  return out;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  // Noch nicht übersetzte Texte fallen auf Englisch (bzw. Deutsch) zurück,
  // damit Arabisch/Kurdisch schrittweise ergänzt werden kann.
  const de = (await import(`../../messages/de.json`)).default as Messages;
  const own = (await import(`../../messages/${locale}.json`)).default as Messages;
  let messages = own;
  if (locale !== "de") {
    const en = (await import(`../../messages/en.json`)).default as Messages;
    messages = deepMerge(deepMerge(de, en), own);
  }

  return { locale, messages, timeZone: "Asia/Baghdad" };
});
