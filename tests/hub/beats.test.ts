/** Moments that a screen plays once, in a browser that isn't there. */

import { createElement, type FC } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { useBeats } from "@/party/time";

/** A screen whose frames come when the test says so. */
function open<P extends object>(screen: FC<P>) {
  let frames: (() => void)[] = [];
  vi.stubGlobal("window", { HTMLIFrameElement: class {} });
  vi.stubGlobal("requestAnimationFrame", (f: () => void) => frames.push(f));
  vi.stubGlobal("cancelAnimationFrame", (n: number) => void (frames[n - 1] = () => {}));
  const node = { nodeType: 1, tagName: "DIV", nodeName: "DIV", addEventListener: () => {} };
  const root = createRoot({ ...node, ownerDocument: { ...node, nodeType: 9 } } as unknown as HTMLElement);
  return {
    show: (props: P) => flushSync(() => root.render(createElement(screen, props))),
    frame: () => {
      const due = frames;
      frames = [];
      flushSync(() => due.forEach((f) => f()));
    },
    resting: () => frames.length === 0,
  };
}

const MOMENTS = [0, 1, 2, 3];
const TOTAL = 10_000;

/** A TV that opens `t` seconds after the clock began. */
function tv(t: number) {
  const heard: number[] = [];
  let seen = -1;
  let now = 1_000_000;
  let deadline = now + TOTAL - t * 1000;
  let paused = false;
  const screen = open<{ paused: boolean; deadline: number; show: string }>((p) => {
    seen = useBeats({ clock: { deadline: p.deadline, total: TOTAL }, serverNow: () => now, paused: p.paused }, MOMENTS, (i) => heard.push(i), p.show);
    return null;
  });
  const draw = () => screen.show({ paused, deadline, show: "a" });
  return {
    heard,
    seen: () => seen,
    resting: screen.resting,
    /** The rules start another clock. */
    again() {
      deadline = now + TOTAL;
      draw();
    },
    /** Lets `seconds` go by. During a pause the server moves the deadline along. */
    wait(seconds: number) {
      for (let ms = 0; ms < seconds * 1000; ms += 50) {
        now += 50;
        if (paused) deadline += 50;
        screen.frame();
      }
      draw();
      screen.frame();
    },
    pause(on: boolean) {
      paused = on;
      draw();
    },
  };
}

describe("moments on a screen", () => {
  it("are called once each, and not during a pause", () => {
    const set = tv(0);
    set.pause(false);
    set.wait(1.5);
    expect(set.heard).toEqual([0, 1]);
    set.pause(true);
    set.wait(5);
    expect(set.heard).toEqual([0, 1]);
    set.pause(false);
    set.wait(2);
    expect(set.heard).toEqual([0, 1, 2, 3]);
    expect(set.seen()).toBe(4);
  });

  it("that are long over are counted by a TV that has just opened, but not called", () => {
    const set = tv(2.2);
    set.pause(false);
    set.wait(0.1);
    expect(set.seen()).toBe(3);
    expect(set.heard).toEqual([2]);
  });

  it("stay silent on a TV that is opened during a pause, until it goes on", () => {
    const set = tv(2.2);
    set.pause(true);
    set.wait(3);
    expect(set.seen()).toBe(3);
    expect(set.heard).toEqual([]);
    // The one that the pause cut short, and not the two before it.
    set.pause(false);
    set.wait(0.1);
    expect(set.heard).toEqual([2]);
    set.wait(1);
    expect(set.heard).toEqual([2, 3]);
  });

  it("rest after the last one, and are there again when another clock starts", () => {
    const set = tv(0);
    set.pause(false);
    set.wait(2.5);
    expect(set.resting()).toBe(false);
    set.wait(1);
    expect(set.seen()).toBe(4);
    set.wait(1);
    expect(set.resting()).toBe(true);
    set.again();
    set.wait(1.5);
    expect(set.seen()).toBe(2);
    expect(set.heard).toEqual([0, 1, 2, 3, 0, 1]);
  });
});
