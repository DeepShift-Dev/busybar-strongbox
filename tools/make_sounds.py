#!/usr/bin/env python3
"""
Makes Strongbox's sounds: every .snd under src/sounds.

    python3 tools/make_sounds.py

A .snd file is plain sound samples with no header: 16-bit, little-endian, one channel, 44100 a second (what the
BUSY Bar firmware's own converter, scripts/audio.py, writes). Everything here is computed outright from sines and
a little noise; nothing else is needed, not even the firmware.

The dial's ticks are the game's ear, one for every click of the wheel:
  tick            a dry click: nothing to feel here
  feel1 to feel3  the same click with a note in it that rises and rings longer as a number comes near
  gate            a low, hollow clunk: the dial has dropped into a notch (a full bar)
  spin            a thin, short click: turned too fast to feel anything
  coast           a dull, low click: turned back, against the arrows
Every tick is at the house's soft level (about -24 dBFS at its loudest, .tools/sound_levels.py): spin and coast
tell the hand something too ("too fast", "going back"), so they are as easy to hear as a plain tick and differ from
it in sound, not in loudness.
The others mark what happened: set (a number is right), wrong, open (the bolts, then the door), alarm (a siren:
caught), clue, star, pick for a move in the list of jobs, edge, a soft low knock for a turn past either end of the
list (or a press a question does not take), and steps, the guard's footsteps coming near.
"""

import json
import math
import random
import struct
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "src/sounds"
LENGTHS = OUT.parent / "sound-lengths.json"
NOISE = random.Random(11)


def click(seconds, volume, bright=1.0):
    """The click itself: a burst of noise that dies in a few thousandths of a second. Less bright is duller."""
    count = int(RATE * seconds)
    out, last = [], 0.0
    for i in range(count):
        raw = NOISE.uniform(-1, 1)
        last += (raw - last) * bright  # a simple low-pass: bright 1.0 lets everything through
        out.append(volume * last * math.exp(-i / (RATE * 0.0035)))
    return out


def ping(hz, seconds, volume, decay=5.0, overtone=0.3):
    """A struck note that dies away."""
    count = int(RATE * seconds)
    fade_in = int(RATE * 0.0015)
    out = []
    for i in range(count):
        envelope = min(1.0, i / fade_in) * math.exp(-decay * i / count) * min(1.0, (count - i) / (RATE * 0.004))
        wave = math.sin(2 * math.pi * hz * i / RATE) + overtone * math.sin(2 * math.pi * hz * 2.4 * i / RATE)
        out.append(volume * envelope * wave / (1 + overtone))
    return out


def tone(hz, seconds, volume):
    """A plain tone with a soft start and end."""
    count = int(RATE * seconds)
    fade_in, fade_out = int(RATE * 0.004), int(RATE * 0.02)
    return [volume * min(1.0, i / fade_in, (count - i) / fade_out) * math.sin(2 * math.pi * hz * i / RATE) for i in range(count)]


def sweep(low, high, seconds, volume, cycles):
    """A siren: a tone that glides up and down between two pitches, `cycles` times."""
    count = int(RATE * seconds)
    fade = int(RATE * 0.01)
    out, phase = [], 0.0
    for i in range(count):
        share = (i / count * cycles) % 1.0
        hz = low + (high - low) * (1 - abs(2 * share - 1))
        phase += 2 * math.pi * hz / RATE
        out.append(volume * min(1.0, i / fade, (count - i) / fade) * (math.sin(phase) + 0.25 * math.sin(2 * phase)) / 1.25)
    return out


def at(parts):
    """Lays sounds on a timeline: parts are (start in seconds, samples)."""
    length = max(int(RATE * start) + len(samples) for start, samples in parts)
    out = [0.0] * length
    for start, samples in parts:
        offset = int(RATE * start)
        for i, value in enumerate(samples):
            out[offset + i] += value
    return out


