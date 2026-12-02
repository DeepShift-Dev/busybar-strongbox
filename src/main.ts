// Strongbox: a heist, and the BUSY Bar's wheel is the dial of each safe.
//
//   Title        any control: the start screen at once (played once at launch, about 3 s)
//   Start screen Start: play (the next job, a new night, or Continue a night left partway)
//                OK or wheel: the list of jobs                            Back: leave the app
//   The tips     any control: the next card (first launch, before the start screen)    Back: put them away
//   The list     wheel: pick a job          OK or Start: open it        Back: the start screen
//   Job cards    any control: the next card; after the last, the zoom                         Back: to the list
//   Zoom         into the safe as its cards end (about 1.4 s; in job 2, the guard walks past first, 2.4 s more): any control, the dial at once (the wheel turns it)
//                Back: to the list
//   A safe       wheel: turn the dial       OK: try the number          Start: a clue (asked once)
//                Back: to the list; once a number is set, a second Back within 4 s
//   Door open    OK or Start: the next job (after the last, the end; in the Night Shift, the next safe); while it
//                swings, open at once. wheel: every star at once, then "OK: NEXT" at once; never on
//                Back: to the list
//   Escape       after the last job's loot (about 5 s): OK or Start, the end at once     Back: to the list
//   Caught       the guard right there, his torch on you (about 2 s): OK or Start, the words at once
//                then OK or Start: the same job again (a night ends on the start screen)  Back: to the list
//
// Relaxed game, switched in Setup, counts at once, in the safe being cracked too.
// A button held past 0.3 s counts as a press (input.ts). A door open, a vault locked out or the end, left alone for
// two minutes, goes back to the list.
//
// This file only wires the parts together: which screen shows, what each control does there, and when to draw.
// One vault's play is vault.ts, the rules game.ts, what each screen looks like frame.ts.
import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { HINTS, TURN_GUARD_MS, cardsFor, createCardShow, nightCards } from "./cards.ts";
import { createVaultClock } from "./clock.ts";
import { DEFAULTS, watchConfig, type Config } from "./config.ts";
import { AMBER, GOLD, RED } from "./elements.ts";
import { createDisplay } from "./display.ts";
import { entries, entryAt, type Mode, type NightView, type View } from "./frame.ts";
import { noise, NOISE_FULL, stars } from "./game.ts";
import { decode, type Control } from "./input.ts";
import { createReveal } from "./reveal.ts";
import { createScreen } from "./screen.ts";
import { createPlayer } from "./sound.ts";
import { allOpen, eraseProgress, keepBriefed, keepNight, keepTipsSeen, keepWin, loadProgress, loadRun, saveRun, tipsSeen, unlocked, type SavedNight } from "./store.ts";
import { NOISE_CARRIED, nightVault } from "./night.ts";
import { createTimer } from "./timer.ts";
import { createTips, learning } from "./tips.ts";
import { startVault, type VaultHooks, type VaultRun } from "./vault.ts";
import { GUARD_WALK_MS, VAULTS, WALK_JOB } from "./vaults.ts";
import { createWords } from "./words.ts";

const APP = manifest.id;

/** How long "OPEN 4 FIRST" stays over the list. */
const LOCKED_MS = 1500;
/** Locked out: OK and Start rest this long, so a press already on its way does not start the vault again. */
const LOST_CALM_MS = 800;
/** A turn past either end of the list, or a press "Erase all?" does not take, nudges the words this long. */
const NUDGE_MS = 180;
/** "Back again: leave" waits this long for the second Back. */
const LEAVE_MS = 4000;
/** A screen that waits once all is done (door open, locked out, the end) goes back to the list after this long. */
const CALM_MS = 120000;
/** The title and the zoom into a safe: the length of animations/intro.anim and zoom*.anim, and a moment more. */
const INTRO_MS = 3300;
const ZOOM_MS = 1450;
/** Caught: the guard with his torch on the safecracker (animations/caught.anim), then the words. */
const CAUGHT_MS = 2200;
/** After the last job: the escape with all the loot (animations/escape.anim, 130 frames), then the end. */
const ESCAPE_MS = 5300;
/** The screens that wait once all is done. */
const RESULTS: readonly Mode[] = ["opening", "won", "lost", "finale"];

