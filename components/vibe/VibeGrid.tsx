"use client";

import Image from "next/image";
import Link from "next/link";
import type { VibeId } from "@/convex/vibes/catalog";
import { VIBE_UI } from "@/convex/vibes/catalog";
import { useI18n } from "@/lib/i18n/I18nProvider";

const ORDER: { id: VibeId; span: string }[] = [
  { id: "escape_grid", span: "md:col-span-7" },
  { id: "vibe_awakening", span: "md:col-span-5" },
  { id: "heritage_hunt", span: "md:col-span-5" },
  { id: "great_do_nothing", span: "md:col-span-7" },
];

export function VibeGrid() {
  const { t } = useI18n();

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:gap-7">
      {ORDER.map(({ id, span }) => {
        const v = VIBE_UI[id];
        return (
          <Link
            key={id}
            href={`/plan?vibe=${id}`}
            className={`group relative h-[min(70vw,380px)] min-h-[280px] cursor-pointer overflow-hidden rounded-xl bg-[#f6f3f5] transition-all duration-500 hover:scale-[1.01] md:h-[380px] md:min-h-0 ${span}`}
          >
            <div
              className={`absolute inset-0 z-10 ${
                id === "escape_grid"
                  ? "bg-gradient-to-t from-[#000104]/80 via-[#000104]/20 to-transparent"
                  : id === "vibe_awakening"
                    ? "bg-gradient-to-t from-[#873da6]/80 via-[#873da6]/10 to-transparent"
                    : id === "heritage_hunt"
                      ? "bg-gradient-to-t from-[#1b1b1d]/80 via-transparent to-transparent"
                      : "bg-gradient-to-t from-[#7b83a1]/80 via-transparent to-transparent"
              }`}
            />
            <Image
              src={v.image}
              alt={v.imageAlt}
              fill
              className={`object-cover transition-transform duration-700 group-hover:scale-110 ${
                id === "escape_grid" ? "grayscale-[20%]" : ""
              }`}
              sizes="(max-width: 768px) 100vw, 50vw"
              priority={id === "escape_grid"}
            />
            <div className="absolute bottom-0 left-0 z-20 p-6 md:p-7">
              <h3 className="font-[family-name:var(--font-lexend)] text-2xl font-black tracking-tight text-white md:text-3xl">
                {t(`vibes.${id}.title`)}
              </h3>
              <p className="mt-1.5 max-w-sm text-sm font-medium leading-relaxed text-white/85 md:text-[0.95rem]">
                {t(`vibes.${id}.description`)}
              </p>
              <p className="mt-2 text-[0.7rem] font-semibold uppercase tracking-wider text-white/60 md:text-xs">
                {t(`vibes.${id}.subtitle`)}
              </p>
              <div className="mt-4 flex items-center gap-2 text-sm font-bold text-white transition-transform group-hover:translate-x-2 md:mt-5">
                <span>{t("vibeGrid.continue")}</span>
                <span className="material-symbols-outlined text-lg">arrow_forward</span>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
