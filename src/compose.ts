import { matches, worthIt } from "./score";
import { canEnter, DAY, status } from "./status";
import { day, dayTime, inr, until } from "./format";
import type { Hackathon, Prefs } from "./types";

const site = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export type Brief = { subject: string; text: string; html: string };
type Person = { name: string; prefs: Prefs };
export type Tracked = { hackathon_id: string; stage: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const line = (h: Hackathon) => [h.prizeInr ? inr(h.prizeInr) : h.prizeNote, h.organiser, h.mode === "online" ? "Online" : h.city ? (h.organiser?.toLowerCase().includes(h.city.toLowerCase()) ? null : h.city) : h.mode === "offline" ? "In person" : h.mode === "hybrid" ? "Hybrid" : null, h.regClose && `register by ${day(h.regClose)}`].filter(Boolean).join(", ");

/** One person's morning email: what is new for them, what is about to close, and their own deadlines. Null when there is nothing worth sending. */
export function composeBrief(me: Person, all: Hackathon[], tracked: Tracked[], since: number, o: { now?: number; link?: (h: Hackathon) => string; stop?: string; first?: boolean; /** A short summary written by the reader's own AI. */ summary?: string; /** Pages a wider web search found, which nobody has checked. */ found?: { url: string; title: string }[] } = {}): Brief | null {
  const now = o.now ?? Date.now(), link = o.link ?? ((h: Hackathon) => `${site()}/h/${h.slug}`), mine = new Map(tracked.map((t) => [t.hackathon_id, t.stage]));
  const rank = (l: Hackathon[]) => l.map((h) => ({ h, s: worthIt(h, { interests: me.prefs.themes }, now).score })).sort((a, b) => b.s - a.s).map((x) => x.h);
  const fit = all.filter((h) => canEnter(status(h, now)) && h.kind === "hackathon" && !h.oneCollege && !mine.has(h.id) && matches(h, me.prefs));
  const fresh = rank(fit.filter((h) => +new Date(h.firstSeenAt) > since)), left = (h: Hackathon) => (h.regClose ? +new Date(h.regClose) - now : Infinity);
  const closing = rank(fit.filter((h) => !fresh.includes(h) && left(h) < 3 * DAY)).slice(0, 5);
  const due = all.flatMap((h) => { const s = mine.get(h.id), at = !s || s === "out" ? null : s === "saved" ? h.regClose : h.endsAt; return at && +new Date(at) > now && +new Date(at) - now < 7 * DAY ? [{ h, at, what: s === "saved" ? "Register" : "Ends" }] : []; }).sort((a, b) => a.at.localeCompare(b.at));
  const best = fresh.length ? [] : rank(fit.filter((h) => !closing.includes(h))).slice(0, 3);
  const parts = ([
    { title: "Your deadlines", rows: due.map((d) => ({ h: d.h, note: `${d.what} by ${dayTime(d.at)}, ${until(d.at, now)} left` })) },
    { title: o.first ? "The best for you" : "New for you", rows: fresh.slice(0, 8).map((h) => ({ h, note: line(h) })) },
    { title: "Closing in the next three days", rows: closing.map((h) => ({ h, note: line(h) })) },
    { title: "No new ones today. The best still open", rows: best.map((h) => ({ h, note: line(h) })) },
  ] as { title: string; rows: { h: Hackathon; note: string }[] }[]).map((p) => ({ title: p.title, rows: p.rows.map((r) => ({ name: r.h.title, note: r.note, url: link(r.h) })) }))
    .concat([{ title: "Explorer also found these. Check them yourself", rows: (o.found ?? []).slice(0, 8).map((f) => ({ name: f.title, note: new URL(f.url).hostname, url: f.url })) }]).filter((p) => p.rows.length);
  if (!parts.length) return null;
  const extra = fresh.length - 8, more = extra > 0 ? `${extra} more ${o.first ? "" : "new ones "}match. ${o.stop ? `See them all: ${site()}` : "Narrow your filters in harness.config.json to see fewer, better ones."}` : "";
  const subject = o.first && fresh.length ? `${fresh.length} open hackathon${fresh.length === 1 ? " fits" : "s fit"} you` : fresh.length ? `${fresh.length} new hackathon${fresh.length === 1 ? "" : "s"} for you${due.length ? `, ${due.length} deadline${due.length === 1 ? "" : "s"} this week` : ""}` : due.length ? `${due.length} hackathon deadline${due.length === 1 ? "" : "s"} this week` : `${closing.length || best.length || (o.found ?? []).length} hackathons worth a look`;
  const hello = `Good to see you, ${me.name.split(" ")[0]}. Here is your hackathon email for ${day(new Date(now).toISOString())}.`;
  const foot = "Always check dates and rules on the official page.";
  return {
    subject,
    text: [hello, o.summary, ...parts.map((p) => `${p.title}\n\n${p.rows.map((r) => `${r.name}\n${r.note}\n${r.url}`).join("\n\n")}`), more, foot, o.stop && `Change the time or filters: ${site()}/settings\nStop these emails: ${o.stop}`].filter(Boolean).join("\n\n\n"),
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#eef5fd;font-family:Arial,Helvetica,sans-serif;color:#0c1526"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:18px;overflow:hidden">
<tr><td style="background:#0b63c9;color:#fff;padding:26px 26px 24px"><div style="font-size:15px;font-weight:bold">HackathonBuddy</div><div style="font-size:25px;line-height:1.25;font-weight:bold;padding-top:16px">${esc(subject)}</div></td></tr>
<tr><td style="padding:22px 26px 4px;font-size:16px;line-height:1.5">${esc(hello)}</td></tr>
${o.summary ? `<tr><td style="padding:14px 26px 0"><div style="background:#eef5fd;border-radius:12px;padding:14px 16px;font-size:15px;line-height:1.55"><div style="font-size:12px;font-weight:bold;color:#0b63c9;padding-bottom:4px">Your summary</div>${esc(o.summary)}</div></td></tr>` : ""}
${parts.map((p) => `<tr><td style="padding:20px 26px 2px;font-size:18px;font-weight:bold">${esc(p.title)}</td></tr>${p.rows.map((r) => `<tr><td style="padding:12px 26px;border-bottom:1px solid #d9e4f1"><a href="${esc(r.url)}" style="color:#0b63c9;font-size:16px;font-weight:bold;text-decoration:none">${esc(r.name)}</a><div style="font-size:14px;line-height:1.5;color:#4a5872;padding-top:3px">${esc(r.note)}</div></td></tr>`).join("")}`).join("\n")}
${more ? `<tr><td style="padding:16px 26px 0;font-size:15px">${o.stop ? `<a href="${esc(site())}" style="color:#0b63c9">See ${extra} more</a>` : esc(more)}</td></tr>` : ""}
<tr><td style="padding:24px 26px 28px;font-size:13px;line-height:1.6;color:#4a5872">${foot}${o.stop ? `<br><a href="${esc(site())}/settings" style="color:#4a5872">Change the time or filters</a> or <a href="${esc(o.stop)}" style="color:#4a5872">stop these emails</a>` : ""}</td></tr></table></td></tr></table></body></html>`,
  };
}
