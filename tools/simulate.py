#!/usr/bin/env python3
"""
Plays Strongbox's rules outside the BUSY Bar, thousands of times, to check what nobody can check by hand:

    python3 tools/simulate.py                 every vault: is it always solvable from its tells, and how long it takes
    python3 tools/simulate.py --combination SEED VAULT    the combination a seed makes for a vault (1-10)
    python3 tools/simulate.py --dump          combinations and tells as text, to hold against tools/test_game.ts

The rules here are src/game.ts again, in Python, line for line where it matters (the same generator of random
numbers, called in the same order), and the vaults are read out of src/vaults.ts, so the table exists once.
With the same seed both make the same combination; tools/test.sh holds the two against each other.

Three players:
  perfect  knows the combination and turns straight to each number: the fewest clicks there can be.
  careful  knows nothing, never turns too fast to feel, presses only on a full bar, and tests every full bar
           for an echo where the vault has them. It must open every vault with no wrong try: that is the proof
           that the tells are enough.
  quick    spins fast while the dial is cold, reacts a few clicks late to the glow, then goes slowly; where it
           has run past, it turns back and comes again. A rough stand-in for a practised person, to set the
           clocks and the three-star times by.
"""

import re
import statistics
import sys
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
FULL = 4
GLOWS = {"WIDE": (5, 7, 2, 3), "MID": (4, 6, 1, 3), "NARROW": (2, 4, 1, 2), "null": None}


def read_vaults():
    """The table in src/vaults.ts."""
    text = (APP / "src/vaults.ts").read_text()
    for name, numbers in re.findall(r"const (\w+): Glow = \[([\d, ]+)\];", text):
        GLOWS[name] = tuple(int(n) for n in numbers.split(","))
    vaults = []
    rows = re.finditer(
        r'name: "([^"]+)".*?dial: (\d+), count: (\d+), reach: (\d+), blurMs: (\d+), glow: (\w+), '
        r"dull: \[(\d+), (\d+)\], echo: \[(\d+), (\d+)\], starts: \[(\d+), (\d+)\], tries: (\d+), clock: (\d+), par: (\d+)",
        text,
        re.S,
    )
    for m in rows:
        g = m.groups()
        vaults.append(
            dict(name=g[0], dial=int(g[1]), count=int(g[2]), reach=int(g[3]), blur=int(g[4]), glow=GLOWS[g[5]],
                 dull=(int(g[6]), int(g[7])), echo=(int(g[8]), int(g[9])), starts=(int(g[10]), int(g[11])),
                 tries=int(g[12]), clock=int(g[13]), par=int(g[14]))
        )
    return vaults


# ---------------------------------------------------------------- the rules, as in src/game.ts


def make_rng(seed):
    state = [int(abs(seed)) % 2147483647 or 1]

    def rng():
        state[0] = (state[0] * 48271) % 2147483647
        return (state[0] - 1) / 2147483646

    return rng


def between(rng, fewest, most):
    return fewest + int(rng() * (most - fewest + 1))


AFTER_SHARE = 0.4  # the chance that a false start lies past the number (src/game.ts)


