// The front display (72x16), screen by screen.
//
// While a safe is being cracked:
//
//    .-v-.   17   |  2 OF 3      left: a safe's dial whose ticks turn as the wheel does, under a fixed gold index;
//   ( .o. )       |   . : . :    the number it stands on, large, and under it arrows that run the way to turn; then
//    '-.-' > > >  |  01:12       the feel meter, a lock's pin that rises to a gold line; right: which number is
//                                sought, the guard's footsteps coming nearer with the noise, the clock ("OK:SET").
//
// On a guard's round the number and the arrows give their place to the room: the safecracker crouched at the dial
// glances aside as the torch's glow comes, then the guard steps in and sweeps his beam over him.
//
// A click of the wheel changes the three numbers and the bar, nothing else: a handful of small elements. All that
// moves by itself (the arrows, the torch, the pins, the door, the stars, the loot) is an animation the BUSY Bar plays.
import { advance, buttonLine, buttonPicture, type Button } from "./buttons.ts";
import type { ClockView } from "./clock.ts";
import { FULL } from "./game.ts";
import type { GuardState } from "./guard.ts";
import type { Element } from "./screen.ts";
import type { Progress } from "./store.ts";
import { haul, totalStars, unlocked } from "./store.ts";
import type { Vault } from "./vaults.ts";
import { VAULTS } from "./vaults.ts";
import { AMBER, DIM, FRONT_WIDTH, GOLD, GREEN, RED, SOFT, WHITE, anim, countdownText, line, money, text } from "./elements.ts";

// Everything stands in rows 1 to 14, a pixel clear of every edge (BUSY's design guidelines). Small capitals stand
// in rows 1 to 5 at this y, and bottom-aligned at the other in rows 10 to 14; tiny ones in rows 1 to 4 at TINY_TOP_Y.
const TOP_Y = -1;
const BOTTOM_Y = 17;
const TINY_TOP_Y = 0;
/** Where text starts beside a 16 px picture: 2 px clear of it. */
const ICON_ROOM = 18;
/** The room for a line beside a picture, to a pixel short of the right edge. */
const ROOM = FRONT_WIDTH - ICON_ROOM - 1;

// ---------------------------------------------------------------- cards: two lines of words

/**
 * Two lines: what it is about, and what to know. A job's name, a hint, a tip, a question. `nudge` moves them a
 * pixel aside for a moment: a press the card does not take.
 */
export function cardFront(top: string, bottom: string, color: string = WHITE, nudge = 0): Element[] {
  return [...buttonLine("c0", top, color, 1 + nudge, TOP_Y), ...buttonLine("c1", bottom, SOFT, 1 + nudge, BOTTOM_Y, "bottom_left")];
}

/**
 * Where a tip card's words start: beside the button's picture in the 12x16 corner, as in every app of the set. Each
 * line has 56 px, to a pixel short of the right edge (tools/test_flow.ts measures them).
 */
const TIP_X = 15;

/** A first-launch tip card: the button it teaches on the left, the control on top in white, what it does under it. */
export function tipFront(top: string, bottom: string, button: Button): Element[] {
  return [buttonPicture(button), ...buttonLine("c0", top, WHITE, TIP_X, TOP_Y), ...buttonLine("c1", bottom, SOFT, TIP_X, BOTTOM_Y, "bottom_left")];
}

/**
 * The card that explains the noise meter: the words on the left, and the meter itself at its place on the dial screen,
 * named, filling slip by slip until it is full and flashes.
 */
export function meterCardFront(top: string, bottom: string): Element[] {
  return [
    ...buttonLine("c0", top, WHITE, 1, TOP_Y),
    ...buttonLine("c1", bottom, SOFT, 1, BOTTOM_Y, "bottom_left"),
    text("ml", "NOISE", "tiny", DIM, SIDE_X, TINY_TOP_Y),
    anim("mt", "meter", SIDE_X, METER_Y, true),
  ];
}

/**
 * A job's first card: the place it breaks into, at night (animations/place<n>.anim), "JOB 2" and its take, and the
 * place's name.
 */
export function placeFront(place: number, top: string, name: string): Element[] {
  const take = money(VAULTS[place].take);
  return [
    anim("icon", `place${place}`, 0, 0, true),
    text("c0", top, "small", WHITE, ICON_ROOM, TOP_Y),
    text("tk", take, "small", GOLD, ICON_ROOM + advance(`${top} `), TOP_Y),
    text("c1", name, "small", SOFT, ICON_ROOM, BOTTOM_Y, "bottom_left"),
  ];
}

