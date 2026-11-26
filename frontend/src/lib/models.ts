// Known Claude models. Each lists the context windows it offers (some support a 1M-token
// window in addition to the standard 200K) and whether a reasoning-effort setting applies.
// Pick "Custom…" in Settings to type any other model id manually.

import type { AiEffort } from "../types";

export interface ModelInfo {
  id: string;
  label: string;
  contexts: number[]; // available context windows (tokens); first is the default
  maxOutput: number; // max output tokens
}

export const MODELS: ModelInfo[] = [
  { id: "claude-opus-4-8", label: "Opus 4.8", contexts: [200_000], maxOutput: 64_000 },
  { id: "claude-sonnet-4-6", label: "Sonnet 4.6", contexts: [200_000, 1_000_000], maxOutput: 64_000 },
  { id: "claude-haiku-4-5-20251001", label: "Haiku 4.5", contexts: [200_000], maxOutput: 32_000 },
];

// Custom / unknown models: offer both windows so a user can opt into 1M if their model supports it.
const CUSTOM_CONTEXTS = [200_000, 1_000_000];

// The Claude CLI's reasoning-effort tiers (`--effort`). Applies in CLI mode.
export const EFFORTS: { value: AiEffort; label: string; hint: string }[] = [
  { value: "low", label: "Low", hint: "Fastest, least reasoning." },
  { value: "medium", label: "Medium", hint: "Balanced reasoning." },
  { value: "high", label: "High", hint: "More thorough reasoning." },
  { value: "xhigh", label: "xHigh", hint: "Extra reasoning — slower." },
  { value: "max", label: "Max", hint: "Maximum reasoning — slowest." },
];

export function findModel(id: string): ModelInfo | undefined {
  return MODELS.find((m) => m.id === id);
}

// Context windows available for a model id (known models use their list; custom offers both).
export function contextsFor(id: string): number[] {
  return findModel(id)?.contexts ?? CUSTOM_CONTEXTS;
}

export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${n / 1_000_000}M`;
  return n >= 1000 ? `${Math.round(n / 1000)}K` : String(n);
}
