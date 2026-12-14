"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { RotateCcw, Send, Ruler, Move3d, Download, Plus, Trash2, Save, Wand2, Printer, Box, DraftingCompass } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { DECORS, HANDLES, SINKS, isCustomColor } from "@/lib/catalog";
import {
  DEFAULTS, KITCHEN_LAYOUTS, LIMITS, MODULE_KINDS, activeRuns, autoModules, decodeConfig, encodeConfig, hasLeft, hasRight,
  runLength, runSum, sanitize,
  type FurnitureConfig, type FurnitureType, type KitchenConfig, type KitchenModule, type ModuleKind, type RunId,
} from "@/lib/configurator";
import { swatchStyle } from "@/components/DecorSwatch";
import { saveDesign, saveDesignCopy } from "@/lib/actions-dashboard";
import { Drawing } from "./Drawing";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

export type StaffSave = { locale: string; orders: { id: number; label: string }[]; orderId?: number | null; designId?: number | null; name?: string; saved?: boolean };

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

function DecorPicker({ label, value, onChange, custom = false }: { label: string; value: string; onChange: (v: string) => void; custom?: boolean }) {
  const t = useTranslations("decors");
  const tcfg = useTranslations("configurator");
  const isCustom = isCustomColor(value);
  return (
    <div>
      <p className="label">
        {label}: <span className="font-normal text-muted">{isCustom ? value.toUpperCase() : t(value)}</span>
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
      {custom && (
        <label className={`mt-2 flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${isCustom ? "border-ink" : "border-line"}`}>
          <input type="color" value={isCustom ? value : "#8a8f6a"} onChange={(e) => onChange(e.target.value)} className="size-7 cursor-pointer rounded border-0 bg-transparent p-0" />
          {tcfg("customColor")}
        </label>
      )}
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

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span className="label !mb-0">{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-[#151412]" />
    </label>
  );
}

/** Profi-Planung: einzelne Schränke einer Zeile bearbeiten */
function RunEditor({ cfg, id, onChange }: { cfg: KitchenConfig; id: RunId; onChange: (mods: KitchenModule[] | undefined) => void }) {
  const t = useTranslations("configurator");
  const custom = cfg.runs?.[id];
  const mods = custom ?? autoModules(cfg, id);
  const len = runLength(cfg, id);
  const sum = runSum(mods);
  const diff = Math.round((len - sum) * 10) / 10;
  const edit = (i: number, patch: Partial<KitchenModule>) => onChange(mods.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  return (
    <div className="rounded-xl border border-line bg-card p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{t(`runs.${id}`)}</p>
        <span className={`text-xs font-semibold tabular-nums ${Math.abs(diff) < 0.5 ? "text-ok" : "text-bad"}`} dir="ltr">
          {sum} / {len} cm{Math.abs(diff) >= 0.5 && ` (${diff > 0 ? "+" : ""}${diff} ${t("free")})`}
        </span>
      </div>
      <ul className="space-y-1.5">
        {mods.map((m, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <span className="w-5 text-xs text-muted">{i + 1}</span>
            <select value={m.kind} onChange={(e) => edit(i, { kind: e.target.value as ModuleKind })} className="min-w-0 flex-1 rounded-md border border-line bg-paper px-2 py-1.5 text-sm">
              {MODULE_KINDS.map((k) => (
                <option key={k} value={k}>{t(`moduleKinds.${k}`)}</option>
              ))}
            </select>
            <input
              type="number"
              inputMode="decimal"
              value={m.width}
              min={15}
              max={120}
              onChange={(e) => edit(i, { width: Number(e.target.value) })}
              className="w-16 rounded-md border border-line bg-paper px-2 py-1.5 text-end text-sm tabular-nums"
              dir="ltr"
              aria-label={t("moduleWidth")}
            />
            <button type="button" onClick={() => onChange(mods.filter((_, j) => j !== i))} className="rounded p-1 text-muted hover:bg-bad/10 hover:text-bad" aria-label={t("removeModule")}>
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => onChange([...mods, { kind: "door", width: Math.min(120, Math.max(15, diff > 15 ? Math.min(diff, 60) : 60)) }])} className="btn btn-ghost btn-sm !px-2.5 !py-1">
          <Plus size={14} /> {t("addModule")}
        </button>
        {custom && (
          <button type="button" onClick={() => onChange(undefined)} className="btn btn-ghost btn-sm !px-2.5 !py-1">
            <Wand2 size={14} /> {t("autoModules")}
          </button>
        )}
      </div>
    </div>
  );
}

export function Configurator({ staff = false, initialConfig, save }: { staff?: boolean; initialConfig?: FurnitureConfig | null; save?: StaffSave }) {
  const t = useTranslations("configurator");
  const tc = useTranslations("common");
  const th = useTranslations("handles");
  const router = useRouter();
  const search = useSearchParams();
  const initial = useMemo(
    () => decodeConfig(search.get("c")) ?? initialConfig ?? (search.get("type") ? sanitize({ type: search.get("type") as FurnitureType }) : DEFAULTS.wardrobe),
    // nur beim ersten Laden auswerten
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [cfg, setCfg] = useState<FurnitureConfig>(initial);
  const [dims, setDims] = useState(true);
  const [mode, setMode] = useState<"3d" | "drawing">(search.get("view") === "drawing" ? "drawing" : "3d");
  const stage = useRef<HTMLDivElement>(null);
  const fromMeasure = search.get("from") === "measure";

  // Konfiguration in der URL halten → teilbar & vom Dashboard aus öffnenbar
  useEffect(() => {
    const id = setTimeout(() => {
      const sp = new URLSearchParams(window.location.search);
      sp.set("c", decodeURIComponent(encodeConfig(cfg)));
      sp.delete("saved");
      window.history.replaceState(null, "", `${window.location.pathname}?${sp}`);
    }, 250);
    return () => clearTimeout(id);
  }, [cfg]);

  const set = (patch: Partial<FurnitureConfig>) => setCfg((c) => sanitize({ ...c, ...patch } as FurnitureConfig));
  const setType = (type: FurnitureType) => setCfg(DEFAULTS[type]);
  const setRun = (id: RunId, mods: KitchenModule[] | undefined) =>
    setCfg((c) => {
      if (c.type !== "kitchen") return c;
      const runs = { ...c.runs };
      if (mods) runs[id] = mods;
      else delete runs[id];
      return { ...c, runs: Object.keys(runs).length ? runs : undefined };
    });

  const downloadImage = () => {
    const canvas = stage.current?.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `nvar-${cfg.type}.png`;
    a.click();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div className="min-w-0">
        <div className="no-print mb-3 flex flex-wrap items-center gap-2">
          <div className="inline-grid grid-cols-2 rounded-full bg-paper-2 p-1 text-sm font-semibold">
            {(["3d", "drawing"] as const).map((k) => (
              <button key={k} type="button" onClick={() => setMode(k)} className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 transition ${mode === k ? "bg-ink text-paper shadow" : "text-ink-2 hover:text-ink"}`}>
                {k === "3d" ? <Box size={15} /> : <DraftingCompass size={15} />} {t(`mode.${k}`)}
              </button>
            ))}
          </div>
          {mode === "drawing" && (
            <button type="button" onClick={() => window.print()} className="btn btn-ghost btn-sm">
              <Printer size={15} /> {t("printDrawing")}
            </button>
          )}
        </div>
        {mode === "drawing" && (
          <div className="rounded-2xl border border-line bg-white p-3 sm:p-5 print:border-0 print:p-0">
            <Drawing config={cfg} />
          </div>
        )}
      <div ref={stage} className={`relative h-[52vh] min-h-[340px] overflow-hidden rounded-2xl border border-line bg-[#ece7de] lg:sticky lg:top-24 lg:h-[calc(100dvh-11rem)] ${mode === "3d" ? "" : "hidden"}`}>
        {mode === "3d" && <Scene config={cfg} showDims={dims} />}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-3 text-xs text-muted">
          <span className="flex items-center gap-1.5 rounded-full bg-paper/80 px-3 py-1.5 backdrop-blur">
            <Move3d size={14} /> {t("dragHint")}
          </span>
          <span className="pointer-events-auto flex gap-2">
            {staff && (
              <button type="button" onClick={downloadImage} className="flex items-center gap-1.5 rounded-full bg-paper/80 px-3 py-1.5 font-semibold text-ink backdrop-blur hover:bg-paper">
                <Download size={14} /> {t("saveImage")}
              </button>
            )}
            <button type="button" onClick={() => setDims(!dims)} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold backdrop-blur ${dims ? "bg-ink text-paper" : "bg-paper/80 text-ink"}`}>
              <Ruler size={14} /> {tc("cm")}
            </button>
          </span>
        </div>
        {fromMeasure && <span className="absolute start-3 top-3 rounded-full bg-accent px-3 py-1 text-xs font-semibold">{t("staffBanner")}</span>}
      </div>
      </div>

      <div className="no-print space-y-7">
        <Segmented label={t("type")} value={cfg.type} onChange={setType} options={(["wardrobe", "table", "kitchen"] as const).map((v) => ({ value: v, label: t(`types.${v}`) }))} />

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
              <Segmented label={t("layout")} value={cfg.layout} onChange={(layout) => set({ layout })} options={KITCHEN_LAYOUTS.map((v) => ({ value: v, label: t(`layouts.${v}`) }))} />
              <Range label={t("backWall")} value={cfg.width} min={LIMITS.kitchen.width[0]} max={LIMITS.kitchen.width[1]} step={5} onChange={(width) => set({ width })} />
              {hasLeft(cfg) && <Range label={t("leftLen")} value={cfg.leftLen} min={LIMITS.kitchen.leg[0]} max={LIMITS.kitchen.leg[1]} step={5} onChange={(leftLen) => set({ leftLen })} />}
              {hasRight(cfg) && <Range label={t("rightLen")} value={cfg.rightLen} min={LIMITS.kitchen.leg[0]} max={LIMITS.kitchen.leg[1]} step={5} onChange={(rightLen) => set({ rightLen })} />}
              {!cfg.runs?.a && <Range label={t("modules")} unit="" value={cfg.modules} min={1} max={10} onChange={(modules) => set({ modules })} />}
              <Toggle label={t("upper")} checked={cfg.upper} onChange={(upper) => set({ upper })} />
              <Toggle label={t("island")} checked={cfg.island} onChange={(island) => set({ island })} />
              {cfg.island && (
                <>
                  <Range label={t("islandWidth")} value={cfg.islandWidth} min={LIMITS.kitchen.islandWidth[0]} max={LIMITS.kitchen.islandWidth[1]} step={5} onChange={(islandWidth) => set({ islandWidth })} />
                  <Range label={t("islandDepth")} value={cfg.islandDepth} min={LIMITS.kitchen.islandDepth[0]} max={LIMITS.kitchen.islandDepth[1]} step={5} onChange={(islandDepth) => set({ islandDepth })} />
                </>
              )}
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

        {staff && cfg.type === "kitchen" && (
          <section className="space-y-3 border-t border-line pt-6">
            <h3 className="eyebrow">{t("proTitle")}</h3>
            <p className="text-sm text-muted">{t("proHint")}</p>
            {activeRuns(cfg).map((id) => (
              <RunEditor key={id} cfg={cfg} id={id} onChange={(mods) => setRun(id, mods)} />
            ))}
          </section>
        )}

        <section className="space-y-5 border-t border-line pt-6">
          {cfg.type === "table" ? (
            <>
              <DecorPicker custom={staff} label={t("topDecor")} value={cfg.decor} onChange={(decor) => set({ decor })} />
              <DecorPicker custom={staff} label={t("baseDecor")} value={cfg.baseDecor} onChange={(baseDecor) => set({ baseDecor })} />
            </>
          ) : (
            <>
              <DecorPicker custom={staff} label={t("decor")} value={cfg.decor} onChange={(decor) => set({ decor })} />
              {cfg.type === "kitchen" && <DecorPicker custom={staff} label={t("worktop")} value={cfg.worktop} onChange={(worktop) => set({ worktop })} />}
              <Segmented label={t("handle")} value={cfg.handle} onChange={(handle) => set({ handle })} options={HANDLES.map((h) => ({ value: h, label: th(h) }))} />
            </>
          )}
        </section>

        <section className="space-y-3 border-t border-line pt-6">
          {staff && save ? (
            <form action={saveDesign} className="space-y-3">
              <h3 className="eyebrow">{t("saveTitle")}</h3>
              {save.saved && <p className="rounded-lg bg-ok/10 px-3 py-2 text-sm font-medium text-ok">{t("saved")}</p>}
              <input type="hidden" name="locale" value={save.locale} />
              <input type="hidden" name="id" value={save.designId ?? ""} />
              <input type="hidden" name="config" value={JSON.stringify(cfg)} />
              <input name="name" required defaultValue={save.name ?? ""} placeholder={t("designName")} className="field" />
              <select name="order_id" defaultValue={save.orderId ?? ""} className="field">
                <option value="">{t("noOrder")}</option>
                {save.orders.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary flex-1">
                  <Save size={16} /> {save.designId ? t("saveChanges") : t("saveDesign")}
                </button>
                {save.designId && (
                  <button formAction={saveDesignCopy} className="btn btn-ghost">{t("saveCopy")}</button>
                )}
              </div>
            </form>
          ) : (
            <>
              <p className="text-sm text-muted">{t("sendText")}</p>
              <button type="button" onClick={() => router.push(`/contact?config=${encodeConfig(cfg)}`)} className="btn btn-primary w-full">
                <Send size={16} className="rtl:-scale-x-100" /> {t("send")}
              </button>
            </>
          )}
          <button type="button" onClick={() => setCfg(DEFAULTS[cfg.type])} className="btn btn-ghost w-full">
            <RotateCcw size={16} /> {t("reset")}
          </button>
        </section>
      </div>
    </div>
  );
}
