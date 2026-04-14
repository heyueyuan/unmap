"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAction, useMutation } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { VibeShell } from "@/components/layout/VibeShell";
import type { VibeId } from "@/convex/vibes/catalog";
import { DESTINATION_POOLS, VIBE_UI } from "@/convex/vibes/catalog";

const VIBE_LIST: VibeId[] = [
  "escape_grid",
  "vibe_awakening",
  "heritage_hunt",
  "great_do_nothing",
];

const SPECIAL_PRESETS = ["No Red Meat", "Quiet Zones Only", "High Speed WiFi"] as const;
const EXCLUSION_PRESETS = ["No ski / mountain-only", "No Vegas-style party strips", "No extreme heat"] as const;

function defaultWeekendDates() {
  const d = new Date();
  const day = d.getDay();
  const daysUntilSat = (6 - day + 7) % 7 || 7;
  const sat = new Date(d);
  sat.setDate(d.getDate() + daysUntilSat);
  const sun = new Date(sat);
  sun.setDate(sat.getDate() + 2);
  const fmt = (x: Date) => x.toISOString().slice(0, 10);
  return { depart: fmt(sat), ret: fmt(sun) };
}

/** Flexible window: a long weekend ~10+ days out (search uses these as center). */
function flexibleLongWeekend() {
  const d = new Date();
  d.setDate(d.getDate() + 12);
  const day = d.getDay();
  const daysUntilSat = (6 - day + 7) % 7 || 7;
  const sat = new Date(d);
  sat.setDate(d.getDate() + daysUntilSat);
  const tue = new Date(sat);
  tue.setDate(sat.getDate() + 3);
  const fmt = (x: Date) => x.toISOString().slice(0, 10);
  return { depart: fmt(sat), ret: fmt(tue) };
}

function sampleFlightRows(vibe: VibeId) {
  return DESTINATION_POOLS[vibe].slice(0, 4).map((p, i) => ({
    destination: `${p.displayName} (${p.iata})`,
    priceUsd: 128 + i * 42,
    durationMinutes: 88 + i * 22,
  }));
}

