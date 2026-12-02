// The game's rules, with nothing of the BUSY Bar in them: how a combination is made, what the dial lets a hand
// feel on each number, and what a turn or a press does. tools/simulate.py holds the same rules in Python and
// plays them thousands of times; keep the two alike.
//
// The dial has numbers 0 to dial - 1. A combination is a row of numbers, each with a way to turn: the first
// clockwise (numbers go up), the second back the other way, and so on, as on a real dial. A number is only felt
// while the dial is turned its way:
//   - within `reach` numbers before it the feel grows, 1 up to 3; on the number itself it is 4, a full bar;
//   - past it, nothing: whoever overshoots has to turn back and come at it again;
//   - turned the other way the dial is numb, so turning back is free, and silent.
// False tells are other numbers on the way (a false start may also lie past the number). A dull one feels like the run-up to a number and stops short of a
// full bar. An echo feels exactly like a number, but it also shows when the dial is turned back over it, which a
// real number never does: going one past and coming back tells them apart.

import type { Vault } from "./vaults.ts";

/** A source of numbers from 0 up to, not including, 1. */
export type Rng = () => number;

/** Park and Miller's generator: the same numbers for the same seed, here and in tools/simulate.py. */
export function makeRng(seed: number): Rng {
  let s = Math.floor(Math.abs(seed)) % 2147483647;
  if (s === 0) s = 1;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** One number of a combination, and what lies around it on the dial. */
export interface Target {
  /** The number. */
  readonly gate: number;
  /** The way to turn to it: 1 clockwise (numbers go up), -1 the other way. */
  readonly dir: 1 | -1;
  /** False tells of the dull kind: where each one's feel is strongest. */
  readonly dull: readonly number[];
  /** False tells of the echo kind. */
  readonly echo: readonly number[];
  /** False starts: a full bar the first time the dial comes to them, dead every time after. */
  readonly start: readonly number[];
  /** Where the dial glows: [a number, how many before it, how many after it]. */
  readonly glow: ReadonlyArray<readonly [number, number, number]>;
  /** Clicks from where the dial stood to the number, the right way round. */
  readonly distance: number;
}

/** What the dial gives away on each of its numbers while one target is sought. */
export interface Tells {
  /** The feel on each number when the dial arrives there turning the target's way: 0 to 4. */
  readonly live: readonly number[];
  /** The feel when it arrives turning back: 4 on an echo, else 0. */
  readonly back: readonly number[];
  /** Whether the dial glows there. */
  readonly warm: readonly boolean[];
}

/** A full bar. */
export const FULL = 4;

const between = (rng: Rng, fewest: number, most: number): number => fewest + Math.floor(rng() * (most - fewest + 1));

const wrap = (n: number, dial: number): number => ((n % dial) + dial) % dial;

/** A number is never closer than this to where the dial stands, nor than a quarter of the way round. */
const NEAREST_CLICKS = 6;
/** Nor farther than this short of a whole turn: it must not lie just behind the dial either. */
const SHORT_OF_A_TURN = 4;

/**
 * The room a false tell needs before it, between two of them, and between the last one and the number: its
 * run-up and two numbers of nothing, so that the tells never run into one another.
 */
const room = (vault: Vault): number => vault.reach + 3;
/** The chance that a false start lies past the number rather than before it. */
const AFTER_SHARE = 0.4;

/** A combination for the vault, for a dial that stands on `start`. */
export function makeCombination(vault: Vault, rng: Rng, start = 0): Target[] {
  const targets: Target[] = [];
  let from = start;
  for (let i = 0; i < vault.count; i += 1) {
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const space = room(vault);
    const farthest = vault.dial - SHORT_OF_A_TURN;
    let dulls = between(rng, vault.dull[0], vault.dull[1]);
    let echoes = between(rng, vault.echo[0], vault.echo[1]);
    let starts = between(rng, vault.starts[0], vault.starts[1]);
    // Fewer false tells when the dial has no room for them: the dull ones go first, the false starts last.
    while (dulls + echoes + starts > 0 && space * (dulls + echoes + starts + 1) > farthest) {
      if (dulls > 0) dulls -= 1;
      else if (echoes > 0) echoes -= 1;
      else starts -= 1;
    }
    // Some false starts lie past the number instead of before it, so the first full bar is not always the fake one.
    let after = 0;
    for (let k = 0; k < starts; k += 1) if (rng() < AFTER_SHARE) after += 1;
    const fakes = dulls + echoes + starts;
    const nearestFor = (later: number): number => Math.max(NEAREST_CLICKS, Math.ceil(vault.dial / 4), space * (fakes - later + 1));
    while (after > 0 && nearestFor(after) > farthest - space * after) after -= 1;
    const before = fakes - after;
    const distance = between(rng, nearestFor(after), farthest - space * after);
    const gate = wrap(from + dir * distance, vault.dial);
    // The false tells before the number lie on the way to it, the spare clicks shared out between them at random.
    const spare = distance - space * (before + 1);
    const cuts: number[] = [];
    for (let k = 0; k < before; k += 1) cuts.push(between(rng, 0, spare));
    cuts.sort((a, b) => a - b);
    const dull: number[] = [];
    const echo: number[] = [];
    const start: number[] = [];
    let dullsLeft = dulls;
    let startsLeft = starts - after;
    for (let k = 0; k < before; k += 1) {
      const place = wrap(from + dir * (space * (k + 1) + cuts[k]), vault.dial);
      // Which kind comes first is left to chance.
      const pick = rng() * (before - k);
      if (pick < dullsLeft) {
        dull.push(place);
        dullsLeft -= 1;
      } else if (pick < dullsLeft + startsLeft) {
        start.push(place);
        startsLeft -= 1;
      } else {
        echo.push(place);
      }
    }
    // The false starts past the number, short of a whole turn, with the same room before each.
    const spareAfter = farthest - distance - space * after;
    const cutsAfter: number[] = [];
    for (let k = 0; k < after; k += 1) cutsAfter.push(between(rng, 0, spareAfter));
    cutsAfter.sort((a, b) => a - b);
    for (let k = 0; k < after; k += 1) start.push(wrap(from + dir * (distance + space * (k + 1) + cutsAfter[k]), vault.dial));
    const glow: Array<readonly [number, number, number]> = [];
    if (vault.glow !== null) {
      const g = vault.glow;
      for (const place of [gate, ...dull, ...echo, ...start]) glow.push([place, between(rng, g[0], g[1]), between(rng, g[2], g[3])]);
    }
    targets.push({ gate, dir, dull, echo, start, glow, distance });
    from = gate;
  }
  return targets;
}

/** What every number of the dial gives away while this target is sought. */
export function tellsFor(vault: Vault, target: Target): Tells {
  const live: number[] = [];
  const back: number[] = [];
  const warm: boolean[] = [];
  const reach = vault.reach;
  for (let n = 0; n < vault.dial; n += 1) {
    /** Clicks still to go from n to a place, turning the target's way. */
    const ahead = (place: number): number => wrap((place - n) * target.dir, vault.dial);
    let feel = 0;
    const toGate = ahead(target.gate);
    if (toGate === 0) feel = FULL;
    else if (toGate <= reach) feel = reach - toGate + 1;
    let echoHere = false;
    for (const place of target.echo) {
      const to = ahead(place);
      if (to === 0) {
        feel = FULL;
        echoHere = true;
      } else if (to <= reach) feel = Math.max(feel, reach - to + 1);
    }
    // A false start feels just like the number on the way to it (play() makes it dead after the first time).
    for (const place of target.start) {
      const to = ahead(place);
      if (to === 0) feel = FULL;
      else if (to <= reach) feel = Math.max(feel, reach - to + 1);
    }
    // A dull one is the run-up to a number that is not there: strongest on its own place, never full.
    for (const place of target.dull) {
      const to = ahead(place);
      if (to < reach) feel = Math.max(feel, reach - to);
    }
    let glows = false;
    for (const [place, before, after] of target.glow) {
      const to = ahead(place);
      if (to <= before || vault.dial - to <= after) glows = true;
    }
    live.push(feel);
    back.push(echoHere ? FULL : 0);
    warm.push(glows);
  }
  return { live, back, warm };
}

/** What the hand and the eye get from the dial as it stands. */
export interface Sense {
  /** The feel: 0 to 4. 0 while blurred. */
  readonly feel: number;
  /** The dial glows amber: a number, or a false tell, is near. */
  readonly warm: boolean;
  /** The last click came too fast to feel anything; the dial settles a moment later. */
  readonly blurred: boolean;
  /** The dial was turned back, against the arrows. */
  readonly numb: boolean;
}

/** A vault being opened. */
export interface Play {
  readonly vault: Vault;
  readonly combination: readonly Target[];
  /** Which number of the combination is sought: 0 for the first. */
  at: number;
  /** The number the dial stands on. */
  pos: number;
  tells: Tells;
  sense: Sense;
  /** Wrong tries so far. */
  strikes: number;
  /** Of those, the ones the alarm does not count: made in a relaxed game before it was switched off in this vault. */
  spared: number;
  /** A clue was taken. */
  clue: boolean;
  /**
   * The noise that dies away: fast spins and clicks in the guard's light. Slips (wrong tries) make noise that stays.
   * Out of NOISE_FULL, with the slips' share (noise()).
   */
  loose: number;
  /** The last click came sooner than the vault's limit after the one before. */
  fast: boolean;
  /** False starts of the number sought that the dial has already come to: dead now. */
  spent: number[];
}

const still = (tells: Tells, pos: number): Sense => ({ feel: tells.live[pos], warm: tells.warm[pos], blurred: false, numb: false });

export function startPlay(vault: Vault, rng: Rng): Play {
  const combination = makeCombination(vault, rng, 0);
  const tells = tellsFor(vault, combination[0]);
  return { vault, combination, at: 0, pos: 0, tells, sense: still(tells, 0), strikes: 0, spared: 0, clue: false, fast: false, loose: 0, spent: [] };
}

/** The number that is sought now. */
export const target = (play: Play): Target => play.combination[Math.min(play.at, play.combination.length - 1)];

/**
 * One click of the wheel: 1 clockwise, -1 the other way; `sinceLast` is the time since the click before, in ms.
 * Returns true when the dial has just come into a glow.
 *
 * The dial blurs only on the second fast click in a row: a wheel's clicks never come quite evenly, and one that
 * comes early in a slow, careful turn must not hide the number.
 */
export function turn(play: Play, delta: 1 | -1, sinceLast: number): boolean {
  const wasWarm = play.sense.warm;
  play.pos = wrap(play.pos + delta, play.vault.dial);
  const numb = delta !== target(play).dir;
  const fast = sinceLast < play.vault.blurMs;
  const blurred = fast && play.fast;
  play.fast = fast;
  const warm = !numb && play.tells.warm[play.pos];
  const feel = blurred ? 0 : numb ? play.tells.back[play.pos] : forwardFeel(play);
  play.sense = { feel, warm, blurred, numb };
  return warm && !wasWarm;
}

/** The feel coming to the dial's number the right way: a false start is full the first time only. */
function forwardFeel(play: Play): number {
  if (!target(play).start.includes(play.pos)) return play.tells.live[play.pos];
  if (play.spent.includes(play.pos)) return 0;
  play.spent.push(play.pos);
  return FULL;
}

/** The dial has stood still for a moment: what a click that came too fast hid is felt now. */
export function settle(play: Play): void {
  if (!play.sense.blurred) return;
  const numb = play.sense.numb;
  play.sense = { feel: numb ? play.tells.back[play.pos] : forwardFeel(play), warm: play.sense.warm, blurred: false, numb };
}

export type Pressed = "set" | "open" | "wrong" | "alarm";

/**
 * The wheel is pressed to try the number the dial stands on. "set": it was the number, and the next one is
 * sought the other way; "open": it was the last one; "wrong": it was not; "alarm": and that was one try too many
 * (never with `relaxed`).
 */
export function press(play: Play, relaxed: boolean): Pressed {
  if (play.pos !== target(play).gate) {
    play.strikes += 1;
    return !relaxed && caught(play) ? "alarm" : "wrong";
  }
  play.at += 1;
  play.spent = [];
  if (play.at >= play.combination.length) return "open";
  play.tells = tellsFor(play.vault, target(play));
  play.sense = still(play.tells, play.pos);
  return "set";
}

/** The wrong tries the alarm counts. */
export const counted = (play: Play): number => play.strikes - play.spared;

/**
 * The stars a vault opened in `seconds` earns: one for the door, two with no slip, three with no slip, no clue and in
 * good time. A clue costs the third star.
 */
export function stars(play: Play, seconds: number): number {
  if (play.strikes > 0) return 1;
  if (play.clue) return 2;
  return seconds <= play.vault.par ? 3 : 2;
}

// ---------------------------------------------------------------- noise

/** A full noise meter: the guard hears it, and the job is over. */
export const NOISE_FULL = 300;
/** A click too fast to feel. */
export const SPIN_NOISE = 6;
/** A click while the guard's torch is out. */
export const LIGHT_NOISE = 40;
/** How much loose noise dies away each second, once the dial has been quiet for QUIET_MS. */
export const NOISE_DECAY = 5;
export const QUIET_MS = 2000;

/** The vault has a noise meter: one with slips counted (a relaxed game has none). */
export const noisy = (play: Play): boolean => play.vault.tries > 0;

/** The noise a slip makes, and keeps: as many slips as the vault allows fill the meter on their own. */
export const slipNoise = (play: Play): number => Math.ceil(NOISE_FULL / Math.max(1, play.vault.tries));

/** The noise now: the slips', which stays, and the loose noise, which dies away. */
export const noise = (play: Play): number => (noisy(play) ? Math.min(NOISE_FULL, counted(play) * slipNoise(play) + play.loose) : 0);

/** The guard has heard enough. */
export const caught = (play: Play): boolean => noisy(play) && noise(play) >= NOISE_FULL;

/** Makes noise; true when that fills the meter. */
export function makeNoise(play: Play, amount: number): boolean {
  if (!noisy(play)) return false;
  play.loose = Math.min(NOISE_FULL, play.loose + amount);
  return caught(play);
}

/** A second of quiet: the loose noise dies down a little. True when the meter changed. */
export function quieten(play: Play): boolean {
  if (play.loose <= 0) return false;
  play.loose = Math.max(0, play.loose - NOISE_DECAY);
  return true;
}

// ---------------------------------------------------------------- the clue

/** The clue: the stretch of the dial the number sought lies in, five numbers on a small dial and ten on a big one. */
export function clueRange(play: Play): readonly [number, number] {
  const width = play.vault.dial <= 30 ? 5 : 10;
  const low = Math.floor(target(play).gate / width) * width;
  return [low, Math.min(play.vault.dial - 1, low + width - 1)];
}
