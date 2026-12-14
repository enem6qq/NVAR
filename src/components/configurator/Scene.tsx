"use client";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import { decorById, SINKS, type Handle } from "@/lib/catalog";
import { KITCHEN_DEPTH, hasLeft, hasRight, kitchenRun, type FurnitureConfig, type KitchenConfig, type KitchenModule, type TableConfig, type WardrobeConfig } from "@/lib/configurator";

const CM = 0.01;

/* ---------- Prozedurale Materialien ---------- */
const texCache = new Map<string, THREE.Texture>();

function makeTexture(id: string) {
  if (texCache.has(id)) return texCache.get(id)!;
  const d = decorById(id);
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = d.color;
  g.fillRect(0, 0, 512, 512);
  let seed = id.split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (d.grain) {
    // Holzmaserung: wellige Längslinien
    for (let i = 0; i < 90; i++) {
      const y0 = rnd() * 512;
      g.strokeStyle = d.grain + (rnd() > 0.6 ? "55" : "2a");
      g.lineWidth = 0.6 + rnd() * 2.2;
      g.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        const y = y0 + Math.sin(x / (60 + rnd() * 40) + i) * (3 + rnd() * 4);
        x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
  } else if (d.veins) {
    // Marmor: verzweigte Adern
    for (let i = 0; i < 9; i++) {
      let x = rnd() * 512,
        y = rnd() * 512;
      g.strokeStyle = d.veins + (i < 3 ? "cc" : "66");
      g.lineWidth = i < 3 ? 1.6 : 0.8;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 40; s++) {
        x += 14 + rnd() * 10;
        y += (rnd() - 0.45) * 26;
        g.lineTo(x % 512, y % 512);
      }
      g.stroke();
    }
  } else {
    // Lack: ganz feines Rauschen
    const img = g.getImageData(0, 0, 512, 512);
    for (let p = 0; p < img.data.length; p += 4) {
      const n = (rnd() - 0.5) * 6;
      img.data[p] += n;
      img.data[p + 1] += n;
      img.data[p + 2] += n;
    }
    g.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  texCache.set(id, tex);
  return tex;
}

function useDecor(id: string) {
  return useMemo(() => {
    const d = decorById(id);
    return new THREE.MeshStandardMaterial({ map: makeTexture(id), roughness: d.roughness, metalness: 0 });
  }, [id]);
}

const handleMats: Record<Exclude<Handle, "none">, THREE.MeshStandardMaterial> = {
  bar_black: new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.4, metalness: 0.6 }),
  bar_brass: new THREE.MeshStandardMaterial({ color: "#b8913f", roughness: 0.3, metalness: 0.9 }),
  knob_black: new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.4, metalness: 0.6 }),
};
const sinkMat = new THREE.MeshStandardMaterial({ color: "#2a2826", roughness: 0.35 });
const darkMat = new THREE.MeshStandardMaterial({ color: "#1d1b19", roughness: 0.9 });

function Box({ size, position, material }: { size: [number, number, number]; position: [number, number, number]; material: THREE.Material }) {
  return (
    <mesh position={position} material={material} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  );
}

function HandleMesh({ kind, position, vertical, length = 0.22 }: { kind: Handle; position: [number, number, number]; vertical: boolean; length?: number }) {
  if (kind === "none") return null;
  if (kind === "knob_black")
    return (
      <mesh position={position} material={handleMats[kind]} castShadow rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.03, 20]} />
      </mesh>
    );
  return (
    <mesh position={position} material={handleMats[kind]} castShadow rotation={vertical ? [0, 0, 0] : [0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.006, 0.006, length, 12]} />
    </mesh>
  );
}

