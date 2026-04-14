"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, useAuth } from "@clerk/nextjs";
import { UserAccountMenu } from "@/components/layout/UserAccountMenu";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import { useI18n } from "@/lib/i18n/I18nProvider";

function DesktopNavLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={[
        "font-headline text-sm transition-transform hover:scale-105",
        active
          ? "font-bold text-secondary"
          : "font-medium text-on-surface-variant hover:text-on-surface",
      ].join(" ")}
      aria-current={active ? "page" : undefined}
    >
      {label}
    </Link>
  );
}

export function VibeShell({
  children,
  bare,
}: {
  children: React.ReactNode;
  /** No app chrome — for full-bleed editorial pages (e.g. journey reveal). */
  bare?: boolean;
}) {
  const { isSignedIn, isLoaded } = useAuth();
  const pathname = usePathname() || "/";
  const { t } = useI18n();

  const topNav = [
    {
      href: "/",
      label: t("nav.home"),
      shortLabel: t("nav.home"),
      icon: "home",
      match: (p: string) => p === "/",
    },
    {
      href: "/how-it-works",
      label: t("nav.howItWorks"),
      shortLabel: t("nav.howShort"),
      icon: "help",
      match: (p: string) => p === "/how-it-works" || p.startsWith("/how-it-works/"),
    },
    {
      href: "/plan",
      label: t("nav.plan"),
      shortLabel: t("nav.plan"),
      icon: "edit_calendar",
      match: (p: string) => p === "/plan" || p.startsWith("/plan/"),
    },
  ] as const;

  if (bare) {
    return (
      <div className="min-h-screen bg-background text-on-surface selection:bg-secondary-container">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <header className="fixed top-0 z-50 flex h-16 w-full items-center justify-between border-b border-outline-variant/15 bg-white/80 px-5 shadow-[0_16px_32px_rgba(85,94,121,0.07)] backdrop-blur-xl md:px-6">
        <Link
          href="/"
          className="font-headline text-xl font-black tracking-tighter text-on-surface md:text-2xl"
        >
          Unmap
        </Link>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          {topNav.map(({ href, label, match }) => (
            <DesktopNavLink key={href} href={href} label={label} active={match(pathname)} />
          ))}
          <span
            className="font-headline text-sm font-medium text-on-surface-variant/45"
            title={t("nav.journeyHint")}
          >
            {t("nav.journey")}
          </span>
        </nav>
        <div className="flex items-center gap-2 md:gap-3">
          <LanguageToggle />
          {!isLoaded ? (
            <span className="h-9 w-9 rounded-full bg-surface-container" aria-hidden />
          ) : isSignedIn ? (
            <UserAccountMenu />
          ) : (
            <SignInButton mode="modal">
              <button
                type="button"
                className="rounded-full bg-secondary px-4 py-2 text-sm font-bold text-white hover:bg-secondary/90"
              >
                {t("shell.signIn")}
              </button>
            </SignInButton>
          )}
        </div>
      </header>
      {children}
      <nav
        className="fixed bottom-0 left-0 z-50 flex w-full justify-around rounded-t-xl border-t border-outline-variant/10 bg-white/80 px-3 pt-3 pb-6 backdrop-blur-xl md:hidden"
        aria-label="Primary"
      >
        {topNav.map(({ href, shortLabel, icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              className={[
                "flex min-w-22 flex-col items-center justify-center rounded-4xl px-5 py-2 transition-colors",
                active
                  ? "bg-secondary/15 text-secondary"
                  : "text-on-surface-variant hover:text-secondary",
              ].join(" ")}
              aria-current={active ? "page" : undefined}
            >
              <span className="material-symbols-outlined text-[22px]">{icon}</span>
              <span
                className={[
                  "font-headline mt-1 text-[10px] uppercase tracking-[0.05em]",
                  active ? "font-bold" : "font-medium",
                ].join(" ")}
              >
                {shortLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
