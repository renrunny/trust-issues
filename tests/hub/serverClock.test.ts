import { ServerClock } from "@/hub/client/serverClock";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** This device runs 4 seconds behind the server. */
const SKEW = 4000;

describe("the server's clock as a screen sees it", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
  });
  afterEach(() => vi.useRealTimers());

  /** Asks at the current time; the question travels `out` ms and the answer `back` ms. */
  const ask = (clock: ServerClock, out: number, back: number, skew = SKEW) => {
    const sent = Date.now();
    vi.setSystemTime(sent + out + back);
    clock.take(sent, Date.now(), sent + out + skew);
  };
  const error = (clock: ServerClock, skew = SKEW) => Math.abs(clock.now() - (Date.now() + skew));

  it("is right to within half the quickest round trip", () => {
    const clock = new ServerClock();
    ask(clock, 300, 20);
    expect(error(clock)).toBeLessThanOrEqual(160);
    ask(clock, 30, 10);
    expect(error(clock)).toBeLessThanOrEqual(20);
  });

  it("isn't thrown off by a slow answer after a quick one", () => {
    const clock = new ServerClock();
    ask(clock, 20, 20);
    ask(clock, 160, 5);
    ask(clock, 5, 160);
    expect(error(clock)).toBeLessThanOrEqual(20);
  });

  it("learns again after a while, because clocks drift", () => {
    const clock = new ServerClock();
    ask(clock, 20, 20);
    vi.setSystemTime(Date.now() + 10 * 60_000);
    ask(clock, 60, 60, SKEW + 30);
    expect(error(clock, SKEW + 30)).toBeLessThanOrEqual(1);
  });

  it("notices when the device's clock is changed", () => {
    const clock = new ServerClock();
    ask(clock, 10, 10);
    vi.setSystemTime(Date.now() + 5000);
    ask(clock, 90, 90, -9000);
    expect(error(clock, -9000)).toBeLessThanOrEqual(90);
  });
});
