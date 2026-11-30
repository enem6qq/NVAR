import { defineRouting } from "next-intl/routing";

export const locales = ["de", "en", "ar", "ckb"] as const;
export type Locale = (typeof locales)[number];

export const rtlLocales: Locale[] = ["ar", "ckb"];

export const localeNames: Record<Locale, string> = {
  de: "Deutsch",
  en: "English",
  ar: "العربية",
  ckb: "کوردی",
};

export const routing = defineRouting({
  locales,
  defaultLocale: "de",
  localePrefix: "always",
});

export function dirFor(locale: string) {
  return rtlLocales.includes(locale as Locale) ? "rtl" : "ltr";
}
