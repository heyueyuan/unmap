"use client";

import Link from "next/link";
import { VibeShell } from "@/components/layout/VibeShell";
import { useI18n } from "@/lib/i18n/I18nProvider";

const STEP_ICONS = ["tune", "edit_calendar", "visibility_off", "map"] as const;

export function HowItWorksContent() {
  const { t } = useI18n();

  const steps = [
    { n: "01", title: t("howItWorks.step1Title"), body: t("howItWorks.step1Body") },
    { n: "02", title: t("howItWorks.step2Title"), body: t("howItWorks.step2Body") },
    { n: "03", title: t("howItWorks.step3Title"), body: t("howItWorks.step3Body") },
    { n: "04", title: t("howItWorks.step4Title"), body: t("howItWorks.step4Body") },
  ];

  return (
    <VibeShell>
      <main className="mx-auto max-w-3xl px-5 pb-28 pt-24 md:px-10 md:pb-24 md:pt-28">
        <p className="text-xs font-bold uppercase tracking-[0.05em] text-secondary">
          {t("howItWorks.kicker")}
        </p>
        <h1 className="font-headline mt-2 text-4xl font-black leading-tight tracking-tight text-on-surface md:text-5xl">
          {t("howItWorks.title")}
        </h1>
        <p className="mt-4 max-w-2xl text-lg font-medium leading-relaxed text-on-surface-variant">
          {t("howItWorks.intro")}
        </p>

        <ol className="mt-14 space-y-10">
          {steps.map((s, i) => (
            <li
              key={s.n}
              className="relative flex gap-5 rounded-2xl border border-outline-variant/40 bg-white/90 p-6 shadow-[0_12px_40px_rgba(85,94,121,0.06)] md:gap-8 md:p-8"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary/12 text-secondary">
                <span className="material-symbols-outlined text-[26px]">
                  {STEP_ICONS[i]}
                </span>
              </div>
              <div>
                <p className="font-headline text-[10px] font-bold uppercase tracking-[0.2em] text-secondary">
                  {s.n}
                </p>
                <h2 className="font-headline mt-1 text-xl font-bold text-on-surface md:text-2xl">
                  {s.title}
                </h2>
                <p className="mt-3 text-base leading-relaxed text-on-surface-variant">
                  {s.body}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-14 rounded-2xl bg-primary p-8 text-center text-on-primary md:p-10">
          <h3 className="font-headline text-2xl font-black md:text-3xl">
            {t("howItWorks.ctaTitle")}
          </h3>
          <p className="mx-auto mt-3 max-w-md text-base text-primary-fixed-dim">
            {t("howItWorks.ctaSub")}
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/"
              className="inline-flex rounded-xl border-2 border-on-primary/30 bg-on-primary/10 px-8 py-3 text-sm font-black text-on-primary transition hover:bg-on-primary/20"
            >
              {t("howItWorks.browse")}
            </Link>
            <Link
              href="/plan"
              className="inline-flex rounded-xl bg-secondary px-8 py-3 text-sm font-black text-on-secondary transition hover:bg-secondary/90"
            >
              {t("howItWorks.openPlan")}
            </Link>
          </div>
        </div>
      </main>
    </VibeShell>
  );
}
