import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronLeft, ChevronRight, Phone, MapPin } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { dateTime } from "@/lib/format";
import { telHref } from "@/lib/site";
import { APPOINTMENT_KINDS } from "@/lib/constants";
import { createAppointment, setAppointmentStatus } from "@/lib/actions-dashboard";
import { Badge, Card, Disclosure, PageHeader } from "@/components/dash/ui";

const addDays = (d: string, n: number) => new Date(new Date(`${d}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);

export default async function CalendarPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ week?: string }> }) {
  const { locale } = await params;
  const { week } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations();
  const td = (k: string) => t(`dashboard.${k}`);
  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
  // Woche beginnt am Samstag (Arbeitswoche in Kurdistan: Sa–Do)
  const base = /^\d{4}-\d{2}-\d{2}$/.test(week ?? "") ? week! : today;
  const wd = new Date(`${base}T12:00:00Z`).getUTCDay();
  const start = addDays(base, -((wd + 1) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const appts = await repo.appointments(`${start}T00:00`, `${addDays(start, 7)}T00:00`);
  const requests = (await repo.appointments()).filter((a) => a.status === "requested");
  const upcoming = (await repo.appointments(today, "9999")).filter((a) => a.status !== "cancelled" && a.status !== "done");

  const StatusForms = ({ id, status }: { id: number; status: string }) => (
    <div className="flex gap-1">
      {(status === "requested" ? ["confirmed", "cancelled"] : status === "confirmed" ? ["done", "cancelled"] : []).map((s) => (
        <form key={s} action={setAppointmentStatus}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={s} />
          <button className={`btn btn-sm !px-3 !py-1 ${s === "cancelled" ? "btn-ghost" : "btn-primary"}`}>{td(`calendar.${s === "confirmed" ? "confirm" : s === "done" ? "done" : "cancel"}`)}</button>
        </form>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title={td("calendar.title")}>
        <Link href={`/dashboard/calendar?week=${addDays(start, -7)}`} className="btn btn-ghost btn-sm" aria-label={td("calendar.prev")}><ChevronLeft size={16} className="rtl:-scale-x-100" /></Link>
        <Link href="/dashboard/calendar" className="btn btn-ghost btn-sm">{td("calendar.today")}</Link>
        <Link href={`/dashboard/calendar?week=${addDays(start, 7)}`} className="btn btn-ghost btn-sm" aria-label={td("calendar.next")}><ChevronRight size={16} className="rtl:-scale-x-100" /></Link>
      </PageHeader>

      {requests.length > 0 && (
        <Card title={td("calendar.requests")} className="mb-6 border-accent">
          <ul className="divide-y divide-line">
            {requests.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="w-28 font-semibold tabular-nums" dir="ltr">{dateTime(a.starts_at, locale)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{a.name}</span>
                  <span className="block truncate text-sm text-muted">{a.address}</span>
                </span>
                {a.phone && <a href={telHref(a.phone)} className="text-sm hover:underline" dir="ltr">{a.phone}</a>}
                <StatusForms id={a.id} status={a.status} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mb-6">
        <Disclosure label={td("calendar.new")}>
          <form action={createAppointment} className="grid gap-3 sm:grid-cols-3">
            <input name="name" required placeholder={t("common.name")} className="field" />
            <input name="phone" type="tel" placeholder={t("common.phone")} className="field" dir="ltr" />
            <input name="address" placeholder={t("common.address")} className="field" />
            <input name="starts_at" type="datetime-local" required className="field" />
            <select name="kind" className="field">{APPOINTMENT_KINDS.map((k) => <option key={k} value={k}>{td(`apptKind.${k}`)}</option>)}</select>
            <input name="assignee" placeholder={td("calendar.assignee")} className="field" />
            <button className="btn btn-primary sm:col-span-3 sm:justify-self-end">{t("common.save")}</button>
          </form>
        </Disclosure>
      </div>

      <div className="grid gap-3 md:grid-cols-7">
        {days.map((d) => {
          const list = appts.filter((a) => a.starts_at.startsWith(d));
          const isFri = new Date(`${d}T12:00:00Z`).getUTCDay() === 5;
          return (
            <div key={d} className={`min-h-28 rounded-xl border p-2.5 ${d === today ? "border-ink bg-card" : "border-line bg-card/60"} ${isFri ? "opacity-60" : ""}`}>
              <p className={`mb-2 text-xs font-semibold ${d === today ? "text-ink" : "text-muted"}`}>
                {dateTime(`${d}T12:00:00+03:00`, locale, { weekday: "short", day: "2-digit", month: "2-digit" })}
              </p>
              <ul className="space-y-2">
                {list.map((a) => (
                  <li key={a.id} className={`rounded-lg p-2 text-xs ${a.status === "cancelled" ? "bg-paper-2 line-through opacity-60" : a.status === "requested" ? "bg-accent/30" : a.kind === "install" ? "bg-amber-100" : "bg-sky-100"}`}>
                    <p className="font-bold tabular-nums" dir="ltr">{a.starts_at.slice(11, 16)}</p>
                    <p className="font-semibold">{a.name}</p>
                    <p className="opacity-70">{td(`apptKind.${a.kind}`)}{a.assignee && ` · ${a.assignee}`}</p>
                    {a.order_id && <Link href={`/dashboard/orders/${a.order_id}`} className="underline">{a.order_number}</Link>}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <Card title={td("calendar.allUpcoming")} className="mt-6">
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted">{td("overview.noneUpcoming")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {upcoming.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <span className="w-28 font-semibold tabular-nums" dir="ltr">{dateTime(a.starts_at, locale)}</span>
                <Badge status={a.status}>{td(`apptStatus.${a.status}`)}</Badge>
                <span className="min-w-0 flex-1">
                  <strong>{a.name}</strong> · {td(`apptKind.${a.kind}`)}{a.assignee && ` · ${a.assignee}`}
                  {a.address && <a className="block truncate text-muted hover:underline" target="_blank" rel="noopener" href={`https://maps.google.com/?q=${encodeURIComponent(a.address + ", Sulaymaniyah")}`}><MapPin size={12} className="inline" /> {a.address}</a>}
                </span>
                {a.phone && <a href={telHref(a.phone)} aria-label={t("common.phone")}><Phone size={16} /></a>}
                <StatusForms id={a.id} status={a.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
