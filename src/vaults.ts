import type { Card } from "./cards.ts";

// The ten jobs of the heist, easiest first. Each one adds something to the one before: the noise meter and the guard,
// a third number and false tells, false starts, a clock, a fainter dial, echoes, no glow, one tick. tools/simulate.py holds the same table and plays every vault thousands of
// times; keep the two alike.

/** How far the dial glows around a number: the fewest and most numbers before it, and after it. */
export type Glow = readonly [beforeFewest: number, beforeMost: number, afterFewest: number, afterMost: number];

export interface Vault {
  /** The vault's name, short enough for the front display. */
  readonly name: string;
  /** What is inside, as the display says it when the door opens. */
  readonly loot: string;
  /** The loot's animation: animations/<art>.anim. */
  readonly art: string;
  /** How many numbers the dial has: 0 to dial - 1. */
  readonly dial: number;
  /** How many numbers the combination has. */
  readonly count: number;
  /** How many numbers before the right one the feel bar starts to grow: 3 is plain, 0 only the number itself. */
  readonly reach: number;
  /** Clicks closer together than this many ms are too fast to feel anything. */
  readonly blurMs: number;
  /** How far the dial glows amber around a number; null for a dial that never glows. */
  readonly glow: Glow | null;
  /** False tells of the dull kind for each number, fewest and most: the bar grows and never fills. */
  readonly dull: readonly [number, number];
  /** False tells of the echo kind, fewest and most: a full bar that also shows when the dial is turned back. */
  readonly echo: readonly [number, number];
  /** False starts for each number, fewest and most: a full bar the first time, dead when the dial comes back. */
  readonly starts: readonly [number, number];
  /** Wrong tries (slips) that fill the noise meter on their own; 0 for a vault with no noise meter. */
  readonly tries: number;
  /** Seconds on the clock; 0 for a vault with no clock. */
  readonly clock: number;
  /** Open it within this many seconds, with no wrong try and no clue, for the third star. */
  readonly par: number;
  /** What is new in this vault, as cards of two lines each; none for the first. */
  readonly fresh: readonly Card[];
  /** The take, in dollars: what the loot is worth. */
  readonly take: number;
  /** The guard's rounds: the fewest and most seconds between two; [0, 0] for a vault with no guard. */
  readonly patrol: readonly [number, number];
  /** The same, in a sentence or two for the back display. */
  readonly tip: readonly [string, string];
}

/** The guard on his rounds, before the second job: the length of animations/guard.anim, and a moment of the empty room. */
export const GUARD_SCENE_MS = 5000;
/** Job 2's zoom first shows the guard walking past its safe: animations/zoom1.anim is this much longer than the rest. */
export const GUARD_WALK_MS = 2400;
/** The job whose zoom shows him: the first with a guard. */
export const WALK_JOB = 1;

const WIDE: Glow = [5, 7, 2, 3];
export const MID: Glow = [4, 6, 1, 3];
export const NARROW: Glow = [2, 4, 1, 2];
const NONE: readonly [number, number] = [0, 0];