export default function PlanPage() {
  const router = useRouter();
  const params = useSearchParams();
  const initialVibe = (params.get("vibe") as VibeId | null) ?? "escape_grid";
  const [vibe, setVibe] = useState<VibeId>(VIBE_LIST.includes(initialVibe) ? initialVibe : "escape_grid");

  const defaults = defaultWeekendDates();
  const [step, setStep] = useState(1);
  const [dateMode, setDateMode] = useState<"fixed" | "flexible">("fixed");
  const [origin, setOrigin] = useState("SFO");
  const [originLabel, setOriginLabel] = useState("San Francisco (SFO)");
  const [departureDate, setDepartureDate] = useState(defaults.depart);
  const [returnDate, setReturnDate] = useState(defaults.ret);
  const [budgetUsd, setBudgetUsd] = useState(800);
  const [creditCards, setCreditCards] = useState("");
  const [dietary, setDietary] = useState("");
  const [special, setSpecial] = useState<string[]>([]);
  const [exclusions, setExclusions] = useState<string[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoHint, setGeoHint] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const createTrip = useMutation(api.trips.createTrip);
  const planTrip = useAction(api.trips.planTrip);
  const saveGeminiTeaser = useMutation(api.trips.saveGeminiTeaser);

  useEffect(() => {
    if (dateMode === "flexible") {
      const f = flexibleLongWeekend();
      setDepartureDate(f.depart);
      setReturnDate(f.ret);
    } else {
      const w = defaultWeekendDates();
      setDepartureDate(w.depart);
      setReturnDate(w.ret);
    }
  }, [dateMode]);

  const toggleChip = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const requestLocation = useCallback(() => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setGeoHint("Location not supported in this browser.");
      return;
    }
    setGeoLoading(true);
    setGeoHint(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const r = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
          );
          const j = (await r.json()) as { city?: string; locality?: string };
          const city = j.city || j.locality || "Your area";
          setOriginLabel(`${city} (near you)`);
          setGeoHint("Approximate area set — confirm your departure airport code.");
        } catch {
          setOriginLabel(`Near ${latitude.toFixed(2)}, ${longitude.toFixed(2)}`);
          setGeoHint("Could not resolve city name — enter IATA manually.");
        } finally {
          setGeoLoading(false);
        }
      },
      () => {
        setGeoLoading(false);
        setGeoHint("We couldn’t read location — enter airport manually.");
      },
      { enableHighAccuracy: true, timeout: 12_000 },
    );
  }, []);

  async function runGeminiAndPlan(tripId: Id<"trips">) {
    try {
      const res = await fetch("/api/gemini/teaser", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originCity: originLabel.trim() || origin.trim(),
          originAirport: origin.trim().toUpperCase(),
          vibeLabel: VIBE_UI[vibe].title,
          flightApiData: sampleFlightRows(vibe),
          creditCards: creditCards.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { geminiTeaser?: Record<string, string> };
      if (res.ok && data.geminiTeaser) {
        await saveGeminiTeaser({
          tripId,
          geminiTeaser: {
            vibe_confirmation: data.geminiTeaser.vibe_confirmation ?? "",
            weather_hint: data.geminiTeaser.weather_hint ?? "",
            flight_info: data.geminiTeaser.flight_info ?? "",
            price_value: data.geminiTeaser.price_value ?? "",
            card_benefit_highlight: data.geminiTeaser.card_benefit_highlight ?? "",
          },
        });
      }
    } catch {
      /* teaser is optional — still plan the trip */
    }
    await planTrip({ tripId });
  }

  /** Never use native form submit — it can fire from Enter before step 3 is reviewed. */
  async function finalizeTrip() {
    if (step !== 3) {
      setError("Use Continue until step 3, then review special needs & exclusions.");
      return;
    }
    const hasSpecialStepInput =
      dietary.trim().length > 0 || special.length > 0 || exclusions.length > 0;
    if (!hasSpecialStepInput) {
      setError(
        "Add a dietary note, pick at least one quick chip or exclusion, or type “none” in the notes box if you have no restrictions.",
      );
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const dietaryMerged = [
        dietary.trim(),
        special.length ? `Preferences: ${special.join(", ")}` : "",
        exclusions.length ? `Blind box excludes: ${exclusions.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const tripId = await createTrip({
        vibe,
        originIata: origin.trim().toUpperCase(),
        departureDate,
        returnDate,
        budgetUsd: Number(budgetUsd),
        dietaryNotes: dietaryMerged || undefined,
        dateMode,
        originLabel: originLabel.trim() || undefined,
        specialChips: special.length ? special : undefined,
        exclusions: exclusions.length ? exclusions : undefined,
        creditCards: creditCards.trim() || undefined,
      });

      await runGeminiAndPlan(tripId);
      router.push(`/mystery/${tripId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const progress = step / 3;
  const stepLabel = `Step ${step} of 3`;

  return (
    <VibeShell>
      <main className="mx-auto flex max-w-4xl flex-col items-center px-6 pb-28 pt-28 md:px-12 md:pb-24 md:pt-32">
        <div className="w-full max-w-2xl">
          <div className="mb-12 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-container">
              <div
                className="h-full rounded-full bg-secondary transition-[width] duration-300"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            <span className="font-headline text-[10px] font-bold uppercase tracking-widest text-secondary">
              {stepLabel}
            </span>
          </div>

          <section className="relative mb-12 text-center md:text-left">
            <div className="absolute -left-6 -top-6 -z-10 hidden h-24 w-24 animate-pulse rounded-[42%_58%_70%_30%/45%_45%_55%_55%] bg-secondary/5 md:block" />
            <span className="mb-3 block font-headline text-xs font-bold uppercase tracking-[0.2em] text-secondary">
              Let&apos;s plan your escape
            </span>
            <h1 className="mb-6 font-headline text-4xl font-extrabold leading-[1.1] tracking-tight text-on-surface md:text-[3.25rem]">
              {step === 1 && "Tell us where it starts."}
              {step === 2 && "Set your spend ceiling."}
              {step === 3 && "Dial in needs & exclusions."}
            </h1>
            <p className="mx-auto max-w-md text-lg leading-relaxed text-on-surface-variant md:mx-0">
              I&apos;m your mystery guide — three quick steps, then we generate your asymmetric preview on the Mystery
              page.
            </p>
          </section>

          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              const el = e.target as HTMLElement;
              if (el.tagName === "TEXTAREA") return;
              e.preventDefault();
              if (step < 3) {
                setStep((s) => Math.min(3, s + 1));
              }
            }}
          >
            {step === 1 ? (
              <>
                <div className="flex flex-col gap-5 rounded-3xl border border-white/50 bg-surface-container-low p-8 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-[42%_58%_70%_30%/45%_45%_55%_55%] bg-secondary-container">
                        <span className="material-symbols-outlined text-on-secondary-container">location_on</span>
                      </div>
                      <label className="font-headline text-lg font-bold">Where are we picking you up?</label>
                    </div>
                  </div>
                  <label className="flex flex-col gap-2">
                    <span className="text-sm font-semibold text-on-surface">Vibe</span>
                    <select
                      value={vibe}
                      onChange={(e) => setVibe(e.target.value as VibeId)}
                      className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-on-surface outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                    >
                      {VIBE_LIST.map((id) => (
                        <option key={id} value={id}>
                          {VIBE_UI[id].title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <label className="flex flex-1 flex-col gap-2">
                      <span className="text-sm font-semibold text-on-surface">Departure airport (IATA)</span>
                      <input
                        required
                        value={origin}
                        onChange={(e) => setOrigin(e.target.value.toUpperCase())}
                        placeholder="SFO"
                        maxLength={4}
                        className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 uppercase outline-none focus:border-secondary"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={requestLocation}
                      disabled={geoLoading}
                      className="rounded-2xl border border-outline-variant bg-white px-4 py-3 font-headline text-sm font-bold text-secondary hover:bg-secondary/5 disabled:opacity-60"
                    >
                      {geoLoading ? "Locating…" : "Use location"}
                    </button>
                  </div>
                  <input
                    value={originLabel}
                    onChange={(e) => setOriginLabel(e.target.value)}
                    placeholder="City label (e.g. San Francisco (SFO))"
                    className="w-full rounded-2xl border-2 border-transparent bg-surface-container-lowest px-6 py-4 text-lg outline-none transition-all focus:border-secondary"
                  />
                  {geoHint ? <p className="text-xs text-secondary">{geoHint}</p> : null}
                  <p className="px-2 text-xs italic text-on-surface-variant/70">
                    We use this to rank local flight options — IATA is required for pricing.
                  </p>
                </div>

                <div className="flex flex-col gap-5 rounded-3xl border border-white/50 bg-surface-container-low p-8 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-[42%_58%_70%_30%/45%_45%_55%_55%] bg-secondary-container">
                      <span className="material-symbols-outlined text-on-secondary-container">calendar_today</span>
                    </div>
                    <label className="font-headline text-lg font-bold">When can you slip away?</label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDateMode("fixed")}
                      className={`rounded-full px-4 py-2 font-headline text-xs font-bold uppercase tracking-widest ${
                        dateMode === "fixed"
                          ? "bg-secondary text-on-secondary shadow-lg shadow-secondary/20"
                          : "border border-outline-variant/40 bg-white text-on-surface"
                      }`}
                    >
                      Fixed range
                    </button>
                    <button
                      type="button"
                      onClick={() => setDateMode("flexible")}
                      className={`rounded-full px-4 py-2 font-headline text-xs font-bold uppercase tracking-widest ${
                        dateMode === "flexible"
                          ? "bg-secondary text-on-secondary shadow-lg shadow-secondary/20"
                          : "border border-outline-variant/40 bg-white text-on-surface"
                      }`}
                    >
                      Flexible (we optimize ± a few days)
                    </button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-2">
                      <span className="text-sm font-semibold text-on-surface">Depart</span>
                      <input
                        required
                        type="date"
                        value={departureDate}
                        onChange={(e) => setDepartureDate(e.target.value)}
                        disabled={dateMode === "flexible"}
                        className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 outline-none focus:border-secondary disabled:cursor-not-allowed disabled:opacity-70"
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      <span className="text-sm font-semibold text-on-surface">Return</span>
                      <input
                        required
                        type="date"
                        value={returnDate}
                        onChange={(e) => setReturnDate(e.target.value)}
                        disabled={dateMode === "flexible"}
                        className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 outline-none focus:border-secondary disabled:cursor-not-allowed disabled:opacity-70"
                      />
                    </label>
                  </div>
                  {dateMode === "flexible" ? (
                    <p className="text-xs text-on-surface-variant">
                      We anchored a long weekend a couple weeks out — Duffel search still uses these exact ISO dates as
                      the center window (± flexibility can be layered next).
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <div className="flex flex-col gap-5 rounded-3xl border border-white/50 bg-surface-container-low p-8 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-[42%_58%_70%_30%/45%_45%_55%_55%] bg-secondary-container">
                    <span className="material-symbols-outlined text-on-secondary-container">account_balance_wallet</span>
                  </div>
                  <label className="font-headline text-lg font-bold">Max spend?</label>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-on-surface">$</span>
                  <input
                    required
                    type="number"
                    min={200}
                    step={50}
                    value={budgetUsd}
                    onChange={(e) => setBudgetUsd(Number(e.target.value))}
                    className="w-28 border-b-2 border-outline-variant bg-transparent p-0 text-3xl font-black text-on-surface outline-none focus:border-secondary"
                  />
                  <span className="text-sm font-medium text-on-surface-variant">/ person (trip ceiling)</span>
                </div>
                <label className="flex flex-col gap-2">
                  <span className="text-sm font-semibold text-on-surface">Credit cards (optional)</span>
                  <input
                    value={creditCards}
                    onChange={(e) => setCreditCards(e.target.value)}
                    placeholder="e.g. Chase Sapphire Reserve, Amex Platinum"
                    className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 outline-none focus:border-secondary"
                  />
                </label>
                <p className="text-[10px] text-slate-400">Includes flights & stays — teaser copy may reference perks.</p>
              </div>
            ) : null}

            {step === 3 ? (
              <>
                <div className="rounded-3xl border border-white/50 bg-surface-container-low p-8 shadow-sm">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-[42%_58%_70%_30%/45%_45%_55%_55%] bg-secondary-container">
                      <span className="material-symbols-outlined text-on-secondary-container">favorite</span>
                    </div>
                    <label className="font-headline text-lg font-bold">Special needs & dietary notes</label>
                  </div>
                  <textarea
                    value={dietary}
                    onChange={(e) => setDietary(e.target.value)}
                    placeholder="Freeform notes — allergies, mobility, anything else."
                    rows={3}
                    className="mb-6 w-full rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 outline-none focus:border-secondary"
                  />
                  <p className="mb-3 font-headline text-sm font-bold text-on-surface">Quick chips</p>
                  <div className="mb-8 flex flex-wrap gap-3">
                    {SPECIAL_PRESETS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleChip(special, setSpecial, s)}
                        className={`rounded-full px-6 py-2.5 font-medium transition ${
                          special.includes(s)
                            ? "bg-secondary font-medium text-on-secondary shadow-lg shadow-secondary/20"
                            : "border border-outline-variant/30 bg-white text-on-surface"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <p className="mb-3 font-headline text-sm font-bold text-on-surface">Blind box exclusions</p>
                  <div className="flex flex-wrap gap-3">
                    {EXCLUSION_PRESETS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleChip(exclusions, setExclusions, s)}
                        className={`rounded-full px-6 py-2.5 font-medium transition ${
                          exclusions.includes(s)
                            ? "bg-primary text-on-primary"
                            : "border border-outline-variant/30 bg-white text-on-surface"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative flex min-h-[220px] flex-col justify-end overflow-hidden rounded-3xl bg-primary p-8 shadow-xl">
                  <img
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover opacity-40"
                    src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/20 to-transparent" />
                  <div className="relative z-10">
                    <h4 className="mb-2 font-headline text-3xl font-bold text-white">Trust the journey.</h4>
                    <p className="max-w-xs text-sm italic text-slate-400">
                      “Adventure is worthwhile in itself.” – Amelia Earhart
                    </p>
                  </div>
                </div>
              </>
            ) : null}

            {error ? (
              <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>
            ) : null}

            <div className="flex flex-col gap-4 pt-4 sm:flex-row sm:justify-between">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  className="rounded-full border border-outline-variant px-8 py-4 font-headline font-bold text-on-surface hover:bg-white"
                >
                  Back
                </button>
              ) : (
                <span />
              )}
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(3, s + 1))}
                  className="rounded-full bg-primary px-8 py-4 font-headline font-black text-on-primary shadow-lg hover:bg-primary/90"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void finalizeTrip()}
                  className="flex w-full items-center justify-center gap-3 rounded-full bg-primary py-6 font-headline text-xl font-black tracking-tight text-on-primary shadow-[0_20px_40px_rgba(0,0,0,0.15)] transition hover:bg-primary/90 disabled:opacity-60 sm:w-auto sm:px-12"
                >
                  {loading ? "Building…" : "Find My Mystery"}
                  <span className="material-symbols-outlined">auto_awesome</span>
                </button>
              )}
            </div>
            <p className="text-center text-sm text-on-surface-variant/60">
              Ready to be surprised? We&apos;ll show the asymmetric teaser on the next screen.
            </p>
          </form>
        </div>
      </main>
    </VibeShell>
  );
}
