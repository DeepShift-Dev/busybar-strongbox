// The cards: before a safe's dial, its name and what is new in the job until those cards have
// been shown to their end (before the second job, the guard on his rounds and the noise meter; each control moves on one
// card, and after the last the view zooms in); and the first-launch tips, one control a card, before the
// start screen (or at every launch, with Show tips on Always). The tips are "guided", as in every app of the set:
// each control moves on one card and does nothing else, a turn of the wheel counts once in 0.6 s, the cards still
// move on by themselves, and Back puts them away (main.ts).
import type { Button } from "./buttons.ts";
import { briefed, type Progress } from "./store.ts";
import { createTimer } from "./timer.ts";
import { VAULTS } from "./vaults.ts";

/**
 * Two lines: what it is about, and what to know. A tip card also pictures the button it teaches; "meter" shows the
 * noise meter at its place on the dial screen, filling; "place" pictures the place the job breaks into, at night.
 */
export type TextCard = readonly [top: string, bottom: string, picture?: Button | "meter" | "place"];
/** A card that is an animation with the display to itself, for `ms`: the guard on his rounds. */
export interface SceneCard {
  readonly scene: string;
  readonly ms: number;
}
export type Card = TextCard | SceneCard;

/**
 * The hints before the first vault: one control a card, and what it does, beside a picture of that button. Each line
 * has 56 px beside the picture (tools/test_flow.ts measures them).
 */
export const HINTS: readonly TextCard[] = [
  ["TURN THE DIAL", "follow arrows", "turn"],
  ["TURN SLOWLY", "the pin rises", "turn"],
  ["PRESS OK", "on a gold pin", "ok"],
  ["START", "gives a clue", "start"],
  ["BACK", "leaves the safe", "back"],
];

/** How long the card with the vault's name stays, and each one after it. */
export const NAME_CARD_MS = 2400;
export const CARD_MS = 2600;
/**
 * In guided cards, a turn this soon after a card came up does not move it on: one turn of the wheel sends several
 * clicks, and the rest of a turn that moved on one card must not skip the next.
 */
export const TURN_GUARD_MS = 600;

/** The cards before job `place` (from 0): its name, then what is new in it, until those have been shown to their end. */
export function cardsFor(place: number, progress: Progress): Card[] {
  const vault = VAULTS[place];
  const cards: Card[] = [[`JOB ${place + 1}`, vault.name, "place"]];
  if (!briefed(progress, place)) cards.push(...vault.fresh);
  return cards;
}

/** The card before safe `k` (from 0) of the Night Shift: the first says what the night is. */
export function nightCards(k: number): Card[] {
  return k === 0 ? [["NIGHT SHIFT", "safes till caught"]] : [[`SAFE ${k + 1}`, "a little harder"]];
}

export interface CardShow {
  /** The card showing; null when none is. */
  readonly current: Card | null;
  /** The cards are the tips: each control moves on one card. */
  readonly guided: boolean;
  /** How long the card showing has been up, in ms. */
  readonly shownFor: number;
  start(cards: Card[], guided: boolean): void;
  /** A control while the cards are guided: the next card, or the end after the last. A turn too soon counts for nothing. */
  step(turn: boolean): void;
  stop(): void;
}

/** Shows cards one after another: `next` when the card changes, `done` after the last. */
export function createCardShow(next: () => void, done: () => void, now: () => number = Date.now): CardShow {
  const timer = createTimer();
  let cards: Card[] = [];
  let guided = false;
  let shownAt = 0;

  const advance = (): void => {
    cards.shift();
    if (cards.length === 0) {
      timer.cancel();
      done();
      return;
    }
    shownAt = now();
    const card = cards[0];
    timer.start("scene" in card ? card.ms : CARD_MS, advance);
    next();
  };

  return {
    get current(): Card | null {
      return cards.length > 0 ? cards[0] : null;
    },
    get guided(): boolean {
      return guided && cards.length > 0;
    },
    get shownFor(): number {
      return now() - shownAt;
    },
    start(list: Card[], withTips: boolean): void {
      cards = list.slice();
      guided = withTips;
      shownAt = now();
      timer.start(NAME_CARD_MS, advance);
    },
    step(turn: boolean): void {
      if (cards.length === 0) return;
      if (turn && now() - shownAt < TURN_GUARD_MS) return;
      advance();
    },
    stop(): void {
      timer.cancel();
      cards = [];
      guided = false;
    },
  };
}
