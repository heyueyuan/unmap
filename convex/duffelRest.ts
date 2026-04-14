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

const DUFFEL_API = "https://api.duffel.com";

function duffelHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    "Duffel-Version": "v2",
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

export type DuffelBookingSnapshot = {
  orderId: string;
  bookingReference?: string;
  airlineName?: string;
  flightCode?: string;
  totalAmount?: string;
  totalCurrency?: string;
  sandbox: boolean;
  offerId?: string;
  slices: Array<{
    originIata: string;
    destinationIata: string;
    departureAt?: string;
    arrivalAt?: string;
    duration?: string;
    segments: Array<{
      originIata: string;
      destinationIata: string;
      departureAt?: string;
      arrivalAt?: string;
      marketingCarrierName?: string;
      marketingCarrierIata?: string;
      flightNumber?: string;
    }>;
  }>;
};

type Carrier = { name?: string; iata_code?: string };

type Airport = { iata_code?: string; name?: string; city_name?: string };

type SegmentRaw = {
  origin?: Airport;
  destination?: Airport;
  departing_at?: string;
  arriving_at?: string;
  duration?: string;
  marketing_carrier?: Carrier;
  marketing_carrier_flight_number?: string;
};

type SliceRaw = { segments?: SegmentRaw[]; duration?: string };

function parseOrderToSnapshot(
  order: {
    id?: string;
    booking_reference?: string;
    total_amount?: string;
    total_currency?: string;
    slices?: SliceRaw[];
  },
  offerId: string,
): DuffelBookingSnapshot {
  const slices = (order.slices ?? []).map((slice) => {
    const segments = (slice.segments ?? []).map((seg) => {
      const iata = seg.marketing_carrier?.iata_code ?? "";
      const num =
        seg.marketing_carrier_flight_number?.trim() ??
        "";
      return {
        originIata: seg.origin?.iata_code ?? "???",
        destinationIata: seg.destination?.iata_code ?? "???",
        departureAt: seg.departing_at,
        arrivalAt: seg.arriving_at,
        marketingCarrierName: seg.marketing_carrier?.name,
        marketingCarrierIata: iata || undefined,
        flightNumber: num || undefined,
      };
    });
    const first = slice.segments?.[0];
    const last = slice.segments?.[slice.segments.length - 1];
    return {
      originIata: first?.origin?.iata_code ?? "???",
      destinationIata: last?.destination?.iata_code ?? "???",
      departureAt: first?.departing_at,
      arrivalAt: last?.arriving_at,
      duration: slice.duration,
      segments,
    };
  });

  const firstSeg = order.slices?.[0]?.segments?.[0];
  const airlineName = firstSeg?.marketing_carrier?.name;
  const iata = firstSeg?.marketing_carrier?.iata_code ?? "";
  const num = firstSeg?.marketing_carrier_flight_number?.trim() ?? "";
  const flightCode = iata && num ? `${iata} ${num}` : iata || num || undefined;

  return {
    orderId: order.id ?? "unknown",
    bookingReference: order.booking_reference,
    airlineName,
    flightCode,
    totalAmount: order.total_amount,
    totalCurrency: order.total_currency,
    sandbox: true,
    offerId,
    slices,
  };
}

/**
 * Creates a fresh offer request, picks the cheapest offer, and places an instant order
 * paid with Duffel Balance (works in test mode with sandbox API keys).
 */
export async function bookRoundTripSandboxOrder(params: {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  passengerEmail: string;
}): Promise<DuffelBookingSnapshot> {
  const token = process.env.DUFFEL_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error("DUFFEL_ACCESS_TOKEN is not set in Convex environment");
  }

  const orRes = await fetch(`${DUFFEL_API}/air/offer_requests`, {
    method: "POST",
    headers: duffelHeaders(token),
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

  const orJson = (await orRes.json()) as {
    data?: { id?: string; offers?: Array<{ id?: string; total_amount?: string; total_currency?: string }> };
    errors?: Array<{ message?: string }>;
  };

  if (!orRes.ok) {
    const msg = orJson.errors?.map((e) => e.message).join("; ") ?? orRes.statusText;
    throw new Error(`Duffel offer_requests failed: ${msg}`);
  }

  const offers = orJson.data?.offers ?? [];
  if (offers.length === 0) {
    throw new Error("Duffel returned no offers for these slices — try different dates or airports.");
  }

  const cheapest = offers
    .slice()
    .sort((a, b) => Number(a.total_amount) - Number(b.total_amount))[0];
  const offerId = cheapest?.id;
  if (!offerId) throw new Error("Duffel offer missing id");

  const offerRes = await fetch(`${DUFFEL_API}/air/offers/${offerId}`, {
    headers: duffelHeaders(token),
  });
  const offerJson = (await offerRes.json()) as {
    data?: {
      id?: string;
      total_amount?: string;
      total_currency?: string;
      passengers?: Array<{ id?: string; type?: string }>;
    };
    errors?: Array<{ message?: string }>;
  };

  if (!offerRes.ok) {
    const msg = offerJson.errors?.map((e) => e.message).join("; ") ?? offerRes.statusText;
    throw new Error(`Duffel get offer failed: ${msg}`);
  }

  const offer = offerJson.data;
  if (!offer?.passengers?.length) {
    throw new Error("Duffel offer has no passengers");
  }

  const passengers = offer.passengers.map((p) => ({
    id: p.id as string,
    type: (p.type as string) || "adult",
    title: "mr",
    gender: "m",
    born_on: "1992-06-15",
    given_name: "Sandbox",
    family_name: "Traveler",
    email: params.passengerEmail,
    phone_number: "+15555550100",
  }));

  const amount = offer.total_amount ?? cheapest.total_amount;
  const currency = offer.total_currency ?? cheapest.total_currency ?? "USD";
  if (!amount) throw new Error("Offer has no total_amount");

  const orderRes = await fetch(`${DUFFEL_API}/air/orders`, {
    method: "POST",
    headers: duffelHeaders(token),
    body: JSON.stringify({
      data: {
        type: "instant",
        selected_offers: [{ id: offerId, quantity: 1 }],
        passengers,
        payments: [
          {
            type: "balance",
            amount,
            currency,
          },
        ],
      },
    }),
  });

  const orderJson = (await orderRes.json()) as {
    data?: {
      id?: string;
      booking_reference?: string;
      total_amount?: string;
      total_currency?: string;
      slices?: SliceRaw[];
    };
    errors?: Array<{ message?: string; title?: string }>;
  };

  if (!orderRes.ok) {
    const msg =
      orderJson.errors?.map((e) => e.title ?? e.message).join("; ") ?? orderRes.statusText;
    throw new Error(`Duffel create order failed: ${msg}`);
  }

  const od = orderJson.data;
  if (!od?.id) throw new Error("Duffel order response missing id");

  return parseOrderToSnapshot(od, offerId);
}