def make_combination(vault, rng, start=0):
    targets = []
    origin = start
    dial = vault["dial"]
    for i in range(vault["count"]):
        direction = 1 if i % 2 == 0 else -1
        space = vault["reach"] + 3
        farthest = dial - 4
        dulls = between(rng, *vault["dull"])
        echoes = between(rng, *vault["echo"])
        starts = between(rng, *vault["starts"])
        while dulls + echoes + starts > 0 and space * (dulls + echoes + starts + 1) > farthest:
            if dulls > 0:
                dulls -= 1
            elif echoes > 0:
                echoes -= 1
            else:
                starts -= 1
        after = sum(1 for _ in range(starts) if rng() < AFTER_SHARE)
        fakes = dulls + echoes + starts
        nearest_for = lambda later: max(6, -(-dial // 4), space * (fakes - later + 1))
        while after > 0 and nearest_for(after) > farthest - space * after:
            after -= 1
        before_count = fakes - after
        distance = between(rng, nearest_for(after), farthest - space * after)
        gate = (origin + direction * distance) % dial
        spare = distance - space * (before_count + 1)
        cuts = sorted(between(rng, 0, spare) for _ in range(before_count))
        dull, echo, start = [], [], []
        dulls_left, starts_left = dulls, starts - after
        for k in range(before_count):
            place = (origin + direction * (space * (k + 1) + cuts[k])) % dial
            pick = rng() * (before_count - k)
            if pick < dulls_left:
                dull.append(place)
                dulls_left -= 1
            elif pick < dulls_left + starts_left:
                start.append(place)
                starts_left -= 1
            else:
                echo.append(place)
        spare_after = farthest - distance - space * after
        cuts_after = sorted(between(rng, 0, spare_after) for _ in range(after))
        for k in range(after):
            start.append((origin + direction * (distance + space * (k + 1) + cuts_after[k])) % dial)
        glow = []
        if vault["glow"] is not None:
            g = vault["glow"]
            for place in [gate, *dull, *echo, *start]:
                before = between(rng, g[0], g[1])
                after = between(rng, g[2], g[3])
                glow.append((place, before, after))
        targets.append(dict(gate=gate, dir=direction, dull=dull, echo=echo, start=start, glow=glow, distance=distance))
        origin = gate
    return targets


def tells_for(vault, target):
    live, back, warm = [], [], []
    dial, reach = vault["dial"], vault["reach"]
    for n in range(dial):
        ahead = lambda place: ((place - n) * target["dir"]) % dial
        feel = 0
        to_gate = ahead(target["gate"])
        if to_gate == 0:
            feel = FULL
        elif to_gate <= reach:
            feel = reach - to_gate + 1
        echo_here = False
        for place in target["echo"]:
            to = ahead(place)
            if to == 0:
                feel, echo_here = FULL, True
            elif to <= reach:
                feel = max(feel, reach - to + 1)
        for place in target["start"]:
            to = ahead(place)
            if to == 0:
                feel = FULL
            elif to <= reach:
                feel = max(feel, reach - to + 1)
        for place in target["dull"]:
            to = ahead(place)
            if to < reach:
                feel = max(feel, reach - to)
        glows = any(ahead(place) <= before or dial - ahead(place) <= after for place, before, after in target["glow"])
        live.append(feel)
        back.append(FULL if echo_here else 0)
        warm.append(glows)
    return live, back, warm


# ---------------------------------------------------------------- the players

FAST_MS = 90  # a click while spinning
PRESS_MS = 450  # deciding and pressing
LAG = 3  # clicks a spinning hand runs on after the dial begins to glow


def slow_ms(vault):
    """A click a person can feel: a little over the vault's limit, and never faster than a careful hand goes."""
    return max(vault["blur"] + 70, 280)


class Dial:
    """One number of a combination being sought: where the dial stands, and the clicks and the time spent."""

    def __init__(self, vault, target, pos):
        self.vault, self.target, self.pos = vault, target, pos
        self.live, self.back, self.warm = tells_for(vault, target)
        self.clicks = 0
        self.ms = 0
        self.fast = False  # the last click came fast: the dial blurs on the second fast click in a row
        self.spent = set()  # false starts already come to: dead now

    def step(self, forward, fast):
        """One click; returns (feel, warm). A fast click is blurred where the vault says so."""
        direction = self.target["dir"] if forward else -self.target["dir"]
        self.pos = (self.pos + direction) % self.vault["dial"]
        self.clicks += 1
        self.ms += FAST_MS if fast else slow_ms(self.vault)
        quick = fast and FAST_MS < self.vault["blur"]
        blurred = quick and self.fast
        self.fast = quick
        if blurred:
            feel = 0
        elif not forward:
            feel = self.back[self.pos]
        elif self.pos in self.target["start"]:
            feel = 0 if self.pos in self.spent else FULL
            self.spent.add(self.pos)
        else:
            feel = self.live[self.pos]
        return feel, (forward and self.warm[self.pos])


def is_real(dial):
    """A full bar is tested: one past, two back (over it to the one before), then onto it again. An echo fills turned
    back over; a false start is dead the second time. True when the bar stays quiet turned back and fills again."""
    dial.step(True, False)
    feel, _ = dial.step(False, False)
    if feel == FULL:
        dial.step(True, False)  # past the echo again, on with the search
        return False
    dial.step(False, False)
    feel, _ = dial.step(True, False)
    return feel == FULL


def needs_test(vault):
    return vault["echo"][1] > 0 or vault["starts"][1] > 0


def careful(vault, target, pos):
    dial = Dial(vault, target, pos)
    has_echoes = needs_test(vault)
    for _ in range(vault["dial"] * 3):
        feel, _ = dial.step(True, False)
        if feel == FULL and (not has_echoes or is_real(dial)):
            dial.ms += PRESS_MS
            return dial, dial.pos == target["gate"]
    return dial, False


def quick(vault, target, pos):
    dial = Dial(vault, target, pos)
    has_echoes = needs_test(vault)
    size = vault["dial"]
    searched = set()

    def creep():
        """Slowly forward while the dial glows (or always, on a dial that never does). True when the number is found."""
        while True:
            feel, warm = dial.step(True, False)
            searched.add(dial.pos)
            if feel == FULL and (not has_echoes or is_real(dial)):
                return True
            if vault["glow"] is not None and not warm:
                return False

    if vault["glow"] is None:
        found = creep()
    else:
        found = False
        for _ in range(size * 6):
            feel, warm = dial.step(True, True)
            if not warm or dial.pos in searched:
                continue
            entered = dial.pos
            for _ in range(LAG):
                dial.step(True, True)
            # Back to just before where the glow began, then slowly through all of it.
            while dial.pos != (entered - target["dir"]) % size:
                dial.step(False, True)
            if creep():
                found = True
                break
    dial.ms += PRESS_MS
    return dial, found and dial.pos == target["gate"]


def play(vault, seed, player):
    """A whole vault. Returns (opened with no wrong try, clicks, seconds)."""
    combination = make_combination(vault, make_rng(seed))
    pos, clicks, ms = 0, 0, 0
    for target in combination:
        dial, right = player(vault, target, pos)
        clicks += dial.clicks
        ms += dial.ms
        if not right:
            return False, clicks, ms / 1000
        pos = dial.pos
    return True, clicks, ms / 1000


def check_combination(vault, combination):
    """What must hold for every combination, whoever plays it."""
    pos = 0
    for target in combination:
        live, back, _warm = tells_for(vault, target)
        full = [n for n in range(vault["dial"]) if live[n] == FULL]
        assert sorted(full) == sorted([target["gate"], *target["echo"], *target["start"]]), "a full bar where there is no number"
        assert all(back[f] == 0 for f in target["start"]), "a false start that echoes"
        assert back[target["gate"]] == 0, "the real number echoes"
        assert all(back[e] == FULL for e in target["echo"]), "an echo that does not"
        assert all(0 < live[d] < FULL for d in target["dull"]) or vault["reach"] == 0, "a dull tell that is not"
        assert target["gate"] != pos and live[pos] == 0, "the dial starts on a tell"
        # Nothing right after a full bar or a dull peak: the tells stay apart.
        for place in [target["gate"], *target["echo"], *target["dull"], *target["start"]]:
            assert live[(place + target["dir"]) % vault["dial"]] == 0, "tells run into one another"
        pos = target["gate"]


def percentile(values, share):
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(len(ordered) * share))]


