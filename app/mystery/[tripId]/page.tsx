"use client";

import { UserButton } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import type { GenericId } from "convex/values";
import { api } from "@/convex/_generated/api";
import { VibeShell } from "@/components/layout/VibeShell";
import type { VibeId } from "@/convex/vibes/catalog";
import { VIBE_UI } from "@/convex/vibes/catalog";

const MYSTERY_HERO_BG =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuC6PSt0K3Po2ltcOlF2M4npWvuXhET95S7GohkOffkfBiJlZ2TKuxOYf2SMxQ0HTRa7l40S-tnQm-8JQ4MHguObkqoy-gqiirn0NyYdCbiFx6qk0s013uHJ1_XR0A-H7vNb5zIrI5g6EcSoA8oif7vbCIRFnwGTY6dOGuYVoazw-ainTkKCp4AbRL-PX-RbTfwVvaRf4DkPPHLD0pLPXhPT4KEwy_QobUgv1tB3j14CltyLX6WAyHJd_6qE-_FjzwCmYPNO2lwI3PE";

/** Travel flatlay — Unsplash (allowed in next.config) so it reliably loads vs. expiring aida URLs */
const PACKING_FLATLAY =
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80";

function formatDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

function formatDateShort(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/** Pull a display temp from fuzzy text; show °F if we infer C from Open-Meteo copy. */
function weatherTempLine(summary: string | undefined): { big: string; rest: string } {
  if (!summary?.trim()) {
    return { big: "—", rest: "Weather unlocks with your full reveal." };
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

function packingBullets(outfitHints: string | undefined): string[] {
  if (!outfitHints?.trim()) {
    return [
      "Pack layers for shifting temps.",
      "Comfortable shoes for exploring.",
      "A refillable water bottle goes a long way.",
    ];
  }
  const parts = outfitHints
    .split(/[.;]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 3) return parts.slice(0, 3);
  const pad = [
    "Comfortable walking shoes are a must.",
    "Bring a compact layer for breezy evenings.",
    "Pack swim or sun gear if your vibe leans coastal.",
  ];
  return [...parts, ...pad].slice(0, 3);
}

function useCountdown(targetMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [targetMs]);
  const totalMs = Math.max(0, targetMs - now);
  const days = Math.floor(totalMs / 86400000);
  const hours = Math.floor((totalMs % 86400000) / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  return { days, hours, mins, expired: totalMs <= 0 };
}

function googleCalendarUrl(params: { title: string; departure: string; ret: string }) {
  const s = params.departure.replaceAll("-", "");
  const e = params.ret.replaceAll("-", "");
  const text = encodeURIComponent(params.title);
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${s}/${e}`;
}

export default function MysteryTripPage() {
  const params = useParams();
  const tripId = params.tripId as string;
  const trip = useQuery(
    api.trips.getTrip,
    tripId ? { tripId: tripId as GenericId<"trips"> } : "skip",
  );

  const revealAtMs =
    trip && trip !== null && "revealAt" in trip ? (trip.revealAt ?? 0) : 0;
  const cd = useCountdown(revealAtMs);

  const weather = useMemo(() => {
    if (!trip || trip === null || !("fuzzyPlan" in trip) || !trip.fuzzyPlan) {
      return { big: "—", rest: "Your weather snapshot compiles after the fuzzy plan is ready." };
    }
    return weatherTempLine(trip.fuzzyPlan.weatherSummary);
  }, [trip]);

  const packing = useMemo(() => {
    if (!trip || trip === null || !("fuzzyPlan" in trip) || !trip.fuzzyPlan) {
      return packingBullets(undefined);
    }
    return packingBullets(trip.fuzzyPlan.outfitHints);
  }, [trip]);

  if (trip === undefined) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-7xl px-6 pt-28 pb-20">
          <p className="text-on-surface-variant">Loading your mystery…</p>
        </main>
      </VibeShell>
    );
  }

  if (trip === null) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-7xl px-6 pt-28 pb-20">
          <p className="text-on-surface-variant">Trip not found or access denied.</p>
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
            VibeBox
          </Link>
          <UserButton />
        </header>
        <main className="mx-auto max-w-2xl px-6 pt-32 pb-24">
          <p className="text-xs font-bold uppercase tracking-widest text-secondary">{VIBE_UI[trip.vibe as VibeId].title}</p>
          <h1 className="mt-2 font-headline text-3xl font-black text-on-surface md:text-4xl">Your journey is revealed</h1>
          <p className="mt-4 text-lg font-semibold text-secondary">{trip.destinationDisplayName ?? "Destination"}</p>
          <Link
            href={`/journey/${tripId}`}
            className="mt-8 inline-flex rounded-full bg-primary px-10 py-4 font-headline text-lg font-bold text-on-primary shadow-xl transition hover:scale-105"
          >
            Open journey deck
          </Link>
        </main>
      </VibeShell>
    );
  }

  const fp = "fuzzyPlan" in trip ? trip.fuzzyPlan : undefined;
  const gem = "geminiTeaser" in trip ? trip.geminiTeaser : undefined;
  const savings = fp ? Math.round(fp.estimatedSavingsUsd) : 0;
  const durationMin = fp?.flightDurationMinutesOutbound ?? 195;
  const vibeTitle = VIBE_UI[trip.vibe as VibeId].title;

  return (
    <VibeShell bare>
      <header className="fixed top-0 z-50 flex h-20 w-full items-center justify-between bg-white/80 px-6 shadow-[0_20px_40px_rgba(85,94,121,0.08)] backdrop-blur-xl md:px-12">
        <div className="flex items-center gap-12">
          <Link href="/" className="font-headline text-2xl font-black tracking-tighter text-slate-900">
            VibeBox
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <span className="flex items-center gap-2 font-headline text-sm font-bold uppercase tracking-widest text-secondary">
              <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                visibility_off
              </span>
              Mystery
            </span>
            <Link
              href="/"
              className="flex items-center gap-2 font-headline text-sm font-bold uppercase tracking-widest text-slate-500 transition-colors hover:text-secondary"
            >
              <span className="material-symbols-outlined text-xl">auto_awesome</span>
              Vibe
            </Link>
            <span className="flex cursor-not-allowed items-center gap-2 font-headline text-sm font-bold uppercase tracking-widest text-slate-300">
              <span className="material-symbols-outlined text-xl">map</span>
              Journey
            </span>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <button type="button" className="text-slate-500 transition-transform hover:scale-105" aria-label="Notifications">
            <span className="material-symbols-outlined">notifications</span>
          </button>
          <UserButton />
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
              The mystery awaits
            </span>
            <h1 className="mb-4 font-headline text-5xl font-black leading-none tracking-tighter text-white drop-shadow-xl md:text-8xl">
              Where to next?
            </h1>
            <p className="mb-10 max-w-lg text-lg font-medium text-white/90 md:text-xl">
              Your destination is locked in. Here&apos;s a glimpse of what&apos;s inside the box.
            </p>
            <div className="flex scale-110 items-center gap-4 md:scale-125">
              <div className="glass-panel flex min-w-[80px] flex-col items-center rounded-lg p-4">
                <span className="font-headline text-2xl font-bold text-on-surface">
                  {String(cd.days).padStart(2, "0")}
                </span>
                <span className="font-headline text-[10px] uppercase tracking-wider opacity-60">Days</span>
              </div>
              <span className="text-2xl font-bold text-white">:</span>
              <div className="glass-panel flex min-w-[80px] flex-col items-center rounded-lg p-4">
                <span className="font-headline text-2xl font-bold text-on-surface">
                  {String(cd.hours).padStart(2, "0")}
                </span>
                <span className="font-headline text-[10px] uppercase tracking-wider opacity-60">Hours</span>
              </div>
              <span className="text-2xl font-bold text-white">:</span>
              <div className="glass-panel flex min-w-[80px] flex-col items-center rounded-lg p-4">
                <span className="font-headline text-2xl font-bold text-on-surface">
                  {String(cd.mins).padStart(2, "0")}
                </span>
                <span className="font-headline text-[10px] uppercase tracking-wider opacity-60">Mins</span>
              </div>
            </div>
            <Link
              href={`/journey/${tripId}?preview=1`}
              className="mt-10 inline-flex items-center gap-2 rounded-full border-2 border-white/85 bg-white/20 px-8 py-3.5 font-headline text-sm font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-white/30"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden>
                map
              </span>
              See journey layout
            </Link>
            <p className="mt-3 max-w-sm text-xs font-medium text-white/75">
              Opens a sample city &amp; itinerary so you can explore the deck before real unlock.
            </p>
          </div>
        </section>

        {trip.status === "planning" && !fp ? (
          <p className="mb-8 rounded-xl bg-amber-50 px-4 py-3 text-center text-amber-900">
            Still compiling your fuzzy plan — this page will fill in momentarily.
          </p>
        ) : null}

        {/* Bento */}
        <div className="mb-12 grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="flex min-h-[320px] flex-col justify-between rounded-lg bg-surface-container-low p-8 md:col-span-4">
            <div className="flex items-start justify-between">
              <span className="material-symbols-outlined text-4xl text-secondary">wb_sunny</span>
              <span className="rounded-full bg-secondary-container px-3 py-1 font-headline text-[10px] font-bold uppercase tracking-tighter text-on-secondary-container">
                Current vibes
              </span>
            </div>
            <div>
              <h2 className="mb-2 font-headline text-5xl font-bold text-on-surface">{weather.big}</h2>
              <p className="text-lg font-medium text-on-surface-variant">{weather.rest}</p>
            </div>
          </div>

          <div className="relative flex flex-col items-center gap-8 overflow-hidden rounded-lg bg-surface-container-low p-8 md:col-span-8 md:flex-row">
            <div className="z-10 flex-1">
              <h2 className="mb-6 font-headline text-4xl font-bold text-on-surface">Mystery essentials</h2>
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
                alt="Travel essentials flat lay"
                width={480}
                height={480}
                className="h-full w-full object-cover"
                sizes="(max-width: 768px) 100vw, 40vw"
              />
            </div>
          </div>

          <div className="relative flex min-h-[300px] items-center overflow-hidden rounded-lg bg-primary p-10 text-on-primary md:col-span-7">
            <div className="relative z-10">
              <span className="mb-2 block font-headline text-[10px] uppercase tracking-[0.2em] opacity-60">Mystery math</span>
              <h2 className="mb-4 font-headline text-5xl font-black md:text-6xl">Save ${savings}</h2>
              <p className="max-w-md text-xl text-primary-fixed-dim">
                {gem?.price_value ??
                  "By going mystery, you lock in asymmetric value versus booking everything retail."}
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
                {gem?.flight_info ?? "A short skip across the clouds — city stays hidden until reveal."}
              </p>
            </div>
            <div className="mt-8 flex items-center justify-between border-t border-surface-container-highest pt-8">
              <div className="flex flex-col">
                <span className="font-headline text-[10px] font-bold uppercase tracking-widest text-secondary">Trip start</span>
                <span className="text-xl font-bold">{formatDateShort(trip.departureDate)}</span>
              </div>
              <span className="material-symbols-outlined text-3xl text-surface-container-highest">arrow_forward</span>
              <div className="flex flex-col text-right">
                <span className="font-headline text-[10px] font-bold uppercase tracking-widest text-secondary">Trip end</span>
                <span className="text-xl font-bold">{formatDateShort(trip.returnDate)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-8 py-12 text-center">
          <p className="max-w-2xl text-lg font-medium text-on-surface-variant">
            Ready to stop guessing? We reveal the final destination, flight numbers, and hotel names at unlock (
            {new Date(revealAtMs).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
            ). Keep your eyes on the box.
          </p>
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:flex-wrap">
            <a
              href={googleCalendarUrl({
                title: `VibeBox — ${vibeTitle}`,
                departure: trip.departureDate,
                ret: trip.returnDate,
              })}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-primary px-12 py-5 font-headline text-lg font-bold text-on-primary shadow-2xl transition-all hover:scale-105 active:scale-95 md:px-16 md:py-6 md:text-xl"
            >
              Add to calendar
            </a>
            <Link
              href={`/mystery/${tripId}/purchase`}
              className="rounded-full border-2 border-secondary bg-white px-12 py-5 font-headline text-lg font-bold text-secondary shadow-md transition-all hover:bg-secondary/5 active:scale-95 md:px-16 md:py-6 md:text-xl"
            >
              Review &amp; purchase
            </Link>
          </div>
          <p className="max-w-md text-xs text-on-surface-variant/80">
            Purchase checkout is a preview — no real charges yet.
          </p>
        </div>
      </main>

      <footer className="border-t border-outline-variant/30 bg-surface-container-highest px-6 py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 md:flex-row">
          <div className="font-headline text-2xl font-black tracking-tighter text-slate-900">VibeBox</div>
          <div className="flex gap-8">
            <span className="cursor-pointer text-xs font-bold uppercase tracking-widest text-on-surface-variant transition-colors hover:text-secondary">
              Privacy
            </span>
            <span className="cursor-pointer text-xs font-bold uppercase tracking-widest text-on-surface-variant transition-colors hover:text-secondary">
              Terms
            </span>
            <span className="cursor-pointer text-xs font-bold uppercase tracking-widest text-on-surface-variant transition-colors hover:text-secondary">
              Support
            </span>
          </div>
          <p className="text-xs font-medium uppercase tracking-widest text-on-surface-variant/60">© 2026 VibeBox Mystery Travel</p>
        </div>
      </footer>
    </VibeShell>
  );
}
