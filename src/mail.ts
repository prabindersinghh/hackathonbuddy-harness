/** Your own email account sends your daily email to you. Nothing goes through HackathonBuddy. */
export type Provider = { id: string; name: string; help: string; smtp: { service?: string; host?: string; port?: number; secure?: boolean } };
export const PROVIDERS: Provider[] = [
  { id: "gmail", name: "Gmail", help: "Make an app password at https://myaccount.google.com/apppasswords (two-step verification must be on).", smtp: { service: "gmail" } },
  { id: "zoho", name: "Zoho Mail (zoho.com)", help: "Make an app password in Zoho: My Account, Security, App passwords.", smtp: { host: "smtp.zoho.com", port: 465, secure: true } },
  { id: "zoho-in", name: "Zoho Mail (zoho.in)", help: "Make an app password in Zoho: My Account, Security, App passwords.", smtp: { host: "smtp.zoho.in", port: 465, secure: true } },
  { id: "yahoo", name: "Yahoo Mail", help: "Make an app password at https://login.yahoo.com/account/security", smtp: { host: "smtp.mail.yahoo.com", port: 465, secure: true } },
  { id: "icloud", name: "iCloud Mail", help: "Make an app-specific password at https://account.apple.com", smtp: { host: "smtp.mail.me.com", port: 587, secure: false } },
  { id: "other", name: "Another provider (SMTP)", help: "Your provider's help pages give its SMTP address and port.", smtp: {} },
];

export type Mailbox = { user: string; pass: string; to: string; smtp: Provider["smtp"] };
/** Reads the mailbox from .env. The older GMAIL_USER and GMAIL_APP_PASSWORD still work. */
export function mailbox(env: NodeJS.ProcessEnv = process.env): Mailbox | null {
  const user = env.EMAIL_USER || env.GMAIL_USER, pass = (env.EMAIL_PASSWORD || env.GMAIL_APP_PASSWORD || "").replace(/\s/g, "");
  if (!user || !pass) return null;
  const p = PROVIDERS.find((x) => x.id === (env.EMAIL_PROVIDER || (env.GMAIL_USER && !env.EMAIL_USER ? "gmail" : guess(user)))) ?? PROVIDERS[0];
  const smtp = p.id === "other" ? { host: env.EMAIL_HOST, port: Number(env.EMAIL_PORT) || 587, secure: Number(env.EMAIL_PORT) === 465 } : p.smtp;
  if (p.id === "other" && !smtp.host) throw new Error("Set EMAIL_HOST in .env, or run npm run setup again.");
  return { user, pass, to: env.EMAIL_TO || user, smtp };
}
/** Picks the provider from the address, so most people never choose. */
export const guess = (address: string) => {
  const d = address.split("@")[1]?.toLowerCase() ?? "";
  return /^(gmail|googlemail)\.com$/.test(d) ? "gmail" : /^(yahoo|ymail)\./.test(d) ? "yahoo" : /^(icloud|me|mac)\.com$/.test(d) ? "icloud" : d === "zoho.in" || d === "zohomail.in" ? "zoho-in" : /^zoho(mail)?\.com$/.test(d) ? "zoho" : "other";
};

export async function send(m: Mailbox, mail: { subject: string; text: string; html?: string }) {
  const { createTransport } = await import("nodemailer");
  await createTransport({ ...m.smtp, auth: { user: m.user, pass: m.pass } }).sendMail({ from: `HackathonBuddy <${m.user}>`, to: m.to, ...mail });
}

/** With --daily the email goes once a day, at or after your hour. It runs every hour, so a computer that was asleep catches up when it wakes. */
export function dueNow(lastEmail: string | null, hour: number, now = new Date()): boolean {
  const day = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  if (lastEmail && day(new Date(lastEmail)) === day(now)) return false;
  return now.getHours() >= hour;
}
