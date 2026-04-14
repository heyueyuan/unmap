/** Second-pass AI: long-form itinerary (used by aiDetailBatch worker). */

import {
  aiOutputLanguageInstruction,
  type ContentLocale,
} from "../lib/geminiLocale";

export const DETAILED_PLAN_SYSTEM = `You are a meticulous travel planner. Output ONLY valid JSON, no markdown fences:
{
  "markdown": "string — full multi-day itinerary in Markdown (headings, bullet lists, times optional)",
  "packing_additions": "string — short paragraph beyond weather"
}
Rules:
- Respect the destination and dates; do not change airports unless noting optional alternatives.
- Include transport mindset (flights assumed booked), daily themes, meals style, 2–4 concrete activity ideas per day without inventing fake ticket URLs.
- Keep total markdown under ~3500 characters when possible.`;

export function detailedPlanSystemForLocale(locale: ContentLocale): string {
  return DETAILED_PLAN_SYSTEM + aiOutputLanguageInstruction(locale);
}

export function buildDetailedPlanUserPrompt(input: {
  tripTitle: string;
  destinationCity: string;
  destinationIata: string;
  originIata: string;
  departureDate: string;
  returnDate: string;
  vibeTripDefinition: string;
  briefRationale: string;
  dietaryNotes?: string;
}): string {
  return `# Trip context
- Title: ${input.tripTitle}
- ${input.originIata} → ${input.destinationCity} (${input.destinationIata})
- Dates: ${input.departureDate} → ${input.returnDate}
- Vibe trip definition (shape pacing and activities — not a marketing label):
${input.vibeTripDefinition}
- Brief rationale (from earlier step): ${input.briefRationale}
${input.dietaryNotes?.trim() ? `- Dietary / notes: ${input.dietaryNotes.trim()}` : ""}

# Task
Write the detailed Markdown itinerary JSON as specified in the system message.`;
}
