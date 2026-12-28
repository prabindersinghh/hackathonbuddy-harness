import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Hackathon } from "./types";

export type Found = { url: string; title: string };
export type Data = { tracked: Record<string, { stage: string; notes: string; h: Hackathon }>; lastEmail: string | null; /** When --daily last ran to the end, sent or not. */ lastDaily?: string | null; lastSearch: string | null; found: Found[]; ai: { day: string; today: number; month: number } };
const EMPTY: Data = { tracked: {}, lastEmail: null, lastSearch: null, found: [], ai: { day: "", today: 0, month: 0 } };

/** Everything is one file on this computer. It is written whole and then swapped in, so a crash cannot leave half a file. */
export class Store {
  data: Data;
  constructor(private file = ".data/store.json") {
    try { this.data = { ...structuredClone(EMPTY), ...JSON.parse(readFileSync(file, "utf8")) }; }
    catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw new Error(`${file} cannot be read. Move it away to start again.`); this.data = structuredClone(EMPTY); }
  }
  save() { mkdirSync(dirname(this.file), { recursive: true }); writeFileSync(`${this.file}.new`, JSON.stringify(this.data)); renameSync(`${this.file}.new`, this.file); }
}
