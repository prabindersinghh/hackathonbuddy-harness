import type { Hackathon, Prefs } from "./types";
import { DAY } from "./status";
import { inr } from "./format";

export type Worth = { score: number; reasons: { text: string; good: boolean }[] };

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/**
 * "Worth it", 0 to 100: prize 35, odds 25, time left 15, trust 15, fit 10.
 * Rules, not a model, so every point can be explained. Unknown facts score low-middle and are named.
 */
export function worthIt(
  h: Pick<Hackathon, "prizeInr" | "prizeNote" | "registrations" | "regOpen" | "regClose" | "startsAt" | "organiser" | "links" | "judgingCriteria" | "entryFee" | "themes">,
  me: { interests?: string[] } | null = null, now = Date.now(),
): Worth {
  const reasons: Worth["reasons"] = [];
  const say = (text: string, good: boolean) => reasons.push({ text, good });

  // ₹5k scores near 0, ₹10 lakh near 1.
  let prize = 0.35;
  if (h.prizeInr) { prize = clamp(Math.log10(h.prizeInr / 5000) / 2.3); say(`${inr(h.prizeInr)} in cash prizes`, prize >= 0.4); }
  else if (h.prizeNote) { prize = 0.6; say(`${h.prizeNote} in prizes`, true); }
  else say("Prize amount not listed", false);

  let odds = 0.4;
  const opened = h.regOpen ? (now - +new Date(h.regOpen)) / DAY : null;
  if (h.registrations !== null && (opened === null || opened > 3)) {
    odds = clamp(1 - Math.log10(Math.max(h.registrations, 20) / 20) / 2.7);
    say(h.registrations === 0 ? "Nobody has registered yet, so your odds are good" : `${h.registrations.toLocaleString("en-IN")} registered so far`, odds >= 0.5);
  } else if (h.registrations !== null) say("Just opened, so the field size is unknown", true);

  let time = 0.4;
  const by = h.regClose ?? h.startsAt;
  if (by) {
    const d = (+new Date(by) - now) / DAY;
    time = clamp(d / 10);
    if (d < 3 && d > 0) say("Little time left to prepare", false);
  }

  let trust = 0.2;
  if (/\b(iit|nit|iiit|bits|university|institute|college|iisc|government|ministry|google|microsoft|amazon|samsung|flipkart|adobe|nvidia|intel|ibm|meta)\b/i.test(h.organiser ?? "")) trust += 0.4;
  if (h.links.length > 1) { trust += 0.2; say(`Listed on ${h.links.length} platforms`, true); }
  if (h.judgingCriteria.length) { trust += 0.2; say("Publishes its judging criteria", true); }
  if (h.entryFee) { trust -= 0.2; say("Charges an entry fee", false); }

  let fit = 0.5;
  if (me?.interests?.length) {
    const hit = h.themes.filter((t) => me.interests!.includes(t));
    fit = hit.length ? 1 : h.themes.includes("Open innovation") ? 0.6 : 0.1;
    if (hit.length) say(`Matches your interest in ${hit.join(" and ")}`, true);
  }
  return { score: Math.round(35 * prize + 25 * odds + 15 * time + 15 * clamp(trust) + 10 * fit), reasons };
}

type Wants = Pick<Prefs, "themes" | "modes" | "cities" | "minPrizeInr" | "beginnerOnly" | "freeOnly"> & Partial<Pick<Prefs, "team" | "minDays" | "hideWomenOnly" | "internshipOnly" | "avoid">>;
export type Matchable = Pick<Hackathon, "title" | "organiser" | "themes" | "mode" | "city" | "prizeInr" | "beginner" | "entryFee" | "teamMin" | "teamMax" | "womenOnly" | "regClose"> & { internship?: boolean };
/** Whether an event passes every filter someone set. A fact the listing leaves out never rules it out, except a prize or a theme they asked for. */
export function matches(h: Matchable, p: Wants, now = Date.now()): boolean {
  if (p.themes.length && !h.themes.some((t) => p.themes.includes(t))) return false;
  if (p.modes.length && !(h.mode && p.modes.includes(h.mode))) return false;
  if (p.cities.length && h.mode !== "online" && !p.cities.some((c) => h.city?.toLowerCase().includes(c.toLowerCase()))) return false;
  if (p.minPrizeInr && (h.prizeInr ?? 0) < p.minPrizeInr) return false;
  if (p.beginnerOnly && !h.beginner) return false;
  if (p.freeOnly && h.entryFee) return false;
  if (p.team && ((h.teamMin ?? 1) > p.team || (h.teamMax ?? 99) < p.team)) return false;
  if (p.minDays && h.regClose && +new Date(h.regClose) - now < p.minDays * DAY) return false;
  if (p.hideWomenOnly && h.womenOnly) return false;
  if (p.internshipOnly && !h.internship) return false;
  if (p.avoid?.length) { const text = `${h.title} ${h.organiser ?? ""}`.toLowerCase(); if (p.avoid.some((w) => text.includes(w.toLowerCase()))) return false; }
  return true;
}
