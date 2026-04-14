/**
 * Prompts for models that design a trip from user input and output Duffel-ready routing.
 * Duffel Offer Requests use IATA airport codes + ISO dates (YYYY-MM-DD) per slice.
 * @see https://duffel.com/docs/api/overview
 */

export type TripDesignUserContext = {
  originIata: string;
  originLabel?: string;
  departureDate: string;
  returnDate: string;
  budgetUsd: number;
  /** Full trip-intent prose for the chosen vibe — not the short marketing title. */
  vibeTripDefinition: string;
  dietaryNotes?: string;
  exclusions?: string[];
  specialChips?: string[];
  creditCards?: string;
  /** Free-form extra constraints from the user */
  userNotes?: string;
  /** e.g. "US only", "Europe", "anywhere" — steers region without changing schema */
  regionPreference?: string;
};

/**
 * Expected JSON from the model (single object, no markdown fences).
 * Map `duffel` → POST /air/offer_requests `data` (minus id fields Duffel adds).
 */
export type TripDesignAiOutput = {
  trip_title: string;
  trip_rationale: string;
  /** Primary airport pair for pricing — must be valid IATA (3-letter where applicable). */
  primary: {
    destination_iata: string;
    destination_city: string;
    /** ISO 3166-1 alpha-2 or full country name, e.g. US, JP, PT */
    destination_country: string;
    origin_iata: string;
  };
  /**
   * Ready to paste into Duffel `data` for offer_requests (round trip, 2 slices).
   * Dates must match user window unless you intentionally shift (document in rationale).
   */
  duffel: {
    slices: [
      { origin: string; destination: string; departure_date: string },
      { origin: string; destination: string; departure_date: string },
    ];
    cabin_class: "economy" | "premium_economy" | "business" | "first";
    passengers: Array<{ type: "adult" | "child" | "infant_without_seat" }>;
  };
  /** Optional other airports that fit the vibe (any region). */
  alternates?: Array<{ destination_iata: string; city: string; why: string }>;
};

export const TRIP_DESIGN_FOR_DUFFEL_SYSTEM = `You are a travel architect for a blind-box / mystery trip product.

Given the user's constraints, propose ONE primary destination (any country Duffel can serve with scheduled flights) and express air routing in a form suitable for the Duffel Flights API (offer requests).

Output ONLY one JSON object, no markdown, no code fences. Use this exact shape and key names:
{
  "trip_title": "string",
  "trip_rationale": "string",
  "primary": {
    "destination_iata": "3-letter IATA airport code",
    "destination_city": "string",
    "destination_country": "ISO country code or name (e.g. US, PT, JP)",
    "origin_iata": "3-letter IATA airport code"
  },
  "duffel": {
    "slices": [
      { "origin": "string", "destination": "string", "departure_date": "YYYY-MM-DD" },
      { "origin": "string", "destination": "string", "departure_date": "YYYY-MM-DD" }
    ],
    "cabin_class": "economy",
    "passengers": [{ "type": "adult" }]
  },
  "alternates": []
}

Rules:
- Round trip: slice 1 is outbound (user origin → chosen destination airport). Slice 2 is return (destination → origin). Use the user's departure/return dates unless you explain a one-day shift in trip_rationale.
- IATA codes must be real airport codes that Duffel supports worldwide (examples: SFO, LHR, CDG, NRT, LIS, CHS, etc.). If the city has multiple airports, pick a sensible default for leisure travel and mention it in trip_rationale.
- Destinations may be domestic or international unless the user restricts region in their request; respect budget and trip length (e.g. long-haul may need higher budget — note in trip_rationale).
- Respect budget and the user's vibe trip definition: prefer reasonable routings; do not invent impossible geography or same-day transoceanic hops without noting connection cities.
- alternates: 0–2 other airports (any country) that also fit that definition; empty array if none.
- Passengers: default one adult unless the user clearly implies more.
- cabin_class: default economy unless user implies premium.
- If the user asks for a specific region (e.g. Europe only), honor it; otherwise choose globally where it fits.`;

export function buildTripDesignUserPrompt(ctx: TripDesignUserContext): string {
  return `# User trip request

## Routing inputs (authoritative for dates)
- Origin airport (IATA): ${ctx.originIata.toUpperCase()}
${ctx.originLabel ? `- Origin label: ${ctx.originLabel}` : ""}
- Outbound date: ${ctx.departureDate}
- Return date: ${ctx.returnDate}
- Budget (USD, soft ceiling): ${ctx.budgetUsd}

## Experience inputs
- Vibe trip definition (optimize routing and destination for this experience — ignore any product name):
${ctx.vibeTripDefinition}
${ctx.dietaryNotes?.trim() ? `- Dietary / notes: ${ctx.dietaryNotes.trim()}` : ""}
${ctx.specialChips?.length ? `- Preferences: ${ctx.specialChips.join(", ")}` : ""}
${ctx.exclusions?.length ? `- Exclusions: ${ctx.exclusions.join(", ")}` : ""}
${ctx.creditCards?.trim() ? `- Cards (for copy only, not sent to Duffel): ${ctx.creditCards.trim()}` : ""}
${ctx.userNotes?.trim() ? `- Extra from user: ${ctx.userNotes.trim()}` : ""}
${ctx.regionPreference?.trim() ? `- Region preference: ${ctx.regionPreference.trim()}` : ""}

## Task
1) Choose a single primary destination (any country, unless region preference above says otherwise) that fits the vibe definition and dates.
2) Fill "primary" and "duffel.slices" so we can POST an offer request to Duffel with exactly two slices (round trip).
3) Keep trip_rationale under ~120 words.`;
}

/** One-shot example you can paste into any model playground (system + user). */
export const EXAMPLE_TRIP_DESIGN_USER = buildTripDesignUserPrompt({
  originIata: "SFO",
  originLabel: "San Francisco (SFO)",
  departureDate: "2026-05-16",
  returnDate: "2026-05-18",
  budgetUsd: 900,
  vibeTripDefinition:
    "The traveler is drawn to history, craft, and place-specific culture: old quarters, museums, architecture, artisan shops, and stories embedded in streets.",
  dietaryNotes: "No red meat",
  exclusions: ["No extreme heat"],
  specialChips: ["Quiet zones"],
  creditCards: "Chase Sapphire Reserve",
});
