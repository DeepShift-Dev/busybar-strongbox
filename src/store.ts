// What the app remembers between launches: the stars and the best time of every job, the best Night Shift, whether
// the tips have been seen, and which jobs' new cards have been shown to their end. The progress is written when a job is opened better than before, a night beats the best,
// or all is erased, never per click; the tips once, when they end.
import { VAULTS } from "./vaults.ts";

const PROGRESS = "record";
const TIPS = "tips";
const NIGHT = "night";
const RUN = "run";
const BRIEFED = "brief";

/** A Night Shift left partway: the next safe (from 0), the haul so far, the noise it carries, and a best beaten. */
export interface SavedNight {
  safe: number;
  haul: number;
  noise: number;
  newBest: boolean;
}

/** The night left partway, if any. */
export function loadRun(): SavedNight | null {
  try {
    const text = localStorage.getItem(RUN);
    if (text === null) return null;
    const saved = JSON.parse(text) as { k?: unknown; h?: unknown; n?: unknown; b?: unknown };
    const safe = count(saved.k, 999);
    return safe > 0 ? { safe, haul: count(saved.h, 999999999), noise: count(saved.n, 150), newBest: saved.b === 1 } : null;
  } catch {
    return null;
  }
}

/** Keeps the night left partway (written once a safe, as each opens), or forgets it once the night ends. */
export function saveRun(run: SavedNight | null, report: (err: unknown) => void): void {
  try {
    if (run === null) localStorage.removeItem(RUN);
    else localStorage.setItem(RUN, JSON.stringify({ k: run.safe, h: run.haul, n: Math.round(run.noise), b: run.newBest ? 1 : 0 }));
  } catch (err) {
    report(err);
  }
}

/** The best Night Shift: its haul in dollars and the safes cracked. */
export interface Night {
  haul: number;
  safes: number;
}

export interface Progress {
  /** The most stars each vault was opened with: 0 not opened yet, up to 3. */
  stars: number[];
  /** The best time of each vault in seconds; 0 while it was never opened. */
  best: number[];
  /** The best Night Shift so far. */
  night: Night;
  /** The jobs whose new cards were shown to their end, one bit each (job 1 the lowest). */
  briefed: number;
}

function fresh(): Progress {
  return { stars: VAULTS.map(() => 0), best: VAULTS.map(() => 0), night: { haul: 0, safes: 0 }, briefed: 0 };
}

function loadNight(): Night {
  try {
    const text = localStorage.getItem(NIGHT);
    if (text === null) return { haul: 0, safes: 0 };
    const saved = JSON.parse(text) as { h?: unknown; n?: unknown };
    return { haul: count(saved.h, 999999999), safes: count(saved.n, 999) };
  } catch {
    return { haul: 0, safes: 0 };
  }
}

function count(value: unknown, most: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(most, Math.max(0, Math.round(n))) : 0;
}

function loadBriefed(): number {
  try {
    return count(localStorage.getItem(BRIEFED), (1 << VAULTS.length) - 1);
  } catch {
    return 0;
  }
}

/** Job `place` (from 0) has had its new cards shown to their end: they do not come again. */
export function briefed(record: Progress, place: number): boolean {
  return (record.briefed & (1 << place)) !== 0;
}

/** Keeps job `place`'s new cards as shown (written once for each job). */
export function keepBriefed(record: Progress, place: number, report: (err: unknown) => void): void {
  if (briefed(record, place)) return;
  record.briefed |= 1 << place;
  try {
    localStorage.setItem(BRIEFED, String(record.briefed));
  } catch (err) {
    report(err);
  }
}

/** The progress as saved, with whatever is not a sane number put right; an empty one the first time. */
export function loadProgress(): Progress {
  try {
    const text = localStorage.getItem(PROGRESS);
    if (text === null) return { ...fresh(), night: loadNight(), briefed: loadBriefed() };
    const saved = JSON.parse(text) as { s?: unknown; t?: unknown };
    const out = fresh();
    out.night = loadNight();
    out.briefed = loadBriefed();
    if (Array.isArray(saved.s)) {
      const stars: unknown[] = saved.s;
      out.stars = out.stars.map((_none, i) => count(stars[i], 3));
    }
    if (Array.isArray(saved.t)) {
      const best: unknown[] = saved.t;
      out.best = out.best.map((_none, i) => count(best[i], 5999));
    }
    // A vault opens only after the one before it: stars beyond the first unopened vault are dropped.
    let open = true;
    out.stars = out.stars.map((value) => {
      if (!open) return 0;
      if (value === 0) open = false;
      return value;
    });
    return out;
  } catch {
    return fresh();
  }
}

export function saveProgress(record: Progress): void {
  localStorage.setItem(PROGRESS, JSON.stringify({ s: record.stars, t: record.best }));
}

/** Erases the progress, and forgets that the tips were seen: starting over, they show again. */
export function eraseProgress(): Progress {
  const record = fresh();
  saveProgress(record);
  localStorage.removeItem(TIPS);
  localStorage.removeItem(NIGHT);
  localStorage.removeItem(RUN);
  localStorage.removeItem(BRIEFED);
  return record;
}

/** The tips were seen to their end (or put away with Back), or the first vault was opened before they were kept. */
export function tipsSeen(record: Progress): boolean {
  if (record.stars[0] > 0) return true;
  try {
    return localStorage.getItem(TIPS) !== null;
  } catch {
    return false;
  }
}

export function keepTipsSeen(report: (err: unknown) => void): void {
  try {
    localStorage.setItem(TIPS, "1");
  } catch (err) {
    report(err);
  }
}

/** How many vaults can be tried: every opened one, and the first that is not. */
export function unlocked(record: Progress): number {
  let n = 0;
  while (n < record.stars.length && record.stars[n] > 0) n += 1;
  return Math.min(record.stars.length, n + 1);
}

export function totalStars(record: Progress): number {
  return record.stars.reduce((sum, value) => sum + value, 0);
}

/** The haul of the jobs: every opened job's take, once. */
export function haul(record: Progress): number {
  return record.stars.reduce((sum, value, i) => sum + (value > 0 ? VAULTS[i].take : 0), 0);
}

/** Every job is open: the Night Shift is there. */
export const allOpen = (record: Progress): boolean => record.stars.every((value) => value > 0);

/** A night's haul so far: kept, and written, when it beats the best. True when it did. */
export function keepNight(progress: Progress, night: Night, report: (err: unknown) => void): boolean {
  if (night.haul <= progress.night.haul) return false;
  progress.night = { haul: night.haul, safes: night.safes };
  try {
    localStorage.setItem(NIGHT, JSON.stringify({ h: night.haul, n: night.safes }));
  } catch (err) {
    report(err);
  }
  return true;
}

/**
 * Takes a vault opened in `took` seconds with `earned` stars into the progress: the most stars, the best time.
 * True when either is better than before, so the progress is worth writing.
 */
export function recordWin(progress: Progress, place: number, took: number, earned: number): boolean {
  const better = earned > progress.stars[place] || progress.best[place] === 0 || took < progress.best[place];
  if (!better) return false;
  progress.stars[place] = Math.max(progress.stars[place], earned);
  progress.best[place] = progress.best[place] === 0 ? took : Math.min(progress.best[place], took);
  return true;
}

/** Takes the win into the progress and writes it when it is better than before. */
export function keepWin(progress: Progress, place: number, took: number, earned: number, report: (err: unknown) => void): void {
  if (!recordWin(progress, place, took, earned)) return;
  try {
    saveProgress(progress);
  } catch (err) {
    report(err);
  }
}
