import { getTranslations, setRequestLocale } from "next-intl/server";
import { Phone, MessageCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { telHref, waHref } from "@/lib/site";
import { Badge, Empty, PageHeader } from "@/components/dash/ui";

export default async function CustomersPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations();
  const needle = (q ?? "").toLowerCase();
  const list = (await repo.customers()).filter((c) => !needle || `${c.name} ${c.phone} ${c.address ?? ""}`.toLowerCase().includes(needle));

  return (
    <>
      <PageHeader title={t("dashboard.customers.title")}>
        <form className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="🔍" className="field !w-56 !py-1.5" />
        </form>
      </PageHeader>
      {list.length === 0 ? <Empty>{t("dashboard.customers.empty")}</Empty> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {(await Promise.all(list.map(async (c) => [c, await repo.ordersForCustomer(c.id)] as const))).map(([c, orders]) => {
            return (
              <li key={c.id} className="rounded-2xl border border-line bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-sm text-muted">{c.address}</p>
                  </div>
                  <div className="flex gap-3">
                    <a href={telHref(c.phone)} aria-label={t("common.phone")}><Phone size={18} /></a>
                    <a href={waHref(undefined, c.phone)} target="_blank" rel="noopener" aria-label="WhatsApp" className="text-[#128C7E]"><MessageCircle size={18} /></a>
                  </div>
                </div>
                <p className="mt-1 text-sm tabular-nums" dir="ltr">{c.phone}</p>
                {orders.length > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
                    {orders.map((o) => (
                      <li key={o.id} className="flex items-center gap-2">
                        <Link href={`/dashboard/orders/${o.id}`} className="font-medium hover:underline">{o.number}</Link>
                        <span className="flex-1 truncate text-muted">{o.title}</span>
                        <Badge status={o.status}>{t(`dashboard.orderStatus.${o.status}`)}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
