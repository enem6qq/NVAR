import "server-only";
import path from "node:path";
import { DATA_DIR } from "./db";

/**
 * Ablage für Aufmaß-Fotos.
 * - Mit BLOB_READ_WRITE_TOKEN (Vercel Blob) → private Blobs, nur über /uploads/<name> mit Login abrufbar
 * - Mit SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (Supabase Storage) → privater Bucket "aufmass"
 * - Sonst lokal unter ./data/uploads
 */
const BUCKET = process.env.SUPABASE_BUCKET ?? "aufmass";
const supa = () => {
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { base: `${url}/storage/v1`, headers: { Authorization: `Bearer ${key}`, apikey: key } } : null;
};

async function supaUpload(name: string, data: Buffer, contentType: string) {
  const s = supa()!;
  const send = () =>
    fetch(`${s.base}/object/${BUCKET}/${name}`, { method: "POST", headers: { ...s.headers, "Content-Type": contentType, "x-upsert": "true" }, body: new Uint8Array(data) });
  let res = await send();
  if (!res.ok) {
    // Bucket fehlt vermutlich noch → privat anlegen und erneut versuchen
    await fetch(`${s.base}/bucket`, { method: "POST", headers: { ...s.headers, "Content-Type": "application/json" }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
    res = await send();
  }
  if (!res.ok) throw new Error(`Supabase Storage: ${res.status} ${await res.text()}`);
}
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export async function saveUpload(name: string, data: Buffer, contentType: string) {
  if (useBlob()) {
    const { put } = await import("@vercel/blob");
    await put(`aufmass/${name}`, data, { access: "private", contentType, addRandomSuffix: false });
    return;
  }
  if (supa()) return supaUpload(name, data, contentType);
  if (process.env.VERCEL) throw new Error("BLOB_READ_WRITE_TOKEN fehlt – bitte in Vercel unter Storage einen Blob-Speicher verbinden.");
  const fs = await import("node:fs/promises");
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), data);
}

export async function readUpload(name: string): Promise<{ body: BodyInit; contentType?: string } | null> {
  if (useBlob()) {
    const { get } = await import("@vercel/blob");
    const r = await get(`aufmass/${name}`, { access: "private" });
    if (!r || r.statusCode !== 200 || !r.stream) return null;
    return { body: r.stream, contentType: r.blob.contentType ?? undefined };
  }
  const s = supa();
  if (s) {
    const res = await fetch(`${s.base}/object/authenticated/${BUCKET}/${name}`, { headers: s.headers });
    if (!res.ok || !res.body) return null;
    return { body: res.body, contentType: res.headers.get("content-type") ?? undefined };
  }
  try {
    const fs = await import("node:fs/promises");
    return { body: new Uint8Array(await fs.readFile(path.join(UPLOAD_DIR, name))) };
  } catch {
    return null;
  }
}

/* ---------- Große Dateien (SketchUp, PDF, 3D-Modelle): direkt vom Browser in den Speicher ---------- */
export const FILE_EXTENSIONS = ["skp", "glb", "pdf", "dwg", "dxf", "layout", "stl", "obj", "zip", "jpg", "jpeg", "png", "webp"];
export const MAX_FILE_MB = 50;
export const localFileStore = () => !supa() && !process.env.VERCEL;

async function ensureBucket() {
  const s = supa()!;
  await fetch(`${s.base}/bucket`, { method: "POST", headers: { ...s.headers, "Content-Type": "application/json" }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) }).catch(() => {});
}

/** Adresse, an die der Browser die Datei per PUT schickt */
export async function uploadTarget(filePath: string): Promise<string> {
  const s = supa();
  if (!s) {
    if (process.env.VERCEL) throw new Error("Für Datei-Uploads müssen SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY gesetzt sein.");
    return `/api/files/upload?path=${encodeURIComponent(filePath)}`;
  }
  const sign = () => fetch(`${s.base}/object/upload/sign/${BUCKET}/${filePath}`, { method: "POST", headers: s.headers });
  let res = await sign();
  if (!res.ok) {
    await ensureBucket();
    res = await sign();
  }
  if (!res.ok) throw new Error(`Supabase Storage: ${res.status} ${await res.text()}`);
  const { url } = (await res.json()) as { url: string };
  return `${s.base}${url}`;
}

/** Datei ausliefern: Supabase → kurzlebiger Link, lokal → Inhalt */
export async function fileResponse(filePath: string, name: string): Promise<Response> {
  const s = supa();
  if (s) {
    const res = await fetch(`${s.base}/object/sign/${BUCKET}/${filePath}`, { method: "POST", headers: { ...s.headers, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 300 }) });
    if (!res.ok) return new Response("Not found", { status: 404 });
    const { signedURL } = (await res.json()) as { signedURL: string };
    return Response.redirect(`${s.base}${signedURL}`, 302);
  }
  try {
    const fs = await import("node:fs/promises");
    const buf = await fs.readFile(path.join(UPLOAD_DIR, filePath));
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `inline; filename="${encodeURIComponent(name)}"` } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

export async function saveLocalFile(filePath: string, data: Buffer) {
  const fs = await import("node:fs/promises");
  const full = path.join(UPLOAD_DIR, filePath);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
}

export async function removeFile(filePath: string) {
  const s = supa();
  if (s) {
    await fetch(`${s.base}/object/${BUCKET}/${filePath}`, { method: "DELETE", headers: s.headers }).catch(() => {});
    return;
  }
  const fs = await import("node:fs/promises");
  await fs.unlink(path.join(UPLOAD_DIR, filePath)).catch(() => {});
}
