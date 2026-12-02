// Holds src/game.ts against tools/simulate.py and walks the rules once. No BUSY Bar is needed: Node runs this file
// as it is. It prints the combinations and tells the app makes for 2,000 seeds (tools/test.sh compares them with
// the simulator's) and throws if a rule does not hold. Run everything with: sh tools/test.sh
import { FULL, makeCombination, makeRng, press, settle, stars, startPlay, tellsFor, turn } from "../src/game.ts";
import { VAULTS } from "../src/vaults.ts";

const lines: string[] = [];
VAULTS.forEach((vault, place) => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const combination = makeCombination(vault, makeRng(seed * 7919 + place + 1));
    const parts = combination.map((t) => {
      const tells = tellsFor(vault, t);
      return `${t.gate},${t.dir},${t.distance},[${t.dull.join(" ")}],[${t.echo.join(" ")}],[${t.start.join(" ")}],${tells.live.join("")},${tells.back.join("")},${tells.warm.map((w) => (w ? 1 : 0)).join("")}`;
    });
    lines.push(`${place + 1} ${seed} ${parts.join(" | ")}`);
  }
});
console.log(lines.join("\n"));

// The rules, once through: vault 3 (three numbers, an alarm of three tries).
function check(what: string, ok: boolean): void {
  if (!ok) throw new Error(`failed: ${what}`);
}
const vault = VAULTS[2];
const play = startPlay(vault, makeRng(42));
const first = play.combination[0];
check("a wrong try is counted", press(play, false) === "wrong" && play.strikes === 1);
for (let i = 0; i < first.distance; i += 1) turn(play, 1, 1000);
check("the dial stands on the number with a full bar", play.pos === first.gate && play.sense.feel === FULL && !play.sense.numb);
turn(play, 1, 1000);
check("past the number there is nothing to feel", play.sense.feel === 0);
turn(play, -1, 1000);
check("turned back onto it the dial is numb", play.pos === first.gate && play.sense.numb && play.sense.feel === 0);
turn(play, -1, 10);
check("one fast click alone is not blurred", !play.sense.blurred);
turn(play, -1, 10);
check("a second fast click in a row is", play.sense.blurred);
settle(play);
check("and settles", !play.sense.blurred);
turn(play, 1, 1000);
turn(play, 1, 1000);
check("the first number sets", press(play, false) === "set" && play.at === 1);
check("a second wrong try", press(play, false) === "wrong");
check("the third sets off the alarm", press(play, false) === "alarm");
const relaxed = startPlay(vault, makeRng(42));
for (let i = 0; i < 5; i += 1) check("no alarm in a relaxed game", press(relaxed, true) === "wrong");
const clean = startPlay(vault, makeRng(42));
clean.combination.forEach((t, i) => {
  for (let k = 0; k < t.distance; k += 1) turn(clean, t.dir, 1000);
  check("each number is right", press(clean, false) === (i === vault.count - 1 ? "open" : "set"));
});
check("three stars for a clean, quick job", stars(clean, vault.par) === 3 && stars(clean, vault.par + 1) === 2);
clean.clue = true;
check("a clue costs the third star", stars(clean, 1) === 2);