export const VAULTS: readonly Vault[] = [
  {
    name: "Corner Shop", loot: "The takings!", art: "loot0", take: 200, patrol: NONE,
    dial: 20, count: 2, reach: 3, blurMs: 70, glow: WIDE, dull: [0, 0], echo: [0, 0], starts: [0, 0], tries: 0, clock: 0, par: 15,
    fresh: [["TWO NUMBERS", "then turn back"]],
    tip: ["Turn slowly the way the arrows", "run. Pin gold: press OK."],
  },
  {
    name: "Pawn Shop", loot: "A gold watch!", art: "loot1", take: 900, patrol: [28, 36],
    dial: 30, count: 2, reach: 3, blurMs: 110, glow: WIDE, dull: [0, 0], echo: [0, 0], starts: [0, 0], tries: 3, clock: 0, par: 23,
    fresh: [{ scene: "guard", ms: GUARD_SCENE_MS }, ["THE GUARD", "hears noise", "meter"], ["5 STEPS: CAUGHT", "slips, fast spins"], ["TORCH OUT", "freeze in the light"]],
    tip: ["Slips and fast spins are noise.", "Torch out: freeze till it goes."],
  },
  {
    name: "Hotel Safe", loot: "Pearls!", art: "loot2", take: 2500, patrol: [26, 34],
    dial: 30, count: 3, reach: 2, blurMs: 110, glow: MID, dull: [1, 1], echo: [0, 0], starts: [0, 0], tries: 3, clock: 0, par: 33,
    fresh: [["FALSE TELLS", "pin stops short"]],
    tip: ["A false tell: the pin rises,", "then drops. It is never gold."],
  },
  {
    name: "Art Dealer", loot: "A painting!", art: "loot3", take: 8000, patrol: [24, 32],
    dial: 40, count: 3, reach: 2, blurMs: 150, glow: MID, dull: [0, 1], echo: [0, 0], starts: [1, 1], tries: 3, clock: 0, par: 56,
    fresh: [["FALSE STARTS", "gold, but fake"], ["TEST A GOLD PIN", "back off, try again"]],
    tip: ["A false start lights the pin too.", "Back off, try again: dead if fake."],
  },
  {
    name: "Jeweller", loot: "A ruby ring!", art: "loot4", take: 15000, patrol: [22, 30],
    dial: 40, count: 3, reach: 2, blurMs: 150, glow: MID, dull: [0, 1], echo: [0, 0], starts: [1, 1], tries: 3, clock: 80, par: 56,
    fresh: [["A CLOCK", "be out in time"]],
    tip: ["The clock starts with your", "first turn. Spin, then go slow."],
  },
  {
    name: "Casino", loot: "The chips!", art: "loot5", take: 40000, patrol: [20, 28],
    dial: 40, count: 3, reach: 1, blurMs: 150, glow: NARROW, dull: [1, 1], echo: [0, 0], starts: [1, 1], tries: 3, clock: 80, par: 56,
    fresh: [["A FAINT DIAL", "pin rises late"]],
    tip: ["The pin rises only one number", "ahead. Slow down in the glow."],
  },
  {
    name: "Museum", loot: "A gold mask!", art: "loot6", take: 90000, patrol: [18, 26],
    dial: 40, count: 4, reach: 2, blurMs: 190, glow: MID, dull: [0, 0], echo: [1, 1], starts: [0, 1], tries: 3, clock: 100, par: 74,
    fresh: [["ECHO FAKES", "tick both ways"]],
    tip: ["A fake lights the pin when you", "turn back over it too. Test it."],
  },
  {
    name: "City Bank", loot: "Gold bars!", art: "loot7", take: 250000, patrol: [16, 24],
    dial: 50, count: 4, reach: 1, blurMs: 190, glow: null, dull: [0, 1], echo: [0, 1], starts: [1, 1], tries: 3, clock: 125, par: 90,
    fresh: [["COLD STEEL", "no warm glow"]],
    tip: ["This dial never glows. Feel", "your way round, number by number."],
  },
  {
    name: "The Mint", loot: "New coins!", art: "loot8", take: 600000, patrol: [15, 22],
    dial: 60, count: 4, reach: 0, blurMs: 230, glow: NARROW, dull: [0, 0], echo: [1, 1], starts: [1, 1], tries: 3, clock: 150, par: 112,
    fresh: [["ONE TICK", "no warning"]],
    tip: ["The pin lights on the number", "alone. Creep through the glow."],
  },
  {
    name: "Treasury", loot: "The crown!", art: "loot9", take: 1000000, patrol: [14, 20],
    dial: 60, count: 5, reach: 0, blurMs: 230, glow: null, dull: [0, 0], echo: [1, 2], starts: [1, 2], tries: 2, clock: 190, par: 146,
    fresh: [["LAST JOB", "2 slips: caught"]],
    tip: ["Five numbers, no glow, fakes of", "every kind, two slips. Good luck."],
  },
];
