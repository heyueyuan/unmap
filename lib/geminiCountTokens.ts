/**
 * Gemini **CountTokens** (REST v1beta) — estimate billable tokens before calling `generateContent`.
 * Same API key as `GEMINI_API_KEY`; does not consume generation quota the same way as a full request.
 *
 * @see https://ai.google.dev/api/rest/v1beta/models/countTokens
 */

const BASE = "https://generativelanguage.googleapis.com/v1beta";

function normalizeModel(model: string): string {
  return model.replace(/^models\//, "");
}

export type GeminiCountTokensResult = {
  /** Total tokens for the request as counted by the server (prompt side). */
  totalTokens: number;
  /** Present when cached content is involved. */
  cachedContentTokenCount?: number;
};

/**
 * Calls `models/{model}:countTokens` with the same shape as a generateContent call
 * (system instruction + user text).
 */
export async function geminiCountTokens(params: {
  apiKey: string;
  /** e.g. `gemini-3.1-flash-preview` (same as `GEMINI_MODEL`). */
  model: string;
  systemInstruction?: string;
  userText: string;
}): Promise<GeminiCountTokensResult> {
  const m = normalizeModel(params.model);
  const url = `${BASE}/models/${m}:countTokens?key=${encodeURIComponent(params.apiKey)}`;
  const body: Record<string, unknown> = {
    contents: [{ role: "user", parts: [{ text: params.userText }] }],
  };
  if (params.systemInstruction?.trim()) {
    body.systemInstruction = { parts: [{ text: params.systemInstruction }] };
  }
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`Gemini countTokens ${res.status}: ${raw.slice(0, 500)}`);
  }
  const j = JSON.parse(raw) as {
    totalTokens?: number;
    totalBillableCharacters?: number;
    cachedContentTokenCount?: number;
  };
  if (typeof j.totalTokens !== "number") {
    throw new Error("countTokens response missing totalTokens");
  }
  return {
    totalTokens: j.totalTokens,
    cachedContentTokenCount: j.cachedContentTokenCount,
  };
}

/** Optional: read usage from a `generateContent` JSON body (actual billed usage after generation). */
export function usageMetadataFromGenerateContentBody(parsed: unknown): {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
} | undefined {
  const u = (parsed as { usageMetadata?: Record<string, number> }).usageMetadata;
  if (!u || typeof u !== "object") return undefined;
  return {
    promptTokenCount: u.promptTokenCount,
    candidatesTokenCount: u.candidatesTokenCount,
    totalTokenCount: u.totalTokenCount,
  };
}
