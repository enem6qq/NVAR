import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowUpRight, Phone, CalendarCheck2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Reveal } from "@/components/Reveal";
import { DecorSwatch } from "@/components/DecorSwatch";
import { PROJECTS } from "@/lib/projects";
import { DECORS } from "@/lib/catalog";
import { SITE, telHref, waHref } from "@/lib/site";

const SERVICES = [
  // Für Küchen & Schränke fehlen noch Fotos → bis dahin Materialmuster
  { key: "kitchen", swatch: "marble_bianco" },
  { key: "wardrobe", swatch: "cashmere" },
  { key: "table", img: "/projects/pb02-esstisch-lamellen.webp" },
  { key: "living", img: "/projects/pb11-konsole-spiegel-schwarz.webp" },
] as { key: "kitchen" | "wardrobe" | "table" | "living"; img?: string; swatch?: string }[];

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const featured = PROJECTS.filter((p) => p.featured);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden pt-28 lg:pt-36">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8">
          <div className="lg:col-span-7 lg:pt-6">
            <Reveal>
              <p className="eyebrow flex items-center gap-2">
                <span className="inline-block size-2 rounded-full bg-accent" /> {t("home.eyebrow")}
              </p>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="font-display mt-6 text-[clamp(2.6rem,6.4vw,5.6rem)] font-extrabold leading-[0.95] text-balance">
                {t("home.heroTitle")}
              </h1>
            </Reveal>
            <Reveal delay={160}>
              <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted">{t("home.heroText")}</p>
            </Reveal>
            <Reveal delay={240} className="mt-9 flex flex-wrap gap-3">
              <Link href="/contact?tab=booking" className="btn btn-primary">
                <CalendarCheck2 size={18} /> {t("home.ctaBook")}
              </Link>
              <Link href="/projects" className="btn btn-ghost">
                {t("home.ctaProjects")} <ArrowUpRight size={17} className="rtl:-scale-x-100" />
              </Link>
            </Reveal>
            <Reveal delay={320}>
              <ul className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-6 text-sm font-medium text-ink-2">
                {(["trust1", "trust2", "trust3"] as const).map((k, i) => (
                  <li key={k} className="flex items-center gap-2">
                    <span className="font-display text-xs text-muted">0{i + 1}</span> {t(`home.${k}`)}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
          <div className="relative lg:col-span-5">
            <Reveal delay={120} className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem] bg-paper-2">
              <Image src="/projects/pb07-couchtisch-set-eiche.webp" alt={t("projects.items.pb07")} fill priority sizes="(min-width:1024px) 40vw, 100vw" className="object-cover" />
            </Reveal>
            <Reveal delay={260} className="absolute -bottom-8 -start-6 hidden w-44 overflow-hidden rounded-xl border-4 border-paper shadow-xl sm:block lg:-start-16 lg:w-56">
              <div className="relative aspect-[16/10]">
                <Image src="/projects/pb01-beistelltische-esche.webp" alt={t("projects.items.pb01")} fill sizes="224px" className="object-cover" />
              </div>
            </Reveal>
          </div>
        </div>
        <div className="h-20 lg:h-28" />
      </section>

      {/* LEISTUNGEN */}
      <section id="services" className="scroll-mt-24 border-t border-line">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="grid gap-6 lg:grid-cols-12">
            <Reveal className="lg:col-span-4">
              <p className="eyebrow">{t("home.servicesEyebrow")}</p>
              <h2 className="font-display mt-4 text-4xl font-bold leading-tight text-balance lg:text-5xl">{t("home.servicesTitle")}</h2>
            </Reveal>
            <ol className="lg:col-span-8 lg:col-start-5">
              {SERVICES.map((s, i) => (
                <Reveal as="li" key={s.key} delay={i * 60} className="group grid grid-cols-[3rem_1fr] items-start gap-4 border-b border-line py-7 first:border-t sm:grid-cols-[3rem_1fr_7rem] sm:gap-6">
                  <span className="font-display pt-1 text-sm text-muted">0{i + 1}</span>
                  <div>
                    <h3 className="font-display text-2xl font-bold">{t(`home.services.${s.key}.title`)}</h3>
                    <p className="mt-2 max-w-lg text-muted">{t(`home.services.${s.key}.text`)}</p>
                  </div>
                  <div className="relative hidden aspect-square overflow-hidden rounded-lg sm:block">
                    {s.img ? (
                      <Image src={s.img} alt="" fill sizes="112px" className="object-cover grayscale transition duration-500 group-hover:scale-105 group-hover:grayscale-0" />
                    ) : (
                      <DecorSwatch id={s.swatch!} className="absolute inset-0 rounded-lg" />
                    )}
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* PROJEKTE */}
      <section className="bg-paper-2/60">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Reveal>
              <p className="eyebrow">{t("home.featuredEyebrow")}</p>
              <h2 className="font-display mt-4 text-4xl font-bold lg:text-5xl">{t("home.featuredTitle")}</h2>
            </Reveal>
            <Link href="/projects" className="btn btn-ghost btn-sm">
              {t("home.featuredLink")} <ArrowUpRight size={16} className="rtl:-scale-x-100" />
            </Link>
          </div>
          <div className="mt-12 grid auto-rows-[220px] grid-cols-2 gap-3 sm:auto-rows-[260px] md:grid-cols-4 md:gap-4">
            {featured.map((p, i) => {
              const span = ["md:col-span-2 md:row-span-2", "", "md:row-span-2", "", "md:col-span-2", "md:col-span-2"][i] ?? "";
              return (
                <Reveal key={p.id} delay={i * 50} className={`group relative overflow-hidden rounded-xl bg-paper-2 ${span}`}>
                  <Link href={`/projects#${p.id}`} className="absolute inset-0">
                    <Image src={p.image} alt={t(`projects.items.${p.id}`)} fill sizes="(min-width:768px) 50vw, 50vw" className="object-cover transition duration-700 ease-out group-hover:scale-[1.04]" />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-12 text-sm font-medium text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      {t(`projects.items.${p.id}`)}
                    </span>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ABLAUF */}
      <section id="process" className="scroll-mt-24 bg-ink text-paper">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <Reveal>
            <p className="eyebrow !text-paper/50">{t("home.processEyebrow")}</p>
            <h2 className="font-display mt-4 max-w-2xl text-4xl font-bold lg:text-5xl">{t("home.processTitle")}</h2>
          </Reveal>
          <ol className="mt-14 grid gap-px overflow-hidden rounded-2xl bg-paper/10 sm:grid-cols-2 lg:grid-cols-4">
            {(["1", "2", "3", "4"] as const).map((k, i) => (
              <Reveal as="li" key={k} delay={i * 80} className="bg-ink p-7 lg:p-8">
                <span className="font-display text-5xl font-extrabold text-accent">{k}</span>
                <h3 className="font-display mt-8 text-xl font-bold">{t(`home.process.${k}.title`)}</h3>
                <p className="mt-3 text-paper/60">{t(`home.process.${k}.text`)}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* KONFIGURATOR + MATERIALIEN */}
      <section>
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:px-8 lg:py-28">
          <Reveal>
            <p className="eyebrow">{t("home.configEyebrow")}</p>
            <h2 className="font-display mt-4 text-4xl font-bold text-balance lg:text-5xl">{t("home.configTitle")}</h2>
            <p className="mt-5 max-w-lg text-lg text-muted">{t("home.configText")}</p>
            <Link href="/configurator" className="btn btn-accent mt-8">
              {t("home.configCta")} <ArrowUpRight size={17} className="rtl:-scale-x-100" />
            </Link>
            <div className="mt-14 border-t border-line pt-8">
              <p className="eyebrow">{t("home.materialsEyebrow")}</p>
              <h3 className="font-display mt-3 text-2xl font-bold">{t("home.materialsTitle")}</h3>
              <p className="mt-3 max-w-lg text-muted">{t("home.materialsText")}</p>
            </div>
          </Reveal>
          <Reveal delay={120} className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {DECORS.map((d) => (
              <figure key={d.id}>
                <DecorSwatch id={d.id} className="aspect-[3/4] w-full rounded-lg" />
                <figcaption className="mt-2 text-xs font-medium text-ink-2">{t(`decors.${d.id}`)}</figcaption>
              </figure>
            ))}
          </Reveal>
        </div>
      </section>

      {/* KONTAKT CTA */}
      <section className="px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
        <Reveal className="mx-auto max-w-7xl overflow-hidden rounded-[1.5rem] bg-accent text-accent-ink">
          <div className="grid gap-10 p-8 sm:p-12 lg:grid-cols-[1.3fr_1fr] lg:p-16">
            <div>
              <p className="eyebrow !text-accent-ink/60">{t("home.contactEyebrow")}</p>
              <h2 className="font-display mt-4 text-4xl font-extrabold text-balance lg:text-6xl">{t("home.contactTitle")}</h2>
              <p className="mt-5 max-w-lg text-lg text-accent-ink/75">{t("home.contactText")}</p>
            </div>
            <div className="flex flex-col justify-end gap-3">
              <Link href="/contact?tab=booking" className="btn btn-primary justify-between !py-4">
                {t("nav.book")} <CalendarCheck2 size={18} />
              </Link>
              <a href={waHref()} target="_blank" rel="noopener" className="btn justify-between bg-white/60 !py-4 hover:bg-white">
                {t("common.whatsapp")} <ArrowUpRight size={18} className="rtl:-scale-x-100" />
              </a>
              <a href={telHref()} className="btn justify-between border border-accent-ink/20 !py-4 hover:bg-white/30">
                <span dir="ltr">{SITE.phone}</span> <Phone size={18} />
              </a>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
