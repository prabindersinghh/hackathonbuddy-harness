import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Hackathon } from "./types";

const HOUR = 36e5, CACHE = ".data/feed.json";
type Cache = { at: number; list: Hackathon[] };

/** The current list from HackathonBuddy, kept for an hour. If the site cannot be reached, the last list is used. */
export async function getHackathons(o: { fresh?: boolean; now?: number; get?: typeof fetch } = {}): Promise<Hackathon[]> {
  const now = o.now ?? Date.now(), old: Cache | null = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : null;
  if (old && !o.fresh && now - old.at < HOUR) return old.list;
  const key = process.env.HACKATHONBUDDY_KEY;
  if (!key) throw new Error("Add HACKATHONBUDDY_KEY to .env. Get it free at https://hackathonbuddy.com/key, or run npm run setup.");
  try {
    const r = await (o.get ?? fetch)(`${process.env.HACKATHONBUDDY_URL ?? "https://hackathonbuddy.com"}/api/feed`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30_000) });
    const j = (await r.json().catch(() => ({}))) as { error?: string; hackathons?: (Omit<Hackathon, "links"> & { listed?: number })[] };
    if (!r.ok || !Array.isArray(j.hackathons)) throw new Error(j.error ?? `The site answered ${r.status}`);
    const list = j.hackathons.map(({ listed = 1, ...h }) => ({ ...h, links: Array.from({ length: Math.max(1, listed) }, () => ({ url: h.url })) }));
    mkdirSync(".data", { recursive: true }); writeFileSync(CACHE, JSON.stringify({ at: now, list } satisfies Cache));
    return list;
  } catch (e) { if (!old) throw e; console.error(`Using the list from ${new Date(old.at).toLocaleString()}: ${(e as Error).message}`); return old.list; }
}
