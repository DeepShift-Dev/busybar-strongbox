#!/usr/bin/env python3
"""
Draws Strongbox's pictures: every .anim under src/animations, and the two app icons in src/appmeta.

    python3 tools/make_art.py [--sheets <folder>] [--app-icons] [--icon-preview <file.png>]

Everything is drawn by this code, pixel by pixel: the door that swings open, the loot of the ten vaults, the
arrows under the dial, the stars, and the icons of the list. The frames are packed with the BUSY Bar firmware's
own encoder (scripts/seq2anim.py of github.com/busy-app/busybar-firmware), so the script needs those scripts and
Pillow:

    BUSY_FIRMWARE_SCRIPTS=<path to busybar-firmware/scripts> python3 tools/make_art.py

--sheets also writes the pictures enlarged, to look at without a BUSY Bar. --app-icons draws only the app icons;
--icon-preview first writes an 8x sheet with the icons before (above) and after (below).

Why animation files: the firmware plays a .anim by itself, 25 frames a second, while the app only names the file.
Drawing a frame from the app's JavaScript costs a request to the BUSY Bar each time.
"""

import json
import math
import os
import random
import sys
import tempfile
import types
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
APP = HERE.parent
ENCODER = Path(os.environ.get("BUSY_FIRMWARE_SCRIPTS", APP.parent / ".tools/firmware-encoder/scripts"))
OUT = APP / "src/animations"

FPS = 25
CLEAR = (0, 0, 0, 0)

COLORS = {
    "W": "#FFFFFF", "w": "#C8D4E8", "S": "#A0B0C0", "s": "#607080", "d": "#384858", "F": "#4C5C6C",
    "Y": "#FFE040", "y": "#FFA020", "K": "#FFD040", "k": "#C08010", "L": "#FFF6B0",
    "R": "#FF5050", "r": "#C02020", "T": "#FF9090",
    "G": "#40D878", "g": "#209850", "N": "#58C878", "n": "#2E8A50",
    "B": "#40A0FF", "b": "#2060C0", "C": "#80E8FF", "P": "#B080FF", "p": "#7040C0",
    "O": "#D89850", "o": "#6A3A18", "Q": "#F0B870",
}


def rgb(code):
    h = code.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


PAINT = {letter: rgb(code) for letter, code in COLORS.items()}


class Frame:
    """One frame: a grid of colors, clear where nothing is lit."""

    def __init__(self, width, height):
        self.width, self.height = width, height
        self.cells = [[CLEAR] * width for _ in range(height)]

    def dot(self, x, y, paint):
        if 0 <= x < self.width and 0 <= y < self.height:
            self.cells[y][x] = PAINT[paint] if isinstance(paint, str) else paint
        return self

    def rows(self, text, dx=0, dy=0):
        """Paints a picture written as rows of letters; '.' leaves what is there."""
        for y, row in enumerate(text.strip("\n").split("\n")):
            for x, letter in enumerate(row):
                if letter != ".":
                    self.dot(x + dx, y + dy, letter)
        return self

    def image(self):
        im = Image.new("RGBA", (self.width, self.height), CLEAR)
        for y, row in enumerate(self.cells):
            for x, cell in enumerate(row):
                if cell[3]:
                    im.putpixel((x, y), cell)
        return im


def shade(color, share):
    """A color at a share of its brightness."""
    return (min(255, int(color[0] * share)), min(255, int(color[1] * share)), min(255, int(color[2] * share)), 255)


def blend(a, b, t):
    return (int(a[0] + (b[0] - a[0]) * t), int(a[1] + (b[1] - a[1]) * t), int(a[2] + (b[2] - a[2]) * t), 255)


def sparkle(frame, x, y, size, paint="W"):
    """A twinkle: size 1 is a dot, 2 a plus, 3 a four-pointed star."""
    if size <= 0:
        return
    frame.dot(x, y, paint)
    if size >= 2:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            frame.dot(x + dx, y + dy, paint)
    if size >= 3:
        for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)):
            frame.dot(x + dx, y + dy, "L")


def twinkle(t, start, hold=3):
    """How big a twinkle that starts at frame `start` is at frame t: it grows, holds and shrinks."""
    steps = [1, 2, 3, 2, 1]
    i = (t - start) // hold
    return steps[i] if 0 <= i < len(steps) else 0


# ---------------------------------------------------------------- the loot
#
# What each job's safe holds, 16x16, shown when its door opens and, from then on, in the list. Each loops over two
# seconds with a twinkle or two.

LOOT = {
    # The corner shop's takings: banknotes and a coin.
    "loot0": ("""
................
..NNNNNNNNNNN...
..NnnnnnnnnnN...
..NnnNNLNNnnN...
.NNNNNNNNNNNN...
.NnnnnnnnnnnNN..
.NnnNNLLNNnnNn..
.NnnNNLLNNnnNn..
.NnnnnnnnnnnNn..
.NNNNNNNNNNNNn..
..nnnnnnnnnnnn..
.........KKKK...
........KLLKKk..
........KKKKKk..
.........kkkk...
""", [(11, 12, 8), (7, 6, 32)]),
    # A gold watch.
    "loot1": ("""
................
......kKKk......
......kKKk......
.....KKKKKK.....
....KLwwwwwK....
...KLwwwSwwwk...
...KwwwwSwwwk...
...KwwwwSSSwk...
...KwwwwwwwwK...
....KwwwwwwK....
.....KkkkkK.....
......kKKk......
......kKKk......
""", [(5, 4, 4), (10, 5, 30)]),
    # A string of pearls with a ruby drop.
    "loot2": ("""
................
..W..........W..
..w..........w..
..W..........W..
...w........w...
...W........W...
....w......w....
....W......W....
.....wW..Ww.....
.......WW.......
.......RR.......
......RTRr......
.......rr.......
""", [(2, 1, 6), (13, 3, 30)]),
    # A painting in a gold frame: hills under a sun.
    "loot3": ("""
................
.KKKKKKKKKKKKKK.
.KLLLLLLLLLLLkK.
.KLBBBBBBBBBBkK.
.KLBBBBBBBYYBkK.
.KLBBBBBBBYYBkK.
.KLBBBBBBBBBBkK.
.KLBBNBBBBBBBkK.
.KLBNNNBBBNBBkK.
.KLNNNNNBNNNNkK.
.KLNNnNNNNNnNkK.
.KkkkkkkkkkkkkK.
.KKKKKKKKKKKKKK.
""", [(2, 1, 4), (13, 11, 30)]),
    # A ruby ring.
    "loot4": ("""
................
......RRRR......
.....RTTRRr.....
.....RTRRrr.....
......RRrr......
.....KKrrKK.....
....KK....KK....
...KK......KK...
...K........K...
...K........k...
...K........k...
...KK......kk...
....KK....kk....
.....KKKkkk.....
......Kkkk......
""", [(7, 2, 3), (9, 3, 27)]),
    # Casino chips: three stacks.
    "loot5": ("""
................
................
.....BBBB.......
....BWBBWB......
....bbbbbb......
.RRRRBWBBWB.....
RWRRWRbbbbb.....
rrrrrrBWBBWB....
RWRRWRbbbbbbGGG.
rrrrrrBWBBWGWGGW
RWRRWRbbbbbgggg.
rrrrrr.....GWGGW
...........gggg.
""", [(6, 2, 6), (1, 6, 30)]),
    # A gold mask.
    "loot6": ("""
................
....KKKKKKKK....
...KLLKKKKKKk...
..KLKKKKKKKKKk..
..KKKKKKKKKKKk..
..K...KKKK...k..
..KK.KKKKKK.kk..
..KKKKKkkKKKKk..
..KKKKKkkKKKKk..
...KKKKkkKKKk...
...KKKKKKKKKk...
...KK.rrrr.kk...
....KKKKKKkk....
.....KKKKkk.....
......KKkk......
""", [(4, 2, 5), (11, 9, 29)]),
    # Gold bars.
    "loot7": ("""
................
................
.....LLLLLL.....
....KKKKKKKk....
....KKKKKKKk....
...KKKKKKKKKk...
...kkkkkkkkkk...
................
.LLLLLL.LLLLLL..
KKKKKKKkKKKKKKk.
KKKKKKKkKKKKKKk.
KKKKKKKkKKKKKKk.
kkkkkkkkkkkkkkk.
""", [(6, 2, 4), (2, 8, 20), (11, 8, 36)]),
    # New coins from the press: two piles.
    "loot8": ("""
................
.........KKKK...
........KLLLLk..
........KKKKKk..
....KKKK.kkkk...
...KLLLLkKKKKk..
...KKKKKkKKKKk..
....kkkk.kkkk...
...KLLLLkKKKKk..
...KKKKKkKKKKk..
....kkkk.kkkk...
...KLLLLkLLLLk..
...KKKKKkKKKKk..
....kkkk.kkkk...
""", [(10, 2, 2), (5, 5, 26)]),
    # The crown.
    "loot9": ("""
................
................
..K....K....K...
..K....K....K...
..KK..KKK..KK...
..KK..KKK..KK...
..KKKKKKKKKKK...
..KRKKKBKKKRK...
..KKKKKKKKKKK...
..LLLLLLLLLLL...
..KKKKKKKKKKk...
..kkkkkkkkkkk...
""", [(2, 2, 2), (7, 2, 14), (12, 2, 26), (7, 7, 38)]),
}


def loot(name):
    picture, twinkles = LOOT[name]
    lines = picture.strip("\n").split("\n")
    dy = (16 - len(lines)) // 2

    def draw():
        frames = []
        for t in range(50):
            f = Frame(16, 16)
            f.rows(picture, 0, dy)
            for x, y, start in twinkles:
                sparkle(f, x, y + dy, twinkle(t, start))
            frames.append(f)
        return frames, []

    return draw


# ---------------------------------------------------------------- the icons of the list

# 15 px wide, drawn a pixel in from the left: icons in the list keep clear of the display's edge.
SAFE = """
.SSSSSSSSSSSSS.
SdddddddddddddS
Sd...ssss....dS
Sd..s....s...dS
Sd.s......s.KdS
Sd.s......s.KdS
Sd.s......s.KdS
Sd.s......s.KdS
Sd..s....s...dS
Sd...ssss....dS
SdddddddddddddS
.SSSSSSSSSSSSS.
.SS........SS..
"""
# Where the dial's mark stands as it turns: round the inside of the dial's ring.
MARKS = [(7, 3), (9, 4), (10, 5), (10, 6), (9, 7), (8, 8), (7, 8), (5, 7), (4, 6), (4, 5), (5, 4), (6, 3)]


