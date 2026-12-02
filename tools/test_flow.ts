// Holds the controls' rules shared by every app of the set, away from the BUSY Bar: a held press counts, the tips
// move on one card a control, the door opens at once on a press, the tips are kept as seen and shown again after
// starting over, and every help line fits the back display. Node runs this file as it is: sh tools/test.sh
import { readFileSync } from "node:fs";
import { ADVANCES, BUTTON_BLUE, advance, buttonLine, controlParts } from "../src/buttons.ts";
import { CARD_MS, HINTS, NAME_CARD_MS, TURN_GUARD_MS, cardsFor, createCardShow, nightCards } from "../src/cards.ts";
import { LIGHT_NOISE, NOISE_FULL, SPIN_NOISE, caught, clueRange, counted, makeCombination, makeNoise, makeRng, noise, press, quieten, startPlay, stars as starsFor, target, turn } from "../src/game.ts";
import { nightVault } from "../src/night.ts";
import { money } from "../src/elements.ts";
import { ALL_HELP } from "../src/help.ts";
import { decode } from "../src/input.ts";
import { createReveal } from "../src/reveal.ts";
import { eraseProgress, keepTipsSeen, loadProgress, tipsSeen } from "../src/store.ts";
import { GUARD_WALK_MS, VAULTS, WALK_JOB } from "../src/vaults.ts";
import { dialFront } from "../src/front.ts";
import { FIRST_ROUND, HERE_MS, NEAR_MS } from "../src/guard.ts";

function check(what: string, ok: boolean): void {
  if (!ok) throw new Error(`failed: ${what}`);
}
let checks = 0;
function test(what: string, ok: boolean): void {
  check(what, ok);
  checks += 1;
}

// ---------------------------------------------------------------- a held press is never lost
test("a short OK counts", decode({ key: "ok", action: "short" })?.key === "ok");
test("a long Start counts", decode({ key: "start", action: "long" })?.key === "start");
test("a long Back counts", decode({ key: "back", action: "long" })?.key === "back");
test("a repeat counts for nothing", decode({ key: "ok", action: "repeat" }) === null);
test("press and release count for nothing", decode({ key: "ok", action: "press" }) === null && decode({ key: "start", action: "release" }) === null);
test("a click of the wheel counts", decode({ key: "encoder", action: "clockwise", delta: 1 })?.key === "encoder");

// ---------------------------------------------------------------- the tips
const empty = { stars: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], best: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
test("a job's cards are its name and what is new", cardsFor(0, empty).length === 1 + VAULTS[0].fresh.length && cardsFor(3, empty).length === 1 + VAULTS[3].fresh.length);
test("no tip card among a job's cards", VAULTS.every((_v, place) => cardsFor(place, empty).every((card) => "scene" in card || card[2] === undefined || card[2] === "meter" || card[2] === "place")));
// The second job opens on the guard's rounds, then explains the noise meter with the meter itself.
{
  const second = cardsFor(1, empty);
  const scene = second[1];
  test("the second job's cards open on the guard's rounds", "scene" in scene && scene.scene === "guard");
  test("then a card shows the noise meter", second.some((card) => !("scene" in card) && card[2] === "meter"));
  // guard.anim: 120 frames at 25 a second; the card stays at least that long.
  test("the guard's card lasts as long as his animation", "scene" in scene && scene.ms >= (120 * 1000) / 25);
  let at = 0;
  let next = 0;
  const timed = createCardShow(() => (next += 1), () => undefined, () => at);
  timed.start(second, false);
  test("a job's cards are not guided, the guard's either", !timed.guided && timed.current === second[0]);
  timed.stop();
}
test("a job whose new cards were shown has only its name card", cardsFor(0, { ...empty, briefed: 1 }).length === 1 && cardsFor(1, { ...empty, briefed: 1 }).length > 1);
// Opened but never shown its new cards (saved data from before the cards were kept): they still show, once.
test("an opened job still shows new cards it never showed", cardsFor(1, { ...empty, stars: [3, 3, 0, 0, 0, 0, 0, 0, 0, 0] }).length === 1 + VAULTS[1].fresh.length);
test("the night's first card says what the night is", nightCards(0)[0][0] === "NIGHT SHIFT" && nightCards(2)[0][0] === "SAFE 3");

