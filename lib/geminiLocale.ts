/** Matches site i18n — drives AI output language for Gemini prompts. */
export type ContentLocale = "zh" | "en";

export function parseContentLocale(value: unknown): ContentLocale {
  return value === "en" ? "en" : "zh";
}

/**
 * Append to system prompts so JSON string values / markdown match the UI language.
 * JSON keys and IATA codes stay Latin where required.
 */
export function aiOutputLanguageInstruction(locale: ContentLocale): string {
  if (locale === "zh") {
    return `

Language (critical): The user interface is in Simplified Chinese (简体中文). Every narrative string you output — including inside JSON string values and any Markdown — must be written in natural Simplified Chinese. Do not use English for user-visible prose. Keep technical tokens (IATA codes, ISO dates, JSON key names) in their standard Latin form when required by the schema.`;
  }
  return `

Language: Write all user-facing narrative text in English. Keep technical tokens (IATA codes, ISO dates, JSON key names) as required by the schema.`;
}
