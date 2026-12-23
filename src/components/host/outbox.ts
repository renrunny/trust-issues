/**
 * Setting changes on their way to the server.
 *
 * Quick taps travel together, so counting to ten isn't held up by ten trips.
 * Only what was changed on this screen is sent, never the settings as a whole:
 * somebody else may be changing the rest of them on another screen.
 */

import type { Settings } from "@/game/types";

type Patch = Partial<Settings>;
/** Says whether the server took it. */
type Send = (patch: Patch) => Promise<boolean>;

/** Long enough to gather up ten taps on "+", short enough not to notice. */
const WAIT_MS = 250;

export class Outbox {
  private waiting: Patch | null = null;
  private flying: Patch | null = null;
  private run: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** `onChange` hears about everything the server hasn't confirmed yet, oldest first. */
  constructor(private readonly onChange: (unconfirmed: Patch[]) => void) {}

  add(patch: Patch, send: Send): void {
    this.waiting = { ...this.waiting, ...patch };
    this.tell();
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(send), WAIT_MS);
  }

  /** Sends whatever is waiting, now. False if the server would not have it. */
  async flush(send: Send): Promise<boolean> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.run) return this.run;
    if (!this.waiting) return true;
    this.run = this.drain(send);
    try {
      return await this.run;
    } finally {
      this.run = null;
    }
  }

  private async drain(send: Send): Promise<boolean> {
    // Round again for anything that changed while the last lot was on its way.
    while (this.waiting) {
      this.flying = this.waiting;
      this.waiting = null;
      const ok = await send(this.flying);
      this.flying = null;
      // If it was refused, go back to what the server says.
      if (!ok) this.waiting = null;
      this.tell();
      if (!ok) return false;
    }
    return true;
  }

  private tell(): void {
    this.onChange([this.flying, this.waiting].filter((p) => p !== null));
  }
}
