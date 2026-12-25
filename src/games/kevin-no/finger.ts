/**
 * A finger on the phone's map. It becomes a dog when it lifts, when it holds
 * still, and at the very last when time is up: somebody is always still
 * dragging. Without React and without a page, so that it can be tested.
 */

import type { Spot } from "./field";

/** A finger that hasn't moved for this long means it. From then on it only lies there, and another one may have the dog. */
const STILL = 700;
const NOT_AGAIN_FOR = 1000;

const same = (a: Spot | null, b: Spot | null) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

export class Finger {
  /** Who is touching the map, and what has been sent for them already. */
  private touch: { id: number; spot: Spot; sent: Spot | null } | null = null;
  /** The last spot this phone has asked for. If a pause was in the way, it asks again afterwards. */
  private wants: Spot | null = null;
  private paused = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private sentAt = -Infinity;
  private movedAt = -Infinity;

  /** `put` asks the game for a spot. `show` is told where the dog is as long as it hangs on a finger, and then null. */
  constructor(
    private put: (spot: Spot) => void,
    private readonly show: (spot: Spot | null) => void,
  ) {}

  sendsTo(put: (spot: Spot) => void): void {
    this.put = put;
  }

  /** The newest finger counts. The one before it may have been lifted while nobody was looking. */
  press(id: number, spot: Spot): void {
    if (this.paused) return;
    this.touch = { id, spot, sent: null };
    this.movedAt = -Infinity;
    this.show(spot);
    this.wait();
  }

  /** `far` if it has really moved, and isn't just trembling. */
  drag(id: number, spot: Spot, far: boolean): void {
    if (this.touch?.id !== id) return;
    this.touch.spot = spot;
    this.show(spot);
    if (!far) return;
    this.movedAt = Date.now();
    this.wait();
  }

  get busy(): boolean {
    return this.touch !== null;
  }

  /** It is being dragged at this moment. */
  get moving(): boolean {
    return this.busy && Date.now() - this.movedAt < STILL;
  }

  holds(id: number): boolean {
    return this.touch?.id === id;
  }

  /** Lifted, taken away by the phone, or out of time. Without an id: whoever it is. */
  lift(id?: number): void {
    if (!this.touch || (id !== undefined && this.touch.id !== id)) return;
    this.send();
    this.touch = null;
    this.stop();
    // In a pause the dog stays where the finger was, until it can be sent.
    if (!this.paused) this.show(null);
  }

  /** `has` is where the game thinks the dog is. */
  pause(on: boolean, has: Spot | null): void {
    if (on === this.paused) return;
    if (on) {
      this.paused = true;
      return this.lift();
    }
    this.paused = false;
    if (this.wants && !same(this.wants, has)) this.put(this.wants);
    this.show(null);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private wait(): void {
    this.stop();
    this.timer = setTimeout(() => this.send(), Math.max(STILL, NOT_AGAIN_FOR - (Date.now() - this.sentAt)));
  }

  private send(): void {
    const { touch } = this;
    if (!touch) return;
    this.wants = touch.spot;
    if (this.paused || same(touch.sent, touch.spot)) return;
    touch.sent = touch.spot;
    this.sentAt = Date.now();
    this.put(touch.spot);
  }
}
