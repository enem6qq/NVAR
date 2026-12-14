import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { sanitize, type FurnitureConfig } from "@/lib/configurator";
import { dateTime } from "@/lib/format";
import { deleteDesign } from "@/lib/actions-dashboard";
import { Configurator } from "@/components/configurator/Configurator";
import { ConfigSummary } from "@/components/dash/ConfigSummary";
import { Card, Empty, PageHeader } from "@/components/dash/ui";
import { Trash2 } from "lucide-react";

export default async function PlannerPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ design?: string; order?: string; saved?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations();
  const [design, orders, designs] = await Promise.all([
    sp.design ? repo.design(Number(sp.design) || 0) : undefined,
    repo.orders(),
    repo.designs(),
  ]);
  let initial: FurnitureConfig | null = null;
  if (design) {
    try {
      initial = sanitize(JSON.parse(design.config_json));
    } catch {}
  }
  const orderId = design?.order_id ?? (Number(sp.order) || null);

  return (
    <>
      <div className="no-print">
      <PageHeader title={design ? t("dashboard.planner.editing", { name: design.name }) : t("dashboard.planner.title")}>
        {design && <Link href="/dashboard/planner" className="btn btn-ghost btn-sm">{t("dashboard.planner.newDesign")}</Link>}
      </PageHeader>
      <p className="-mt-3 mb-6 max-w-2xl text-sm text-muted">{t("dashboard.planner.intro")}</p>
      </div>
      <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-2xl bg-paper-2" />}>
        <Configurator
          key={design?.id ?? "new"}
          staff
          initialConfig={initial}
          save={{
            locale,
            designId: design?.id ?? null,
            name: design?.name,
            orderId,
            saved: sp.saved === "1",
            orders: orders.filter((o) => o.status !== "cancelled").map((o) => ({ id: o.id, label: `${o.number} · ${o.customer_name} · ${o.title}` })),
          }}
        />
      </Suspense>

      <Card title={t("dashboard.planner.saved")} className="no-print mt-8">
        {designs.length === 0 ? (
          <Empty>{t("dashboard.planner.empty")}</Empty>
        ) : (
          <ul className="space-y-3">
            {designs.map((d) => (
              <li key={d.id}>
                <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
                  <strong>{d.name}</strong>
                  {d.order_id && <Link href={`/dashboard/orders/${d.order_id}`} className="text-muted underline underline-offset-4">{d.order_number}</Link>}
                  <span className="ms-auto text-xs text-muted">{d.created_by} · {dateTime(d.updated_at, locale)}</span>
                  <form action={deleteDesign}>
                    <input type="hidden" name="id" value={d.id} />
                    <button aria-label={t("common.delete")} className="rounded p-1 text-muted hover:bg-bad/10 hover:text-bad"><Trash2 size={15} /></button>
                  </form>
                </div>
                <ConfigSummary json={d.config_json} href={`/dashboard/planner?design=${d.id}`} linkLabel={t("dashboard.planner.open")} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
