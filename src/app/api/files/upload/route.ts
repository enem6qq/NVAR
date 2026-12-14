import { currentUser } from "@/lib/auth";
import { localFileStore, saveLocalFile, MAX_FILE_MB } from "@/lib/storage";

// Nur für die lokale Entwicklung: auf Vercel lädt der Browser direkt zu Supabase hoch
export async function PUT(req: Request) {
  if (!(await currentUser())) return new Response("Unauthorized", { status: 401 });
  if (!localFileStore()) return new Response("Not available", { status: 400 });
  const filePath = new URL(req.url).searchParams.get("path") ?? "";
  if (!/^files\/\d+-[a-z0-9]+\.[a-z0-9]+$/.test(filePath)) return new Response("Bad request", { status: 400 });
  const data = Buffer.from(await req.arrayBuffer());
  if (data.length > MAX_FILE_MB * 1024 * 1024) return new Response("Too large", { status: 413 });
  await saveLocalFile(filePath, data);
  return Response.json({ ok: true });
}
