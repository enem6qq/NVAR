"use client";
import { useActionState, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Box } from "lucide-react";
import { submitInquiry, type PublicFormState } from "@/lib/actions-public";
import { CATEGORIES } from "@/lib/constants";
import type { Day } from "@/lib/booking";

function fmt(locale: string, date: string, opts: Intl.DateTimeFormatOptions) {
  const d = new Date(`${date}T12:00:00Z`);
  try {
    return new Intl.DateTimeFormat(locale === "ckb" ? "ckb-IQ" : locale, { ...opts, timeZone: "UTC" }).format(d);
  } catch {
    return new Intl.DateTimeFormat("en", { ...opts, timeZone: "UTC" }).format(d);
  }
}

export function ContactForm({ days, initialTab, category, refId, config }: { days: Day[]; initialTab: "inquiry" | "booking"; category?: string; refId?: string; config?: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const [tab, setTab] = useState(initialTab);
  const [state, action, pending] = useActionState<PublicFormState, FormData>(submitInquiry, null);
  const firstOpen = days.find((d) => !d.closed && d.slots.some((s) => !s.taken));
  const [day, setDay] = useState(firstOpen?.date ?? "");
  const [slot, setSlot] = useState("");
  const v = state?.values ?? {};
  const current = useMemo(() => days.find((d) => d.date === day), [days, day]);

  const configJson = useMemo(() => {
    if (!config) return "";
    try {
      return decodeURIComponent(escape(atob(config)));
    } catch {
      return "";
    }
  }, [config]);
  const configType = useMemo(() => {
    try {
      return (JSON.parse(configJson) as { type?: string }).type;
    } catch {
      return undefined;
    }
  }, [configJson]);
  const defaultCategory = category ?? (configType === "wardrobe" ? "wardrobe" : configType === "table" ? "table" : configType === "kitchen" ? "kitchen" : "");

  if (state?.ok) {
    return (
      <div className="rounded-2xl border border-line bg-card p-10 text-center sm:p-16">
        <CheckCircle2 className="mx-auto text-ok" size={48} />
        <h2 className="font-display mt-6 text-3xl font-bold">{t("contact.successTitle")}</h2>
        <p className="mx-auto mt-3 max-w-md text-muted">{state.booking ? t("contact.successBooking") : t("contact.successText")}</p>
      </div>
    );
  }

  return (
    <form action={action} className="rounded-2xl border border-line bg-card p-5 sm:p-8">
      <div role="tablist" className="mb-8 grid grid-cols-2 rounded-full bg-paper-2 p-1 text-sm font-semibold">
        {(["inquiry", "booking"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-full px-4 py-2.5 transition ${tab === k ? "bg-ink text-paper shadow" : "text-ink-2 hover:text-ink"}`}
          >
            {k === "inquiry" ? t("contact.tabInquiry") : t("contact.tabBooking")}
          </button>
        ))}
      </div>

      {tab === "booking" && (
        <fieldset className="mb-8">
          <legend className="label">{t("contact.chooseDay")}</legend>
          <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
            {days.map((d) => {
              const full = !d.closed && d.slots.every((s) => s.taken);
              const disabled = d.closed || full;
              return (
                <button
                  key={d.date}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setDay(d.date);
                    setSlot("");
                  }}
                  className={`flex w-[4.6rem] shrink-0 snap-start flex-col items-center rounded-xl border px-2 py-3 text-center transition ${
                    day === d.date ? "border-ink bg-ink text-paper" : "border-line bg-paper hover:border-ink"
                  } disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <span className="text-xs uppercase opacity-70">{fmt(locale, d.date, { weekday: "short" })}</span>
                  <span className="font-display text-2xl font-bold">{fmt(locale, d.date, { day: "numeric" })}</span>
                  <span className="text-[0.7rem] opacity-70">{d.closed ? t("contact.closed") : fmt(locale, d.date, { month: "short" })}</span>
                </button>
              );
            })}
          </div>
          {current && !current.closed && (
            <>
              <p className="label mt-5">{t("contact.chooseTime")}</p>
              <div className="flex flex-wrap gap-2" dir="ltr">
                {current.slots.map((s) => (
                  <button
                    key={s.iso}
                    type="button"
                    disabled={s.taken}
                    onClick={() => setSlot(s.iso)}
                    className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      slot === s.iso ? "border-accent bg-accent text-accent-ink" : "border-line bg-paper hover:border-ink"
                    } disabled:cursor-not-allowed disabled:line-through disabled:opacity-40`}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            </>
          )}
          <input type="hidden" name="slot" value={tab === "booking" ? slot : ""} />
        </fieldset>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">{t("common.name")} *</label>
          <input id="name" name="name" defaultValue={v.name} required minLength={2} autoComplete="name" className="field" />
        </div>
        <div>
          <label className="label" htmlFor="phone">{t("common.phone")} *</label>
          <input id="phone" name="phone" defaultValue={v.phone} required type="tel" inputMode="tel" autoComplete="tel" placeholder="+964 7xx xxx xxxx" className="field" dir="ltr" />
        </div>
        <div>
          <label className="label" htmlFor="email">{t("common.email")} <span className="font-normal text-muted">({t("common.optional")})</span></label>
          <input id="email" name="email" defaultValue={v.email} type="email" autoComplete="email" className="field" dir="ltr" />
        </div>
        <div>
          <label className="label" htmlFor="address">{t("common.address")}{tab === "booking" && " *"}</label>
          <input id="address" name="address" defaultValue={v.address} required={tab === "booking"} autoComplete="street-address" className="field" />
        </div>
        <div>
          <label className="label" htmlFor="category">{t("contact.category")}</label>
          <select id="category" name="category" defaultValue={v.category ?? defaultCategory} className="field">
            <option value="">—</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(`categories.${c}`)}</option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="label">{t("contact.preferred")}</legend>
          <div className="flex flex-wrap gap-2">
            {(["phone", "whatsapp", "email"] as const).map((p, i) => (
              <label key={p} className="cursor-pointer">
                <input type="radio" name="preferred" value={p} defaultChecked={v.preferred ? v.preferred === p : i === 0} className="peer sr-only" />
                <span className="inline-block rounded-full border border-line px-4 py-2 text-sm font-medium transition peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                  {t(`common.${p}`)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="message">{t("contact.message")}</label>
          <textarea id="message" name="message" defaultValue={v.message} rows={5} placeholder={t("contact.messagePlaceholder")} className="field resize-y" />
        </div>
      </div>

      {configJson && (
        <p className="mt-5 flex items-center gap-2 rounded-lg bg-accent/20 px-4 py-3 text-sm font-medium">
          <Box size={16} /> {t("contact.configAttached")}
        </p>
      )}
      <input type="hidden" name="config" value={configJson} />
      <input type="hidden" name="ref" value={refId ?? ""} />
      <input type="hidden" name="locale" value={locale} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      {state?.error && <p className="mt-5 rounded-lg bg-bad/10 px-4 py-3 text-sm text-bad">{t("contact.error")}</p>}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted">{t("contact.privacy")}</p>
        <button disabled={pending || (tab === "booking" && !slot)} className="btn btn-primary disabled:opacity-50">
          {pending ? t("contact.sending") : tab === "booking" ? t("contact.submitBooking") : t("contact.submit")}
        </button>
      </div>
    </form>
  );
}
