"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { RotateCcw, Send, Ruler, Move3d } from "lucide-react";
import { useRouter, usePathname } from "@/i18n/navigation";
import { DECORS, HANDLES, SINKS } from "@/lib/catalog";
import { DEFAULTS, LIMITS, decodeConfig, encodeConfig, sanitize, type FurnitureConfig, type FurnitureType } from "@/lib/configurator";
import { swatchStyle } from "@/components/DecorSwatch";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

function Range({ label, value, min, max, step = 1, unit = "cm", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="label !mb-0">{label}</span>
        <span className="flex items-center gap-1" dir="ltr">
          <input
            type="number"
            inputMode="numeric"
            value={value}
            min={min}
            max={max}
            onChange={(e) => onChange(Number(e.target.value))}
            onBlur={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))}
            className="w-20 rounded-md border border-line bg-paper px-2 py-1 text-end text-sm font-semibold tabular-nums outline-none focus:border-ink"
          />
          {unit && <span className="text-xs text-muted">{unit}</span>}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#151412]" dir="ltr" />
    </div>
  );
}

function DecorPicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const t = useTranslations("decors");
  return (
    <div>
      <p className="label">
        {label}: <span className="font-normal text-muted">{t(value)}</span>
      </p>
      <div className="grid grid-cols-6 gap-2">
        {DECORS.map((d) => (
          <button
            key={d.id}
            type="button"
            title={t(d.id)}
            aria-label={t(d.id)}
            aria-pressed={value === d.id}
            onClick={() => onChange(d.id)}
            className={`aspect-square rounded-lg ring-1 ring-black/10 transition ${value === d.id ? "outline outline-2 outline-offset-2 outline-ink" : "hover:scale-105"}`}
            style={swatchStyle(d.id)}
          />
        ))}
      </div>
    </div>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${value === o.value ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Configurator({ staff = false }: { staff?: boolean }) {
  const t = useTranslations("configurator");
  const tc = useTranslations("common");
  const th = useTranslations("handles");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const initial = useMemo(() => decodeConfig(search.get("c")) ?? (search.get("type") ? sanitize({ type: search.get("type") as FurnitureType }) : DEFAULTS.wardrobe), [search]);
  const [cfg, setCfg] = useState<FurnitureConfig>(initial);
  const [dims, setDims] = useState(true);
  const fromMeasure = search.get("from") === "measure";

  // Konfiguration in der URL halten → teilbar & vom Dashboard aus öffnenbar
  useEffect(() => {
    const id = setTimeout(() => {
      const url = `${window.location.pathname}?c=${encodeConfig(cfg)}${fromMeasure ? "&from=measure" : ""}`;
      window.history.replaceState(null, "", url);
    }, 250);
    return () => clearTimeout(id);
  }, [cfg, fromMeasure]);

  const set = (patch: Partial<FurnitureConfig>) => setCfg((c) => sanitize({ ...c, ...patch } as FurnitureConfig));
  const setType = (type: FurnitureType) => setCfg(DEFAULTS[type]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div className="relative h-[52vh] min-h-[340px] overflow-hidden rounded-2xl border border-line bg-[#ece7de] lg:sticky lg:top-24 lg:h-[calc(100dvh-8rem)]">
        <Scene config={cfg} showDims={dims} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-3 text-xs text-muted">
          <span className="flex items-center gap-1.5 rounded-full bg-paper/80 px-3 py-1.5 backdrop-blur">
            <Move3d size={14} /> {t("dragHint")}
          </span>
          <button type="button" onClick={() => setDims(!dims)} className={`pointer-events-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold backdrop-blur ${dims ? "bg-ink text-paper" : "bg-paper/80 text-ink"}`}>
            <Ruler size={14} /> {tc("cm")}
          </button>
        </div>
        {fromMeasure && <span className="absolute start-3 top-3 rounded-full bg-accent px-3 py-1 text-xs font-semibold">{t("staffBanner")}</span>}
      </div>

      <div className="space-y-7">
        <Segmented
          label={t("type")}
          value={cfg.type}
          onChange={setType}
          options={(["wardrobe", "table", "kitchen"] as const).map((v) => ({ value: v, label: t(`types.${v}`) }))}
        />

        <section className="space-y-5 border-t border-line pt-6">
          <h3 className="eyebrow">{t("dimensions")}</h3>
          {cfg.type === "wardrobe" && (
            <>
              <Range label={tc("width")} value={cfg.width} min={LIMITS.wardrobe.width[0]} max={LIMITS.wardrobe.width[1]} onChange={(width) => set({ width })} />
              <Range label={tc("height")} value={cfg.height} min={LIMITS.wardrobe.height[0]} max={LIMITS.wardrobe.height[1]} onChange={(height) => set({ height })} />
              <Range label={tc("depth")} value={cfg.depth} min={LIMITS.wardrobe.depth[0]} max={LIMITS.wardrobe.depth[1]} onChange={(depth) => set({ depth })} />
              <Range label={t("doors")} unit="" value={cfg.doors} min={1} max={8} onChange={(doors) => set({ doors })} />
              <Range label={t("drawers")} unit="" value={cfg.drawers} min={0} max={2} onChange={(drawers) => set({ drawers })} />
            </>
          )}
          {cfg.type === "table" && (
            <>
              <Segmented label={t("shape")} value={cfg.shape} onChange={(shape) => set({ shape })} options={(["rect", "round"] as const).map((v) => ({ value: v, label: t(`shapes.${v}`) }))} />
              <Range label={cfg.shape === "round" ? tc("diameter") : tc("width")} value={cfg.width} min={LIMITS.table.width[0]} max={LIMITS.table.width[1]} onChange={(width) => set({ width })} />
              {cfg.shape === "rect" && <Range label={tc("depth")} value={cfg.depth} min={LIMITS.table.depth[0]} max={LIMITS.table.depth[1]} onChange={(depth) => set({ depth })} />}
              <Range label={tc("height")} value={cfg.height} min={LIMITS.table.height[0]} max={LIMITS.table.height[1]} onChange={(height) => set({ height })} />
              <Segmented label={t("base")} value={cfg.base} onChange={(base) => set({ base })} options={(["fluted", "pedestal", "legs"] as const).map((v) => ({ value: v, label: t(`bases.${v}`) }))} />
            </>
          )}
          {cfg.type === "kitchen" && (
            <>
              <Range label={tc("width")} value={cfg.width} min={LIMITS.kitchen.width[0]} max={LIMITS.kitchen.width[1]} step={5} onChange={(width) => set({ width })} />
              <Range label={t("modules")} unit="" value={cfg.modules} min={2} max={10} onChange={(modules) => set({ modules })} />
              <label className="flex items-center justify-between gap-3">
                <span className="label !mb-0">{t("upper")}</span>
                <input type="checkbox" checked={cfg.upper} onChange={(e) => set({ upper: e.target.checked })} className="size-5 accent-[#151412]" />
              </label>
              <div>
                <label className="label" htmlFor="sink">{t("sink")}</label>
                <select id="sink" value={cfg.sink} onChange={(e) => set({ sink: e.target.value })} className="field">
                  <option value="none">{t("sinkNone")}</option>
                  {SINKS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id.charAt(0).toUpperCase() + s.id.slice(1)} – {s.w / 10} × {s.d / 10} cm
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </section>

        <section className="space-y-5 border-t border-line pt-6">
          {cfg.type === "table" ? (
            <>
              <DecorPicker label={t("topDecor")} value={cfg.decor} onChange={(decor) => set({ decor })} />
              <DecorPicker label={t("baseDecor")} value={cfg.baseDecor} onChange={(baseDecor) => set({ baseDecor })} />
            </>
          ) : (
            <>
              <DecorPicker label={t("decor")} value={cfg.decor} onChange={(decor) => set({ decor })} />
              {cfg.type === "kitchen" && <DecorPicker label={t("worktop")} value={cfg.worktop} onChange={(worktop) => set({ worktop })} />}
              <Segmented label={t("handle")} value={cfg.handle} onChange={(handle) => set({ handle })} options={HANDLES.map((h) => ({ value: h, label: th(h) }))} />
            </>
          )}
        </section>

        <section className="space-y-3 border-t border-line pt-6">
          {!staff && <p className="text-sm text-muted">{t("sendText")}</p>}
          <div className="flex flex-wrap gap-2">
            {!staff && (
              <button type="button" onClick={() => router.push(`/contact?config=${encodeConfig(cfg)}`)} className="btn btn-primary flex-1">
                <Send size={16} className="rtl:-scale-x-100" /> {t("send")}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCfg(DEFAULTS[cfg.type]);
                router.replace(pathname);
              }}
              className="btn btn-ghost"
            >
              <RotateCcw size={16} /> {t("reset")}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
