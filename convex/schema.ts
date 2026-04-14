import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  fuzzyPlanValidator,
  geminiTeaserValidator,
  itineraryValidator,
  revealExperienceValidator,
} from "./tripValidators";

export default defineSchema({
  trips: defineTable({
    userId: v.string(),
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
    /** Wizard: fixed dates vs flexible window (stored as copy of computed range for search) */
    dateMode: v.optional(v.union(v.literal("fixed"), v.literal("flexible"))),
    /** Human label e.g. San Francisco (SFO) */
    originLabel: v.optional(v.string()),
    specialChips: v.optional(v.array(v.string())),
    exclusions: v.optional(v.array(v.string())),
    creditCards: v.optional(v.string()),
    status: v.union(
      v.literal("planning"),
      v.literal("ready"),
      v.literal("revealed"),
    ),
    destinationIata: v.optional(v.string()),
    destinationDisplayName: v.optional(v.string()),
    revealAt: v.optional(v.number()),
    fuzzyPlan: v.optional(fuzzyPlanValidator),
    itinerary: v.optional(itineraryValidator),
    duffelOfferRequestId: v.optional(v.string()),
    lastError: v.optional(v.string()),
    geminiTeaser: v.optional(geminiTeaserValidator),
    revealExperience: v.optional(revealExperienceValidator),
  }).index("by_user", ["userId"]),
});
