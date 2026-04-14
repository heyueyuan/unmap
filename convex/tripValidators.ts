import { v } from "convex/values";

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
