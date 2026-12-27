import type { Hackathon, Status } from "./types";

export const HOUR = 36e5, DAY = 864e5;
type Dates = Pick<Hackathon, "regOpen" | "regClose" | "startsAt" | "endsAt">;

export function status(h: Dates, now = Date.now()): Status {
  const t = (s: string | null) => (s ? +new Date(s) : null);
  const ro = t(h.regOpen), rc = t(h.regClose), st = t(h.startsAt), en = t(h.endsAt);
  if (en !== null && en < now) return "ended";
  if (ro !== null && ro > now) return "soon";
  const closes = rc ?? st;
  if (closes === null) return "open";
  if (closes > now) return closes - now <= 48 * HOUR ? "closing" : "open";
  // With no end date, call it over ten days after the last date we know.
  return en === null && Math.max(closes, st ?? 0) + 10 * DAY < now ? "ended" : "ongoing";
}
export const canEnter = (s: Status) => s === "soon" || s === "open" || s === "closing";
export const STATUS_LABEL: Record<Status, string> = { soon: "Opens soon", open: "Open", closing: "Closes in 48 hours", ongoing: "Under way", ended: "Ended" };
/** Lives here, not in a client file: a server page that imports a value from a client file gets a reference, not the value. */
export const STAGE_NAMES: [string, string][] = [["saved", "Saved"], ["applied", "Registered"], ["shortlisted", "Shortlisted"], ["finalist", "Finalist"], ["won", "Won"], ["out", "Not going ahead"]];
