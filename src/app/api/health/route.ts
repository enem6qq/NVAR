import { dbError } from "@/lib/db";

export const dynamic = "force-dynamic";

// Einfache Diagnose: https://<seite>/api/health – zeigt keine geheimen Werte
export async function GET() {
  const t0 = Date.now();
  const db = await dbError(false);
  return Response.json({
    node: process.version,
    region: process.env.VERCEL_REGION ?? null,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    database: db ?? "ok",
    databaseMs: Date.now() - t0,
    configured: {
      DATABASE_URL: Boolean(process.env.DATABASE_URL ?? process.env.POSTGRES_URL),
      DASHBOARD_PASSWORD: Boolean(process.env.DASHBOARD_PASSWORD),
      SESSION_SECRET: (process.env.SESSION_SECRET ?? "").length >= 16,
      SUPABASE_STORAGE: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      RESEND_API_KEY: Boolean(process.env.RESEND_API_KEY),
    },
  });
}
