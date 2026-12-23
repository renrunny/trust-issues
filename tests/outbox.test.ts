/** The settings screen shows a change at once. These make sure the server hears about every one of them. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Outbox } from "@/components/host/outbox";
import { DEFAULT_SETTINGS, patchSettings } from "@/game/settings";
import type { Settings } from "@/game/types";

type Patch = Partial<Settings>;

/** A server a tenth of a second away, and a screen that shows what it says plus whatever is still on its way there. */
function setup() {
  const world = { server: DEFAULT_SETTINGS, unconfirmed: [] as Patch[], sent: [] as Patch[], refuse: false };
  const outbox = new Outbox((patches) => (world.unconfirmed = patches));
  const send = async (patch: Patch) => {
    world.sent.push(patch);
    await new Promise((done) => setTimeout(done, 100));
    if (world.refuse) return false;
    world.server = patchSettings(world.server, patch);
    return true;
  };
  return {
    world,
    change: (patch: Patch) => outbox.add(patch, send),
    settle: () => outbox.flush(send),
    screen: () => world.unconfirmed.reduce<Settings>((s, p) => patchSettings(s, p), world.server),
  };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("changing the settings", () => {
  it("shows a tap at once, and sends quick taps together", async () => {
    const { world, change, screen } = setup();
    for (let n = 1; n <= 10; n++) change({ amounts: { fib: n } });
    change({ streak: 2 });
    expect(screen()).toMatchObject({ amounts: { fib: 10 }, streak: 2 });
    expect(world.sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(world.sent).toEqual([{ amounts: { fib: 10 }, streak: 2 }]);
    expect(world.server).toEqual(screen());
    expect(world.unconfirmed).toEqual([]);
  });

  it("still sends changes after a show was started with nothing left to send", async () => {
    const { world, change, settle, screen } = setup();
    expect(await settle()).toBe(true);
    expect(world.sent).toEqual([]);
    change({ ages: "kids" });
    await vi.advanceTimersByTimeAsync(1000);
    expect(world.server.ages).toBe("kids");
    expect(screen()).toEqual(world.server);
  });

  it("loses no tap, whenever it comes", async () => {
    for (let gap = 0; gap <= 700; gap += 10) {
      const { world, change, screen } = setup();
      for (let streak = 2; streak <= 5; streak++) {
        change({ streak });
        expect(screen().streak).toBe(streak);
        await vi.advanceTimersByTimeAsync(gap);
        expect(screen().streak, `${gap} ms apart`).toBe(streak);
      }
      await vi.advanceTimersByTimeAsync(1000);
      expect(world.server.streak, `${gap} ms apart`).toBe(5);
      expect(world.unconfirmed).toEqual([]);
    }
  });

  it("sends everything that is waiting before the show starts", async () => {
    for (const wait of [0, 100, 260, 340, 360]) {
      const { world, change, settle } = setup();
      change({ ages: "kids" });
      await vi.advanceTimersByTimeAsync(wait);
      change({ streak: 3 });
      const settled = settle();
      await vi.advanceTimersByTimeAsync(1000);
      expect(await settled).toBe(true);
      expect(world.server, `${wait} ms`).toMatchObject({ ages: "kids", streak: 3 });
    }
  });

  it("leaves alone what was changed on another screen", async () => {
    const { world, change } = setup();
    world.server = patchSettings(world.server, { ages: "kids" });
    change({ streak: 3 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(world.server).toMatchObject({ ages: "kids", length: "short", streak: 3 });
  });

  it("goes back to what the server says when it refuses", async () => {
    const { world, change, settle, screen } = setup();
    world.refuse = true;
    change({ streak: 3 });
    const settled = settle();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await settled).toBe(false);
    expect(screen()).toEqual(DEFAULT_SETTINGS);
    world.refuse = false;
    change({ streak: 4 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(world.server.streak).toBe(4);
  });
});
