import { currentUser } from "@/lib/auth";
import { repo } from "@/lib/repo";
import { fileResponse } from "@/lib/storage";

// Dateien eines Auftrags: nur für Mitarbeiter – außer veröffentlichte 3D-Modelle
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await repo.file(Number(id) || 0);
  if (!f) return new Response("Not found", { status: 404 });
  if (!f.is_public && !(await currentUser())) return new Response("Unauthorized", { status: 401 });
  return fileResponse(f.path, f.name);
}
