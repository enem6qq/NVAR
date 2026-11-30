import { decorById } from "@/lib/catalog";

export function swatchStyle(id: string): React.CSSProperties {
  const d = decorById(id);
  if (d.grain)
    return {
      backgroundColor: d.color,
      backgroundImage: `repeating-linear-gradient(97deg, transparent 0 7px, ${d.grain}55 7px 8px, transparent 8px 15px, ${d.grain}33 15px 17px), linear-gradient(180deg, #ffffff14, #00000018)`,
    };
  if (d.veins)
    return {
      backgroundColor: d.color,
      backgroundImage: `linear-gradient(118deg, transparent 38%, ${d.veins}aa 39%, transparent 40.5%), linear-gradient(64deg, transparent 62%, ${d.veins}77 62.6%, transparent 63.6%), linear-gradient(150deg, transparent 20%, ${d.veins}55 20.4%, transparent 21%)`,
    };
  return { backgroundColor: d.color, backgroundImage: "linear-gradient(160deg, #ffffff1a, #00000014)" };
}

export function DecorSwatch({ id, className = "", title }: { id: string; className?: string; title?: string }) {
  return <span title={title} className={`block rounded-md ring-1 ring-black/10 ${className}`} style={swatchStyle(id)} />;
}
