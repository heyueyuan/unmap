"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAction, useMutation } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { VibeShell } from "@/components/layout/VibeShell";
import type { VibeId } from "@/convex/vibes/catalog";
import { DESTINATION_POOLS, VIBE_UI, vibeTripDefinitionFor } from "@/convex/vibes/catalog";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { EXCLUSION_PRESETS, SPECIAL_PRESETS } from "@/lib/i18n/planPresets";

const VIBE_LIST: VibeId[] = [
  "escape_grid",
  "vibe_awakening",
  "heritage_hunt",
  "great_do_nothing",
];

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

export type ClientBriefPlan = {
  trip_title: string;
  trip_rationale: string;
  destination_iata: string;
  destination_city: string;
  destination_country: string;
  highlights: string[];
};

export default function PlanPage() {
  const { t, locale } = useI18n();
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
  const [aiBriefPlan, setAiBriefPlan] = useState<ClientBriefPlan | null>(null);
  const [aiProposalLoading, setAiProposalLoading] = useState(false);
  const [useAiProposal, setUseAiProposal] = useState(false);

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
      setGeoHint(t("plan.geoNoBrowser"));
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
          setGeoHint(t("plan.geoApprox"));
        } catch {
          setOriginLabel(`Near ${latitude.toFixed(2)}, ${longitude.toFixed(2)}`);
          setGeoHint(t("plan.geoManual"));
        } finally {
          setGeoLoading(false);
        }
      },
      () => {
        setGeoLoading(false);
        setGeoHint(t("plan.geoDenied"));
      },
      { enableHighAccuracy: true, timeout: 12_000 },
    );
  }, [t]);

  async function fetchAiProposal() {
    setAiProposalLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/trip/propose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originIata: origin.trim().toUpperCase(),
          originLabel: originLabel.trim(),
          departureDate,
          returnDate,
          budgetUsd: Number(budgetUsd),
          vibeTripDefinition: vibeTripDefinitionFor(vibe),
          dietaryNotes: dietary.trim() || undefined,
          specialChips: special,
          exclusions,
          creditCards: creditCards.trim() || undefined,
          locale,
        }),
      });
      const data = (await res.json()) as { briefPlan?: ClientBriefPlan; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "AI proposal failed");
      }
      if (!data.briefPlan) {
        throw new Error("No brief plan in response");
      }
      setAiBriefPlan(data.briefPlan);
      setUseAiProposal(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI proposal failed");
    } finally {
      setAiProposalLoading(false);
    }
  }

  async function runGeminiAndPlan(tripId: Id<"trips">) {
    try {
      const res = await fetch("/api/gemini/teaser", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originCity: originLabel.trim() || origin.trim(),
          originAirport: origin.trim().toUpperCase(),
          vibeTripDefinition: vibeTripDefinitionFor(vibe),
          flightApiData: sampleFlightRows(vibe),
          creditCards: creditCards.trim() || undefined,
          locale,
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
      setError(t("plan.finalizeErrStep"));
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
        briefPlan: useAiProposal && aiBriefPlan ? aiBriefPlan : undefined,
        contentLocale: locale,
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
  const stepLabel = t("plan.stepOf", { n: String(step) });
  const specialList = SPECIAL_PRESETS[locale];
  const exclusionList = EXCLUSION_PRESETS[locale];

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
              {t("plan.kicker")}
            </span>
            <h1 className="mb-6 font-headline text-4xl font-extrabold leading-[1.1] tracking-tight text-on-surface md:text-[3.25rem]">
              {step === 1 && t("plan.step1Head")}
              {step === 2 && t("plan.step2Head")}
              {step === 3 && t("plan.step3Head")}
            </h1>
            <p className="mx-auto max-w-md text-lg leading-relaxed text-on-surface-variant md:mx-0">
              {t("plan.guideIntro")}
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
                      <label className="font-headline text-lg font-bold">{t("plan.wherePick")}</label>
                    </div>
                  </div>
                  <label className="flex flex-col gap-2">
                    <span className="text-sm font-semibold text-on-surface">{t("plan.vibe")}</span>
                    <select
                      value={vibe}
                      onChange={(e) => setVibe(e.target.value as VibeId)}
                      className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-on-surface outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                    >
                      {VIBE_LIST.map((id) => (
                        <option key={id} value={id}>
                          {t(`vibes.${id}.title`)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <label className="flex flex-1 flex-col gap-2">
                      <span className="text-sm font-semibold text-on-surface">{t("plan.departIata")}</span>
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
                      {geoLoading ? t("plan.locating") : t("plan.useLocation")}
                    </button>
                  </div>
                  <input
                    value={originLabel}
                    onChange={(e) => setOriginLabel(e.target.value)}
                    placeholder={t("plan.cityPlaceholder")}
                    className="w-full rounded-2xl border-2 border-transparent bg-surface-container-lowest px-6 py-4 text-lg outline-none transition-all focus:border-secondary"
                  />
                  {geoHint ? <p className="text-xs text-secondary">{geoHint}</p> : null}
                  <p className="px-2 text-xs italic text-on-surface-variant/70">{t("plan.iataHint")}</p>
                </div>

                <div className="flex flex-col gap-5 rounded-3xl border border-white/50 bg-surface-container-low p-8 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-[42%_58%_70%_30%/45%_45%_55%_55%] bg-secondary-container">
                      <span className="material-symbols-outlined text-on-secondary-container">calendar_today</span>
                    </div>
                    <label className="font-headline text-lg font-bold">{t("plan.whenSlip")}</label>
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
                      {t("plan.fixedRange")}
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
                      {t("plan.flexible")}
                    </button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-2">
                      <span className="text-sm font-semibold text-on-surface">{t("plan.depart")}</span>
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
                      <span className="text-sm font-semibold text-on-surface">{t("plan.ret")}</span>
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
                    <p className="text-xs text-on-surface-variant">{t("plan.flexNote")}</p>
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
                  <label className="font-headline text-lg font-bold">{t("plan.maxSpend")}</label>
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
                  <span className="text-sm font-medium text-on-surface-variant">{t("plan.perPerson")}</span>
                </div>
                <label className="flex flex-col gap-2">
                  <span className="text-sm font-semibold text-on-surface">{t("plan.creditOptional")}</span>
                  <input
                    value={creditCards}
                    onChange={(e) => setCreditCards(e.target.value)}
                    placeholder={t("plan.creditPlaceholder")}
                    className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 outline-none focus:border-secondary"
                  />
                </label>
                <p className="text-[10px] text-slate-400">{t("plan.creditFoot")}</p>
              </div>
            ) : null}

            {step === 3 ? (
              <>
                <div className="rounded-3xl border border-white/50 bg-surface-container-low p-8 shadow-sm">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-[42%_58%_70%_30%/45%_45%_55%_55%] bg-secondary-container">
                      <span className="material-symbols-outlined text-on-secondary-container">favorite</span>
                    </div>
                    <label className="font-headline text-lg font-bold">{t("plan.specialNeeds")}</label>
                  </div>
                  <p className="mb-3 text-sm text-on-surface-variant">{t("plan.specialIntro")}</p>
                  <textarea
                    value={dietary}
                    onChange={(e) => setDietary(e.target.value)}
                    placeholder={t("plan.dietaryPlaceholder")}
                    rows={3}
                    className="mb-6 w-full rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3 outline-none focus:border-secondary"
                  />
                  <p className="mb-3 font-headline text-sm font-bold text-on-surface">{t("plan.quickChips")}</p>
                  <div className="mb-8 flex flex-wrap gap-3">
                    {specialList.map((s) => (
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
                  <p className="mb-3 font-headline text-sm font-bold text-on-surface">{t("plan.exclusions")}</p>
                  <div className="flex flex-wrap gap-3">
                    {exclusionList.map((s) => (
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

                <div className="rounded-3xl border border-secondary/25 bg-white/80 p-6 shadow-sm">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-headline text-xs font-bold uppercase tracking-widest text-secondary">
                        {t("plan.aiProposal")}
                      </p>
                      <p className="mt-1 text-sm text-on-surface-variant">{t("plan.aiProposalBody")}</p>
                    </div>
                    <button
                      type="button"
                      disabled={aiProposalLoading}
                      onClick={() => void fetchAiProposal()}
                      className="shrink-0 rounded-full border-2 border-secondary bg-secondary/10 px-5 py-2.5 font-headline text-sm font-bold text-secondary transition hover:bg-secondary/15 disabled:opacity-50"
                    >
                      {aiProposalLoading ? t("plan.generating") : t("plan.suggestDest")}
                    </button>
                  </div>
                  {aiBriefPlan ? (
                    <div className="mt-5 space-y-3 rounded-2xl bg-surface-container-low p-5">
                      <p className="font-headline text-lg font-black text-on-surface">{aiBriefPlan.trip_title}</p>
                      <p className="text-sm leading-relaxed text-on-surface-variant">{aiBriefPlan.trip_rationale}</p>
                      <ul className="list-inside list-disc space-y-1 text-sm text-on-surface">
                        {aiBriefPlan.highlights.map((h) => (
                          <li key={h}>{h}</li>
                        ))}
                      </ul>
                      <label className="flex cursor-pointer items-start gap-3 pt-2">
                        <input
                          type="checkbox"
                          checked={useAiProposal}
                          onChange={(e) => setUseAiProposal(e.target.checked)}
                          className="mt-1 h-4 w-4 rounded border-secondary text-secondary"
                        />
                        <span className="text-sm text-on-surface">{t("plan.useAiCheck")}</span>
                      </label>
                    </div>
                  ) : null}
                </div>

                <div className="relative flex min-h-[220px] flex-col justify-end overflow-hidden rounded-3xl bg-primary p-8 shadow-xl">
                  <img
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover opacity-40"
                    src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/20 to-transparent" />
                  <div className="relative z-10">
                    <h4 className="mb-2 font-headline text-3xl font-bold text-white">{t("plan.trustTitle")}</h4>
                    <p className="max-w-xs text-sm italic text-slate-400">{t("plan.trustQuote")}</p>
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
                  {t("plan.back")}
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
                  {t("plan.continue")}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void finalizeTrip()}
                  className="flex w-full items-center justify-center gap-3 rounded-full bg-primary py-6 font-headline text-xl font-black tracking-tight text-on-primary shadow-[0_20px_40px_rgba(0,0,0,0.15)] transition hover:bg-primary/90 disabled:opacity-60 sm:w-auto sm:px-12"
                >
                  {loading ? t("plan.building") : t("plan.findMystery")}
                  <span className="material-symbols-outlined">auto_awesome</span>
                </button>
              )}
            </div>
            <p className="text-center text-sm text-on-surface-variant/60">{t("plan.footerHint")}</p>
          </form>
        </div>
      </main>
    </VibeShell>
  );
}