let clock = 1000;
let shown = 0;
let ended = 0;
const show = createCardShow(() => (shown += 1), () => (ended += 1), () => clock);
show.start(HINTS.slice(), true);
test("the tips are guided", show.guided && show.current === HINTS[0]);
show.step(true);
test("a turn on a card just come up moves nothing", show.current === HINTS[0]);
clock += TURN_GUARD_MS;
show.step(true);
test("a turn after the guard moves on one card", show.current === HINTS[1] && shown === 1);
for (let i = 0; i < 4; i += 1) show.step(true);
test("the rest of that turn moves nothing", show.current === HINTS[1]);
show.step(false);
test("a press moves on one card at once", show.current === HINTS[2]);
for (let i = 2; i < HINTS.length; i += 1) show.step(false);
test("a press on the last card ends them once", show.current === null && ended === 1 && !show.guided);
show.step(false);
test("a press after the end does nothing", ended === 1);
show.start(cardsFor(4, empty), false);
test("a vault's own cards are not guided", !show.guided);
show.stop();
test("the cards' times are sane", NAME_CARD_MS > 0 && CARD_MS > NAME_CARD_MS);

// The tips are kept as seen only when they end, and starting over forgets it.
const kept = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
  removeItem: (key: string) => void kept.delete(key),
};
test("a first launch has not seen the tips", !tipsSeen(loadProgress()));
keepTipsSeen(() => undefined);
test("kept as seen once they end", tipsSeen(loadProgress()));
test("starting over shows them again", !tipsSeen(eraseProgress()));
test("a first vault opened before the tips were kept counts as seen", tipsSeen({ ...empty, stars: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0] }));

// ---------------------------------------------------------------- a press cuts the door short
let stars = 0;
const reveal = createReveal(() => (stars += 1), () => undefined);
let opened = 0;
reveal.start(3, () => (opened += 1));
test("the door swings first", opened === 0 && reveal.lit === 0);
test("a press opens it at once with every star", reveal.finish() && opened === 1 && reveal.lit === 3);
test("a second press finds it open", !reveal.finish() && opened === 1);
test("a turn brings the hint at once", reveal.hintNow() && reveal.hinted);
test("a second turn finds it showing", !reveal.hintNow());
reveal.stop();
test("no hint is waiting once stopped", !reveal.hintNow());

// ---------------------------------------------------------------- Relaxed game switched off in a vault
const play = startPlay(VAULTS[2], makeRng(7));
const wrong = (): void => {
  play.pos = (target(play).gate + 1) % play.vault.dial;
};
wrong();
for (let i = 0; i < 4; i += 1) press(play, true);
test("a relaxed game has no alarm", play.strikes === 4 && play.vault.tries === 3);
play.spared = play.strikes;
test("switched off, the alarm counts from then", counted(play) === 0 && press(play, false) === "wrong" && press(play, false) === "wrong");
test("the alarm's third wrong try sets it off", press(play, false) === "alarm" && counted(play) === 3);
test("the stars still count every wrong try", starsFor(play, 1) === 1);

// ---------------------------------------------------------------- noise, the clue, the stars
{
  const quiet = startPlay(VAULTS[2], makeRng(3));
  test("no noise at first", noise(quiet) === 0 && !caught(quiet));
  for (let i = 0; i < 10; i += 1) makeNoise(quiet, SPIN_NOISE);
  test("fast spins make noise", noise(quiet) === 10 * SPIN_NOISE);
  for (let i = 0; i < 12; i += 1) quieten(quiet);
  test("loose noise dies away", noise(quiet) === 0);
  test("clicks in the torch's light fill the meter", Array.from({ length: 8 }, () => makeNoise(quiet, LIGHT_NOISE)).includes(true) && caught(quiet));
  const slips = startPlay(VAULTS[2], makeRng(3));
  slips.pos = (target(slips).gate + 1) % slips.vault.dial;
  makeNoise(slips, 110);
  test("noise and slips add up: two slips then catch", press(slips, false) === "wrong" && press(slips, false) === "alarm");
  test("slip noise stays", noise(slips) >= NOISE_FULL);
  const easy = startPlay(VAULTS[0], makeRng(3));
  test("the first job has no noise meter", !makeNoise(easy, NOISE_FULL) && noise(easy) === 0);
  test("the first job has two numbers, the guard comes in the second", VAULTS[0].count === 2 && VAULTS[0].patrol[1] === 0 && VAULTS[1].patrol[1] > 0 && VAULTS[1].tries > 0);
}

