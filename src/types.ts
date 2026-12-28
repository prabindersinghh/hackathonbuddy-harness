export type Mode = "online" | "offline" | "hybrid";
export type Status = "soon" | "open" | "closing" | "ongoing" | "ended";
/** One hackathon. A fact the listing does not give is null, never a guess. */
export type Hackathon = {
  id: string; slug: string; url: string; title: string; organiser: string | null; kind: string; oneCollege: boolean; mode: Mode | null; city: string | null; country: string | null; themes: string[];
  prizeInr: number | null; prizeNote: string | null; entryFee: boolean | null; teamMin: number | null; teamMax: number | null; eligibility: string[]; womenOnly: boolean; beginner: boolean; internship?: boolean;
  regOpen: string | null; regClose: string | null; startsAt: string | null; endsAt: string | null; registrations: number | null; judgingCriteria: string[]; firstSeenAt: string; links: { url: string }[];
};
/** What someone wants to hear about. An empty list means everything. */
export type Prefs = { themes: string[]; modes: Mode[]; cities: string[]; minPrizeInr: number; beginnerOnly: boolean; freeOnly: boolean; team: number; minDays: number; hideWomenOnly: boolean; internshipOnly: boolean; avoid: string[] };
export const THEMES = ["AI","Web3","Health","Fintech","Hardware","Cybersecurity","Climate","Education","Agriculture","Social good","Gaming","Data","Design","Mobility","Space","Open innovation"];
