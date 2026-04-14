import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { generateGeminiTeaser, type TeaserInput } from "@/lib/geminiTeaserGeneration";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: TeaserInput;
  try {
    body = (await req.json()) as TeaserInput;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const gen = await generateGeminiTeaser(body, userId + (body.originAirport ?? ""));

  if (gen.source === "gemini") {
    return NextResponse.json({
      source: "gemini" as const,
      geminiTeaser: gen.geminiTeaser,
      hidden_data: gen.hidden_data,
    });
  }

  if (gen.source === "mock") {
    return NextResponse.json({
      source: "mock" as const,
      geminiTeaser: gen.geminiTeaser,
      hidden_data: gen.hidden_data,
    });
  }

  return NextResponse.json({
    source: "mock_fallback" as const,
    error: gen.error,
    geminiTeaser: gen.geminiTeaser,
    hidden_data: gen.hidden_data,
  });
}