// ---------------------------------------------------------------- false starts
{
  let found = 0;
  for (let seed = 1; seed <= 40 && found === 0; seed += 1) {
    const p = startPlay(VAULTS[3], makeRng(seed));
    const fake = target(p).start[0];
    if (fake === undefined) continue;
    found += 1;
    const dir = target(p).dir;
    // Come to the false start the way the arrows run, slowly.
    while (p.pos !== fake) turn(p, dir, 1000);
    test("a false start fills the bar the first time", p.sense.feel === 4);
    test("OK on it is a slip", press(p, false) === "wrong" && p.strikes === 1);
    turn(p, dir, 1000);
    turn(p, dir === 1 ? -1 : 1, 1000);
    turn(p, dir === 1 ? -1 : 1, 1000);
    turn(p, dir, 1000);
    test("backed off and come at again, it is dead", p.pos === fake && p.sense.feel === 0);
    const gate = target(p).gate;
    while (p.pos !== gate) turn(p, dir, 1000);
    test("the real number fills", p.sense.feel === 4);
    turn(p, dir, 1000);
    turn(p, dir === 1 ? -1 : 1, 1000);
    turn(p, dir === 1 ? -1 : 1, 1000);
    turn(p, dir, 1000);
    test("and fills again every time", p.pos === gate && p.sense.feel === 4);
  }
  test("job 4 makes false starts", found === 1);
  for (const vault of [...VAULTS, nightVault(0), nightVault(9)]) {
    const p = startPlay(vault, makeRng(11));
    const [low, high] = clueRange(p);
    const gate = target(p).gate;
    test(`${vault.name}: the clue's range holds the number`, low <= gate && gate <= high && high - low + 1 === (vault.dial <= 30 ? 5 : 10));
  }
  const clued = startPlay(VAULTS[0], makeRng(3));
  clued.clue = true;
  test("a clue costs the third star only", starsFor(clued, 1) === 2);
}

// ---------------------------------------------------------------- the Night Shift's safes
for (let k = 0; k < 40; k += 1) {
  const vault = nightVault(k);
  const next = nightVault(k + 1);
  test(`night safe ${k + 1} is no easier than the one before`, next.dial >= vault.dial && next.count >= vault.count && next.reach <= vault.reach && next.take > vault.take);
  test(`night safe ${k + 1} stays within what the jobs ask`, vault.dial <= 60 && vault.count <= 5 && vault.blurMs <= 230 && vault.patrol[0] >= 10);
  for (let seed = 1; seed <= 30; seed += 1) {
    const combination = makeCombination(vault, makeRng(seed * 101 + k));
    const fair = combination.every((t) => t.gate >= 0 && t.gate < vault.dial && t.distance >= 6 && t.distance <= vault.dial - 4);
    if (!fair) test(`night safe ${k + 1}, seed ${seed}: a fair combination`, false);
  }
}
test("the night's combinations are fair", true);

