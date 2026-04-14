import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { DESTINATION_POOLS } from "@/convex/vibes/catalog";
import type { VibeId } from "@/convex/vibes/catalog";
import { vibeTripDefinitionFor } from "@/convex/vibes/catalog";
import { generateGeminiTeaser, type TeaserInput } from "@/lib/geminiTeaserGeneration";
import { parseContentLocale } from "@/lib/geminiLocale";

export const runtime = "nodejs";

function buildTeaserInputFromTrip(
  trip: {
    vibe: VibeId;
    originIata: string;
    originLabel?: string;
    budgetUsd: number;
    creditCards?: string;
    fuzzyPlan?: {
      estimatedTotalUsd?: number;
      flightDurationMinutesOutbound: number;
    } | null;
  },
  locale: TeaserInput["locale"],
): TeaserInput {
  const vibeTripDefinition = vibeTripDefinitionFor(trip.vibe);
  const originCity = trip.originLabel?.trim() || trip.originIata;
  let flightApiData: TeaserInput["flightApiData"];
  if (trip.fuzzyPlan) {
    flightApiData = [
      {
        destination: "Mystery destination (hidden)",
        priceUsd: Math.round(trip.fuzzyPlan.estimatedTotalUsd ?? trip.budgetUsd * 0.72),
        durationMinutes: trip.fuzzyPlan.flightDurationMinutesOutbound,
      },
    ];
  } else {
    const pool = DESTINATION_POOLS[trip.vibe];
    flightApiData = pool.slice(0, 4).map((p, i) => ({
      destination: `${p.displayName} (${p.iata})`,
      priceUsd: 128 + i * 42,
      durationMinutes: 88 + i * 22,
    }));
  }
  return {
    originCity,
    originAirport: trip.originIata.toUpperCase(),
    vibeTripDefinition,
    flightApiData,
    creditCards: trip.creditCards,
    locale,
  };
}

function hasGeminiTeaser(trip: { geminiTeaser?: unknown }): boolean {
  const g = trip.geminiTeaser as
    | {
        vibe_confirmation?: string;
      }
    | undefined;
  return Boolean(g?.vibe_confirmation?.trim());
}

/**
 * Ensures pre-reveal mystery data exists: runs planTrip if needed, then generates & saves Gemini teaser copy.
 * Called from the Mystery page when the user opens the blind box screen.
 */
export async function POST(req: Request) {
  const { userId, getToken } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!convexUrl?.trim()) {
    return NextResponse.json({ error: "Convex not configured" }, { status: 503 });
  }

  let body: { tripId?: string; locale?: string };
  try {
    body = (await req.json()) as { tripId?: string; locale?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const tripIdRaw = body.tripId?.trim();
  if (!tripIdRaw) {
    return NextResponse.json({ error: "tripId required" }, { status: 400 });
  }

  const token =
    (await getToken({ template: "convex" })) ?? (await getToken());
  if (!token) {
    return NextResponse.json({ error: "Could not get auth token for Convex" }, { status: 401 });
  }

  const client = new ConvexHttpClient(convexUrl);
  client.setAuth(token);

  const tripId = tripIdRaw as Id<"trips">;

  let trip = await client.query(api.trips.getTrip, { tripId });
  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  if ("unveiled" in trip && trip.unveiled) {
    return NextResponse.json({ ok: true as const, skipped: "already_unveiled" as const });
  }

  const steps: string[] = [];

  if (trip.status === "planning" && !trip.fuzzyPlan) {
    try {
      await client.action(api.trips.planTrip, { tripId });
      steps.push("planTrip");
    } catch (e) {
      return NextResponse.json(
        {
          error: e instanceof Error ? e.message : "planTrip failed",
          steps,
        },
        { status: 502 },
      );
    }
    trip = await client.query(api.trips.getTrip, { tripId });
    if (!trip || ("unveiled" in trip && trip.unveiled)) {
      return NextResponse.json({ ok: true as const, steps, note: "trip_state_changed" });
    }
  }

  if (!hasGeminiTeaser(trip)) {
    const locale = parseContentLocale(body.locale ?? trip.contentLocale);
    const input = buildTeaserInputFromTrip(
      {
        vibe: trip.vibe as VibeId,
        originIata: trip.originIata,
        originLabel: trip.originLabel,
        budgetUsd: trip.budgetUsd,
        creditCards: trip.creditCards,
        fuzzyPlan: trip.fuzzyPlan,
      },
      locale,
    );
    const gen = await generateGeminiTeaser(input, userId + tripIdRaw);
    await client.mutation(api.trips.saveGeminiTeaser, {
      tripId,
      geminiTeaser: gen.geminiTeaser,
    });
    steps.push("geminiTeaser");
    return NextResponse.json({
      ok: true as const,
      steps,
      teaserSource: gen.source,
    });
  }

  return NextResponse.json({ ok: true as const, steps, skipped: "teaser_already_present" as const });
}
