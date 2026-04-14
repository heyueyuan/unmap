import { auth } from "@clerk/nextjs/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { geminiModelTripPropose } from "@/lib/geminiEnv";
import {
  aiOutputLanguageInstruction,
  parseContentLocale,
  type ContentLocale,
} from "@/lib/geminiLocale";
import { buildTripDesignUserPrompt } from "@/lib/tripDuffelDesignPrompt";

export const runtime = "nodejs";

const PROPOSE_SYSTEM = `You are a blind-box travel architect. Output ONLY one JSON object, no markdown fences.

Shape:
{
  "trip_title": "string",
  "trip_rationale": "string",
  "highlights": ["string", "string", "string"],
  "primary": {
    "destination_iata": "3-letter IATA airport code",
    "destination_city": "string",
    "destination_country": "ISO country code or name",
    "origin_iata": "3-letter IATA"
  },
  "duffel": {
    "slices": [
      { "origin": "string", "destination": "string", "departure_date": "YYYY-MM-DD" },
      { "origin": "string", "destination": "string", "departure_date": "YYYY-MM-DD" }
    ],
    "cabin_class": "economy",
    "passengers": [{ "type": "adult" }]
  }
}

Rules:
- Round-trip: slice1 outbound (origin → destination), slice2 return (destination → origin) with user return date on slice2 departure_date.
- Worldwide destinations allowed unless user restricts region.
- Highlights: three short thematic bullets (may allude to vibe without spoiling exact venue names if you prefer).`;

function proposeSystem(locale: ContentLocale) {
  return PROPOSE_SYSTEM + aiOutputLanguageInstruction(locale);
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const enable = process.env.ENABLE_GEMINI === "true";
  if (!enable) {
    return NextResponse.json(
      { error: "ENABLE_GEMINI must be true for AI proposal" },
      { status: 503 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey?.trim()) {
    return NextResponse.json({ error: "GEMINI_API_KEY not configured" }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const vibeTripDefinition = String(
    body.vibeTripDefinition ?? body.vibeLabel ?? "",
  );
  const ctx = {
    originIata: String(body.originIata ?? "SFO"),
    originLabel: body.originLabel != null ? String(body.originLabel) : undefined,
    departureDate: String(body.departureDate ?? ""),
    returnDate: String(body.returnDate ?? ""),
    budgetUsd: Number(body.budgetUsd ?? 800),
    vibeTripDefinition,
    dietaryNotes: body.dietaryNotes != null ? String(body.dietaryNotes) : undefined,
    exclusions: Array.isArray(body.exclusions) ? (body.exclusions as string[]) : undefined,
    specialChips: Array.isArray(body.specialChips) ? (body.specialChips as string[]) : undefined,
    creditCards: body.creditCards != null ? String(body.creditCards) : undefined,
    userNotes: body.userNotes != null ? String(body.userNotes) : undefined,
    regionPreference: body.regionPreference != null ? String(body.regionPreference) : undefined,
  };

  const locale = parseContentLocale(body.locale);

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: geminiModelTripPropose(),
    systemInstruction: proposeSystem(locale),
  });

  const prompt = buildTripDesignUserPrompt(ctx);

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON in model response");
    }
    const parsed = JSON.parse(jsonMatch[0]) as {
      primary?: {
        destination_iata?: string;
        destination_city?: string;
        destination_country?: string;
        origin_iata?: string;
      };
      trip_title?: string;
      trip_rationale?: string;
      highlights?: string[];
    };

    const p = parsed.primary;
    if (
      !p?.destination_iata ||
      !p?.destination_city ||
      !p?.destination_country ||
      !parsed.trip_title ||
      !parsed.trip_rationale
    ) {
      throw new Error("Invalid proposal: missing primary or title fields");
    }

    const highlights =
      Array.isArray(parsed.highlights) && parsed.highlights.length >= 3
        ? parsed.highlights.slice(0, 3).map(String)
        : locale === "zh"
          ? [
              "与您的氛围和出行日期相契合的主题亮点。",
              `预算大致在 ${ctx.budgetUsd} 美元左右。`,
              `${ctx.departureDate} → ${ctx.returnDate} 出行窗口。`,
            ]
          : [
              "Thematic fit to your vibe and dates.",
              `Rough envelope near $${ctx.budgetUsd} USD.`,
              `${ctx.departureDate} → ${ctx.returnDate} window.`,
            ];

    const briefPlan = {
      trip_title: parsed.trip_title,
      trip_rationale: parsed.trip_rationale,
      destination_iata: p.destination_iata.toUpperCase().slice(0, 4),
      destination_city: p.destination_city,
      destination_country: p.destination_country,
      highlights,
    };

    return NextResponse.json({ source: "gemini" as const, briefPlan });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Proposal failed",
      },
      { status: 502 },
    );
  }
}
