/**
 * What time it is on the server, as told by the answers to this screen's own questions.
 *
 * An answer says what the clock showed somewhere between asking and hearing
 * back, so the quicker the round trip the better the guess: it can be wrong by
 * half of it at most. The best guess is therefore kept, and a slower answer
 * only replaces it once it has grown old (clocks in phones drift a little).
 * Games that judge tenths of a second depend on this.
 */
export class ServerClock {
  private skew = 0;
  /** How far off the current guess may be, in ms, when it was made. */
  private doubt = Number.POSITIVE_INFINITY;
  private madeAt = 0;

  /** Phones drift about 0.05 ms per second at worst, and some jump when the network sets their clock. */
  private static readonly STALE_MS_PER_S = 0.25;

  /** Takes in an answer: when it was asked and heard on this screen, and what the server's clock said. */
  take(sentAt: number, heardAt: number, server: number): void {
    const doubt = Math.max(0, heardAt - sentAt) / 2;
    const skew = server - (sentAt + heardAt) / 2;
    const old = this.doubt + (Math.max(0, heardAt - this.madeAt) / 1000) * ServerClock.STALE_MS_PER_S;
    // The two guesses can't both be right: this device's clock was changed. Start over.
    const jumped = Number.isFinite(this.doubt) && Math.abs(skew - this.skew) > old + doubt + 250;
    if (!jumped && doubt > old) return;
    this.skew = skew;
    this.doubt = doubt;
    this.madeAt = heardAt;
  }

  now(): number {
    return Date.now() + this.skew;
  }

  /** How far off this clock may be right now, in ms. */
  get within(): number {
    return this.doubt;
  }
}
