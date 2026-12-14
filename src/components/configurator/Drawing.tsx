"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  KITCHEN_DEPTH, activeRuns, hasLeft, hasRight, kitchenRun,
  type FurnitureConfig, type KitchenConfig, type KitchenModule, type RunId, type TableConfig, type WardrobeConfig,
} from "@/lib/configurator";

/**
 * Technische Zeichnung (2D) mit Maßketten – alle Angaben in cm.
 * Koordinaten der Ansichten sind echte Zentimeter, `u` ist die Grundeinheit für Schrift und Abstände.
 */
const f = (n: number) => String(Math.round(n * 10) / 10);

// Küchen-Standardmaße in cm (identisch zur 3D-Ansicht)
export const KD = { plinth: 10, carc: 76, top: 4, upperY: 145, upperH: 72, upperD: 35, depth: KITCHEN_DEPTH, aisle: 110 };
const WORK_H = KD.plinth + KD.carc + KD.top; // 90
const TALL_H = KD.upperY + KD.upperH; // 217
const isTall = (k: string) => k === "tall" || k === "fridge";

function HDim({ x1, x2, y, u, label }: { x1: number; x2: number; y: number; u: number; label?: string }) {
  if (Math.abs(x2 - x1) < 0.01) return null;
  return (
    <g>
      <line x1={x1} y1={y} x2={x2} y2={y} />
      <line x1={x1} y1={y - u} x2={x1} y2={y + u} />
      <line x1={x2} y1={y - u} x2={x2} y2={y + u} />
      <text x={(x1 + x2) / 2} y={y - u * 0.8} textAnchor="middle">{label ?? f(Math.abs(x2 - x1))}</text>
    </g>
  );
}
function VDim({ x, y1, y2, u, label }: { x: number; y1: number; y2: number; u: number; label?: string }) {
  if (Math.abs(y2 - y1) < 0.01) return null;
  const my = (y1 + y2) / 2;
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2} />
      <line x1={x - u} y1={y1} x2={x + u} y2={y1} />
      <line x1={x - u} y1={y2} x2={x + u} y2={y2} />
      <text x={x - u * 0.8} y={my} textAnchor="middle" transform={`rotate(-90 ${x - u * 0.8} ${my})`}>{label ?? f(Math.abs(y2 - y1))}</text>
    </g>
  );
}
const R = ({ x, y, w, h, fill = "#fff" }: { x: number; y: number; w: number; h: number; fill?: string }) => <rect x={x} y={y} width={w} height={h} fill={fill} />;
const Num = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => (
  <text x={x} y={y} textAnchor="middle" dominantBaseline="central" className="num">{children}</text>
);

type View = { title: string; w: number; h: number; render: (u: number) => ReactNode };
type Placed = KitchenModule & { x: number; n: number | null };

function placeRun(c: KitchenConfig, id: RunId): { items: Placed[]; length: number } {
  const mods = kitchenRun(c, id);
  const items: Placed[] = [];
  let x = 0;
  if (id === "a" && hasLeft(c)) {
    items.push({ kind: "corner", width: KD.depth, x: 0, n: null });
    x = KD.depth;
  }
  mods.forEach((m, i) => {
    items.push({ ...m, x, n: i + 1 });
    x += m.width;
  });
  if (id === "a") {
    if (hasRight(c)) items.push({ kind: "corner", width: KD.depth, x: c.width - KD.depth, n: null });
    return { items, length: c.width };
  }
  return { items, length: id === "left" ? c.leftLen - KD.depth : id === "right" ? c.rightLen - KD.depth : c.islandWidth };
}

