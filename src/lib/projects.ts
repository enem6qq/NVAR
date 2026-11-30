import type { Category } from "./constants";

// Referenzprojekte (Fotos aus dem Projektordner). Titel/Beschreibung via messages: projects.items.<id>
export type Project = {
  id: string;
  image: string;
  category: Category;
  materials: string[]; // decor ids
  w: number;
  h: number;
  featured?: boolean;
};

export const PROJECTS: Project[] = [
  { id: "pb02", image: "/projects/pb02-esstisch-lamellen.webp", category: "table", materials: ["ash_black"], w: 1200, h: 1600, featured: true },
  { id: "pb07", image: "/projects/pb07-couchtisch-set-eiche.webp", category: "living", materials: ["oak_natural"], w: 1600, h: 1200, featured: true },
  { id: "pb11", image: "/projects/pb11-konsole-spiegel-schwarz.webp", category: "living", materials: ["black_matt"], w: 1200, h: 1600, featured: true },
  { id: "pb06", image: "/projects/pb06-marmor-couchtisch.webp", category: "living", materials: ["marble_nero"], w: 1200, h: 1600, featured: true },
  { id: "pb01", image: "/projects/pb01-beistelltische-esche.webp", category: "living", materials: ["ash_smoked", "travertine"], w: 1600, h: 900, featured: true },
  { id: "pb19", image: "/projects/pb19-skulptur-couchtisch.webp", category: "living", materials: ["oak_natural"], w: 900, h: 1600, featured: true },
  { id: "pb08", image: "/projects/pb08-bistrotisch-lamellen.webp", category: "table", materials: ["oak_natural"], w: 900, h: 1600 },
  { id: "pb13", image: "/projects/pb13-tv-lowboard.webp", category: "living", materials: ["walnut"], w: 1600, h: 1200 },
  { id: "pb15", image: "/projects/pb15-handbemalt-azulejo.webp", category: "table", materials: ["white_matt"], w: 1200, h: 1600 },
  { id: "pb10", image: "/projects/pb10-couchtisch-gerundet.webp", category: "living", materials: ["walnut", "oak_natural"], w: 1600, h: 1200 },
  { id: "pb16", image: "/projects/pb16-couchtisch-schwarz-matt.webp", category: "living", materials: ["black_matt"], w: 1600, h: 1200 },
  { id: "pb12", image: "/projects/pb12-esstisch-schwarz-rund.webp", category: "table", materials: ["ash_black"], w: 900, h: 1600 },
  { id: "pb14", image: "/projects/pb14-tischset-nussbaum.webp", category: "living", materials: ["walnut"], w: 1600, h: 1200 },
  { id: "pb17", image: "/projects/pb17-zylinder-tische.webp", category: "living", materials: ["ash_black", "walnut"], w: 720, h: 1280 },
  { id: "pb18", image: "/projects/pb18-satztische-struktur.webp", category: "living", materials: ["black_matt"], w: 720, h: 1280 },
  { id: "pb04", image: "/projects/pb04-lamellen-detail.webp", category: "table", materials: ["ash_black"], w: 1200, h: 1600 },
  { id: "pb09", image: "/projects/pb09-beistelltische-detail.webp", category: "living", materials: ["ash_smoked"], w: 1600, h: 900 },
  { id: "pb03", image: "/projects/pb03-esstisch-werkstatt.webp", category: "table", materials: ["ash_black"], w: 1600, h: 1200 },
  { id: "pb05", image: "/projects/pb05-beistelltisch-metall.webp", category: "living", materials: ["walnut", "black_matt"], w: 900, h: 1600 },
];
