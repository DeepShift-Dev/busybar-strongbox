// Words shown over the dial or the list for a moment: a number found, a wrong try, a clue, a tip, a locked vault.
import { createTimer } from "./timer.ts";

export interface Words {
  readonly top: string;
  readonly bottom: string;
  readonly color: string;
  /** A number was found: shown beside the lock's pins, `set` of `of` in line. */
  readonly found?: { readonly number: number; readonly nextDir: 1 | -1; readonly set: number; readonly of: number };
  /** The words ask a question that the same control answers. */
  readonly asks?: "clue";
}

export interface WordsOverlay {
  readonly current: Words | null;
  /** Shows `words` for `ms`; for the first `hold` of it, the wheel cannot put them away. */
  show(words: Words, ms: number, hold?: number): void;
  clear(): void;
  /** The wheel may put the words away now. */
  readonly yields: boolean;
}

/** `ended` is called when words go away by themselves. */
export function createWords(ended: () => void): WordsOverlay {
  const timer = createTimer();
  let current: Words | null = null;
  let heldUntil = 0;
  return {
    get current(): Words | null {
      return current;
    },
    show(words: Words, ms: number, hold = 0): void {
      current = words;
      heldUntil = Date.now() + hold;
      timer.start(ms, () => {
        current = null;
        ended();
      });
    },
    clear(): void {
      current = null;
      timer.cancel();
    },
    get yields(): boolean {
      return Date.now() >= heldUntil;
    },
  };
}
