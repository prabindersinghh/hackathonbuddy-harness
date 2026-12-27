export function inr(n: number): string {
  if (n >= 1e7) return `₹${+(n / 1e7).toFixed(2)} crore`;
  if (n >= 1e5) return `₹${+(n / 1e5).toFixed(2)} lakh`;
  return `₹${n.toLocaleString("en-IN")}`;
}
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...o });
const D = f({ day: "numeric", month: "short" }), DY = f({ day: "numeric", month: "short", year: "numeric" });
const DT = f({ weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const day = (s: string | null) => (s ? D.format(new Date(s)) : "");
export const dayYear = (s: string | null) => (s ? DY.format(new Date(s)) : "");
export const dayTime = (s: string | null) => (s ? `${DT.format(new Date(s))} IST` : "");

export function until(s: string, now = Date.now()): string {
  const h = (+new Date(s) - now) / 36e5;
  if (h <= 0) return "closed";
  if (h < 1) return "under an hour";
  if (h < 48) return `${Math.floor(h)} hour${Math.floor(h) === 1 ? "" : "s"}`;
  return `${Math.floor(h / 24)} days`;
}
export function ago(s: string, now = Date.now()): string {
  const m = Math.max(0, (now - +new Date(s)) / 6e4);
  if (m < 2) return "just now";
  if (m < 90) return `${Math.round(m)} minutes ago`;
  if (m < 2880) return `${Math.round(m / 60)} hours ago`;
  return `${Math.round(m / 1440)} days ago`;
}
