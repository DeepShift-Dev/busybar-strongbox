// A vault opened: the door swings open (an animation the BUSY Bar plays), then the stars come one by one, and a
// little later the display says which control goes on (BUSY's guidelines: a screen that waits says so).
import { createTimer } from "./timer.ts";

/** How long the door takes to swing open: the length of animations/door.anim. */
const DOOR_MS = 2500;
/** The stars appear this far apart. */
const STAR_MS = 420;
/** The hint follows the last star after this long, once the loot's name has been read. */
const HINT_MS = 4000;

export interface Reveal {
  /** The stars earned, and how many of them are showing. */
  readonly earned: number;
  readonly lit: number;
  /** The moment has passed: the display says what to press. */
  readonly hinted: boolean;
  /** Plays the door, then `opened` once it is open, then the stars, then the hint. */
  start(earned: number, opened: () => void): void;
  /** Shows every star at once. False when they were all showing already. */
  showAll(): boolean;
  /** The door still swinging: it is open at once (`opened` runs now), with every star. False when it was open. */
  finish(): boolean;
  /** The hint after a while, with no door or stars first (the end, after the last vault). */
  hintLater(): void;
  /** The hint at once, if it is still to come. False when it was showing already, or nothing is waiting for it. */
  hintNow(): boolean;
  stop(): void;
}

/** `star` is called for each star as it appears, and `hint` when the hint is due. */
export function createReveal(star: () => void, hint: () => void): Reveal {
  const doorTimer = createTimer();
  const starTimer = createTimer();
  const hintTimer = createTimer();
  let earned = 0;
  let lit = 0;
  let hinted = false;
  /** What runs once the door is open, while it is still swinging. */
  let whenOpen: (() => void) | null = null;

  /** The hint is on its way: the stars are all out and the loot's name is being read. */
  let hintDue = false;

  const hintLater = (): void => {
    hinted = false;
    hintDue = true;
    hintTimer.start(HINT_MS, () => {
      hintDue = false;
      hinted = true;
      hint();
    });
  };

  const nextStar = (): void => {
    if (lit >= earned) {
      hintLater();
      return;
    }
    lit += 1;
    star();
    starTimer.start(STAR_MS, nextStar);
  };

  return {
    get earned(): number {
      return earned;
    },
    get lit(): number {
      return lit;
    },
    get hinted(): boolean {
      return hinted;
    },
    start(stars: number, opened: () => void): void {
      earned = stars;
      lit = 0;
      hinted = false;
      hintDue = false;
      hintTimer.cancel();
      whenOpen = opened;
      doorTimer.start(DOOR_MS, () => {
        whenOpen = null;
        opened();
        starTimer.start(STAR_MS, nextStar);
      });
    },
    showAll(): boolean {
      if (lit >= earned) return false;
      starTimer.cancel();
      lit = earned;
      hintLater();
      return true;
    },
    finish(): boolean {
      const opened = whenOpen;
      if (opened === null) return false;
      whenOpen = null;
      doorTimer.cancel();
      lit = earned;
      hintLater();
      opened();
      return true;
    },
    hintLater,
    hintNow(): boolean {
      if (!hintDue) return false;
      hintTimer.cancel();
      hintDue = false;
      hinted = true;
      return true;
    },
    stop(): void {
      doorTimer.cancel();
      starTimer.cancel();
      hintTimer.cancel();
      whenOpen = null;
      hinted = false;
      hintDue = false;
    },
  };
}