// Maß-Beschriftung als Sprite (Canvas-Text) – kein DOM-Overlay nötig
const labelCache = new Map<string, { tex: THREE.CanvasTexture; aspect: number }>();
function labelTexture(text: string) {
  const hit = labelCache.get(text);
  if (hit) return hit;
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = "600 44px system-ui, -apple-system, Segoe UI, sans-serif";
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 44;
  c.width = w;
  c.height = 72;
  g.font = font;
  g.fillStyle = "rgba(21,20,18,0.86)";
  g.beginPath();
  g.roundRect(0, 0, w, 72, 36);
  g.fill();
  g.fillStyle = "#f3efe7";
  g.textBaseline = "middle";
  g.fillText(text, 22, 38);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const v = { tex, aspect: w / 72 };
  labelCache.set(text, v);
  return v;
}

function Dim({ position, label }: { position: [number, number, number]; label: string }) {
  const { tex, aspect } = useMemo(() => labelTexture(label), [label]);
  const h = 0.075;
  return (
    <sprite position={position} scale={[h * aspect, h, 1]} renderOrder={10}>
      <spriteMaterial map={tex} depthTest={false} transparent />
    </sprite>
  );
}

/* ---------- Schrank ---------- */
function Wardrobe({ c, showDims }: { c: WardrobeConfig; showDims: boolean }) {
  const mat = useDecor(c.decor);
  const W = c.width * CM, H = c.height * CM, D = c.depth * CM;
  const plinth = 0.08, gap = 0.003, frontT = 0.019;
  const drawerH = 0.2;
  const drawerZone = c.drawers * drawerH;
  const doorH = H - plinth - drawerZone - gap;
  const doorW = W / c.doors;
  const zf = D / 2 + frontT / 2;
  return (
    <group position={[0, 0, -D / 2]}>
      <Box size={[W - 0.06, plinth, D - 0.06]} position={[0, plinth / 2, -0.03]} material={darkMat} />
      <Box size={[W, H - plinth, D - frontT]} position={[0, plinth + (H - plinth) / 2, -frontT / 2]} material={mat} />
      {Array.from({ length: c.doors }).map((_, i) => {
        const x = -W / 2 + doorW * (i + 0.5);
        const left = i % 2 === 0;
        const hx = x + (left ? 1 : -1) * (doorW / 2 - 0.045);
        const y = plinth + drawerZone + gap + doorH / 2;
        return (
          <group key={i}>
            <Box size={[doorW - gap * 2, doorH - gap, frontT]} position={[x, y, zf]} material={mat} />
            <HandleMesh kind={c.handle} position={[c.doors === 1 ? x + doorW / 2 - 0.045 : hx, plinth + drawerZone + Math.min(1.05, doorH / 2), zf + 0.03]} vertical length={0.3} />
          </group>
        );
      })}
      {Array.from({ length: c.drawers }).map((_, r) =>
        [0, 1].map((col) => {
          const w = W / 2;
          const x = -W / 4 + col * w;
          const y = plinth + drawerH * (r + 0.5);
          return (
            <group key={`${r}-${col}`}>
              <Box size={[w - gap * 2, drawerH - gap * 2, frontT]} position={[x, y, zf]} material={mat} />
              <HandleMesh kind={c.handle} position={[x, y + drawerH / 2 - 0.04, zf + 0.03]} vertical={false} />
            </group>
          );
        }),
      )}
      {showDims && (
        <>
          <Dim position={[0, H + 0.08, D / 2]} label={`${c.width} cm`} />
          <Dim position={[W / 2 + 0.12, H / 2, D / 2]} label={`${c.height} cm`} />
          <Dim position={[W / 2 + 0.05, 0.05, 0]} label={`${c.depth} cm`} />
        </>
      )}
    </group>
  );
}

/* ---------- Tisch ---------- */
function Flutes({ points, height, radius, material }: { points: [number, number][]; height: number; radius: number; material: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4();
    points.forEach(([x, z], i) => {
      m.makeTranslation(x, height / 2, z);
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [points, height]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, points.length]} material={material} castShadow receiveShadow key={points.length}>
      <cylinderGeometry args={[radius, radius, height, 14]} />
    </instancedMesh>
  );
}

