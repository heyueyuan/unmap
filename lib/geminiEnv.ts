/** Default when no stage override is set. @see https://ai.google.dev/gemini-api/docs/models */
const DEFAULT_MODEL = "gemini-3.1-flash-preview";

function baseModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

/** First-pass trip / destination proposal (Next.js `/api/trip/propose`). */
export function geminiModelTripPropose(): string {
  return process.env.GEMINI_MODEL_TRIP_PROPOSE?.trim() || baseModel();
}

/** Mystery teaser copy — sync `generateContent` (Next.js teaser + `/api/mystery/preview`). */
export function geminiModelMysteryTeaser(): string {
  return process.env.GEMINI_MODEL_MYSTERY_TEASER?.trim() || baseModel();
}
