import { getTranslations } from "next-intl/server";
import { Box } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { encodeConfig, sanitize, type FurnitureConfig } from "@/lib/configurator";
import { isCustomColor } from "@/lib/catalog";
import { DecorSwatch } from "@/components/DecorSwatch";

export async function ConfigSummary({ json, href, linkLabel }: { json: string; href?: string; linkLabel?: string }) {
  const t = await getTranslations();
  let c: FurnitureConfig;
  try {
    c = sanitize(JSON.parse(json));
  } catch {
    return null;
  }
  const dims =
    c.type === "table"
      ? c.shape === "round"
        ? `Ø ${c.width} × H ${c.height}`
        : `${c.width} × ${c.depth} × H ${c.height}`
      : c.type === "kitchen"
        ? [t(`configurator.layouts.${c.layout}`), `${c.width} cm`, c.layout !== "straight" && c.layout !== "l_right" ? `${c.leftLen} cm` : null, c.layout === "u" || c.layout === "l_right" ? `${c.rightLen} cm` : null, c.island ? `${t("configurator.island")} ${c.islandWidth}×${c.islandDepth}` : null].filter(Boolean).join(" · ")
        : `${c.width} × ${c.height} × ${c.depth} · ${c.doors} ${t("configurator.doors")}`;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-paper-2 px-4 py-3 text-sm">
      <Box size={16} />
      <strong>{t(`configurator.types.${c.type}`)}</strong>
      <span dir="ltr">{dims}</span>
      <span className="inline-flex items-center gap-1.5">
        <DecorSwatch id={c.decor} className="size-4 rounded-full" /> {isCustomColor(c.decor) ? c.decor : t(`decors.${c.decor}`)}
      </span>
      <Link href={href ?? `/dashboard/planner?c=${encodeConfig(c)}`} className="ms-auto font-semibold underline underline-offset-4">
        {linkLabel ?? t("dashboard.inquiries.openConfig")}
      </Link>
    </div>
  );
}