function rectPerimeter(w: number, d: number, step: number): [number, number][] {
  const pts: [number, number][] = [];
  const nx = Math.max(2, Math.round(w / step)), nz = Math.max(2, Math.round(d / step));
  for (let i = 0; i <= nx; i++) {
    const x = -w / 2 + (w * i) / nx;
    pts.push([x, -d / 2], [x, d / 2]);
  }
  for (let j = 1; j < nz; j++) {
    const z = -d / 2 + (d * j) / nz;
    pts.push([-w / 2, z], [w / 2, z]);
  }
  return pts;
}

function Table({ c, showDims }: { c: TableConfig; showDims: boolean }) {
  const top = useDecor(c.decor);
  const baseMat = useDecor(c.baseDecor);
  const W = c.width * CM, D = c.depth * CM, H = c.height * CM;
  const T = 0.04;
  const legH = H - T;
  const fr = 0.013;

  const base = useMemo(() => {
    if (c.base === "fluted") {
      if (c.shape === "round") {
        const R = Math.max(0.1, W * 0.28);
        const n = Math.round((2 * Math.PI * R) / (fr * 2.05));
        return { type: "flutes" as const, groups: [{ x: 0, pts: Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * R, Math.sin((i / n) * Math.PI * 2) * R] as [number, number]) }] };
      }
      const pw = Math.min(0.3, W * 0.18), pd = D * 0.55;
      const pts = rectPerimeter(pw, pd, fr * 2.05);
      const off = W / 2 - Math.max(pw / 2 + 0.12, W * 0.22);
      return { type: "flutes" as const, groups: W > 1.1 ? [{ x: -off, pts }, { x: off, pts }] : [{ x: 0, pts }] };
    }
    return { type: c.base };
  }, [c.base, c.shape, W, D]);

  return (
    <group>
      {c.shape === "round" ? (
        <mesh position={[0, H - T / 2, 0]} material={top} castShadow receiveShadow>
          <cylinderGeometry args={[W / 2, W / 2 - 0.004, T, 96]} />
        </mesh>
      ) : (
        <Box size={[W, T, D]} position={[0, H - T / 2, 0]} material={top} />
      )}
      {base.type === "flutes" &&
        base.groups.map((g, i) => (
          <group key={i} position={[g.x, 0, 0]}>
            <Flutes points={g.pts} height={legH} radius={fr} material={baseMat} />
          </group>
        ))}
      {base.type === "pedestal" &&
        (c.shape === "round" || W < 1.4 ? [0] : [-W / 2 + 0.35, W / 2 - 0.35]).map((x) => (
          <mesh key={x} position={[x, legH / 2, 0]} material={baseMat} castShadow>
            <cylinderGeometry args={[Math.min(0.16, W * 0.16), Math.min(0.24, W * 0.24), legH, 64]} />
          </mesh>
        ))}
      {base.type === "legs" &&
        (c.shape === "round"
          ? [0, 1, 2, 3].map((i) => [Math.cos(i * (Math.PI / 2) + Math.PI / 4) * W * 0.33, Math.sin(i * (Math.PI / 2) + Math.PI / 4) * W * 0.33] as const)
          : ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz]) => [sx * (W / 2 - 0.08), sz * (D / 2 - 0.08)] as const)
        ).map(([x, z], i) => (
          <mesh key={i} position={[x, legH / 2, z]} material={baseMat} castShadow>
            <cylinderGeometry args={[0.025, 0.017, legH, 20]} />
          </mesh>
        ))}
      {showDims && (
        <>
          <Dim position={[0, H + 0.06, c.shape === "round" ? W / 2 : D / 2]} label={c.shape === "round" ? `Ø ${c.width} cm` : `${c.width} cm`} />
          {c.shape === "rect" && <Dim position={[W / 2 + 0.08, H, 0]} label={`${c.depth} cm`} />}
          <Dim position={[(c.shape === "round" ? W / 2 : W / 2) + 0.1, H / 2, 0]} label={`${c.height} cm`} />
        </>
      )}
    </group>
  );
}

