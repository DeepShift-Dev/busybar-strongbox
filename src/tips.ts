// Tips for a player still learning, each given once while the app runs: what happened when the dial went past the
// number it was on without a press.
import { AMBER } from "./elements.ts";
import type { Progress } from "./store.ts";
import type { Words } from "./words.ts";

/** Tips are given until this vault (from 0) has been opened once: by then the hand knows. */
const LEARNED_AT = 2;

/** The player is still learning. */
export const learning = (progress: Progress): boolean => progress.stars[LEARNED_AT] === 0;

const PASSED: Words = { top: "PASSED IT", bottom: "turn back a bit", color: AMBER };
const SPUN: Words = { top: "TOO FAST", bottom: "spun past it", color: AMBER };

export interface Tips {
  /** The tip for going past the number, slowly or spun past; null once it was given. */
  next(spun: boolean): Words | null;
  /** All may be given again (the progress was erased). */
  reset(): void;
}

export function createTips(): Tips {
  const given = new Set<Words>();
  return {
    next(spun: boolean): Words | null {
      const tip = spun ? SPUN : PASSED;
      if (given.has(tip)) return null;
      given.add(tip);
      return tip;
    },
    reset(): void {
      given.clear();
    },
  };
}
