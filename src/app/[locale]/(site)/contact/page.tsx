import { getTranslations, setRequestLocale } from "next-intl/server";
import { Phone, MapPin, Clock, Mail } from "lucide-react";
import { repo } from "@/lib/repo";
import { buildDays } from "@/lib/booking";
import { SITE, telHref, waHref } from "@/lib/site";
import { ContactForm } from "./ContactForm";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return { title: t("title"), description: t("intro") };
}

export default async function ContactPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string; category?: string; ref?: string; config?: string }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  // Formular auch anzeigen, wenn die Datenbank gerade nicht erreichbar ist
  const booked = await repo.bookedSlots(new Date().toISOString().slice(0, 10)).catch((e) => {
    console.error("bookedSlots failed", e);
    return [] as string[];
  });
  const days = buildDays(booked);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-6 lg:px-8 lg:pt-36">
      <div className="grid gap-14 lg:grid-cols-12">
        <aside className="lg:col-span-4">
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 className="font-display mt-4 text-5xl font-extrabold leading-[1] lg:text-6xl">{t("title")}</h1>
          <p className="mt-5 text-lg text-muted">{t("intro")}</p>

          <div className="mt-10 space-y-5 border-t border-line pt-8">
            <p className="eyebrow">{t("directTitle")}</p>
            <a href={telHref()} className="flex items-center gap-3 text-lg font-semibold hover:underline" dir="ltr">
              <Phone size={18} /> {SITE.phone}
            </a>
            <a href={waHref()} target="_blank" rel="noopener" className="btn w-full justify-center bg-[#25D366] text-white hover:brightness-95">
              WhatsApp
            </a>
            <p className="flex items-center gap-3 text-muted">
              <Mail size={18} /> {SITE.email}
            </p>
            <p className="flex items-center gap-3 text-muted">
              <Clock size={18} /> {t("hours")}
            </p>
            <p className="flex items-start gap-3 text-muted">
              <MapPin size={18} className="mt-1 shrink-0" />
              <span>
                <strong className="block text-ink">{t("workshop")}</strong>
                {t("workshopAddress")}
              </span>
            </p>
          </div>
        </aside>
        <div className="min-w-0 lg:col-span-8">
          <ContactForm
            days={days}
            initialTab={sp.tab === "booking" ? "booking" : "inquiry"}
            category={sp.category}
            refId={sp.ref}
            config={sp.config}
          />
        </div>
      </div>
    </div>
  );
}
