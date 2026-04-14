"use client";

import { UserAccountMenu } from "@/components/layout/UserAccountMenu";
import Image from "next/image";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import type { GenericId } from "convex/values";
import { api } from "@/convex/_generated/api";
import { VibeShell } from "@/components/layout/VibeShell";
import type { VibeId } from "@/convex/vibes/catalog";
import { DEMO_REVEAL_EXPERIENCE } from "@/convex/demoReveal";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import { useI18n } from "@/lib/i18n/I18nProvider";

const US_STATE_ABBR: Record<string, string> = {
  Alabama: "AL",
  Alaska: "AK",
  Arizona: "AZ",
  Arkansas: "AR",
  California: "CA",
  Colorado: "CO",
  Connecticut: "CT",
  Delaware: "DE",
  Florida: "FL",
  Georgia: "GA",
  Hawaii: "HI",
  Idaho: "ID",
  Illinois: "IL",
  Indiana: "IN",
  Iowa: "IA",
  Kansas: "KS",
  Kentucky: "KY",
  Louisiana: "LA",
  Maine: "ME",
  Maryland: "MD",
  Massachusetts: "MA",
  Michigan: "MI",
  Minnesota: "MN",
  Mississippi: "MS",
  Missouri: "MO",
  Montana: "MT",
  Nebraska: "NE",
  Nevada: "NV",
  "New Hampshire": "NH",
  "New Jersey": "NJ",
  "New Mexico": "NM",
  "New York": "NY",
  "North Carolina": "NC",
  "North Dakota": "ND",
  Ohio: "OH",
  Oklahoma: "OK",
  Oregon: "OR",
  Pennsylvania: "PA",
  "Rhode Island": "RI",
  "South Carolina": "SC",
  "South Dakota": "SD",
  Tennessee: "TN",
  Texas: "TX",
  Utah: "UT",
  Vermont: "VT",
  Virginia: "VA",
  Washington: "WA",
  "West Virginia": "WV",
  Wisconsin: "WI",
  Wyoming: "WY",
};

function abbrevState(region: string): string {
  const t = region.trim();
  if (t.length === 2 && t === t.toUpperCase()) return t;
  const full = t.split(",").map((s) => s.trim()).pop() ?? t;
  return US_STATE_ABBR[full] ?? (full.length <= 3 ? full : full.slice(0, 2).toUpperCase());
}

function parseTotalDays(daysLabel: string): number {
  const m = /(\d+)/.exec(daysLabel);
  return m ? Math.max(1, parseInt(m[1], 10)) : 3;
}

const GUIDE_TIMES = ["03:00 PM", "07:30 PM", "02:00 PM", "05:30 PM", "11:00 AM"];

function guideIcon(kind: string) {
  if (kind === "explore") return "explore";
  if (kind === "restaurant") return "restaurant";
  return "local_mall";
}

