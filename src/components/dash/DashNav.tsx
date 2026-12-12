"use client";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LayoutGrid, Inbox, Hammer, CalendarDays, Wallet, Users, Box } from "lucide-react";

export const DASH_LINKS = [
  { href: "/dashboard", key: "overview", icon: LayoutGrid },
  { href: "/dashboard/inquiries", key: "inquiries", icon: Inbox },
  { href: "/dashboard/orders", key: "orders", icon: Hammer },
  { href: "/dashboard/planner", key: "planner", icon: Box },
  { href: "/dashboard/calendar", key: "calendar", icon: CalendarDays },
  { href: "/dashboard/payments", key: "payments", icon: Wallet },
  { href: "/dashboard/customers", key: "customers", icon: Users },
] as const;

export function DashNav({ badges = {} }: { badges?: Partial<Record<string, number>> }) {
  const t = useTranslations("dashboard.nav");
  const path = usePathname();
  const active = (h: string) => (h === "/dashboard" ? path === h : path.startsWith(h));
  return (
    <>
      <nav className="hidden flex-col gap-1 lg:flex">
        {DASH_LINKS.map(({ href, key, icon: Icon }) => (
          <Link key={href} href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${active(href) ? "bg-paper/10 text-paper" : "text-paper/60 hover:bg-paper/5 hover:text-paper"}`}>
            <Icon size={18} /> <span className="flex-1">{t(key)}</span>
            {!!badges[key] && <span className="rounded-full bg-accent px-2 text-xs font-bold text-accent-ink">{badges[key]}</span>}
          </Link>
        ))}
      </nav>
      {/* Mobile: untere Navigationsleiste */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-7 border-t border-line bg-card/95 backdrop-blur lg:hidden">
        {DASH_LINKS.map(({ href, key, icon: Icon }) => (
          <Link key={href} href={href} className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${active(href) ? "text-ink" : "text-muted"}`}>
            <Icon size={20} />
            <span className="max-w-full truncate px-0.5">{t(key)}</span>
            {!!badges[key] && <span className="absolute end-[22%] top-1 size-2 rounded-full bg-accent" />}
          </Link>
        ))}
      </nav>
    </>
  );
}
