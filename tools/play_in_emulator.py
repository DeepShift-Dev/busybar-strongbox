#!/usr/bin/env python3
"""
Plays a vault on the emulated BUSY Bar's dial the way a careful player does, with no knowledge of the
combination: one slow click at a time the way the arrows run, a screenshot after every click to read the feel bar,
and OK on a full bar. It is how the scripted tests play a vault now that the app has no test hook.

    python3 tools/play_in_emulator.py NUMBERS --dial SIZE [--echo] [--clue] [--out FOLDER]

Run it while the app shows a vault's dial (the cards put away), the dial on 0. It sets NUMBERS numbers, the first
turning right, then left, and so on, and stops after the last one is pressed: the door then opens. SIZE is
how many numbers the vault's dial has (src/vaults.ts), so the tool can count where the dial stands.

  --echo   for the jobs with fakes that fill the bar (4 on): every full bar is tested, one click past, back onto it,
           one more back, then onto it again. A bar that fills turned back is an echo; one that stays empty the second
           time is a false start; one that fills again is the number, and OK is pressed there.
  --clue   asks for a clue first (Start, then Start again), reads the top of the range the clue names ("between
           40-49") from the screen, and fails unless the first number found by feel lies in that range.
  --out    keeps a screenshot of the first bar of each strength, of every full bar, of each echo turned back over
           and of the clue.

Dull false tells need nothing: their bar never fills. While the guard's round shows beside the dial, the tool waits. The dial's position is counted click by click, so the tool
knows each number it finds. Needs Pillow and the BUSY Bar Emulator; while other sessions share the emulator, run it
inside a script passed to their lock.
"""

import subprocess
import sys
import tempfile
import time
from pathlib import Path

from PIL import Image

EMULATOR = str(Path.home() / ".busy-emulator/bin/busy-emulator")
# The feel meter (src/front.ts): a lock's pin in a chamber at x 43 to 45, rows 2 to 13. The pin's lit top stands in
# row 11 with no feel, then rows 9, 7, 5, and 3 on a full bar.
BAR_X = 44
PIN_TOPS = {11: 0, 9: 1, 7: 2, 5: 3, 3: 4}
# The guard's round (src/front.ts): the room takes the number's and the arrows' place, 27x16 from x 15. Its wall is
# never quite black, where the number and the arrows leave the screen dark (rows 1 to 8 of column 40). The tool freezes
# while it shows, as a careful player does.
ROOM_COLUMN = 40
ROOM_ROWS = range(1, 9)
TORCH_WAIT_S = 0.3
LARGEST_DIAL = 60
# A careful hand: with the press and the screenshot (about 70 ms each) the clicks come well over 0.23 s apart, the
# slowest vault's limit for a click it can feel.
CLICK_GAP_S = 0.2
# The clue's words stay 2.6 s (src/vault.ts): a turn of the wheel would put them away, but the tool lets them be.
CLUE_WAIT_S = 2.8

# The small font's digits, learned from the dial's own neighbours (src/front.ts: "nl" ends at x 12, "nr" starts at
# x 31, rows 3 to 7), whose numbers the tool knows: then the clue's number can be read off the screen.
NEIGHBOUR_ROWS = range(3, 8)
LEFT_NEIGHBOUR = range(0, 13)
RIGHT_NEIGHBOUR = range(31, 42)
# The clue's lower line, "between 20-29" (small, bottom-aligned at y 17: rows 10 to 14, from x 1).
CLUE_ROWS = range(10, 15)
CLUE_COLUMNS = range(0, 72)


def emulator(*args):
    subprocess.run([EMULATOR, *args], check=True, capture_output=True)


def lit(pixel, faint=False):
    """A pixel that is on; `faint` counts the dial's dim neighbours too."""
    return max(pixel) > (20 if faint else 80)


def brass(pixel):
    r, g, b = pixel[:3]
    return r > 150 and g > 90 and r > b + 40


def feel(image):
    """The pin's height, 0 to 4, and whether it is a full bar (the pin at the gold line)."""
    for y in range(3, 14):
        if brass(image.getpixel((BAR_X, y))):
            strength = PIN_TOPS.get(y, 0)
            return strength, strength == 4
    return 0, False


def torch(image):
    """The guard's round is showing: the room's wall beside the dial, where the dial screen is dark."""
    return any(sum(image.getpixel((ROOM_COLUMN, y))[:3]) > 15 for y in ROOM_ROWS)


def glyphs(image, rows, columns, faint=False):
    """The lit shapes in a strip of the screen, left to right: each glyph as text, with the gap before it."""
    found, current, gap = [], [], 0
    for x in columns:
        column = "".join("#" if lit(image.getpixel((x, y)), faint) else "." for y in rows)
        if "#" in column:
            current.append(column)
        elif current:
            found.append((gap, "|".join(current)))
            current, gap = [], 1
        elif found:
            gap += 1
    if current:
        found.append((gap, "|".join(current)))
    return found


