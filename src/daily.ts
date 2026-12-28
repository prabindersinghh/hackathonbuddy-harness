import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

/** npm run daily -- on | off: asks this computer to run the email every hour. It sends once a day, at or after your hour (emailHour in config.json). */
const NAME = "HackathonBuddy daily email", MARK = "# hackathonbuddy-daily", dir = resolve(".");
const run = `"${process.execPath}" "${resolve("node_modules/tsx/dist/cli.mjs")}" --env-file-if-exists=.env src/run.ts --daily`;

export function daily(on: boolean): string {
  if (process.platform === "win32") {
    if (!on) { try { execFileSync("schtasks", ["/Delete", "/F", "/TN", NAME], { stdio: "ignore" }); } catch { /* not there */ } return "The daily email is off."; }
    execFileSync("schtasks", ["/Create", "/F", "/SC", "HOURLY", "/MO", "1", "/TN", NAME, "/TR", `cmd /c cd /d "${dir}" && ${run} >> email.log 2>&1`], { stdio: "ignore" });
    return `On. Windows checks every hour and sends once a day. See it in Task Scheduler as "${NAME}".`;
  }
  const missing = (e: unknown) => (e as { code?: string }).code === "ENOENT";
  try { execFileSync("crontab", ["-l"], { stdio: "ignore" }); } catch (e) { if (missing(e)) throw new Error("this computer has no crontab. Install cron, or use the private GitHub copy described in the README"); }
  let now = ""; try { now = execFileSync("crontab", ["-l"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { /* none yet */ }
  const kept = now.split("\n").filter((l) => l.trim() && !l.includes(MARK));
  if (on) kept.push(`17 * * * * cd '${dir.replaceAll("'", "'\\''")}' && ${run} >> email.log 2>&1 ${MARK}`);
  execFileSync("crontab", ["-"], { input: kept.join("\n") + "\n" });
  return on ? "On. This computer checks every hour and sends once a day." : "The daily email is off.";
}

if (process.argv[1]?.endsWith("daily.ts")) {
  const a = process.argv[2]; if (a !== "on" && a !== "off") { console.log("Use: npm run daily -- on   or   npm run daily -- off"); process.exit(1); }
  try { console.log(daily(a === "on")); } catch (e) { console.log(`Could not do that: ${e instanceof Error ? e.message : e}.`); process.exit(1); }
}
