import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  briefPlanValidator,
  duffelBookingValidator,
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
    /** UI language when trip was created — used for Gemini second-pass itinerary language. */
    contentLocale: v.optional(v.union(v.literal("zh"), v.literal("en"))),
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
    /** AI-chosen destination + copy; planTrip uses this instead of the random pool when set. */
    briefPlan: v.optional(briefPlanValidator),
    proposalConfirmedAt: v.optional(v.number()),
    /** After this timestamp the client may show aiDetailedPlan (e.g. 72h after confirm). */
    detailUnlockAt: v.optional(v.number()),
    aiDetailedPlan: v.optional(v.string()),
    aiDetailStatus: v.optional(
      v.union(
        v.literal("none"),
        v.literal("queued"),
        v.literal("submitted"),
        v.literal("ready"),
        v.literal("failed"),
      ),
    ),
    /** Preview checkout completion; undefined treated as unpaid for legacy rows. */
    paymentStatus: v.optional(v.union(v.literal("unpaid"), v.literal("paid"))),
    /** Set when checkout is marked paid (for journey layout unlock window). */
    paymentCompletedAt: v.optional(v.number()),
    /** Duffel sandbox instant order snapshot after purchase (flights). */
    duffelBooking: v.optional(duffelBookingValidator),
    duffelBookingError: v.optional(v.string()),
  }).index("by_user", ["userId"]),
  /** Queue for second-pass detailed itinerary (processed via Gemini Batch or sync fallback). */
  ai_detail_jobs: defineTable({
    tripId: v.id("trips"),
    userId: v.string(),
    status: v.union(
      v.literal("queued"),
      v.literal("submitted"),
      v.literal("completed"),
      v.literal("failed"),
    ),
    geminiOperationName: v.optional(v.string()),
    error: v.optional(v.string()),
  })
    .index("by_status", ["status"])
    .index("by_trip", ["tripId"]),
  /** Long-running Gemini batch jobs (poll until done). */
  gemini_batch_operations: defineTable({
    operationName: v.string(),
    status: v.union(v.literal("pending"), v.literal("succeeded"), v.literal("failed")),
    jobIds: v.array(v.id("ai_detail_jobs")),
    error: v.optional(v.string()),
  }).index("by_status", ["status"]),
});
