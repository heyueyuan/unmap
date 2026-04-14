import { auth } from "@clerk/nextjs/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { pickMockTeaser } from "@/lib/gemini-mock-teasers";

export const runtime = "nodejs";

type TeaserBody = {
  originCity: string;
  originAirport: string;
  vibeLabel: string;
  flightApiData: Array<{
    destination: string;
    priceUsd: number;
    durationMinutes: number;
  }>;
  creditCards?: string;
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

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: TeaserBody;
  try {
    body = (await req.json()) as TeaserBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const enable = process.env.ENABLE_GEMINI === "true";
  if (!enable) {
    const teaser = pickMockTeaser(userId + (body.originAirport ?? ""));
    return NextResponse.json({
      source: "mock" as const,
      geminiTeaser: teaser,
      hidden_data: {
        city: "Withheld until reveal",
        airport: "***",
        total_cost: "See trip budget",
      },
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey?.trim()) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY not configured" },
      { status: 503 },
    );
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: process.env.GEMINI_MODEL ?? "gemini-2.0-flash",
    systemInstruction: SYSTEM_INSTRUCTION,
  });

  const prompt = `# Role
You pick one destination from cheap-flight style data that matches the vibe.

# Context
- Departure: ${body.originCity} (${body.originAirport})
- Vibe label: ${body.vibeLabel}
- Candidate rows: ${JSON.stringify(body.flightApiData ?? [])}
- Credit cards (optional): ${body.creditCards ?? "none"}

# Task
Pick the best matching destination from candidates (or infer a plausible US leisure route if list empty). Fill mystery_teaser without naming the city in teaser strings.`;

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
    return NextResponse.json({
      source: "gemini" as const,
      geminiTeaser: {
        vibe_confirmation: mt.vibe_confirmation,
        weather_hint: mt.weather_hint,
        flight_info: mt.flight_info,
        price_value: mt.price_value,
        card_benefit_highlight: mt.card_benefit_highlight,
      },
      hidden_data: parsed.hidden_data ?? null,
    });
  } catch (e) {
    const teaser = pickMockTeaser(userId + "fallback");
    return NextResponse.json({
      source: "mock_fallback" as const,
      error: e instanceof Error ? e.message : "Gemini error",
      geminiTeaser: teaser,
      hidden_data: null,
    });
  }
}
