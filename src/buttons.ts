// Pictures of the BUSY Bar's own buttons for the first-launch tip cards, drawn the way they look from above. The
// patterns are the contest project's shared ones (START_12, OK_11 and BACK_7 in its .tools/button_glyphs.py), the same
// in every app of the set: Start/Pause is a wide plate whose front edge is the longest, OK is the round wheel, Back a
// small round button. Each is one xpmbitmap element in the 12x16 corner on the left of the card.
import type { Element } from "./screen.ts";

/** Which button a card is about, and how: the wheel turned, pressed or held; Start/Pause pressed or held; Back. */
export type Button = "turn" | "start" | "holdStart" | "ok" | "hold" | "back";

const START = ["..########..", ".##########.", "############", "############", "############"];
const WHEEL = [
  "...#####...",
  "..#.....#..",
  ".#.......#.",
  "#...ooo...#",
  "#..ooooo..#",
  "#..ooooo..#",
  "#..ooooo..#",
  "#...ooo...#",
  ".#.......#.",
  "..#.....#..",
  "...#####...",
];
const BACK = ["..###..", ".#*###.", "#**####", "#*****#", "#**####", ".#*###.", "..###.."];

/** The button's grey, the white of what is lit, and the amber of a button held. */
const BODY = "#B0B0B0";
const LIT = "#FFFFFF";
const HELD = "#FFB020";

/** Rows, letters' colours, and where the picture sits so that it is centred in the 12x16 corner left of the words. */
const PICTURES: Record<Button, { rows: string[]; colors: Record<string, string>; x: number; y: number }> = {
  // Turning: the ring is what moves, so it is the lit part.
  turn: { rows: WHEEL, colors: { "#": LIT, o: BODY }, x: 1, y: 2 },
  start: { rows: START, colors: { "#": BODY }, x: 1, y: 5 },
  holdStart: { rows: START, colors: { "#": HELD }, x: 1, y: 5 },
  // Pressing the wheel lights its centre; holding it lights it amber.
  ok: { rows: WHEEL, colors: { "#": BODY, o: LIT }, x: 1, y: 2 },
  hold: { rows: WHEEL, colors: { "#": BODY, o: HELD }, x: 1, y: 2 },
  back: { rows: BACK, colors: { "#": BODY, "*": LIT }, x: 3, y: 4 },
};

/** The picture of a button, as an XPM2 bitmap with a clear background. */
export function buttonPicture(button: Button, id = "c_btn"): Element {
  const { rows, colors, x, y } = PICTURES[button];
  const letters = Object.keys(colors);
  const data = [
    "! XPM2",
    `${rows[0].length} ${rows.length} ${letters.length + 1} 1`,
    ". c none",
    ...letters.map((letter) => `${letter} c ${colors[letter]}`),
    ...rows,
  ].join("\n");
  return { id, type: "xpmbitmap", data, x, y, align: "top_left" };
}

// ---------------------------------------------------------------- the controls' names in button blue

/** Button blue: on the front display, a control's name is drawn in it, the rest of the line in the line's colour. */
export const BUTTON_BLUE = "#66CCFFFF";

/**
 * Advance of each printable letter (codes 32 to 126) in the BUSY Bar's `small` and `tiny` fonts, from busy-lib's
 * font maps (tools/test_flow.ts checks them against the maps). A line is as wide as its letters' advances, less 1.
 */
export const ADVANCES = {
  small: "22464552334423234344444444234444555555555245465555554546444333444444443442342644443434464444245",
  tiny: "32464552334424254444444444224444444444444445465545444566465353443444443342242644443444464444245",
} as const;
export type LineFont = keyof typeof ADVANCES;

/** How far a line moves the next one along: the sum of its letters' advances. */
export function advance(value: string, font: LineFont = "small"): number {
  const table = ADVANCES[font];
  let sum = 0;
  for (let i = 0; i < value.length; i += 1) sum += Number(table[value.charCodeAt(i) - 32] ?? 4);
  return sum;
}

/**
 * The names of the controls as the bar labels them, in capitals or as a name, longest first so that "HOLD OK" wins
 * over "OK". Lower case words ("turn back a bit", "now turn right") tell a motion, not a control's name.
 */
const CONTROL = /\b(?:HOLD START|HOLD OK|Hold Start|Hold OK|START\/PAUSE|Start\/Pause|START|Start|OK|BACK|Back|TURN|Turn)\b/;

/** A line cut into its parts: each control's name, and the words between. */
export function controlParts(value: string): { text: string; control: boolean }[] {
  const parts: { text: string; control: boolean }[] = [];
  let rest = value;
  for (let hit = CONTROL.exec(rest); hit !== null; hit = CONTROL.exec(rest)) {
    if (hit.index > 0) parts.push({ text: rest.slice(0, hit.index), control: false });
    parts.push({ text: hit[0], control: true });
    rest = rest.slice(hit.index + hit[0].length);
  }
  if (rest !== "") parts.push({ text: rest, control: false });
  return parts;
}

/**
 * A line of text on the front display with every control's name in button blue and the rest in `color`: one text
 * element per part, side by side, under ids `id`, `id_1`, `id_2`... A line with no control's name stays one element.
 * Spaces between parts are left as room, as the bar may not draw a leading space.
 */
export function buttonLine(id: string, value: string, color: string, x: number, y: number, align: "top_left" | "bottom_left" = "top_left", font: LineFont = "small"): Element[] {
  const out: Element[] = [];
  let at = x;
  controlParts(value).forEach((part, i) => {
    const trimmed = part.text.replace(/^ +/, "");
    at += advance(part.text.slice(0, part.text.length - trimmed.length), font);
    if (trimmed === "") return;
    const word = trimmed.replace(/ +$/, "");
    out.push({ id: i === 0 ? id : `${id}_${i}`, type: "text", text: word, font, color: part.control ? BUTTON_BLUE : color, x: at, y, align });
    at += advance(trimmed, font);
  });
  return out;
}