/* ---------- Küche (gerade, L, U, Insel) ---------- */
const KP = { plinth: 0.1, carcH: 0.76, T: 0.04, gap: 0.003, frontT: 0.019, upperY: 1.45, upperH: 0.72, upperD: 0.35, D: KITCHEN_DEPTH * CM };
const TALL_H = KP.upperY + KP.upperH - KP.plinth;
const isTall = (k: string) => k === "tall" || k === "fridge";
const glassMat = new THREE.MeshStandardMaterial({ color: "#0c0c0d", roughness: 0.08, metalness: 0.4 });
const steelMat = new THREE.MeshStandardMaterial({ color: "#c9ccd0", roughness: 0.45, metalness: 0.25 });

type Placed = KitchenModule & { x: number }; // x = linke Kante in m

type RunProps = {
  items: Placed[];
  length: number;
  depth?: number;
  upper: boolean;
  front: THREE.Material;
  top: THREE.Material;
  handle: Handle;
  sinkSize?: { w: number; d: number };
  upperPadStart?: number;
  upperPadEnd?: number;
  overhang?: number;
};

/** Eine Schrankzeile: lokal x = 0…length entlang der Wand, z = 0 (Wand) … depth (Front) */
function Run({ items, length, depth = KP.D, upper, front, top, handle, sinkSize, upperPadStart = 0, upperPadEnd = 0, overhang = 0.01 }: RunProps) {
  const { plinth, carcH, T, gap, frontT, upperY, upperH, upperD } = KP;
  const zf = depth - frontT / 2;
  const hz = depth + 0.012;
  const yTop = plinth + carcH + T;

  // Arbeitsplatte: durchgehend, nur von Hochschränken unterbrochen
  const segs: [number, number][] = [];
  let from = -overhang;
  for (const m of [...items].sort((a, b) => a.x - b.x).filter((m) => isTall(m.kind))) {
    if (m.x > from + 0.01) segs.push([from, m.x]);
    from = m.x + m.width * CM;
  }
  if (length + overhang > from + 0.01) segs.push([from, length + overhang]);

  const doors = (x: number, w: number, y: number, h: number, hy: number, len = 0.22) => {
    const n = w > 0.65 ? 2 : 1;
    return Array.from({ length: n }).map((_, i) => {
      const dw = w / n;
      const cx = x + dw * (i + 0.5);
      const hx = n === 2 ? (i === 0 ? x + dw - 0.04 : x + dw + 0.04) : x + w - 0.05;
      return (
        <group key={i}>
          <Box size={[dw - gap * 2, h - gap * 2, frontT]} position={[cx, y, zf]} material={front} />
          <HandleMesh kind={handle} position={[hx, hy, hz]} vertical length={len} />
        </group>
      );
    });
  };
  const drawers = (x: number, w: number, y0: number, hTotal: number, n: number) =>
    Array.from({ length: n }).map((_, r) => {
      const h = hTotal / n;
      const y = y0 + h * (r + 0.5);
      return (
        <group key={r}>
          <Box size={[w - gap * 2, h - gap * 2, frontT]} position={[x + w / 2, y, zf]} material={front} />
          <HandleMesh kind={handle} position={[x + w / 2, y + h / 2 - 0.05, hz]} vertical={false} length={Math.min(0.3, w * 0.5)} />
        </group>
      );
    });
  const upperUnit = (key: string, x: number, w: number) => (
    <group key={key}>
      <Box size={[w - gap * 2, upperH, upperD - frontT]} position={[x + w / 2, upperY + upperH / 2, (upperD - frontT) / 2]} material={front} />
      {(w > 0.65 ? [0, 1] : [0]).map((i, _, arr) => {
        const dw = w / arr.length;
        return (
          <group key={i}>
            <Box size={[dw - gap * 2, upperH - gap * 2, frontT]} position={[x + dw * (i + 0.5), upperY + upperH / 2, upperD - frontT / 2]} material={front} />
            <HandleMesh kind={handle} position={[arr.length === 2 ? (i === 0 ? x + dw - 0.04 : x + dw + 0.04) : x + w - 0.05, upperY + 0.08, upperD + 0.012]} vertical length={0.14} />
          </group>
        );
      })}
    </group>
  );

  return (
    <group>
      <Box size={[length, plinth, depth - 0.06]} position={[length / 2, plinth / 2, (depth - 0.06) / 2]} material={darkMat} />
      {segs.map(([a, b], i) => (
        <Box key={`w${i}`} size={[b - a, T, depth + overhang * 2]} position={[(a + b) / 2, plinth + carcH + T / 2, depth / 2]} material={top} />
      ))}
      {items.map((m, i) => {
        const w = m.width * CM;
        const x = m.x;
        const cx = x + w / 2;
        const tall = isTall(m.kind);
        const h = tall ? TALL_H : carcH;
        const yMid = plinth + carcH / 2;
        return (
          <group key={i}>
            <Box size={[w, h, depth - frontT]} position={[cx, plinth + h / 2, (depth - frontT) / 2]} material={front} />
            {(m.kind === "door" || m.kind === "sink") && doors(x, w, yMid, carcH, plinth + carcH - 0.14)}
            {(m.kind === "drawers" || m.kind === "hob") && drawers(x, w, plinth, carcH, 3)}
            {m.kind === "dishwasher" && drawers(x, w, plinth, carcH, 1)}
            {m.kind === "oven" && (
              <>
                {drawers(x, w, plinth, carcH - 0.6, 1)}
                <Box size={[w - gap * 2, 0.6 - gap * 2, frontT]} position={[cx, plinth + carcH - 0.3, zf]} material={glassMat} />
                <mesh position={[cx, plinth + carcH - 0.07, hz + 0.01]} rotation={[0, 0, Math.PI / 2]} material={steelMat}>
                  <cylinderGeometry args={[0.007, 0.007, w * 0.8, 12]} />
                </mesh>
              </>
            )}
            {tall &&
              (() => {
                const split = m.kind === "fridge" ? TALL_H * 0.36 : TALL_H * 0.5;
                return (
                  <>
                    {doors(x, w, plinth + split / 2, split, plinth + split - 0.18, 0.26)}
                    {doors(x, w, plinth + split + (TALL_H - split) / 2, TALL_H - split, plinth + split + 0.18, 0.26)}
                  </>
                );
              })()}
            {m.kind === "sink" && (
              <>
                <mesh position={[cx, yTop + 0.001, depth / 2 + 0.03]} rotation={[-Math.PI / 2, 0, 0]} material={sinkMat}>
                  <planeGeometry args={[Math.min(sinkSize?.w ?? 0.8, w - 0.06), Math.min(sinkSize?.d ?? 0.44, depth - 0.12)]} />
                </mesh>
                <mesh position={[cx, yTop + 0.13, depth / 2 - 0.2]} material={steelMat} castShadow>
                  <cylinderGeometry args={[0.012, 0.014, 0.26, 12]} />
                </mesh>
                <mesh position={[cx, yTop + 0.25, depth / 2 - 0.12]} rotation={[Math.PI / 2, 0, 0]} material={steelMat}>
                  <cylinderGeometry args={[0.01, 0.01, 0.17, 12]} />
                </mesh>
              </>
            )}
            {m.kind === "hob" && (
              <mesh position={[cx, yTop + 0.002, depth / 2]} rotation={[-Math.PI / 2, 0, 0]} material={glassMat}>
                <planeGeometry args={[Math.min(0.58, w - 0.04), Math.min(0.5, depth - 0.1)]} />
              </mesh>
            )}
            {upper && !tall && m.kind === "hob" && (
              <>
                <Box size={[w - 0.02, 0.08, upperD + 0.1]} position={[cx, upperY + 0.04, (upperD + 0.1) / 2]} material={steelMat} />
                <Box size={[Math.min(0.3, w * 0.5), upperH - 0.08, 0.26]} position={[cx, upperY + 0.08 + (upperH - 0.08) / 2, 0.13]} material={steelMat} />
              </>
            )}
            {upper && !tall && m.kind !== "hob" && upperUnit("u", x, w)}
          </group>
        );
      })}
      {upper && upperPadStart > 0.02 && !isTall(items[0]?.kind ?? "") && upperUnit("ps", -upperPadStart, upperPadStart)}
      {upper && upperPadEnd > 0.02 && !isTall(items.at(-1)?.kind ?? "") && upperUnit("pe", length, upperPadEnd)}
    </group>
  );
}

