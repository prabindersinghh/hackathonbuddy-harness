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
  ] as { title: string; rows: { h: Hackathon; note: string }[] }[]).map((p) => ({ title: p.title, rows: p.rows.map((r) => ({ name: r.h.title, note: r.note, url: link(r.h), h: r.h as Hackathon | undefined })) }))
    .concat([{ title: "Explorer also found these. Check them yourself", rows: (o.found ?? []).slice(0, 8).map((f) => ({ name: f.title, note: new URL(f.url).hostname, url: f.url, h: undefined })) }]).filter((p) => p.rows.length);
  if (!parts.length) return null;
  const extra = fresh.length - 8, more = extra > 0 ? `${extra} more ${o.first ? "" : "new ones "}match. ${o.stop ? `See them all: ${site()}` : "Narrow your filters in harness.config.json to see fewer, better ones."}` : "";
  const subject = o.first && fresh.length ? `${fresh.length} open hackathon${fresh.length === 1 ? " fits" : "s fit"} you` : fresh.length ? `${fresh.length} new hackathon${fresh.length === 1 ? "" : "s"} for you${due.length ? `, ${due.length} deadline${due.length === 1 ? "" : "s"} this week` : ""}` : due.length ? `${due.length} hackathon deadline${due.length === 1 ? "" : "s"} this week` : `${closing.length || best.length || (o.found ?? []).length} hackathons worth a look`;
  const hello = `Good to see you, ${me.name.split(" ")[0]}. Here is your hackathon email for ${day(new Date(now).toISOString())}.`;
  const foot = "Always check dates and rules on the official page.";
  return {
    subject,
    text: [hello, o.summary, ...parts.map((p) => `${p.title}\n\n${p.rows.map((r) => `${r.name}\n${r.note}\n${r.url}`).join("\n\n")}`), more, foot, o.stop && `Change the time or filters: ${site()}/settings\nStop these emails: ${o.stop}`].filter(Boolean).join("\n\n\n"),
    html: briefHtml({ subject, hello, summary: o.summary, parts, more, extra, stop: o.stop, foot, now, interests: me.prefs.themes, stats: { fresh: fresh.length, closing: fit.filter((h) => left(h) < 7 * DAY).length, prize: fit.reduce((t, h) => t + (h.prizeInr ?? 0), 0), open: fit.length }, first: !!o.first }),
  };
}

type Row = { name: string; note: string; url: string; h?: Hackathon };
const C = { ink: "#0c1526", muted: "#5a6781", line: "#e3ebf5", blue: "#0b63c9", soft: "#eef5fd", lime: "#d4fb53", red: "#d6283b", green: "#0f7a3e" };
const chip = (t: string, bg: string, fg: string) => `<span style="display:inline-block;background:${bg};color:${fg};font-size:12px;font-weight:bold;line-height:1;padding:6px 9px;border-radius:999px;margin:0 6px 6px 0;white-space:nowrap">${esc(t)}</span>`;
const daysLeft = (h: Hackathon, now: number) => {
  if (!h.regClose) return null;
  const d = Math.ceil((+new Date(h.regClose) - now) / DAY);
  return d <= 0 ? "Closes today" : d === 1 ? "1 day left" : `${d} days left`;
};
const chips = (h: Hackathon, now: number) => {
  const left = daysLeft(h, now), soon = !!h.regClose && +new Date(h.regClose) - now < 3 * DAY;
  return [
    left && chip(left, soon ? "#fde8eb" : C.soft, soon ? C.red : C.blue),
    h.prizeInr ? chip(inr(h.prizeInr), "#e6f6ec", C.green) : h.prizeNote ? chip(h.prizeNote.slice(0, 28), "#e6f6ec", C.green) : "",
    chip(h.mode === "online" ? "Online" : h.mode === "hybrid" ? "Online + in person" : h.city ? h.city : "In person", "#f1f3f7", C.muted),
    h.beginner ? chip("Beginner friendly", "#f3ecff", "#6b2fc9") : "",
    h.internship ? chip("Internship / PPI", "#fff4dd", "#8a5a00") : "",
  ].filter(Boolean).join("");
};
const scorePill = (n: number) => `<div style="display:inline-block;min-width:46px;text-align:center;border-radius:12px;padding:7px 6px;background:${n >= 70 ? C.lime : C.soft};color:${C.ink}"><div style="font-size:18px;font-weight:bold;line-height:1">${n}</div><div style="font-size:10px;color:${C.muted};padding-top:2px">of 100</div></div>`;
const button = (url: string, t: string, dark = true) => `<a href="${esc(url)}" style="display:inline-block;background:${dark ? C.blue : "#ffffff"};color:${dark ? "#ffffff" : C.blue};border:1px solid ${C.blue};font-size:14px;font-weight:bold;text-decoration:none;padding:11px 18px;border-radius:999px">${esc(t)}</a>`;

