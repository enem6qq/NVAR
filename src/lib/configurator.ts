import { DECORS, HANDLES, SINKS, type Handle } from "./catalog";

export type WardrobeConfig = { type: "wardrobe"; width: number; height: number; depth: number; doors: number; drawers: number; decor: string; handle: Handle };
export type TableConfig = { type: "table"; shape: "rect" | "round"; width: number; depth: number; height: number; decor: string; base: "fluted" | "pedestal" | "legs"; baseDecor: string };
export const MODULE_KINDS = ["door", "drawers", "sink", "hob", "oven", "dishwasher", "fridge", "tall"] as const;
export type ModuleKind = (typeof MODULE_KINDS)[number];
export type KitchenModule = { kind: ModuleKind | "corner"; width: number };
export const KITCHEN_LAYOUTS = ["straight", "l_left", "l_right", "u"] as const;
export type KitchenLayout = (typeof KITCHEN_LAYOUTS)[number];
export const RUN_IDS = ["a", "left", "right", "island"] as const;
export type RunId = (typeof RUN_IDS)[number];
export type KitchenConfig = {
  type: "kitchen";
  layout: KitchenLayout;
  width: number; // Rückwand
  leftLen: number; // Schenkel links (ab Rückwand, inkl. Ecke)
  rightLen: number;
  modules: number; // Anzahl Unterschränke an der Rückwand (Automatik)
  upper: boolean;
  island: boolean;
  islandWidth: number;
  islandDepth: number;
  decor: string;
  worktop: string;
  handle: Handle;
  sink: string;
  // Profi-Planung: einzelne Schränke je Zeile (überschreibt die Automatik)
  runs?: Partial<Record<RunId, KitchenModule[]>>;
};
export type FurnitureConfig = WardrobeConfig | TableConfig | KitchenConfig;
export type FurnitureType = FurnitureConfig["type"];

export const LIMITS = {
  wardrobe: { width: [60, 500], height: [100, 300], depth: [35, 70], doors: [1, 8], drawers: [0, 2] },
  table: { width: [40, 320], depth: [40, 140], height: [30, 110] },
  kitchen: { width: [120, 600], modules: [1, 10], leg: [120, 500], islandWidth: [100, 360], islandDepth: [60, 140], moduleWidth: [15, 120] },
} as const;

export const DEFAULTS: { [K in FurnitureType]: Extract<FurnitureConfig, { type: K }> } = {
  wardrobe: { type: "wardrobe", width: 240, height: 250, depth: 60, doors: 4, drawers: 0, decor: "cashmere", handle: "bar_black" },
  table: { type: "table", shape: "rect", width: 200, depth: 100, height: 76, decor: "ash_black", base: "fluted", baseDecor: "ash_black" },
  kitchen: { type: "kitchen", layout: "straight", width: 360, leftLen: 240, rightLen: 240, modules: 6, upper: true, island: false, islandWidth: 200, islandDepth: 90, decor: "walnut", worktop: "marble_bianco", handle: "none", sink: "pulya" },
};

const clamp = (v: unknown, [a, b]: readonly [number, number], fb: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(b, Math.max(a, Math.round(n))) : fb;
};
// Dekor-ID aus dem Katalog oder freie Farbe als Hex-Wert (#rrggbb)
const decor = (v: unknown, fb: string) => (DECORS.some((d) => d.id === v) || (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) ? (v as string) : fb);
const handle = (v: unknown, fb: Handle) => ((HANDLES as readonly string[]).includes(v as string) ? (v as Handle) : fb);

/* ---------- Küche: Zeilen & Schränke ---------- */
export const KITCHEN_DEPTH = 60; // cm, zugleich Breite des Eckschranks

export const hasLeft = (c: KitchenConfig) => c.layout === "l_left" || c.layout === "u";
export const hasRight = (c: KitchenConfig) => c.layout === "l_right" || c.layout === "u";

export function activeRuns(c: KitchenConfig): RunId[] {
  return RUN_IDS.filter((id) => id === "a" || (id === "left" && hasLeft(c)) || (id === "right" && hasRight(c)) || (id === "island" && c.island));
}

/** Frei planbare Länge einer Zeile in cm (ohne Eckschränke) */
export function runLength(c: KitchenConfig, id: RunId) {
  if (id === "a") return c.width - (hasLeft(c) ? KITCHEN_DEPTH : 0) - (hasRight(c) ? KITCHEN_DEPTH : 0);
  if (id === "left") return c.leftLen - KITCHEN_DEPTH;
  if (id === "right") return c.rightLen - KITCHEN_DEPTH;
  return c.islandWidth;
}

export function autoModules(c: KitchenConfig, id: RunId): KitchenModule[] {
  const len = runLength(c, id);
  if (len < 15) return [];
  const n = id === "a" ? Math.max(1, Math.min(c.modules, Math.floor(len / 30))) : Math.max(1, Math.round(len / 60));
  const width = Math.round((len / n) * 10) / 10;
  const kinds: ModuleKind[] = Array.from({ length: n }, (_, i) => ((id === "a" ? i % 3 === 2 : i % 2 === 1) ? "drawers" : "door"));
  if (id === "a") {
    const sinkIdx = Math.floor((n - 1) / 2);
    if (c.sink !== "none") kinds[sinkIdx] = "sink";
    if (n >= 4) kinds[sinkIdx + 2 < n ? sinkIdx + 2 : sinkIdx - 2] = "hob";
  }
  return kinds.map((kind) => ({ kind, width }));
}

