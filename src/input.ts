// What a BUSY Bar input event means to the app. Pure, so it can be read without the bar.

/** A control used: the wheel turned (one click, with its way), or a button pressed and let go. */
export type Control = { readonly key: "encoder"; readonly delta: 1 | -1 } | { readonly key: "ok" | "start" | "back" };

/**
 * A button sends press, then short or long (held past 0.3 s), then release, and repeats while held. Short and long
 * both count as one use of the button, so a press held a moment too long is never lost (no control has a hold of its
 * own); press, repeat and release count for nothing, so a release can never act on a screen that has just appeared.
 */
export function decode(event: BusyInputEvent): Control | null {
  if (event.key === "encoder") return { key: "encoder", delta: event.delta };
  return event.action === "short" || event.action === "long" ? { key: event.key } : null;
}
