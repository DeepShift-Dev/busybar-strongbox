// The Night Shift: once all ten jobs are open, safes come one after another until the guard catches you or the clock
// runs out. Each is a little harder than the one before; the haul grows with each, and the best night is kept.
// Every safe stays within what the ten jobs already ask of a hand (tools/test_flow.ts checks the bounds).
import { MID, NARROW, type Glow, type Vault } from "./vaults.ts";

/** Loose noise carried from one safe to the next: half of what the meter showed when the door opened. */
export const NOISE_CARRIED = 0.5;
/** What a safe of the night is worth: this much more for each safe. */
export const NIGHT_TAKE = 50000;

const step = (k: number, every: number, most: number): number => Math.min(most, Math.floor(k / every));

/** The night's safe number `k` (from 0). */
export function nightVault(k: number): Vault {
  const count = 3 + step(k, 3, 2);
  const glows: (Glow | null)[] = [MID, MID, NARROW, NARROW, NARROW, null];
  return {
    name: `Safe ${k + 1}`,
    loot: "Cash!",
    art: `loot${k % 10}`,
    take: NIGHT_TAKE * (k + 1),
    patrol: [Math.max(10, 24 - 2 * k), Math.max(14, 30 - 2 * k)],
    dial: [40, 40, 50, 50, 60][Math.min(4, k)],
    count,
    reach: Math.max(0, 2 - step(k, 2, 2)),
    blurMs: Math.min(230, 150 + 20 * k),
    glow: k < glows.length ? glows[k] : k % 2 === 0 ? NARROW : null,
    dull: [0, Math.min(1, step(k, 2, 1))],
    echo: k < 2 ? [0, 0] : [Math.min(1, step(k, 4, 1)), Math.min(2, 1 + step(k, 4, 1))],
    starts: [Math.min(1, k), Math.min(2, 1 + step(k, 3, 1))],
    tries: 3,
    clock: 45 * count,
    par: 0,
    fresh: [],
    tip: ["Safes until you are caught, each", "a little harder. Noise carries."],
  };
}
