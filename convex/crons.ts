import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("flush-ai-detail-queue", { minutes: 2 }, internal.aiDetailBatch.flushQueuedJobs);

crons.interval("poll-gemini-batch-ops", { minutes: 2 }, internal.aiDetailBatch.pollBatchOperations);

export default crons;
