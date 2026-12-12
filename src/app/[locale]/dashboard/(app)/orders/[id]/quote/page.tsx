import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MessageCircle, Mail } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { money, dateOnly, num } from "@/lib/format";
import { SITE, waHref } from "@/lib/site";
import { CURRENCIES } from "@/lib/constants";
import { dirFor, localeNames, type Locale } from "@/i18n/routing";
import { PrintButton } from "@/components/dash/PrintButton";

const LANGS = ["de", "en", "ar", "ckb"] as const;

export default async function QuotePage({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ lang?: string; cur?: string; rate?: string }> }) {
  const { locale, id } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const o = await repo.order(Number(id));
  if (!o) notFound();
  const ui = await getTranslations("dashboard.quote"); // Bedienelemente in der Dashboard-Sprache
  // Sprache des Dokuments unabhängig von der Dashboard-Sprache
  const lang = (LANGS as readonly string[]).includes(sp.lang ?? "") ? (sp.lang as string) : locale;
  const t = await getTranslations({ locale: lang });
  const q = (k: string, v?: Record<string, string>) => t(`dashboard.quote.${k}`, v);
  // Währung des Dokuments: Auftragswährung oder umgerechnet mit eingegebenem Kurs (IQD je 1 USD)
  const cur = (CURRENCIES as readonly string[]).includes(sp.cur ?? "") ? (sp.cur as string) : o.currency;
  const rate = Number((sp.rate ?? "").replace(",", "."));
  const rateOk = Number.isFinite(rate) && rate > 0;
  const converted = cur !== o.currency && rateOk;
  const docCur = converted ? cur : o.currency;
  const conv = (n: number) => (!converted ? n : o.currency === "IQD" ? n / rate : Math.round(n * rate));
  const href = (l: string) => `/dashboard/orders/${o.id}/quote?lang=${l}${sp.cur ? `&cur=${cur}` : ""}${rateOk ? `&rate=${rate}` : ""}`;
  const [customer, items, inquiries] = await Promise.all([repo.customer(o.customer_id), repo.quoteItems(o.id), repo.inquiries()]);
  const email = customer?.email ?? inquiries.find((i) => i.order_id === o.id)?.email ?? null;
  const m$ = (n: number) => money(conv(n), docCur, lang);
  const subtotal = items.reduce((s, i) => s + i.qty * i.unit_price, 0);
  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
  const message = q("message", { name: o.customer_name, number: o.number, total: m$(o.total) });

  return (
    <>
      <div className="no-print mb-6 space-y-3">
        <Link href={`/dashboard/orders/${o.id}`} className="text-sm text-muted hover:text-ink">← {ui("back")}</Link>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-xl border border-line bg-card p-3">
          <div>
            <p className="label">{ui("language")}</p>
            <div className="flex gap-1.5">
              {LANGS.map((l) => (
                <Link key={l} href={href(l)} className={`btn btn-sm ${l === lang ? "btn-primary" : "btn-ghost"}`}>{localeNames[l as Locale]}</Link>
              ))}
            </div>
          </div>
          <form className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="lang" value={lang} />
            <div>
              <label className="label" htmlFor="cur">{ui("currency")}</label>
              <select id="cur" name="cur" defaultValue={cur} className="field !w-auto !py-1.5 text-sm">
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="rate">{ui("rate")}</label>
              <input id="rate" name="rate" type="number" min="1" step="1" defaultValue={rateOk ? rate : ""} placeholder="z. B. 1450" className="field !w-32 !py-1.5 text-sm" dir="ltr" />
            </div>
            <button className="btn btn-ghost btn-sm">{ui("apply")}</button>
          </form>
        </div>
        {cur !== o.currency && !rateOk && <p className="rounded-lg bg-accent/25 px-3 py-2 text-sm">{ui("rateMissing", { currency: o.currency })}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <PrintButton label={ui("print")} />
          <a href={waHref(message, o.customer_phone)} target="_blank" rel="noopener" className="btn btn-ghost btn-sm"><MessageCircle size={15} /> {ui("sendWhatsapp")}</a>
          {email && (
            <a href={`mailto:${email}?subject=${encodeURIComponent(`${q("doc")} ${o.number} – NVAR`)}&body=${encodeURIComponent(message)}`} className="btn btn-ghost btn-sm"><Mail size={15} /> {ui("sendMail")}</a>
          )}
        </div>
        <p className="text-sm text-muted">{ui("printHint")}</p>
      </div>

      <article lang={lang} dir={dirFor(lang)} className="mx-auto max-w-3xl rounded-2xl border border-line bg-white p-8 text-[15px] print:max-w-none print:rounded-none print:border-0 print:p-0 sm:p-12">
        <header className="flex items-start justify-between gap-6 border-b border-line pb-6">
          <div className="flex items-center gap-3" dir="ltr">
            <Image src="/brand/logo-mark.png" alt="" width={44} height={44} />
            <span className="font-display text-3xl font-extrabold">NVAR</span>
          </div>
          <div className="text-end text-sm text-muted">
            <p>{t("contact.workshopAddress")}</p>
            <p dir="ltr">{SITE.phone}</p>
            <p>{SITE.email}</p>
          </div>
        </header>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">{q("customer")}</p>
            <p className="mt-1 text-lg font-semibold">{o.customer_name}</p>
            {o.address && <p className="text-muted">{o.address}</p>}
            <p className="text-muted" dir="ltr">{o.customer_phone}</p>
          </div>
          <dl className="text-end text-sm">
            <div><dt className="inline text-muted">{q("docNo")} </dt><dd className="inline font-semibold">{o.number}</dd></div>
            <div><dt className="inline text-muted">{q("date")} </dt><dd className="inline font-semibold">{dateOnly(today, lang)}</dd></div>
          </dl>
        </div>

        <h1 className="font-display mt-10 text-2xl font-bold">{q("doc")}: {o.title}</h1>

        {items.length === 0 ? (
          <p className="mt-6 rounded-lg bg-accent/25 px-4 py-3 text-sm">{ui("noItems")}</p>
        ) : (
          <table className="mt-6 w-full text-sm">
            <thead>
              <tr className="border-b-2 border-ink text-xs uppercase tracking-wide">
                <th className="w-8 py-2 text-start">#</th>
                <th className="py-2 text-start">{q("position")}</th>
                <th className="py-2 px-3 text-end">{q("qty")}</th>
                <th className="py-2 px-3 text-end">{q("unitPrice")}</th>
                <th className="py-2 px-3 text-end">{q("sum")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((i, n) => (
                <tr key={i.id}>
                  <td className="py-2.5 text-muted">{n + 1}</td>
                  <td className="py-2.5 pe-3">{i.description}</td>
                  <td className="py-2.5 px-3 text-end tabular-nums">{num(i.qty)}</td>
                  <td className="py-2.5 px-3 text-end tabular-nums" dir="ltr">{m$(i.unit_price)}</td>
                  <td className="py-2.5 px-3 text-end font-medium tabular-nums" dir="ltr">{m$(i.qty * i.unit_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <dl className="ms-auto mt-6 w-full max-w-xs space-y-1.5 text-sm">
          {o.discount > 0 && (
            <>
              <div className="flex justify-between"><dt className="text-muted">{q("sum")}</dt><dd className="tabular-nums" dir="ltr">{m$(subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">{q("discount")}</dt><dd className="tabular-nums" dir="ltr">−{m$(o.discount)}</dd></div>
            </>
          )}
          <div className="flex justify-between border-t-2 border-ink pt-2 text-lg font-bold"><dt>{q("total")}</dt><dd className="tabular-nums" dir="ltr">{m$(o.total)}</dd></div>
          {o.paid > 0 && (
            <>
              <div className="flex justify-between"><dt className="text-muted">{q("paidSoFar")}</dt><dd className="tabular-nums" dir="ltr">{m$(o.paid)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>{q("remaining")}</dt><dd className="tabular-nums" dir="ltr">{m$(o.total - o.paid)}</dd></div>
            </>
          )}
        </dl>

        {converted && <p className="mt-6 text-sm text-muted" dir="ltr">1 USD = {new Intl.NumberFormat("en").format(rate)} IQD</p>}
        <p className="mt-10 text-sm text-muted">{q("validity")}</p>

        <div className="mt-16 grid grid-cols-2 gap-10 text-sm text-muted">
          <p className="border-t border-ink pt-2">{q("signCompany")}</p>
          <p className="border-t border-ink pt-2">{q("signCustomer")}</p>
        </div>
      </article>
    </>
  );
}
