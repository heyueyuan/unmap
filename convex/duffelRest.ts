import { estimateFlightHeuristic } from "./geo";

const AIRPORT_COORDS: Record<string, { lat: number; lon: number }> = {
  SFO: { lat: 37.621, lon: -122.379 },
  LAX: { lat: 33.942, lon: -118.408 },
  JFK: { lat: 40.641, lon: -73.778 },
  ORD: { lat: 41.979, lon: -87.904 },
  SEA: { lat: 47.45, lon: -122.309 },
  DEN: { lat: 39.856, lon: -104.674 },
};

function parseIsoDurationMinutes(iso: string): number {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?/.exec(iso);
  if (!m) return 210;
  const h = m[1] ? parseInt(m[1], 10) : 0;
  const min = m[2] ? parseInt(m[2], 10) : 0;
  return h * 60 + min;
}

export type FlightQuote = {
  durationMinutesOutbound: number;
  estimatedTotalUsd: number;
  offerRequestId?: string;
};

/** Duffel REST v2 — call from Convex actions only (mutations cannot fetch). */
export async function quoteRoundTripDuffel(params: {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  destLat: number;
  destLon: number;
}): Promise<FlightQuote> {
  const token = process.env.DUFFEL_ACCESS_TOKEN;
  const originCoords =
    AIRPORT_COORDS[params.origin] ?? { lat: 39.8283, lon: -98.5795 };

  if (!token) {
    const h = estimateFlightHeuristic(
      originCoords.lat,
      originCoords.lon,
      params.destLat,
      params.destLon,
    );
    return {
      durationMinutesOutbound: h.durationMinutes,
      estimatedTotalUsd: h.priceUsd * 2.1,
    };
  }

  try {
    const res = await fetch("https://api.duffel.com/air/offer_requests", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Duffel-Version": "v2",
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        data: {
          slices: [
            {
              origin: params.origin,
              destination: params.destination,
              departure_date: params.departureDate,
            },
            {
              origin: params.destination,
              destination: params.origin,
              departure_date: params.returnDate,
            },
          ],
          passengers: [{ type: "adult" }],
          cabin_class: "economy",
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Duffel HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      data?: {
        id?: string;
        offers?: Array<{
          total_amount: string;
          total_currency: string;
          slices?: Array<{ duration?: string }>;
        }>;
      };
    };

    const offers = json.data?.offers ?? [];
    const cheapest = offers
      .slice()
      .sort(
        (a, b) => Number(a.total_amount) - Number(b.total_amount),
      )[0];

    const outboundSlice = cheapest?.slices?.[0];
    const durationMinutes = outboundSlice?.duration
      ? parseIsoDurationMinutes(outboundSlice.duration)
      : estimateFlightHeuristic(
          originCoords.lat,
          originCoords.lon,
          params.destLat,
          params.destLon,
        ).durationMinutes;

    const estimatedTotalUsd = cheapest
      ? Number(cheapest.total_amount)
      : estimateFlightHeuristic(
          originCoords.lat,
          originCoords.lon,
          params.destLat,
          params.destLon,
        ).priceUsd * 2.1;

    return {
      durationMinutesOutbound: durationMinutes,
      estimatedTotalUsd,
      offerRequestId: json.data?.id,
    };
  } catch {
    const h = estimateFlightHeuristic(
      originCoords.lat,
      originCoords.lon,
      params.destLat,
      params.destLon,
    );
    return {
      durationMinutesOutbound: h.durationMinutes,
      estimatedTotalUsd: h.priceUsd * 2.1,
    };
  }
}
