/**
 * What hands do to a phone, on a bare page with nothing but buttons and the
 * hub's finger rules (src/hub/client/useFingers.ts): every way of tapping that
 * browsers get wrong, played with real touches in Chromium. The same for the
 * shared pad to press and hold (src/party/phone.tsx). Part of
 * `npm run e2e -- --only hands`.
 */

import { readFileSync } from "node:fs";
import { buildSync } from "esbuild";
import type { Browser } from "playwright";
import ts from "typescript";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type Place = { x: number; y: number };
const X = { x: 70, y: 130 };
const Y = { x: 260, y: 130 };
const PLUS = { x: 70, y: 230 };
const LINK = { x: 260, y: 230 };
const WIDE = { x: 60, y: 330 };
const FRAME = { x: 70, y: 430 };
/** Nothing there but glass. */
const EDGE = { x: 330, y: 640 };

interface Hand {
  down(id: number, at: Place): Promise<void>;
  move(id: number, to: Place): Promise<void>;
  up(id: number): Promise<void>;
  tap(id: number, at: Place, ms?: number): Promise<void>;
  /** The game goes on to another step. With `words`, X means something else from now on. */
  turn(words?: string): Promise<void>;
  /** Writes something down between what the page does. */
  say(word: string): Promise<void>;
  /** In the middle of a step, another button takes the place of X. */
  swap(): Promise<void>;
}

interface Case {
  name: string;
  hand: (h: Hand) => Promise<void>;
  counts: string[];
}

const CASES: Case[] = [
  { name: "an ordinary tap", counts: ["x"], hand: (h) => h.tap(1, X) },
  {
    name: "five taps in a row, the first while a thumb rests",
    counts: ["plus", "plus", "plus", "plus", "plus"],
    hand: async (h) => {
      await h.down(9, EDGE);
      await sleep(200);
      await h.tap(1, PLUS);
      await sleep(20);
      await h.up(9);
      for (let i = 2; i <= 5; i++) {
        await sleep(80);
        await h.tap(i, PLUS, 50);
      }
    },
  },
  {
    name: "two taps that overlap",
    counts: ["x", "y"],
    hand: async (h) => {
      await h.down(1, X);
      await sleep(90);
      await h.down(2, Y);
      await sleep(30);
      await h.up(1);
      await sleep(50);
      await h.up(2);
    },
  },
  {
    name: "a hand that closes round the phone in the middle of a tap",
    counts: ["x"],
    hand: async (h) => {
      await h.down(1, X);
      await sleep(40);
      await h.down(9, EDGE);
      await sleep(40);
      await h.up(1);
      await sleep(300);
      await h.up(9);
    },
  },
  {
    name: "two fingertips together on one button",
    counts: ["x"],
    hand: async (h) => {
      await h.down(1, X);
      await h.down(2, { x: 95, y: 135 });
      await sleep(60);
      await h.up(1);
      await h.up(2);
    },
  },
  {
    name: "two thumbs drumming on one button",
    counts: ["plus", "plus", "plus", "plus", "plus", "plus"],
    hand: async (h) => {
      for (let i = 0; i < 3; i++) {
        await h.down(1, PLUS);
        await sleep(120);
        await h.down(2, { x: 100, y: 235 });
        await sleep(20);
        await h.up(1);
        await sleep(80);
        await h.up(2);
        await sleep(40);
      }
    },
  },
  {
    name: "a second thumb that rests on a button",
    counts: [],
    hand: async (h) => {
      await h.down(9, EDGE);
      await sleep(100);
      await h.down(1, X);
      await sleep(1500);
      await h.up(1);
      await sleep(100);
      await h.up(9);
    },
  },
  {
    name: "a swipe across a wide button while a thumb rests",
    counts: [],
    hand: async (h) => {
      await h.down(9, EDGE);
      await sleep(100);
      await h.down(1, WIDE);
      for (let i = 1; i <= 8; i++) {
        await h.move(1, { x: WIDE.x + 30 * i, y: WIDE.y });
        await sleep(20);
      }
      await h.up(1);
      await h.up(9);
    },
  },
  {
    name: "scrolling with two fingers that start on buttons",
    counts: [],
    hand: async (h) => {
      await h.down(1, X);
      await h.down(2, Y);
      for (let i = 1; i <= 5; i++) {
        await h.move(1, { x: X.x, y: X.y - 6 * i });
        await h.move(2, { x: Y.x, y: Y.y - 6 * i });
        await sleep(15);
      }
      await h.up(1);
      await h.up(2);
    },
  },
  {
    name: "taps of the other hand after the resting thumb has rolled",
    counts: ["x", "y"],
    hand: async (h) => {
      await h.down(9, EDGE);
      await sleep(100);
      for (let i = 1; i <= 5; i++) {
        await h.move(9, { x: EDGE.x, y: EDGE.y - 5 * i });
        await sleep(20);
      }
      await sleep(300);
      await h.tap(1, X);
      await sleep(300);
      await h.tap(2, Y);
      await sleep(300);
      await h.up(9);
    },
  },
  {
    name: "a link and a photo frame while a thumb rests",
    counts: ["link", "frame"],
    hand: async (h) => {
      await h.down(9, EDGE);
      await sleep(100);
      await h.tap(1, LINK);
      await sleep(200);
      await h.tap(2, FRAME);
      await sleep(200);
      await h.up(9);
    },
  },
  {
    name: "a slow press while the step turns and the button stays what it is",
    counts: ["x"],
    hand: async (h) => {
      await h.down(1, X);
      await sleep(300);
      await h.turn();
      await sleep(300);
      await h.up(1);
    },
  },
  {
    name: "a quick tap while the button turns into another answer",
    counts: [],
    hand: async (h) => {
      await h.down(1, X);
      await sleep(60);
      await h.turn("Z");
      await sleep(60);
      await h.up(1);
    },
  },
  {
    name: "the same with a second finger",
    counts: [],
    hand: async (h) => {
      await h.down(9, EDGE);
      await sleep(100);
      await h.down(1, X);
      await sleep(60);
      await h.turn("Z");
      await sleep(60);
      await h.up(1);
      await sleep(200);
      await h.up(9);
    },
  },
  {
    name: "a thumb that has lain on a button since the last step",
    counts: [],
    hand: async (h) => {
      await h.down(1, X);
      await sleep(300);
      await h.turn();
      await sleep(1100);
      await h.up(1);
    },
  },
  {
    name: "a thumb that lies where a new button turns up in the middle of a step",
    counts: [],
    hand: async (h) => {
      await h.down(1, X);
      await sleep(200);
      await h.swap();
      await sleep(900);
      await h.up(1);
    },
  },
  {
    name: "a quick tap on a button that has just been drawn anew",
    counts: ["new"],
    hand: async (h) => {
      await h.down(1, X);
      await sleep(40);
      await h.swap();
      await sleep(40);
      await h.up(1);
    },
  },
];

