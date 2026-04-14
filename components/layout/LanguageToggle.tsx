"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Locale } from "@/lib/i18n/messages";

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();

  const btn = (code: Locale, label: string) => (
    <button
      key={code}
      type="button"
      onClick={() => setLocale(code)}
      className={[
        "rounded-full px-2.5 py-1 text-[11px] font-bold transition",
        locale === code
          ? "bg-secondary text-white shadow-sm"
          : "text-on-surface-variant hover:bg-secondary/10",
      ].join(" ")}
      aria-pressed={locale === code}
      aria-label={`${t("lang.switch")}: ${label}`}
    >
      {label}
    </button>
  );

  return (
    <div
      className={[
        "flex items-center gap-0.5 rounded-full border border-outline-variant/30 bg-white/80 p-0.5",
        className,
      ].join(" ")}
      role="group"
      aria-label={t("lang.switch")}
    >
      {btn("zh", t("lang.zh"))}
      {btn("en", t("lang.en"))}
    </div>
  );
}
