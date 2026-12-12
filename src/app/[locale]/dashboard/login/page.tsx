import { setRequestLocale } from "next-intl/server";
import { Logo } from "@/components/Logo";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }> }) {
  const { locale } = await params;
  const { next } = await searchParams;
  setRequestLocale(locale);
  const prod = process.env.NODE_ENV === "production";
  const missing = [
    prod && !process.env.DASHBOARD_PASSWORD && "DASHBOARD_PASSWORD",
    prod && (process.env.SESSION_SECRET ?? "").length < 16 && "SESSION_SECRET (min. 16 Zeichen)",
    process.env.VERCEL && !(process.env.DATABASE_URL ?? process.env.POSTGRES_URL) && "DATABASE_URL (Supabase oder Neon)",
    process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN && !(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) && "Foto-Speicher: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (oder Vercel Blob)",
  ].filter(Boolean) as string[];
  return (
    <div className="grid min-h-dvh place-items-center bg-ink px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo light size={40} />
        </div>
        <LoginForm next={next} locale={locale} missing={missing} />
      </div>
    </div>
  );
}
