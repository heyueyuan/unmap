"use client";

import { UserAccountMenu } from "@/components/layout/UserAccountMenu";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAction, useQuery } from "convex/react";
import type { GenericId } from "convex/values";
import { api } from "@/convex/_generated/api";
import { VibeShell } from "@/components/layout/VibeShell";
import type { VibeId } from "@/convex/vibes/catalog";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import { useI18n } from "@/lib/i18n/I18nProvider";

const MYSTERY_HERO_BG =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuC6PSt0K3Po2ltcOlF2M4npWvuXhET95S7GohkOffkfBiJlZ2TKuxOYf2SMxQ0HTRa7l40S-tnQm-8JQ4MHguObkqoy-gqiirn0NyYdCbiFx6qk0s013uHJ1_XR0A-H7vNb5zIrI5g6EcSoA8oif7vbCIRFnwGTY6dOGuYVoazw-ainTkKCp4AbRL-PX-RbTfwVvaRf4DkPPHLD0pLPXhPT4KEwy_QobUgv1tB3j14CltyLX6WAyHJd_6qE-_FjzwCmYPNO2lwI3PE";

/** Travel flatlay — Unsplash (allowed in next.config) so it reliably loads vs. expiring aida URLs */
const PACKING_FLATLAY =
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

function formatDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

function formatDateShort(iso: string, locale: "en" | "zh") {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(locale === "zh" ? "zh-CN" : undefined, {
    month: "short",
    day: "numeric",
  });
}

/** Pull a display temp from fuzzy text; show °F if we infer C from Open-Meteo copy. */
function weatherTempLine(
  summary: string | undefined,
  t: (path: string) => string,
): { big: string; rest: string } {
  if (!summary?.trim()) {
    return { big: "—", rest: t("mystery.weatherUnlock") };
  }
  const cMatch = summary.match(/(\d+)\s*°C/i);
  if (cMatch) {
    const c = Number(cMatch[1]);
    const f = Math.round((c * 9) / 5 + 32);
    return { big: `${f}°F`, rest: summary.split("·").slice(1).join("·").trim() || summary };
  }
  const fMatch = summary.match(/(\d+)\s*°F/i);
  if (fMatch) {
    return { big: `${fMatch[1]}°F`, rest: summary.split("·").slice(1).join("·").trim() || summary };
  }
  return { big: "—", rest: summary };
}

function packingBullets(
  outfitHints: string | undefined,
  t: (path: string) => string,
): string[] {
  if (!outfitHints?.trim()) {
    return [t("mystery.pack1"), t("mystery.pack2"), t("mystery.pack3")];
  }
  const parts = outfitHints
    .split(/[.;]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 3) return parts.slice(0, 3);
  const pad = [t("mystery.pack4"), t("mystery.pack5"), t("mystery.pack6")];
  return [...parts, ...pad].slice(0, 3);
}

function useCountdown(targetMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (targetMs <= 0) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);
  const totalMs = targetMs > 0 ? Math.max(0, targetMs - now) : 0;
  const totalSec = Math.floor(totalMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return { days, hours, mins, secs, expired: targetMs > 0 ? totalMs <= 0 : true, totalMs };
}

