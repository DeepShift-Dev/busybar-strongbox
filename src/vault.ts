// One safe being cracked: the dial turned click by click, a number tried, a clue asked for, the noise it all makes and
// the guard's rounds, and what is said and heard as it happens. The rules themselves are game.ts; this is them played
// out on the bar, with its timers.
import type { VaultClock } from "./clock.ts";
import { AMBER, GOLD, GREEN, RED, WHITE } from "./elements.ts";
import type { Play } from "./game.ts";
import { LIGHT_NOISE, NOISE_FULL, QUIET_MS, SPIN_NOISE, clueRange, makeNoise, makeRng, noise, noisy, press, quieten, settle, slipNoise, startPlay, target, turn } from "./game.ts";
import { createGuard, type GuardState } from "./guard.ts";
import type { Player, Tick } from "./sound.ts";
import type { Tips } from "./tips.ts";
import { createTimer } from "./timer.ts";
import type { Vault } from "./vaults.ts";
import type { Words, WordsOverlay } from "./words.ts";

/** How long words over the dial stay: a number found or a wrong try, and a clue or its question. */
const WORD_MS = 1500;
const CLUE_MS = 2600;
/** A tip stays this long, and the wheel cannot put it away for its first part: the hand is still turning. */
const TIP_MS = 2600;
const TIP_HOLD_MS = 1200;
/** A dial spun too fast settles this long after the vault's own limit. */
const SETTLE_EXTRA_MS = 40;
/** The loose noise dies down once a second. */
const QUIET_TICK_MS = 1000;
/** Seeds for new combinations: the time, kept within the generator's range, and a step for each vault started. */
const SEED_RANGE = 2147483000;
const SEED_STEP = 7919;
let vaultsStarted = 0;

/** The noise meter this full (or more) brings the guard round to look: the safecracker glances aside, and he comes. */
const HEARD_AT = 0.6;

/** The sound for each feel, nothing to a full bar. */
const FEEL_TICKS: readonly Tick[] = ["tick", "feel1", "feel2", "feel3", "gate"];

export interface VaultHooks {
  readonly player: Player;
  readonly clock: VaultClock;
  readonly words: WordsOverlay;
  readonly tips: Tips;
  /** Tips are given while the player is still learning. */
  readonly learning: () => boolean;
  /** Draws the front display, or both, with the status lights blinking `led` if given. */
  draw(led?: string): void;
  redraw(led?: string): void;
  /** The last number was right, `took` seconds after the first control. */
  opened(took: number): void;
  /** The noise meter is full: the guard heard. */
  caught(): void;
}

/** Which safe: one of the ten jobs (`place` from 0), or the night's (`place` -1), and the loose noise it starts with. */
export interface SafeSpec {
  readonly vault: Vault;
  readonly place: number;
  readonly noise: number;
}

export interface VaultRun {
  /** The job's place in the list, from 0; -1 for a safe of the Night Shift. */
  readonly place: number;
  readonly play: Play;
  /** A relaxed game: no clock, no noise, no guard. It can be switched while the vault is open (`relax`). */
  readonly relaxed: boolean;
  /** It has a clock. */
  readonly timed: boolean;
  /** The guard's round, as it stands. */
  readonly guard: GuardState;
  /** The noise meter, 0 to 1; null when there is none. */
  readonly noise: number | null;
  /**
   * Something would be lost by leaving: a number is set. A clock running, a wrong try or a clue lose nothing that
   * coming back would not give again (a new combination, a full clock), so they do not ask.
   */
  readonly midway: boolean;
  turn(delta: 1 | -1): void;
  /** OK: tries the number the dial stands on, or puts away the words on the dial. */
  ok(): void;
  /** Start: asks whether to give a clue, and gives it when asked again. */
  clue(): void;
  /**
   * Relaxed game switched in Setup while the vault is open: it counts at once. Switched on, the clock, the noise and
   * the guard go; switched off, the clock starts full (once the vault has begun), the guard comes round, and slips
   * count from now. With `tell`, words over the dial say so.
   */
  relax(on: boolean, tell: boolean): void;
  stop(): void;
}