def report(runs=4000):
    vaults = read_vaults()
    print(f"{runs} combinations a vault. Times are a model's, not a person's: see the players at the top of this file.\n")
    print(f"{'vault':<14}{'perfect clicks':>16}{'careful clicks':>16}{'careful s':>11}{'quick s (med / p75 / p95)':>28}{'par':>6}{'clock':>7}")
    for number, vault in enumerate(vaults, 1):
        perfect, c_clicks, c_secs, q_secs = [], [], [], []
        for seed in range(1, runs + 1):
            combination = make_combination(vault, make_rng(seed * 7919 + number))
            check_combination(vault, combination)
            perfect.append(sum(t["distance"] for t in combination))
            ok, clicks, secs = play(vault, seed * 7919 + number, careful)
            assert ok, f"vault {number}, seed {seed}: the careful player failed"
            c_clicks.append(clicks)
            c_secs.append(secs)
            ok, clicks, secs = play(vault, seed * 7919 + number, quick)
            assert ok, f"vault {number}, seed {seed}: the quick player failed"
            q_secs.append(secs)
        quick_text = f"{statistics.median(q_secs):.0f} / {percentile(q_secs, 0.75):.0f} / {percentile(q_secs, 0.95):.0f}"
        print(
            f"{number:>2} {vault['name']:<11}"
            f"{min(perfect):>6}-{max(perfect):<4}{statistics.mean(perfect):>5.0f}"
            f"{statistics.mean(c_clicks):>12.0f}{'':>4}"
            f"{statistics.median(c_secs):>7.0f}/{percentile(c_secs, 0.95):<3.0f}"
            f"{quick_text:>28}{vault['par']:>6}{vault['clock'] or '-':>7}"
        )
    print("\nEvery combination passed its checks, and the careful and the quick player opened every vault with no wrong try.")


def main():
    args = sys.argv[1:]
    if args[:1] == ["--combination"]:
        seed, number = int(args[1]), int(args[2])
        vault = read_vaults()[number - 1]
        for target in make_combination(vault, make_rng(seed)):
            way = "up" if target["dir"] == 1 else "down"
            print(f"{target['gate']} {way} {target['distance']} dull={target['dull']} echo={target['echo']} glow={target['glow']}")
        return
    if args[:1] == ["--dump"]:
        # The same lines tools/test_game.ts prints from src/game.ts: the two must not differ.
        for number, vault in enumerate(read_vaults(), 1):
            for seed in range(1, 201):
                parts = []
                for t in make_combination(vault, make_rng(seed * 7919 + number)):
                    live, back, warm = tells_for(vault, t)
                    parts.append(
                        f"{t['gate']},{t['dir']},{t['distance']},[{' '.join(map(str, t['dull']))}],[{' '.join(map(str, t['echo']))}],[{' '.join(map(str, t['start']))}],"
                        f"{''.join(map(str, live))},{''.join(map(str, back))},{''.join('1' if w else '0' for w in warm)}"
                    )
                print(f"{number} {seed} {' | '.join(parts)}")
        return
    report()


if __name__ == "__main__":
    main()
