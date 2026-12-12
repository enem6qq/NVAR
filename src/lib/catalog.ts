// Dekore/Materialien, die NVAR verarbeitet. `color` = Grundfarbe für 3D-Vorschau,
// `grain` = Holzmaserung, `veins` = Marmoradern. Erweiterbar mit echten Musterfotos.
export type Decor = {
  id: string;
  color: string;
  grain?: string;
  veins?: string;
  roughness: number;
  group: "wood" | "lacquer" | "stone";
};

export const DECORS: Decor[] = [
  { id: "oak_natural", color: "#B07A45", grain: "#8A5A2E", roughness: 0.55, group: "wood" },
  { id: "walnut", color: "#6B4428", grain: "#4A2D18", roughness: 0.5, group: "wood" },
  { id: "ash_black", color: "#26221F", grain: "#3A342F", roughness: 0.6, group: "wood" },
  { id: "ash_smoked", color: "#5A3F2C", grain: "#3B2819", roughness: 0.55, group: "wood" },
  { id: "black_matt", color: "#1C1C1C", roughness: 0.85, group: "lacquer" },
  { id: "white_matt", color: "#EDEAE4", roughness: 0.8, group: "lacquer" },
  { id: "cashmere", color: "#CDBFAE", roughness: 0.8, group: "lacquer" },
  { id: "anthracite", color: "#3C3F42", roughness: 0.75, group: "lacquer" },
  { id: "olive", color: "#5E604A", roughness: 0.75, group: "lacquer" },
  { id: "marble_nero", color: "#111111", veins: "#BDBDBD", roughness: 0.2, group: "stone" },
  { id: "marble_bianco", color: "#ECEBE8", veins: "#9C9C9C", roughness: 0.2, group: "stone" },
  { id: "travertine", color: "#CDB79A", veins: "#B39A7B", roughness: 0.6, group: "stone" },
];

export const isCustomColor = (id: string | null | undefined): boolean => typeof id === "string" && /^#[0-9a-f]{6}$/i.test(id);

// Katalog-Dekor oder freie Lackfarbe (#rrggbb)
export const decorById = (id: string | null | undefined): Decor =>
  isCustomColor(id) ? { id: id as string, color: id as string, roughness: 0.75, group: "lacquer" } : (DECORS.find((d) => d.id === id) ?? DECORS[0]);

export const HANDLES = ["none", "bar_black", "bar_brass", "knob_black"] as const;
export type Handle = (typeof HANDLES)[number];

// Granitspülen – Modellnamen & Außenmaße (mm) aus dem Lieferantenkatalog (Thorax, Türkei).
export const SINKS = [
  { id: "target", w: 860, d: 350 },
  { id: "harlem", w: 1000, d: 340 },
  { id: "perla", w: 860, d: 440 },
  { id: "pulya", w: 1000, d: 440 },
  { id: "turo", w: 560, d: 480 },
  { id: "molto", w: 520, d: 440 },
  { id: "vero", w: 520, d: 600 },
] as const;
export type SinkId = (typeof SINKS)[number]["id"];
