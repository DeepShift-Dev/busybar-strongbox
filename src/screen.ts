// The app's one way to the displays. It keeps a single request in flight, sends only the elements that changed,
// and takes away the ones a new frame no longer has. Frames asked for while one is being sent are skipped, except
// the newest: a wheel spun fast costs the BUSY Bar no more requests than it can answer.
//
// One request swaps the screen: the elements a new frame no longer has are moved off the display, under their own ids,
// in the same draw request as the new ones, so the BUSY Bar never shows the old frame and the new one mixed (nor an
// empty display between them). They are cleared after, which shows nothing. A clear may be refused (firmware 1.5.1
// answers 409 while a BUSY or custom timer runs): a refusal never stops the drawing, and what could not be cleared
// stays off the display and is cleared together with the next elements that go.
//
// Nothing here talks to the BUSY Bar by itself: the client is handed in (main.ts gives @shared/device), so the
// helper also runs in a test, against a made-up BUSY Bar (tools/test_screen.ts).
import type { DisplayClearParams, DisplayDrawParams } from "@busy-app/busy-lib";

export type Element = NonNullable<DisplayDrawParams["elements"]>[number];

/** The two display calls the helper makes, as @shared/device makes them. */
export interface DisplayClient {
  DisplayDraw(params: DisplayDrawParams): Promise<void>;
  DisplayClear(params?: DisplayClearParams): Promise<void>;
}

export interface Screen {
  /** Shows this frame. With `led`, the status lights blink in that color (#RRGGBBAA) as the frame goes out. */
  show(frame: readonly Element[], led?: string): void;
  /** Forgets what is on the displays: the next frame clears them and is sent whole. */
  reset(): void;
  /** Stops sending. */
  close(): void;
}

/** How long after a draw that failed the frame is sent again. */
const RETRY_MS = 1000;

/** Far off the left edge: an element moved there cannot be seen. */
export const OFF_X = -1000;
/** At most this many elements in one draw request, the house limit: big requests run an app out of memory. */
export const MOST_PER_REQUEST = 20;

/**
 * An element on its way out, moved off the display. It keeps its id and its type: the BUSY Bar refuses an element of
 * another type under the same id ("Unspecified request error").
 */
function blank(element: Element): Element {
  return { ...element, x: OFF_X };
}

export function createScreen(app: string, client: DisplayClient, report: (err: unknown) => void): Screen {
  /** What the displays show, as far as the app knows: element id to the element last sent, and to its JSON. */
  let shown = new Map<string, Element>();
  let shownJson = new Map<string, string>();
  /** Elements moved off the display that the BUSY Bar would not clear: cleared with the next ones that go. */
  const blanked = new Map<string, Element>();
  let wanted: readonly Element[] | null = null;
  let busy = false;
  let closed = false;
  let clearFirst = false;
  let blink: string | undefined;
  /** The last complaint reported: the same one again (a refusal repeated every second) is not logged again. */
  let lastComplaint = "";

  const complain = (err: unknown): void => {
    const said = err instanceof Error ? err.message : String(err);
    if (said === lastComplaint) return;
    lastComplaint = said;
    report(err);
  };

  /** Clears these elements, already moved off the display, and any left from a refused clear; refused, they stay off. */
  async function remove(gone: readonly Element[]): Promise<void> {
    const ids = gone.map((element) => element.id);
    blanked.forEach((_element, id) => {
      if (!ids.includes(id)) ids.push(id);
    });
    try {
      await client.DisplayClear({ application_name: app, element_ids: ids });
      blanked.clear();
    } catch (err) {
      complain(err);
      gone.forEach((element) => blanked.set(element.id, element));
    }
  }

  async function send(frame: readonly Element[]): Promise<void> {
    /** What a refused clear left on the displays, as far as the app knows. */
    let left = new Map<string, Element>();
    if (clearFirst) {
      clearFirst = false;
      const before = shown;
      shown = new Map();
      shownJson = new Map();
      try {
        await client.DisplayClear({ application_name: app });
        blanked.clear();
      } catch (err) {
        complain(err);
        left = before;
      }
    }
    const next = new Map<string, Element>();
    const nextJson = new Map<string, string>();
    const changed: Element[] = [];
    for (const element of frame) {
      next.set(element.id, element);
      // A blanked element drawn again is no longer one to take away.
      blanked.delete(element.id);
      // The views keep what does not change as the same objects: those are not even compared as text.
      const before = shownJson.get(element.id);
      if (shown.get(element.id) === element && before !== undefined) {
        nextJson.set(element.id, before);
        continue;
      }
      const json = JSON.stringify(element);
      nextJson.set(element.id, json);
      if (before !== json) changed.push(element);
    }
    const gone: Element[] = [];
    const goneIds = new Set<string>();
    for (const old of [shown, left]) {
      old.forEach((element, id) => {
        if (next.has(id) || goneIds.has(id)) return;
        goneIds.add(id);
        gone.push(element);
      });
    }
    // One request swaps the screen: what goes, moved off the display, and what comes. A frame too big for one request
    // sends what goes first, so the old screen leaves before the rest of the new one comes.
    const out = [...gone.map(blank), ...changed];
    const led = blink;
    blink = undefined;
    if (led !== undefined && frame.length > 0 && out.length === 0) out.push(frame[0]);
    let first = true;
    for (let from = 0; from < out.length; ) {
      const elements = out.slice(from, from + MOST_PER_REQUEST);
      from += MOST_PER_REQUEST;
      // The blink rides on the first draw.
      if (first && led !== undefined) await client.DisplayDraw({ application_name: app, priority: 50, led_notification_color: led, elements });
      else await client.DisplayDraw({ application_name: app, priority: 50, elements });
      first = false;
    }
    if (gone.length > 0) await remove(gone);
    shown = next;
    shownJson = nextJson;
  }

  async function pump(): Promise<void> {
    if (busy) return;
    busy = true;
    let failed = false;
    while (wanted !== null && !closed && !failed) {
      const frame = wanted;
      wanted = null;
      try {
        await send(frame);
      } catch (err) {
        // The displays are in an unknown state now: start clean, with this frame again unless a newer one waits.
        clearFirst = true;
        if (wanted === null) wanted = frame;
        failed = true;
        complain(err);
      }
    }
    busy = false;
    // Not straight away: a BUSY Bar that refused a draw is given a moment before the next one.
    if (failed && !closed) setTimeout(() => void pump(), RETRY_MS);
  }

  return {
    show(frame: readonly Element[], led?: string): void {
      if (led !== undefined) blink = led;
      wanted = frame;
      void pump();
    },
    reset(): void {
      clearFirst = true;
    },
    close(): void {
      closed = true;
    },
  };
}
