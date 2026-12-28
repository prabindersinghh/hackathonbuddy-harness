import { readFileSync } from "node:fs";
import { z } from "zod";
import { THEMES } from "./types";

export const Config = z.strictObject({
  name: z.string().default("Friend"), themes: z.array(z.enum(THEMES as [string, ...string[]])).default([]), modes: z.array(z.enum(["online", "offline", "hybrid"])).default([]), cities: z.array(z.string()).default([]),
  minPrizeInr: z.number().min(0).default(0), beginnerOnly: z.boolean().default(false), freeOnly: z.boolean().default(false), team: z.number().int().min(0).max(10).default(0), minDays: z.number().int().min(0).default(0), hideWomenOnly: z.boolean().default(false), internshipOnly: z.boolean().default(false), avoid: z.array(z.string()).default([]),
  /** The hour, on this computer's clock, after which the daily email goes. */
  emailHour: z.number().int().min(0).max(23).default(8),
  ai: z.strictObject({ use: z.enum(["none", "claude-key", "openai-key", "claude-app", "codex-app", "ollama"]).default("none"), dailyTokens: z.number().int().min(0).default(120_000), monthlyTokens: z.number().int().min(0).default(1_500_000) }).prefault({}),
});
export type Config = z.infer<typeof Config>;
export function loadConfig(file = "config.json"): Config {
  const r = Config.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!r.success) throw new Error(`Fix ${file}:\n${z.prettifyError(r.error)}`);
  return r.data;
}
