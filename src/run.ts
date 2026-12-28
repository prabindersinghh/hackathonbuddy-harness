import { writeFileSync } from "node:fs";
import { composeBrief } from "./compose";
import { loadConfig } from "./config";
import { explore, metered } from "./explorer";
import { askApp, askWithKey, SUMMARY_SYSTEM, summaryPrompt } from "./providers";
import { getHackathons } from "./feed";
import { Store } from "./store";
import { dueNow, mailbox, send } from "./mail";

/** Makes today's email. With Gmail connected it is sent. Otherwise, or with --preview, it is saved to email.html. */
const c = loadConfig(), s = new Store(), daily = process.argv.includes("--daily");
if (daily && !dueNow(s.data.lastDaily ?? null, c.emailHour)) process.exit(0);
const all = await getHackathons({ fresh: true });
const found = await explore(s, c).catch((e) => (console.error(`Explorer stopped: ${e.message}`), []));
const last = s.data.lastEmail ? +new Date(s.data.lastEmail) : 0;
const plain = composeBrief({ name: c.name, prefs: c }, all, Object.entries(s.data.tracked).map(([id, t]) => ({ hackathon_id: id, stage: t.stage })), last, { link: (h) => h.url, first: !last, found });
/** Two or three sentences at the top, written by your own AI. If anything goes wrong the email goes without it. */
async function summary(text: string): Promise<string | null> {
  const use = c.ai.use; if (use === "none") return null;
  const prompt = summaryPrompt(c.name, [...c.themes, ...c.cities].join(", "), text);
  try {
    const r = await metered(s, c.ai, 3000, () => use === "claude-app" || use === "codex-app" ? askApp(use, `${SUMMARY_SYSTEM}\n\n${prompt}`)
      : askWithKey(use === "claude-key" ? "claude" : use === "openai-key" ? "openai" : "ollama", (use === "claude-key" ? process.env.ANTHROPIC_API_KEY : process.env.OPENAI_API_KEY) ?? "", { system: SUMMARY_SYSTEM, prompt, maxTokens: 300 }));
    const t = r.text.replace(/\s+/g, " ").trim(); return t.length >= 20 ? t.slice(0, 600) : null;
  } catch (e) { console.error(`Summary skipped: ${e instanceof Error ? e.message : e}`); return null; }
}
const said = plain ? await summary(plain.text) : null;
const mail = said ? composeBrief({ name: c.name, prefs: c }, all, Object.entries(s.data.tracked).map(([id, t]) => ({ hackathon_id: id, stage: t.stage })), last, { link: (h) => h.url, first: !last, found, summary: said }) : plain;
const box = mailbox();
if (!mail) { console.log("Nothing fits your choices today."); }
else if (process.argv.includes("--preview") || !box) { writeFileSync("email.html", mail.html); console.log(`${mail.subject}\nSaved to email.html.${box ? "" : " Run npm run setup to connect your email."}`); }
else {
  await send(box, { subject: mail.subject, text: mail.text, html: mail.html });
  s.data.lastEmail = new Date().toISOString(); console.log(`Sent to ${box.to}: ${mail.subject}`);
}
if (daily) s.data.lastDaily = new Date().toISOString();
s.save();
