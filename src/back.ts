// The back display (160x80, grey), the player's notebook. In the list: every job with its stars and best time, the
// best Night Shift, and the haul. On a job: the numbers found so far with the way each is turned, how it stands (the
// tries left, the guard), what is new here, what the third star asks for, and the controls. It is redrawn only when
// something it tells changes, never per click.
import type { Play } from "./game.ts";
import { NOISE_FULL, counted, noise, noisy, slipNoise } from "./game.ts";
import type { GuardState } from "./guard.ts";
import type { Element } from "./screen.ts";
import type { Night, Progress, SavedNight } from "./store.ts";
import { haul, totalStars, unlocked } from "./store.ts";
import { VAULTS } from "./vaults.ts";
import type { Entry } from "./front.ts";
import { BACK_LEFT, BACK_RIGHT, DIM, FAINT, SOFT, WHITE, backRule, backText, clockText, money, plural } from "./elements.ts";
import { FINALE_HELP, LAST_WON_HELP, LOST_HELP, NIGHT_LOST_HELP, WON_HELP, type Help } from "./help.ts";

const TITLE_Y = 3;
const RULE_Y = 14;
// Small capitals stand 2 px below their y (BUSY's guidelines keep tiny letters off the back display): the two help
// lines in rows 66 to 70 and 74 to 78.
const HELP_Y = 64;
const HELP_PITCH = 8;
/** The list: five rows of 9 px under the rule, clear of the help. */
const LIST_TOP = 17;
const LIST_ROWS = 5;
const ROW_HEIGHT = 9;
/** Where a job's stars end in its row, left of its best time. */
const STARS_RIGHT = 108;
/** A job's page: the numbers and their ways, then up to three lines of words. */
const NUMBERS_Y = 16;
const WAYS_Y = 29;
const WORDS_TOP = 39;
const WORDS_PITCH = 8;
/** The start, tips and finale pages: up to three lines of words under the rule, 12 px apart. */
const PAGE_TOP = 22;
const PAGE_PITCH = 12;

/** The two help lines. */
function help(lines: Help): Element[] {
  return lines.map((words, i) => backText(`b_help${i}`, words, "small", DIM, BACK_LEFT, HELP_Y + i * HELP_PITCH));
}

function header(title: string, right: string): Element[] {
  return [backText("b_title", title, "small", WHITE, BACK_LEFT, TITLE_Y), backText("b_right", right, "small", SOFT, BACK_RIGHT, TITLE_Y, "top_right"), backRule("b_rule", RULE_Y)];
}

/** The record in a few words: the stars of all ten jobs, and the haul. */
const standing = (record: Progress): string => `${totalStars(record)} of ${VAULTS.length * 3} stars  ${money(haul(record))}`;

const nightWords = (night: Night): string => (night.haul > 0 ? `best ${money(night.haul)}, ${plural(night.safes, "safe", "safes")}` : "not tried");

/** The record: every job with its stars and best time, the one the wheel is on lit; under it, `lines` of help. */
export function menuBack(cursor: number, record: Progress, list: readonly Entry[], lines: Help): Element[] {
  const frame: Element[] = [...header("Strongbox", standing(record)), ...help(lines)];
  // The wheel's row stays third from the top while the list scrolls.
  const first = Math.max(0, Math.min(cursor - 2, list.length - LIST_ROWS));
  const open = unlocked(record);
  for (let row = 0; row < LIST_ROWS && first + row < list.length; row += 1) {
    const entry = list[first + row];
    const y = LIST_TOP + row * ROW_HEIGHT;
    const lit = first + row === cursor;
    const color = lit ? WHITE : DIM;
    if (entry.kind === "reset") {
      frame.push(backText(`b_n${row}`, "Start over", "small", color, BACK_LEFT, y));
      continue;
    }
    if (entry.kind === "night") {
      frame.push(backText(`b_n${row}`, "Night Shift", "small", color, BACK_LEFT, y));
      frame.push(backText(`b_t${row}`, nightWords(record.night), "small", color, BACK_RIGHT, y, "top_right"));
      continue;
    }
    const place = entry.place;
    frame.push(backText(`b_n${row}`, `${place + 1} ${VAULTS[place].name}`, "small", color, BACK_LEFT, y));
    const earned = record.stars[place];
    if (earned > 0) {
      frame.push(backText(`b_s${row}`, plural(earned, "star", "stars"), "small", color, STARS_RIGHT, y, "top_right"));
      frame.push(backText(`b_t${row}`, clockText(record.best[place]), "small", color, BACK_RIGHT, y, "top_right"));
    } else {
      frame.push(backText(`b_t${row}`, place < open ? "not opened" : "locked", "small", lit ? SOFT : FAINT, BACK_RIGHT, y, "top_right"));
    }
  }
  return frame;
}