/** The email itself: a top pick with why it fits, quick numbers, then each hackathon as a small card. Tables and inline styles only, so it looks right in Gmail and Outlook. */
function briefHtml(b: { subject: string; hello: string; summary?: string; parts: { title: string; rows: Row[] }[]; more: string; extra: number; stop?: string; foot: string; now: number; interests: string[]; stats: { fresh: number; closing: number; prize: number; open: number }; first: boolean }) {
  const worth = (h: Hackathon) => worthIt(h, { interests: b.interests }, b.now);
  const pool = b.parts.filter((p) => !p.title.startsWith("Your deadlines") && !p.title.startsWith("Explorer")).flatMap((p) => p.rows).filter((r) => r.h);
  const top = pool.map((r) => ({ r, w: worth(r.h!) })).sort((x, y) => y.w.score - x.w.score)[0];
  const why = top ? top.w.reasons.filter((x) => x.good).slice(0, 3).map((x) => x.text) : [];
  const stat = (n: string, t: string) => `<td width="33%" style="padding:12px 8px;text-align:center"><div style="font-size:22px;font-weight:bold;color:#ffffff;line-height:1.1">${esc(n)}</div><div style="font-size:12px;color:#cfe3ff;padding-top:4px">${esc(t)}</div></td>`;
  const card = (r: Row) => {
    if (!r.h) return `<tr><td style="padding:12px 26px;border-top:1px solid ${C.line}"><a href="${esc(r.url)}" style="color:${C.blue};font-size:15px;font-weight:bold;text-decoration:none">${esc(r.name)}</a><div style="font-size:13px;color:${C.muted};padding-top:3px">${esc(r.note)}</div></td></tr>`;
    const w = worth(r.h);
    return `<tr><td style="padding:14px 26px;border-top:1px solid ${C.line}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td valign="top"><a href="${esc(r.url)}" style="color:${C.ink};font-size:16px;font-weight:bold;line-height:1.35;text-decoration:none">${esc(r.name)}</a>${r.h.organiser ? `<div style="font-size:13px;color:${C.muted};padding:3px 0 8px">${esc(r.h.organiser)}</div>` : `<div style="height:8px"></div>`}<div>${chips(r.h, b.now)}</div>${/^(Register|Ends) by/.test(r.note) ? `<div style="font-size:13px;color:${C.red};font-weight:bold">${esc(r.note)}</div>` : ""}<a href="${esc(r.url)}" style="font-size:13px;font-weight:bold;color:${C.blue};text-decoration:none">See details and register &rarr;</a></td>
<td valign="top" align="right" width="60" style="padding-left:12px">${scorePill(w.score)}</td></tr></table></td></tr>`;
  };
  return `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#eef3fa;font-family:Arial,Helvetica,sans-serif;color:${C.ink}">
<div style="display:none;max-height:0;overflow:hidden">${esc(top ? `Top pick: ${top.r.name}. ${b.stats.closing} closing this week.` : b.subject)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:${C.blue};background-image:linear-gradient(150deg,#1a7ae6,#0b4fa6);color:#ffffff;padding:24px 26px 6px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:15px;font-weight:bold">HackathonBuddy</td><td align="right" style="font-size:13px;color:#cfe3ff">${esc(day(new Date(b.now).toISOString()))}</td></tr></table>
<div style="font-size:26px;line-height:1.25;font-weight:bold;padding:16px 0 14px">${esc(b.subject)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:rgba(255,255,255,.12);border-radius:14px"><tr>${stat(String(b.first ? b.stats.open : b.stats.fresh), b.first ? "open for you" : "new for you")}${stat(String(b.stats.closing), "close this week")}${stat(b.stats.prize ? inr(b.stats.prize) : "-", "in prizes")}</tr></table>
<div style="height:20px"></div></td></tr>
<tr><td style="padding:22px 26px 4px;font-size:16px;line-height:1.5">${esc(b.hello)}</td></tr>
${b.summary ? `<tr><td style="padding:14px 26px 0"><div style="background:${C.soft};border-left:4px solid ${C.blue};border-radius:12px;padding:14px 16px;font-size:15px;line-height:1.55"><div style="font-size:12px;font-weight:bold;color:${C.blue};padding-bottom:4px">Your summary, from your AI</div>${esc(b.summary)}</div></td></tr>` : ""}
${top ? `<tr><td style="padding:16px 26px 6px"><div style="border:2px solid ${C.ink};border-radius:16px;padding:18px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td valign="top"><span style="display:inline-block;background:${C.lime};color:${C.ink};font-size:12px;font-weight:bold;padding:5px 10px;border-radius:999px">&#9733; Today's top pick</span>
<div style="font-size:20px;font-weight:bold;line-height:1.3;padding:10px 0 8px"><a href="${esc(top.r.url)}" style="color:${C.ink};text-decoration:none">${esc(top.r.name)}</a></div></td><td valign="top" align="right" width="60" style="padding-left:12px">${scorePill(top.w.score)}</td></tr></table>
<div>${chips(top.r.h!, b.now)}</div>
${why.length ? `<div style="font-size:13px;font-weight:bold;color:${C.muted};padding:8px 0 4px">Why it's worth your time</div>${why.map((t) => `<div style="font-size:14px;line-height:1.5;padding:2px 0">&#10003;&nbsp; ${esc(t)}</div>`).join("")}` : ""}
<div style="padding-top:14px">${button(top.r.url, "See details and register")}</div></div></td></tr>` : ""}
${b.parts.map((p) => ({ ...p, rows: p.rows.filter((r) => r !== top?.r) })).filter((p) => p.rows.length).map((p) => `<tr><td style="padding:22px 26px 10px;font-size:18px;font-weight:bold">${esc(p.title)}</td></tr>${p.rows.map(card).join("")}`).join("\n")}
${b.more ? `<tr><td style="padding:18px 26px 0" align="center">${b.stop ? button(site() + "/dashboard", `See all ${b.extra} more`, false) : `<span style="font-size:14px">${esc(b.more)}</span>`}</td></tr>` : ""}
<tr><td style="padding:22px 26px 0"><div style="background:${C.soft};border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.5;color:${C.muted}"><b style="color:${C.ink}">How the score works:</b> out of 100, from the prize, your odds, time left, how trustworthy the organiser is, and how well it fits your skills.</div></td></tr>
<tr><td style="padding:20px 26px 28px;font-size:12px;line-height:1.6;color:${C.muted}">${esc(b.foot)}${b.stop ? `<br><a href="${esc(site())}/settings" style="color:${C.muted}">Change the time or filters</a> &middot; <a href="${esc(b.stop)}" style="color:${C.muted}">Stop these emails</a>` : ""}</td></tr></table></td></tr></table></body></html>`;
}