/** An animation with the display to itself: the title, the zoom into a safe, the guard on his rounds, caught. */
export function sceneFront(name: string): Element[] {
  return [anim("sc", name, 0, 0, false)];
}

/** Back pressed with `set` numbers set: what leaving would lose, and that a second Back leaves. */
export function leaveFront(set: number): Element[] {
  return cardFront(set === 1 ? "1 NUMBER SET" : `${set} NUMBERS SET`, "BACK again: leave", AMBER);
}

/** "Start over": only Start/Pause says yes; OK and the wheel only nudge the card. */
export function eraseFront(nudge: number): Element[] {
  return cardFront("ERASE ALL?", "Start: yes  Back: no", RED, nudge);
}

/** A number found: the lock's pins, the new one sliding into line, beside the number and the way on. */
export function foundFront(number: number, nextDir: 1 | -1, found: number, count: number): Element[] {
  return [
    anim("icon", `pins${found}of${count}`, 0, 0, false),
    text("c0", `GOT ${number}!`, "small", GREEN, ICON_ROOM, TOP_Y),
    text("c1", nextDir === 1 ? "now turn right" : "now turn left", "small", SOFT, ICON_ROOM, BOTTOM_Y, "bottom_left"),
  ];
}

// ---------------------------------------------------------------- the start screen

/** The start screen's words start at x 15, beside its 13 px safe, as a tip card's do: 56 px for "best night $999K". */
const TITLE_X = 15;

/**
 * The start screen: the title art (the safe, its seam of gold light), the record that matters with its label (the
 * best night once there is one, else the haul so far), and what Start/Pause does: play, or go on with a night left
 * partway.
 */
export function titleFront(record: Progress, saved: boolean): Element[] {
  const night = record.night.haul > 0;
  const label = night ? "best night" : "haul";
  const value = money(night ? record.night.haul : haul(record));
  return [
    anim("icon", "title", 0, 0, true),
    text("tl", label, "small", SOFT, TITLE_X, TOP_Y),
    text("tv", value, "small", GOLD, TITLE_X + advance(`${label} `), TOP_Y),
    ...buttonLine("st", saved ? "Start: continue" : "Start: play", WHITE, TITLE_X, BOTTOM_Y, "bottom_left"),
  ];
}

// ---------------------------------------------------------------- the list of jobs

/** The door's three stars, 7 px each and 8 apart, after the take, their feet on the lower text's line. */
const STARS_X = 48;
const STARS_Y = 8;
/** The list's small stars, 5 px each and 6 apart, after the take, in line with the lower text. */
const SMALL_STARS_X = 54;
const SMALL_STARS_Y = 10;

/** Three places for stars: the first `lit` of them earned. A star pops as it appears. */
function starRow(lit: number): Element[] {
  return [0, 1, 2].map((i) => anim(`s${i}`, i < lit ? "star" : "nostar", STARS_X + i * 8, STARS_Y, false));
}

function smallStarRow(lit: number): Element[] {
  return [0, 1, 2].map((i) => anim(`s${i}`, i < lit ? "star5" : "nostar5", SMALL_STARS_X + i * 6, SMALL_STARS_Y, false));
}

/** An entry of the list: one of the ten jobs, the Night Shift once all ten are open, or "Start over". */
export type Entry = { readonly kind: "job"; readonly place: number } | { readonly kind: "night" } | { readonly kind: "reset" };

/**
 * One entry of the list: a job with its take and stars, the Night Shift with the best night, or "Start over". `nudge`
 * (-1, 0 or 1) moves its words a pixel the way the wheel turned, for a moment: a turn past either end of the list.
 */
export function menuFront(entry: Entry, record: Progress, nudge = 0): Element[] {
  const x = ICON_ROOM + nudge;
  if (entry.kind === "reset") {
    return [anim("icon", "reset", 0, 0, true), line("name", "START OVER", WHITE, x, TOP_Y, ROOM), ...buttonLine("st", "OK: ERASE", SOFT, x, BOTTOM_Y, "bottom_left")];
  }
  if (entry.kind === "night") {
    const best = record.night.haul > 0 ? text("st", `best ${money(record.night.haul)}`, "small", GOLD, x, BOTTOM_Y, "bottom_left") : null;
    return [anim("icon", "moon", 0, 0, true), line("name", "NIGHT SHIFT", WHITE, x, TOP_Y, ROOM), ...(best ? [best] : buttonLine("st", "OK: OPEN", GREEN, x, BOTTOM_Y, "bottom_left"))];
  }
  const place = entry.place;
  const vault = VAULTS[place];
  const earned = record.stars[place];
  const name = line("name", `${place + 1} ${vault.name}`, WHITE, x, TOP_Y, ROOM);
  if (earned > 0) {
    return [anim("icon", vault.art, 0, 0, true), name, text("st", money(vault.take), "small", GOLD, x, BOTTOM_Y, "bottom_left"), ...smallStarRow(earned)];
  }
  if (place < unlocked(record)) {
    return [anim("icon", "safe", 0, 0, true), name, ...buttonLine("st", "OK: OPEN", GREEN, x, BOTTOM_Y, "bottom_left")];
  }
  return [anim("icon", "locked", 0, 0, true), name, text("st", "LOCKED", "small", DIM, x, BOTTOM_Y, "bottom_left")];
}

