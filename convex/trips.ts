import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { VibeId } from "./vibes/catalog";
import { DESTINATION_POOLS, pickDestination } from "./vibes/catalog";
import { fetchDayForecast, outfitFromForecast } from "./weather";
import { quoteRoundTripDuffel } from "./duffelRest";
import { buildItinerary } from "./itinerary";
import { buildRevealExperience } from "./revealBuild";
import { DEMO_GEMINI_TEASER, DEMO_REVEAL_EXPERIENCE } from "./demoReveal";
import { coordsOrFallback } from "./airportCoords";
import {
  briefPlanValidator,
  duffelBookingValidator,
  fuzzyPlanValidator,
  geminiTeaserValidator,
  itineraryValidator,
  revealExperienceValidator,
} from "./tripValidators";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

function revealAtMs(departureDate: string): number {
  const d = new Date(`${departureDate}T14:00:00.000Z`);
  return d.getTime() - 36 * 60 * 60 * 1000;
}

function demoUnlockDates() {
  const depart = new Date();
  depart.setDate(depart.getDate() + 21);
  const ret = new Date(depart);
  ret.setDate(depart.getDate() + 3);
  const fmt = (x: Date) => x.toISOString().slice(0, 10);
  return { departureDate: fmt(depart), returnDate: fmt(ret) };
}

export const createTrip = mutation({
  args: {
    vibe: v.union(
      v.literal("escape_grid"),
      v.literal("vibe_awakening"),
      v.literal("heritage_hunt"),
      v.literal("great_do_nothing"),
    ),
    originIata: v.string(),
    departureDate: v.string(),
    returnDate: v.string(),
    budgetUsd: v.number(),
    dietaryNotes: v.optional(v.string()),
    dateMode: v.optional(v.union(v.literal("fixed"), v.literal("flexible"))),
    originLabel: v.optional(v.string()),
    specialChips: v.optional(v.array(v.string())),
    exclusions: v.optional(v.array(v.string())),
    creditCards: v.optional(v.string()),
    /** When set, planTrip uses this destination; detailed itinerary is queued for batch/sync AI. */
    briefPlan: v.optional(briefPlanValidator),
    contentLocale: v.optional(v.union(v.literal("zh"), v.literal("en"))),
  },
  handler: async (ctx, args) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) throw new Error("Not authenticated");

    const now = Date.now();
    const hasBrief = args.briefPlan != null;

    const tripId = await ctx.db.insert("trips", {
      userId: id.subject,
      vibe: args.vibe,
      originIata: args.originIata.toUpperCase(),
      departureDate: args.departureDate,
      returnDate: args.returnDate,
      budgetUsd: args.budgetUsd,
      dietaryNotes: args.dietaryNotes,
      dateMode: args.dateMode,
      originLabel: args.originLabel,
      contentLocale: args.contentLocale,
      specialChips: args.specialChips,
      exclusions: args.exclusions,
      creditCards: args.creditCards,
      status: "planning",
      revealAt: revealAtMs(args.departureDate),
      briefPlan: args.briefPlan,
      proposalConfirmedAt: hasBrief ? now : undefined,
      detailUnlockAt: hasBrief ? now + THREE_DAYS_MS : undefined,
      aiDetailStatus: hasBrief ? "queued" : "none",
      paymentStatus: "unpaid",
    });

    if (hasBrief) {
      await ctx.db.insert("ai_detail_jobs", {
        tripId,
        userId: id.subject,
        status: "queued",
      });
    }

    return tripId;
  },
});

/** Marks the preview checkout as complete (demo: no real charge). */
export const markCheckoutPaid = mutation({
  args: { tripId: v.id("trips") },
  handler: async (ctx, { tripId }) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) throw new Error("Not authenticated");

    const trip = await ctx.db.get(tripId);
    if (!trip || trip.userId !== id.subject) throw new Error("Trip not found");

    const paidAt = Date.now();
    await ctx.db.patch(tripId, {
      paymentStatus: "paid",
      paymentCompletedAt: paidAt,
      ...(trip.briefPlan != null ? { detailUnlockAt: paidAt + THREE_DAYS_MS } : {}),
    });
    return { ok: true as const };
  },
});

export const patchDuffelBookingInternal = internalMutation({
  args: {
    tripId: v.id("trips"),
    booking: v.optional(duffelBookingValidator),
    error: v.optional(v.string()),
    clearError: v.optional(v.boolean()),
  },
  handler: async (ctx, { tripId, booking, error, clearError }) => {
    if (booking) {
      await ctx.db.patch(tripId, { duffelBooking: booking });
    }
    if (clearError) {
      await ctx.db.patch(tripId, { duffelBookingError: undefined });
    } else if (error !== undefined) {
      await ctx.db.patch(tripId, { duffelBookingError: error });
    }
  },
});

