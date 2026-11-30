import { currentUser } from "@/lib/auth";
import { readUpload } from "@/lib/storage";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif" };

// Aufmaß-Fotos sind nur für angemeldete Mitarbeiter sichtbar
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  if (!(await currentUser())) return new Response("Unauthorized", { status: 401 });
  const { file } = await params;
  if (!/^[\w.-]+$/.test(file)) return new Response("Bad request", { status: 400 });
  const r = await readUpload(file);
  if (!r) return new Response("Not found", { status: 404 });
  return new Response(r.body, {
    headers: {
      "Content-Type": r.contentType ?? TYPES[file.split(".").pop() ?? ""] ?? "application/octet-stream",
      "Cache-Control": "private, max-age=86400",
    },
  });
}
