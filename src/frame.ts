// What the displays show, worked out from a view of the app alone: no timers, no requests, nothing kept. main.ts
// gathers the view and asks for the frame; this file says what each screen looks like.
import type { Card } from "./cards.ts";
import type { ClockView } from "./clock.ts";
import type { Play } from "./game.ts";
import { target } from "./game.ts";
import type { GuardState } from "./guard.ts";
import type { Element } from "./screen.ts";
import type { Progress, SavedNight } from "./store.ts";
import { allOpen, totalStars } from "./store.ts";
import { VAULTS } from "./vaults.ts";
import type { Words } from "./words.ts";
import { finaleBack, menuBack, tipsBack, titleBack, vaultBack } from "./back.ts";
import { ERASE_HELP, LEAVE_HELP, LIST_HELP, PLAY_HELP, START_OVER_HELP, TIPS_HELP, TITLE_CONTINUE_HELP, TITLE_HELP } from "./help.ts";
import { titleFront, cardFront, meterCardFront, placeFront, sceneFront, dialFront, doorFront, eraseFront, finaleFront, foundFront, leaveFront, lostFront, menuFront, tipFront, wonFront, type Entry } from "./front.ts";

/**
 * The screens: the title played at launch, the start screen, the first-launch tips before it, the list, "erase all?",
 * the cards before a safe, the zoom into it, the dial, "leave?", the door opening, the loot and
 * stars, caught, and the end after the last job.
 */
export type Mode = "intro" | "title" | "tips" | "menu" | "erase" | "cards" | "zoom" | "play" | "leave" | "opening" | "won" | "caught" | "lost" | "escape" | "finale";

/** A Night Shift under way: which safe (from 0), the haul so far, and whether it beat the best night. */
export interface NightView {
  readonly safe: number;
  readonly haul: number;
  readonly newBest: boolean;
}

/** Everything the displays tell, at one moment. */
export interface View {
  readonly mode: Mode;
  /** The list: which entry the wheel is on. */
  readonly cursor: number;
  /** The list or "Erase all?": a press it does not take nudges the words a pixel aside (-1, 0 or 1). */
  readonly nudge: number;
  readonly record: Progress;
  /** The job being cracked (its place in the list, -1 in the Night Shift), its game, and whether it is a relaxed one. */
  readonly place: number;
  readonly play: Play | null;
  readonly relaxed: boolean;
  /** The safe's clock while it has one. */
  readonly clock: ClockView | null;
  /** The noise meter, 0 to 1, or null; the guard's round. */
  readonly noise: number | null;
  readonly guard: GuardState;
  readonly card: Card | null;
  readonly words: Words | null;
  /** Door open: the seconds it took, the stars it earned, and how many of them are showing. */
  readonly took: number;
  readonly earned: number;
  readonly lit: number;
  /** Door open or the end: the moment has passed, and the display says what to press. */
  readonly hinted: boolean;
  readonly lostWhy: "caught" | "time";
  /** The Night Shift, while one is under way; a night left partway, which the start screen offers to go on with. */
  readonly night: NightView | null;
  readonly saved: SavedNight | null;
}

/** The list: the ten jobs, the Night Shift once all ten are open, and "Start over" once anything was won. */
export function listEntries(record: Progress): Entry[] {
  const list: Entry[] = VAULTS.map((_vault, place) => ({ kind: "job", place }) as const);
  if (allOpen(record)) list.push({ kind: "night" });
  if (totalStars(record) > 0) list.push({ kind: "reset" });
  return list;
}

export const entries = (record: Progress): number => listEntries(record).length;

/** The entry at `cursor`, or the first job when the list is shorter. */
export const entryAt = (record: Progress, cursor: number): Entry => listEntries(record)[cursor] ?? { kind: "job", place: 0 };

function dial(play: Play, view: View): Element[] {
  const vault = play.vault;
  const sense = play.sense;
  return dialFront({
    dial: vault.dial,
    pos: play.pos,
    feel: sense.feel,
    warm: sense.warm,
    blurred: sense.blurred,
    numb: sense.numb,
    dir: target(play).dir,
    at: play.at,
    count: vault.count,
    noise: view.noise,
    guard: view.guard,
    clock: view.clock,
  });
}

export function frontFor(view: View): Element[] {
  const words = view.words;
  if (words !== null && (view.mode === "menu" || view.mode === "play")) {
    const found = words.found;
    return found === undefined ? cardFront(words.top, words.bottom, words.color) : foundFront(found.number, found.nextDir, found.set, found.of);
  }
  switch (view.mode) {
    case "intro":
      return sceneFront("intro");
    case "zoom":
      return sceneFront(view.place >= 0 ? `zoom${view.place}` : "zoomn");
    case "title":
      return titleFront(view.record, view.saved !== null);
    case "menu":
      return menuFront(entryAt(view.record, view.cursor), view.record, view.nudge);
    case "erase":
      return eraseFront(view.nudge);
    case "tips":
    case "cards": {
      const card = view.card;
      if (card === null) return [];
      if ("scene" in card) return sceneFront(card.scene);
      if (card[2] === undefined) return cardFront(card[0], card[1]);
      if (card[2] === "place") return view.place >= 0 ? placeFront(view.place, card[0], card[1]) : cardFront(card[0], card[1]);
      return card[2] === "meter" ? meterCardFront(card[0], card[1]) : tipFront(card[0], card[1], card[2]);
    }
    case "leave":
      return leaveFront(view.play?.at ?? 0);
    case "opening":
      return doorFront();
    case "won": {
      if (view.play === null) return [];
      const last = view.night === null && view.place >= VAULTS.length - 1;
      return wonFront(view.play.vault, view.lit, view.hinted, last ? "OK: THE END" : "OK: NEXT", view.night === null);
    }
    case "caught":
      return sceneFront("caught");
    case "lost":
      return lostFront(view.lostWhy, view.night !== null);
    case "escape":
      return sceneFront("escape");
    case "finale":
      return finaleFront(view.record, view.hinted);
    case "play":
      return view.play === null ? [] : dial(view.play, view);
  }
}

export function backFor(view: View): Element[] {
  const { mode, play } = view;
  if (mode === "title" || mode === "intro") return titleBack(view.record, view.saved, view.saved !== null ? TITLE_CONTINUE_HELP : TITLE_HELP);
  if (mode === "tips") return tipsBack(TIPS_HELP);
  if (mode === "menu" || mode === "erase") {
    const entry = entryAt(view.record, view.cursor);
    const help = mode === "erase" ? ERASE_HELP : entry.kind === "reset" ? START_OVER_HELP : LIST_HELP;
    return menuBack(view.cursor, view.record, listEntries(view.record), help);
  }
  if (mode === "finale" || mode === "escape" || play === null) return finaleBack(view.record);
  const phase = mode === "opening" || mode === "won" ? "won" : mode === "lost" || mode === "caught" ? "lost" : "play";
  const help = mode === "leave" ? LEAVE_HELP : PLAY_HELP;
  return vaultBack({
    place: view.place,
    play,
    phase,
    help,
    relaxed: view.relaxed,
    guard: view.guard,
    took: view.took,
    earned: view.earned,
    why: view.lostWhy,
    night: view.night,
    best: view.record.night,
  });
}