/* ---------- Küche: Grundriss ---------- */
function kitchenPlan(c: KitchenConfig, title: string): View {
  const W = c.width, D = KD.depth, L = hasLeft(c), Rr = hasRight(c);
  const iy = D + KD.aisle;
  const depth = Math.max(D, L ? c.leftLen : 0, Rr ? c.rightLen : 0, c.island ? iy + c.islandDepth : 0);
  const icx = W / 2 + ((L ? D : 0) - (Rr ? D : 0)) / 2;
  const ix = icx - c.islandWidth / 2;
  return {
    title,
    w: W,
    h: depth,
    render: (u) => {
      const a = placeRun(c, "a").items;
      const left = L ? placeRun(c, "left").items : [];
      const right = Rr ? placeRun(c, "right").items : [];
      const isl = c.island ? placeRun(c, "island").items : [];
      return (
        <>
          {/* Wände */}
          <g strokeWidth={u * 0.7}>
            <line x1={-u} y1={0} x2={W + u} y2={0} />
            {L && <line x1={0} y1={0} x2={0} y2={c.leftLen + 4 * u} />}
            {Rr && <line x1={W} y1={0} x2={W} y2={c.rightLen + 4 * u} />}
          </g>
          {a.map((m, i) => (
            <g key={`a${i}`}>
              <R x={m.x} y={0} w={m.width} h={D} fill={m.kind === "corner" ? "#eee" : "#fff"} />
              {m.n && <Num x={m.x + m.width / 2} y={D / 2}>{m.n}</Num>}
            </g>
          ))}
          {left.map((m, i) => (
            <g key={`l${i}`}>
              <R x={0} y={c.leftLen - m.x - m.width} w={D} h={m.width} />
              <Num x={D / 2} y={c.leftLen - m.x - m.width / 2}>{m.n}</Num>
            </g>
          ))}
          {right.map((m, i) => (
            <g key={`r${i}`}>
              <R x={W - D} y={D + m.x} w={D} h={m.width} />
              <Num x={W - D / 2} y={D + m.x + m.width / 2}>{m.n}</Num>
            </g>
          ))}
          {isl.map((m, i) => (
            <g key={`i${i}`}>
              <R x={ix + c.islandWidth - m.x - m.width} y={iy} w={m.width} h={c.islandDepth} />
              <Num x={ix + c.islandWidth - m.x - m.width / 2} y={iy + c.islandDepth / 2}>{m.n}</Num>
            </g>
          ))}
          {/* Maße */}
          {a.map((m, i) => <HDim key={`da${i}`} x1={m.x} x2={m.x + m.width} y={-4 * u} u={u} />)}
          <HDim x1={0} x2={W} y={-9 * u} u={u} />
          {L && (
            <>
              {left.map((m, i) => <VDim key={`dl${i}`} x={-4 * u} y1={c.leftLen - m.x - m.width} y2={c.leftLen - m.x} u={u} />)}
              <VDim x={-4 * u} y1={0} y2={D} u={u} />
              <VDim x={-9 * u} y1={0} y2={c.leftLen} u={u} />
            </>
          )}
          {Rr ? (
            <>
              {right.map((m, i) => <VDim key={`dr${i}`} x={W + 5 * u} y1={D + m.x} y2={D + m.x + m.width} u={u} />)}
              <VDim x={W + 5 * u} y1={0} y2={D} u={u} />
              <VDim x={W + 10 * u} y1={0} y2={c.rightLen} u={u} />
            </>
          ) : (
            <VDim x={W + 5 * u} y1={0} y2={D} u={u} />
          )}
          {c.island && (
            <>
              <HDim x1={ix} x2={ix + c.islandWidth} y={iy + c.islandDepth + 4.5 * u} u={u} />
              <VDim x={ix + c.islandWidth + 4.5 * u} y1={iy} y2={iy + c.islandDepth} u={u} />
              <VDim x={ix + c.islandWidth / 2} y1={D} y2={iy} u={u} />
            </>
          )}
        </>
      );
    },
  };
}

