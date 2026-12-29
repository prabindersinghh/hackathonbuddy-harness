import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { daily } from "./daily";
import { guess, mailbox, PROVIDERS, send } from "./mail";

/** npm run setup: asks a few questions and writes .env and config.json, so nobody has to edit files by hand. */
const rl = createInterface({ input: stdin, output: stdout });
const ask = async (q: string, def = "") => (await rl.question(`${q}${def ? ` (${def})` : ""}: `)).trim() || def;
/** Typing stays hidden, for passwords and keys: while the answer is typed, only line breaks reach the screen. */
async function secret(q: string): Promise<string> {
  const write = stdout.write.bind(stdout), p = rl.question(`${q}: `);
  (stdout as { write: unknown }).write = (c: string | Uint8Array, ...r: unknown[]) => { const t = String(c); return /\n/.test(t) ? write("\n") : typeof r.at(-1) === "function" ? ((r.at(-1) as () => void)(), true) : true; };
  try { return (await p).trim(); } finally { stdout.write = write; }
}
/** Asks the site once whether a key works, so a wrong paste is caught now rather than tomorrow morning. */
async function checkKey(k: string): Promise<"ok" | "bad" | "offline"> {
  try { const r = await fetch(`${process.env.HACKATHONBUDDY_URL ?? "https://hackathonbuddy.com"}/api/feed`, { headers: { authorization: `Bearer ${k}` }, signal: AbortSignal.timeout(20_000) }); return r.status === 401 ? "bad" : r.ok || r.status === 429 ? "ok" : "offline"; } catch { return "offline"; }
}
const has = (cmd: string) => { try { execFileSync(cmd, ["--version"], { stdio: "ignore", shell: process.platform === "win32" }); return true; } catch { return false; } };

const env = new Map<string, string>(existsSync(".env") ? readFileSync(".env", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)] as [string, string]) : []);
const config = JSON.parse(readFileSync("config.json", "utf8"));

console.log("\nHackathonBuddy setup. Press Enter to keep what is in brackets.\n");
config.name = await ask("Your first name", config.name === "Friend" ? "" : config.name) || config.name;

console.log("\n1. Your free HackathonBuddy key\n   Open https://hackathonbuddy.com/key in your browser, sign in with Google,\n   press \"Make a key\" and copy it. It is free and takes a minute.");
for (;;) {
  const k = await secret(`   Paste it here${env.get("HACKATHONBUDDY_KEY") ? " (Enter keeps the saved one)" : ""}`);
  if (!k && env.get("HACKATHONBUDDY_KEY")) break;
  if (!/^hb_[\w-]{20,}$/.test(k)) { console.log("   That does not look like a key. It starts with hb_. Copy it again from hackathonbuddy.com/key."); continue; }
  const r = await checkKey(k);
  if (r === "bad") { console.log("   The site did not accept that key. Make a new one at hackathonbuddy.com/key and paste it."); continue; }
  console.log(r === "ok" ? "   Key works." : "   Saved. The site could not be reached to check it, so it will be checked on the first run.");
  env.set("HACKATHONBUDDY_KEY", k); break;
}

console.log("\n2. Your email, for the daily email (Enter to skip)\n   It is sent from your own account to you. Nothing goes through HackathonBuddy.");
const addr = await ask("   Email address", env.get("EMAIL_USER") ?? env.get("GMAIL_USER") ?? "");
if (addr) {
  env.set("EMAIL_USER", addr); env.delete("GMAIL_USER"); env.delete("GMAIL_APP_PASSWORD");
  let p = PROVIDERS.find((x) => x.id === guess(addr))!;
  if (p.id === "other") {
    console.log(PROVIDERS.map((x, i) => `   ${i + 1}  ${x.name}`).join("\n"));
    p = PROVIDERS[Number(await ask("   Which one?", String(PROVIDERS.length))) - 1] ?? p;
    if (p.id === "other") { env.set("EMAIL_HOST", await ask("   SMTP address, like smtp.example.com", env.get("EMAIL_HOST") ?? "")); env.set("EMAIL_PORT", await ask("   Port", env.get("EMAIL_PORT") || "587")); }
  }
  env.set("EMAIL_PROVIDER", p.id); console.log(`   ${p.name}. ${p.help}`);
  const pw = await secret(`   App password${env.get("EMAIL_PASSWORD") ? " (Enter keeps the saved one)" : ""}`); if (pw) env.set("EMAIL_PASSWORD", pw.replace(/\s/g, ""));
  const h = Number(await ask("   Send it after which hour, 0 to 23", String(config.emailHour ?? 8))); config.emailHour = Number.isInteger(h) && h >= 0 && h <= 23 ? h : 8;
}

