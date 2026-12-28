import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { composeBrief } from "../src/compose";
import { Config } from "../src/config";
import { LimitError, metered, worthReading } from "../src/explorer";
import { getHackathons } from "../src/feed";
import { Store } from "../src/store";
import { page, serve, track } from "../src/tracker";
import type { Hackathon } from "../src/types";

const now = Date.now(), later = (n: number) => new Date(now + n * 864e5).toISOString();
const hack = (o: Partial<Hackathon> = {}): Hackathon => ({ id: "a", slug: "a", url: "https://example.com/a", title: "Alpha Hack", organiser: "Alpha College", kind: "hackathon", oneCollege: false, mode: "online", city: null, country: "India", themes: ["AI"], prizeInr: 50000, prizeNote: null, entryFee: false, teamMin: 1, teamMax: 4, eligibility: [], womenOnly: false, beginner: true, regOpen: later(-3), regClose: later(9), startsAt: later(12), endsAt: later(13), registrations: 40, judgingCriteria: [], firstSeenAt: later(-1), links: [{ url: "https://example.com/a" }], ...o });
beforeEach(() => process.chdir(mkdtempSync(join(tmpdir(), "hb-"))));

test("the list needs a key, is kept for an hour, and survives the site being down", async () => {
  delete process.env.HACKATHONBUDDY_KEY; await expect(getHackathons()).rejects.toThrow("HACKATHONBUDDY_KEY");
  process.env.HACKATHONBUDDY_KEY = "hb_x"; let calls = 0; const { links: _, ...h } = hack();
  const get = (async () => (calls++, Response.json({ hackathons: [{ ...h, listed: 2 }] }))) as unknown as typeof fetch;
  expect((await getHackathons({ get }))[0].links).toHaveLength(2); await getHackathons({ get }); expect(calls).toBe(1);
  expect(await getHackathons({ fresh: true, get: (async () => { throw new Error("offline"); }) as typeof fetch })).toHaveLength(1);
});
test("a wrong setting is named, not ignored", () => { expect(Config.safeParse({ themes: ["Knitting"] }).success).toBe(false); expect(Config.safeParse({ thems: [] }).success).toBe(false); expect(Config.parse({}).ai.use).toBe("none"); });
test("tracking is kept after a restart, and removed on request", () => {
  const s = new Store(); track(s, [hack()], new URLSearchParams({ id: "a", stage: "applied", notes: "team of 3" })); expect(new Store().data.tracked.a).toMatchObject({ stage: "applied", notes: "team of 3" });
  track(s, [], new URLSearchParams({ id: "a", stage: "remove" })); expect(new Store().data.tracked).toEqual({}); track(s, [], new URLSearchParams({ id: "zz", stage: "saved" })); expect(s.data.tracked).toEqual({});
});
test("a damaged file is reported, never overwritten", () => { new Store().save(); writeFileSync(".data/store.json", "{"); expect(() => new Store()).toThrow("cannot be read"); });
test("the page cannot be used to run someone else's code", () => {
  const html = page([hack({ title: "<script>x</script>", url: "javascript:alert(1)" })], new Store(), Config.parse({})); expect(html).not.toContain("<script>"); expect(html).not.toContain("javascript:");
});
test("the tracker answers only this computer", async () => {
  process.env.HACKATHONBUDDY_KEY = "hb_x"; const { links: _, ...h } = hack(); await getHackathons({ get: (async () => Response.json({ hackathons: [h] })) as unknown as typeof fetch });
  const srv = serve(4179); await new Promise((r) => srv.once("listening", r)); const send = (origin: string) => fetch("http://localhost:4179/track", { method: "POST", redirect: "manual", headers: { origin, "content-type": "application/x-www-form-urlencoded" }, body: "id=a&stage=saved" });
  writeFileSync("config.json", "{}"); expect((await send("https://evil.example")).status).toBe(403); expect((await send("http://localhost:4179")).status).toBe(303); expect(await (await fetch("http://localhost:4179/")).text()).toContain("Alpha Hack"); srv.close();
});
test("the AI stops at its limit", async () => {
  const s = new Store(), ai = { use: "claude-key" as const, dailyTokens: 100, monthlyTokens: 150 }, job = (n: number) => async () => ({ inputTokens: n, outputTokens: 0 });
  await metered(s, ai, 90, job(60), now); await expect(metered(s, ai, 90, job(1), now)).rejects.toThrow(LimitError); expect(s.data.ai.today).toBe(60);
  await expect(metered(s, ai, 40, async () => { throw new Error("lost"); }, now)).rejects.toThrow("lost"); expect(s.data.ai.today).toBe(100);
});
test("the email leads with what fits, and marks what nobody has checked", () => {
  const m = composeBrief({ name: "Asha Rao", prefs: Config.parse({}) }, [hack()], [], 0, { link: (h) => h.url, first: true, found: [{ url: "https://college.example/hack", title: "Hidden Hack" }] })!;
  expect(m.subject).toBe("1 open hackathon fits you"); expect(m.text).toContain("Alpha Hack"); expect(m.text).toMatch(/Check them yourself[\s\S]*Hidden Hack/);
});
test("skips lists, social posts and unsafe links", () => { for (const [url, title] of [["https://linkedin.com/x", "Hackathon"], ["https://a.com/x", "Top 10 hackathons"], ["http://a.com/hackathon", "Hack"], ["nonsense", "Hack"]]) expect(worthReading({ url, title })).toBe(false); expect(worthReading({ url: "https://a.edu/hackathon", title: "Hack 2027" })).toBe(true); });

test("your own email: provider from the address, old Gmail settings still work, once a day", async () => {
  const { mailbox, guess, dueNow } = await import("../src/mail");
  expect(["a@gmail.com", "a@zoho.in", "a@yahoo.co.in", "a@icloud.com", "a@college.edu"].map(guess)).toEqual(["gmail", "zoho-in", "yahoo", "icloud", "other"]);
  expect(mailbox({ GMAIL_USER: "a@gmail.com", GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop" })).toMatchObject({ user: "a@gmail.com", pass: "abcdefghijklmnop", to: "a@gmail.com", smtp: { service: "gmail" } });
  expect(mailbox({ EMAIL_USER: "me@zoho.in", EMAIL_PASSWORD: "x", EMAIL_TO: "you@x.in" })).toMatchObject({ to: "you@x.in", smtp: { host: "smtp.zoho.in", port: 465 } });
  expect(() => mailbox({ EMAIL_USER: "me@college.edu", EMAIL_PASSWORD: "x" })).toThrow(/EMAIL_HOST/);
  expect(mailbox({ EMAIL_USER: "me@college.edu", EMAIL_PASSWORD: "x", EMAIL_HOST: "smtp.college.edu", EMAIL_PORT: "465" })!.smtp).toEqual({ host: "smtp.college.edu", port: 465, secure: true });
  expect(mailbox({})).toBeNull();
  const at = (h: number, d = 28) => new Date(2026, 11, d, h, 30);
  expect(dueNow(null, 8, at(7))).toBe(false); expect(dueNow(null, 8, at(9))).toBe(true);
  expect(dueNow(at(9).toISOString(), 8, at(15))).toBe(false); expect(dueNow(at(9, 27).toISOString(), 8, at(8))).toBe(true);
});
