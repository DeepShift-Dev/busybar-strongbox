// Holds src/screen.ts against a made-up BUSY Bar, including one that refuses to clear the display, as firmware
// 1.5.1 does (409) while a BUSY or custom timer runs. No BUSY Bar is needed: Node runs this file as it is.
// After every frame, what the made-up BUSY Bar shows must be exactly that frame. Run everything with: sh tools/test.sh
import { MOST_PER_REQUEST, OFF_X, createScreen, type DisplayClient, type Element } from "../src/screen.ts";

function check(what: string, ok: boolean): void {
  if (!ok) throw new Error(`failed: ${what}`);
}

/** A BUSY Bar that keeps the elements drawn on it, and refuses clears while `timerRuns`. */
function makeBar() {
  const elements = new Map<string, Element>();
  const calls: string[] = [];
  const bar = { elements, calls, timerRuns: false, refuseDraws: 0, firstDraw: null as Element[] | null };
  const refused = (): Error => new Error("display is in use by a timer (409)");
  const client: DisplayClient = {
    async DisplayDraw(params) {
      calls.push(`draw ${(params.elements ?? []).map((e) => e.id).join(",")}`);
      if (bar.firstDraw === null) bar.firstDraw = params.elements ?? [];
      if (bar.refuseDraws > 0) {
        bar.refuseDraws -= 1;
        throw new Error("draw refused");
      }
      for (const element of params.elements ?? []) {
        // As the BUSY Bar does: an element of another type under the same id is refused.
        const before = elements.get(element.id);
        if (before !== undefined && before.type !== element.type) throw new Error("Unspecified request error");
      }
      for (const element of params.elements ?? []) elements.set(element.id, element);
    },
    async DisplayClear(params = {}) {
      calls.push(`clear ${params.element_ids?.join(",") ?? "all"}`);
      if (bar.timerRuns) throw refused();
      if (params.element_ids === undefined) elements.clear();
      else for (const id of params.element_ids) elements.delete(id);
    },
  };
  return { bar, client };
}

/** What can be seen: every element but the ones moved off the display because they could not be taken away. */
function seen(elements: Map<string, Element>): string {
  const lit: string[] = [];
  elements.forEach((element, id) => {
    if ((element as { x?: number }).x! > -100) lit.push(`${id}=${JSON.stringify(element)}`);
  });
  return lit.sort().join(" ");
}

function expected(frame: readonly Element[]): string {
  return frame.map((element) => `${element.id}=${JSON.stringify(element)}`).sort().join(" ");
}

const box = (id: string): Element =>
  ({ id, type: "rectangle", x: 1, y: 1, width: 3, height: 3, fill: "solid", fill_colors: ["#FF0000FF"], border_width: 0 }) as Element;
const text = (id: string, value: string, display?: "front" | "back"): Element =>
  ({ id, type: "text", text: value, font: "small", color: "#FFFFFFFF", x: 1, y: 1, ...(display ? { display } : {}) }) as Element;

/** Lets every pending request of the helper finish. */
const settle = (ms = 0): Promise<void> => new Promise((done) => setTimeout(done, ms));

async function shows(screen: ReturnType<typeof createScreen>, bar: { elements: Map<string, Element> }, frame: Element[], what: string, wait = 0): Promise<void> {
  screen.show(frame);
  await settle(wait);
  check(`${what}: the BUSY Bar shows the frame (it shows ${seen(bar.elements)})`, seen(bar.elements) === expected(frame));
}

// 1. A BUSY Bar that takes every request: only what changed is sent, and what a frame no longer has is taken away.
{
  const { bar, client } = makeBar();
  const reports: unknown[] = [];
  const screen = createScreen("test", client, (err) => reports.push(err));
  await shows(screen, bar, [text("a", "1"), text("b", "2")], "first frame");
  bar.calls.length = 0;
  bar.firstDraw = null;
  await shows(screen, bar, [text("a", "1"), text("c", "3")], "second frame");
  check(`one draw swaps the screen, then the old one is cleared (${bar.calls.join(" | ")})`, bar.calls.join(" | ") === "draw b,c | clear b");
  const moved = bar.firstDraw?.find((element) => element.id === "b") as { x?: number } | undefined;
  check("the old element goes off the display in the same request as the new one", moved?.x === OFF_X);
  check("nothing reported", reports.length === 0);
}

// 1b. A frame too big for one request: what goes is sent first, and no request passes the limit.
{
  const { bar, client } = makeBar();
  const screen = createScreen("test", client, () => undefined);
  const many = (prefix: string, n: number): Element[] => Array.from({ length: n }, (_none, i) => text(`${prefix}${i}`, String(i)));
  await shows(screen, bar, many("old", 10), "ten elements");
  bar.calls.length = 0;
  await shows(screen, bar, many("new", 30), "thirty new ones");
  const draws = bar.calls.filter((call) => call.startsWith("draw"));
  check(`every old one goes in the first request (${draws[0]})`, Array.from({ length: 10 }, (_none, i) => `old${i}`).every((id) => draws[0].split(/[ ,]/).includes(id)));
  check(`no request passes the limit (${draws.map((d) => d.split(",").length).join(", ")})`, draws.every((d) => d.split(",").length <= MOST_PER_REQUEST));
  check("the clear comes after the draws", bar.calls[bar.calls.length - 1].startsWith("clear"));
}

// 2. A timer starts: the clear after Back is refused (409). The frame is drawn whole and nothing stays stuck.
{
  const { bar, client } = makeBar();
  const reports: unknown[] = [];
  const screen = createScreen("test", client, (err) => reports.push(err));
  await shows(screen, bar, [text("a", "1"), text("b", "2"), text("bk", "back", "back"), box("r")], "before the timer");
  bar.timerRuns = true;
  screen.reset();
  await shows(screen, bar, [text("a", "1"), text("c", "3")], "clear refused");
  const moved = bar.elements.get("bk") as { display?: string; type: string };
  check("a leftover is moved off its own display, keeping its type", moved.display === "back" && moved.type === "text");
  await shows(screen, bar, [text("a", "4")], "removal refused too");
  await shows(screen, bar, [text("a", "5"), text("b", "6")], "a blanked id drawn again");
  check("a refusal repeated is reported once", reports.length === 1);
  // The timer ends: the blanked elements go with the next removal.
  bar.timerRuns = false;
  await shows(screen, bar, [text("a", "5")], "after the timer");
  check("the blanks are taken away", bar.elements.size === 1);
}

// 3. A draw refused once: the frame is sent again a second later, and a refused clear on the way does not stop it.
{
  const { bar, client } = makeBar();
  const reports: unknown[] = [];
  const screen = createScreen("test", client, (err) => reports.push(err));
  await shows(screen, bar, [text("a", "1"), text("b", "2")], "before");
  bar.timerRuns = true;
  bar.refuseDraws = 1;
  screen.show([text("a", "7")]);
  await settle();
  check("the refused draw is reported", reports.length === 1);
  await settle(1100);
  check(`sent again by itself (the BUSY Bar shows ${seen(bar.elements)})`, seen(bar.elements) === expected([text("a", "7")]));
  check("the refused clear is reported too", reports.length === 2);
}

console.log("The screen helper holds: frames arrive whole, also when the BUSY Bar refuses to clear (as 1.5.1 does).");
