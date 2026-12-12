import { getTranslations, setRequestLocale } from "next-intl/server";
import { Phone, MessageCircle, Mail, MapPin } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { dateTime } from "@/lib/format";
import { telHref, waHref } from "@/lib/site";
import { CATEGORIES, CURRENCIES, INQUIRY_STATUSES } from "@/lib/constants";
import { convertInquiry, createInquiryManual, setInquiryStatus } from "@/lib/actions-dashboard";
import { Badge, Disclosure, Empty, PageHeader } from "@/components/dash/ui";
import { AutoSubmitSelect } from "@/components/dash/AutoSubmitSelect";
import { ConfigSummary } from "@/components/dash/ConfigSummary";

export default async function InquiriesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  const { status } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations();
  const all = await repo.inquiries();
  const open = all.filter((i) => i.status !== "converted" && i.status !== "declined");
  const list = status === "all" ? all : status ? all.filter((i) => i.status === status) : open;

  return (
    <>
      <PageHeader title={t("dashboard.inquiries.title")} />
      <nav className="mb-5 flex flex-wrap gap-2">
        <Link href="/dashboard/inquiries" className={`btn btn-sm ${!status ? "btn-primary" : "btn-ghost"}`}>{t("dashboard.inquiries.open")} <span className="opacity-50">{open.length}</span></Link>
        <Link href="/dashboard/inquiries?status=all" className={`btn btn-sm ${status === "all" ? "btn-primary" : "btn-ghost"}`}>{t("common.all")} <span className="opacity-50">{all.length}</span></Link>
        {INQUIRY_STATUSES.map((s) => (
          <Link key={s} href={`/dashboard/inquiries?status=${s}`} className={`btn btn-sm ${status === s ? "btn-primary" : "btn-ghost"}`}>
            {t(`dashboard.inquiryStatus.${s}`)} <span className="opacity-50">{all.filter((i) => i.status === s).length}</span>
          </Link>
        ))}
      </nav>

      <div className="mb-6">
        <Disclosure label={t("dashboard.inquiries.new")}>
          <p className="mb-4 text-sm text-muted">{t("dashboard.inquiries.newHint")}</p>
          <form action={createInquiryManual} className="grid gap-3 sm:grid-cols-2">
            <input name="name" required placeholder={t("common.name")} className="field" />
            <input name="phone" required type="tel" placeholder={t("common.phone")} className="field" dir="ltr" />
            <input name="address" placeholder={t("common.address")} className="field" />
            <div className="grid grid-cols-2 gap-3">
              <select name="category" className="field">
                {CATEGORIES.map((c) => <option key={c} value={c}>{t(`categories.${c}`)}</option>)}
              </select>
              <select name="source" className="field">
                {(["phone", "whatsapp", "walkin"] as const).map((s) => <option key={s} value={s}>{t(`dashboard.source.${s}`)}</option>)}
              </select>
            </div>
            <textarea name="message" rows={3} placeholder={t("contact.message")} className="field sm:col-span-2" />
            <button className="btn btn-primary sm:col-span-2 sm:justify-self-end">{t("common.save")}</button>
          </form>
        </Disclosure>
      </div>

      {list.length === 0 ? (
        <Empty>{t("dashboard.inquiries.empty")}</Empty>
      ) : (
        <ul className="space-y-4">
          {list.map((i) => (
            <li key={i.id} className="rounded-2xl border border-line bg-card p-5">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{i.name}</h2>
                    <Badge status={i.status}>{t(`dashboard.inquiryStatus.${i.status}`)}</Badge>
                    {i.category && <span className="rounded-full bg-paper-2 px-2.5 py-0.5 text-xs font-medium">{t(`categories.${i.category}`)}</span>}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    #{i.id} · {t(`dashboard.source.${i.source}`)} · {dateTime(i.created_at, locale)} · {t("dashboard.inquiries.contactVia")} {t(`common.${i.preferred_contact}`)}
                  </p>
                </div>
                <form action={setInquiryStatus} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={i.id} />
                  <AutoSubmitSelect name="status" defaultValue={i.status} className="field !w-auto !py-1.5 text-sm" aria-label={t("dashboard.inquiries.setStatus")}>
                    {INQUIRY_STATUSES.map((s) => <option key={s} value={s}>{t(`dashboard.inquiryStatus.${s}`)}</option>)}
                  </AutoSubmitSelect>
                </form>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <a href={telHref(i.phone)} className="inline-flex items-center gap-1.5 font-medium hover:underline" dir="ltr"><Phone size={14} /> {i.phone}</a>
                <a href={waHref(`Hallo ${i.name}, hier ist NVAR …`, i.phone)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-medium text-[#128C7E] hover:underline"><MessageCircle size={14} /> WhatsApp</a>
                {i.email && <a href={`mailto:${i.email}?subject=${encodeURIComponent(t("dashboard.inquiries.replySubject"))}&body=${encodeURIComponent(t("dashboard.inquiries.replyBody", { name: i.name }))}`} className="inline-flex items-center gap-1.5 font-medium hover:underline"><Mail size={14} /> {t("dashboard.inquiries.replyMail")} ({i.email})</a>}
                {i.address && <span className="inline-flex items-center gap-1.5 text-muted"><MapPin size={14} /> {i.address}</span>}
              </div>

              {i.message && <p className="mt-3 whitespace-pre-line text-ink-2">{i.message}</p>}
              {i.config_json && <div className="mt-3"><ConfigSummary json={i.config_json} /></div>}

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                {i.order_id ? (
                  <Link href={`/dashboard/orders/${i.order_id}`} className="btn btn-ghost btn-sm">{t("dashboard.inquiries.toOrder")} →</Link>
                ) : (
                  <form action={convertInquiry} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <input name="title" placeholder={t("dashboard.orders.titleField")} defaultValue={i.category ? t(`categories.${i.category}`) : ""} className="field !w-56 !py-1.5 text-sm" />
                    <select name="currency" className="field !w-auto !py-1.5 text-sm">
                      {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                    <button className="btn btn-primary btn-sm">{t("dashboard.inquiries.convert")}</button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