console.log(`\n3. Your AI (optional). You only need it for intelligent extras: a short summary at the top of
   each email, written by your AI, and a search of the wider web. Everything else works without it.
   1  No AI
   2  My Claude plan (Claude Code on this computer)${has("claude") ? "  found" : ""}
   3  My ChatGPT plan (Codex on this computer)${has("codex") ? "  found" : ""}
   4  Claude API key
   5  OpenAI API key
   6  Ollama, a free AI on this computer${has("ollama") ? "  found" : ""}`);
const pick = await ask("   Choose 1 to 6", { none: "1", "claude-app": "2", "codex-app": "3", "claude-key": "4", "openai-key": "5", ollama: "6" }[config.ai.use as string] ?? "1");
config.ai.use = ({ "1": "none", "2": "claude-app", "3": "codex-app", "4": "claude-key", "5": "openai-key", "6": "ollama" } as Record<string, string>)[pick] ?? "none";
if (config.ai.use === "claude-app") console.log(has("claude") ? "   Good. If it asks you to sign in, run claude once and log in." : "   Install Claude Code, run claude once and sign in. Then you are set.");
if (config.ai.use === "codex-app") console.log(has("codex") ? "   Good. If it asks you to sign in, run codex login." : "   Install Codex, then run codex login and sign in with ChatGPT.");
if (config.ai.use === "claude-key") { const v = await secret("   Claude API key (from console.anthropic.com)"); if (v) env.set("ANTHROPIC_API_KEY", v); }
if (config.ai.use === "openai-key") { const v = await secret("   OpenAI API key (from platform.openai.com)"); if (v) env.set("OPENAI_API_KEY", v); }
if (config.ai.use === "ollama") {
  env.set("OLLAMA_URL", await ask("   Ollama address", env.get("OLLAMA_URL") || "http://localhost:11434")); env.set("OLLAMA_MODEL", await ask("   Model", env.get("OLLAMA_MODEL") || "llama3.2"));
  console.log(has("ollama") ? `   If you have not yet: ollama pull ${env.get("OLLAMA_MODEL")}` : "   Install Ollama from ollama.com, then run: ollama pull " + env.get("OLLAMA_MODEL"));
}

writeFileSync(".env", [...env].map(([a, b]) => `${a}=${b}`).join("\n") + "\n");
writeFileSync("config.json", JSON.stringify(config, null, 2) + "\n");
console.log("\nSaved to .env and config.json. Pick your subjects and cities in config.json, or in the tracker.");

const box = (() => { try { return mailbox(Object.fromEntries(env)); } catch { return null; } })();
if (box && /^y/i.test(await ask("\nSend yourself a test email now? y or n", "y"))) {
  try { await send(box, { subject: "Your HackathonBuddy email works", text: "This is a test. Your daily hackathon email will come here, from your own account." }); console.log(`Sent to ${box.to}. Check your inbox.`); }
  catch (e) { console.log(`It did not send: ${e instanceof Error ? e.message.slice(0, 160) : e}\nCheck the address and the app password, then run npm run setup again.`); }
}
if (box && /^y/i.test(await ask(`\nSend it automatically every day, after ${config.emailHour}:00? y or n`, "y"))) {
  try { console.log(daily(true)); } catch (e) { console.log(`Could not set that up: ${e instanceof Error ? e.message.slice(0, 120) : e}. Run npm run daily -- on later.`); }
}
console.log("\nNext: npm start opens the tracker. npm run email sends today's email now. npm run daily -- off stops the daily one.\n");
rl.close();
