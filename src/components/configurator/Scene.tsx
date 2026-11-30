"use client";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import { decorById, SINKS, type Handle } from "@/lib/catalog";
import type { FurnitureConfig, KitchenConfig, TableConfig, WardrobeConfig } from "@/lib/configurator";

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

/* ---------- Küchenzeile ---------- */
function Kitchen({ c, showDims }: { c: KitchenConfig; showDims: boolean }) {
  const front = useDecor(c.decor);
  const top = useDecor(c.worktop);
  const W = c.width * CM, D = 0.6, plinth = 0.1, carcH = 0.82, T = 0.04, gap = 0.003, frontT = 0.019;
  const mw = W / c.modules;
  const sink = SINKS.find((s) => s.id === c.sink);
  const sinkIdx = Math.floor((c.modules - 1) / 2);
  const upperY = 1.45, upperH = 0.72, upperD = 0.35;
  const zf = 0; // Vorderkante der Fronten
  return (
    <group position={[0, 0, -D / 2]}>
      <Box size={[W, plinth, D - 0.06]} position={[0, plinth / 2, -0.03]} material={darkMat} />
      <Box size={[W, carcH, D - frontT]} position={[0, plinth + carcH / 2, -frontT / 2]} material={front} />
      {Array.from({ length: c.modules }).map((_, i) => {
        const x = -W / 2 + mw * (i + 0.5);
        const drawers = i % 3 === 2 && i !== sinkIdx;
        return drawers ? (
          [0, 1, 2].map((r) => {
            const h = carcH / 3;
            const y = plinth + h * (r + 0.5);
            return (
              <group key={`${i}-${r}`}>
                <Box size={[mw - gap * 2, h - gap * 2, frontT]} position={[x, y, D / 2 + zf]} material={front} />
                <HandleMesh kind={c.handle} position={[x, y + h / 2 - 0.05, D / 2 + 0.03]} vertical={false} length={Math.min(0.3, mw * 0.5)} />
              </group>
            );
          })
        ) : (
          <group key={i}>
            <Box size={[mw - gap * 2, carcH - gap * 2, frontT]} position={[x, plinth + carcH / 2, D / 2 + zf]} material={front} />
            <HandleMesh kind={c.handle} position={[x + mw / 2 - 0.05, plinth + carcH - 0.12, D / 2 + 0.03]} vertical />
          </group>
        );
      })}
      {/* Arbeitsplatte */}
      <Box size={[W + 0.02, T, D + 0.02]} position={[0, plinth + carcH + T / 2, 0.01]} material={top} />
      {sink && (
        <mesh position={[-W / 2 + mw * (sinkIdx + 0.5), plinth + carcH + T + 0.001, 0.03]} rotation={[-Math.PI / 2, 0, 0]} material={sinkMat}>
          <planeGeometry args={[Math.min(sink.w / 1000, W * 0.9), sink.d / 1000]} />
        </mesh>
      )}
      {c.upper &&
        Array.from({ length: c.modules }).map((_, i) => {
          const x = -W / 2 + mw * (i + 0.5);
          return (
            <group key={`u${i}`}>
              <Box size={[mw - gap * 2, upperH, upperD - frontT]} position={[x, upperY + upperH / 2, -D / 2 + (upperD - frontT) / 2]} material={front} />
              <Box size={[mw - gap * 2, upperH - gap * 2, frontT]} position={[x, upperY + upperH / 2, -D / 2 + upperD - frontT / 2]} material={front} />
              <HandleMesh kind={c.handle} position={[x + mw / 2 - 0.05, upperY + 0.08, -D / 2 + upperD + 0.012]} vertical length={0.14} />
            </group>
          );
        })}
      {showDims && (
        <>
          <Dim position={[0, plinth + carcH + T + 0.06, D / 2 + 0.05]} label={`${c.width} cm`} />
          <Dim position={[W / 2 + 0.12, (plinth + carcH + T) / 2, D / 2]} label="90 cm" />
        </>
      )}
    </group>
  );
}

/* ---------- Szene ---------- */
export default function Scene({ config, showDims = true }: { config: FurnitureConfig; showDims?: boolean }) {
  const size =
    config.type === "table"
      ? Math.max(config.width, config.depth) * CM
      : config.type === "kitchen"
        ? config.width * CM
        : Math.max(config.width, config.height) * CM;
  const dist = Math.max(2.2, size * (config.type === "table" ? 1.6 : 2));
  const targetY = config.type === "table" ? (config.height * CM) / 2 : config.type === "kitchen" ? 1.0 : (config.height * CM) / 2;
  const wall = config.type !== "table";
  const wallZ = config.type === "kitchen" ? -0.6 : config.type === "wardrobe" ? -config.depth * CM : 0;

  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [dist * 0.55, targetY + dist * 0.35, dist], fov: 38 }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
      <color attach="background" args={["#ece7de"]} />
      <hemisphereLight args={["#fffaf0", "#b9ae9c", 0.9]} />
      <directionalLight position={[3, 5, 4]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <directionalLight position={[-4, 3, 2]} intensity={0.35} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#e3dccf" roughness={1} />
      </mesh>
      {wall && (
        <mesh position={[0, 2, wallZ - 0.002]} receiveShadow>
          <planeGeometry args={[30, 6]} />
          <meshStandardMaterial color="#efeae2" roughness={1} />
        </mesh>
      )}
      {config.type === "wardrobe" && <Wardrobe c={config} showDims={showDims} />}
      {config.type === "table" && <Table c={config} showDims={showDims} />}
      {config.type === "kitchen" && <Kitchen c={config} showDims={showDims} />}
      <ContactShadows position={[0, 0.001, 0]} opacity={0.35} scale={12} blur={2.4} far={3} />
      <OrbitControls target={[0, targetY, 0]} enablePan={false} minDistance={0.8} maxDistance={12} maxPolarAngle={Math.PI / 2 - 0.05} makeDefault />
    </Canvas>
  );
}