export const saveGeminiTeaser = mutation({
  args: {
    tripId: v.id("trips"),
    geminiTeaser: geminiTeaserValidator,
  },
  handler: async (ctx, { tripId, geminiTeaser }) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) throw new Error("Not authenticated");

    const trip = await ctx.db.get(tripId);
    if (!trip || trip.userId !== id.subject) throw new Error("Trip not found");

    await ctx.db.patch(tripId, { geminiTeaser });
    return { ok: true as const };
  },
});

/** Demo Charleston reveal — skips mystery timing; for Unlock preview. */
export const unlockDemoTrip = mutation({
  args: {},
  handler: async (ctx) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) throw new Error("Not authenticated");

    const { departureDate, returnDate } = demoUnlockDates();
    const destinationDisplayName = "Charleston, South Carolina";

    const itinerary = buildItinerary({
      vibe: "heritage_hunt",
      destinationDisplayName,
      dietaryNotes: "Demo unlock — preferences not applied.",
    });

    const tripId = await ctx.db.insert("trips", {
      userId: id.subject,
      vibe: "heritage_hunt",
      originIata: "JFK",
      originLabel: "New York (JFK)",
      departureDate,
      returnDate,
      budgetUsd: 800,
      dietaryNotes: "Demo unlock",
      dateMode: "fixed",
      specialChips: [],
      exclusions: [],
      creditCards: "Chase Sapphire Reserve",
      status: "revealed",
      destinationIata: "CHS",
      destinationDisplayName,
      revealAt: Date.now() - 60_000,
      fuzzyPlan: {
        weatherSummary: "Pleasant · mid 70s°F typical — light onshore breeze.",
        outfitHints: "Light layers, breathable fabrics, comfortable walking shoes.",
        flightDurationMinutesOutbound: 165,
        estimatedTotalUsd: 520,
        estimatedSavingsUsd: 180,
        dietaryAck: "Demo unlock — dietary chips not applied.",
      },
      itinerary,
      geminiTeaser: DEMO_GEMINI_TEASER,
      revealExperience: DEMO_REVEAL_EXPERIENCE,
      paymentStatus: "unpaid",
    });

    return { tripId };
  },
});

export const getTripForPlanInternal = internalQuery({
  args: { tripId: v.id("trips"), userId: v.string() },
  handler: async (ctx, { tripId, userId }) => {
    const trip = await ctx.db.get(tripId);
    if (!trip || trip.userId !== userId) return null;
    return trip;
  },
});

export const applyTripPlanInternal = internalMutation({
  args: {
    tripId: v.id("trips"),
    userId: v.string(),
    destinationIata: v.string(),
    destinationDisplayName: v.string(),
    fuzzyPlan: fuzzyPlanValidator,
    itinerary: itineraryValidator,
    revealExperience: revealExperienceValidator,
    duffelOfferRequestId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const trip = await ctx.db.get(args.tripId);
    if (!trip || trip.userId !== args.userId || trip.status !== "planning") {
      return { ok: false as const };
    }

    await ctx.db.patch(args.tripId, {
      status: "ready",
      destinationIata: args.destinationIata,
      destinationDisplayName: args.destinationDisplayName,
      fuzzyPlan: args.fuzzyPlan,
      itinerary: args.itinerary,
      revealExperience: args.revealExperience,
      duffelOfferRequestId: args.duffelOfferRequestId,
    });
    return { ok: true as const };
  },
});

/**
 * Runs Open-Meteo + Duffel (fetch) then patches the trip. Must be an action — mutations cannot fetch.
 */
