import "server-only";
import path from "node:path";
import { DATA_DIR } from "./db";

/**
 * Ablage für Aufmaß-Fotos.
 * - Mit BLOB_READ_WRITE_TOKEN (Vercel Blob) → private Blobs, nur über /uploads/<name> mit Login abrufbar
 * - Sonst lokal unter ./data/uploads
 */
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export async function saveUpload(name: string, data: Buffer, contentType: string) {
  if (useBlob()) {
    const { put } = await import("@vercel/blob");
    await put(`aufmass/${name}`, data, { access: "private", contentType, addRandomSuffix: false });
    return;
  }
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
  try {
    const fs = await import("node:fs/promises");
    return { body: new Uint8Array(await fs.readFile(path.join(UPLOAD_DIR, name))) };
  } catch {
    return null;
  }
}