/* ---------- Küche: Ansicht einer Zeile ---------- */
function kitchenElevation(c: KitchenConfig, id: RunId, title: string): View {
  const { items, length } = placeRun(c, id);
  const upper = c.upper && id !== "island";
  const high = upper || items.some((m) => isTall(m.kind));
  const H = high ? TALL_H : WORK_H;
  const Y = (h: number) => H - h;
  const { plinth: P, carc: C, top: T, upperY: UY, upperH: UH } = KD;
  return {
    title,
    w: length,
    h: H,
    render: (u) => {
      const split = (x: number, w: number, y: number, h: number) =>
        w > 65 ? (
          <>
            <R x={x} y={y} w={w / 2} h={h} />
            <R x={x + w / 2} y={y} w={w / 2} h={h} />
          </>
        ) : (
          <R x={x} y={y} w={w} h={h} />
        );
      // Arbeitsplatte: durchgehend, von Hochschränken unterbrochen
      const segs: [number, number][] = [];
      let from = 0;
      for (const m of items.filter((m) => isTall(m.kind))) {
        if (m.x > from) segs.push([from, m.x]);
        from = m.x + m.width;
      }
      if (length > from) segs.push([from, length]);
      return (
        <>
          <line x1={-2 * u} y1={H} x2={length + 2 * u} y2={H} strokeWidth={u * 0.5} />
          {items.map((m, i) => {
            const { x, width: w } = m;
            if (isTall(m.kind)) {
              const s = m.kind === "fridge" ? (TALL_H - P) * 0.36 : (TALL_H - P) * 0.5;
              return (
                <g key={i}>
                  <R x={x} y={Y(P)} w={w} h={P} fill="#ddd" />
                  {split(x, w, Y(P + s), s)}
                  {split(x, w, Y(TALL_H), TALL_H - P - s)}
                  <Num x={x + w / 2} y={Y(P + s / 2)}>{m.n}</Num>
                </g>
              );
            }
            return (
              <g key={i}>
                <R x={x} y={Y(P)} w={w} h={P} fill="#ddd" />
                {(m.kind === "door" || m.kind === "sink") && split(x, w, Y(P + C), C)}
                {(m.kind === "drawers" || m.kind === "hob") && [0, 1, 2].map((r) => <R key={r} x={x} y={Y(P + (C / 3) * (r + 1))} w={w} h={C / 3} />)}
                {m.kind === "dishwasher" && (
                  <>
                    <R x={x} y={Y(P + C)} w={w} h={C} />
                    <line x1={x + w * 0.2} y1={Y(P + C - 6)} x2={x + w * 0.8} y2={Y(P + C - 6)} />
                  </>
                )}
                {m.kind === "oven" && (
                  <>
                    <R x={x} y={Y(P + C - 60)} w={w} h={C - 60} />
                    <R x={x} y={Y(P + C)} w={w} h={60} />
                    <R x={x + w * 0.12} y={Y(P + C - 14)} w={w * 0.76} h={34} fill="#ddd" />
                  </>
                )}
                {m.kind === "corner" && (
                  <>
                    <R x={x} y={Y(P + C)} w={w} h={C} fill="#eee" />
                    <line x1={x} y1={Y(P + C)} x2={x + w} y2={Y(P)} />
                    <line x1={x + w} y1={Y(P + C)} x2={x} y2={Y(P)} />
                  </>
                )}
                {m.n && <Num x={x + w / 2} y={Y(P + C / 2)}>{m.n}</Num>}
                {upper &&
                  (m.kind === "hob" ? (
                    <polygon points={`${x + 2},${Y(UY)} ${x + w - 2},${Y(UY)} ${x + w - 2},${Y(UY + 8)} ${x + w * 0.65},${Y(UY + 8)} ${x + w * 0.65},${Y(UY + UH)} ${x + w * 0.35},${Y(UY + UH)} ${x + w * 0.35},${Y(UY + 8)} ${x + 2},${Y(UY + 8)}`} fill="#eee" />
                  ) : (
                    split(x, w, Y(UY + UH), UH)
                  ))}
              </g>
            );
          })}
          {segs.map(([s, e], i) => <R key={`t${i}`} x={s} y={Y(WORK_H)} w={e - s} h={T} fill="#bbb" />)}
          {/* Maße */}
          {items.map((m, i) => <HDim key={`d${i}`} x1={m.x} x2={m.x + m.width} y={H + 4 * u} u={u} />)}
          <HDim x1={0} x2={length} y={H + 9 * u} u={u} />
          <VDim x={-4 * u} y1={Y(0)} y2={Y(WORK_H)} u={u} />
          {high && (
            <>
              <VDim x={-4 * u} y1={Y(WORK_H)} y2={Y(UY)} u={u} />
              <VDim x={-4 * u} y1={Y(UY)} y2={Y(TALL_H)} u={u} />
              <VDim x={-9 * u} y1={Y(0)} y2={Y(TALL_H)} u={u} />
            </>
          )}
          <VDim x={length + 5 * u} y1={Y(0)} y2={Y(P)} u={u} />
          <VDim x={length + 5 * u} y1={Y(P)} y2={Y(P + C)} u={u} />
        </>
      );
    },
  };
}

