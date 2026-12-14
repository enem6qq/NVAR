import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExternalLink, LogOut } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { DashNav } from "@/components/dash/DashNav";
import { logout } from "@/lib/actions-dashboard";
import { currentUser } from "@/lib/auth";
import { repo } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

export default async function DashLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("dashboard.nav");
  const user = await currentUser();
  const s = await repo.stats();
  const badges = { inquiries: s.newInquiries, calendar: s.openRequests };
  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="no-print sticky top-0 hidden h-dvh flex-col bg-ink p-4 text-paper lg:flex">
        <Link href="/dashboard" className="mb-8 px-2 pt-2">
          <Logo light size={30} />
        </Link>
        <DashNav badges={badges} />
        <div className="mt-auto space-y-3 border-t border-paper/10 pt-4 text-sm text-paper/60">
          <Suspense>
            <LanguageSwitcher className="px-2" />
          </Suspense>
          <Link href="/" className="flex items-center gap-2 px-2 hover:text-paper">
            <ExternalLink size={15} /> {t("website")}
          </Link>
          <form action={logout}>
            <input type="hidden" name="locale" value={locale} />
            <button className="flex items-center gap-2 px-2 hover:text-paper">
              <LogOut size={15} /> {t("logout")} <span className="text-paper/40">· {user}</span>
            </button>
          </form>
        </div>
      </aside>
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/dashboard">
          <Logo size={26} />
        </Link>
        <div className="flex items-center gap-3">
          <Suspense>
            <LanguageSwitcher />
          </Suspense>
          <form action={logout}>
            <input type="hidden" name="locale" value={locale} />
            <button aria-label={t("logout")}>
              <LogOut size={18} />
            </button>
          </form>
        </div>
      </header>
      <div className="lg:hidden">
        <DashNav badges={badges} />
      </div>
      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