/** The start screen: the records, and what each control does. */
export function titleBack(record: Progress, saved: SavedNight | null, lines: Help): Element[] {
  const done = record.stars.filter((value) => value > 0).length;
  const words = [
    record.night.haul > 0 ? `Best night: ${money(record.night.haul)}, ${plural(record.night.safes, "safe", "safes")}.` : done === VAULTS.length ? "The Night Shift is open: safes till caught." : `Jobs done: ${done} of ${VAULTS.length}.`,
    `Haul: ${money(haul(record))}. Stars: ${totalStars(record)} of ${VAULTS.length * 3}.`,
    saved !== null ? `A night left at safe ${saved.safe + 1}, ${money(saved.haul)} so far.` : done < VAULTS.length ? `Next: job ${done + 1}, ${VAULTS[Math.min(done, VAULTS.length - 1)].name}.` : "Next: a new night.",
  ];
  return [...header("Strongbox", "a heist by feel"), ...words.map((line, i) => backText(`b_w${i}`, line, "small", i === 0 ? WHITE : SOFT, BACK_LEFT, PAGE_TOP + i * PAGE_PITCH)), ...help(lines)];
}

/** The first-launch tips, before the start screen. */
export function tipsBack(lines: Help): Element[] {
  return [
    ...header("Strongbox", "how to play"),
    backText("b_w0", "Crack each safe by feel: turn slowly,", "small", SOFT, BACK_LEFT, PAGE_TOP),
    backText("b_w1", "and press OK when the pin is gold.", "small", SOFT, BACK_LEFT, PAGE_TOP + PAGE_PITCH),
    ...help(lines),
  ];
}

/** All ten jobs are done. */
export function finaleBack(record: Progress): Element[] {
  return [
    ...header("Strongbox", standing(record)),
    backText("b_w0", `All ten jobs done: ${money(haul(record))} taken!`, "small", WHITE, BACK_LEFT, PAGE_TOP),
    backText("b_w1", "The Night Shift is open: safes until", "small", SOFT, BACK_LEFT, PAGE_TOP + PAGE_PITCH),
    backText("b_w2", "you are caught. It is in the list.", "small", SOFT, BACK_LEFT, PAGE_TOP + 2 * PAGE_PITCH),
    ...help(FINALE_HELP),
  ];
}

/** How a safe stands, as the notebook needs it. */
export interface VaultState {
  /** The job's place, from 0; -1 in the Night Shift. */
  readonly place: number;
  readonly play: Play;
  /** Being cracked, door open, or caught. */
  readonly phase: "play" | "won" | "lost";
  /** The help lines while the safe is being cracked: the dial's, the tips', or the leave card's. */
  readonly help: Help;
  /** A relaxed game: no clock, no noise, no guard. */
  readonly relaxed: boolean;
  readonly guard: GuardState;
  /** Door open: the seconds it took and the stars it earned. */
  readonly took: number;
  readonly earned: number;
  /** Caught: why. */
  readonly why: "caught" | "time";
  /** The Night Shift under way, and the best night. */
  readonly night: { readonly safe: number; readonly haul: number; readonly newBest: boolean } | null;
  readonly best: Night;
}

/** The notebook's page, worked out from how the safe stands. */
interface Page {
  readonly status: string;
  readonly words: readonly string[];
  readonly help: Help;
}