function googleCalendarUrl(params: { title: string; departure: string; ret: string }) {
  const s = params.departure.replaceAll("-", "");
  const e = params.ret.replaceAll("-", "");
  const text = encodeURIComponent(params.title);
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${s}/${e}`;
}

export default function MysteryTripPage() {
  const { t, locale } = useI18n();
  const params = useParams();
  const router = useRouter();
  const tripId = params.tripId as string;
  const trip = useQuery(
    api.trips.getTrip,
    tripId ? { tripId: tripId as GenericId<"trips"> } : "skip",
  );
  const triggerDetailBatchDev = useAction(api.aiDetailBatch.triggerDetailBatchDev);

  const revealAtMs =
    trip && trip !== null && "revealAt" in trip ? (trip.revealAt ?? 0) : 0;
  const cd = useCountdown(revealAtMs);

  const detailUnlockAtMs =
    trip && trip !== null && "detailUnlockAt" in trip ? (trip.detailUnlockAt ?? 0) : 0;
  const detailCd = useCountdown(detailUnlockAtMs);

  const weather = useMemo(() => {
    if (!trip || trip === null || !("fuzzyPlan" in trip) || !trip.fuzzyPlan) {
      return { big: "—", rest: t("mystery.weatherCompiling") };
    }
    return weatherTempLine(trip.fuzzyPlan.weatherSummary, t);
  }, [trip, t]);

  const packing = useMemo(() => {
    if (!trip || trip === null || !("fuzzyPlan" in trip) || !trip.fuzzyPlan) {
      return packingBullets(undefined, t);
    }
    return packingBullets(trip.fuzzyPlan.outfitHints, t);
  }, [trip, t]);

  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const autoPreviewSent = useRef(false);
  const [journeyDevBusy, setJourneyDevBusy] = useState(false);
  const [journeyDevError, setJourneyDevError] = useState<string | null>(null);

  const runMysteryPreview = useCallback(async () => {
    if (!tripId) return;
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      const res = await fetch("/api/mystery/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId, locale }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPreviewError(data.error ?? "Could not load preview data");
      }
    } catch {
      setPreviewError("Network error loading preview");
    } finally {
      setPreviewBusy(false);
    }
  }, [tripId, locale]);

  useEffect(() => {
    autoPreviewSent.current = false;
  }, [tripId]);

  useEffect(() => {
    if (trip === undefined || trip === null) return;
    if (trip.unveiled) return;
    const needsFuzzyOrPlan =
      trip.status === "planning" || !("fuzzyPlan" in trip) || !trip.fuzzyPlan;
    const needsTeaser = !trip.geminiTeaser?.vibe_confirmation?.trim();
    if (!needsFuzzyOrPlan && !needsTeaser) return;
    if (autoPreviewSent.current) return;
    autoPreviewSent.current = true;
    void runMysteryPreview();
  }, [trip, runMysteryPreview]);

  if (trip === undefined) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-7xl px-6 pt-28 pb-20">
          <p className="text-on-surface-variant">{t("mystery.loading")}</p>
        </main>
      </VibeShell>
    );
  }

  if (trip === null) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-7xl px-6 pt-28 pb-20">
          <p className="text-on-surface-variant">{t("mystery.denied")}</p>
        </main>
      </VibeShell>
    );
  }

  /** After reveal — short confirmation + entry to journey. */
  if (trip.unveiled) {
    return (
      <VibeShell bare>
        <header className="fixed top-0 z-50 flex h-20 w-full items-center justify-between bg-white/80 px-6 shadow-[0_20px_40px_rgba(85,94,121,0.08)] backdrop-blur-xl md:px-12">
          <Link href="/" className="font-headline text-2xl font-black tracking-tighter text-slate-900">
            Unmap
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <UserAccountMenu />
          </div>
        </header>
        <main className="mx-auto max-w-2xl px-6 pt-32 pb-24">
          <p className="text-xs font-bold uppercase tracking-widest text-secondary">
            {t(`vibes.${trip.vibe as VibeId}.title`)}
          </p>
          <h1 className="mt-2 font-headline text-3xl font-black text-on-surface md:text-4xl">
            {t("mystery.revealedKicker")}
          </h1>
          <p className="mt-4 text-lg font-semibold text-secondary">
            {trip.destinationDisplayName ?? t("mystery.destination")}
          </p>
          <Link
            href={`/journey/${tripId}`}
            className="mt-8 inline-flex rounded-full bg-primary px-10 py-4 font-headline text-lg font-bold text-on-primary shadow-xl transition hover:scale-105"
          >
            {t("mystery.openJourney")}
          </Link>
        </main>
      </VibeShell>
    );
  }

  const fp = "fuzzyPlan" in trip ? trip.fuzzyPlan : undefined;
  const gem = "geminiTeaser" in trip ? trip.geminiTeaser : undefined;
  const savings = fp ? Math.round(fp.estimatedSavingsUsd) : 0;
  const durationMin = fp?.flightDurationMinutesOutbound ?? 195;
  const vibeTitle = t(`vibes.${trip.vibe as VibeId}.title`);

  const paymentCompletedAt =
    "paymentCompletedAt" in trip && typeof trip.paymentCompletedAt === "number"
      ? trip.paymentCompletedAt
      : 0;
  const journeyLayoutUnlocked =
    trip.paymentStatus === "paid" &&
    paymentCompletedAt > 0 &&
    Date.now() >= paymentCompletedAt + THREE_DAYS_MS;
  const devJourneyLayout =
    process.env.NODE_ENV === "development" ||
    (typeof process.env.NEXT_PUBLIC_UNMAP_DEV_FEATURES === "string" &&
      process.env.NEXT_PUBLIC_UNMAP_DEV_FEATURES === "true");
  const showJourneyLayoutCTA = devJourneyLayout || journeyLayoutUnlocked;
  const hasAiBrief = "briefPlan" in trip && trip.briefPlan != null;

  return (
    <VibeShell bare>
      <header className="fixed top-0 z-50 flex h-20 w-full items-center justify-between bg-white/80 px-6 shadow-[0_20px_40px_rgba(85,94,121,0.08)] backdrop-blur-xl md:px-12">
        <div className="flex items-center gap-12">
          <Link href="/" className="font-headline text-2xl font-black tracking-tighter text-slate-900">
            Unmap
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <span className="flex items-center gap-2 font-headline text-sm font-bold uppercase tracking-widest text-secondary">
              <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                visibility_off
              </span>
              {t("mystery.navMystery")}
            </span>
            <Link
              href="/"
              className="flex items-center gap-2 font-headline text-sm font-bold uppercase tracking-widest text-slate-500 transition-colors hover:text-secondary"
            >
              <span className="material-symbols-outlined text-xl">auto_awesome</span>
              {t("mystery.navVibe")}
            </Link>
            <span className="flex cursor-not-allowed items-center gap-2 font-headline text-sm font-bold uppercase tracking-widest text-slate-300">
              <span className="material-symbols-outlined text-xl">map</span>
              {t("mystery.navJourney")}
            </span>
          </nav>
        </div>
        <div className="flex items-center gap-2 md:gap-4">
          <LanguageToggle />
          <button type="button" className="text-slate-500 transition-transform hover:scale-105" aria-label="Notifications">
            <span className="material-symbols-outlined">notifications</span>
          </button>
          <UserAccountMenu />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 pb-20 pt-28">
        {/* Hero */}
        <section className="group relative mb-12 h-[650px] overflow-hidden rounded-xl">
          <div
            className="mystery-blur absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url('${MYSTERY_HERO_BG}')` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-primary/60" />
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            <span className="mb-6 rounded-full bg-secondary px-6 py-2 font-headline text-xs uppercase tracking-widest text-white shadow-lg">
              {t("mystery.heroBadge")}
            </span>
            <h1 className="mb-4 font-headline text-5xl font-black leading-none tracking-tighter text-white drop-shadow-xl md:text-8xl">
              {t("mystery.heroTitle")}
            </h1>
            <p className="mb-10 max-w-lg text-lg font-medium text-white/90 md:text-xl">{t("mystery.heroSub")}</p>
            <div
              className="flex flex-wrap items-center justify-center gap-1 sm:gap-2 md:scale-125"
              aria-live="polite"
              aria-atomic="true"
            >
              <div className="glass-panel flex min-w-[72px] flex-col items-center rounded-lg p-3 sm:min-w-[80px] sm:p-4">
                <span className="font-headline text-xl font-bold tabular-nums text-on-surface sm:text-2xl">
                  {String(cd.days).padStart(2, "0")}
                </span>
                <span className="font-headline text-[10px] uppercase tracking-wider opacity-60">{t("mystery.days")}</span>
              </div>
              <span className="text-xl font-bold text-white sm:text-2xl" aria-hidden>
                :
              </span>
              <div className="glass-panel flex min-w-[72px] flex-col items-center rounded-lg p-3 sm:min-w-[80px] sm:p-4">
                <span className="font-headline text-xl font-bold tabular-nums text-on-surface sm:text-2xl">
                  {String(cd.hours).padStart(2, "0")}
                </span>
                <span className="font-headline text-[10px] uppercase tracking-wider opacity-60">{t("mystery.hours")}</span>
              </div>
              <span className="text-xl font-bold text-white sm:text-2xl" aria-hidden>
                :
              </span>
              <div className="glass-panel flex min-w-[72px] flex-col items-center rounded-lg p-3 sm:min-w-[80px] sm:p-4">
                <span className="font-headline text-xl font-bold tabular-nums text-on-surface sm:text-2xl">
                  {String(cd.mins).padStart(2, "0")}
                </span>
                <span className="font-headline text-[10px] uppercase tracking-wider opacity-60">{t("mystery.mins")}</span>
              </div>
              <span className="text-xl font-bold text-white sm:text-2xl" aria-hidden>
                :
              </span>
              <div className="glass-panel flex min-w-[72px] flex-col items-center rounded-lg p-3 sm:min-w-[80px] sm:p-4">
                <span className="font-headline text-xl font-bold tabular-nums text-on-surface sm:text-2xl">
                  {String(cd.secs).padStart(2, "0")}
                </span>
                <span className="font-headline text-[10px] uppercase tracking-wider opacity-60">{t("mystery.secs")}</span>
              </div>
            </div>
            {showJourneyLayoutCTA ? (
              <>
                {devJourneyLayout && hasAiBrief ? (
                  <>
                    <button
                      type="button"
                      disabled={journeyDevBusy}
                      onClick={async () => {
                        setJourneyDevError(null);
                        setJourneyDevBusy(true);
                        try {
                          await triggerDetailBatchDev({
                            tripId: tripId as GenericId<"trips">,
                          });
                          router.push(`/journey/${tripId}?preview=1`);
                        } catch (e) {
                          setJourneyDevError(e instanceof Error ? e.message : t("mystery.batchErr"));
                        } finally {
                          setJourneyDevBusy(false);
                        }
                      }}
                      className="mt-10 inline-flex items-center gap-2 rounded-full border-2 border-white/85 bg-white/20 px-8 py-3.5 font-headline text-sm font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-white/30 disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[22px]" aria-hidden>
                        map
                      </span>
                      {journeyDevBusy ? t("mystery.starting") : t("mystery.journeyDev")}
                    </button>
                    {journeyDevError ? (
                      <p className="mt-2 max-w-md text-xs text-red-200">{journeyDevError}</p>
                    ) : null}
                  </>
                ) : (
                  <Link
                    href={`/journey/${tripId}?preview=1`}
                    className="mt-10 inline-flex items-center gap-2 rounded-full border-2 border-white/85 bg-white/20 px-8 py-3.5 font-headline text-sm font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-white/30"
                  >
                    <span className="material-symbols-outlined text-[22px]" aria-hidden>
                      map
                    </span>
                    {t("mystery.journeyLayout")}
                  </Link>
                )}
                <p className="mt-3 max-w-sm text-xs font-medium text-white/75">
                  {devJourneyLayout && hasAiBrief
                    ? t("mystery.journeyDevHint")
                    : devJourneyLayout
                      ? t("mystery.journeyDevNoBriefHint")
                      : t("mystery.journeyHint")}
                </p>
              </>
            ) : (
              <>
                <p className="mt-10 max-w-md rounded-2xl border border-white/25 bg-white/10 px-6 py-4 text-sm font-medium text-white/90">
                  {t("mystery.unlockCopy")}
                  <span className="font-bold">{t("mystery.unlockBold")}</span>
                  {t("mystery.unlockAfter")}
                </p>
                <p className="mt-3 max-w-sm text-xs font-medium text-white/75">{t("mystery.unlockSub")}</p>
              </>
            )}
          </div>
        </section>

        {previewError ? (
          <div className="mb-6 flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50/90 px-4 py-4 text-center sm:flex-row sm:justify-center">
            <p className="text-sm text-red-900">{previewError}</p>
            <button
              type="button"
              onClick={() => {
                autoPreviewSent.current = false;
                void runMysteryPreview();
              }}
              className="shrink-0 rounded-full border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-900 transition hover:bg-red-100"
            >
              {t("mystery.retry")}
            </button>
          </div>
        ) : null}
        {previewBusy ? (
          <p className="mb-8 rounded-xl bg-secondary/10 px-4 py-3 text-center text-sm font-medium text-secondary">
            {t("mystery.syncPreview")}
          </p>
        ) : trip.status === "planning" && !fp ? (
          <p className="mb-8 rounded-xl bg-amber-50 px-4 py-3 text-center text-amber-900">{t("mystery.compiling")}</p>
        ) : null}

        {/* Bento */}
        <div className="mb-12 grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="flex min-h-[320px] flex-col justify-between rounded-lg bg-surface-container-low p-8 md:col-span-4">
            <div className="flex items-start justify-between">
              <span className="material-symbols-outlined text-4xl text-secondary">wb_sunny</span>
              <span className="rounded-full bg-secondary-container px-3 py-1 font-headline text-[10px] font-bold uppercase tracking-tighter text-on-secondary-container">
                {t("mystery.currentVibes")}
              </span>
            </div>
            <div>
              <h2 className="mb-2 font-headline text-5xl font-bold text-on-surface">{weather.big}</h2>
              <p className="text-lg font-medium text-on-surface-variant">{weather.rest}</p>
            </div>
          </div>

          <div className="relative flex flex-col items-center gap-8 overflow-hidden rounded-lg bg-surface-container-low p-8 md:col-span-8 md:flex-row">
            <div className="z-10 flex-1">
              <h2 className="mb-6 font-headline text-4xl font-bold text-on-surface">{t("mystery.essentials")}</h2>
              <ul className="space-y-4">
                {packing.map((line) => (
                  <li key={line} className="flex items-center gap-4">
                    <span className="material-symbols-outlined text-2xl text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>
                      check_circle
                    </span>
                    <span className="text-lg text-on-surface-variant">{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="aspect-video w-full shrink-0 rotate-3 overflow-hidden rounded-lg shadow-lg transition-transform duration-500 hover:rotate-0 md:aspect-square md:w-2/5">
              <Image
                src={PACKING_FLATLAY}
                alt={t("mystery.flatlayAlt")}
                width={480}
                height={480}
                className="h-full w-full object-cover"
                sizes="(max-width: 768px) 100vw, 40vw"
              />
            </div>
          </div>

          <div className="relative flex min-h-[300px] items-center overflow-hidden rounded-lg bg-primary p-10 text-on-primary md:col-span-7">
            <div className="relative z-10">
              <span className="mb-2 block font-headline text-[10px] uppercase tracking-[0.2em] opacity-60">
                {t("mystery.mysteryMath")}
              </span>
              <h2 className="mb-4 font-headline text-5xl font-black md:text-6xl">
                {t("mystery.savePrefix")}
                {savings}
              </h2>
              <p className="max-w-md text-xl text-primary-fixed-dim">
                {gem?.price_value ?? t("mystery.valueFallback")}
              </p>
            </div>
            <div className="absolute -bottom-12 -right-8 opacity-20">
              <span className="material-symbols-outlined text-[15rem]" style={{ fontVariationSettings: "'FILL' 1" }}>
                savings
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-lg bg-surface-container-low p-8 md:col-span-5">
            <div>
              <span className="material-symbols-outlined mb-4 block text-5xl text-secondary">flight_takeoff</span>
              <h2 className="mb-2 font-headline text-4xl font-bold text-on-surface">{formatDuration(durationMin)}</h2>
              <p className="text-lg font-medium text-on-surface-variant">
                {gem?.flight_info ?? t("mystery.flightFallback")}
              </p>
            </div>
            <div className="mt-8 flex items-center justify-between border-t border-surface-container-highest pt-8">
              <div className="flex flex-col">
                <span className="font-headline text-[10px] font-bold uppercase tracking-widest text-secondary">
                  {t("mystery.tripStart")}
                </span>
                <span className="text-xl font-bold">{formatDateShort(trip.departureDate, locale)}</span>
              </div>
              <span className="material-symbols-outlined text-3xl text-surface-container-highest">arrow_forward</span>
              <div className="flex flex-col text-right">
                <span className="font-headline text-[10px] font-bold uppercase tracking-widest text-secondary">
                  {t("mystery.tripEnd")}
                </span>
                <span className="text-xl font-bold">{formatDateShort(trip.returnDate, locale)}</span>
              </div>
            </div>
          </div>
        </div>

        {"briefPlan" in trip && trip.briefPlan && detailUnlockAtMs > 0 ? (
          <section className="mb-12 rounded-2xl border border-secondary/20 bg-surface-container-low p-8 md:p-10">
            <p className="font-headline text-xs font-bold uppercase tracking-widest text-secondary">{t("mystery.aiItin")}</p>
            <h2 className="mt-2 font-headline text-2xl font-black text-on-surface md:text-3xl">
              {trip.briefPlan.trip_title}
            </h2>
            <p className="mt-2 text-sm text-on-surface-variant">{t("mystery.aiItinHint")}</p>
            {"aiDetailedPlan" in trip && trip.aiDetailedPlan ? (
              <div className="mt-6 max-h-[480px] overflow-y-auto rounded-xl bg-white/90 p-6 text-left text-sm leading-relaxed text-on-surface shadow-inner whitespace-pre-wrap">
                {trip.aiDetailedPlan}
              </div>
            ) : !detailCd.expired ? (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 rounded-xl bg-secondary/10 px-6 py-8">
                <span className="font-headline text-sm font-bold text-on-surface">{t("mystery.unlocksIn")}</span>
                <span className="rounded-lg bg-white px-3 py-2 font-headline text-xl font-black tabular-nums text-secondary">
                  {String(detailCd.days).padStart(2, "0")}d
                </span>
                <span className="font-headline text-xl font-bold text-on-surface">:</span>
                <span className="rounded-lg bg-white px-3 py-2 font-headline text-xl font-black tabular-nums text-secondary">
                  {String(detailCd.hours).padStart(2, "0")}h
                </span>
                <span className="font-headline text-xl font-bold text-on-surface">:</span>
                <span className="rounded-lg bg-white px-3 py-2 font-headline text-xl font-black tabular-nums text-secondary">
                  {String(detailCd.mins).padStart(2, "0")}m
                </span>
                <span className="font-headline text-xl font-bold text-on-surface">:</span>
                <span className="rounded-lg bg-white px-3 py-2 font-headline text-xl font-black tabular-nums text-secondary">
                  {String(detailCd.secs).padStart(2, "0")}s
                </span>
                <p className="w-full text-center text-xs text-on-surface-variant" aria-live="polite">
                  {new Date(detailUnlockAtMs).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
            ) : (
              <p className="mt-6 rounded-xl bg-amber-50 px-4 py-4 text-center text-sm text-amber-950">
                {"aiDetailStatus" in trip && trip.aiDetailStatus === "failed"
                  ? t("mystery.aiFailed")
                  : t("mystery.aiPending")}
                {"aiDetailStatus" in trip && trip.aiDetailStatus && trip.aiDetailStatus !== "failed" ? (
                  <span className="mt-2 block text-xs uppercase tracking-wider text-amber-800/80">
                    {t("mystery.status")} {trip.aiDetailStatus}
                  </span>
                ) : null}
              </p>
            )}
          </section>
        ) : null}

        <div className="flex flex-col items-center gap-8 py-12 text-center">
          <p className="max-w-2xl text-lg font-medium text-on-surface-variant">
            {t("mystery.revealCopy")}
            {new Date(revealAtMs).toLocaleString(locale === "zh" ? "zh-CN" : undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
            {t("mystery.revealCopyEnd")}
          </p>
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:flex-wrap">
            <a
              href={googleCalendarUrl({
                title: `Unmap — ${vibeTitle}`,
                departure: trip.departureDate,
                ret: trip.returnDate,
              })}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-primary px-12 py-5 font-headline text-lg font-bold text-on-primary shadow-2xl transition-all hover:scale-105 active:scale-95 md:px-16 md:py-6 md:text-xl"
            >
              {t("mystery.addCal")}
            </a>
            <Link
              href={`/mystery/${tripId}/purchase`}
              className="rounded-full border-2 border-secondary bg-white px-12 py-5 font-headline text-lg font-bold text-secondary shadow-md transition-all hover:bg-secondary/5 active:scale-95 md:px-16 md:py-6 md:text-xl"
            >
              {t("mystery.reviewPurchase")}
            </Link>
          </div>
          <p className="max-w-md text-xs text-on-surface-variant/80">{t("mystery.purchaseFoot")}</p>
        </div>
      </main>

      <footer className="border-t border-outline-variant/30 bg-surface-container-highest px-6 py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 md:flex-row">
          <div className="font-headline text-2xl font-black tracking-tighter text-slate-900">Unmap</div>
          <div className="flex gap-8">
            <span className="cursor-pointer text-xs font-bold uppercase tracking-widest text-on-surface-variant transition-colors hover:text-secondary">
              {t("mystery.privacy")}
            </span>
            <span className="cursor-pointer text-xs font-bold uppercase tracking-widest text-on-surface-variant transition-colors hover:text-secondary">
              {t("mystery.terms")}
            </span>
            <span className="cursor-pointer text-xs font-bold uppercase tracking-widest text-on-surface-variant transition-colors hover:text-secondary">
              {t("mystery.support")}
            </span>
          </div>
          <p className="text-xs font-medium uppercase tracking-widest text-on-surface-variant/60">{t("mystery.copyright")}</p>
        </div>
      </footer>
    </VibeShell>
  );
}
