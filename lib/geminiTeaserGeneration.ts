import { GoogleGenerativeAI } from "@google/generative-ai";
import { geminiModelMysteryTeaser } from "@/lib/geminiEnv";
import { pickMockTeaser } from "@/lib/gemini-mock-teasers";
import { aiOutputLanguageInstruction, parseContentLocale, type ContentLocale } from "@/lib/geminiLocale";

export type TeaserInput = {
  originCity: string;
  originAirport: string;
  /** Full trip-intent prose for the vibe — not the short UI title. */
  vibeTripDefinition: string;
  flightApiData: Array<{
    destination: string;
    priceUsd: number;
    durationMinutes: number;
  }>;
  creditCards?: string;
  /** Matches site language — controls teaser copy language from Gemini. */
  locale?: ContentLocale;
};

const SYSTEM_INSTRUCTION = `You are a minimalist blind-box travel expert. Output ONLY valid JSON matching this shape, no markdown:
{
  "mystery_teaser": {
    "vibe_confirmation": "string",
    "weather_hint": "string",
    "flight_info": "string",
    "price_value": "string",
    "card_benefit_highlight": "string"
  },
  "hidden_data": {
    "city": "string",
    "airport": "string",
    "total_cost": "string"
  }
}
Rules: Do not put the destination city name inside mystery_teaser strings — keep it asymmetric. hidden_data may name the city for internal use only.`;

export type TeaserGenerationResult =
  | {
      source: "gemini";
      geminiTeaser: {
        vibe_confirmation: string;
        weather_hint: string;
        flight_info: string;
        price_value: string;
        card_benefit_highlight: string;
      };
      hidden_data: unknown;
    }
  | {
      source: "mock" | "mock_fallback";
      geminiTeaser: {
        vibe_confirmation: string;
        weather_hint: string;
        flight_info: string;
        price_value: string;
        card_benefit_highlight: string;
      };
      hidden_data: unknown | null;
      error?: string;
    };

/**
 * Generates blind-box teaser copy (Gemini when enabled, else deterministic mock).
 */
export async function generateGeminiTeaser(
  body: TeaserInput,
  seedForMock: string,
): Promise<TeaserGenerationResult> {
  const locale = parseContentLocale(body.locale);
  const enable = process.env.ENABLE_GEMINI === "true";
  if (!enable) {
    const teaser = pickMockTeaser(seedForMock + (body.originAirport ?? ""));
    return {
      source: "mock",
      geminiTeaser: teaser,
      hidden_data: {
        city: "Withheld until reveal",
        airport: "***",
        total_cost: "See trip budget",
      },
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey?.trim()) {
    const teaser = pickMockTeaser(seedForMock + "no-key");
    return {
      source: "mock_fallback",
      error: "GEMINI_API_KEY not configured",
      geminiTeaser: teaser,
      hidden_data: null,
    };
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: geminiModelMysteryTeaser(),
    systemInstruction: SYSTEM_INSTRUCTION + aiOutputLanguageInstruction(locale),
  });

  const prompt = `# Role
You pick one destination from cheap-flight style data that matches the vibe.

# Context
- Departure: ${body.originCity} (${body.originAirport})
- Vibe trip definition (match teaser tone to this experience; do not echo a product name): ${body.vibeTripDefinition}
- Candidate rows: ${JSON.stringify(body.flightApiData ?? [])}
- Credit cards (optional): ${body.creditCards ?? "none"}

# Task
Pick the best matching destination from candidates (or infer a plausible US leisure route if list empty). Fill mystery_teaser without naming the city in teaser strings. Obey the language rule from the system message for all mystery_teaser string values.`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON in model response");
    }
    const parsed = JSON.parse(jsonMatch[0]) as {
      mystery_teaser?: {
        vibe_confirmation: string;
        weather_hint: string;
        flight_info: string;
        price_value: string;
        card_benefit_highlight: string;
      };
      hidden_data?: unknown;
    };
    const mt = parsed.mystery_teaser;
    if (
      !mt ||
      typeof mt.vibe_confirmation !== "string" ||
      typeof mt.weather_hint !== "string" ||
      typeof mt.flight_info !== "string" ||
      typeof mt.price_value !== "string" ||
      typeof mt.card_benefit_highlight !== "string"
    ) {
      throw new Error("Invalid mystery_teaser shape");
    }
    return {
      source: "gemini",
      geminiTeaser: {
        vibe_confirmation: mt.vibe_confirmation,
        weather_hint: mt.weather_hint,
        flight_info: mt.flight_info,
        price_value: mt.price_value,
        card_benefit_highlight: mt.card_benefit_highlight,
      },
      hidden_data: parsed.hidden_data ?? null,
    };
  } catch (e) {
    const teaser = pickMockTeaser(seedForMock + "fallback");
    return {
      source: "mock_fallback",
      error: e instanceof Error ? e.message : "Gemini error",
      geminiTeaser: teaser,
      hidden_data: null,
    };
  }
}