// ---------------------------------------------------------------- the dial

/** The dial as the front display shows it. */
export interface DialView {
  /** How many numbers the dial has, and the one it stands on. */
  readonly dial: number;
  readonly pos: number;
  readonly feel: number;
  readonly warm: boolean;
  readonly blurred: boolean;
  readonly numb: boolean;
  /** The way to turn: 1 clockwise. */
  readonly dir: 1 | -1;
  /** Which number is sought, from 0, of how many. */
  readonly at: number;
  readonly count: number;
  /** The noise meter, 0 to 1; null for a safe with none (or a relaxed game). */
  readonly noise: number | null;
  /** The guard's round. */
  readonly guard: GuardState;
  /** Null in a vault with no clock. */
  readonly clock: ClockView | null;
}

/** The big number's colour: the dial as it feels. */
const COOL = "#DCE6FFFF";
const COOL_BLUR = "#DCE6FF58";
const WARM_BLUR = "#FFB02068";
const NUMB = "#7888A0FF";

/** The big number stands in rows 1 to 10, and a row lower on a full bar (the only sign of one, besides the clunk). */
const NUMBER_Y = -1;
const NUMBER_MID = 29;
/** The safe's dial: 13x13 at x 1, y 1 (rows 1 to 13), its gold index in row 1. */
const DISC_X = 1;
const DISC_Y = 1;
const DISC_SIZE = 13;
/** The arrows: 24 px under the number, from x 17. */
const ARROWS_X = 17;
const ARROWS_Y = 12;
/** The feel meter: a pin's chamber 3 wide and 12 tall in rows 2 to 13, clear of every edge. */
const BAR_X = 43;
const BAR_Y = 2;
const BAR_WIDTH = 3;
const BAR_HEIGHT = 12;
/** The right-hand column: which number, the noise meter, the clock (23 px, "01:12"). */
const SIDE_X = 48;
const METER_Y = 6;
const METER_WIDTH = 23;
const METER_HEIGHT = 4;
// Tiny capitals are 4 px tall and stand 1 px below their y; a countdown's digits stand 2 px higher than text's.
const OK_HINT_Y = 10;
const CLOCK_Y = 19;

/** The arrows under the dial: they run the way to turn. */
const ARROWS_RIGHT = anim("ch", "right", ARROWS_X, ARROWS_Y, true);
const ARROWS_LEFT = anim("ch", "left", ARROWS_X, ARROWS_Y, true);
/**
 * The guard's round, in the room beside the dial (27x16 at x 15, between the dial and the feel bar): footsteps, then
 * the guard and his torch. Each plays once; the second starts on the first's last frame.
 */
const ROOM_X = 15;
const WATCH_NEAR = anim("gw", "watchnear", ROOM_X, 0, false);
const WATCH_HERE = anim("gw", "watchhere", ROOM_X, 0, false);

// The feel meter is a lock's pin in its chamber: as the dial nears a number the pin rises on its spring, and on the
// number it reaches the gold line at the top and lights gold (a false start does it too). Dim while the dial blurs.
const PIN_ROWS = 3;
const PIN_TOP: readonly number[] = [9, 7, 5, 3, 1];
const PIN_COLORS = "l c #5A4418\nL c #FFE040\nc c #18181E\nb c #B07820\nt c #E0A840\nB c #FFD040\nT c #FFF6B0\ns c #505860\nd c #303034";

/** The pin for each feel (0 to 4), or dim while the dial blurs: one 3x12 picture. */
function pinPicture(feel: number, blurred: boolean): Element {
  const top = PIN_TOP[blurred ? 0 : feel];
  const full = feel >= FULL && !blurred;
  const rows: string[] = [full ? "LLL" : "lll"];
  for (let row = 1; row < BAR_HEIGHT; row += 1) {
    if (row === top) rows.push(blurred ? "ddd" : full ? "TTT" : "ttt");
    else if (row > top && row < top + PIN_ROWS) rows.push(blurred ? "ddd" : full ? "BBB" : "bbb");
    else if (row >= top + PIN_ROWS) rows.push((row - top) % 2 === 0 ? "scs" : "csc");
    else rows.push("ccc");
  }
  const data = ["! XPM2", `${BAR_WIDTH} ${BAR_HEIGHT} 9 1`, PIN_COLORS, ...rows].join("\n");
  return { id: "fb", type: "xpmbitmap", data, x: BAR_X, y: BAR_Y, align: "top_left" };
}

