// A vault's clock. The display counts it down by itself (a countdown element, on the BUSY Bar's own clock); the
// app keeps two timers beside it, one for the last seconds and one for the end, on the clock behind Date.now().
// The two clocks need not agree, so the gap is measured at launch (skew.ts) and the end is put on a whole second
// of the BUSY Bar's clock: the digits on the display and "TIME UP!" then change together.
import { measureSkew } from "./skew.ts";
import { createTimer } from "./timer.ts";

/** The clock as the display needs it. */
export interface ClockView {
  readonly seconds: number;
  /** When it runs out, in whole seconds on the BUSY Bar's clock; 0 while it has not started. */
  readonly due: number;
  /** Goes up whenever the clock is set anew: the display then draws it under a fresh element. */
  readonly version: number;
  /** In its last seconds. */
  readonly low: boolean;
}

export interface VaultClock {
  /** Starts counting down `seconds` from now. */
  start(seconds: number): void;
  stop(): void;
  readonly running: boolean;
  /** How it stands, for a vault whose clock has `seconds` in all. */
  view(seconds: number): ClockView;
  /** Stops for good: the app is leaving. */
  close(): void;
}

/** The clock turns red for its last this many seconds. */
const LOW_SECONDS = 15;

export interface ClockHooks {
  /** The last seconds have begun. */
  onLow(): void;
  /** The time is up. */
  onOut(): void;
  /** The clock was moved onto the BUSY Bar's whole second (the gap was measured after it started): redraw it. */
  onShift(): void;
  report(err: unknown): void;
}

export function createVaultClock(hooks: ClockHooks): VaultClock {
  /** The BUSY Bar's clock minus the app's, in ms. */
  let skew = 0;
  /** When it runs out, in ms on the app's clock; 0 while stopped. */
  let due = 0;
  let version = 0;
  let low = false;
  let closed = false;
  const outTimer = createTimer();
  const lowTimer = createTimer();

  /** The moment on or before `at` (the app's clock) when the BUSY Bar's clock stands on a whole second. */
  const onTheSecond = (at: number): number => Math.floor((at + skew) / 1000) * 1000 - skew;

  const arm = (): void => {
    const now = Date.now();
    outTimer.start(due - now, hooks.onOut);
    if (low) return;
    lowTimer.start(due - now - LOW_SECONDS * 1000, () => {
      low = true;
      version += 1;
      hooks.onLow();
    });
  };

  const stop = (): void => {
    outTimer.cancel();
    lowTimer.cancel();
    due = 0;
    low = false;
  };

  void measureSkew()
    .then((measured) => {
      if (closed || measured === skew) return;
      skew = measured;
      if (due === 0) return;
      // Onto the nearest whole second of the BUSY Bar's clock as now measured.
      due = onTheSecond(due + 500);
      version += 1;
      arm();
      hooks.onShift();
    })
    .catch(hooks.report);

  return {
    start(seconds: number): void {
      stop();
      // Rounded up to the next whole second, so the display starts on the full time.
      due = onTheSecond(Date.now() + seconds * 1000 + 999);
      version += 1;
      arm();
    },
    stop,
    get running(): boolean {
      return due !== 0;
    },
    view(seconds: number): ClockView {
      return { seconds, due: due === 0 ? 0 : Math.round((due + skew) / 1000), version, low };
    },
    close(): void {
      closed = true;
      stop();
    },
  };
}
