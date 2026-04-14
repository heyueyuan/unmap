import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
} from "./_generated/server";
import {
  buildDetailedPlanUserPrompt,
  detailedPlanSystemForLocale,
} from "./aiDetailedPromptText";
import { geminiBatchGenerateContent, geminiGenerateJson, geminiGetOperation } from "./geminiRest";
import type { VibeId } from "./vibes/catalog";
import { vibeTripDefinitionFor } from "./vibes/catalog";
import type { Doc, Id } from "./_generated/dataModel";

function detailLocale(trip: Doc<"trips">): "zh" | "en" {
  return trip.contentLocale === "en" ? "en" : "zh";
}

export const listQueuedJobs = internalQuery({
  args: { limit: v.number() },
  handler: async (ctx, { limit }) => {
    return await ctx.db
      .query("ai_detail_jobs")
      .withIndex("by_status", (q) => q.eq("status", "queued"))
      .take(limit);
  },
});

export const listSubmittedJobs = internalQuery({
  args: { limit: v.number() },
  handler: async (ctx, { limit }) => {
    return await ctx.db
      .query("ai_detail_jobs")
      .withIndex("by_status", (q) => q.eq("status", "submitted"))
      .take(limit);
  },
});

export const listPendingBatchOps = internalQuery({
  args: { limit: v.number() },
  handler: async (ctx, { limit }) => {
    return await ctx.db
      .query("gemini_batch_operations")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .take(limit);
  },
});

export const getTripWorker = internalQuery({
  args: { tripId: v.id("trips") },
  handler: async (ctx, { tripId }) => {
    return await ctx.db.get(tripId);
  },
});

export const findJobForTrip = internalQuery({
  args: { tripId: v.id("trips") },
  handler: async (ctx, { tripId }) => {
    return await ctx.db
      .query("ai_detail_jobs")
      .withIndex("by_trip", (q) => q.eq("tripId", tripId))
      .first();
  },
});

export const applyDetailedPlan = internalMutation({
  args: {
    tripId: v.id("trips"),
    jobId: v.id("ai_detail_jobs"),
    markdown: v.string(),
  },
  handler: async (ctx, { tripId, jobId, markdown }) => {
    await ctx.db.patch(tripId, {
      aiDetailedPlan: markdown,
      aiDetailStatus: "ready",
    });
    await ctx.db.patch(jobId, { status: "completed" });
  },
});

export const markJobFailed = internalMutation({
  args: {
    tripId: v.id("trips"),
    jobId: v.id("ai_detail_jobs"),
    error: v.string(),
  },
  handler: async (ctx, { tripId, jobId, error }) => {
    await ctx.db.patch(tripId, { aiDetailStatus: "failed" });
    await ctx.db.patch(jobId, { status: "failed", error });
  },
});

export const recordBatchOperation = internalMutation({
  args: {
    operationName: v.string(),
    jobIds: v.array(v.id("ai_detail_jobs")),
  },
  handler: async (ctx, { operationName, jobIds }) => {
    await ctx.db.insert("gemini_batch_operations", {
      operationName,
      status: "pending",
      jobIds,
    });
    for (const id of jobIds) {
      await ctx.db.patch(id, { status: "submitted", geminiOperationName: operationName });
    }
  },
});

export const markBatchOperationDone = internalMutation({
  args: { id: v.id("gemini_batch_operations") },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { status: "succeeded" });
  },
});

export const markBatchOperationFailed = internalMutation({
  args: { id: v.id("gemini_batch_operations"), error: v.string() },
  handler: async (ctx, { id, error }) => {
    await ctx.db.patch(id, { status: "failed", error });
  },
});

export const resetJobsToQueued = internalMutation({
  args: { jobIds: v.array(v.id("ai_detail_jobs")) },
  handler: async (ctx, { jobIds }) => {
    for (const jid of jobIds) {
      await ctx.db.patch(jid, {
        status: "queued",
        geminiOperationName: undefined,
        error: undefined,
      });
    }
  },
});

function parseDetailJson(text: string): { markdown: string } {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("No JSON in detail response");
  const j = JSON.parse(m[0]) as { markdown?: string };
  if (typeof j.markdown !== "string" || !j.markdown.trim()) {
    throw new Error("Invalid detail JSON: missing markdown");
  }
  return { markdown: j.markdown.trim() };
}

function detailPlanModel(): string {
  return (
      process.env.GEMINI_MODEL_DETAIL_PLAN?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      "gemini-3.1-flash-preview"
  );
}

/** If `GEMINI_BATCH_DETAIL_PLAN` is unset, falls back to `ENABLE_GEMINI_BATCH`. */
function detailPlanUseBatch(): boolean {
  const b = process.env.GEMINI_BATCH_DETAIL_PLAN?.trim().toLowerCase();
  if (b === "false" || b === "0") return false;
  if (b === "true" || b === "1") return true;
  return process.env.ENABLE_GEMINI_BATCH === "true";
}