function place(mods: KitchenModule[], x0 = 0): Placed[] {
  let x = x0;
  return mods.map((m) => {
    const p = { ...m, x };
    x += m.width * CM;
    return p;
  });
}

/** Tiefe der gesamten Küche ab Rückwand in m */
function kitchenDepth(c: KitchenConfig) {
  return Math.max(
    KP.D,
    hasLeft(c) ? c.leftLen * CM : 0,
    hasRight(c) ? c.rightLen * CM : 0,
    c.island ? KP.D + ISLAND_AISLE + c.islandDepth * CM : 0,
  );
}
const ISLAND_AISLE = 1.1;

function Kitchen({ c, showDims }: { c: KitchenConfig; showDims: boolean }) {
  const front = useDecor(c.decor);
  const top = useDecor(c.worktop);
  const W = c.width * CM;
  const D = KP.D;
  const L = hasLeft(c), R = hasRight(c);
  const sink = SINKS.find((s) => s.id === c.sink);
  const common = { front, top, handle: c.handle, sinkSize: sink && { w: sink.w / 1000, d: sink.d / 1000 } };
  const corner: KitchenModule = { kind: "corner", width: KITCHEN_DEPTH };

  const a: Placed[] = [
    ...(L ? place([corner]) : []),
    ...place(kitchenRun(c, "a"), L ? D : 0),
    ...(R ? place([corner], W - D) : []),
  ];
  const leftLen = c.leftLen * CM - D, rightLen = c.rightLen * CM - D;
  const iw = c.islandWidth * CM, id = c.islandDepth * CM;
  const islandX = ((L ? D : 0) - (R ? D : 0)) / 2;
  const islandFar = D + ISLAND_AISLE + id;
  const yTop = KP.plinth + KP.carcH + KP.T;
  const wallH = 2.6;

  return (
    <group position={[0, 0, -kitchenDepth(c) / 2]}>
      {/* Wände */}
      <mesh position={[0, wallH / 2, -0.002]} receiveShadow>
        <planeGeometry args={[W + 3, wallH]} />
        <meshStandardMaterial color="#efeae2" roughness={1} />
      </mesh>
      {L && (
        <mesh position={[-W / 2 - 0.002, wallH / 2, (c.leftLen * CM + 0.6) / 2]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[c.leftLen * CM + 0.6, wallH]} />
          <meshStandardMaterial color="#ebe5db" roughness={1} />
        </mesh>
      )}
      {R && (
        <mesh position={[W / 2 + 0.002, wallH / 2, (c.rightLen * CM + 0.6) / 2]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[c.rightLen * CM + 0.6, wallH]} />
          <meshStandardMaterial color="#ebe5db" roughness={1} />
        </mesh>
      )}

      {/* Rückwand-Zeile */}
      <group position={[-W / 2, 0, 0]}>
        <Run items={a} length={W} upper={c.upper} {...common} overhang={L || R ? 0 : 0.01} />
      </group>
      {/* Linker Schenkel: läuft von vorne zur Ecke, Fronten zeigen nach rechts */}
      {L && leftLen > 0.1 && (
        <group position={[-W / 2, 0, c.leftLen * CM]} rotation={[0, Math.PI / 2, 0]}>
          <Run items={place(kitchenRun(c, "left"))} length={leftLen} upper={c.upper} {...common} upperPadEnd={D - KP.upperD} overhang={0} />
        </group>
      )}
      {/* Rechter Schenkel: läuft von der Ecke nach vorne, Fronten zeigen nach links */}
      {R && rightLen > 0.1 && (
        <group position={[W / 2, 0, D]} rotation={[0, -Math.PI / 2, 0]}>
          <Run items={place(kitchenRun(c, "right"))} length={rightLen} upper={c.upper} {...common} upperPadStart={D - KP.upperD} overhang={0} />
        </group>
      )}
      {/* Insel: Fronten zur Rückwand */}
      {c.island && (
        <group position={[islandX + iw / 2, 0, islandFar]} rotation={[0, Math.PI, 0]}>
          <Run items={place(kitchenRun(c, "island"))} length={iw} depth={id} upper={false} {...common} overhang={0.03} />
        </group>
      )}

      {showDims && (
        <>
          <Dim position={[0, yTop + 0.07, D + 0.03]} label={`${c.width} cm`} />
          {L && <Dim position={[-W / 2 + D + 0.03, yTop + 0.07, (c.leftLen * CM + D) / 2]} label={`${c.leftLen} cm`} />}
          {R && <Dim position={[W / 2 - D - 0.03, yTop + 0.07, (c.rightLen * CM + D) / 2]} label={`${c.rightLen} cm`} />}
          {c.island && <Dim position={[islandX, yTop + 0.07, islandFar + 0.03]} label={`${c.islandWidth} × ${c.islandDepth} cm`} />}
        </>
      )}
    </group>
  );
}