export default function JourneyRevealPage() {
  const { t, locale } = useI18n();
  const params = useParams();
  const searchParams = useSearchParams();
  const tripId = params.tripId as string;
  const layoutPreview = searchParams.get("preview") === "1";
  const trip = useQuery(
    api.trips.getTrip,
    tripId ? { tripId: tripId as GenericId<"trips"> } : "skip",
  );

  const [scheduleDay, setScheduleDay] = useState(1);
  const [viewMode, setViewMode] = useState<"overview" | "detail">("overview");

  const totalDays = useMemo(() => {
    if (!trip || trip === undefined || trip === null) return 3;
    if (layoutPreview && !trip.unveiled) {
      return parseTotalDays(DEMO_REVEAL_EXPERIENCE.daysLabel);
    }
    if ("revealExperience" in trip && trip.revealExperience) {
      return parseTotalDays(trip.revealExperience.daysLabel);
    }
    return 3;
  }, [trip, layoutPreview]);

  if (trip === undefined) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-7xl px-4 pt-28 pb-32 md:px-8">
          <p className="text-on-surface-variant">{t("journey.loading")}</p>
        </main>
      </VibeShell>
    );
  }

  if (trip === null || (!trip.unveiled && !layoutPreview)) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-2xl px-5 pt-28 pb-32">
          <p className="text-on-surface-variant">
            {t("journey.locked")}
            <Link href={`/mystery/${tripId}?preview=1`} className="font-semibold text-secondary underline">
              {t("journey.layoutPreview")}
            </Link>
            {t("journey.lockedMid")}
            <Link href="/plan" className="font-semibold text-secondary underline">
              {t("journey.plan")}
            </Link>
            {t("journey.lockedEnd")}
          </p>
        </main>
      </VibeShell>
    );
  }

  const rx =
    layoutPreview && !trip.unveiled
      ? DEMO_REVEAL_EXPERIENCE
      : "revealExperience" in trip
        ? trip.revealExperience
        : undefined;
  if (!rx) {
    return (
      <VibeShell bare>
        <main className="mx-auto max-w-2xl px-5 pt-28 pb-32">
          <h1 className="font-headline text-3xl font-black text-on-surface">
            {("destinationDisplayName" in trip ? trip.destinationDisplayName : undefined) ?? t("journey.generating")}
          </h1>
          <p className="mt-4 text-on-surface-variant">
            {t("journey.genBody")}
            <Link href={`/mystery/${tripId}`} className="font-semibold text-secondary underline">
              {t("journey.mysteryPrev")}
            </Link>
            {t("journey.genBodyEnd")}
          </p>
        </main>
      </VibeShell>
    );
  }

  const vibeTitle = t(`vibes.${trip.vibe as VibeId}.title`);
  const vibeSubtitle = t(`vibes.${trip.vibe as VibeId}.subtitle`);
  const stateAbbr = abbrevState(rx.stateOrRegion);
  const hotelThumb =
    rx.guide.find((g: { kind: string; imageUrl: string }) => g.kind === "shopping")?.imageUrl ??
    rx.guide[0]?.imageUrl ??
    rx.heroImageUrlSecondary;

  const duffelBook =
    trip && "duffelBooking" in trip && trip.duffelBooking && trip.duffelBooking.slices.length > 0
      ? trip.duffelBooking
      : undefined;
  const outSlice = duffelBook?.slices[0];
  const outSeg = outSlice?.segments?.[0];
  const ticketAirline = duffelBook?.airlineName ?? rx.ticket.airline;
  const ticketFlightCode = duffelBook?.flightCode ?? rx.ticket.flightCode;
  const originAirportCode = outSeg?.originIata ?? outSlice?.originIata ?? rx.ticket.originAirport;
  const destAirportCode = outSlice?.destinationIata ?? rx.ticket.destAirport;
  const flightMetaRows = duffelBook?.bookingReference
    ? ([
        [t("journey.bookingRef"), duffelBook.bookingReference],
        [t("journey.gate"), "—"],
        [t("journey.seat"), "—"],
        [
          t("journey.fare"),
          duffelBook.totalAmount
            ? `${duffelBook.totalCurrency ?? ""} ${duffelBook.totalAmount}`.trim()
            : "—",
        ],
      ] as const)
    : ([
        [t("journey.gate"), rx.ticket.gate],
        [t("journey.seat"), rx.ticket.seat],
        [t("journey.boarding"), rx.ticket.boarding],
        [t("journey.zone"), rx.ticket.zone],
      ] as const);

  const guideBadgeLabel = (kind: string) => {
    if (kind === "explore") return t("journey.badgeExplore");
    if (kind === "restaurant") return t("journey.badgeFood");
    return t("journey.badgeShop");
  };

  const weatherSummary = trip.fuzzyPlan?.weatherSummary;
  const outfitHint = trip.fuzzyPlan?.outfitHints;
  const weatherTitle = `${rx.cityName}${t("journey.forecastSuffix")}`;

  return (
    <VibeShell bare>
      <header className="fixed top-0 z-50 w-full bg-white/80 shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <Link
              href={`/mystery/${tripId}`}
              className="text-slate-500 transition-transform hover:scale-105"
              aria-label={t("journey.back")}
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </Link>
            <Link href="/" className="font-headline text-2xl font-black tracking-tighter text-slate-900">
              Unmap
            </Link>
          </div>
          <div className="flex items-center gap-6">
            <nav className="hidden items-center gap-8 font-headline text-sm font-bold uppercase tracking-widest md:flex">
              <span className="border-b-2 border-secondary text-secondary">{t("nav.journey")}</span>
              <Link href={`/mystery/${tripId}`} className="text-on-surface-variant transition-colors hover:text-on-surface">
                {t("journey.documents")}
              </Link>
              <Link href="/" className="text-on-surface-variant transition-colors hover:text-on-surface">
                {t("journey.community")}
              </Link>
            </nav>
            <div className="flex items-center gap-2 border-l border-outline-variant pl-4 md:gap-4 md:pl-6">
              <LanguageToggle />
              <span className="material-symbols-outlined cursor-pointer text-slate-900 transition-transform hover:scale-105">
                notifications
              </span>
              <UserAccountMenu />
            </div>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto max-w-7xl px-4 pt-32 md:px-8 ${viewMode === "overview" ? "pb-32" : "pb-40"}`}
      >
        {layoutPreview && !trip.unveiled ? (
          <div className="mb-10 rounded-xl border border-amber-200/90 bg-amber-50 px-4 py-3 text-center text-sm text-amber-950 md:text-left">
            {t("journey.previewBanner")}
          </div>
        ) : null}

        {viewMode === "overview" ? (
          <>
            <section className="relative mb-16 h-[min(85vh,780px)] w-full overflow-hidden rounded-xl">
              <Image
                src={rx.heroImageUrl}
                alt=""
                fill
                priority
                className="object-cover"
                sizes="100vw"
                unoptimized
              />
              <div className="hero-gradient-journey absolute inset-0" />
              <div className="absolute inset-0 flex flex-col justify-end px-6 pb-12 pt-24 md:px-12 md:pb-16 lg:px-16">
                <p className="mb-4 font-headline text-sm font-bold uppercase tracking-[0.25em] text-white/85">
                  {t("journey.nextChapter")}
                </p>
                <h1 className="mb-8 font-headline text-5xl font-black leading-[0.82] tracking-tighter text-white drop-shadow-2xl md:text-7xl lg:text-8xl">
                  {rx.cityName}, <br />
                  <span className="text-secondary-container italic">{stateAbbr}</span>
                </h1>
                <div className="flex flex-wrap gap-3">
                  {rx.tags.map((tag: string) => (
                    <span
                      key={tag}
                      className="rounded-full border border-white/25 bg-white/15 px-6 py-2.5 font-headline text-xs font-bold uppercase tracking-widest text-white backdrop-blur-md"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            <section className="mb-20 flex flex-col gap-8">
              <div className="w-full">
                <div className="relative flex flex-col overflow-hidden rounded-xl bg-primary text-on-primary shadow-2xl md:flex-row">
                  <div className="hidden md:absolute md:left-[64%] md:top-0 md:bottom-0 md:block md:w-0 md:border-l-2 md:border-dashed md:border-white/25" />
                  <div className="grow p-8 md:p-10 lg:pr-16">
                    <div className="mb-10 flex flex-wrap items-start justify-between gap-6">
                      <div>
                        <p className="font-headline text-[10px] uppercase tracking-[0.2em] text-white/50">{t("journey.airline")}</p>
                        <p className="font-headline text-xl font-bold">
                          {ticketAirline}
                          {duffelBook?.sandbox ? (
                            <span className="ml-2 align-middle rounded-md bg-white/15 px-2 py-0.5 font-headline text-[9px] font-bold uppercase tracking-wide text-white/90">
                              {t("journey.duffelSandbox")}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-headline text-[10px] uppercase tracking-[0.2em] text-white/50">{t("journey.flight")}</p>
                        <p className="font-headline text-xl font-bold text-secondary-container">{ticketFlightCode}</p>
                      </div>
                    </div>
                    <div className="mb-10 flex items-center justify-between gap-4">
                      <div className="text-center">
                        <h2 className="font-headline text-5xl font-black tracking-tighter md:text-6xl">{originAirportCode}</h2>
                        <p className="font-headline text-xs uppercase tracking-widest text-white/45">{rx.ticket.originCity}</p>
                      </div>
                      <div className="relative flex min-w-0 flex-1 items-center px-4 md:px-10">
                        <div className="h-px flex-1 bg-white/25" />
                        <span
                          className="material-symbols-outlined absolute left-1/2 -translate-x-1/2 bg-primary px-2 text-3xl text-secondary-container"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          flight
                        </span>
                      </div>
                      <div className="text-center">
                        <h2 className="font-headline text-5xl font-black tracking-tighter md:text-6xl">{destAirportCode}</h2>
                        <p className="font-headline text-xs uppercase tracking-widest text-white/45">{rx.ticket.destCity}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
                      {flightMetaRows.map(([k, v]) => (
                        <div key={k}>
                          <p className="font-headline text-[10px] uppercase tracking-[0.2em] text-white/50">{k}</p>
                          <p className="font-headline text-lg font-bold">{v}</p>
                        </div>
                      ))}
                    </div>
                    {outSeg?.departureAt && outSeg?.arrivalAt ? (
                      <p className="mt-4 font-headline text-xs text-white/55">
                        {t("journey.outboundTimes")}
                        {new Date(outSeg.departureAt).toLocaleString(locale === "zh" ? "zh-CN" : undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                        {t("journey.outboundMid")}
                        {new Date(outSeg.arrivalAt).toLocaleString(locale === "zh" ? "zh-CN" : undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-col items-center justify-center gap-4 border-t border-white/10 bg-secondary-container p-8 text-on-secondary-container md:w-[34%] md:border-t-0 md:border-l md:border-white/10">
                    <div className="rounded-2xl bg-white p-5 shadow-inner">
                      <div className="flex h-28 w-28 items-center justify-center font-headline text-[10px] font-bold text-on-surface-variant md:h-32 md:w-32">
                        QR
                      </div>
                    </div>
                    <p className="text-center font-headline text-xs font-black uppercase tracking-widest">{t("journey.scanBoard")}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="flex grow flex-col justify-between rounded-xl bg-surface-container-low p-8">
                  <div>
                    <span className="mb-4 inline-block rounded-full bg-secondary/10 px-4 py-1 font-headline text-[10px] font-bold uppercase tracking-widest text-secondary">
                      {t("journey.stay")}
                    </span>
                    <h3 className="mb-2 font-headline text-2xl font-black tracking-tight text-on-surface">{rx.hotelName}</h3>
                    <p className="text-sm leading-relaxed text-on-surface-variant">{rx.hotelDescription}</p>
                  </div>
                  {hotelThumb ? (
                    <div className="mt-6 h-36 w-full overflow-hidden rounded-lg">
                      <Image src={hotelThumb} alt="" width={400} height={200} className="h-full w-full object-cover" unoptimized />
                    </div>
                  ) : null}
                </div>
                <div className="relative min-h-[200px] overflow-hidden rounded-xl bg-surface-container-highest">
                  {rx.mapImageUrl ? (
                    <Image src={rx.mapImageUrl} alt="" fill className="object-cover" unoptimized />
                  ) : null}
                  <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-primary/30 to-transparent" />
                  <button
                    type="button"
                    className="absolute bottom-5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white px-8 py-3 font-headline text-[10px] font-bold uppercase tracking-widest text-on-surface shadow-xl transition hover:scale-105"
                  >
                    {t("journey.openMaps")}
                  </button>
                </div>
              </div>
            </section>

            <section className="mb-8 border-b border-surface-container-highest pb-10">
              <div className="mb-10 flex flex-col justify-end gap-6 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="mb-2 font-headline text-4xl font-black tracking-tight text-on-surface md:text-5xl">
                    {t("journey.vibeGuide")}
                    <span className="text-secondary/35">{t("journey.vibeGuideSub")}</span>
                  </h2>
                  <p className="max-w-xl text-on-surface-variant">
                    {t("journey.curatedFor")}
                    <span className="font-bold italic text-secondary">{vibeTitle}</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode("detail");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="shrink-0 rounded-full bg-primary px-8 py-4 font-headline text-xs font-bold uppercase tracking-widest text-on-primary shadow-lg transition hover:bg-secondary"
                >
                  {t("journey.viewSchedule")}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
                {rx.guide.map((g: (typeof rx.guide)[number]) => (
                  <article
                    key={g.title}
                    className="group flex h-full flex-col overflow-hidden rounded-xl border border-surface-container bg-white shadow-sm transition-shadow duration-500 hover:shadow-2xl"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <Image
                        src={g.imageUrl}
                        alt=""
                        fill
                        className="object-cover transition-transform duration-1000 group-hover:scale-110"
                        sizes="(max-width:768px) 100vw, 33vw"
                        unoptimized
                      />
                      <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-white/90 px-3 py-2 backdrop-blur-md">
                        <span
                          className="material-symbols-outlined text-lg text-secondary"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          {guideIcon(g.kind)}
                        </span>
                        <span className="font-headline text-[10px] font-bold uppercase tracking-widest text-on-surface">
                          {guideBadgeLabel(g.kind)}
                        </span>
                      </div>
                    </div>
                    <div className="flex grow flex-col p-8">
                      <p className="mb-2 font-headline text-[10px] font-bold uppercase tracking-[0.2em] text-secondary">{g.timeLabel}</p>
                      <h4 className="mb-3 font-headline text-xl font-black transition-colors group-hover:text-secondary">{g.title}</h4>
                      <p className="mb-8 grow text-sm leading-relaxed text-on-surface-variant">{g.body}</p>
                      <div className="mt-auto rounded-xl border-l-4 border-secondary bg-surface-container-low p-5">
                        <div className="mb-2 flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm text-secondary">auto_awesome</span>
                          <span className="font-headline text-[10px] font-black uppercase tracking-widest text-secondary">
                            Why we chose this
                          </span>
                        </div>
                        <p className="text-xs italic leading-relaxed text-on-surface-variant">
                          Fits your {vibeTitle.toLowerCase()} energy — {g.body.slice(0, 90)}
                          {g.body.length > 90 ? "…" : ""}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : (
          <>
            <div className="mb-10 flex flex-col gap-4 border-b border-outline-variant/20 pb-8 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  setViewMode("overview");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex items-center gap-2 font-headline text-sm font-bold uppercase tracking-widest text-secondary transition hover:opacity-80"
              >
                <span className="material-symbols-outlined text-xl">arrow_back</span>
                Back to overview
              </button>
              <div className="text-left sm:text-right">
                <p className="font-headline text-xs font-bold uppercase tracking-widest text-secondary">Full schedule</p>
                <p className="font-headline text-2xl font-black text-on-surface">
                  {rx.cityName}, {stateAbbr}
                </p>
              </div>
            </div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Timeline */}
          <section className="lg:col-span-8">
            <div className="mb-12 flex items-center justify-between">
              <h2 className="font-headline text-3xl font-black uppercase tracking-tight">Journey schedule</h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setScheduleDay((d) => Math.max(1, d - 1))}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant transition-colors hover:bg-surface-container"
                  aria-label="Previous day"
                >
                  <span className="material-symbols-outlined text-sm">chevron_left</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleDay((d) => Math.min(totalDays, d + 1))}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant transition-colors hover:bg-surface-container"
                  aria-label="Next day"
                >
                  <span className="material-symbols-outlined text-sm">chevron_right</span>
                </button>
              </div>
            </div>

            <div className="relative pl-12 md:pl-24">
              <div className="timeline-line absolute bottom-0 left-[23px] top-0 w-[2px] opacity-30 md:left-[47px]" />

              {/* Flight */}
              <div className="group relative mb-16">
                <div className="absolute -left-[12px] top-0 flex flex-col items-center md:-left-[47px]">
                  <div className="z-10 h-6 w-6 rounded-full border-4 border-white bg-primary ring-4 ring-primary/10" />
                  <span className="mt-4 origin-center -rotate-90 transform whitespace-nowrap font-headline text-[10px] font-black text-on-surface-variant">
                    {rx.ticket.boarding}
                  </span>
                </div>
                <div className="rounded-xl border border-outline-variant/30 bg-white p-8 shadow-sm transition-all duration-500 hover:border-secondary/20 hover:shadow-xl">
                  <div className="mb-6 flex items-start justify-between">
                    <span className="rounded-full bg-primary px-4 py-1 font-headline text-[10px] font-bold uppercase tracking-widest text-white">
                      Departure
                    </span>
                    <span className="font-headline text-xs font-medium text-on-surface-variant">
                      {rx.ticket.originAirport} → {rx.ticket.destAirport}
                    </span>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="rounded-lg bg-surface-container-low p-3">
                      <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>
                        flight_takeoff
                      </span>
                    </div>
                    <div>
                      <h3 className="font-headline text-xl font-bold">Flight {rx.ticket.flightCode}</h3>
                      <p className="text-sm text-on-surface-variant">
                        Gate {rx.ticket.gate} • Seat {rx.ticket.seat} • {rx.ticket.airline}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Hotel */}
              <div className="group relative mb-16">
                <div className="absolute -left-[12px] top-0 flex flex-col items-center md:-left-[47px]">
                  <div className="z-10 h-6 w-6 rounded-full border-4 border-white bg-secondary ring-4 ring-secondary/10" />
                  <span className="mt-4 origin-center -rotate-90 transform whitespace-nowrap font-headline text-[10px] font-black text-on-surface-variant">
                    12:30 PM
                  </span>
                </div>
                <div className="rounded-xl border border-outline-variant/30 bg-white p-8 shadow-sm transition-all duration-500 hover:border-secondary/20 hover:shadow-xl">
                  <div className="mb-6 flex items-start justify-between">
                    <span className="rounded-full bg-secondary/10 px-4 py-1 font-headline text-[10px] font-bold uppercase tracking-widest text-secondary">
                      Basecamp
                    </span>
                    <div className="-space-x-2 flex">
                      <div className="h-6 w-6 rounded-full border-2 border-white bg-secondary text-center text-[8px] leading-6 text-white">
                        +
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-6 md:flex-row">
                    <div className="grow">
                      <h3 className="mb-2 font-headline text-xl font-bold">{rx.hotelName}</h3>
                      <p className="mb-4 text-sm leading-relaxed text-on-surface-variant">{rx.hotelDescription}</p>
                      <button
                        type="button"
                        className="flex items-center gap-2 font-headline text-xs font-bold text-secondary transition-all hover:gap-3"
                      >
                        View booking details{" "}
                        <span className="material-symbols-outlined text-sm">arrow_forward</span>
                      </button>
                    </div>
                    {hotelThumb ? (
                      <div className="h-32 w-full shrink-0 overflow-hidden rounded-lg md:w-32">
                        <Image src={hotelThumb} alt="" width={128} height={128} className="h-full w-full object-cover" unoptimized />
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Guide items */}
              {rx.guide.map((g: (typeof rx.guide)[number], i: number) => {
                const time = GUIDE_TIMES[i % GUIDE_TIMES.length];
                const dotClass =
                  g.kind === "restaurant"
                    ? "bg-secondary-container ring-secondary-container/10"
                    : g.kind === "explore"
                      ? "bg-tertiary-container ring-tertiary-container/10"
                      : "bg-primary ring-primary/10";
                const isDining = g.kind === "restaurant";
                return (
                  <div key={g.title} className={`group relative ${i < rx.guide.length - 1 ? "mb-16" : ""}`}>
                    <div className="absolute -left-[12px] top-0 flex flex-col items-center md:-left-[47px]">
                      <div className={`z-10 h-6 w-6 rounded-full border-4 border-white ring-4 ${dotClass}`} />
                      <span className="mt-4 origin-center -rotate-90 transform whitespace-nowrap font-headline text-[10px] font-black text-on-surface-variant">
                        {time}
                      </span>
                    </div>
                    <div className="rounded-xl border border-outline-variant/30 bg-white p-8 shadow-sm transition-all duration-500 hover:border-secondary/20 hover:shadow-xl">
                      {isDining ? (
                        <>
                          <div className="mb-6 flex items-start justify-between">
                            <span className="rounded-full bg-surface-container-highest px-4 py-1 font-headline text-[10px] font-bold uppercase tracking-widest">
                              Dinner reservation
                            </span>
                            <div className="flex items-center gap-1 text-secondary">
                              <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                                star
                              </span>
                              <span className="font-headline text-[10px] font-black">Top pick</span>
                            </div>
                          </div>
                          <div className="flex flex-col items-start gap-6 md:flex-row">
                            <div className="rounded-lg bg-secondary-container/20 p-3">
                              <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>
                                restaurant
                              </span>
                            </div>
                            <div>
                              <h3 className="mb-1 font-headline text-xl font-bold">{g.title}</h3>
                              <p className="mb-6 text-sm text-on-surface-variant">{g.body}</p>
                              <div className="flex flex-wrap gap-4">
                                <button
                                  type="button"
                                  className="rounded-lg bg-primary px-6 py-2 font-headline text-xs font-bold text-white transition-all hover:scale-105"
                                >
                                  View menu
                                </button>
                                <button
                                  type="button"
                                  className="rounded-lg border border-outline-variant px-6 py-2 font-headline text-xs font-bold transition-all hover:bg-surface-container"
                                >
                                  Call restaurant
                                </button>
                              </div>
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="mb-6 flex items-start justify-between">
                            <span className="rounded-full bg-surface-container-highest px-4 py-1 font-headline text-[10px] font-bold uppercase tracking-widest">
                              Curated vibe
                            </span>
                            <span className="material-symbols-outlined text-on-surface-variant/40">bookmark</span>
                          </div>
                          <div className="grid items-center gap-8 md:grid-cols-2">
                            <div>
                              <p className="mb-2 font-headline text-[10px] font-bold uppercase tracking-[0.2em] text-secondary">
                                {g.timeLabel}
                              </p>
                              <h3 className="mb-4 font-headline text-xl font-bold">{g.title}</h3>
                              <p className="text-sm leading-relaxed text-on-surface-variant">{g.body}</p>
                            </div>
                            <div className="relative aspect-video overflow-hidden rounded-xl">
                              <Image
                                src={g.imageUrl}
                                alt=""
                                width={640}
                                height={360}
                                className="h-full w-full object-cover transition-transform duration-1000 group-hover:scale-110"
                                unoptimized
                              />
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Sidebar */}
          <aside className="space-y-8 lg:col-span-4">
            <div className="overflow-hidden rounded-xl bg-primary text-on-primary shadow-2xl">
              <div className="border-b border-white/10 p-8">
                <p className="mb-2 font-headline text-[10px] uppercase tracking-[0.2em] text-white/40">Quick access pass</p>
                <h4 className="font-headline text-xl font-black uppercase tracking-tighter">VB Digital ticket</h4>
              </div>
              <div className="flex flex-col items-center bg-secondary-container p-8">
                <div className="mb-6 rounded-2xl bg-white p-6 shadow-inner">
                  <div className="flex h-40 w-40 items-center justify-center font-headline text-[10px] font-bold text-on-surface-variant">
                    QR
                  </div>
                </div>
                <p className="text-center font-headline text-[10px] font-black uppercase tracking-widest text-on-secondary-container">
                  Scan for flight & hotel
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-outline-variant/30 bg-surface-container-low">
              <div className="p-6">
                <h4 className="mb-4 font-headline text-sm font-bold tracking-tight">Live discovery map</h4>
                <div className="relative mb-4 aspect-square overflow-hidden rounded-lg border border-outline-variant/20">
                  {rx.mapImageUrl ? (
                    <Image src={rx.mapImageUrl} alt="" fill className="object-cover" unoptimized />
                  ) : null}
                  <div className="pointer-events-none absolute inset-0 bg-secondary/5" />
                </div>
                <button
                  type="button"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-white py-3 font-headline text-[10px] font-black uppercase tracking-widest transition-all hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined text-sm">location_on</span>
                  Open Google Maps
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-surface-container-highest p-8">
              <div className="mb-6 flex items-center gap-4">
                <span className="material-symbols-outlined text-3xl text-secondary">wb_sunny</span>
                <div>
                  <p className="font-headline text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                    {weatherTitle}
                  </p>
                  <p className="font-headline text-2xl font-black">
                    {weatherSummary ? weatherSummary.split("·")[0]?.trim() ?? "—" : "—"}
                  </p>
                </div>
              </div>
              <p className="text-xs font-medium leading-relaxed text-on-surface-variant">
                {outfitHint ||
                  weatherSummary ||
                  `Dress for ${vibeSubtitle.toLowerCase()} — layers work well in changing light.`}
              </p>
            </div>
          </aside>
        </div>
          </>
        )}
      </main>

      {viewMode === "overview" ? (
        <footer className="fixed bottom-0 left-0 z-40 w-full border-t border-surface-container-highest bg-white/90 py-5 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl flex-col items-stretch justify-between gap-4 px-6 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <span className="material-symbols-outlined animate-bounce text-3xl text-secondary">celebration</span>
              <p className="font-headline text-sm font-bold tracking-tight text-on-surface">
                Welcome to {rx.cityName}! Open the full schedule when you&apos;re ready.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setViewMode("detail");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="rounded-full bg-primary px-8 py-3 font-headline text-[10px] font-black uppercase tracking-widest text-on-primary shadow-lg transition hover:bg-secondary"
              >
                View full schedule
              </button>
            </div>
          </div>
        </footer>
      ) : (
        <div className="fixed bottom-12 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col items-stretch gap-4 rounded-full border border-white/10 bg-primary px-6 py-4 text-on-primary shadow-[0_30px_60px_-15px_rgba(0,0,0,0.5)] backdrop-blur-md sm:flex-row sm:items-center sm:gap-8 sm:px-10 sm:py-5">
          <div className="flex items-center gap-3 border-white/10 pr-0 sm:border-r sm:pr-8">
            <span className="material-symbols-outlined text-secondary-container">celebration</span>
            <p className="whitespace-nowrap font-headline text-xs font-bold tracking-widest">
              Active journey: day {String(scheduleDay).padStart(2, "0")}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-4 sm:gap-6">
            <button type="button" className="font-headline text-[10px] font-black uppercase tracking-[0.2em] transition-colors hover:text-secondary-container">
              Emergency
            </button>
            <button type="button" className="font-headline text-[10px] font-black uppercase tracking-[0.2em] transition-colors hover:text-secondary-container">
              Vibe AI chat
            </button>
            <button type="button" className="font-headline text-[10px] font-black uppercase tracking-[0.2em] transition-colors hover:text-secondary-container">
              Capture moment
            </button>
          </div>
        </div>
      )}
    </VibeShell>
  );
}
