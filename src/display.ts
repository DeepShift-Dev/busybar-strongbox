// Turns a view of the app into frames for both displays. The front is worked out at every draw; the back only
// when a redraw says something it tells has changed, since a click of the wheel never changes it.
import { backFor, frontFor, type View } from "./frame.ts";
import type { Element, Screen } from "./screen.ts";

export interface Display {
  /** Shows the view, the status lights blinking `led` if given. */
  draw(led?: string): void;
  /** The same, with the back display worked out anew. */
  redraw(led?: string): void;
  /** Forgets what is on the displays (firmware 1.3.1 clears them on a short Back). */
  reset(): void;
  close(): void;
}

export function createDisplay(screen: Screen, view: () => View): Display {
  let back: Element[] | null = null;
  let closed = false;
  const draw = (led?: string): void => {
    if (closed) return;
    const now = view();
    if (back === null) back = backFor(now);
    screen.show(frontFor(now).concat(back), led);
  };
  return {
    draw,
    redraw(led?: string): void {
      back = null;
      draw(led);
    },
    reset(): void {
      screen.reset();
    },
    close(): void {
      closed = true;
      screen.close();
    },
  };
}
