import type { Locale, Msg } from "./messages";
import { messages } from "./messages";

function isMsg(x: unknown): x is Msg {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function lookup(obj: Msg, path: string): string | undefined {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    if (!isMsg(cur)) return undefined;
    cur = (cur as Msg)[p];
  }
  return typeof cur === "string" ? cur : undefined;
}

export function getMessage(
  locale: Locale,
  path: string,
  vars?: Record<string, string>,
): string {
  let raw =
    lookup(messages[locale], path) ??
    lookup(messages.en, path) ??
    path;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      raw = raw.split(`{{${k}}}`).join(v);
    }
  }
  return raw;
}