function pageFor(state: VaultState): Page {
  const { play, night } = state;
  const vault = play.vault;
  const clean = play.strikes === 0 && !play.clue;
  const slips = play.strikes === 0 ? "No slips." : `Slips: ${play.strikes}.`;
  if (state.phase === "won") {
    if (night !== null) {
      return { status: `+${money(vault.take)}`, words: [`Opened in ${clockText(state.took)}. ${slips}`, `Haul tonight: ${money(night.haul)}.`, night.newBest ? "A new best night!" : `Best night: ${money(state.best.haul)}.`], help: WON_HELP };
    }
    const how = play.clue && play.strikes === 0 ? "A clue was used." : slips;
    const stars = state.earned === 3 ? "A clean, quick job: three stars." : state.earned === 2 && play.clue ? "Third star: open it with no clue." : state.earned === 2 ? `Third star: be out in ${clockText(vault.par)}.` : "More stars: open it with no slip.";
    const last = state.place === VAULTS.length - 1;
    return { status: plural(state.earned, "star", "stars"), words: [`Opened in ${clockText(state.took)}. ${how}`, stars], help: last ? LAST_WON_HELP : WON_HELP };
  }
  if (state.phase === "lost") {
    const why = state.why === "caught" ? "The guard heard you: caught." : "The clock ran out: caught.";
    if (night !== null) {
      const over = `Night over: ${plural(night.safe, "safe", "safes")}, ${money(night.haul)}.`;
      return { status: state.why === "caught" ? "caught" : "time up", words: [why, over, night.newBest ? "A new best night!" : `Best night: ${money(state.best.haul)}.`], help: NIGHT_LOST_HELP };
    }
    return { status: state.why === "caught" ? "caught" : "time up", words: [why, "The numbers above were the ones.", "Easier: Relaxed game in Setup."], help: LOST_HELP };
  }
  let status = "";
  if (state.guard === "here") status = "the guard: freeze!";
  else if (state.guard === "near") status = "footsteps";
  else if (play.clue) status = "clue used";
  else if (noisy(play) && !state.relaxed) status = plural(Math.max(1, Math.ceil((NOISE_FULL - noise(play)) / slipNoise(play))), "try left", "tries left");
  else if (counted(play) > 0) status = plural(play.strikes, "slip", "slips");
  // Said where Relaxed game takes something away; an empty text would also leave the old "3 tries left" on the bar.
  else if (state.relaxed && (vault.tries > 0 || vault.clock > 0)) status = "relaxed game";
  if (night !== null) return { status, words: [...vault.tip, `Haul tonight ${money(night.haul)}, best ${money(state.best.haul)}.`], help: state.help };
  const target = clean ? `Three stars: no slips, no clue, ${clockText(vault.par)}.` : play.strikes > 0 ? "One star now: just get out." : "Two stars at most: a clue.";
  return { status, words: [...vault.tip, target], help: state.help };
}

export function vaultBack(state: VaultState): Element[] {
  const { play, place, night } = state;
  const page = pageFor(state);
  const at = state.phase === "won" ? play.vault.count : play.at;
  const title = night !== null ? `Night Shift: safe ${night.safe + 1}` : `${place + 1} ${VAULTS[place].name}`;
  const frame: Element[] = [...header(title, page.status), ...help(page.help)];
  page.words.forEach((words, i) => frame.push(backText(`b_w${i}`, words, "small", SOFT, BACK_LEFT, WORDS_TOP + i * WORDS_PITCH)));
  // The numbers in a row, each with the way it is turned to under it; once caught, all of them.
  const count = play.combination.length;
  const slot = Math.floor((BACK_RIGHT - BACK_LEFT) / count);
  play.combination.forEach((number, i) => {
    const x = BACK_LEFT + slot * i + Math.floor(slot / 2);
    const color = i === at ? WHITE : i < at ? SOFT : FAINT;
    const shown = i < at || state.phase === "lost";
    frame.push(backText(`b_n${i}`, shown ? String(number.gate) : "--", "bold", color, x, NUMBERS_Y, "top_mid"));
    // Four or five numbers leave no room for the arrows beside the words.
    const way = count >= 4 ? (number.dir === 1 ? "RIGHT" : "LEFT") : number.dir === 1 ? "RIGHT >" : "< LEFT";
    frame.push(backText(`b_d${i}`, way, "small", color, x, WAYS_Y, "top_mid"));
  });
  return frame;
}
