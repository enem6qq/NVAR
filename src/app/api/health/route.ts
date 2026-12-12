import { all, dbError } from "@/lib/db";
import { repo } from "@/lib/repo";
import { createSession, verifySession } from "@/lib/session";

export const dynamic = "force-dynamic";

async function step(fn: () => Promise<unknown>) {
  const t0 = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      fn(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout 8s")), 8000);
      }),
    ]);
    return `ok ${Date.now() - t0}ms`;
  } catch (e) {
    return `FEHLER ${Date.now() - t0}ms: ${(e instanceof Error ? e.message : String(e)).replace(/postgres(ql)?:\/\/\S+/gi, "[URL]").slice(0, 200)}`;
  } finally {
    clearTimeout(timer);
  }
}

// Einfache Diagnose: https://<seite>/api/health – zeigt keine geheimen Werte
export async function GET(req: Request) {
  const t0 = Date.now();
  const db = await dbError(false);
  const deep = new URL(req.url).searchParams.has("deep");
  const steps: Record<string, string> = {};
  if (deep && !db) {
    steps.param = await step(() => all("SELECT ?::int AS n, ?::text AS s", 1, "x"));
    steps.parallel12 = await step(() => Promise.all(Array.from({ length: 12 }, (_, i) => all("SELECT ?::int AS n", i))));
    steps.stats = await step(() => repo.stats());
    steps.appointments = await step(() => repo.appointments(new Date().toISOString().slice(0, 10), "9999"));
    steps.inquiries = await step(() => repo.inquiries());
    steps.orders = await step(() => repo.orders());
    steps.session = await step(async () => {
      const s = await createSession("test");
      if (!(await verifySession(s.value))) throw new Error("verify failed");
    });
  }
  return Response.json({
    node: process.version,
    region: process.env.VERCEL_REGION ?? null,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    database: db ?? "ok",
    databaseMs: Date.now() - t0,
    ...(deep ? { steps } : {}),
    configured: {
      DATABASE_URL: Boolean(process.env.DATABASE_URL ?? process.env.POSTGRES_URL),
      DASHBOARD_PASSWORD: Boolean(process.env.DASHBOARD_PASSWORD),
      SESSION_SECRET: (process.env.SESSION_SECRET ?? "").length >= 16,
      SUPABASE_STORAGE: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      RESEND_API_KEY: Boolean(process.env.RESEND_API_KEY),
    },
  });
}