/** The pads are as wide as the screen, and the page is longer than it, so a thumb below them scrolls. */
const HOLD = { x: 180, y: 160 };
const DRUM = { x: 180, y: 330 };
const MORE = { x: 320, y: 440 };
const PADS: Case[] = [
  {
    name: "a pad held with one finger, then with two",
    counts: ["down", "up", "down", "up"],
    hand: async (h) => {
      await h.tap(1, HOLD, 300);
      await sleep(100);
      await h.down(1, HOLD);
      await sleep(100);
      await h.down(2, { x: 120, y: 150 });
      await h.up(1);
      await sleep(100);
      await h.up(2);
    },
  },
  {
    name: "a pad held while the other thumb scrolls the page",
    counts: ["down", "held", "up"],
    hand: async (h) => {
      await h.down(1, HOLD);
      await sleep(100);
      await h.down(9, EDGE);
      for (let i = 1; i <= 8; i++) {
        await h.move(9, { x: EDGE.x, y: EDGE.y - 6 * i });
        await sleep(20);
      }
      await sleep(200);
      await h.say("held");
      await h.up(1);
      await h.up(9);
    },
  },
  {
    name: "a pad pressed after the resting thumb has scrolled the page",
    counts: ["down", "up", "down", "up"],
    hand: async (h) => {
      await h.down(9, EDGE);
      for (let i = 1; i <= 8; i++) {
        await h.move(9, { x: EDGE.x, y: EDGE.y - 6 * i });
        await sleep(20);
      }
      await sleep(200);
      await h.tap(1, HOLD);
      await sleep(100);
      await h.tap(2, HOLD);
      await h.up(9);
    },
  },
  {
    name: "two thumbs on a drum",
    counts: ["beat", "beat", "beat", "beat"],
    hand: async (h) => {
      for (let i = 0; i < 2; i++) {
        await h.down(1, DRUM);
        await sleep(60);
        await h.down(2, { x: 240, y: 330 });
        await sleep(30);
        await h.up(1);
        await sleep(30);
        await h.up(2);
        await sleep(40);
      }
    },
  },
  {
    name: "plus, tapped before and after the resting thumb has scrolled the page",
    counts: ["1", "2", "3"],
    hand: async (h) => {
      await h.tap(1, MORE);
      await sleep(100);
      await h.down(9, EDGE);
      for (let i = 1; i <= 8; i++) {
        await h.move(9, { x: EDGE.x, y: EDGE.y - 6 * i });
        await sleep(20);
      }
      await sleep(200);
      await h.tap(1, MORE);
      await sleep(100);
      await h.tap(2, MORE);
      // Long enough for one that was never let go of to count on by itself.
      await sleep(700);
      await h.up(9);
    },
  },
  {
    name: "a finger that slides off a pad and is lifted elsewhere",
    counts: ["down", "up"],
    hand: async (h) => {
      await h.down(1, HOLD);
      for (let i = 1; i <= 6; i++) {
        await h.move(1, { x: HOLD.x, y: HOLD.y + 60 * i });
        await sleep(20);
      }
      await h.up(1);
    },
  },
];