/** The pin for each strength, made once, so a click compares nothing that did not change. */
const BARS: Element[] = [0, 1, 2, 3, 4].map((feel) => pinPicture(feel, false));
const BLURRED_BAR = pinPicture(0, true);

// The noise meter is the guard's footsteps: boot prints walk in from the right toward the dial as the noise grows,
// one print a fifth of the way, green, then amber, then red. The prints still to come are faint.
const STEPS = 5;
/** Each print 4x2, its toe to the left (the way he walks): its left edge, and its rows (left foot high, right low). */
const STEP_X: readonly number[] = [19, 15, 11, 7, 3];
const STEP_SHAPE = ["##.#", "##.#"];
const stepPictures = new Map<string, Element>();
function footsteps(share: number): Element {
  const lit = share <= 0 ? 0 : Math.min(STEPS, Math.ceil(share * STEPS - 1e-9));
  const color = share <= 0.34 ? GREEN : share <= 0.67 ? AMBER : RED;
  const key = `${lit}${color}`;
  let element = stepPictures.get(key);
  if (element === undefined) {
    const grid = Array.from({ length: METER_HEIGHT }, () => Array.from({ length: METER_WIDTH }, () => "."));
    STEP_X.forEach((left, k) => {
      const top = k % 2 === 0 ? 0 : 2;
      STEP_SHAPE.forEach((row, dy) => [...row].forEach((mark, dx) => {
        if (mark === "#") grid[top + dy][left + dx] = k < lit ? "x" : "f";
      }));
    });
    const data = ["! XPM2", `${METER_WIDTH} ${METER_HEIGHT} 3 1`, ". c none", `x c ${color.slice(0, 7)}`, "f c #2A2A2A", ...grid.map((row) => row.join(""))].join("\n");
    element = { id: "nt", type: "xpmbitmap", data, x: SIDE_X, y: METER_Y, align: "top_left" };
    stepPictures.set(key, element);
  }
  return element;
}

const OK_HINT = buttonLine("ok", "OK:SET", DIM, SIDE_X, OK_HINT_Y, "top_left", "tiny");

// ---------------------------------------------------------------- the safe's dial

/** The dial's face and bezel, made once; '.' is clear. b: the bezel, f: the face, k: the knob, g: the gold index. */
const DISC_BASE: string[] = (() => {
  const rows: string[] = [];
  const mid = (DISC_SIZE - 1) / 2;
  for (let y = 0; y < DISC_SIZE; y += 1) {
    let row = "";
    for (let x = 0; x < DISC_SIZE; x += 1) {
      const r = Math.sqrt((x - mid) * (x - mid) + (y - mid) * (y - mid));
      if (x === mid && y === 0) row += "g";
      else if (r <= 1.2) row += "k";
      else if (r <= 4.7) row += "f";
      else if (r <= 6.4) row += "b";
      else row += ".";
    }
    rows.push(row);
  }
  return rows;
})();
const DISC_COLORS = "b c #4C5C6C\nf c #1A2028\nk c #8898B0\ng c #FFD040\nt c #A0B0C0\nz c #FFFFFF";

/**
 * The dial at number `pos` of `dial`: twelve ticks round its face and a long white zero mark, turned as far as the
 * dial is (clockwise as the number goes up), under the fixed gold index at the top.
 */
function disc(pos: number, dial: number): Element {
  const grid = DISC_BASE.map((row) => row.split(""));
  const mid = (DISC_SIZE - 1) / 2;
  const turned = (pos / dial) * 2 * Math.PI;
  const mark = (angle: number, radius: number, letter: string): void => {
    const x = Math.round(mid + radius * Math.sin(angle));
    const y = Math.round(mid - radius * Math.cos(angle));
    if (grid[y]?.[x] === "f") grid[y][x] = letter;
  };
  for (let k = 0; k < 12; k += 1) mark(turned + (k * Math.PI) / 6, 4, k === 0 ? "z" : "t");
  mark(turned, 2.8, "z");
  const data = ["! XPM2", `${DISC_SIZE} ${DISC_SIZE} 7 1`, ". c none", DISC_COLORS, ...grid.map((row) => row.join(""))].join("\n");
  return { id: "dd", type: "xpmbitmap", data, x: DISC_X, y: DISC_Y, align: "top_left" };
}

