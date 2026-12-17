import "server-only";
import { env } from "@/lib/env";

// Google Cloud Translation (Basic, v2). The first 500,000 characters a month are free.
// Only used by the admin "Translate from Hebrew" button, never by customers.

export const TRANSLATE_TARGETS = ["en", "es", "ru"] as const;
export type TranslateTarget = (typeof TRANSLATE_TARGETS)[number];

export class TranslateError extends Error {
  constructor(public code: "NOT_CONFIGURED" | "FAILED", message?: string) {
    super(message ?? code);
  }
}

export function translationAvailable(): boolean {
  return !!env().GOOGLE_TRANSLATE_API_KEY;
}

/** Translates several Hebrew texts into one target language, keeping their order. */
export async function translateFromHebrew(texts: string[], target: TranslateTarget): Promise<string[]> {
  const key = env().GOOGLE_TRANSLATE_API_KEY;
  if (!key) throw new TranslateError("NOT_CONFIGURED");
  const nonEmpty = texts.map((t, i) => [t.trim(), i] as const).filter(([t]) => t);
  const out = texts.map(() => "");
  if (!nonEmpty.length) return out;

  const res = await fetch("https://translation.googleapis.com/language/translate/v2", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
    // format "text" keeps line breaks and doesn't HTML-escape quotes
    body: JSON.stringify({ q: nonEmpty.map(([t]) => t), source: "he", target, format: "text" }),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new TranslateError("FAILED", `Google Translate ${res.status}: ${body.slice(0, 300)}`);
  }
  const json = (await res.json()) as { data?: { translations?: { translatedText?: string }[] } };
  const list = json.data?.translations ?? [];
  nonEmpty.forEach(([, i], n) => (out[i] = list[n]?.translatedText ?? ""));
  return out;
}