/** Process queued jobs: optional Gemini Batch, else sync generateContent per job. */
export const flushQueuedJobs = internalAction({
  args: {},
  handler: async (ctx) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const model = detailPlanModel();
    if (!apiKey) {
      return { ok: false as const, reason: "GEMINI_API_KEY missing in Convex env" };
    }

    const jobs = await ctx.runQuery(internal.aiDetailBatch.listQueuedJobs, { limit: 16 });
    if (jobs.length === 0) return { ok: true as const, processed: 0 };

    const useBatch = detailPlanUseBatch();

    if (useBatch && jobs.length > 0) {
      try {
        const entries: Array<{ key: string; systemInstruction: string; userText: string }> = [];
        const batchJobs: typeof jobs = [];

        for (const job of jobs) {
          const trip = await ctx.runQuery(internal.aiDetailBatch.getTripWorker, {
            tripId: job.tripId,
          });
          if (!trip?.briefPlan) continue;
          const vibe = trip.vibe as VibeId;
          const user = buildDetailedPlanUserPrompt({
            tripTitle: trip.briefPlan.trip_title,
            destinationCity: trip.briefPlan.destination_city,
            destinationIata: trip.briefPlan.destination_iata,
            originIata: trip.originIata,
            departureDate: trip.departureDate,
            returnDate: trip.returnDate,
            vibeTripDefinition: vibeTripDefinitionFor(vibe),
            briefRationale: trip.briefPlan.trip_rationale,
            dietaryNotes: trip.dietaryNotes ?? undefined,
          });
          entries.push({
            key: job.tripId,
            systemInstruction: detailedPlanSystemForLocale(detailLocale(trip)),
            userText: user,
          });
          batchJobs.push(job);
        }

        if (entries.length === 0) return { ok: true as const, processed: 0 };

        const { name } = await geminiBatchGenerateContent({
          apiKey,
          model,
          displayName: `unmap-detail-${Date.now()}`,
          entries,
        });

        await ctx.runMutation(internal.aiDetailBatch.recordBatchOperation, {
          operationName: name,
          jobIds: batchJobs.map((j: (typeof jobs)[number]) => j._id),
        });
        return { ok: true as const, processed: entries.length, batch: name };
      } catch (e) {
        console.error("Batch submit failed, falling back to sync:", e);
      }
    }

    let n = 0;
    for (const job of jobs) {
      const trip = await ctx.runQuery(internal.aiDetailBatch.getTripWorker, {
        tripId: job.tripId,
      });
      if (!trip?.briefPlan) continue;

      try {
        const vibe = trip.vibe as VibeId;
        const user = buildDetailedPlanUserPrompt({
          tripTitle: trip.briefPlan.trip_title,
          destinationCity: trip.briefPlan.destination_city,
          destinationIata: trip.briefPlan.destination_iata,
          originIata: trip.originIata,
          departureDate: trip.departureDate,
          returnDate: trip.returnDate,
          vibeTripDefinition: vibeTripDefinitionFor(vibe),
          briefRationale: trip.briefPlan.trip_rationale,
          dietaryNotes: trip.dietaryNotes ?? undefined,
        });
        const text = await geminiGenerateJson({
          apiKey,
          model,
          systemInstruction: detailedPlanSystemForLocale(detailLocale(trip)),
          userText: user,
        });
        const { markdown } = parseDetailJson(text);
        await ctx.runMutation(internal.aiDetailBatch.applyDetailedPlan, {
          tripId: job.tripId,
          jobId: job._id,
          markdown,
        });
        n++;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await ctx.runMutation(internal.aiDetailBatch.markJobFailed, {
          tripId: job.tripId,
          jobId: job._id,
          error: msg,
        });
      }
    }

    return { ok: true as const, processed: n };
  },
});

