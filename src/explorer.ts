import { z } from "zod";
import type { Config } from "./config";
import { askApp, askOpenAi, jsonIn, type Tokens } from "./providers";
import type { Found, Store } from "./store";

export class LimitError extends Error {}
const day = (now: number) => new Date(now + 5.5 * 36e5).toISOString().slice(0, 10); // The day in India

/** Runs one piece of AI work inside the limits. It reserves the largest likely size first and corrects it afterwards. */
export async function metered<T extends Tokens>(s: Store, ai: Config["ai"], most: number, work: () => Promise<T>, now = Date.now()): Promise<T> {
  const d = day(now), u = s.data.ai;
  if (u.day !== d) s.data.ai = { day: d, today: 0, month: u.day.slice(0, 7) === d.slice(0, 7) ? u.month : 0 };
  if (s.data.ai.month + most > ai.monthlyTokens) throw new LimitError("The monthly AI limit is reached. It starts again on the 1st.");
  if (s.data.ai.today + most > ai.dailyTokens) throw new LimitError("Today's AI limit is reached. It starts again at midnight.");
  const add = (n: number) => { s.data.ai.today = Math.max(0, s.data.ai.today + n); s.data.ai.month = Math.max(0, s.data.ai.month + n); s.save(); };
  add(most);
  let spent = most; // Kept when a call fails without saying what it used, because it may still have been charged.
  try { const r = await work(); spent = r.inputTokens + r.outputTokens; return r; }
  catch (e) { if (e && typeof e === "object" && "spent" in e) spent = Number(e.spent); throw e; }
  finally { add(spent - most); }
}

const NOT = /(^|\.)(linkedin|instagram|facebook|x|twitter|youtube|reddit|medium|quora|wikipedia|telegram|pinterest|github)\.(com|org|co|me)$/i, LIST = /\b(top|best|list of|upcoming hackathons|how to|guide|tips|\d+ (best|top|upcoming))\b/i;
export function worthReading(f: Found): boolean { try { const u = new URL(f.url); return u.protocol === "https:" && !NOT.test(u.hostname) && !LIST.test(f.title) && /hack|buildathon|ideathon|innovation challenge/i.test(`${f.title} ${f.url}`); } catch { return false; } }
const Links = z.object({ results: z.array(z.object({ url: z.string(), title: z.string() })) });

/** Searches the web once a day for what you like, with your own AI. */
export async function explore(s: Store, c: Config, now = Date.now()): Promise<Found[]> {
  // Ollama has no web search of its own, so it only writes the summary.
  if (c.ai.use === "none" || c.ai.use === "ollama" || (s.data.lastSearch && now - +new Date(s.data.lastSearch) < 20 * 36e5)) return [];
  const when = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(now + 20 * 864e5));
  const asks = [...c.themes.slice(0, 2).map((t) => `${t} hackathon ${when} registration open`), ...c.cities.slice(0, 2).map((x) => `hackathon in ${x} ${when} register`), `hackathon ${when} India registration open`, `company hackathon ${when} students register`, `global online hackathon ${when} register`].slice(0, 5);
  const ask = (l: string[]) => `Search the web for each of these, one search each:\n${l.map((x) => `- ${x}`).join("\n")}`, use = c.ai.use, all: Found[] = [];
  if (use === "claude-app" || use === "codex-app") {
    const r = await metered(s, c.ai, 60_000, () => askApp(use, `${ask(asks)}\n\nThen answer with one JSON object and nothing else: {"results":[{"url":"","title":""}]}. List only pages that announce one hackathon, with addresses copied exactly from the search results.`, { web: true }), now);
    all.push(...Links.parse(jsonIn(r.text)).results);
  } else for (const x of asks) try {
    all.push(...(await metered(s, c.ai, 22_000, async () => {
      if (use === "openai-key") { const a = await askOpenAi({ prompt: ask([x]), web: true, maxTokens: 1500 }); return { ...a, found: a.urls }; }
      const { default: Anthropic } = await import("@anthropic-ai/sdk"), m = await new Anthropic({ timeout: 120_000 }).messages.create({ model: process.env.CLAUDE_MODEL ?? "claude-haiku-5-5", max_tokens: 1024, tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 1 }], messages: [{ role: "user", content: ask([x]) }] });
      return { inputTokens: m.usage.input_tokens, outputTokens: m.usage.output_tokens, found: m.content.flatMap((b) => (b.type === "web_search_tool_result" && Array.isArray(b.content) ? b.content.map((y) => ({ url: y.url, title: y.title })) : [])) };
    }, now)).found);
  } catch (e) { if (e instanceof LimitError) break; throw e; }
  const seen = new Set(s.data.found.map((f) => f.url)), fresh = [...new Map(all.filter(worthReading).map((f) => [f.url, f])).values()].filter((f) => !seen.has(f.url)).slice(0, 15);
  s.data.found = [...fresh, ...s.data.found].slice(0, 60); s.data.lastSearch = new Date(now).toISOString(); s.save();
  return fresh;
}
