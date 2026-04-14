import { v } from "convex/values";

/** First-pass AI proposal before Duffel / planTrip (user must confirm by creating trip). */
export const briefPlanValidator = v.object({
  trip_title: v.string(),
  trip_rationale: v.string(),
  destination_iata: v.string(),
  destination_city: v.string(),
  destination_country: v.string(),
  highlights: v.array(v.string()),
});

export const geminiTeaserValidator = v.object({
  vibe_confirmation: v.string(),
  weather_hint: v.string(),
  flight_info: v.string(),
  price_value: v.string(),
  card_benefit_highlight: v.string(),
});

export const fuzzyPlanValidator = v.object({
  weatherSummary: v.string(),
  outfitHints: v.string(),
  flightDurationMinutesOutbound: v.number(),
  estimatedTotalUsd: v.optional(v.number()),
  estimatedSavingsUsd: v.number(),
  dietaryAck: v.string(),
});

export const itineraryValidator = v.object({
  flightSummary: v.string(),
  hotelSummary: v.string(),
  spots: v.array(v.string()),
  retail: v.array(v.string()),
});

export const revealExperienceValidator = v.object({
  heroImageUrl: v.string(),
  heroImageUrlSecondary: v.optional(v.string()),
  cityName: v.string(),
  stateOrRegion: v.string(),
  tags: v.array(v.string()),
  daysLabel: v.string(),
  ticket: v.object({
    airline: v.string(),
    flightCode: v.string(),
    originAirport: v.string(),
    originCity: v.string(),
    destAirport: v.string(),
    destCity: v.string(),
    gate: v.string(),
    seat: v.string(),
    boarding: v.string(),
    zone: v.string(),
  }),
  hotelName: v.string(),
  hotelDescription: v.string(),
  mapImageUrl: v.optional(v.string()),
  guide: v.array(
    v.object({
      kind: v.string(),
      timeLabel: v.string(),
      title: v.string(),
      body: v.string(),
      imageUrl: v.string(),
    }),
  ),
});

/** Stored after a successful Duffel instant order (sandbox balance). */
export const duffelSegmentSnapshotValidator = v.object({
  originIata: v.string(),
  destinationIata: v.string(),
  departureAt: v.optional(v.string()),
  arrivalAt: v.optional(v.string()),
  marketingCarrierName: v.optional(v.string()),
  marketingCarrierIata: v.optional(v.string()),
  flightNumber: v.optional(v.string()),
});

export const duffelSliceSnapshotValidator = v.object({
  originIata: v.string(),
  destinationIata: v.string(),
  departureAt: v.optional(v.string()),
  arrivalAt: v.optional(v.string()),
  duration: v.optional(v.string()),
  segments: v.array(duffelSegmentSnapshotValidator),
});

export const duffelBookingValidator = v.object({
  orderId: v.string(),
  bookingReference: v.optional(v.string()),
  airlineName: v.optional(v.string()),
  flightCode: v.optional(v.string()),
  totalAmount: v.optional(v.string()),
  totalCurrency: v.optional(v.string()),
  sandbox: v.boolean(),
  offerId: v.optional(v.string()),
  slices: v.array(duffelSliceSnapshotValidator),
});
