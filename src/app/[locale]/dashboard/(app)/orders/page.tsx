import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { money, dateOnly } from "@/lib/format";
import { CURRENCIES, ORDER_STATUSES } from "@/lib/constants";
import { createOrder } from "@/lib/actions-dashboard";
import { Badge, Disclosure, Empty, PageHeader } from "@/components/dash/ui";

export default async function OrdersPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  const { status } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations();
  const all = await repo.orders();
  const list = status ? all.filter((o) => o.status === status) : all.filter((o) => o.status !== "done" && o.status !== "cancelled");

  return (
    <>
      <PageHeader title={t("dashboard.orders.title")} />
      <nav className="mb-5 flex flex-wrap gap-2">
        <Link href="/dashboard/orders" className={`btn btn-sm ${!status ? "btn-primary" : "btn-ghost"}`}>{t("dashboard.overview.activeOrders")}</Link>
        {ORDER_STATUSES.map((s) => (
          <Link key={s} href={`/dashboard/orders?status=${s}`} className={`btn btn-sm ${status === s ? "btn-primary" : "btn-ghost"}`}>
            {t(`dashboard.orderStatus.${s}`)} <span className="opacity-50">{all.filter((o) => o.status === s).length}</span>
          </Link>
        ))}
      </nav>

      <div className="mb-6">
        <Disclosure label={t("dashboard.orders.new")}>
          <form action={createOrder} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="locale" value={locale} />
            <input name="title" required placeholder={t("dashboard.orders.titleField")} className="field sm:col-span-2" />
            <input name="name" required placeholder={t("common.name")} className="field" />
            <input name="phone" required type="tel" placeholder={t("common.phone")} className="field" dir="ltr" />
            <input name="address" placeholder={t("common.address")} className="field" />
            <select name="currency" className="field">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
            <button className="btn btn-primary sm:col-span-2 sm:justify-self-end">{t("common.save")}</button>
          </form>
        </Disclosure>
      </div>

      {list.length === 0 ? (
        <Empty>{t("dashboard.orders.empty")}</Empty>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-card">
          <table className="w-full text-sm">
            <thead className="hidden bg-paper-2/60 text-start text-xs uppercase tracking-wide text-muted md:table-header-group">
              <tr>
                <th className="px-4 py-3 text-start">{t("dashboard.orders.number")}</th>
                <th className="px-4 py-3 text-start">{t("dashboard.orders.customer")}</th>
                <th className="px-4 py-3 text-start">{t("dashboard.orders.status")}</th>
                <th className="px-4 py-3 text-end">{t("dashboard.orders.total")}</th>
                <th className="px-4 py-3 text-end">{t("dashboard.orders.open")}</th>
                <th className="px-4 py-3 text-end">{t("dashboard.orders.due")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((o) => (
                <tr key={o.id} className="relative grid grid-cols-2 gap-1 px-4 py-3 hover:bg-paper/60 md:table-row md:p-0">
                  <td className="md:px-4 md:py-3">
                    <Link href={`/dashboard/orders/${o.id}`} className="font-semibold after:absolute after:inset-0">{o.number}</Link>
                  </td>
                  <td className="text-end md:px-4 md:py-3 md:text-start">
                    <span className="font-medium">{o.customer_name}</span>
                    <span className="block truncate text-xs text-muted">{o.title}</span>
                  </td>
                  <td className="md:px-4 md:py-3"><Badge status={o.status}>{t(`dashboard.orderStatus.${o.status}`)}</Badge></td>
                  <td className="text-end tabular-nums md:px-4 md:py-3" dir="ltr">{money(o.total, o.currency, locale)}</td>
                  <td className={`hidden text-end tabular-nums md:table-cell md:px-4 md:py-3 ${o.total - o.paid > 0 ? "font-semibold text-bad" : "text-ok"}`} dir="ltr">{money(o.total - o.paid, o.currency, locale)}</td>
                  <td className="hidden text-end text-muted md:table-cell md:px-4 md:py-3">{o.due_date ? dateOnly(o.due_date, locale) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
