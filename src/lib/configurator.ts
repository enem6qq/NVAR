import { DECORS, HANDLES, SINKS, type Handle } from "./catalog";

export type WardrobeConfig = { type: "wardrobe"; width: number; height: number; depth: number; doors: number; drawers: number; decor: string; handle: Handle };
export type TableConfig = { type: "table"; shape: "rect" | "round"; width: number; depth: number; height: number; decor: string; base: "fluted" | "pedestal" | "legs"; baseDecor: string };
export type KitchenConfig = { type: "kitchen"; width: number; modules: number; upper: boolean; decor: string; worktop: string; handle: Handle; sink: string };
export type FurnitureConfig = WardrobeConfig | TableConfig | KitchenConfig;
export type FurnitureType = FurnitureConfig["type"];

export const LIMITS = {
  wardrobe: { width: [60, 500], height: [100, 300], depth: [35, 70], doors: [1, 8], drawers: [0, 2] },
  table: { width: [40, 320], depth: [40, 140], height: [30, 110] },
  kitchen: { width: [120, 600], modules: [2, 10] },
} as const;

export const DEFAULTS: { [K in FurnitureType]: Extract<FurnitureConfig, { type: K }> } = {
  wardrobe: { type: "wardrobe", width: 240, height: 250, depth: 60, doors: 4, drawers: 0, decor: "cashmere", handle: "bar_black" },
  table: { type: "table", shape: "rect", width: 200, depth: 100, height: 76, decor: "ash_black", base: "fluted", baseDecor: "ash_black" },
  kitchen: { type: "kitchen", width: 360, modules: 6, upper: true, decor: "walnut", worktop: "marble_bianco", handle: "none", sink: "pulya" },
};

const clamp = (v: unknown, [a, b]: readonly [number, number], fb: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(b, Math.max(a, Math.round(n))) : fb;
};
const decor = (v: unknown, fb: string) => (DECORS.some((d) => d.id === v) ? (v as string) : fb);
const handle = (v: unknown, fb: Handle) => ((HANDLES as readonly string[]).includes(v as string) ? (v as Handle) : fb);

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
    return {
      type: "kitchen",
      width: clamp(i.width, LIMITS.kitchen.width, d.width),
      modules: clamp(i.modules, LIMITS.kitchen.modules, d.modules),
      upper: i.upper === undefined ? d.upper : Boolean(i.upper) && String(i.upper) !== "false",
      decor: decor(i.decor, d.decor),
      worktop: decor(i.worktop, d.worktop),
      handle: handle(i.handle, d.handle),
      sink: i.sink === "none" || SINKS.some((s) => s.id === i.sink) ? (i.sink as string) : d.sink,
    };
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
  if (m.item_type.startsWith("kitchen")) return sanitize({ type: "kitchen", width: m.width_cm ?? undefined, modules: Math.max(2, Math.round((m.width_cm ?? 360) / 60)), decor: m.decor ?? undefined });
  return null;
}