// ---------------------------------------------------------------- every help line fits, in the shared format
const map = JSON.parse(readFileSync(new URL("../node_modules/@busy-app/busy-lib/dist/Utils/font/maps/small.json", import.meta.url), "utf8"));
const raw = map.fonts.small;
const advances = new Map<number, number>();
let prev: number = raw.firstCode;
for (let i = 0; i < raw.runs.length; i += 5) {
  const first = prev + raw.runs[i];
  const last = first + raw.runs[i + 1];
  for (let code = first; code <= last; code += 1) advances.set(code, raw.runs[i + 2]);
  prev = last;
}
const width = (text: string): number => [...text].reduce((sum, letter) => sum + (advances.get(letter.charCodeAt(0)) ?? raw.fallback[0]), 0) - 1;
const BACK_ROOM = 140;
// The button words' width tables match the bar's own font maps.
for (const font of ["small", "tiny"] as const) {
  const fontMap = JSON.parse(readFileSync(new URL(`../node_modules/@busy-app/busy-lib/dist/Utils/font/maps/${font}.json`, import.meta.url), "utf8")).fonts[font];
  const table = new Map<number, number>();
  let before: number = fontMap.firstCode;
  for (let i = 0; i < fontMap.runs.length; i += 5) {
    const first = before + fontMap.runs[i];
    const last = first + fontMap.runs[i + 1];
    for (let code = first; code <= last; code += 1) table.set(code, fontMap.runs[i + 2]);
    before = last;
  }
  let same = true;
  for (let code = 32; code < 127; code += 1) if (Number(ADVANCES[font][code - 32]) !== (table.get(code) ?? fontMap.fallback[0])) same = false;
  test(`the ${font} width table matches the font map`, same);
}
// Every control's name on the front display is drawn in button blue, the rest in the line's colour, side by side.
{
  const parts = buttonLine("t", "Start: yes  Back: no", "#FFFFFFFF", 1, 0);
  const blue = parts.filter((p) => (p as { color?: string }).color === BUTTON_BLUE).map((p) => (p as { text?: string }).text);
  test(`"Start: yes  Back: no" has its two controls in blue (${blue.join(", ")})`, blue.join(",") === "Start,Back");
  const xs = parts.map((p) => (p as { x: number }).x);
  test("the parts follow one another with no gap or overlap", xs[1] === 1 + advance("Start") && xs[2] === 1 + advance("Start: yes  "));
  test("lower case words are not controls", controlParts("turn back a bit").length === 1 && controlParts("now turn right").length === 1);
  test("a hold is one name", controlParts("HOLD OK: edit")[0].text === "HOLD OK");
  for (const words of ["OK: OPEN", "OK: NEXT", "OK: THE END", "OK: AGAIN", "OK: DONE", "OK: ERASE", "OK: TO LIST", "BACK again: leave", "START again: yes", ...HINTS.map((h) => h[0])]) {
    const first = controlParts(words).find((p) => p.control);
    test(`"${words}" names its control in blue`, first !== undefined);
  }
}
// Every card's lines fit the front display (x 1 to 70), and every job's tip the back display.
for (const vault of [...VAULTS, nightVault(0)]) {
  for (const card of vault.fresh) {
    if ("scene" in card) continue;
    const [top, bottom, picture] = card;
    // Beside the noise meter (x 48 on), the words have x 1 to 46.
    const room = picture === "meter" ? 46 : 70;
    test(`"${top}" / "${bottom}" fit a card (${width(top)}, ${width(bottom)} px of ${room})`, width(top) <= room && width(bottom) <= room);
  }
  for (const words of vault.tip) test(`"${words}" fits the back display (${width(words)} px)`, width(words) <= BACK_ROOM);
}
for (const [top, bottom] of [...nightCards(0), ...nightCards(5)]) test(`"${top}" / "${bottom}" fit a card`, width(top) <= 70 && width(bottom) <= 70);
// A job's first card: beside the place's 16 px picture (from x 18), "JOB 10 $1M" and the name, to a pixel short of the edge.
VAULTS.forEach((vault, place) => {
  const top = `JOB ${place + 1} ${money(vault.take)}`;
  test(`"${top}" / "${vault.name}" fit beside the place (${width(top)}, ${width(vault.name)} px)`, width(top) <= 53 && width(vault.name) <= 53);
  test(`job ${place + 1} opens on its place`, cardsFor(place, empty)[0][2 as never] === "place");
});
// The start screen: the record with its label, and the Start/Pause line, fit beside the title art (x 15 to 70).
for (const dollars of [0, 200, 3600, 99000, 150000, 999000, 1050000, 9950000, 12000000, 105000000]) {
  const value = money(dollars);
  test(`"best night ${value}" fits the start screen`, width(`best night ${value}`) <= 56);
}
test("money reads short", money(200) === "$200" && money(2500) === "$2.5K" && money(250000) === "$250K" && money(1400000) === "$1.4M" && money(12400000) === "$12M");
test('"Start: continue" fits the start screen', width("Start: continue") <= 56);
// Every tip card pictures its button, and each line fits the 56 px beside the picture (x 15 to 70).
const TIP_ROOM = 56;
for (const [top, bottom, button] of HINTS) {
  test(`"${top}" pictures its button`, button !== undefined);
  test(`"${top}" / "${bottom}" fit beside the picture (${width(top)}, ${width(bottom)} px)`, width(top) <= TIP_ROOM && width(bottom) <= TIP_ROOM);
}for (const lines of ALL_HELP) {
  for (const line of lines) {
    test(`"${line}" fits the back display (${width(line)} px)`, width(line) <= BACK_ROOM);
    test(`"${line}" is pairs three spaces apart`, line.split("   ").every((pair) => /^[A-Z ]+: [A-Z ]+$/.test(pair)));
  }
  test(`Back is named: ${lines.join(" / ")}`, lines[1].includes("BACK: "));
  const first = lines[0];
  test(`Start/Pause comes first: ${first}`, first.startsWith("START: "));
}

