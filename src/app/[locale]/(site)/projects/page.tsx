import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowUpRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PROJECTS } from "@/lib/projects";
import { DecorSwatch } from "@/components/DecorSwatch";
import { ModelCard } from "@/components/ModelCard";
import { repo } from "@/lib/repo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "projects" });
  return { title: t("title"), description: t("intro") };
}

export default async function ProjectsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ cat?: string }> }) {
  const { locale } = await params;
  const { cat } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations();
  const cats = Array.from(new Set(PROJECTS.map((p) => p.category)));
  const list = cat ? PROJECTS.filter((p) => p.category === cat) : PROJECTS;
  // Vom Team veröffentlichte 3D-Modelle (z. B. aus SketchUp)
  const models = await repo.publicModels().catch(() => []);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-6 lg:px-8 lg:pt-36">
      <p className="eyebrow">{t("projects.eyebrow")}</p>
      <div className="mt-4 grid gap-6 lg:grid-cols-2 lg:items-end">
        <h1 className="font-display text-5xl font-extrabold lg:text-7xl">{t("projects.title")}</h1>
        <p className="max-w-lg text-lg text-muted">{t("projects.intro")}</p>
      </div>

      <nav aria-label={t("projects.filter")} className="mt-10 flex flex-wrap gap-2">
        <Link href="/projects" className={`btn btn-sm ${!cat ? "btn-primary" : "btn-ghost"}`}>
          {t("common.all")} <span className="opacity-50">{PROJECTS.length}</span>
        </Link>
        {cats.map((c) => (
          <Link key={c} href={`/projects?cat=${c}`} className={`btn btn-sm ${cat === c ? "btn-primary" : "btn-ghost"}`}>
            {t(`categories.${c}`)} <span className="opacity-50">{PROJECTS.filter((p) => p.category === c).length}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-10 columns-1 gap-4 sm:columns-2 lg:columns-3">
        {list.map((p, i) => (
          <figure key={p.id} id={p.id} className="group mb-4 break-inside-avoid scroll-mt-28">
            <div className="relative overflow-hidden rounded-xl bg-paper-2" style={{ aspectRatio: `${p.w}/${p.h}` }}>
              <Image src={p.image} alt={t(`projects.items.${p.id}`)} fill priority={i < 3} sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-[1.03]" />
            </div>
            <figcaption className="mt-3 flex items-start justify-between gap-4">
              <div>
                <p className="font-medium">{t(`projects.items.${p.id}`)}</p>
                <p className="mt-1.5 flex items-center gap-2 text-sm text-muted">
                  {p.materials.map((m) => (
                    <span key={m} className="inline-flex items-center gap-1.5">
                      <DecorSwatch id={m} className="size-3.5 rounded-full" /> {t(`decors.${m}`)}
                    </span>
                  ))}
                </p>
              </div>
              <Link href={`/contact?category=${p.category}&ref=${p.id}`} className="shrink-0 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline">
                {t("projects.similar")} <ArrowUpRight size={14} className="inline rtl:-scale-x-100" />
              </Link>
            </figcaption>
          </figure>
        ))}
      </div>

      {models.length > 0 && (
        <section className="mt-20 border-t border-line pt-14">
          <p className="eyebrow">{t("projects.modelsEyebrow")}</p>
          <h2 className="font-display mt-3 text-3xl font-bold lg:text-4xl">{t("projects.modelsTitle")}</h2>
          <p className="mt-3 max-w-lg text-muted">{t("projects.modelsText")}</p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {models.map((m) => (
              <ModelCard key={m.id} url={`/files/${m.id}`} title={m.public_title ?? m.name} openLabel={t("projects.modelOpen")} hint={t("configurator.dragHint")} errorText={t("projects.modelError")} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
