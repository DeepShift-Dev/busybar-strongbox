// The app's sounds, made by tools/make_sounds.py, which also writes how long each one lasts.
//
// The dial's ticks are the game's ear: one for every click of the wheel, and which one says what the hand feels.
// A tick is dropped while any sound request is still on its way to the BUSY Bar, so a wheel spun fast does not
// pile up requests. The cues mark what happened and are always played.
import { device } from "@shared/device";
import lengths from "./sound-lengths.json";

/**
 * tick: a click with nothing to feel; feel1 to feel3: the feel grows; gate: a full bar; spin: a click too fast to
 * feel; coast: a click turning back. All of them at the same soft level: they differ in sound, not loudness.
 */
export type Tick = "tick" | "feel1" | "feel2" | "feel3" | "gate" | "spin" | "coast";

/**
 * set: a number was right; wrong: it was not; open: the door; alarm: the siren, caught; clue: a clue was taken;
 * steps: the guard's footsteps coming;
 * star: a star is earned; pick: a move in the list of vaults; edge: a soft low knock, a turn past either end of the
 * list or a press a question does not take (the words nudge aside too, so it shows with sounds off).
 */
export type Cue = "set" | "wrong" | "open" | "alarm" | "clue" | "star" | "pick" | "edge" | "steps";

/** How long each sound lasts, in ms. */
const LASTS: Readonly<Record<Tick | Cue, number>> = lengths;
/** A sound this close to its end is left to end: a stop that comes too late is refused. */
const NEARLY_OVER_MS = 80;

export interface Player {
  /** A tick of the dial; dropped while a request is on its way, or while a cue is sounding. */
  tick(sound: Tick): void;
  cue(sound: Cue): void;
  /** Stops the sound, if one is still playing. */
  stop(): void;
}

export function createPlayer(app: string, sounds: () => boolean, ticks: () => boolean, report: (err: unknown) => void): Player {
  /** When the sound that plays now ends, in ms since 1970. */
  let until = 0;
  /** A cue plays until then: ticks do not cut it short. */
  let cueUntil = 0;
  /** Sound requests sent and not yet answered. */
  let inFlight = 0;

  const send = (sound: Tick | Cue): void => {
    until = Date.now() + LASTS[sound];
    inFlight += 1;
    const answered = (): void => {
      inFlight -= 1;
    };
    device.AudioPlay({ application_name: app, path: `sounds/${sound}.snd` }).then(answered, (err: unknown) => {
      answered();
      report(err);
    });
  };

  return {
    tick(sound: Tick): void {
      if (!sounds() || !ticks() || inFlight > 0 || Date.now() < cueUntil) return;
      send(sound);
    },
    cue(sound: Cue): void {
      if (!sounds()) return;
      send(sound);
      cueUntil = until;
    },
    stop(): void {
      // The BUSY Bar refuses a stop when no sound plays: ask only while one does.
      if (Date.now() >= until - NEARLY_OVER_MS) return;
      until = 0;
      cueUntil = 0;
      void device.AudioStop().catch(() => undefined);
    },
  };
}
