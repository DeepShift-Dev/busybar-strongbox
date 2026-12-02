// The guard's rounds, in a vault that has a guard. Every so often footsteps come near: the safecracker beside the dial
// glances aside and the torch's glow grows at the edge. Then the guard steps in and sweeps his beam over him: a click
// while it is out makes a lot of noise. Then the guard walks on, and the next round comes some seconds later. The first
// round of a job comes soon, so that every job with a guard shows him; and a loud noise brings him round at once.
import type { Rng } from "./game.ts";
import { createTimer } from "./timer.ts";

/** away: no guard; near: footsteps, the glow comes; here: the torch is out, freeze. */
export type GuardState = "away" | "near" | "here";

/** How long the footsteps come before the torch, and how long the torch stays out (animations/watch*.anim). */
export const NEAR_MS = 1600;
export const HERE_MS = 3000;
/** The first round of a job comes this many seconds after the first control, fewest and most. */
export const FIRST_ROUND: readonly [number, number] = [7, 11];
/** Heard: the footsteps start this soon, unless a round ended less than HEARD_REST_MS ago. */
export const HEARD_MS = 700;
export const HEARD_REST_MS = 5000;

export interface Guard {
  readonly state: GuardState;
  /** The time spent on rounds so far, in ms: the dial cannot be seen, so it does not count against the third star. */
  readonly held: number;
  /** Starts the rounds: the first comes soon, the rest a gap of `patrol` seconds apart. Nothing for a vault with no guard. */
  start(patrol: readonly [number, number]): void;
  /** A loud noise: the guard comes to look at once (not while a round is on, nor just after one). */
  heard(): void;
  stop(): void;
}

/** `changed` is called whenever the guard comes near, is here, or walks on. */
export function createGuard(rng: Rng, changed: (state: GuardState) => void, now: () => number = Date.now): Guard {
  const timer = createTimer();
  let state: GuardState = "away";
  let gap: readonly [number, number] = [0, 0];
  let held = 0;
  /** When the round under way began, and when the last one ended (0: none yet). */
  let roundAt = 0;
  let endedAt = 0;
  /** A noise has already called him: he is on his way. */
  let called = false;

  const become = (next: GuardState): void => {
    state = next;
    changed(next);
  };

  const round = (): void => {
    called = false;
    roundAt = now();
    become("near");
    timer.start(NEAR_MS, () => {
      become("here");
      timer.start(HERE_MS, () => {
        const at = now();
        held += at - roundAt;
        endedAt = at;
        become("away");
        later(gap);
      });
    });
  };

  const later = (range: readonly [number, number]): void => {
    const seconds = range[0] + rng() * (range[1] - range[0]);
    timer.start(Math.round(seconds * 1000), round);
  };

  return {
    get state(): GuardState {
      return state;
    },
    get held(): number {
      return held + (state === "away" ? 0 : now() - roundAt);
    },
    start(patrol: readonly [number, number]): void {
      timer.cancel();
      state = "away";
      called = false;
      gap = patrol;
      if (patrol[1] > 0) later([Math.min(FIRST_ROUND[0], patrol[0]), Math.min(FIRST_ROUND[1], patrol[1])]);
    },
    heard(): void {
      if (gap[1] <= 0 || state !== "away" || called) return;
      if (endedAt !== 0 && now() - endedAt < HEARD_REST_MS) return;
      called = true;
      timer.start(HEARD_MS, round);
    },
    stop(): void {
      timer.cancel();
      state = "away";
      called = false;
      gap = [0, 0];
    },
  };
}