def safe():
    """A safe nobody has opened yet: its dial turns a little one way, then back, as if a hand were trying it."""
    walk = [0, 0, 0, 1, 2, 3, 4, 4, 4, 3, 2, 1, 0, 0, 11, 10, 9, 9, 9, 10, 11, 0, 0, 0, 0]
    frames = []
    for t in range(len(walk) * 3):
        f = Frame(16, 16).rows(SAFE, 1, 1)
        x, y = MARKS[walk[t // 3]]
        f.dot(x, y + 1, "W")
        f.dot(7, 6, "s").dot(8, 6, "s")
        frames.append(f)
    return frames, []


# The start screen's safe, 13 px wide, so that the record beside it has room: drawn a pixel in from the left.
TITLE_SAFE = """
.SSSSSSSSSSS.
SdddddddddddS
Sd...sss...dS
Sd..s...s..dS
Sd.s.....s.dS
Sd.s.....sKdS
Sd.s.....sKdS
Sd.s.....s.dS
Sd..s...s..dS
Sd...sss...dS
SdddddddddddS
.SSSSSSSSSSS.
.SS.......SS.
"""
TITLE_MARKS = [(6, 3), (7, 3), (8, 4), (8, 5), (8, 6), (8, 7), (7, 8), (6, 8), (5, 8), (4, 7), (4, 6), (4, 5), (4, 4), (5, 3)]


def title():
    """The start screen's art: the safe, its door ajar on a seam of gold light that swells and fades slowly, and its
    dial turning once round in three seconds. Calm: nothing flashes."""
    frames = []
    count = 75
    for t in range(count):
        f = Frame(16, 16).rows(TITLE_SAFE, 1, 1)
        x, y = TITLE_MARKS[(t * len(TITLE_MARKS) // count) % len(TITLE_MARKS)]
        f.dot(x + 1, y + 1, "W")
        f.dot(7, 6, "s").dot(7, 7, "s")
        # The seam: the door's free edge stands a pixel open, and the light inside shows through it.
        glow = 0.55 + 0.45 * (0.5 - 0.5 * math.cos(2 * math.pi * t / count))
        for row in range(2, 11):
            middle = 1 - abs(row - 6) / 5
            f.dot(12, row + 1, shade(GLOW_CORE if middle > 0.6 else PAINT["K"], min(1.0, glow * (0.6 + 0.4 * middle))))
        # The light falls on the floor in front of the door.
        for dx in (-1, 0, 1):
            f.dot(12 + dx, 14, shade(PAINT["K"], glow * (0.5 if dx == 0 else 0.25)))
        frames.append(f)
    return frames, []


def locked():
    """A vault that cannot be tried yet: a padlock, dim."""
    f = Frame(16, 16).rows("""
.....ssss.......
....s....s......
...s......s.....
...s......s.....
..dddddddddd....
..dddddddddd....
..dddd..dddd....
..dddd..dddd....
..ddddd.dddd....
..dddddddddd....
..dddddddddd....
""", 2, 2)
    return [f, f], []


def reset():
    """Start over: an arrow that goes round."""
    f = Frame(16, 16).rows("""
.....wwwww......
...ww.....ww....
..w.........w...
..w.........w...
.w...........w..
.w...........w..
.w.........wwwww
..w.........www.
..w..........w..
...ww...........
.....wwwww......
""", 0, 2)
    return [f, f], []


DOME = """
....######....
...########...
..##########..
..##########..
..##########..
..##########..
.ssssssssssss.
.SSSSSSSSSSSS.
"""


def siren():
    """Caught: a police lamp, its red and blue halves flashing in turn, with rays on the lit side."""
    frames = []
    red, blue = PAINT["R"], PAINT["B"]
    # Six frames a side: about two flashes a second, well under the three a second that is safe to look at.
    for t in range(24):
        red_lit = (t // 6) % 2 == 0
        f = Frame(16, 16)
        for y, row in enumerate(DOME.strip("\n").split("\n")):
            for x, letter in enumerate(row):
                if letter == "#":
                    left = x < 7
                    lit = left == red_lit
                    f.dot(x + 1, y + 6, (red if left else blue) if lit else shade(red if left else blue, 0.35))
                elif letter != ".":
                    f.dot(x + 1, y + 6, letter)
        rays = red if red_lit else blue
        side = 0 if red_lit else 1
        for x, y in ((1, 1), (2, 2), (3, 3), (6, 1), (6, 2)) if side == 0 else ((14, 1), (13, 2), (12, 3), (9, 1), (9, 2)):
            f.dot(x, y + 1, rays)
        frames.append(f)
    return frames, []


def moon():
    """The Night Shift: a crescent moon, with two stars that twinkle in turn."""
    frames = []
    for t in range(50):
        f = Frame(16, 16).rows("""
......LLL.......
....LLLL........
...LLL..........
..LLL...........
..LLL...........
..LLL...........
..LLLL..........
...LLLLL........
....LLLLLLL.....
......LLLL......
""", 1, 3)
        sparkle(f, 11, 4, twinkle(t, 4))
        sparkle(f, 13, 10, twinkle(t, 28))
        frames.append(f)
    return frames, []


# ---------------------------------------------------------------- the pins
#
# A number found: the inside of the lock, seen from the side. One pin for each number of the combination, in a
# brass plug under a steel housing. A pin that is not set yet sits low, across the line where the plug turns, and
# blocks it; the pin just found slides up into line and sparks; the ones found before are already in line.

PIN_SHEAR = 7  # the line where the plug turns
PIN_DROP = 2  # how far a pin that is not set sits below its place


def pin_columns(count):
    """Where each pin stands: two pixels wide, one apart, the row centred in the lock."""
    start = 1 + (14 - (3 * count - 1)) // 2
    return [start + 3 * i for i in range(count)]


def pins(found, count):
    """`found` pins of `count` are set; the last of them has just been found."""

    def draw():
        frames = []
        for t in range(30):
            f = Frame(16, 16)
            for x in range(1, 15):
                f.dot(x, 2, "s").dot(x, 14, "s")
            for x in range(1, 15):
                for y in range(PIN_SHEAR + 1, 14):
                    f.dot(x, y, "k")
            for i, x in enumerate(pin_columns(count)):
                if i < found - 1:
                    drop = 0
                elif i == found - 1:
                    drop = PIN_DROP if t < 3 else (1 if t < 6 else 0)
                else:
                    drop = PIN_DROP
                lit = i < found
                for dx in (0, 1):
                    for y in range(3, PIN_SHEAR):
                        f.dot(x + dx, y + drop, "S" if lit else "d")
                    for y in range(PIN_SHEAR + 1, PIN_SHEAR + 5):
                        f.dot(x + dx, y + drop, "L" if lit else "y")
            for x in range(1, 15):
                if f.cells[PIN_SHEAR][x][3] == 0:
                    f.dot(x, PIN_SHEAR, "F")
            sparkle(f, pin_columns(count)[found - 1], PIN_SHEAR, twinkle(t, 6, 2), "W")
            frames.append(f)
        return frames, []

    return draw


# ---------------------------------------------------------------- stars

STAR = """
...Y...
...Y...
YYYYYYY
.YYYYY.
..YYY..
.YY.YY.
.Y...Y.
"""


def star():
    """A star earned: it pops, and stays."""
    frames = []
    for t in range(12):
        f = Frame(7, 7)
        if t < 2:
            f.dot(3, 3, "W")
        elif t < 4:
            sparkle(f, 3, 3, 2, "W")
        elif t < 7:
            f.rows(STAR.replace("Y", "W"))
        elif t < 9:
            f.rows(STAR.replace("Y", "L"))
        else:
            f.rows(STAR)
        frames.append(f)
    return frames, []


SMALL_STAR = """
..Y..
YYYYY
.YYY.
.Y.Y.
Y...Y
"""


def star5():
    """A star earned, small, for the list of vaults, where it sits beside a label."""
    f = Frame(5, 5).rows(SMALL_STAR)
    return [f, f], []


def nostar5():
    """A star not earned, small: its shape, faint."""
    f = Frame(5, 5)
    for y, row in enumerate(SMALL_STAR.strip("\n").split("\n")):
        for x, letter in enumerate(row):
            if letter != ".":
                f.dot(x, y, (70, 70, 70, 255))
    return [f, f], []


def nostar():
    """A star not earned: its outline, faint."""
    f = Frame(7, 7)
    for y, row in enumerate(STAR.strip("\n").split("\n")):
        for x, letter in enumerate(row):
            if letter != ".":
                f.dot(x, y, (70, 70, 70, 255))
    return [f, f], []


# ---------------------------------------------------------------- the arrows under the dial

ARROWS_WIDTH = 24  # drawn at x 17, under the number: clear of the safe's dial and two pixels short of the feel bar
ARROW_EVERY = 7


def arrows(direction):
    """Chevrons that run the way the dial is to be turned: 1 to the right."""

    def draw():
        frames = []
        for t in range(ARROW_EVERY * 2):
            f = Frame(ARROWS_WIDTH, 3)
            shift = t // 2
            for x in range(-ARROW_EVERY, ARROWS_WIDTH + ARROW_EVERY):
                if (x - shift * direction) % ARROW_EVERY != 0:
                    continue
                color = PAINT["G"] if (x - shift * direction) // ARROW_EVERY % 3 == 0 else shade(PAINT["G"], 0.45)
                # Only whole chevrons: one cut off by the edge reads as a stray dot.
                if 0 <= x < ARROWS_WIDTH and 0 <= x + direction < ARROWS_WIDTH:
                    f.dot(x, 0, color).dot(x + direction, 1, color).dot(x, 2, color)
            frames.append(f)
        return frames, []

    return draw


# ---------------------------------------------------------------- the door
#
# The whole front display, played once when the last number is right: the wheel on the door spins and its bolts
# draw back, the door swings open on its hinges, and gold light pours out over the steel wall.

DOOR_LEFT, DOOR_RIGHT = 24, 47  # the doorway's first and last column
DOOR_FRAMES = 62
SPIN_UNTIL, OPEN_UNTIL = 16, 44

STEEL, STEEL_LIT, STEEL_DARK = PAINT["S"], PAINT["w"], PAINT["s"]
FACE = PAINT["F"]
GLOW_CORE, GLOW_EDGE = (255, 250, 200, 255), PAINT["K"]


def ease(t):
    return t * t * (3 - 2 * t)


def door():
    rng = random.Random(7)
    glints = [(rng.randrange(DOOR_LEFT + 4, DOOR_RIGHT - 1), rng.randrange(2, 14), rng.randrange(OPEN_UNTIL - 14, DOOR_FRAMES - 12)) for _ in range(7)]
    frames = []
    width_full = DOOR_RIGHT - DOOR_LEFT + 1
    for t in range(DOOR_FRAMES):
        f = Frame(72, 16)
        open_share = 0.0 if t < SPIN_UNTIL else ease(min(1.0, (t - SPIN_UNTIL) / (OPEN_UNTIL - SPIN_UNTIL)))
        # The wall: a rail along the top and the bottom, with rivets; the light from the doorway falls on it.
        for x in range(72):
            if DOOR_LEFT - 1 <= x <= DOOR_RIGHT + 1:
                continue
            away = DOOR_LEFT - 1 - x if x < DOOR_LEFT else x - DOOR_RIGHT - 1
            for y in range(16):
                rail = y in (0, 15)
                rivet = y in (2, 13) and x % 8 == 3
                base = shade(STEEL_DARK, 0.7) if rail else (STEEL_DARK if rivet else None)
                # The glow reaches further as the door opens, and fades with the distance from the doorway.
                reach = open_share * 26
                light = max(0.0, 1 - away / reach) * open_share if reach > 0 else 0.0
                light *= 0.55 + 0.45 * (1 - abs(y - 7.5) / 7.5)
                if t >= OPEN_UNTIL:
                    light *= 0.9 + 0.1 * math.sin((t - OPEN_UNTIL) * 0.7)
                if light > 0.06:
                    glow = shade(GLOW_EDGE, min(1.0, light * 0.9))
                    f.dot(x, y, blend(glow, base, 0.35) if base else glow)
                elif base:
                    f.dot(x, y, base)
        # The frame of the doorway.
        for y in range(16):
            f.dot(DOOR_LEFT - 1, y, STEEL).dot(DOOR_RIGHT + 1, y, STEEL)
        # What is behind the door: light, brightest in the middle.
        if open_share > 0:
            for x in range(DOOR_LEFT, DOOR_RIGHT + 1):
                for y in range(16):
                    far = math.hypot((x - (DOOR_LEFT + DOOR_RIGHT) / 2) / 12, (y - 7.5) / 8)
                    f.dot(x, y, blend(GLOW_CORE, GLOW_EDGE, min(1.0, far)))
            for x, y, start in glints:
                sparkle(f, x, y, twinkle(t, start, 2))
        # The door itself: hinged on the left, narrower as it swings towards us, and darker.
        width = max(3, round(width_full * (1 - open_share * 0.9)))
        tone = 1 - 0.45 * open_share
        for i in range(width):
            x = DOOR_LEFT + i
            edge = i in (0, width - 1)
            for y in range(16):
                rim = y in (0, 15) or edge
                f.dot(x, y, shade(STEEL if rim else FACE, tone))
        # The wheel on the door: a ring and four spokes that turn; squeezed with the door as it swings.
        squeeze = width / width_full
        cx = DOOR_LEFT + width / 2
        angle = (min(t, SPIN_UNTIL) / SPIN_UNTIL) ** 0.8 * math.pi * 1.5
        if width >= 7:
            for k in range(24):
                a = k * math.pi / 12
                f.dot(round(cx + math.cos(a) * 5 * squeeze), round(7.5 + math.sin(a) * 5), shade(STEEL_LIT, tone))
            for spoke in range(4):
                a = angle + spoke * math.pi / 2
                for r in (1, 2, 3, 4):
                    f.dot(round(cx + math.cos(a) * r * squeeze), round(7.5 + math.sin(a) * r), shade(PAINT["K"], tone))
            f.dot(round(cx), 7, shade(PAINT["L"], tone)).dot(round(cx), 8, shade(PAINT["L"], tone))
        # The bolts on the door's free edge draw back before it moves.
        if t < SPIN_UNTIL:
            out = round(2 * (1 - min(1.0, t / (SPIN_UNTIL - 4))))
            for y in (3, 12):
                for i in range(out):
                    f.dot(DOOR_RIGHT + 1 + i, y, PAINT["K"])
                    f.dot(DOOR_RIGHT + 1 + i, y + 1, PAINT["k"])
        frames.append(f)
    return frames, []


# ---------------------------------------------------------------- the title
#
# The whole front display, played once at launch: in the dark, a torch beam sweeps the steel wall and finds the name
# in gold letters; the letters stay lit, a glint runs across them, and the name fades for the start screen.

TITLE_FONT = {
    "S": [".####.", "##..##", "##....", ".####.", "....##", "##..##", ".####."],
    "T": ["######", "..##..", "..##..", "..##..", "..##..", "..##..", "..##.."],
    "R": ["#####.", "##..##", "##..##", "#####.", "##.##.", "##..##", "##..##"],
    "O": [".####.", "##..##", "##..##", "##..##", "##..##", "##..##", ".####."],
    "N": ["##..##", "###.##", "######", "##.###", "##..##", "##..##", "##..##"],
    "G": [".####.", "##..##", "##....", "##.###", "##..##", "##..##", ".####."],
    "B": ["#####.", "##..##", "##..##", "#####.", "##..##", "##..##", "#####."],
    "X": ["##..##", "##..##", ".####.", "..##..", ".####.", "##..##", "##..##"],
}
TITLE_WORD = "STRONGBOX"
INTRO_FRAMES = 80
# The name's tones, top to bottom: pale gold, gold, deep gold.
TITLE_TONES = [PAINT["L"], PAINT["L"], PAINT["K"], PAINT["K"], PAINT["K"], PAINT["k"], PAINT["k"]]


# The O of BOX is a safe's dial, 9x9 and a row taller each way than the letters: its ring in the letters' gold, a dark
# face with four ticks and a white zero mark, a steel knob, and a gold index above it. It spins as the beam finds it,
# then clicks round to its index as the glint runs.
DIAL_AT = 7  # the second O
DIAL_SIZE = 9


def title_layout():
    """The left edge of each letter (the dial is 9 wide), centred: 3 to 67."""
    widths = [DIAL_SIZE if i == DIAL_AT else 6 for i in range(len(TITLE_WORD))]
    left = (72 - (sum(widths) + len(widths) - 1)) // 2
    edges = []
    for w in widths:
        edges.append(left)
        left += w + 1
    return edges


def title_cells():
    """Where the letters' pixels are, the dial left out, in rows 4 to 10."""
    cells = []
    for i, (letter, left) in enumerate(zip(TITLE_WORD, title_layout())):
        if i == DIAL_AT:
            continue
        for y, row in enumerate(TITLE_FONT[letter]):
            for x, mark in enumerate(row):
                if mark == "#":
                    cells.append((left + x, 4 + y))
    return cells


def dial_turn(t):
    """How far the title's dial is turned at frame t, in turns: it spins as the beam crosses, and is home by frame 50."""
    if t < 8:
        return 0.0
    if t >= 50:
        return 0.0
    return -1.75 * (1 - ease((t - 8) / 42))


def title_dial(turned):
    """The dial's pixels, {(x, y): colour}, turned `turned` turns clockwise."""
    cx = title_layout()[DIAL_AT] + (DIAL_SIZE - 1) / 2
    cy = 7.0
    face, knob, rim, tick, zero = rgb("#1A2028"), rgb("#A8B8D0"), rgb("#3A4656"), rgb("#7888A0"), PAINT["W"]
    out = {}
    for x in range(int(cx) - 4, int(cx) + 5):
        for y in range(3, 12):
            r = math.hypot(x - cx, y - cy)
            if r <= 0.5:
                out[(x, y)] = knob
            elif r <= 1.1:
                out[(x, y)] = rim
            elif r <= 3.2:
                out[(x, y)] = face
            elif r <= 4.6:
                out[(x, y)] = TITLE_TONES[max(0, min(6, y - 4))]
    angle = turned * 2 * math.pi
    for k in range(4):
        a = angle + k * math.pi / 2
        x, y = round(cx + 2.7 * math.sin(a)), round(cy - 2.7 * math.cos(a))
        if out.get((x, y)) == face:
            out[(x, y)] = zero if k == 0 else tick
    out[(int(cx), 2)] = PAINT["K"]
    return out


def intro():
    cells = title_cells()
    dial_x = title_layout()[DIAL_AT]
    frames = []
    for t in range(INTRO_FRAMES):
        f = Frame(72, 16)
        # The torch: a soft round of light that crosses the wall from the left between frames 8 and 46.
        sweep = (t - 8) / 38
        beam_x = -10 + 92 * ease(min(1.0, max(0.0, sweep)))
        beam_on = 0 <= sweep <= 1.0
        fade = 1.0 if t < INTRO_FRAMES - 8 else (INTRO_FRAMES - 1 - t) / 7
        for x in range(72):
            for y in range(16):
                light = max(0.0, 1 - math.hypot(x - beam_x, (y - 7.5) * 1.4) / 11) if beam_on else 0.0
                rail = y in (0, 15) or (y in (2, 13) and x % 8 == 3)
                if rail:
                    f.dot(x, y, shade(blend(STEEL_DARK, PAINT["y"], light * 0.6), max(0.25, min(1.0, 0.45 + light)) * fade))
                elif light > 0.08:
                    f.dot(x, y, shade(PAINT["y"], light * 0.5 * fade))
        # The letters: lit once the beam has passed them, brightest in the beam, then a glint from frame 50.
        glint = (t - 50) * 3 - 8
        dial = title_dial(dial_turn(t))
        lit_dial = not (beam_x < dial_x - 3 and t < 50)
        for (x, y) in cells + (list(dial) if lit_dial else []):
            if beam_x < x - 3 and t < 50:
                continue
            in_beam = max(0.0, 1 - abs(x - beam_x) / 9) if beam_on else 0.0
            tone = dial[(x, y)] if (x, y) in dial else TITLE_TONES[y - 4]
            share = min(1.0, 0.7 + 0.3 * in_beam) if t < 50 else 1.0
            color = shade(tone, share)
            gold = (x, y) not in dial or dial[(x, y)] in TITLE_TONES or dial[(x, y)] == PAINT["K"]
            if t >= 50 and gold and abs((x + (y - 7)) - glint) <= 1:
                color = blend(color, (255, 255, 255, 255), 0.75)
            f.dot(x, y, shade(color, fade))
        # The dial clicks home: the index flashes white for a moment.
        if 50 <= t < 54:
            f.dot(dial_x + 4, 2, shade(PAINT["W"], fade))
        if 58 <= t < 72:
            sparkle(f, title_layout()[-1] + 6, 4, twinkle(t, 58, 3))
        frames.append(f)
    return frames, []


# ---------------------------------------------------------------- the zoom into the safe
#
# The whole front display, played once as a job's cards end: the room the job is in, dim, a pool of light on its
# safe; the view closes in on the safe's dial until it stands where the dial screen draws it (src/front.ts: 13x13 at
# x 1, y 1), the room fades away and the dial is left, pixel for pixel the dial screen's own.

ZOOM_SS = 16  # the room is drawn at 16 px a pixel, then looked at through the moving view
ZOOM_FRAMES = 34
ZOOM_HOLD, ZOOM_UNTIL = 5, 27  # still at first, closing in until frame 27, then the room fades
DIAL_RADIUS = 1.6  # the safe's dial in the room; on the dial screen its bezel reaches 6.4
DISC_CENTRE, DISC_REACH = 7.5, 6.4


def disc_cells():
    """The dial screen's dial on 0, as src/front.ts draws it: {(x, y): colour}."""
    colors = {"b": rgb("#4C5C6C"), "f": rgb("#1A2028"), "k": rgb("#8898B0"), "g": rgb("#FFD040"), "t": rgb("#A0B0C0"), "z": rgb("#FFFFFF")}
    grid = {}
    for y in range(13):
        for x in range(13):
            r = math.hypot(x - 6, y - 6)
            if x == 6 and y == 0:
                grid[(x, y)] = "g"
            elif r <= 1.2:
                grid[(x, y)] = "k"
            elif r <= 4.7:
                grid[(x, y)] = "f"
            elif r <= 6.4:
                grid[(x, y)] = "b"

    def mark(angle, radius, letter):
        x, y = round(6 + radius * math.sin(angle)), round(6 - radius * math.cos(angle))
        if grid.get((x, y)) == "f":
            grid[(x, y)] = letter

    for k in range(12):
        mark(k * math.pi / 6, 4, "z" if k == 0 else "t")
    mark(0, 2.8, "z")
    return {(x + 1, y + 1): colors[letter] for (x, y), letter in grid.items()}


class Room:
    """A room 72x16 pixels, drawn at ZOOM_SS px a pixel."""

    def __init__(self, wall, floor):
        from PIL import ImageDraw
        self.im = Image.new("RGB", (72 * ZOOM_SS, 16 * ZOOM_SS), wall)
        self.d = ImageDraw.Draw(self.im)
        self.box(0, 14, 72, 16, floor)

    def box(self, x0, y0, x1, y1, color):
        s = ZOOM_SS
        self.d.rectangle([round(x0 * s), round(y0 * s), round(x1 * s) - 1, round(y1 * s) - 1], fill=color)
        return self

    def disc(self, cx, cy, r, color):
        s = ZOOM_SS
        self.d.ellipse([round((cx - r) * s), round((cy - r) * s), round((cx + r) * s) - 1, round((cy + r) * s) - 1], fill=color)
        return self

    def poly(self, points, color):
        self.d.polygon([(x * ZOOM_SS, y * ZOOM_SS) for x, y in points], fill=color)
        return self

    def dial(self, cx, cy):
        """The safe's dial, in the dial screen's colours, so that the view lands on it."""
        k = DIAL_RADIUS / DISC_REACH
        self.disc(cx, cy, 6.4 * k, "#4C5C6C").disc(cx, cy, 4.7 * k, "#1A2028")
        for i in range(12):
            a = i * math.pi / 6
            self.disc(cx + 4 * k * math.sin(a), cy - 4 * k * math.cos(a), 0.45 * k, "#FFFFFF" if i == 0 else "#A0B0C0")
        self.disc(cx, cy, 1.2 * k, "#8898B0").disc(cx, cy - 6 * k, 0.5 * k, "#FFD040")
        return self

    def safe(self, x0, body, trim="#A0B0C0"):
        """A safe standing on the floor, 10 wide, its dial at (x0 + 4, 9.5); returns the dial's centre."""
        self.box(x0, 13.5, x0 + 1.5, 14.5, "#202020").box(x0 + 8.5, 13.5, x0 + 10, 14.5, "#202020")
        self.box(x0, 5.5, x0 + 10, 13.6, trim).box(x0 + 0.5, 6, x0 + 9.5, 13.1, body)
        self.box(x0 + 1, 6.5, x0 + 9, 12.6, shade_hex(body, 0.8))
        self.box(x0 + 6.6, 9.1, x0 + 8.2, 9.9, trim).box(x0 + 0.5, 7, x0 + 1, 8, trim).box(x0 + 0.5, 11, x0 + 1, 12, trim)
        self.dial(x0 + 4, 9.5)
        return (x0 + 4, 9.5)

    def vault_door(self, cx, steel="#5A6474"):
        """A round vault door set in the wall, its dial in the middle; returns the dial's centre."""
        self.disc(cx, 7.5, 7.2, "#1A1E24").disc(cx, 7.5, 6.6, steel).disc(cx, 7.5, 5.2, shade_hex(steel, 0.8))
        for i in range(8):
            a = i * math.pi / 4
            self.disc(cx + 5.9 * math.cos(a), 7.5 + 5.9 * math.sin(a), 0.45, "#C8D4E8")
        for i in range(4):
            a = i * math.pi / 2 + math.pi / 4
            self.poly([(cx + 2.2 * math.cos(a) - 0.3 * math.sin(a), 7.5 + 2.2 * math.sin(a) + 0.3 * math.cos(a)),
                       (cx + 4.4 * math.cos(a) - 0.3 * math.sin(a), 7.5 + 4.4 * math.sin(a) + 0.3 * math.cos(a)),
                       (cx + 4.4 * math.cos(a) + 0.3 * math.sin(a), 7.5 + 4.4 * math.sin(a) - 0.3 * math.cos(a)),
                       (cx + 2.2 * math.cos(a) + 0.3 * math.sin(a), 7.5 + 2.2 * math.sin(a) - 0.3 * math.cos(a))], "#A0B0C0")
        self.dial(cx, 7.5)
        return (cx, 7.5)

    def lit(self, centre, reach=13, dark=0.32):
        """Dim everywhere but a pool of torchlight round `centre`."""
        from PIL import ImageEnhance
        dim = ImageEnhance.Brightness(self.im).enhance(dark)
        mask = Image.new("L", self.im.size, 0)
        from PIL import ImageDraw
        md = ImageDraw.Draw(mask)
        steps = 24
        for i in range(steps):
            r = reach * (1 - i / steps)
            md.ellipse([(centre[0] - r) * ZOOM_SS, (centre[1] - r * 0.8) * ZOOM_SS, (centre[0] + r) * ZOOM_SS, (centre[1] + r * 0.8) * ZOOM_SS], fill=int(255 * (i + 1) / steps))
        self.im = Image.composite(self.im, dim, mask)
        return self


def shade_hex(code, share):
    r, g, b, _a = shade(rgb(code), share)
    return (r, g, b)


def room_for(place):
    """Each job's room, with its safe; returns the room and the dial's centre."""
    if place == 0:  # Corner Shop: shelves of tins
        room = Room("#3A3022", "#2A2218")
        for y in (4, 9):
            for x0 in (6, 46):
                room.box(x0, y + 1.5, x0 + 20, y + 2, "#6A5034")
                for i in range(6):
                    room.box(x0 + 1 + i * 3.2, y - 0.5, x0 + 3 + i * 3.2, y + 1.5, ["#C04040", "#E0C040", "#4080C0", "#40A060"][(i + y) % 4])
        return room, room.safe(31, "#2E7A50")
    if place == 1:  # Pawn Shop: clocks on the wall, a guitar
        room = Room("#2E2838", "#201A28")
        for cx, cy in ((10, 5), (20, 7), (52, 5)):
            room.disc(cx, cy, 2.4, "#B08040").disc(cx, cy, 1.9, "#E8E0C8").box(cx - 0.15, cy - 1.4, cx + 0.15, cy, "#202020").box(cx, cy - 0.15, cx + 1.1, cy + 0.15, "#202020")
        room.disc(62, 11, 2.4, "#A05A28").disc(62, 8.4, 1.7, "#A05A28").box(61.7, 1.5, 62.3, 7, "#5A3A18").disc(62, 10.5, 0.6, "#1A1008")
        return room, room.safe(31, "#5A6070")
    if place == 2:  # Hotel Safe: striped paper, a lamp, the end of a bed
        room = Room("#3A2830", "#2A1C22")
        for x in range(0, 72, 4):
            room.box(x, 0, x + 2, 14, "#33222A")
        room.poly([(14, 4), (18, 4), (19.5, 7), (12.5, 7)], "#E8C880").box(15.6, 7, 16.4, 10, "#806040").box(13, 10, 19, 14, "#4A3020")
        room.box(48, 9, 72, 14, "#E8E0D8").box(48, 11, 72, 14, "#7A3040").box(50, 8, 56, 10, "#FFFFFF")
        return room, room.safe(31, "#8A8070")
    if place == 3:  # Art Dealer: paintings in gold frames
        room = Room("#2C2C36", "#1E1E26")
        for x0, w, canvas in ((5, 11, "#3A70B0"), (18, 7, "#B04838"), (50, 9, "#C8A040"), (61, 7, "#408858")):
            room.box(x0, 2.5, x0 + w, 10, "#C8A040").box(x0 + 0.7, 3.2, x0 + w - 0.7, 9.3, canvas)
        return room, room.safe(31, "#2A2A30", "#C8A040")
    if place == 4:  # Jeweller: glass cases that glint
        room = Room("#20283A", "#141A26")
        for x0 in (5, 49):
            room.box(x0, 8, x0 + 18, 14, "#5A6A80").box(x0 + 0.5, 8.5, x0 + 17.5, 11, "#9AC0E0")
            for i in range(4):
                room.disc(x0 + 2.5 + i * 4.2, 10, 0.5, ["#FF5050", "#FFFFFF", "#40E070", "#80B0FF"][i])
        return room, room.safe(31, "#284880")
    if place == 5:  # Casino: red walls, a row of lights, a green table
        room = Room("#3A1018", "#240A10")
        for i in range(18):
            room.disc(2 + i * 4, 2, 0.6, "#FFD040" if i % 2 == 0 else "#FF7040")
        room.box(48, 9, 70, 11, "#207040").box(49, 11, 51, 14, "#3A2010").box(67, 11, 69, 14, "#3A2010")
        for i in range(3):
            room.disc(53 + i * 2.2, 8.6, 0.8, ["#FF5050", "#4080FF", "#FFFFFF"][i])
        return room, room.safe(31, "#7A2028", "#FFD040")
    if place == 6:  # Museum: stone columns, a statue on a plinth
        room = Room("#34302A", "#24201C")
        for x0 in (6, 18, 54, 66):
            room.box(x0 - 0.5, 1, x0 + 3.5, 2, "#C8C0B0").box(x0, 2, x0 + 3, 13, "#A8A090").box(x0 - 0.5, 13, x0 + 3.5, 14, "#C8C0B0")
        room.box(44, 10, 49, 14, "#A8A090").disc(46.5, 6.5, 1.2, "#D8D0C0").box(45.5, 7.5, 47.5, 10, "#D8D0C0")
        return room, room.safe(28, "#6A5030", "#C8A040")
    if place == 7:  # City Bank: tiled wall, the vault door
        room = Room("#2A3038", "#1C2026")
        for x in range(0, 72, 6):
            room.box(x, 0, x + 0.4, 14, "#343C46")
        room.box(0, 7, 72, 7.4, "#343C46")
        return room, room.vault_door(36)
    if place == 8:  # The Mint: stacks of coins either side of the vault door
        room = Room("#2C2A24", "#1E1C18")
        for x0 in (8, 13, 18, 50, 55, 60):
            h = 3 + (x0 * 7) % 5
            for k in range(int(h)):
                room.box(x0, 13.5 - k, x0 + 3.6, 14 - k, "#FFD040" if k % 2 == 0 else "#C08010")
        return room, room.vault_door(36, "#6A6050")
    if place == 9:  # Treasury: marble, gold bars stacked high
        room = Room("#3A3A40", "#26262C")
        for x0 in (4, 50):
            for row in range(3):
                for i in range(3 - row):
                    bx = x0 + row * 2.5 + i * 5.5
                    room.poly([(bx, 14 - row * 2), (bx + 5, 14 - row * 2), (bx + 4.2, 12.2 - row * 2), (bx + 0.8, 12.2 - row * 2)], "#FFD040")
        return room, room.vault_door(36, "#7A8090")
    # The Night Shift: an office at night, the moon in the window
    room = Room("#141A28", "#0E121C")
    room.box(8, 2, 22, 10, "#3A4050").box(8.6, 2.6, 21.4, 9.4, "#0A1430").box(14.8, 2.6, 15.2, 9.4, "#3A4050")
    room.disc(18.5, 5, 1.6, "#FFF6B0").disc(19.3, 4.5, 1.4, "#0A1430")
    room.box(48, 9, 66, 10, "#5A4030").box(49, 10, 50.5, 14, "#3A2818").box(63.5, 10, 65, 14, "#3A2818")
    return room, room.safe(31, "#4C5460")


GUARD_WALK_FRAMES = 60  # job 2's zoom first shows the guard walking past the safe, torch out (src/vaults.ts)


def zoom(place):
    walk = GUARD_WALK_FRAMES if place == 1 else 0

    def draw():
        room, centre = room_for(place)
        room.lit(centre)
        world = room.im.load()
        width, height = room.im.size
        scale_end = DISC_REACH / DIAL_RADIUS
        target = disc_cells()
        frames = []

        def look(t):
            u = ease(min(1.0, max(0.0, (t - ZOOM_HOLD) / (ZOOM_UNTIL - ZOOM_HOLD))))
            scale = math.exp(u * math.log(scale_end))
            ax = centre[0] + (DISC_CENTRE - centre[0]) * u
            ay = centre[1] + (DISC_CENTRE - centre[1]) * u
            seen = {}
            for y in range(16):
                for x in range(72):
                    total = [0, 0, 0]
                    for sy in range(3):
                        for sx in range(3):
                            wx = (x + (sx + 0.5) / 3 - ax) / scale + centre[0]
                            wy = (y + (sy + 0.5) / 3 - ay) / scale + centre[1]
                            px, py = int(wx * ZOOM_SS), int(wy * ZOOM_SS)
                            if 0 <= px < width and 0 <= py < height:
                                c = world[px, py]
                                total = [total[0] + c[0], total[1] + c[1], total[2] + c[2]]
                    seen[(x, y)] = (total[0] // 9, total[1] // 9, total[2] // 9, 255)
            return seen

        # The guard walks in from the right, past the safe, and out at the left, his beam ahead of him.
        still = look(0) if walk else None
        for t in range(walk):
            left = round(74 - t * 1.4)
            legs = "stride" if (t // 3) % 2 == 0 else "pass"
            guard_px, lens = guard_cells(left, -1, legs)
            beam = math.pi + 0.12 + 0.1 * math.sin(t * 0.25)
            f = Frame(72, 16)
            for (x, y), color in still.items():
                light = beam_light(x, y, lens, beam, 34)
                lit = shade(color, min(1.6, 1 + light * 1.6))
                f.dot(x, y, blend(lit, PAINT["Y"], min(0.4, light * 0.45)))
            for (x, y), color in guard_px.items():
                if 0 <= x < 72:
                    f.dot(x, y, shade(color, min(1.0, 0.75 + beam_light(x, y, lens, beam, 34))))
            frames.append(f)
        for t in range(ZOOM_FRAMES):
            seen = look(t)
            fade = max(0.0, (t - ZOOM_UNTIL) / (ZOOM_FRAMES - 1 - ZOOM_UNTIL))
            f = Frame(72, 16)
            for (x, y), c in seen.items():
                goal = target.get((x, y))
                if fade >= 1 and goal is None:
                    continue
                f.dot(x, y, blend(c, goal if goal else (0, 0, 0, 255), fade))
            frames.append(f)
        return frames, []
    return draw


# ---------------------------------------------------------------- the guard on his rounds
#
# The whole front display, played as a card before the second job: a dark room, the safe in the corner and crates;
# a guard walks in with a torch, stops, sweeps the beam up and down searching, looks behind him, and walks off.

GUARD_FRAMES = 120
GUARD_COLORS = {"c": rgb("#22305A"), "b": rgb("#101830"), "s": rgb("#C89060"), "u": rgb("#2C4078"), "a": rgb("#2C4078"), "K": PAINT["K"], "t": rgb("#909090"),
                "L": rgb("#FFF6B0"), "p": rgb("#1C2648"), "h": rgb("#0C0C0C")}
GUARD_TOP = [
    "..ccc...",
    ".cccccb.",
    "..sss...",
    "..sss...",
    ".uuuu...",
    "uuKuuatL",
    ".uuuu...",
    ".uuuu...",
]
GUARD_LEGS = {
    "stride": [".pp..pp.", "pp....pp", "hh....hh"],
    "pass": ["..pppp..", "..pp.pp.", "..hh.hh."],
    "stand": ["..pp.pp.", "..pp.pp.", "..hh.hh."],
}


def guard_room():
    """The room the guard searches, at full light: the beam shows its colours."""
    room = {}
    for x in range(72):
        for y in range(16):
            if y >= 14:
                room[(x, y)] = rgb("#3A3530")
            else:
                brick = (y % 4 == 3) or ((x + (4 if (y // 4) % 2 else 0)) % 8 == 0)
                room[(x, y)] = rgb("#3A4458") if brick else rgb("#4A5670")
    for (x0, x1, y0) in ((52, 60, 9), (60, 67, 11), (55, 63, 5)):
        for x in range(x0, x1):
            for y in range(y0, 14 if y0 != 5 else 9):
                edge = x in (x0, x1 - 1) or y == y0
                room[(x, y)] = rgb("#8A6034") if edge else rgb("#A8784A")
    # The safe in the corner: the list's safe, in green enamel.
    safe_rows = SAFE.strip("\n").split("\n")
    for y, row in enumerate(safe_rows):
        for x, letter in enumerate(row):
            inside = 0 < y < 11 and 0 < x < 14
            if letter == "d":
                room[(x + 3, y + 2)] = rgb("#1E5A38")
            elif letter != ".":
                room[(x + 3, y + 2)] = PAINT[letter]
            elif inside:
                room[(x + 3, y + 2)] = rgb("#2E7A50")
    return room


def guard():
    room = guard_room()
    frames = []
    for t in range(GUARD_FRAMES):
        # Where he is (the sprite's left edge), which way he faces, which legs, and where the beam points.
        if t < 40:
            x, face, legs = 73 - t * 0.75, -1, "stride" if (t // 4) % 2 == 0 else "pass"
            beam = math.pi - 0.18 + 0.04 * math.sin(t * 0.8)
        elif t < 80:
            x, face, legs = 43, -1, "stand"
            beam = math.pi - 0.15 + 0.42 * math.sin((t - 40) / 40 * 2 * math.pi)
        elif t < 86:
            x, face, legs = 43, 1, "stand"
            beam = 0.15
        else:
            x, face, legs = 43 + (t - 86) * 0.85, 1, "stride" if (t // 4) % 2 == 0 else "pass"
            beam = 0.12 + 0.04 * math.sin(t * 0.8)
        left = round(x)
        lens = (left + 7, 7) if face == 1 else (left, 7)
        f = Frame(72, 16)
        for (px, py), color in room.items():
            dx, dy = px + 0.5 - (lens[0] + 0.5), py + 0.5 - (lens[1] + 0.5)
            d = math.hypot(dx, dy)
            light = 0.0
            if d > 0.5:
                off = abs((math.atan2(dy, dx) - beam + math.pi) % (2 * math.pi) - math.pi)
                if off < 0.3 and d < 46:
                    light = (1 - d / 46) ** 1.1 * min(1.0, (0.3 - off) / 0.1)
            light += max(0.0, 1 - d / 2.5) * 0.6
            lit = shade(color, min(1.0, 0.16 + light * 1.1))
            f.dot(px, py, blend(lit, PAINT["Y"], min(0.4, light * 0.45)))
        rows = GUARD_TOP + GUARD_LEGS[legs]
        for y, row in enumerate(rows):
            for i, letter in enumerate(row):
                if letter == ".":
                    continue
                gx = left + (i if face == 1 else 7 - i)
                tone = 1.0 if letter == "L" else (0.75 if letter in "sK" else 0.9)
                f.dot(gx, 3 + y, shade(GUARD_COLORS[letter], tone))
        frames.append(f)
    return frames, []


# ---------------------------------------------------------------- the places, on each job's first card
#
# Each job opens on a picture of the place being broken into, at night, 16x16 beside the job's name: the corner shop's
# awning, the pawnbroker's three balls, the hotel's sign, the gallery's painting, the jeweller's diamond, the casino's
# lights, the museum's columns, the bank's coin, the mint's chimney, the treasury's dome. Each has a small loop of
# life: a light that flickers, a sign that blinks, lights that chase, smoke, a flag, a torch behind the columns.

PLACE_FRAMES = 50
PLACE_COLORS = {
    "b": "#8A4A3A", "B": "#5E3024", "r": "#D04040", "w": "#D8D8DC", "v": "#A8A8B4", "Y": "#FFD870", "y": "#B08840",
    "d": "#3A2A20", "s": "#B8B4A8", "S": "#7A7668", "K": "#FFD040", "k": "#B07810", "G": "#304060", "n": "#141420",
    "p": "#5A2870", "P": "#8A48A8", "R": "#E03030", "C": "#A0E8FF", "e": "#1E5040", "E": "#2E7A58", "o": "#FF8030",
    "g": "#262630", "m": "#6A7080", "M": "#9AA0B0", "q": "#8A8A94", "h": "#7A6A58", "H": "#9A8A70", "a": "#8C92A2",
    "A": "#5C6272", "L": "#FFD040", "l": "#704810", "U": "#3A70B0",
}
PLACE_ROWS = {
    0: ["................", "................", "................", "................", "...BBBBBBBBBB...", "...bbbbbbbbbb...",
        "..rrwwrrwwrrww..", "..rrwwrrwwrrww..", "..r.w.r.w.r.w...", "...bbbbbbbbbb...", "...bYYYYYbddb...", "...bYyYyYbddb...",
        "...bYYYYYbdkb...", "...bbbbbbbddb...", "..ssssssssssss..", "gggggggggggggggg"],
    1: ["................", "................", ".....SSSSSSSSSS.", ".....ssssssssss.", "..kkkEEEEEEEEEE.", "kkkkkEEEEEEEEEE.",
        "KK.KKEGnGnGnGEE.", "kk.kkEGnGnGnGEE.", ".....EGnGnGnGEE.", ".KK..EEEEEEEEEE.", ".kk..EEEEEEEEEE.", ".....EYyYyEEddE.",
        ".....EYYYYEEdkE.", ".....EEEEEEEddE.", "....ssssssssssss", "gggggggggggggggg"],
    2: ["................", "....HHHHHHHH....", "....hYhnhYhhhR..", "....hhhhhhhh.R..", "....hnhYhnhh.R..", "....hhhhhhhh.R..",
        "....hYhYhnhh.R..", "....hhhhhhhh....", "....hnhnhYhh....", "....hhhhhhhh....", "....hYhnhYhh....", "....hhhhhhhh....",
        "...rrrrrrrrrr...", "....hhhddhhh....", "..ssssssssssss..", "gggggggggggggggg"],
    3: ["................", "................", "..vvvvvvvvvvvv..", "..SSSSSSSSSSSS..", "..vvvvvvvvvvvv..", "..vGGGGGGGGGGv..",
        "..vGGKKKKKKGGv..", "..vGGKCCCCKGGv..", "..vGGKEECCKGGv..", "..vGGKEEEEKGGv..", "..vGGKKKKKKGGv..", "..vGGGGGGGGGGv..",
        "..vvvvvddvvvvv..", "..vvvvvddvvvvv..", "..ssssssssssss..", "gggggggggggggggg"],
    4: ["................", "......CwwC......", ".....CCCCCC.....", "......CCCC......", ".......CC.......", ".......mm.......",
        "..KKKKKKKKKKKK..", "..eeeeeeeeeeee..", "..eYYYYeeYYYYe..", "..eYRYCeeYwYUe..", "..eYYYYeeYYYYe..", "..eeeeeddeeeee..",
        "..eeeeeddeeeee..", "..eeeeedkeeeee..", "..ssssssssssss..", "gggggggggggggggg"],
    5: ["................", "..LLLLLLLLLLLL..", "..LRRRRRRRRRRL..", "..LRRwwRRwwRRL..", "..LRRwwRRwwRRL..", "..LRRRRRRRRRRL..",
        "..LLLLLLLLLLLL..", "...pppppppppp...", "...pPPpPPpPPp...", "...pYYYYYYYYp...", "...pYddYYddYp...", "...pYddYYddYp...",
        "...pYddYYddYp...", "...pppppppppp...", "..ssssssssssss..", "gggggggggggggggg"],
    6: ["................", ".......ss.......", ".....ssssss.....", "...ssssssssss...", ".ssssssssssssss.", ".SSSSSSSSSSSSSS.",
        ".nssnssnssnssnn.", ".nssnssnssnssnn.", ".nssnssnssnssnn.", ".nssnssnssnssnn.", ".nssnssnssnssnn.", ".nssnssnssnssnn.",
        ".nssnssnssnssnn.", ".SSSSSSSSSSSSSS.", "ssssssssssssssss", "gggggggggggggggg"],
    7: ["................", "................", ".AAAAAAAAAAAAAA.", ".aaaaaaaaaaaaaa.", ".aaaaakKKkaaaaa.", ".aaaaaKKKKaaaaa.",
        ".aaaaakKKkaaaaa.", ".AAAAAAAAAAAAAA.", ".aGnGaddddaGnGa.", ".aGnGaddddaGnGa.", ".aGnGaddddaGnGa.", ".aaaaaddddaaaaa.",
        ".aaaaaddddaaaaa.", ".AAAAAAAAAAAAAA.", "ssssssssssssssss", "gggggggggggggggg"],
    8: ["................", "................", "............MM..", "....m...m...MM..", "...mm..mm..mMM..", "..mmm.mmm.mmMM..",
        ".mmmmmmmmmmmMM..", ".bbbbbbbbbbbbbb.", ".boobboobboobbb.", ".boobboobboobbb.", ".bbbbbbbbbbbbbb.", ".bbbbbddbbbbbbb.",
        ".bbbbbddbbbbbbb.", ".bbbbbddbbbbbbb.", "ssssssssssssssss", "gggggggggggggggg"],
    9: [".......kRR......", ".......kRR......", ".......k........", "......KKKK......", ".....KKKKKK.....", "....kKKKKKKk....",
        "....kkkkkkkk....", "..ssssssssssss..", "..SSSSSSSSSSSS..", "..snssnssnssns..", "..snssnssnssns..", "..snssnssnssns..",
        "..snssnssnssns..", ".SSSSSSSSSSSSSS.", "ssssssssssssssss", "gggggggggggggggg"],
}
# A few stars in each sky, where the picture leaves it clear.
PLACE_STARS = [(1, 1), (5, 2), (11, 0), (14, 3), (8, 1), (2, 5), (13, 6), (0, 9)]


def place_frame(place, t):
    """Job `place`'s picture at frame t of its loop."""
    grid = [list(row) for row in PLACE_ROWS[place]]
    put = lambda x, y, letter: grid[y].__setitem__(x, letter) if grid[y][x] != "." or letter == "." else None
    beat = t // 6
    if place == 0 and t % 25 in (7, 8):  # the shop's light flickers
        for x in range(4, 9):
            if grid[10][x] == "Y":
                grid[10][x] = "y"
    if place == 1 and (t // 5) % 10 < 3:  # a glint runs over the three balls
        x, y = [(0, 6), (3, 6), (1, 9)][(t // 5) % 10]
        grid[y][x] = "w"
    if place == 2:  # the sign blinks; a room's light goes out and on
        if (t // 12) % 2 == 1:
            for y in range(2, 7):
                grid[y][13] = "r"
        if t >= 25:
            grid[8][9] = "n"
    if place == 3 and (t // 10) % 5 == 2:  # a spotlight catches the painting
        grid[7][7] = "w"
    if place == 4:  # the diamond sparkles
        spark = [(6, 1), (9, 1), (5, 2), (10, 2), (7, 4)][(t // 5) % 5]
        grid[spark[1]][spark[0]] = "w"
    if place == 5:  # the lights chase round the marquee
        ring = [(x, 1) for x in range(2, 14)] + [(13, y) for y in range(2, 6)] + [(x, 6) for x in range(13, 1, -1)] + [(2, y) for y in range(5, 1, -1)]
        for i, (x, y) in enumerate(ring):
            grid[y][x] = "L" if (i + t // 2) % 3 == 0 else "l"
    if place == 6:  # a torch moves behind the columns
        torch = 1 + (t / PLACE_FRAMES) * 13 if t < PLACE_FRAMES else 1
        for y in range(6, 13):
            for x in (1, 4, 7, 10, 13):
                if abs(x - torch) < 1.6 and 8 <= y <= 10:
                    grid[y][x] = "y" if abs(x - torch) >= 0.8 else "Y"
    if place == 7 and (t // 4) % 12 < 3:  # a glint crosses the coin
        grid[4 + (t // 4) % 12][7 + (t // 4) % 12 % 2] = "w"
    if place == 8:  # puffs of smoke rise from the chimney and drift; the furnace glows
        path = [(13, 1), (12, 1), (12, 0), (11, 0), (10, 0), (9, 0)]
        for k in range(2):
            step = ((t + k * 25) % PLACE_FRAMES) // 8
            if step < len(path):
                x, y = path[step]
                grid[y][x] = "q"
                if step < 3:
                    grid[y][x - 1 if x > 0 else x] = "q"
        if (t // 8) % 3 == 1:
            for y in (8, 9):
                for x in range(16):
                    if grid[y][x] == "o":
                        grid[y][x] = "Y"
    if place == 9 and (t // 6) % 2 == 1:  # the flag waves
        grid[0][9] = "."
        grid[1][10] = "R"
    f = Frame(16, 16)
    for y, row in enumerate(grid):
        for x, letter in enumerate(row):
            if letter == ".":
                sky = blend(rgb("#060C22"), rgb("#16204A"), y / 15)
                f.dot(x, y, sky)
            else:
                f.dot(x, y, rgb(PLACE_COLORS[letter]))
    for i, (x, y) in enumerate(PLACE_STARS):
        if grid[y][x] == ".":
            on = (t // 8 + i * 3) % 7
            f.dot(x, y, shade(PAINT["W"], 0.75 if on == 0 else 0.4))
    return f


def place_picture(place):
    def draw():
        return [place_frame(place, t) for t in range(PLACE_FRAMES)], []
    return draw


# ---------------------------------------------------------------- the guard during play, and caught
#
# On a guard's round the dial screen gives the space of the number and the arrows (27x16 at x 15, beside the safe's
# dial) to the room: the safecracker crouched at the dial, working it. watchnear: footsteps, he glances aside and the
# torch's glow grows at the edge. watchhere: the guard steps in, sweeps his beam over him, turns and walks off. caught
# (the whole display): the guard right there, his torch full on the safecracker, who stands with his hands up.

WATCH_W = 27
NEAR_FRAMES, HERE_FRAMES, CAUGHT_FRAMES = 40, 75, 48
CREW_COLORS = {"k": rgb("#30303C"), "f": rgb("#C89060"), "e": rgb("#101010"), "s": rgb("#D8D8D8"), "d": rgb("#383848"),
               "g": rgb("#202020"), "p": rgb("#2A3450"), "h": rgb("#0C0C0C")}
# Crouched at the dial, facing it (left); the head turns on its own: "left" works the dial, "right" glances aside.
CREW_HEAD = {"left": [".kkk.", "kkkkk", "fefk.", "fffk."], "right": [".kkk.", "kkkkk", ".kfef", ".kfff"]}
CREW_CROUCH = [".ssss..", "gdddd..", ".ssss..", ".pppp..", "pp.ppp.", "hh..hh."]
CREW_UP = ["g.....g", "s.kkk.s", "skkkkks", "s.efe.s", ".sfffs.", ".sssss.", ".ddddd.", ".sssss.", ".ppppp.", ".pp.pp.", ".pp.pp.", ".hh.hh."]


def crew_crouched(head):
    """The safecracker crouched, 7x10: {(x, y): letter}."""
    out = {}
    for y, row in enumerate(CREW_HEAD[head]):
        for x, letter in enumerate(row):
            if letter != ".":
                out[(x, y)] = letter
    for y, row in enumerate(CREW_CROUCH):
        for x, letter in enumerate(row):
            if letter != ".":
                out[(x, y + 4)] = letter
    return out


def wall(width):
    """A dark brick wall and floor, at full light."""
    room = {}
    for x in range(width):
        for y in range(16):
            if y >= 14:
                room[(x, y)] = rgb("#3A3530")
            else:
                brick = (y % 4 == 3) or ((x + (4 if (y // 4) % 2 else 0)) % 8 == 0)
                room[(x, y)] = rgb("#3A4458") if brick else rgb("#4A5670")
    return room


def beam_light(px, py, lens, beam, reach):
    """How lit a pixel is by a torch at `lens` pointing at angle `beam`."""
    dx, dy = px + 0.5 - (lens[0] + 0.5), py + 0.5 - (lens[1] + 0.5)
    d = math.hypot(dx, dy)
    light = 0.0
    if d > 0.5:
        off = abs((math.atan2(dy, dx) - beam + math.pi) % (2 * math.pi) - math.pi)
        if off < 0.3 and d < reach:
            light = (1 - d / reach) ** 1.1 * min(1.0, (0.3 - off) / 0.1)
    return light + max(0.0, 1 - d / 2.5) * 0.6


def guard_cells(left, face, legs):
    """The guard's pixels at `left` facing `face` (1 right): {(x, y): colour}, his torch's lens."""
    out = {}
    for y, row in enumerate(GUARD_TOP + GUARD_LEGS[legs]):
        for i, letter in enumerate(row):
            if letter == ".":
                continue
            tone = 1.0 if letter == "L" else (0.75 if letter in "sK" else 0.9)
            out[(left + (i if face == 1 else 7 - i), 3 + y)] = shade(GUARD_COLORS[letter], tone)
    lens = (left + 7, 8) if face == 1 else (left, 8)
    return out, lens


def lit_scene(width, room, figures, light_at, glow=None):
    """One frame: the room and the figures, lit by `light_at(x, y)` (0 dark to 1), the figures a little above the dark."""
    f = Frame(width, 16)
    for (px, py), color in room.items():
        light = light_at(px, py)
        lit = shade(color, min(1.0, 0.16 + light * 1.1))
        f.dot(px, py, blend(lit, PAINT["Y"], min(0.4, light * 0.45)))
    for cells, floor in figures:
        for (px, py), color in cells.items():
            if 0 <= px < width:
                light = light_at(px, py)
                f.dot(px, py, blend(shade(color, min(1.0, floor + light)), PAINT["L"], min(0.3, light * 0.3)))
    return f


def crew_paint(cells, dx, dy):
    return {(x + dx, y + dy): CREW_COLORS[letter] for (x, y), letter in cells.items()}


def watch_near():
    room = wall(WATCH_W)
    frames = []
    for t in range(NEAR_FRAMES):
        head = "left" if t < 8 else "right"
        crew = crew_paint(crew_crouched(head), 1, 4)
        # The torch's glow at the edge, stronger with each footstep (every 10 frames).
        grow = 0.25 + 0.75 * t / (NEAR_FRAMES - 1)
        step = 1.0 if (t % 10) < 4 else 0.75
        glow = lambda x, y: max(0.0, 1 - (WATCH_W - 0.5 - x) / (3 + 9 * grow)) * 0.8 * grow * step * max(0.3, 1 - abs(y - 8) / 10)
        frames.append(lit_scene(WATCH_W, room, [(crew, 0.55)], glow))
    return frames, []


def watch_here():
    room = wall(WATCH_W)
    crew = crew_paint(crew_crouched("right"), 1, 4)
    frames = []
    for t in range(HERE_FRAMES):
        if t < 18:
            x, face, legs = WATCH_W - t * 0.62, -1, "stride" if (t // 4) % 2 == 0 else "pass"
            beam = math.pi - 0.1
        elif t < 59:
            x, face, legs = WATCH_W - 18 * 0.62, -1, "stand"
            beam = math.pi + 0.05 + 0.32 * math.sin((t - 18) / 41 * 2 * math.pi)
        elif t < 63:
            x, face, legs = WATCH_W - 18 * 0.62, 1, "stand"
            beam = 0.1
        else:
            x, face, legs = WATCH_W - 18 * 0.62 + (t - 63) * 1.1, 1, "stride" if (t // 4) % 2 == 0 else "pass"
            beam = 0.1
        guard_px, lens = guard_cells(round(x), face, legs)
        light = lambda px, py: beam_light(px, py, lens, beam, 30)
        frames.append(lit_scene(WATCH_W, room, [(crew, 0.55), (guard_px, 0.7)], light))
    return frames, []


def caught():
    room = wall(72)
    for (px, py), color in guard_room().items():
        if px < 20:
            room[(px, py)] = color
    frames = []
    for t in range(CAUGHT_FRAMES):
        if t < 6:
            crew = crew_paint(crew_crouched("right"), 19, 4)
        else:
            crew = {(x + 19, y + 2): CREW_COLORS[letter] for y, row in enumerate(CREW_UP) for x, letter in enumerate(row) if letter != "."}
        guard_px, lens = guard_cells(29, -1, "stand")
        flicker = 1.0 if t % 12 else 0.85
        light = lambda px, py: beam_light(px, py, lens, math.pi - 0.04, 40) * flicker
        frames.append(lit_scene(72, room, [(crew, 0.6), (guard_px, 0.75)], light))
    return frames, []


# ---------------------------------------------------------------- the escape, after the last job
#
# The whole front display, played once when the treasury's loot is taken: at night the safecracker runs out of the
# treasury with a sack of gold over his shoulder, jumps into the getaway car, and it drives off dropping coins; the
# guard runs out with his torch, too late; fireworks of gold go up over the city.

ESCAPE_FRAMES = 130
ESCAPE_COLORS = {"O": rgb("#A07840"), "o": rgb("#7A5A2C"), "K": PAINT["K"], **{k: v for k, v in CREW_COLORS.items()}}
RUNNER_TOP = ["OO.kkk..", "OOkkkkk.", "OOO.kfef", "OOOO.kff", ".OOssss.", "..ddddg.", "..ssss.."]
RUNNER_LEGS = [["..pppp..", ".pp..pp.", "hh....hh"], ["..pppp..", "...pp...", "...hh..."]]
CAR = ["....bbbbbbb.....", "...bGGGbGGGb....", "..bbbbbbbbbbbbb.", ".bbbbbbbbbbbbbbY", ".bbbbbbbbbbbbbbb", "..hhh.....hhh...", "...h.......h...."]
CAR_COLORS = {"b": rgb("#2C5A8A"), "G": rgb("#90B8D8"), "Y": rgb("#FFF6B0"), "h": rgb("#101010")}
ESCAPE_TREASURY = ["......kK.......", ".....KKKK......", "....KKKKKK.....", "...kKKKKKKk....", "..sssssssssss..",
                   "..SSSSSSSSSSS..", "..snssnssnssn..", "..snssnssnssn..", "..snsdddssnsn..", "..snsdddssnsn..",
                   ".SSSSSSSSSSSSS."]


def escape():
    frames = []
    coins = []
    rng = random.Random(7)
    for t in range(ESCAPE_FRAMES):
        f = Frame(72, 16)
        for x in range(72):
            for y in range(14):
                f.dot(x, y, blend(rgb("#060C22"), rgb("#18224C"), y / 13))
            f.dot(x, 14, rgb("#4A4A54"))
            f.dot(x, 15, rgb("#24242C"))
        for i, (sx, sy) in enumerate([(24, 2), (31, 5), (38, 1), (45, 4), (52, 2), (58, 6), (67, 9), (27, 9)]):
            f.dot(sx, sy, shade(PAINT["W"], 0.8 if (t // 7 + i) % 5 == 0 else 0.4))
        f.dot(64, 2, PAINT["L"]).dot(65, 2, PAINT["L"]).dot(64, 3, PAINT["L"]).dot(65, 3, PAINT["L"]).dot(66, 3, PAINT["L"])
        door_lit = 4 <= t < 70
        for y, row in enumerate(ESCAPE_TREASURY):
            for x, letter in enumerate(row):
                if letter == ".":
                    continue
                color = rgb(PLACE_COLORS[letter]) if letter != "d" else (rgb("#FFD870") if door_lit else rgb("#3A2A20"))
                f.dot(x, y + 3, color)
        # The car: waits, then drives off to the right, faster and faster.
        car_x = 50 if t < 52 else 50 + int(0.04 * (t - 52) ** 2 + 0.6 * (t - 52))
        for y, row in enumerate(CAR):
            for x, letter in enumerate(row):
                if letter != ".":
                    f.dot(car_x + x, 7 + y, CAR_COLORS[letter])
        if t < 52 and t % 10 < 4:
            f.dot(49, 12, rgb("#6A6A74"))
        # The coins it drops, which glint on the road.
        if 54 <= t < 90 and t % 4 == 0:
            coins.append((car_x + 1, t))
        for cx, born in coins:
            if 0 <= cx < 72:
                f.dot(cx, 13, PAINT["K"] if (t - born) % 8 < 5 else PAINT["L"])
        # The safecracker runs from the door to the car, with the sack.
        if 6 <= t < 47:
            left = round(5 + (t - 6) * 1.05)
            rows = RUNNER_TOP + RUNNER_LEGS[(t // 3) % 2]
            for y, row in enumerate(rows):
                for x, letter in enumerate(row):
                    if letter != ".":
                        f.dot(left + x, 4 + y, ESCAPE_COLORS[letter])
            if (t // 3) % 2 == 0:
                f.dot(left + 1, 3, PAINT["K"])
        if 47 <= t < 51:
            for y in range(9, 12):
                f.dot(52, y, PAINT["L"])
        # The guard comes out of the door, too late, and sweeps his torch after the car.
        if t >= 66:
            left = min(20, 8 + (t - 66) // 2)
            legs = "stand" if left >= 20 else ("stride" if (t // 3) % 2 == 0 else "pass")
            guard_px, lens = guard_cells(left, 1, legs)
            beam = 0.12 * math.sin(t * 0.3) - 0.05
            for x in range(left + 8, 72):
                for y in range(0, 14):
                    light = beam_light(x, y, lens, beam, 30)
                    if light > 0.05:
                        r, g, b, _a = f.cells[y][x]
                        f.dot(x, y, blend((r, g, b, 255), PAINT["Y"], min(0.35, light * 0.4)))
            for (x, y), color in guard_px.items():
                f.dot(x, y, color)
        # Fireworks of gold and white over the city.
        for start, fx, fy, paint in ((84, 40, 5, "K"), (94, 56, 4, "W"), (104, 33, 3, "L"), (112, 62, 6, "K")):
            age = t - start
            if 0 <= age < 16:
                r = min(4.5, age * 0.6)
                fade = 1.0 if age < 9 else (16 - age) / 7
                if age < 3:
                    f.dot(fx, fy + 3 - age, PAINT["Y"])
                else:
                    for k in range(8):
                        a = k * math.pi / 4
                        x, y = round(fx + r * math.cos(a)), round(fy + r * math.sin(a))
                        if 0 <= y < 13:
                            f.dot(x, y, shade(PAINT[paint], fade))
        frames.append(f)
    # Held on the last frame a moment.
    return frames, []


# ---------------------------------------------------------------- the noise meter, shown on its card

def meter():
    """The noise meter at its own place (23x4), as src/front.ts draws it: the guard's boot prints walk in from the right
    one by one, green, then amber, then red; all five, and they flash; again."""
    step_x = [19, 15, 11, 7, 3]
    frames = []
    for t in range(75):
        f = Frame(23, 4)
        lit = min(5, max(0, (t - 6) // 9 + 1)) if t >= 6 else 0
        share = lit / 5
        color = rgb("#40E070") if share <= 0.34 else rgb("#FFB020") if share <= 0.67 else rgb("#FF5050")
        flash_off = lit == 5 and t >= 51 and ((t - 51) // 5) % 2 == 1
        for k, left in enumerate(step_x):
            top = 0 if k % 2 == 0 else 2
            on = k < lit and not flash_off and t < 72
            for dy in range(2):
                for dx in (0, 1, 3):
                    f.dot(left + dx, top + dy, color if on else (42, 42, 42, 255))
        frames.append(f)
    return frames, []


WIDE = {"escape": escape, "door": door, "intro": intro, "guard": guard, "caught": caught, "watchnear": watch_near, "watchhere": watch_here, "zoomn": zoom(-1)}
for _place in range(10):
    WIDE[f"zoom{_place}"] = zoom(_place)

ICONS = {**{f"place{_p}": place_picture(_p) for _p in range(10)}, "title": title, "safe": safe, "locked": locked, "reset": reset, "siren": siren, "moon": moon, "star": star, "nostar": nostar, "star5": star5, "nostar5": nostar5,
         "right": arrows(1), "left": arrows(-1), "meter": meter}
for _name in LOOT:
    ICONS[_name] = loot(_name)
for _count in range(2, 6):
    for _found in range(1, _count):
        ICONS[f"pins{_found}of{_count}"] = pins(_found, _count)

# ---------------------------------------------------------------- the app's icons in the BUSY Bar's menu
#
# To BUSY's rules (BUSY's design guidelines for JS apps). Front, 8x8: a safe, the app's object, seen from the
# front: green enamelled steel with a brass dial, a steel handle and steel feet. Three materials, each in three
# tones lit from the top right (highlight top and right, shadow bottom and left), on a clear background. Back,
# 11x11: the same safe in one grey, #888888, filled, its dial cut out as a ring round the knob.
APP_COLORS = {
    "G": "#80E0A4", "g": "#2E9A5A", "h": "#145030",  # enamelled steel: highlight, base, shadow
    "L": "#FFF2A8", "K": "#E8B030", "k": "#8A5A10",  # the brass dial
    "M": "#F0F4F8", "m": "#A0B0C0", "n": "#4C5C6C",  # bare steel: the handle and the feet
    "#": "#888888",
}
FRONT_ICON = [
    ".GGGGGG.",
    "hgKKLggG",
    "hKKKKLgG",
    "hKKkKLMG",
    "hkKKKKnG",
    "hgkkKggG",
    ".hhhhhh.",
    ".nm..nm.",
]
BACK_ICON = [
    ".#########.",
    "####...####",
    "###.###.###",
    "##.#####.##",
    "##.#####.##",
    "##.#####.##",
    "###.###.###",
    "####...####",
    ".#########.",
    ".##.....##.",
    ".##.....##.",
]


def pixel_icon(rows):
    """An icon from rows of letters: every pixel fully lit or fully clear."""
    im = Image.new("RGBA", (len(rows[0]), len(rows)), CLEAR)
    for y, row in enumerate(rows):
        for x, letter in enumerate(row):
            if letter != ".":
                im.putpixel((x, y), rgb(APP_COLORS[letter]))
    return im


def app_icons(preview=None, scale=8):
    """Writes src/appmeta's two icons; with `preview`, first an 8x sheet of the old ones above and the new below."""
    folder = APP / "src/appmeta"
    new = {"icon_front_8x8.png": pixel_icon(FRONT_ICON), "icon_back_11x11.png": pixel_icon(BACK_ICON)}
    if preview is not None:
        old = {name: Image.open(folder / name).convert("RGBA") for name in new}
        cell = 13 * scale
        sheet = Image.new("RGBA", (2 * cell + scale, 2 * cell + scale), (0, 0, 0, 255))
        for row, pictures in enumerate((old, new)):
            for col, name in enumerate(new):
                im = pictures[name]
                sheet.alpha_composite(im.resize((im.width * scale, im.height * scale), Image.NEAREST), (col * cell + scale, row * cell + scale))
        Path(preview).parent.mkdir(parents=True, exist_ok=True)
        sheet.save(preview)
        print(f"  preview (old above, new below): {preview}")
    for name, im in new.items():
        # The back display is grey: its icon is saved as grey with alpha, as the BUSY Bar and the catalog take it.
        (im.convert("LA") if name.startswith("icon_back") else im).save(folder / name)
        print(f"  src/appmeta/{name}")


# ---------------------------------------------------------------- packing


def encoder():
    """The firmware's converter. Its command line part wants colorlog, which the converter itself does not use."""
    sys.modules.setdefault("colorlog", types.ModuleType("colorlog"))
    sys.path.insert(0, str(ENCODER))
    try:
        from seq2anim import BSBAnimConverter
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {ENCODER} ({e}). Set BUSY_FIRMWARE_SCRIPTS.")
    return BSBAnimConverter()


def save_anim(convert, name, frames, sections):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.anim"
    with tempfile.TemporaryDirectory(prefix="strongbox-art-") as tmp:
        folder = Path(tmp)
        for i, frame in enumerate(frames):
            frame.image().save(folder / f"frame_{i}.png")
        meta = {"fps": FPS, "color_mode": "argb8888", "sections": [{"name": n, "start": a, "end": b} for n, a, b in sections]}
        (folder / "meta.json").write_text(json.dumps(meta))
        convert.convert_dir(folder, path)
    print(f"  {path.relative_to(APP)}: {len(frames)} frames, {path.stat().st_size} bytes")


def save_overview(folder, drawn, scale=6, shown=5):
    """Every small animation on one sheet: a row each, `shown` frames spread over its loop."""
    cell = 17
    names = [n for n in drawn if drawn[n][0].width <= 16]
    sheet = Image.new("RGBA", (shown * cell * scale, len(names) * cell * scale), (0, 0, 0, 255))
    for row, name in enumerate(names):
        frames = drawn[name]
        for i in range(shown):
            frame = frames[i * len(frames) // shown]
            im = frame.image().resize((frame.width * scale, frame.height * scale), Image.NEAREST)
            sheet.alpha_composite(im, (i * cell * scale, row * cell * scale))
    folder.mkdir(parents=True, exist_ok=True)
    sheet.save(folder / "overview.png")


def save_strip(folder, name, frames, scale=4, step=4):
    """Every `step`-th frame of a wide animation, one under another, enlarged."""
    shown = frames[::step]
    width, height = shown[0].width, shown[0].height
    sheet = Image.new("RGBA", (width * scale, len(shown) * (height + 1) * scale), (40, 40, 40, 255))
    for i, frame in enumerate(shown):
        im = Image.new("RGBA", (width, height), (0, 0, 0, 255))
        im.alpha_composite(frame.image())
        sheet.paste(im.resize((width * scale, height * scale), Image.NEAREST), (0, i * (height + 1) * scale))
    folder.mkdir(parents=True, exist_ok=True)
    sheet.save(folder / f"{name}.png")


def main():
    args = sys.argv[1:]
    preview = Path(args[args.index("--icon-preview") + 1]) if "--icon-preview" in args else None
    app_icons(preview)
    if "--app-icons" in args:
        return
    sheets = Path(args[args.index("--sheets") + 1]) if "--sheets" in args else None
    convert = encoder()
    drawn = {}
    for name, draw in ICONS.items():
        frames, sections = draw()
        drawn[name] = frames
        save_anim(convert, name, frames, sections)
    if sheets:
        save_overview(sheets, drawn)
    for name, draw in WIDE.items():
        frames, sections = draw()
        save_anim(convert, name, frames, sections)
        if sheets:
            save_strip(sheets, name, frames)
    if sheets:
        save_strip(sheets, "arrows", drawn["right"], scale=6, step=2)


if __name__ == "__main__":
    main()
