"use client";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { localeNames, locales, type Locale } from "@/i18n/routing";
import { Globe } from "lucide-react";

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  return (
    <label className={`relative inline-flex items-center gap-1.5 text-sm ${className}`}>
      <Globe size={16} aria-hidden className="opacity-70" />
      <span className="sr-only">{t("language")}</span>
      <select
        value={locale}
        onChange={(e) => {
          const qs = search.toString();
          router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { locale: e.target.value as Locale });
        }}
        className="cursor-pointer appearance-none bg-transparent pe-1 font-medium outline-none"
      >
        {locales.map((l) => (
          <option key={l} value={l}>
            {localeNames[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
