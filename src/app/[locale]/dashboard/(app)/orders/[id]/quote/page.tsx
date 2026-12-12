import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MessageCircle, Mail } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { money, dateOnly, num } from "@/lib/format";
import { SITE, waHref } from "@/lib/site";
import { PrintButton } from "@/components/dash/PrintButton";

export default async function QuotePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const o = await repo.order(Number(id));
  if (!o) notFound();
  const t = await getTranslations();
  const q = (k: string, v?: Record<string, string>) => t(`dashboard.quote.${k}`, v);
  const [customer, items, inquiries] = await Promise.all([repo.customer(o.customer_id), repo.quoteItems(o.id), repo.inquiries()]);
  const email = customer?.email ?? inquiries.find((i) => i.order_id === o.id)?.email ?? null;
  const m$ = (n: number) => money(n, o.currency, locale);
  const subtotal = items.reduce((s, i) => s + i.qty * i.unit_price, 0);
  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
  const message = q("message", { name: o.customer_name, number: o.number, total: m$(o.total) });

  return (
    <>
      <div className="no-print mb-6 space-y-3">
        <Link href={`/dashboard/orders/${o.id}`} className="text-sm text-muted hover:text-ink">← {q("back")}</Link>
        <div className="flex flex-wrap items-center gap-2">
          <PrintButton label={q("print")} />
          <a href={waHref(message, o.customer_phone)} target="_blank" rel="noopener" className="btn btn-ghost btn-sm"><MessageCircle size={15} /> {q("sendWhatsapp")}</a>
          {email && (
            <a href={`mailto:${email}?subject=${encodeURIComponent(`${q("doc")} ${o.number} – NVAR`)}&body=${encodeURIComponent(message)}`} className="btn btn-ghost btn-sm"><Mail size={15} /> {q("sendMail")}</a>
          )}
        </div>
        <p className="text-sm text-muted">{q("printHint")}</p>
      </div>

      <article className="mx-auto max-w-3xl rounded-2xl border border-line bg-white p-8 text-[15px] print:max-w-none print:rounded-none print:border-0 print:p-0 sm:p-12">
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
            <div><dt className="inline text-muted">{q("date")} </dt><dd className="inline font-semibold">{dateOnly(today, locale)}</dd></div>
          </dl>
        </div>

        <h1 className="font-display mt-10 text-2xl font-bold">{q("doc")}: {o.title}</h1>

        {items.length === 0 ? (
          <p className="mt-6 rounded-lg bg-accent/25 px-4 py-3 text-sm">{q("noItems")}</p>
        ) : (
          <table className="mt-6 w-full text-sm">
            <thead>
              <tr className="border-b-2 border-ink text-xs uppercase tracking-wide">
                <th className="w-8 py-2 text-start">#</th>
                <th className="py-2 text-start">{q("position")}</th>
                <th className="py-2 text-end">{q("qty")}</th>
                <th className="py-2 text-end">{q("unitPrice")}</th>
                <th className="py-2 text-end">{q("sum")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((i, n) => (
                <tr key={i.id}>
                  <td className="py-2.5 text-muted">{n + 1}</td>
                  <td className="py-2.5 pe-3">{i.description}</td>
                  <td className="py-2.5 text-end tabular-nums">{num(i.qty)}</td>
                  <td className="py-2.5 text-end tabular-nums" dir="ltr">{m$(i.unit_price)}</td>
                  <td className="py-2.5 text-end font-medium tabular-nums" dir="ltr">{m$(i.qty * i.unit_price)}</td>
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

        <p className="mt-10 text-sm text-muted">{q("validity")}</p>

        <div className="mt-16 grid grid-cols-2 gap-10 text-sm text-muted">
          <p className="border-t border-ink pt-2">{q("signCompany")}</p>
          <p className="border-t border-ink pt-2">{q("signCustomer")}</p>
        </div>
      </article>
    </>
  );
}
