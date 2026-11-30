import fs from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/lib/auth";
import { UPLOAD_DIR } from "@/lib/db";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif" };

// Aufmaß-Fotos sind nur für angemeldete Mitarbeiter sichtbar
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  if (!(await currentUser())) return new Response("Unauthorized", { status: 401 });
  const { file } = await params;
  if (!/^[\w.-]+$/.test(file)) return new Response("Bad request", { status: 400 });
  try {
    const buf = await fs.readFile(path.join(UPLOAD_DIR, file));
    return new Response(buf, { headers: { "Content-Type": TYPES[file.split(".").pop() ?? ""] ?? "application/octet-stream", "Cache-Control": "private, max-age=86400" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
