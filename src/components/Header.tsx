"use client";
import { useEffect, useState, Suspense } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Menu, X, Phone } from "lucide-react";
import { Logo } from "./Logo";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { SITE, telHref } from "@/lib/site";

export function Header() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  const links = [
    { href: "/projects", label: t("projects") },
    { href: "/#services", label: t("services") },
    { href: "/#process", label: t("process") },
    { href: "/configurator", label: t("configurator") },
    { href: "/contact", label: t("contact") },
  ] as const;

  return (
    <header
      className={`no-print fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled || open ? "border-b border-line bg-paper/90 backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:h-20 lg:px-8">
        <Link href="/" aria-label="NVAR Home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-7 text-[0.95rem] font-medium lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="relative py-1 text-ink-2 transition-colors hover:text-ink after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-ink after:transition-transform hover:after:scale-x-100">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-4 lg:flex">
          <Suspense>
            <LanguageSwitcher />
          </Suspense>
          <a href={telHref()} className="btn btn-ghost btn-sm" dir="ltr">
            <Phone size={15} /> {SITE.phone}
          </a>
          <Link href="/contact?tab=booking" className="btn btn-primary btn-sm">
            {t("book")}
          </Link>
        </div>
        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? t("close") : t("menu")}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div className="border-t border-line bg-paper px-4 pb-8 pt-4 lg:hidden">
          <nav className="flex flex-col">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="font-display border-b border-line py-4 text-2xl font-bold">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-6 flex flex-col gap-3">
            <Link href="/contact?tab=booking" className="btn btn-primary">
              {t("book")}
            </Link>
            <a href={telHref()} className="btn btn-ghost" dir="ltr">
              <Phone size={16} /> {SITE.phone}
            </a>
            <Suspense>
              <LanguageSwitcher className="mt-2 self-start" />
            </Suspense>
          </div>
        </div>
      )}
    </header>
  );
}