def clunk(volume=0.7):
    """Steel on steel: a click with a low body."""
    return at([(0, click(0.03, volume, 0.5)), (0, ping(190, 0.11, volume * 0.9, 6.0, 0.5)), (0, ping(410, 0.07, volume * 0.5, 7.0))])


SOUNDS = {
    "tick": at([(0, click(0.03, 0.45)), (0, ping(2300, 0.022, 0.16, 7.0, 0.0))]),
    "feel1": at([(0, click(0.03, 0.45)), (0, ping(880, 0.045, 0.30, 5.0))]),
    "feel2": at([(0, click(0.03, 0.45)), (0, ping(1175, 0.05, 0.40, 4.5))]),
    "feel3": at([(0, click(0.03, 0.45)), (0, ping(1568, 0.055, 0.50, 4.0))]),
    "gate": at([(0, click(0.03, 0.6, 0.6)), (0, ping(262, 0.14, 0.75, 5.0, 0.6)), (0.012, ping(2093, 0.10, 0.28, 5.0, 0.0))]),
    "spin": click(0.02, 0.45, 0.8),
    "coast": at([(0, click(0.03, 0.81, 0.25)), (0, ping(330, 0.028, 0.38, 7.0, 0.0))]),
    "pick": at([(0, click(0.02, 0.45)), (0, ping(1319, 0.04, 0.33, 6.0, 0.0))]),
    "set": at([(0, clunk(0.7)), (0.10, clunk(0.55)), (0.12, ping(1319, 0.21, 0.42, 4.0)), (0.12, ping(1976, 0.21, 0.2, 4.5, 0.0))]),
    "wrong": at([(0.00, click(0.03, 0.5, 0.3)), (0.06, click(0.03, 0.5, 0.3)), (0.12, click(0.03, 0.5, 0.3)), (0.18, click(0.03, 0.45, 0.3)),
                 (0, tone(147, 0.38, 0.4)), (0, tone(156, 0.38, 0.25))]),
    "clue": at([(0, ping(988, 0.2, 0.4, 4.0)), (0.14, ping(1319, 0.28, 0.45, 4.0))]),
    "star": at([(0, ping(1760, 0.26, 0.42, 4.5)), (0.03, ping(2637, 0.22, 0.2, 5.0, 0.0))]),
    "open": at([(0.00, clunk(0.75)), (0.16, clunk(0.75)), (0.32, clunk(0.8)),
                (0.52, ping(523, 0.5, 0.4, 3.5)), (0.66, ping(659, 0.5, 0.4, 3.5)), (0.80, ping(784, 0.5, 0.42, 3.5)),
                (0.94, ping(1047, 0.56, 0.5, 3.0)), (0.94, ping(1568, 0.56, 0.2, 3.5, 0.0))]),
    # Caught: a siren, two swells.
    "alarm": sweep(620, 980, 1.0, 0.5, 2),
    # Last, so the noise the clicks above draw stays the same: adding it changes no other file.
    "edge": at([(0, click(0.02, 0.3, 0.3)), (0, ping(220, 0.07, 0.42, 6.0, 0.0))]),
    # The guard's footsteps coming near: three soft, low steps, each a little louder.
    "steps": at([(i * 0.42, at([(0, click(0.025, 0.26 + 0.11 * i, 0.15)), (0, ping(85, 0.16, 0.66 + 0.18 * i, 9.0, 0.4))])) for i in range(3)]),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    lengths = {}
    for name, samples in SOUNDS.items():
        data = b"".join(struct.pack("<h", int(max(-1.0, min(1.0, value)) * 32767)) for value in samples)
        (OUT / f"{name}.snd").write_bytes(data)
        lengths[name] = len(samples) * 1000 // RATE
        print(f"  src/sounds/{name}.snd: {lengths[name]} ms, {len(data)} bytes")
    # The app needs each length (a stop that comes after a sound ended is refused): written here, so they never drift.
    (LENGTHS).write_text(json.dumps(lengths, indent=2) + "\n")
    print(f"  {LENGTHS.relative_to(OUT.parent.parent)}")


if __name__ == "__main__":
    main()
