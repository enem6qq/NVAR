import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "./Logo";
import { SITE, telHref, waHref } from "@/lib/site";

export async function Footer() {
  const t = await getTranslations();
  return (
    <footer className="no-print bg-ink text-paper">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <Logo light />
          <p className="mt-5 max-w-xs text-paper/60">{t("footer.tagline")}</p>
        </div>
        <div className="space-y-2 text-paper/80">
          <p className="eyebrow !text-paper/40">{t("contact.directTitle")}</p>
          <a className="block hover:text-accent" href={telHref()} dir="ltr">{SITE.phone}</a>
          <a className="block hover:text-accent" href={waHref()} target="_blank" rel="noopener">{t("common.whatsapp")}</a>
          <a className="block hover:text-accent" href={`mailto:${SITE.email}`}>{SITE.email}</a>
          <p className="pt-2 text-paper/50">{t("contact.hours")}</p>
        </div>
        <div className="space-y-2 text-paper/80">
          <p className="eyebrow !text-paper/40">NVAR</p>
          <Link className="block hover:text-accent" href="/projects">{t("nav.projects")}</Link>
          <Link className="block hover:text-accent" href="/configurator">{t("nav.configurator")}</Link>
          <Link className="block hover:text-accent" href="/contact">{t("nav.contact")}</Link>
          <p className="pt-2 text-paper/50">{t("contact.workshopAddress")}</p>
        </div>
      </div>
      <div className="border-t border-paper/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-paper/40 sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} NVAR · {t("footer.rights")}</span>
          <Link href="/dashboard" className="hover:text-paper">{t("footer.staff")}</Link>
        </div>
      </div>
    </footer>
  );
}
