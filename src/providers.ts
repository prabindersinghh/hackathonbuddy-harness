import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { delimiter, join } from "node:path";

export type Tokens = { inputTokens: number; outputTokens: number };

/* The apps on this computer */
type Ran = { out: string; err: string; code: number | null };
export type Run = (cmd: string, args: string[], input: string, cwd: string) => Promise<Ran>;
const run: Run = (cmd, args, input, cwd) => new Promise((done, fail) => {
  const win = process.platform === "win32", env = { ...process.env };
  // The usual install folders, which are often missing from the path. Windows spells the name "Path".
  const at = Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH"; env[at] = [join(homedir(), ".local", "bin"), ...(win ? [join(env.APPDATA ?? homedir(), "npm")] : ["/opt/homebrew/bin", "/usr/local/bin"]), env[at]].filter(Boolean).join(delimiter);
  // Without these the app uses its owner's own sign-in, which is what they chose.
  for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENAI_API_KEY", "CODEX_API_KEY", "GMAIL_APP_PASSWORD", "SMTP_PASSWORD", "SESSION_SECRET", "CRON_SECRET"]) delete env[k];
  // Windows installs these as .cmd files, which need a shell. Every argument here is fixed text, and the prompt goes in through stdin.
  const p = win ? spawn([cmd, ...args.map((a) => (a === "" ? '""' : a))].join(" "), { cwd, env, shell: true, windowsHide: true }) : spawn(cmd, args, { cwd, env });
  let out = "", err = ""; const t = setTimeout(() => { p.kill(); fail(new Error(`${cmd} took too long`)); }, 240_000);
  p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d)); p.stdin.on("error", () => {});
  p.on("error", (e) => { clearTimeout(t); fail((e as NodeJS.ErrnoException).code === "ENOENT" ? new Error(`${cmd} is not installed on this computer`) : e); });
  p.on("close", (code) => { clearTimeout(t); done({ out, err, code }); }); p.stdin.end(input);
});
/** The first JSON object in a reply that may have words or a code fence around it. */
export function jsonIn(s: string): unknown { const a = s.indexOf("{"), b = s.lastIndexOf("}"); if (a < 0 || b < a) throw new Error("The AI gave an unreadable answer"); return JSON.parse(s.slice(a, b + 1)); }

/** Asks the app one question. It can search the web when told to, and has no other tools: no files, no commands. */
export async function askApp(use: "claude-app" | "codex-app", prompt: string, o: { web?: boolean; run?: Run } = {}): Promise<{ text: string; model: string } & Tokens> {
  const go = o.run ?? run, dir = await mkdtemp(join(tmpdir(), "hb-ai-"));
  try {
    if (use === "claude-app") {
      const r = await go("claude", ["-p", "--output-format", "json", "--no-session-persistence", "--strict-mcp-config", "--safe-mode", "--max-turns", o.web ? "8" : "2", "--model", process.env.HB_CLAUDE_APP_MODEL?.match(/^[\w.-]+$/)?.[0] ?? "haiku", ...(o.web ? ["--allowedTools", "WebSearch", "--tools", "WebSearch"] : ["--tools", ""])], prompt, dir);
      let j: any; try { j = JSON.parse(r.out); } catch { throw new Error(/not (found|recognized)/i.test(r.err) ? "Claude Code is not installed on this computer" : `Claude Code did not answer. ${r.err.slice(0, 160)}`); }
      const u = j.usage ?? {}, inputTokens = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), outputTokens = u.output_tokens ?? 0;
      if (j.is_error || typeof j.result !== "string") throw Object.assign(new Error(/log(ged)? ?in|auth|credential/i.test(String(j.result)) ? "Open Claude Code once and sign in, then try again." : `Claude Code stopped: ${String(j.result ?? j.subtype).slice(0, 160)}`), { spent: inputTokens + outputTokens });
      return { text: j.result, model: Object.keys(j.modelUsage ?? {})[0] ?? "claude", inputTokens, outputTokens };
    }
    const file = join(dir, "answer.txt"), r = await go("codex", ["exec", "--json", "--ephemeral", "--skip-git-repo-check", "--sandbox", "read-only", "-c", "features.shell_tool=false", "-c", "features.apps=false", "-c", `web_search=${o.web ? "live" : "disabled"}`, "-o", "answer.txt", "-"], prompt, dir);
    let inputTokens = 0, outputTokens = 0, bad = "";
    for (const l of r.out.split("\n")) { try { const e = JSON.parse(l); if (e.type === "turn.completed") { inputTokens += e.usage?.input_tokens ?? 0; outputTokens += e.usage?.output_tokens ?? 0; } if (e.type === "turn.failed" || e.type === "error") bad = e.error?.message ?? e.message ?? "unknown error"; } catch { /* not an event */ } }
    const text = await readFile(file, "utf8").catch(() => "");
    if (!text) throw Object.assign(new Error(/not (found|recognized)/i.test(r.err) ? "Codex is not installed on this computer" : /log(ged)? ?in|auth|401/i.test(bad + r.err) ? "Run codex login once and sign in with ChatGPT, then try again." : `Codex did not answer. ${(bad || r.err).slice(0, 160)}`), inputTokens ? { spent: inputTokens + outputTokens } : {});
    return { text, model: "codex", inputTokens, outputTokens };
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

/* ChatGPT models by API key */
export async function askOpenAi(b: { system?: string; prompt: string; schema?: object; web?: boolean; maxTokens: number }, get: typeof fetch = fetch): Promise<{ text: string; model: string; urls: { url: string; title: string }[] } & Tokens> {
  const r = await get("https://api.openai.com/v1/responses", { method: "POST", signal: AbortSignal.timeout(120_000), headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ model: process.env.HB_OPENAI_MODEL ?? "gpt-6-luna", instructions: b.system, input: b.prompt, max_output_tokens: b.maxTokens, store: false, ...(b.web ? { tools: [{ type: "web_search" }], include: ["web_search_call.action.sources"] } : {}), ...(b.schema ? { text: { format: { type: "json_schema", name: "answer", strict: true, schema: b.schema } } } : {}) }) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`OpenAI answered ${r.status}: ${String(j.error?.message ?? "").slice(0, 160)}`), { spent: 0 });
  const inputTokens = j.usage?.input_tokens ?? 0, outputTokens = j.usage?.output_tokens ?? 0, out: any[] = j.output ?? [], parts = out.flatMap((x) => (x.type === "message" ? x.content : [])), text = parts.map((p) => p.text ?? "").join("");
  if (j.status === "incomplete" || (b.schema && !text)) throw Object.assign(new Error("The AI did not finish its answer"), { spent: inputTokens + outputTokens });
  const cited = parts.flatMap((p) => (p.annotations ?? []).filter((a: any) => a.type === "url_citation").map((a: any) => ({ url: a.url, title: a.title ?? "" }))), seen = out.flatMap((x) => (x.type === "web_search_call" ? (x.action?.sources ?? []).filter((s: any) => s.url).map((s: any) => ({ url: s.url, title: s.title ?? "" })) : []));
  return { text, model: j.model ?? "openai", inputTokens, outputTokens, urls: [...cited, ...seen] };
}