/* ---------- Szene ---------- */
function viewOf(config: FurnitureConfig) {
  if (config.type === "kitchen") {
    const depth = kitchenDepth(config);
    const size = Math.max(config.width * CM, depth * 1.5);
    const side = config.layout === "l_right" ? -0.55 : config.layout === "u" ? 0.12 : 0.55;
    return { dist: Math.max(2.6, size * 1.75), targetY: 1.0, side, lift: depth > 1 ? 0.55 : 0.35 };
  }
  if (config.type === "table") return { dist: Math.max(2.2, Math.max(config.width, config.depth) * CM * 1.6), targetY: (config.height * CM) / 2, side: 0.55, lift: 0.35 };
  return { dist: Math.max(2.2, Math.max(config.width, config.height) * CM * 2), targetY: (config.height * CM) / 2, side: 0.55, lift: 0.35 };
}

// Kamera neu ausrichten, wenn Möbeltyp oder Küchenform wechseln
function CameraRig({ config }: { config: FurnitureConfig }) {
  const { camera, controls } = useThree();
  const key = config.type === "kitchen" ? `k-${config.layout}-${config.island}` : config.type;
  useEffect(() => {
    const v = viewOf(config);
    camera.position.set(v.dist * v.side, v.targetY + v.dist * v.lift, v.dist);
    const oc = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    if (oc) {
      oc.target.set(0, v.targetY, 0);
      oc.update();
    } else camera.lookAt(0, v.targetY, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, camera, controls]);
  return null;
}

export default function Scene({ config, showDims = true }: { config: FurnitureConfig; showDims?: boolean }) {
  const v = viewOf(config);
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [v.dist * v.side, v.targetY + v.dist * v.lift, v.dist], fov: 38 }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
      <color attach="background" args={["#ece7de"]} />
      <hemisphereLight args={["#fffaf0", "#b9ae9c", 0.9]} />
      <directionalLight position={[3, 5, 4]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} />
      <directionalLight position={[-4, 3, 2]} intensity={0.35} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#e3dccf" roughness={1} />
      </mesh>
      {config.type === "wardrobe" && (
        <mesh position={[0, 2, -config.depth * CM - 0.002]} receiveShadow>
          <planeGeometry args={[30, 6]} />
          <meshStandardMaterial color="#efeae2" roughness={1} />
        </mesh>
      )}
      {config.type === "wardrobe" && <Wardrobe c={config} showDims={showDims} />}
      {config.type === "table" && <Table c={config} showDims={showDims} />}
      {config.type === "kitchen" && <Kitchen c={config} showDims={showDims} />}
      <ContactShadows position={[0, 0.001, 0]} opacity={0.35} scale={14} blur={2.4} far={3} />
      <OrbitControls enablePan={false} minDistance={0.8} maxDistance={16} maxPolarAngle={Math.PI / 2 - 0.05} makeDefault />
      <CameraRig config={config} />
    </Canvas>
  );
}