export const planTrip = action({
  args: { tripId: v.id("trips") },
  handler: async (ctx, { tripId }) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) throw new Error("Not authenticated");

    const trip = await ctx.runQuery(internal.trips.getTripForPlanInternal, {
      tripId,
      userId: id.subject,
    });
    if (!trip) throw new Error("Trip not found");
    if (trip.status !== "planning") {
      return { ok: true as const };
    }

    type Dest = {
      iata: string;
      displayName: string;
      lat: number;
      lon: number;
    };

    let dest: Dest;

    if (trip.briefPlan) {
      const bp = trip.briefPlan;
      const iata = bp.destination_iata.toUpperCase();
      const coords = coordsOrFallback(iata);
      dest = {
        iata,
        displayName: `${bp.destination_city}, ${bp.destination_country}`,
        lat: coords.lat,
        lon: coords.lon,
      };
    } else {
      let picked = pickDestination(trip.vibe as VibeId);
      let guard = 0;
      while (
        picked.iata.toUpperCase() === trip.originIata.toUpperCase() &&
        guard < 12
      ) {
        picked = pickDestination(trip.vibe as VibeId);
        guard++;
      }

      const pool = DESTINATION_POOLS[trip.vibe as VibeId];
      const fallback = pool.find(
        (p) => p.iata.toUpperCase() !== trip.originIata.toUpperCase(),
      );
      if (picked.iata.toUpperCase() === trip.originIata.toUpperCase() && fallback) {
        picked = fallback;
      }
      dest = picked;
    }

    const forecast = await fetchDayForecast(
      dest.lat,
      dest.lon,
      trip.departureDate,
    );
    const outfit = outfitFromForecast(forecast);

    const quote = await quoteRoundTripDuffel({
      origin: trip.originIata,
      destination: dest.iata,
      departureDate: trip.departureDate,
      returnDate: trip.returnDate,
      destLat: dest.lat,
      destLon: dest.lon,
    });

    const estimatedTotal = quote.estimatedTotalUsd ?? trip.budgetUsd * 0.72;
    const savings = Math.max(0, trip.budgetUsd - estimatedTotal);

    const dietaryAck = trip.dietaryNotes?.trim()
      ? `Preferences noted: ${trip.dietaryNotes}. We bias dining picks accordingly.`
      : "No dietary restrictions on file — we still prioritize flexible menus.";

    const weatherSummary = `${forecast.summary} · highs around ${Math.round(forecast.maxC)}°C / lows near ${Math.round(forecast.minC)}°C (plan for real-feel shifts).`;

    const itinerary = buildItinerary({
      vibe: trip.vibe as VibeId,
      destinationDisplayName: dest.displayName,
      dietaryNotes: trip.dietaryNotes,
    });

    const revealExperience = buildRevealExperience({
      destinationDisplayName: dest.displayName,
      destinationIata: dest.iata,
      originIata: trip.originIata,
      vibe: trip.vibe as VibeId,
      departureDate: trip.departureDate,
      returnDate: trip.returnDate,
    });

    const result = await ctx.runMutation(internal.trips.applyTripPlanInternal, {
      tripId,
      userId: id.subject,
      destinationIata: dest.iata,
      destinationDisplayName: dest.displayName,
      fuzzyPlan: {
        weatherSummary,
        outfitHints: outfit,
        flightDurationMinutesOutbound: quote.durationMinutesOutbound,
        estimatedTotalUsd: estimatedTotal,
        estimatedSavingsUsd: savings,
        dietaryAck,
      },
      itinerary,
      revealExperience,
      duffelOfferRequestId: quote.offerRequestId,
    });

    if (!result.ok) {
      throw new Error("Could not apply plan — trip state changed.");
    }

    return { ok: true as const };
  },
});

export const getTrip = query({
  args: { tripId: v.id("trips") },
  handler: async (ctx, { tripId }) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) return null;

    const trip = await ctx.db.get(tripId);
    if (!trip || trip.userId !== id.subject) return null;

    const revealAt = trip.revealAt ?? 0;
    const unveiled = Date.now() >= revealAt;

    if (!unveiled) {
      const detailUnlockAt = trip.detailUnlockAt;
      const canReadDetail =
        detailUnlockAt != null &&
        Date.now() >= detailUnlockAt &&
        trip.aiDetailedPlan != null;

      return {
        _id: trip._id,
        status: trip.status,
        vibe: trip.vibe,
        originIata: trip.originIata,
        originLabel: trip.originLabel,
        contentLocale: trip.contentLocale,
        dateMode: trip.dateMode,
        specialChips: trip.specialChips,
        exclusions: trip.exclusions,
        creditCards: trip.creditCards,
        departureDate: trip.departureDate,
        returnDate: trip.returnDate,
        budgetUsd: trip.budgetUsd,
        dietaryNotes: trip.dietaryNotes,
        revealAt,
        fuzzyPlan: trip.fuzzyPlan,
        geminiTeaser: trip.geminiTeaser,
        briefPlan: trip.briefPlan,
        proposalConfirmedAt: trip.proposalConfirmedAt,
        detailUnlockAt: trip.detailUnlockAt,
        aiDetailStatus: trip.aiDetailStatus,
        aiDetailedPlan: canReadDetail ? trip.aiDetailedPlan : undefined,
        paymentStatus: trip.paymentStatus,
        paymentCompletedAt: trip.paymentCompletedAt,
        duffelBooking: trip.duffelBooking,
        duffelBookingError: trip.duffelBookingError,
        unveiled: false as const,
      };
    }

    return {
      ...trip,
      unveiled: true as const,
    };
  },
});

export const listMyTrips = query({
  args: {},
  handler: async (ctx) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) return [];

    return await ctx.db
      .query("trips")
      .withIndex("by_user", (q) => q.eq("userId", id.subject))
      .order("desc")
      .take(50);
  },
});