// ---------------------------------------------------------------- false starts on either side of the number
// A false start may lie before the number or past it, so the first full bar is not always the fake.
{
  let before = 0;
  let after = 0;
  for (let seed = 1; seed <= 300; seed += 1) {
    for (const v of [VAULTS[3], VAULTS[9], nightVault(4)]) {
      let from = 0;
      for (const t of makeCombination(v, makeRng(seed))) {
        for (const place of t.start) {
          const clicks = (((place - from) * t.dir) % v.dial + v.dial) % v.dial;
          if (clicks < t.distance) before += 1;
          else after += 1;
        }
        from = t.gate;
      }
    }
  }
  test(`false starts lie both before and past the number (${before} before, ${after} past)`, before > 0 && after > 0 && after > before / 4);
}

// ---------------------------------------------------------------- the guard on his rounds, during play
// On a round the room beside the dial takes the number's and the arrows' place; the dial, the bar and the meter stay.
const dialView = { dial: 30, pos: 12, feel: 1, warm: false, blurred: false, numb: false, dir: 1 as const, at: 0, count: 2, noise: 0.4, clock: null };
const ids = (guard: "away" | "near" | "here"): string[] => dialFront({ ...dialView, guard }).map((e) => e.id);
const stays = ["dd", "fb", "of", "nt"];
test("away: the number and the arrows, no room", ids("away").includes("n") && ids("away").includes("ch") && !ids("away").includes("gw"));
for (const state of ["near", "here"] as const) {
  test(`${state}: the room instead of the number and the arrows`, ids(state).includes("gw") && !ids(state).includes("n") && !ids(state).includes("ch"));
  test(`${state}: the dial, the feel bar and the noise meter stay`, stays.every((id) => ids(state).includes(id)));
}
const anims = (state: "near" | "here"): string => JSON.stringify(dialFront({ ...dialView, guard: state }).find((e) => e.id === "gw"));
test("near and here play their own room", anims("near").includes("watchnear") && anims("here").includes("watchhere"));
// watchnear.anim is 40 frames and watchhere.anim 75, at 25 a second.
test("the rounds last as long as their animations", NEAR_MS === (40 * 1000) / 25 && HERE_MS === (75 * 1000) / 25);
test("the first round comes sooner than any patrol's", VAULTS.every((v) => v.patrol[1] === 0 || FIRST_ROUND[1] <= v.patrol[1]) && FIRST_ROUND[0] >= 5);

// Job 2's zoom shows the guard walking past: zoom1.anim's 60 frames more, at 25 a second, and job 2 is the first guard's.
test("the guard walks by in the first guard job's zoom", WALK_JOB === VAULTS.findIndex((v) => v.patrol[1] > 0) && GUARD_WALK_MS === (60 * 1000) / 25);

console.log(`The controls hold: ${checks} checks.`);
