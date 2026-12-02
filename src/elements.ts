// The building blocks both displays are drawn with: the palette, and small makers for texts, boxes and
// animations, so the views read as layouts rather than as display-API objects.
import type { Element } from "./screen.ts";

/** The palette: white in four strengths for text, and a few colours that each mean one thing. */
export const WHITE = "#FFFFFFFF";
export const SOFT = "#FFFFFFB0";
export const DIM = "#FFFFFF70";
export const FAINT = "#FFFFFF30";
/** Right, go, open. */
export const GREEN = "#40E070FF";
/** Near: the dial's glow, tips, questions. */
export const AMBER = "#FFB020FF";
/** Wrong, the alarm, time running out. */
export const RED = "#FF5050FF";
/** Loot, stars, the door. */
export const GOLD = "#FFD040FF";

export type Font = "tiny" | "small" | "bold" | "extra_large";
export type Align = "top_left" | "top_mid" | "top_right" | "bottom_left" | "bottom_right";

/** The front display's width, in px. */
export const FRONT_WIDTH = 72;
/** The back display: 160 px wide, of which the right 12 are the BUSY Bar's own status bar. */
export const BACK_RIGHT = 144;
export const BACK_LEFT = 4;

export function text(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align = "top_left"): Element {
  return { id, type: "text", text: value, font, color, x, y, align };
}

/** A text that may be longer than its room: the BUSY Bar scrolls it by itself when it is. */
export function line(id: string, value: string, color: string, x: number, y: number, room: number): Element {
  return {
    id,
    type: "text",
    text: value,
    font: "small",
    color,
    x,
    y,
    align: "top_left",
    width: room,
    scroll_rate: 900,
    scroll_start_delay: 900,
    scroll_repeat_delay: 1500,
  };
}

export function box(id: string, x: number, y: number, width: number, height: number, color: string): Element {
  return { id, type: "rectangle", x, y, width, height, fill: "solid", fill_colors: [color], border_width: 0, align: "top_left" };
}

/** One of the app's animations (drawn by tools/make_art.py), which the BUSY Bar plays by itself. */
export function anim(id: string, name: string, x: number, y: number, loop: boolean): Element {
  return { id, type: "animation", path: `animations/${name}.anim`, loop, section: "default", x, y, align: "top_left" };
}

export function backText(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align = "top_left"): Element {
  return { id, type: "text", display: "back", text: value, font, color, x, y, align };
}

export function backRule(id: string, y: number): Element {
  return { id, type: "rectangle", display: "back", x: BACK_LEFT, y, width: BACK_RIGHT - BACK_LEFT, height: 1, fill: "solid", fill_colors: [FAINT], border_width: 0, align: "top_left" };
}

const twoDigits = (n: number): string => (n < 10 ? `0${n}` : String(n));

/** Seconds as M:SS, for times in words: "best 0:09". */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${twoDigits(s % 60)}`;
}

/** Seconds as MM:SS, as the BUSY Bar's own countdown writes them, so a clock does not jump when it starts. */
export function countdownText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${twoDigits(Math.floor(s / 60))}:${twoDigits(s % 60)}`;
}

export const plural = (n: number, one: string, many: string): string => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** Dollars, short enough for the front display: "$900", "$2.5K", "$250K", "$1.4M". */
export function money(dollars: number): string {
  const short = (n: number): string => String(Math.round(n * 10) / 10);
  if (dollars < 1000) return `$${Math.round(dollars)}`;
  if (dollars < 1000000) return `$${short(dollars / 1000)}K`;
  // From ten million on, whole millions: "best night $12M" still fits the start screen.
  if (dollars < 10000000) return `$${short(dollars / 1000000)}M`;
  return `$${Math.round(dollars / 1000000)}M`;
}
