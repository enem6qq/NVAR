import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { money, dateOnly } from "@/lib/format";
import { Card, Empty, PageHeader } from "@/components/dash/ui";

export default async function PaymentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard");
  const pays = await repo.payments();
  const orders = (await repo.orders()).filter((o) => o.status !== "cancelled" && o.total - o.paid > 0);
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const recent = pays.filter((p) => p.paid_at >= since);
  const sum = (cur: string, list: { amount: number; currency?: string }[]) => list.filter((p) => p.currency === cur).reduce((s, p) => s + p.amount, 0);
  const openBy = (cur: string) => orders.filter((o) => o.currency === cur).reduce((s, o) => s + o.total - o.paid, 0);

  return (
    <>
      <PageHeader title={t("payments.title")} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(["IQD", "USD"] as const).flatMap((c) => [
          { l: `${t("payments.received")} · ${c}`, v: money(sum(c, recent), c, locale), cls: "text-ok" },
          { l: `${t("overview.outstanding")} · ${c}`, v: money(openBy(c), c, locale), cls: "text-bad" },
        ]).map((k) => (
          <div key={k.l} className="rounded-2xl border border-line bg-card p-4">
            <p className="text-xs text-muted">{k.l}</p>
            <p className={`font-display mt-2 text-2xl font-bold tabular-nums ${k.cls}`} dir="ltr">{k.v}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t("overview.outstanding")}>
          {orders.length === 0 ? <Empty>–</Empty> : (
            <ul className="divide-y divide-line text-sm">
              {orders.map((o) => (
                <li key={o.id} className="flex items-center gap-3 py-2.5">
                  <Link href={`/dashboard/orders/${o.id}`} className="font-semibold hover:underline">{o.number}</Link>
                  <span className="flex-1 truncate">{o.customer_name}</span>
                  <span className="text-xs text-muted tabular-nums" dir="ltr">{money(o.paid, o.currency, locale)} / {money(o.total, o.currency, locale)}</span>
                  <span className="font-semibold text-bad tabular-nums" dir="ltr">{money(o.total - o.paid, o.currency, locale)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={t("payments.title")}>
          {pays.length === 0 ? <Empty>{t("payments.empty")}</Empty> : (
            <ul className="divide-y divide-line text-sm">
              {pays.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-20 text-muted">{dateOnly(p.paid_at, locale)}</span>
                  <Link href={`/dashboard/orders/${p.order_id}`} className="font-medium hover:underline">{p.order_number}</Link>
                  <span className="flex-1 truncate text-muted">{p.customer_name} · {t(`methods.${p.method}`)}</span>
                  <span className="font-semibold tabular-nums" dir="ltr">{money(p.amount, p.currency ?? "IQD", locale)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