/* ---------- Schrank ---------- */
function wardrobeViews(c: WardrobeConfig, t: (k: string) => string): View[][] {
  const { width: W, height: H, depth: D } = c;
  const P = 8, dz = c.drawers * 20, dw = W / c.doors;
  return [[
    {
      title: t("views.front"),
      w: W,
      h: H,
      render: (u) => (
        <>
          <R x={0} y={0} w={W} h={H} />
          <R x={3} y={H - P} w={W - 6} h={P} fill="#ddd" />
          {Array.from({ length: c.doors }).map((_, i) => <R key={i} x={i * dw} y={0} w={dw} h={H - P - dz} />)}
          {Array.from({ length: c.drawers }).flatMap((_, r) => [0, 1].map((k) => <R key={`${r}${k}`} x={(k * W) / 2} y={H - P - (r + 1) * 20} w={W / 2} h={20} />))}
          {c.doors > 1 && Array.from({ length: c.doors }).map((_, i) => <HDim key={i} x1={i * dw} x2={(i + 1) * dw} y={H + 4 * u} u={u} />)}
          <HDim x1={0} x2={W} y={H + (c.doors > 1 ? 9 : 4) * u} u={u} />
          <VDim x={-4 * u} y1={0} y2={H} u={u} />
          <VDim x={W + 5 * u} y1={H - P} y2={H} u={u} />
          {dz > 0 && <VDim x={W + 5 * u} y1={H - P - dz} y2={H - P} u={u} />}
          <VDim x={W + 5 * u} y1={0} y2={H - P - dz} u={u} />
        </>
      ),
    },
    {
      title: t("views.side"),
      w: D,
      h: H,
      render: (u) => (
        <>
          <R x={0} y={0} w={D} h={H} />
          <R x={0} y={H - P} w={D - 3} h={P} fill="#ddd" />
          <line x1={D - 2} y1={0} x2={D - 2} y2={H - P} />
          <HDim x1={0} x2={D} y={H + 4 * u} u={u} />
          <VDim x={-4 * u} y1={0} y2={H} u={u} />
        </>
      ),
    },
  ]];
}

/* ---------- Tisch ---------- */
function tableViews(c: TableConfig, t: (k: string) => string): View[][] {
  const { width: W, height: H } = c;
  const D = c.shape === "round" ? W : c.depth;
  const T = 4;
  const blocks: [number, number][] =
    c.base === "legs"
      ? [[8 - 2.5, 5], [W - 8 - 2.5, 5]]
      : c.shape === "round" || W <= (c.base === "fluted" ? 110 : 140)
        ? [[W / 2 - Math.min(W * 0.28, 24), Math.min(W * 0.56, 48)]]
        : (() => {
            const bw = c.base === "fluted" ? Math.min(30, W * 0.18) : Math.min(40, W * 0.3);
            const off = c.base === "fluted" ? Math.max(bw / 2 + 12, W * 0.22) : 35;
            return [[off - bw / 2, bw], [W - off - bw / 2, bw]] as [number, number][];
          })();
  return [[
    {
      title: t("views.top"),
      w: W,
      h: D,
      render: (u) => (
        <>
          {c.shape === "round" ? <circle cx={W / 2} cy={W / 2} r={W / 2} fill="#fff" /> : <R x={0} y={0} w={W} h={D} />}
          <HDim x1={0} x2={W} y={D + 4 * u} u={u} label={c.shape === "round" ? `Ø ${f(W)}` : undefined} />
          {c.shape === "rect" && <VDim x={-4 * u} y1={0} y2={D} u={u} />}
        </>
      ),
    },
    {
      title: t("views.front"),
      w: W,
      h: H,
      render: (u) => (
        <>
          <line x1={-2 * u} y1={H} x2={W + 2 * u} y2={H} strokeWidth={u * 0.5} />
          {blocks.map(([x, w], i) => <R key={i} x={x} y={T} w={w} h={H - T} fill="#eee" />)}
          <R x={0} y={0} w={W} h={T} fill="#bbb" />
          <HDim x1={0} x2={W} y={H + 4 * u} u={u} />
          <VDim x={-4 * u} y1={0} y2={H} u={u} />
          <VDim x={W + 5 * u} y1={0} y2={T} u={u} />
        </>
      ),
    },
  ]];
}

