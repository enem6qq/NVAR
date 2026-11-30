import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowUpRight, BellRing } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { currentUser } from "@/lib/auth";
import { money, dateTime } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/constants";
import { Badge, Card, Empty } from "@/components/dash/ui";

export default async function Overview({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard");
  const s = await repo.stats();
  const user = await currentUser();
  const upcoming = (await repo.appointments(new Date().toISOString().slice(0, 10), "9999")).filter((a) => a.status !== "cancelled" && a.status !== "done").slice(0, 6);
  const inquiries = (await repo.inquiries()).slice(0, 5);
  const maxN = Math.max(1, ...s.byStatus.map((b) => b.n));

  const kpis = [
    { label: t("overview.newInquiries"), value: String(s.newInquiries), href: "/dashboard/inquiries?status=new" },
    { label: t("overview.activeOrders"), value: String(s.activeOrders), href: "/dashboard/orders" },
    { label: t("overview.appointmentsWeek"), value: String(s.appointmentsWeek), href: "/dashboard/calendar" },
    { label: t("overview.outstanding"), value: s.outstanding.filter((o) => o.open > 0).map((o) => money(o.open, o.currency, locale)).join("\n") || "–", href: "/dashboard/payments" },
  ];

  return (
    <>
      <h1 className="font-display mb-6 text-3xl font-bold">{t("overview.hello", { name: user ?? "" })}</h1>
      {s.openRequests > 0 && (
        <Link href="/dashboard/calendar" className="mb-6 flex items-center gap-3 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-accent-ink">
          <BellRing size={18} /> {t("overview.openRequests", { n: s.openRequests })}
          <ArrowUpRight size={16} className="ms-auto rtl:-scale-x-100" />
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="rounded-2xl border border-line bg-card p-4 transition hover:border-ink sm:p-5">
            <p className="text-xs font-medium text-muted">{k.label}</p>
            <p className={`font-display mt-2 whitespace-pre-line font-bold tabular-nums ${k.value.length > 10 ? "text-base sm:text-xl" : "text-2xl sm:text-3xl"}`} dir="ltr">{k.value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card title={t("overview.upcoming")} className="lg:col-span-3" action={<Link href="/dashboard/calendar" className="text-sm text-muted hover:text-ink">→</Link>}>
          {upcoming.length === 0 ? (
            <Empty>{t("overview.noneUpcoming")}</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((a) => (
                <li key={a.id} className="flex items-start gap-4 py-3">
                  <div className="w-24 shrink-0 text-sm font-semibold tabular-nums" dir="ltr">{dateTime(a.starts_at, locale)}</div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {a.name} {a.order_number && <span className="text-muted">· {a.order_number}</span>}
                    </p>
                    <p className="truncate text-sm text-muted">{a.address}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge status={a.status}>{t(`apptStatus.${a.status}`)}</Badge>
                    <span className="text-xs text-muted">{t(`apptKind.${a.kind}`)}{a.assignee ? ` · ${a.assignee}` : ""}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("overview.pipeline")} className="lg:col-span-2">
          <ul className="space-y-2.5">
            {ORDER_STATUSES.filter((st) => st !== "cancelled").map((st) => {
              const n = s.byStatus.find((b) => b.status === st)?.n ?? 0;
              return (
                <li key={st}>
                  <Link href={`/dashboard/orders?status=${st}`} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3 text-sm hover:opacity-80">
                    <span className="truncate">{t(`orderStatus.${st}`)}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-paper-2">
                      <span className="block h-full rounded-full bg-ink" style={{ width: `${(n / maxN) * 100}%` }} />
                    </span>
                    <span className="text-end font-semibold tabular-nums">{n}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title={t("overview.recentInquiries")} className="lg:col-span-5" action={<Link href="/dashboard/inquiries" className="text-sm text-muted hover:text-ink">→</Link>}>
          <ul className="divide-y divide-line">
            {inquiries.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <Badge status={i.status}>{t(`inquiryStatus.${i.status}`)}</Badge>
                <span className="font-medium">{i.name}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted">{i.message}</span>
                <span className="text-xs text-muted">{t(`source.${i.source}`)} · {dateTime(i.created_at, locale)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