class Player:
    def __init__(self, work, out, echoes):
        self.shot = Path(work) / "front.png"
        self.out = out
        self.echoes = echoes
        self.pos = 0
        self.dial = None
        self.digits = {}
        self.kept = set()
        self.clicks = 0

    def look(self):
        emulator("screenshot", "--out", str(self.shot))
        return Image.open(self.shot).convert("RGB")

    def keep(self, image, name):
        if self.out is not None and name not in self.kept:
            self.kept.add(name)
            image.save(self.out / f"{name}.png")

    def learn(self, image):
        """Learns the small digits from the dial's neighbours: pos - 1 on the left, pos + 1 on the right."""
        if self.dial is None:
            return
        for number, columns in (((self.pos - 1) % self.dial, LEFT_NEIGHBOUR), ((self.pos + 1) % self.dial, RIGHT_NEIGHBOUR)):
            shapes = [shape for _gap, shape in glyphs(image, NEIGHBOUR_ROWS, columns, faint=True)]
            if len(shapes) == len(str(number)):
                for digit, shape in zip(str(number), shapes):
                    self.digits[shape] = digit

    def click(self, way):
        # Freeze while the guard comes round: a click in the torch's light makes noise.
        waited = 0
        while torch(self.look()) and waited < 40:
            if waited == 0:
                print("  the guard comes round: frozen")
            time.sleep(TORCH_WAIT_S)
            waited += 1
        emulator("press", way)
        self.clicks += 1
        self.pos += 1 if way == "up" else -1
        if self.dial is not None:
            self.pos %= self.dial
        time.sleep(CLICK_GAP_S)
        image = self.look()
        self.learn(image)
        return image

    def find(self, way, index):
        """Turns `way` until the number: a full bar, and, with echoes, one that is not there turned back."""
        for _ in range(LARGEST_DIAL * 2):
            image = self.click(way)
            strength, full = feel(image)
            if 0 < strength < 4:
                self.keep(image, f"feel{strength}")
            if not full:
                continue
            self.keep(image, f"full-{index}-{self.pos}")
            if not self.echoes:
                return
            # The test: one past, back onto it (an echo fills turned back), one more back, then onto it again (a false
            # start is dead the second time; the number fills every time).
            back = "down" if way == "up" else "up"
            self.click(way)
            image = self.click(back)
            _strength, full = feel(image)
            if full:
                self.keep(image, f"echo-{index}-{self.pos}")
                print(f"  an echo at {self.pos}: full again turned back, so not the number")
                self.click(way)
                continue
            self.click(back)
            image = self.click(way)
            _strength, full = feel(image)
            if full:
                return
            self.keep(image, f"falsestart-{index}-{self.pos}")
            print(f"  a false start at {self.pos}: dead the second time, so not the number")
        raise SystemExit(f"No number in {LARGEST_DIAL * 2} clicks turning {way}: is a vault's dial showing?")

    def read_clue(self, image):
        """The number at the end of the clue's lower line (the top of its range), read with the digits learned from the dial."""
        shapes = glyphs(image, CLUE_ROWS, CLUE_COLUMNS)
        number = ""
        for gap, shape in reversed(shapes):
            if shape not in self.digits:
                break
            number = self.digits[shape] + number
            if gap > 1:
                break
        return int(number) if number else None


def main():
    args = sys.argv[1:]
    if len(args) < 3 or not args[0].isdigit() or "--dial" not in args:
        raise SystemExit(__doc__)
    numbers = int(args[0])
    dial = int(args[args.index("--dial") + 1])
    out = Path(args[args.index("--out") + 1]) if "--out" in args else None
    if out is not None:
        out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="strongbox-play-") as work:
        player = Player(work, out, "--echo" in args)
        player.dial = dial
        clue = None
        if "--clue" in args:
            # A few clicks right and back first teach the tool the digits it needs to read the clue.
            for way in ("up",) * 4 + ("down",) * 4 + ("down", "up"):
                player.click(way)
            emulator("press", "start")
            time.sleep(0.4)
            player.keep(player.look(), "clue-asks")
            emulator("press", "start")
            time.sleep(0.4)
            clue_image = player.look()
            player.keep(clue_image, "clue")
            time.sleep(CLUE_WAIT_S)
        found = []
        for i in range(numbers):
            way = "up" if i % 2 == 0 else "down"
            player.find(way, i + 1)
            found.append(player.pos)
            print(f"number {i + 1}: {player.pos} turning {'right' if way == 'up' else 'left'}, OK pressed")
            emulator("press", "ok")
            time.sleep(CLICK_GAP_S)
        print(f"{player.clicks} clicks in all")
        if "--clue" in args:
            # Read only now: by the end every digit has been seen on the dial.
            clue = player.read_clue(clue_image)
            span = 5 if dial <= 30 else 10
            print(f"the clue's range ended at {clue}, the first number found by feel was {found[0]}")
            if clue is None or not (clue - span < found[0] <= clue):
                raise SystemExit("The clue and the dial do not agree.")


if __name__ == "__main__":
    main()