/** Poll completed batch operations and apply outputs to trips. */
export const pollBatchOperations = internalAction({
  args: {},
  handler: async (ctx) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return { ok: false as const };

    const ops = await ctx.runQuery(internal.aiDetailBatch.listPendingBatchOps, { limit: 5 });
    for (const op of ops) {
      try {
        const res = await geminiGetOperation(apiKey, op.operationName);
        if (!res.done) continue;

        if (res.error?.message) {
          await ctx.runMutation(internal.aiDetailBatch.markBatchOperationFailed, {
            id: op._id,
            error: res.error.message,
          });
          await ctx.runMutation(internal.aiDetailBatch.resetJobsToQueued, {
            jobIds: op.jobIds,
          });
          continue;
        }

        const raw = res.response as Record<string, unknown> | undefined;
        const inlined = raw?.inlinedResponses as
          | Array<{
              metadata?: { key?: string };
              response?: { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
            }>
          | undefined;

        if (!inlined?.length) {
          await ctx.runMutation(internal.aiDetailBatch.markBatchOperationFailed, {
            id: op._id,
            error: "Unrecognized batch response shape — retry sync",
          });
          await ctx.runMutation(internal.aiDetailBatch.resetJobsToQueued, { jobIds: op.jobIds });
          continue;
        }

        for (const row of inlined) {
          const tripIdStr = row.metadata?.key;
          if (!tripIdStr) continue;
          const tripId = tripIdStr as Id<"trips">;
          const text =
            row.response?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
          if (!text) continue;

          const jobDoc = await ctx.runQuery(internal.aiDetailBatch.findJobForTrip, { tripId });
          if (!jobDoc) continue;

          try {
            const { markdown } = parseDetailJson(text);
            await ctx.runMutation(internal.aiDetailBatch.applyDetailedPlan, {
              tripId,
              jobId: jobDoc._id,
              markdown,
            });
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            await ctx.runMutation(internal.aiDetailBatch.markJobFailed, {
              tripId,
              jobId: jobDoc._id,
              error: msg,
            });
          }
        }

        await ctx.runMutation(internal.aiDetailBatch.markBatchOperationDone, { id: op._id });
      } catch (e) {
        console.error("poll batch", e);
      }
    }

    return { ok: true as const };
  },
});

/**
 * Dev-only: run the second-pass detail job immediately (batch or sync per env).
 * Requires `UNMAP_DEV_DETAIL_TRIGGER=true` in Convex environment.
 */
export const triggerDetailBatchDev = action({
  args: { tripId: v.id("trips") },
  handler: async (ctx, { tripId }) => {
    if (process.env.UNMAP_DEV_DETAIL_TRIGGER !== "true") {
      throw new Error(
        "Set UNMAP_DEV_DETAIL_TRIGGER=true in Convex env to trigger detail batch from the client.",
      );
    }
    const ident = await ctx.auth.getUserIdentity();
    if (!ident) throw new Error("Not authenticated");

    const trip = await ctx.runQuery(internal.aiDetailBatch.getTripWorker, { tripId });
    if (!trip || trip.userId !== ident.subject) throw new Error("Trip not found");
    if (!trip.briefPlan) {
      throw new Error(
        "No AI brief on this trip: second-pass detail generation needs a briefPlan (create the trip from Plan after “Preview routing”, or use pool-only preview without this action).",
      );
    }

    let job = await ctx.runQuery(internal.aiDetailBatch.findJobForTrip, { tripId });
    if (!job) throw new Error("No ai_detail_jobs row for this trip");

    if (job.status === "completed") {
      return { ok: true as const, status: "already_completed" as const };
    }
    if (job.status === "submitted") {
      return { ok: true as const, status: "batch_in_flight" as const };
    }
    if (job.status === "failed") {
      await ctx.runMutation(internal.aiDetailBatch.resetJobsToQueued, { jobIds: [job._id] });
      job = await ctx.runQuery(internal.aiDetailBatch.findJobForTrip, { tripId });
    }
    if (!job || job.status !== "queued") {
      throw new Error(`Detail job must be queued (got ${job?.status ?? "none"})`);
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw new Error("GEMINI_API_KEY missing in Convex env");

    const model = detailPlanModel();
    const useBatch = detailPlanUseBatch();
    const vibe = trip.vibe as VibeId;
    const user = buildDetailedPlanUserPrompt({
      tripTitle: trip.briefPlan.trip_title,
      destinationCity: trip.briefPlan.destination_city,
      destinationIata: trip.briefPlan.destination_iata,
      originIata: trip.originIata,
      departureDate: trip.departureDate,
      returnDate: trip.returnDate,
      vibeTripDefinition: vibeTripDefinitionFor(vibe),
      briefRationale: trip.briefPlan.trip_rationale,
      dietaryNotes: trip.dietaryNotes ?? undefined,
    });

    if (useBatch) {
      const { name } = await geminiBatchGenerateContent({
        apiKey,
        model,
        displayName: `unmap-detail-dev-${String(tripId)}-${Date.now()}`,
        entries: [
          {
            key: String(tripId),
            systemInstruction: detailedPlanSystemForLocale(detailLocale(trip)),
            userText: user,
          },
        ],
      });
      await ctx.runMutation(internal.aiDetailBatch.recordBatchOperation, {
        operationName: name,
        jobIds: [job._id],
      });
      return { ok: true as const, status: "batch_submitted" as const, operationName: name };
    }

    const text = await geminiGenerateJson({
      apiKey,
      model,
      systemInstruction: detailedPlanSystemForLocale(detailLocale(trip)),
      userText: user,
    });
    const { markdown } = parseDetailJson(text);
    await ctx.runMutation(internal.aiDetailBatch.applyDetailedPlan, {
      tripId,
      jobId: job._id,
      markdown,
    });
    return { ok: true as const, status: "sync_completed" as const };
  },
});
