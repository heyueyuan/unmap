/**
 * Gemini REST (v1beta) — works in Convex actions without the Node SDK.
 * @see https://ai.google.dev/api/rest/v1beta/models/generateContent
 */

const BASE = "https://generativelanguage.googleapis.com/v1beta";

function normalizeModel(model: string): string {
  return model.replace(/^models\//, "");
}

export async function geminiGenerateJson(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userText: string;
}): Promise<string> {
  const m = normalizeModel(params.model);
  const url = `${BASE}/models/${m}:generateContent?key=${encodeURIComponent(params.apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: params.systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: params.userText }] }],
      generationConfig: {
        temperature: 0.65,
        responseMimeType: "application/json",
      },
    }),
  });
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`Gemini generateContent ${res.status}: ${raw.slice(0, 500)}`);
  }
  const j = JSON.parse(raw) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text?.trim()) throw new Error("Empty Gemini response body");
  return text.trim();
}

/** Submit async batch job (lower $); poll Operation until done. */
export async function geminiBatchGenerateContent(params: {
  apiKey: string;
  model: string;
  displayName: string;
  /** Each entry keyed for response routing (use tripId string). */
  entries: Array<{ key: string; systemInstruction: string; userText: string }>;
}): Promise<{ name: string }> {
  const m = normalizeModel(params.model);
  const url = `${BASE}/models/${m}:batchGenerateContent?key=${encodeURIComponent(params.apiKey)}`;
  const requests = params.entries.map((e) => ({
    metadata: { key: e.key },
    request: {
      systemInstruction: { parts: [{ text: e.systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: e.userText }] }],
      generationConfig: {
        temperature: 0.65,
        responseMimeType: "application/json",
      },
    },
  }));
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      batch: {
        display_name: params.displayName,
        input_config: {
          requests: { requests },
        },
      },
    }),
  });
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`Gemini batchGenerateContent ${res.status}: ${raw.slice(0, 800)}`);
  }
  const j = JSON.parse(raw) as { name?: string };
  if (!j.name) throw new Error("Batch response missing operation name");
  return { name: j.name };
}

/** Poll long-running Operation (batch or other). */
export async function geminiGetOperation(
  apiKey: string,
  operationResourceName: string,
): Promise<{
  done: boolean;
  error?: { message?: string };
  response?: unknown;
}> {
  const path = operationResourceName.replace(/^\/+/, "");
  const url = `${BASE}/${path}?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`Gemini getOperation ${res.status}: ${raw.slice(0, 500)}`);
  }
  return JSON.parse(raw) as {
    done: boolean;
    error?: { message?: string };
    response?: unknown;
  };
}