/** Starts a safe with a new combination, the dial on 0. */
export function startVault(spec: SafeSpec, relaxedAtStart: boolean, hooks: VaultHooks): VaultRun {
  const { player, clock, words } = hooks;
  vaultsStarted += 1;
  const rng = makeRng((Date.now() % SEED_RANGE) + vaultsStarted * SEED_STEP);
  const play = startPlay(spec.vault, rng);
  play.loose = noisy(play) ? Math.min(NOISE_FULL - 1, spec.noise) : 0;
  let relaxed = relaxedAtStart;
  const hasClock = (): boolean => play.vault.clock > 0 && !relaxed;
  const settleTimer = createTimer();
  const quietTimer = createTimer();
  /** When the first control was used (0: not yet), when the last click came, and when the last noise was made. */
  let startedAt = 0;
  let lastClick = 0;
  let lastNoise = 0;
  let over = false;

  const say = (said: Words, ms: number, led?: string, hold = 0): void => {
    words.show(said, ms, hold);
    hooks.redraw(led);
  };

  const guard = createGuard(rng, (state) => {
    // The dial must show while the guard comes: words on it go.
    if (state !== "away" && words.current !== null) words.clear();
    if (state === "near") player.cue("steps");
    hooks.redraw(state === "near" ? AMBER : state === "here" ? WHITE : undefined);
  });

  /** Once a second, the loose noise dies down a little, after a moment of quiet. */
  const quietLater = (): void => {
    quietTimer.start(QUIET_TICK_MS, () => {
      if (Date.now() - lastNoise >= QUIET_MS && quieten(play)) hooks.draw();
      quietLater();
    });
  };

  /** The clock and the guard start with the first control used, not while the vault's cards are read. */
  const begin = (now: number): void => {
    if (startedAt !== 0) return;
    startedAt = now;
    if (relaxed) return;
    if (hasClock()) clock.start(play.vault.clock);
    guard.start(play.vault.patrol);
    if (noisy(play)) quietLater();
  };

  const stopAll = (): void => {
    settleTimer.cancel();
    quietTimer.cancel();
    guard.stop();
    clock.stop();
  };

  /** A loud room: the guard comes to look. */
  const listen = (): void => {
    if (!relaxed && noisy(play) && noise(play) >= HEARD_AT * NOISE_FULL) guard.heard();
  };

  /** Noise made; the meter full ends the job. True when caught. */
  const noisily = (amount: number, now: number): boolean => {
    if (relaxed || over) return false;
    lastNoise = now;
    if (!makeNoise(play, amount)) {
      listen();
      return false;
    }
    over = true;
    stopAll();
    hooks.caught();
    return true;
  };

  const sound = (): void => {
    const sense = play.sense;
    if (sense.blurred) player.tick("spin");
    else if (sense.numb && sense.feel === 0) player.tick("coast");
    else player.tick(FEEL_TICKS[sense.feel]);
  };

  /**
   * The dial has just gone past the number it was on, the right way round, and nothing was pressed: while the
   * player is still learning, a tip says what happened. True when one was given.
   */
  const tip = (spun: boolean): boolean => {
    const given = hooks.learning() ? hooks.tips.next(spun) : null;
    if (given === null) return false;
    say(given, TIP_MS, undefined, TIP_HOLD_MS);
    return true;
  };

  /** The slips still to go before the meter is full: the last of them is the one that gets you caught. */
  const triesLeft = (): number => Math.max(1, Math.ceil((NOISE_FULL - noise(play)) / slipNoise(play)));

  const tryNumber = (now: number): void => {
    settleTimer.cancel();
    settle(play);
    const tried = play.pos;
    const result = press(play, relaxed);
    if (result === "open") {
      over = true;
      stopAll();
      // The guard's rounds hide the dial: they do not count against the time.
      hooks.opened(Math.max(1, Math.round((now - startedAt - guard.held) / 1000)));
    } else if (result === "alarm") {
      over = true;
      stopAll();
      hooks.caught();
    } else if (result === "set") {
      player.cue("set");
      const found = { number: tried, nextDir: target(play).dir, set: play.at, of: play.vault.count };
      say({ top: `GOT ${tried}!`, bottom: "", color: GREEN, found }, WORD_MS, GREEN);
    } else {
      player.cue("wrong");
      lastNoise = now;
      listen();
      const left = triesLeft();
      const bottom = noisy(play) && !relaxed ? (left === 1 ? "1 try left" : `${left} tries left`) : "feel for a gold pin";
      say({ top: "NOT THIS ONE", bottom, color: RED }, WORD_MS, RED);
    }
  };

  return {
    place: spec.place,
    play,
    get relaxed(): boolean {
      return relaxed;
    },
    get timed(): boolean {
      return hasClock();
    },
    get guard(): GuardState {
      return guard.state;
    },
    get noise(): number | null {
      return noisy(play) && !relaxed ? noise(play) / NOISE_FULL : null;
    },
    get midway(): boolean {
      return play.at > 0;
    },
    turn(delta: 1 | -1): void {
      const now = Date.now();
      begin(now);
      if (words.current !== null && words.yields) words.clear();
      const from = play.pos;
      const was = play.sense;
      const sought = target(play);
      const glowBegan = turn(play, delta, now - lastClick);
      lastClick = now;
      sound();
      // A click in the torch's light, or one spun too fast, makes noise.
      const loud = (guard.state === "here" ? LIGHT_NOISE : 0) + (play.sense.blurred ? SPIN_NOISE : 0);
      if (loud > 0 && noisily(loud, now)) return;
      if (play.sense.blurred) {
        settleTimer.start(play.vault.blurMs + SETTLE_EXTRA_MS, () => {
          settle(play);
          if (play.sense.feel > 0) sound();
          hooks.draw();
        });
      } else {
        settleTimer.cancel();
      }
      if (from === sought.gate && delta === sought.dir && !was.numb && tip(was.blurred)) return;
      // The status lights blink as the dial comes into a glow (a number, or a false tell, is near), and red for a
      // click in the torch's light.
      hooks.draw(guard.state === "here" ? RED : glowBegan ? AMBER : undefined);
    },
    ok(): void {
      const now = Date.now();
      begin(now);
      // While words are on the dial, OK only puts them away: a second press, quick on the first, is not a try.
      if (words.current !== null) {
        words.clear();
        hooks.draw();
        return;
      }
      tryNumber(now);
    },
    clue(): void {
      begin(Date.now());
      if (play.clue) {
        say({ top: "NO CLUE LEFT", bottom: "one for a safe", color: WHITE }, WORD_MS);
      } else if (words.current?.asks === "clue") {
        play.clue = true;
        player.cue("clue");
        const [low, high] = clueRange(play);
        say({ top: "CLUE", bottom: `between ${low}-${high}`, color: GOLD }, CLUE_MS, GOLD);
      } else {
        // A clue costs the third star, so Start asks first.
        say({ top: "A CLUE?", bottom: "START again: yes", color: AMBER, asks: "clue" }, CLUE_MS);
      }
    },
    relax(on: boolean, tell: boolean): void {
      if (on === relaxed) return;
      relaxed = on;
      if (on) {
        clock.stop();
        guard.stop();
        quietTimer.cancel();
      } else {
        play.spared = play.strikes;
        play.loose = 0;
        if (startedAt !== 0) {
          if (hasClock()) clock.start(play.vault.clock);
          guard.start(play.vault.patrol);
          if (noisy(play)) quietLater();
        }
      }
      // Only a vault with a clock, noise or a guard changes; the words say what goes or comes.
      const vault = play.vault;
      const changes = vault.clock > 0 || vault.tries > 0;
      const back = vault.clock > 0 ? "clock and guard on" : vault.patrol[1] > 0 ? "the guard is on" : "the noise is on";
      if (tell && changes) say(on ? { top: "RELAXED GAME", bottom: "no clock, no guard", color: WHITE } : { top: "RELAXED: OFF", bottom: back, color: AMBER }, CLUE_MS);
      else hooks.redraw();
    },
    stop(): void {
      stopAll();
      words.clear();
    },
  };
}
