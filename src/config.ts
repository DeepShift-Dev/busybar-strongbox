// The app's settings (src/appmeta/settings.json), with the defaults used until the BUSY Bar answers. They are read
// at the start and every few seconds after, so a change made in the BUSY Bar's web page shows within five seconds.
import { loadValues } from "@shared/settings";
import { createTimer } from "./timer.ts";

export interface Config {
  /** A relaxed game: no clock and no alarm. A change counts at once, in a vault already open too (vault.ts, `relax`). */
  readonly relaxed: boolean;
  readonly sounds: boolean;
  /** A tick for every click of the dial. */
  readonly ticks: boolean;
  /** The tips at every launch, not only the first. */
  readonly tipsAlways: boolean;
}

/** Also what counts while the BUSY Bar does not answer: the tips then show once. */
export const DEFAULTS: Config = { relaxed: false, sounds: true, ticks: true, tipsAlways: false };

/** How often the settings are read again. */
const POLL_MS = 4000;

/** The settings as the BUSY Bar has them now; null when it did not answer. */
export async function loadConfig(): Promise<Config | null> {
  const values = await loadValues();
  if (values === null) return null;
  return { relaxed: values.relaxed === true, sounds: values.sounds !== false, ticks: values.ticks !== false, tipsAlways: values.show_tips === "always" };
}

export interface ConfigWatch {
  /** Reads them now, and again every few seconds after. */
  start(): void;
  stop(): void;
}

/** Hands the settings to `use` each time the BUSY Bar answers; on no answer, nothing changes. */
export function watchConfig(use: (config: Config) => void, report: (err: unknown) => void): ConfigWatch {
  const timer = createTimer();
  let stopped = false;
  const read = (): void => {
    void loadConfig()
      .then((loaded) => {
        if (loaded !== null && !stopped) use(loaded);
      })
      .catch(report)
      .then(() => {
        if (!stopped) timer.start(POLL_MS, read);
      });
  };
  return {
    start(): void {
      stopped = false;
      read();
    },
    stop(): void {
      stopped = true;
      timer.cancel();
    },
  };
}
