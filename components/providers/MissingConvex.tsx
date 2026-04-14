"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

export function MissingConvex() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fbf8fb] p-6 text-center">
      <p className="max-w-md text-slate-600">{t("convex.missingUrl")}</p>
    </div>
  );
}