export const kitchenRun = (c: KitchenConfig, id: RunId): KitchenModule[] => c.runs?.[id] ?? autoModules(c, id);
export const runSum = (mods: KitchenModule[]) => Math.round(mods.reduce((s, m) => s + m.width, 0) * 10) / 10;

export function sanitize(input: Partial<FurnitureConfig> & { type?: string }): FurnitureConfig {
  if (input.type === "table") {
    const d = DEFAULTS.table;
    const i = input as Partial<TableConfig>;
    const shape = i.shape === "round" ? "round" : "rect";
    const width = clamp(i.width, LIMITS.table.width, d.width);
    return {
      type: "table",
      shape,
      width,
      depth: shape === "round" ? width : clamp(i.depth, LIMITS.table.depth, d.depth),
      height: clamp(i.height, LIMITS.table.height, d.height),
      decor: decor(i.decor, d.decor),
      base: i.base === "pedestal" || i.base === "legs" ? i.base : "fluted",
      baseDecor: decor(i.baseDecor, d.baseDecor),
    };
  }
  if (input.type === "kitchen") {
    const d = DEFAULTS.kitchen;
    const i = input as Partial<KitchenConfig>;
    const layout = (KITCHEN_LAYOUTS as readonly string[]).includes(i.layout as string) ? (i.layout as KitchenLayout) : "straight";
    const out: KitchenConfig = {
      type: "kitchen",
      layout,
      width: clamp(i.width, LIMITS.kitchen.width, d.width),
      leftLen: clamp(i.leftLen, LIMITS.kitchen.leg, d.leftLen),
      rightLen: clamp(i.rightLen, LIMITS.kitchen.leg, d.rightLen),
      modules: clamp(i.modules, LIMITS.kitchen.modules, d.modules),
      upper: i.upper === undefined ? d.upper : Boolean(i.upper) && String(i.upper) !== "false",
      island: Boolean(i.island) && String(i.island) !== "false",
      islandWidth: clamp(i.islandWidth, LIMITS.kitchen.islandWidth, d.islandWidth),
      islandDepth: clamp(i.islandDepth, LIMITS.kitchen.islandDepth, d.islandDepth),
      decor: decor(i.decor, d.decor),
      worktop: decor(i.worktop, d.worktop),
      handle: handle(i.handle, d.handle),
      sink: i.sink === "none" || SINKS.some((s) => s.id === i.sink) ? (i.sink as string) : d.sink,
    };
    if (i.runs && typeof i.runs === "object") {
      const runs: KitchenConfig["runs"] = {};
      for (const id of activeRuns(out)) {
        const list = (i.runs as Record<string, unknown>)[id];
        if (!Array.isArray(list)) continue;
        runs[id] = list.slice(0, 14).flatMap((m) =>
          m && (MODULE_KINDS as readonly string[]).includes((m as KitchenModule).kind)
            ? [{ kind: (m as KitchenModule).kind, width: clamp((m as KitchenModule).width, LIMITS.kitchen.moduleWidth, 60) }]
            : [],
        );
      }
      if (Object.keys(runs).length) out.runs = runs;
    }
    return out;
  }
  const d = DEFAULTS.wardrobe;
  const i = input as Partial<WardrobeConfig>;
  return {
    type: "wardrobe",
    width: clamp(i.width, LIMITS.wardrobe.width, d.width),
    height: clamp(i.height, LIMITS.wardrobe.height, d.height),
    depth: clamp(i.depth, LIMITS.wardrobe.depth, d.depth),
    doors: clamp(i.doors, LIMITS.wardrobe.doors, d.doors),
    drawers: clamp(i.drawers, LIMITS.wardrobe.drawers, d.drawers),
    decor: decor(i.decor, d.decor),
    handle: handle(i.handle, d.handle),
  };
}

// URL-sichere Kodierung (Base64 von UTF-8-JSON)
export function encodeConfig(c: FurnitureConfig) {
  const json = JSON.stringify(c);
  const b64 = typeof window === "undefined" ? Buffer.from(json, "utf8").toString("base64") : btoa(unescape(encodeURIComponent(json)));
  return encodeURIComponent(b64);
}
export function decodeConfig(s: string | null | undefined): FurnitureConfig | null {
  if (!s) return null;
  try {
    const b64 = decodeURIComponent(s);
    const json = typeof window === "undefined" ? Buffer.from(b64, "base64").toString("utf8") : decodeURIComponent(escape(atob(b64)));
    return sanitize(JSON.parse(json));
  } catch {
    return null;
  }
}

// Aus einem Aufmaß-Eintrag eine Startkonfiguration ableiten
export function fromMeasurement(m: { item_type: string; width_cm: number | null; height_cm: number | null; depth_cm: number | null; decor: string | null }): FurnitureConfig | null {
  const base = { width: m.width_cm ?? undefined, height: m.height_cm ?? undefined, depth: m.depth_cm ?? undefined, decor: m.decor ?? undefined };
  if (m.item_type === "wardrobe") return sanitize({ type: "wardrobe", ...base, doors: Math.max(1, Math.round((m.width_cm ?? 240) / 60)) });
  if (m.item_type === "table") return sanitize({ type: "table", ...base, baseDecor: m.decor ?? undefined });
  if (m.item_type.startsWith("kitchen")) return sanitize({ type: "kitchen", width: m.width_cm ?? undefined, modules: Math.max(1, Math.round((m.width_cm ?? 360) / 60)), decor: m.decor ?? undefined });
  return null;
}