export function Drawing({ config }: { config: FurnitureConfig }) {
  const t = useTranslations("configurator");
  const rows: View[][] =
    config.type === "wardrobe"
      ? wardrobeViews(config, t)
      : config.type === "table"
        ? tableViews(config, t)
        : [[kitchenPlan(config, t("views.plan"))], ...activeRuns(config).map((id) => [kitchenElevation(config, id, `${t("views.elevation")} · ${t(`runs.${id}`)}`)])];

  // Grundeinheit aus der breitesten Zeile ableiten, Ränder für Maßketten und Titel
  const main = Math.max(...rows.map((row) => row.reduce((sum, v) => sum + v.w, 0)), ...rows.flat().map((v) => v.h * 0.6));
  const u = Math.max(1.2, main / 92);
  const m = { l: 14 * u, r: 13 * u, t: 17 * u, b: 13 * u };
  const placed = rows.map((row) => {
    let x = 0;
    const h = Math.max(...row.map((v) => v.h));
    const out = row.map((v) => {
      const p = { v, x: x + m.l, y: m.t + (h - v.h) };
      x += m.l + v.w + m.r;
      return p;
    });
    return { out, width: x, height: m.t + h + m.b };
  });
  const width = Math.max(...placed.map((p) => p.width));

  return (
    <div className="drawing">
      <style>{`.drawing text{fill:#151412;stroke:none}.drawing .num{font-size:${u * 2.6}px;font-weight:700;fill:#6e675e}.drawing .title{font-size:${u * 2.8}px;font-weight:700}`}</style>
      {/* Eine Grafik je Zeile im gleichen Maßstab → beim Drucken wird zwischen den Ansichten umbrochen */}
      {placed.map(({ out, height }, r) => (
        <svg key={r} viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full break-inside-avoid" direction="ltr" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize={u * 2.3} stroke="#151412" strokeWidth={u * 0.16} fill="none">
          {out.map(({ v, x, y }, i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <text x={-m.l + 2 * u} y={-(y - 4.5 * u)} className="title">{v.title}</text>
              {v.render(u)}
            </g>
          ))}
        </svg>
      ))}

      {config.type === "kitchen" && (
        <div className="mt-4 grid break-inside-avoid gap-4 text-sm sm:grid-cols-2 print:grid-cols-2">
          {activeRuns(config).map((id) => (
            <table key={id} className="w-full">
              <caption className="pb-1 text-start font-semibold">{t(`runs.${id}`)}</caption>
              <tbody>
                {kitchenRun(config, id).map((mod, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="w-8 py-1 font-semibold text-muted">{i + 1}</td>
                    <td className="py-1">{t(`moduleKinds.${mod.kind}`)}</td>
                    <td className="py-1 text-end tabular-nums" dir="ltr">{f(mod.width)} cm</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-muted">{t("drawingNote")}{config.type === "kitchen" && ` ${t("drawingNoteKitchen")}`}</p>
    </div>
  );
}