const soughtTexts = new Map<string, Element>();
function soughtText(at: number, count: number): Element {
  const value = `${at + 1} OF ${count}`;
  let element = soughtTexts.get(value);
  if (element === undefined) {
    element = text("of", value, "tiny", SOFT, SIDE_X, TINY_TOP_Y);
    soughtTexts.set(value, element);
  }
  return element;
}

function numberColor(view: DialView): string {
  if (view.numb) return NUMB;
  if (view.warm) return view.blurred ? WARM_BLUR : AMBER;
  return view.blurred ? COOL_BLUR : COOL;
}

function clockElements(clock: ClockView | null): Element[] {
  if (clock === null) return OK_HINT;
  if (clock.due === 0) return [text("ct", countdownText(clock.seconds), "small", SOFT, SIDE_X, BOTTOM_Y, "bottom_left")];
  // A clock set anew goes under the other of two ids: the BUSY Bar repaints a running one only on its own tick.
  return [
    {
      id: `ck${clock.version % 2}`,
      type: "countdown",
      timestamp: String(clock.due),
      direction: "time_left",
      show_hours: "when_non_zero",
      color: clock.low ? RED : SOFT,
      x: SIDE_X,
      y: CLOCK_Y,
      align: "bottom_left",
    },
  ];
}

export function dialFront(view: DialView): Element[] {
  const full = view.feel >= FULL && !view.blurred;
  const middle: Element[] =
    view.guard === "here"
      ? [WATCH_HERE]
      : view.guard === "near"
        ? [WATCH_NEAR]
        : [
            // On a full bar the number sinks a pixel, into the notch: false starts do it too.
            text("n", String(view.pos), "extra_large", numberColor(view), NUMBER_MID, full ? NUMBER_Y + 1 : NUMBER_Y, "top_mid"),
            view.dir === 1 ? ARROWS_RIGHT : ARROWS_LEFT,
          ];
  const frame: Element[] = [
    disc(view.pos, view.dial),
    ...middle,
    soughtText(view.at, view.count),
    view.blurred ? BLURRED_BAR : BARS[view.feel],
    ...clockElements(view.clock),
  ];
  if (view.noise !== null) frame.push(footsteps(view.noise));
  return frame;
}

// ---------------------------------------------------------------- the door, the loot, caught, the end

/** The door swings open: the animation has the display to itself. */
export function doorFront(): Element[] {
  return [anim("door", "door", 0, 0, false)];
}

/**
 * What was inside, the take, and the stars (none in the Night Shift): `lit` of them shown so far. Once the moment has
 * passed (`hinted`), the loot's name gives way to what OK does now: the screen waits for a press.
 */
export function wonFront(vault: Vault, lit: number, hinted: boolean, next: string, stars: boolean): Element[] {
  return [
    anim("icon", vault.art, 0, 0, true),
    ...(hinted ? buttonLine("hint", next, SOFT, ICON_ROOM, TOP_Y) : [line("name", vault.loot, GOLD, ICON_ROOM, TOP_Y, ROOM)]),
    text("st", `+${money(vault.take)}`, "small", GOLD, ICON_ROOM, BOTTOM_Y, "bottom_left"),
    ...(stars ? starRow(lit) : []),
  ];
}

/** Caught by the guard, or out of time: the siren. A job is tried again; a night ends on the start screen. */
export function lostFront(why: "caught" | "time", nightOver: boolean): Element[] {
  return [
    anim("icon", "siren", 0, 0, true),
    // Bold capitals stand 2 px below their y: rows 1 to 7.
    text("name", why === "caught" ? "CAUGHT!" : "TIME UP!", "bold", RED, ICON_ROOM, -1),
    ...buttonLine("st", nightOver ? "OK: DONE" : "OK: AGAIN", SOFT, ICON_ROOM, BOTTOM_Y, "bottom_left"),
  ];
}

/** Every job is done: the crown, and the stars of all ten; once `hinted`, what OK does now. */
export function finaleFront(record: Progress, hinted: boolean): Element[] {
  return [
    anim("icon", "loot9", 0, 0, true),
    ...(hinted ? buttonLine("hint", "OK: TO LIST", SOFT, ICON_ROOM, TOP_Y) : [line("name", "ALL TEN JOBS!", GOLD, ICON_ROOM, TOP_Y, ROOM)]),
    text("st", `${totalStars(record)} of ${VAULTS.length * 3} stars`, "small", SOFT, ICON_ROOM, BOTTOM_Y, "bottom_left"),
  ];
}