function main(): void {
  const report = (err: unknown): void => console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

  let config: Config = DEFAULTS;
  const player = createPlayer(APP, () => config.sounds, () => config.ticks, report);
  let record = loadProgress();
  let mode: Mode = "intro";
  /** The list: which entry the wheel is on. */
  let cursor = Math.min(unlocked(record), VAULTS.length) - 1;
  /** The vault being opened, kept while its door is open or it is locked out; null in the list. */
  let run: VaultRun | null = null;
  let took = 0;
  let lostWhy: "caught" | "time" = "caught";
  /** The Night Shift under way, or null; the loose noise the next safe of the night starts with. */
  let night: NightView | null = null;
  let carried = 0;
  /** A night left partway, kept on the bar: the start screen offers to go on with it. */
  let saved: SavedNight | null = loadRun();
  let lostAt = 0;
  let stopped = false;
  /** The list or "Erase all?": the words a pixel aside for a moment (-1, 0 or 1). */
  let nudge = 0;
  /** The tips have run in this launch; they are showing now. */
  let tipsShown = false;
  const nudgeTimer = createTimer();
  const leaveTimer = createTimer();
  const calmTimer = createTimer();
  const sceneTimer = createTimer();
  /** What follows the title or the zoom, while it plays. */
  let afterScene: (() => void) | null = null;

  const view = (): View => ({
    mode,
    cursor,
    nudge,
    record,
    place: run?.place ?? 0,
    play: run?.play ?? null,
    relaxed: run?.relaxed ?? false,
    clock: run !== null && run.timed ? clock.view(run.play.vault.clock) : null,
    noise: run?.noise ?? null,
    guard: run?.guard ?? "away",
    card: cards.current,
    words: words.current,
    took,
    earned: reveal.earned,
    lit: reveal.lit,
    hinted: reveal.hinted,
    lostWhy,
    night,
    saved,
  });

  const display = createDisplay(createScreen(APP, device, report), view);
  const { draw, redraw } = display;

  const words = createWords(() => draw());
  const cards = createCardShow(
    () => draw(),
    () => (mode === "tips" ? endFirstTips() : toDial()),
  );
  let configLoaded = false;
  const watch = watchConfig((loaded) => {
    config = loaded;
    // Show tips on Always: the tips come before the start screen at every launch, once the settings are read.
    if (!configLoaded && loaded.tipsAlways && !tipsShown && mode === "title") startTips();
    configLoaded = true;
    // Relaxed game counts at once, in the vault being opened too; words over the dial say so.
    if (run !== null && run.relaxed !== loaded.relaxed && (mode === "cards" || mode === "zoom" || mode === "play" || mode === "leave")) run.relax(loaded.relaxed, mode === "play");
  }, report);
  const tips = createTips();
  const reveal = createReveal(
    () => {
      player.cue("star");
      draw();
    },
    () => draw(),
  );
  const clock = createVaultClock({ onLow: () => draw(AMBER), onOut: () => lose("time"), onShift: () => draw(), report });

  /** The vault being opened: only the vault's own screens ask for it. */
  const vault = (): VaultRun => {
    if (run === null) throw new Error("no vault is open");
    return run;
  };

  // ---------------------------------------------------------------- moving between screens

  /** An animation with the display to itself (the title, the zoom), then `then`; a control ends it at once. */
  const playScene = (scene: Mode, ms: number, then: () => void, led?: string): void => {
    mode = scene;
    afterScene = then;
    sceneTimer.start(ms, () => {
      finishScene();
    });
    redraw(led);
  };

  /** The title or the zoom ends now: what follows it runs. False when none was playing. */
  const finishScene = (): boolean => {
    const then = afterScene;
    if (then === null) return false;
    afterScene = null;
    sceneTimer.cancel();
    then();
    return true;
  };

  const stopScene = (): void => {
    sceneTimer.cancel();
    afterScene = null;
  };

  /** Everything that runs for a vault stops. */
  const stopVault = (): void => {
    stopScene();
    run?.stop();
    cards.stop();
    reveal.stop();
    words.clear();
  };

  const toMenu = (at: number): void => {
    stopVault();
    player.stop();
    run = null;
    night = null;
    mode = "menu";
    cursor = Math.max(0, Math.min(at, entries(record) - 1));
    nudge = 0;
    nudgeTimer.cancel();
    redraw();
  };

  /** The cards end: the view zooms into the safe, then its dial. A job's new cards have been seen: they do not come again. */
  const toDial = (): void => {
    cards.stop();
    if (run !== null && run.place >= 0 && VAULTS[run.place].fresh.length > 0) keepBriefed(record, run.place, report);
    // Job 2's zoom opens on the guard walking past the safe, torch out.
    playScene("zoom", run?.place === WALK_JOB ? ZOOM_MS + GUARD_WALK_MS : ZOOM_MS, () => {
      mode = "play";
      redraw();
    });
  };

  /** A turn past either end of the list, or a press "Erase all?" does not take: the words nudge aside and back. */
  const nudgeAside = (way: number): void => {
    player.cue("edge");
    nudge = way < 0 ? -1 : 1;
    draw();
    nudgeTimer.start(NUDGE_MS, () => {
      nudge = 0;
      draw();
    });
  };

  /** On a screen that waits once all is done, two minutes untouched go back to the list (as Back would). */
  const calmLater = (): void => {
    if (!RESULTS.includes(mode)) {
      calmTimer.cancel();
      return;
    }
    calmTimer.start(CALM_MS, () => {
      if (mode === "finale") toMenu(VAULTS.length);
      else if (night !== null && mode === "lost") toTitle();
      else if (night !== null) toMenu(VAULTS.length);
      else if (mode === "lost") toMenu(vault().place);
      else if (mode === "opening" || mode === "won") toMenu(nextPlace());
    });
  };

  const lose = (why: "caught" | "time"): void => {
    stopVault();
    // A night caught is over: it is no longer one to go on with.
    if (night !== null) {
      saved = null;
      saveRun(null, report);
    }
    lostWhy = why;
    lostAt = Date.now();
    player.cue("alarm");
    // Caught: the guard is right there, his torch on the safecracker, before the words.
    if (why === "caught") playScene("caught", CAUGHT_MS, showLost, RED);
    else showLost();
  };

  const showLost = (): void => {
    mode = "lost";
    redraw(RED);
    calmLater();
  };

  const opened = (seconds: number): void => {
    const done = vault();
    stopVault();
    took = seconds;
    let earned = 0;
    if (night === null) {
      earned = stars(done.play, seconds);
      keepWin(record, done.place, seconds, earned, report);
    } else {
      // The night's haul grows; half the noise carries to the next safe.
      const haul = night.haul + done.play.vault.take;
      const best = keepNight(record, { haul, safes: night.safe + 1 }, report);
      night = { safe: night.safe, haul, newBest: night.newBest || best };
      carried = done.relaxed ? 0 : Math.min(NOISE_FULL / 2, noise(done.play) * NOISE_CARRIED);
      // Kept, so a night left here can go on from the start screen.
      saved = { safe: night.safe + 1, haul, noise: carried, newBest: night.newBest };
      saveRun(saved, report);
    }
    reveal.start(earned, () => {
      mode = "won";
      draw();
    });
    mode = "opening";
    player.cue("open");
    redraw(GOLD);
  };

  const hooks: VaultHooks = {
    player,
    clock,
    words,
    tips,
    learning: () => learning(record),
    draw,
    redraw,
    opened: (seconds) => opened(seconds),
    caught: () => lose("caught"),
  };

  /**
   * Starts a vault with a new combination. With `briefed`, straight to the dial; else its cards come first, and the
   * tips with them the first time (with Show tips on Always, once in every launch).
   */
  const openVault = (place: number, briefed: boolean): void => {
    stopVault();
    night = null;
    run = startVault({ vault: VAULTS[place], place, noise: 0 }, config.relaxed, hooks);
    if (briefed) {
      mode = "play";
    } else {
      mode = "cards";
      cards.start(cardsFor(place, record), false);
    }
    redraw();
  };

  /** Safe `k` of the Night Shift (0 starts a new night), with its card first unless `briefed`. */
  const openNight = (k: number, briefed: boolean): void => {
    stopVault();
    if (k === 0 || night === null) {
      night = { safe: 0, haul: 0, newBest: false };
      carried = 0;
      saved = null;
      saveRun(null, report);
    } else {
      night = { ...night, safe: k };
    }
    run = startVault({ vault: nightVault(k), place: -1, noise: carried }, config.relaxed, hooks);
    if (briefed) {
      mode = "play";
    } else {
      mode = "cards";
      cards.start(nightCards(k), false);
    }
    redraw();
  };

  /** Goes on with the night left partway. */
  const continueNight = (left: SavedNight): void => {
    night = { safe: left.safe, haul: left.haul, newBest: left.newBest };
    carried = left.noise;
    openNight(left.safe, false);
  };

  /** The start screen. */
  const toTitle = (): void => {
    stopVault();
    player.stop();
    run = null;
    night = null;
    mode = "title";
    redraw();
  };

  /** The title has played: the tips the first time (or with Show tips on Always), else the start screen. */
  const afterIntro = (): void => {
    if (!tipsSeen(record) || (config.tipsAlways && !tipsShown)) startTips();
    else toTitle();
  };

  /** The first-launch tips, before the start screen: one card a control, Back puts them away. */
  const startTips = (): void => {
    stopVault();
    tipsShown = true;
    mode = "tips";
    cards.start(HINTS.slice(), true);
    redraw();
  };

  /** The tips ended, by their last card or by Back: only then are they kept as seen. On to the start screen. */
  const endFirstTips = (): void => {
    cards.stop();
    keepTipsSeen(report);
    toTitle();
  };

  /** Start/Pause on the start screen: the night left partway, else the next job, else a new night. */
  const play = (): void => {
    if (saved !== null) return continueNight(saved);
    if (!allOpen(record)) return openVault(Math.min(unlocked(record), VAULTS.length) - 1, false);
    openNight(0, false);
  };

  /** Back to the list from a safe: on the job, or on the Night Shift. */
  const toList = (): void => toMenu(night !== null ? VAULTS.length : vault().place);

  const leave = (): void => {
    stopped = true;
    stopVault();
    watch.stop();
    nudgeTimer.cancel();
    leaveTimer.cancel();
    calmTimer.cancel();
    stopScene();
    clock.close();
    player.stop();
    display.close();
    // Not from inside the handler: with nothing else left, the unbind ends the app while this still runs.
    setTimeout(unbind, 0);
  };

  // ---------------------------------------------------------------- the controls, screen by screen

  /** A turn on a screen that waits: every star at once, else the hint at once, with a soft click. */
  const showMore = (): void => {
    if (!reveal.showAll() && !reveal.hintNow()) return;
    player.cue("pick");
    draw();
  };

  const nextPlace = (): number => Math.min(vault().place + 1, VAULTS.length - 1);

  const handlers: Record<Mode, (c: Control) => void> = {
    intro() {
      // Any control, Back too, goes on at once: never a control for nothing, and never out of the app unseen.
      finishScene();
    },
    zoom(c) {
      if (c.key === "back") return toList();
      finishScene();
      // The wheel already turns the dial; OK and Start only end the zoom.
      if (c.key === "encoder" && mode === "play") vault().turn(c.delta);
    },
    title(c) {
      if (c.key === "start") play();
      else if (c.key === "back") leave();
      else toMenu(Math.min(unlocked(record), VAULTS.length) - 1);
    },
    tips(c) {
      if (c.key === "back") endFirstTips();
      else cards.step(c.key === "encoder");
    },
    menu(c) {
      if (c.key === "encoder") {
        words.clear();
        const next = Math.max(0, Math.min(cursor + c.delta, entries(record) - 1));
        if (next === cursor) return nudgeAside(c.delta);
        player.cue("pick");
        cursor = next;
        nudge = 0;
        nudgeTimer.cancel();
        redraw();
      } else if (c.key === "back") {
        toTitle();
      } else if (entryAt(record, cursor).kind === "reset") {
        words.clear();
        mode = "erase";
        nudge = 0;
        nudgeTimer.cancel();
        redraw();
      } else if (entryAt(record, cursor).kind === "night") {
        words.clear();
        openNight(0, false);
      } else if (cursor < unlocked(record)) {
        openVault(cursor, false);
      } else {
        const first = unlocked(record);
        player.cue("wrong");
        words.show({ top: `OPEN ${first} FIRST`, bottom: VAULTS[first - 1].name, color: AMBER }, LOCKED_MS);
        redraw();
      }
    },
    erase(c) {
      // Only Start/Pause says yes and only Back says no; OK and the wheel nudge the question (to the right, since
      // the words already stand a pixel from the left edge).
      if (c.key === "back") return toMenu(cursor);
      if (c.key !== "start") return nudgeAside(1);
      try {
        record = eraseProgress();
      } catch (err) {
        report(err);
      }
      // Starting over, the tips show again (store.ts forgets that they were seen).
      tips.reset();
      tipsShown = false;
      startTips();
    },
    cards(c) {
      // A safe's own cards: each control moves on one card, so none is missed (the rest of a turn that moved one on
      // counts for nothing); after the last, the view zooms into the safe.
      if (c.key === "back") return toList();
      if (c.key === "encoder" && cards.shownFor < TURN_GUARD_MS) return;
      cards.step(false);
    },
    play(c) {
      const current = vault();
      if (c.key === "encoder") current.turn(c.delta);
      else if (c.key === "ok") current.ok();
      else if (c.key === "start") current.clue();
      else if (!current.midway) toList();
      else {
        words.clear();
        mode = "leave";
        redraw();
        leaveTimer.start(LEAVE_MS, () => {
          if (mode !== "leave") return;
          mode = "play";
          redraw();
        });
      }
    },
    leave(c) {
      leaveTimer.cancel();
      if (c.key === "back") return toList();
      // Anything else stays in the vault; the wheel does not turn the dial on its way back.
      mode = "play";
      redraw();
    },
    opening(c) {
      if (c.key === "back") return night !== null ? toList() : toMenu(nextPlace());
      // A press or a turn while the door swings opens it at once, with every star: never a control for nothing.
      if (c.key === "encoder") player.cue("pick");
      reveal.finish();
    },
    won(c) {
      const place = vault().place;
      if (c.key === "back") return night !== null ? toList() : toMenu(nextPlace());
      // The wheel shows what is still to come, the stars and then the hint, but never goes on: a hand still turning
      // must not skip the result.
      else if (c.key === "encoder") showMore();
      // A press while the stars come shows them all at once.
      else if (reveal.showAll()) draw();
      else if (night !== null) openNight(night.safe + 1, false);
      else if (place < VAULTS.length - 1) openVault(place + 1, false);
      else {
        // The last job: the escape with all the loot, then every job's stars.
        stopVault();
        player.cue("open");
        playScene("escape", ESCAPE_MS, () => {
          mode = "finale";
          player.cue("star");
          reveal.hintLater();
          redraw(GOLD);
        }, GOLD);
      }
    },
    escape(c) {
      // OK or Start: the end at once; Back: the list; the wheel, still turning from the loot, does nothing.
      if (c.key === "back") return toMenu(VAULTS.length);
      if (c.key !== "encoder") finishScene();
    },
    caught(c) {
      if (c.key === "back") return night !== null ? toTitle() : toList();
      // The turn that made the noise may still be coming: only a press, after a moment, goes on to the words.
      if (c.key === "encoder" || Date.now() - lostAt < LOST_CALM_MS) return;
      finishScene();
    },
    lost(c) {
      // A night that ends goes to the start screen, which shows the best night.
      if (c.key === "back") return night !== null ? toTitle() : toList();
      if (c.key === "encoder" || Date.now() - lostAt < LOST_CALM_MS) return;
      if (night !== null) toTitle();
      else openVault(vault().place, true);
    },
    finale(c) {
      // To the list, on the Night Shift that has just opened.
      if (c.key !== "encoder") toMenu(VAULTS.length);
    },
  };

  const unbind = listen("input", (event) => {
    const control = decode(event);
    if (stopped || control === null) return;
    // Firmware 1.3.1 clears the app's elements on a short Back: start from a clean display.
    if (control.key === "back") display.reset();
    handlers[mode](control);
    calmLater();
  });

  // Every launch opens on the title; then the tips the first time, and the start screen.
  watch.start();
  playScene("intro", INTRO_MS, afterIntro);
}

main();
