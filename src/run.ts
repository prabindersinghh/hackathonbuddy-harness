import { writeFileSync } from "node:fs";
import { composeBrief } from "./compose";
import { loadConfig } from "./config";
import { explore } from "./explorer";
import { getHackathons } from "./feed";
import { Store } from "./store";

/** Makes today's email. With Gmail connected it is sent. Otherwise, or with --preview, it is saved to email.html. */
const c = loadConfig(), s = new Store(), all = await getHackathons({ fresh: true });
const found = await explore(s, c).catch((e) => (console.error(`Explorer stopped: ${e.message}`), []));
const last = s.data.lastEmail ? +new Date(s.data.lastEmail) : 0;
const mail = composeBrief({ name: c.name, prefs: c }, all, Object.entries(s.data.tracked).map(([id, t]) => ({ hackathon_id: id, stage: t.stage })), last, { link: (h) => h.url, first: !last, found });
const { GMAIL_USER: user, GMAIL_APP_PASSWORD: pass } = process.env;
if (!mail) console.log("Nothing fits your choices today.");
else if (process.argv.includes("--preview") || !user || !pass) { writeFileSync("email.html", mail.html); console.log(`${mail.subject}\nSaved to email.html.${user ? "" : " Connect your Gmail in .env to receive it."}`); }
else {
  const { createTransport } = await import("nodemailer"), to = process.env.EMAIL_TO || user;
  await createTransport({ service: "gmail", auth: { user, pass: pass.replace(/\s/g, "") } }).sendMail({ from: `HackathonBuddy <${user}>`, to, subject: mail.subject, text: mail.text, html: mail.html });
  s.data.lastEmail = new Date().toISOString(); s.save(); console.log(`Sent to ${to}: ${mail.subject}`);
}
