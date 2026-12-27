import { createServer } from "node:http";
import { loadConfig, type Config } from "./config";
import { getHackathons } from "./feed";
import { day, inr, until } from "./format";
import { matches, worthIt } from "./score";
import { canEnter, STAGE_NAMES, status } from "./status";
import { Store } from "./store";
import type { Hackathon } from "./types";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), safe = (u: string) => (/^https?:\/\//.test(u) ? esc(u) : "#");
const about = (h: Hackathon) => [h.prizeInr ? inr(h.prizeInr) : h.prizeNote, h.mode === "online" ? "Online" : h.city, h.organiser, h.regClose && `closes ${day(h.regClose)}`].filter(Boolean).join(", ");

export function page(all: Hackathon[], s: Store, c: Config, now = Date.now()): string {
  const mine = Object.entries(s.data.tracked), fit = all.filter((h) => canEnter(status(h, now)) && !s.data.tracked[h.id] && matches(h, c, now)).map((h) => ({ h, w: worthIt(h, { interests: c.themes }, now) })).sort((a, b) => b.w.score - a.w.score);
  const form = (id: string, inner: string) => `<form method="post" action="/track"><input type="hidden" name="id" value="${esc(id)}">${inner}</form>`, ai = c.ai.dailyTokens ? Math.round((s.data.ai.today / c.ai.dailyTokens) * 100) : 0;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>HackathonBuddy tracker</title><style>
*{box-sizing:border-box;margin:0}body{font:16px/1.5 system-ui,sans-serif;color:#0c1526;max-width:960px;margin:0 auto;padding:36px 20px 80px}h1{font-size:34px;letter-spacing:-.03em}h2{font-size:21px;margin:40px 0 12px}a{color:inherit;font-weight:650;text-decoration:none}a:hover{text-decoration:underline}p,small{color:#4a5872}ul{list-style:none;padding:0}li{display:grid;grid-template-columns:1fr 56px auto;gap:16px;align-items:center;padding:14px 0;border-top:1px solid #d9e4f1}b.n{font-size:21px;text-align:right}button,select,input[name=notes]{font:inherit;min-height:38px;padding:4px 16px;border:1px solid #b9c9dd;border-radius:99px;background:#fff}button{cursor:pointer;font-weight:600}button:hover{border-color:#0c1526}form{display:flex;gap:8px;flex-wrap:wrap}.mine li{grid-template-columns:1fr auto}@media(max-width:640px){li,.mine li{grid-template-columns:1fr auto}li form{grid-column:1/-1}}</style>
<h1>Hello, ${esc(c.name)}</h1><p>${fit.length} open hackathons fit you.${c.ai.use === "none" ? "" : ` Your AI has used ${ai}% of today's limit.`} Change what you like in config.json.</p>
${mine.length ? `<h2>Yours</h2><ul class="mine">${mine.map(([id, t]) => { const h = all.find((x) => x.id === id) ?? t.h, at = t.stage === "saved" ? h.regClose : h.endsAt; return `<li><div><a href="${safe(h.url)}" target="_blank" rel="noopener">${esc(h.title)}</a><p>${esc(at && +new Date(at) > now ? `${t.stage === "saved" ? "Register by" : "Ends"} ${day(at)}, ${until(at, now)} left` : "No date ahead")}</p></div>${form(id, `<input name="notes" aria-label="Notes" placeholder="Notes" value="${esc(t.notes)}"><select name="stage" aria-label="Progress">${STAGE_NAMES.map(([k, n]) => `<option value="${k}"${k === t.stage ? " selected" : ""}>${n}</option>`).join("")}<option value="remove">Remove</option></select><button>Save</button>`)}</li>`; }).join("")}</ul>` : ""}
<h2>Best for you</h2>${fit.length ? `<ul>${fit.slice(0, 60).map(({ h, w }) => `<li><div><a href="${safe(h.url)}" target="_blank" rel="noopener">${esc(h.title)}</a><p>${esc(about(h))}</p></div><b class="n" title="How worthwhile, out of 100">${w.score}</b>${form(h.id, `<input type="hidden" name="stage" value="saved"><button>Save</button>`)}</li>`).join("")}</ul>` : "<p>Nothing open fits all of your choices. Remove one or two in config.json.</p>"}
${s.data.found.length ? `<h2>Found by Explorer</h2><p>Nobody has checked these.</p><ul class="mine">${s.data.found.slice(0, 20).map((f) => `<li><a href="${safe(f.url)}" target="_blank" rel="noopener">${esc(f.title)}</a></li>`).join("")}</ul>` : ""}
<p style="margin-top:44px"><small>Always check dates and rules on the official page.</small></p></html>`;
}

/** Applies one change from the page. */
export function track(s: Store, all: Hackathon[], f: URLSearchParams) {
  const id = f.get("id") ?? "", stage = f.get("stage") ?? "", old = s.data.tracked[id], h = all.find((x) => x.id === id) ?? old?.h;
  if (!h) return;
  if (stage === "remove") delete s.data.tracked[id];
  else if (STAGE_NAMES.some(([k]) => k === stage)) s.data.tracked[id] = { h, stage, notes: (f.get("notes") ?? old?.notes ?? "").slice(0, 2000) };
  s.save();
}

export function serve(port = 4100) {
  const s = new Store(), own = [`localhost:${port}`, `127.0.0.1:${port}`];
  return createServer(async (req, res) => {
    // Only this computer may use it: no other name for it, and no form sent from another site.
    if (!own.includes(req.headers.host ?? "") || (req.method === "POST" && !own.some((o) => req.headers.origin === `http://${o}`))) { res.writeHead(403).end(); return; }
    try {
      const all = await getHackathons();
      if (req.method === "POST" && req.url === "/track") { let b = ""; for await (const x of req) if ((b += x).length > 10_000) { res.writeHead(413).end(); return; } track(s, all, new URLSearchParams(b)); res.writeHead(303, { location: "/" }).end(); return; }
      if (req.url !== "/") { res.writeHead(404).end(); return; }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'" }).end(page(all, s, loadConfig()));
    } catch (e) { res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end((e as Error).message); }
  }).listen(port, "127.0.0.1", () => console.log(`Your tracker: http://localhost:${port}`));
}
if (process.argv[1]?.replace(/\\/g, "/").endsWith("src/tracker.ts")) serve(Number(process.env.PORT) || 4100);