const padScript = (): string =>
  buildSync({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { Pad } from "@/party/phone";
        import { Stepper } from "@/games/_shared/Phone";
        const say = (what) => () => window.got.push(what);
        createRoot(document.getElementById("pads")).render(
          <>
            <Pad onDown={say("down")} onUp={say("up")} style={{ position: "absolute", top: 100, left: 10, width: 340, height: 120 }}>Hold</Pad>
            <Pad drum onDown={say("beat")} style={{ position: "absolute", top: 270, left: 10, width: 340, height: 120 }}>Drum</Pad>
            <div style={{ position: "absolute", top: 410, left: 10, width: 340 }}>
              <Stepper label="how many" value={0} min={0} max={99} onChange={(n) => window.got.push(String(n))} />
            </div>
          </>,
        );`,
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    alias: { "@": `${process.cwd()}/src` },
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
    loader: { ".css": "empty" },
    logLevel: "error",
  }).outputFiles[0].text;

const padPage = (script: string) => `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body { margin: 0; height: 1600px } .party-pad { touch-action: none; user-select: none } #pads > div > div { display: flex; justify-content: space-between } .tp-step { width: 60px; height: 60px }</style>
<div id="pads"></div>
<script>window.got = [];</script>
<script>${script.replaceAll("</script", "<\\/script")}</script>`;

const page = (script: string) => `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { margin: 0; font: 16px sans-serif }
  button, a, label { display: block; position: absolute; width: 120px; height: 60px; touch-action: manipulation }
  #wide { left: 10px; top: 300px; width: 340px; touch-action: pan-y }
  input { position: absolute; width: 1px; height: 1px; opacity: 0 }
</style>
<div data-testid="phone" data-step="a:1" style="height: 660px">
  <button data-testid="x" style="left: 10px; top: 100px">X</button>
  <button data-testid="y" style="left: 200px; top: 100px">Y</button>
  <button data-testid="plus" style="left: 10px; top: 200px">+</button>
  <button data-testid="wide" id="wide">Wide</button>
  <a data-testid="link" href="#there" style="left: 200px; top: 200px">Link</a>
  <label data-testid="frame" style="left: 10px; top: 400px">Frame <input type="checkbox"></label>
</div>
<script>
  window.got = [];
  document.addEventListener("click", (e) => { if (e.target.tagName !== "INPUT") { const it = e.target.closest("button, a, label"); if (it) got.push(it.dataset.testid); } });
</script>
<script>${script}</script>`;

/** Plays every case on a page of its own. */
export async function glass(browser: Browser, check: (name: string, ok: boolean, note?: string) => void): Promise<void> {
  const source = readFileSync("src/hub/client/useFingers.ts", "utf8")
    .replace(/^import .*$/m, "const useEffect = (run: () => void) => run();")
    .replace("export function useFingers", "function useFingers");
  const script = `{${ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText}\nuseFingers();}`;
  const pads = padPage(padScript());
  for (const { name, hand, counts, html } of [...CASES.map((c) => ({ ...c, html: page(script) })), ...PADS.map((c) => ({ ...c, html: pads }))]) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    await p.setContent(html);
    const cdp = await ctx.newCDPSession(p);
    const on = new Map<number, Place & { id: number }>();
    const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: (Place & { id: number })[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const h: Hand = {
      async down(id, at) {
        on.set(id, { ...at, id });
        await send("touchStart", [...on.values()]);
      },
      async move(id, to) {
        on.set(id, { ...to, id });
        await send("touchMove", [...on.values()]);
      },
      async up(id) {
        const it = on.get(id)!;
        on.delete(id);
        // For Chrome, the ones named here are those that leave. None: all of them.
        await send("touchEnd", on.size ? [it] : []);
      },
      async tap(id, at, ms = 60) {
        await h.down(id, at);
        await sleep(ms);
        await h.up(id);
      },
      turn: (words) =>
        p.evaluate((text) => {
          document.querySelector<HTMLElement>("[data-testid=phone]")!.dataset.step += "'";
          if (text) document.querySelector("[data-testid=x]")!.textContent = text;
        }, words),
      say: (word) => p.evaluate((w) => void (window as unknown as { got: string[] }).got.push(w), word),
      swap: () =>
        p.evaluate(() => {
          const old = document.querySelector("[data-testid=x]")!;
          const fresh = old.cloneNode() as HTMLElement;
          fresh.dataset.testid = "new";
          fresh.textContent = "New";
          old.replaceWith(fresh);
        }),
    };
    await sleep(100);
    await hand(h);
    await sleep(700);
    const got = await p.evaluate(() => (window as unknown as { got: string[] }).got);
    check(name, got.join() === counts.join(), `counted ${got.join(", ") || "nothing"}`);
    await ctx.close();
  }
}
