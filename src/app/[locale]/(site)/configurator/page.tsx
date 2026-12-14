import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Configurator } from "@/components/configurator/Configurator";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "configurator" });
  return { title: t("title"), description: t("intro") };
}

export default async function ConfiguratorPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("configurator");
  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-24 sm:px-6 lg:px-8 lg:pt-28 print:p-0">
      <div className="no-print mb-8 grid gap-4 lg:grid-cols-2 lg:items-end">
        <div>
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 className="font-display mt-3 text-4xl font-extrabold lg:text-6xl">{t("title")}</h1>
        </div>
        <p className="max-w-lg text-muted">{t("intro")}</p>
      </div>
      <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-2xl bg-paper-2" />}>
        <Configurator />
      </Suspense>
    </div>
  );
}
