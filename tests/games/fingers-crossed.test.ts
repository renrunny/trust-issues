/** Fingers Crossed: the points and promises of each game, and what no screen may be told. */

import { describe, expect, it } from "vitest";
import meta from "@/games/fingers-crossed/meta";
import rules from "@/games/fingers-crossed/rules";
import { BUTTON, CUT, DIVE, KEPT, PRICE } from "@/games/fingers-crossed/constants";
import type { ButtonRound, ClientView, CutRound, DiveRound, GameKind, GameState, Move, PriceRound, SpeedRound } from "@/games/fingers-crossed/types";
import { joinTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

/** A show, with the state and the phones to hand. */
class Show extends TestTable {
  constructor(people = 4, seed = 1, games?: GameKind[], howto = false) {
    super(meta, rules, { people, seed, options: { howto } });
    if (games) this.s.playlist = games;
  }
  get s(): GameState {
    return this.table.state as GameState;
  }
  ids(): string[] {
    return this.s.players.filter((p) => p.role === "player" && !p.gone).map((p) => p.id);
  }
  as(id: string, move: Move, quiet = false): boolean {
    return this.move(id, move, { quiet }).ok;
  }
  phone(id: string | null): ClientView {
    return this.view(id).view as ClientView;
  }
  score(id: string): number {
    return this.s.players.find((p) => p.id === id)!.score;
  }
  waitingFor(): string[] {
    return rules.waiting(this.s);
  }
  /** Somebody who left sits down again, in their own seat. */
  back(id: string): void {
    this.people.find((p) => p.id === id)!.gone = false;
    this.table = joinTable(this.table, this.rules, id, this.ctx()).table;
  }
  /** Plays on until the show is at this step, or `stop` says so. */
  until(stop: string | ((s: GameState) => boolean)): this {
    const there = () => (typeof stop === "string" ? `${this.s.round?.kind}:${this.s.round?.step}` === stop && this.s.stage === "play" : stop(this.s));
    for (let i = 0; i < 4000 && !this.over; i++) {
      if (there()) return this;
      if (this.answer() === 0 && !this.pass()) break;
    }
    if (there()) return this;
    throw new Error(`never got to ${stop} (at ${this.step})`);
  }
  /** Turns pages until the points are up. */
  settleUp(): this {
    for (let i = 0; i < 40 && !(this.s.round?.step === "reveal" && this.s.round.applied); i++) {
      this.now += 1000;
      this.skip();
    }
    return this;
  }
  /** The host's Skip, given long enough after the step began to be meant for it. */
  onward(): this {
    this.now += 1000;
    this.skip();
    return this;
  }
  round<T>(): T {
    return this.s.round as T;
  }
}

describe("house rules", () => {
  it("gives a phone that has gone to sleep exactly nothing", () => {
    for (let seed = 1; seed <= 8; seed++) {
      // What the others choose to give them is up to the others, so Cut Me In is left out.
      const show = new Show(4, seed, ["speed", "price", "button", "identity", "dive"]);
      show.asleep.add("p1");
      show.play();
      expect(show.score("p1"), `seed ${seed}`).toBe(0);
    }
  });

  it("finishes a show in which every phone has gone to sleep", () => {
    const show = new Show(4, 3);
    for (const id of show.ids()) show.asleep.add(id);
    show.play();
    expect(show.s.players.every((p) => p.score === 0)).toBe(true);
  });

  it("ends when nobody but the host ever presses anything", () => {
    const show = new Show(4, 9, undefined, true);
    for (let i = 0; i < 400 && !show.over; i++) show.onward();
    expect(show.over).toBe(true);
  });
});

describe("Speed Lying", () => {
  it("lets four people meet everybody once", () => {
    const r = new Show(4, 1, ["speed", "cut"]).until("speed:meet").round<SpeedRound>();
    expect(r.bells).toBe(3);
    expect(new Set(r.table.flat().map((p) => [...p].sort().join())).size).toBe(6);
  });

  it("pays nobody for a card that has been struck out", () => {
    const show = new Show(4, 1, ["speed", "cut"]).until("speed:bell");
    const [a, b] = show.round<SpeedRound>().table[0][0] as [string, string];
    show.as(b, { type: "dispute", who: a, on: true });
    show.as(a, { type: "dispute", who: b, on: true });
    show.onward();
    const { points } = show.round<SpeedRound>();
    expect(points[a] ?? []).toEqual([]);
    expect(points[b] ?? []).toEqual([]);
  });
});

describe("Everyone Has a Price", () => {
  function bids(prices: (number | null)[]): Show {
    const show = new Show(prices.length, 1, ["price", "cut"]).until("price:bid");
    show.ids().forEach((id, i) => show.as(id, { type: "bid", price: prices[i] }));
    return show.onward();
  }

  it("hires the cheapest, at the second-cheapest price", () => {
    const r = bids([300, 50, 200, null]).round<PriceRound>();
    expect([r.performer, r.pay]).toEqual(["p2", 200]);
  });

  it("moves on to the next cheapest when somebody backs out", () => {
    const show = bids([300, 50, 200, null]).onward();
    show.as("p2", { type: "quit" });
    const r = show.round<PriceRound>();
    expect([r.performer, r.pay]).toEqual(["p3", 200]);
    expect(r.points.p2.reduce((n, l) => n + l.points, 0)).toBe(PRICE.backedOut);
  });

  it("carries on when nobody will do it", () => {
    const show = bids([null, null, null, null]);
    expect(show.round<PriceRound>().performer).toBeNull();
    expect(show.onward().round<PriceRound>().auction).toBe(1);
  });
});

describe("Big Red Regret", () => {
  /** p1 promises p2, p2 promises p3 and so on; then these thumbs go down. */
  function vowed(thumbs: string[]): Show {
    const show = new Show(4, 1, ["button", "cut"]).until("button:vow");
    const ids = show.ids();
    ids.forEach((id, i) => show.as(id, { type: "vow", to: ids[(i + 1) % ids.length] }));
    show.onward();
    expect(show.round<ButtonRound>().step).toBe("hold");
    for (const id of thumbs) show.as(id, { type: "press", on: true });
    return show;
  }
  /** Lets the fuse burn down by itself. */
  function bang(show: Show): Show {
    for (let i = 0; i < 20 && show.round<ButtonRound>().step === "hold"; i++) show.pass();
    return show;
  }

  it("shares the pot when nobody presses, and every promise is kept", () => {
    const show = bang(vowed([])).settleUp();
    expect(show.ids().map((id) => show.score(id))).toEqual(Array(4).fill(BUTTON.share + 2 * KEPT));
    expect(show.s.grudges).toEqual([]);
  });

  it("gives one thief everything, and the person they lied to a Grudge", () => {
    const show = bang(vowed(["p1"])).settleUp();
    expect(show.score("p1")).toBe(BUTTON.thief + KEPT);
    expect(show.s.grudges.map((g) => [g.holder, g.against])).toEqual([["p2", "p1"]]);
  });

  it("makes two thieves pay, but nobody goes below nothing", () => {
    const show = bang(vowed(["p1", "p3"])).settleUp();
    expect(show.s.round!.points.p1).toContainEqual({ label: "Pressed. So did someone else", points: BUTTON.pressed });
    expect(show.score("p1")).toBe(0);
    expect(show.score("p2")).toBe(BUTTON.spared + KEPT);
  });

  it("only counts the moment of the bang", () => {
    const show = vowed(["p1", "p2"]);
    for (const id of ["p1", "p2"]) show.as(id, { type: "press", on: false });
    expect(bang(show).s.round!.beats[0]).toMatchObject({ t: "bang", count: 0 });
  });

  it("burns for a while whatever anybody does, tells nobody how long, and goes off when the host skips", () => {
    const show = vowed(["p1", "p2", "p3", "p4"]);
    const lit = show.now;
    expect(show.view(null).clock).toBeNull();
    expect(show.view("p1").clock).toBeNull();
    show.pass();
    // The first report: somebody's thumb is down, but not whose or how many.
    expect(show.phone(null).round).toMatchObject({ step: "hold", report: { no: 1, thumb: true } });
    bang(show);
    expect(show.now - lit).toBeGreaterThanOrEqual(BUTTON.fuse[0] * 1000);
    expect(show.now - lit).toBeLessThanOrEqual(BUTTON.fuse[1] * 1000 + 100);
    expect(vowed(["p1"]).onward().s.round!.beats[0]).toMatchObject({ t: "bang", count: 1 });
  });
});

describe("Taking a Dive", () => {
  const dealt = (seed = 1) => new Show(4, seed, ["dive", "cut"]).until("dive:deal");

  function miss(choice: "straight" | "dive", accusers: number): Show {
    const show = dealt();
    const performer = show.round<DiveRound>().order[0];
    const others = show.ids().filter((id) => id !== performer);
    show.as(performer, { type: "deal", choice });
    show.as(performer, { type: "vow", to: others[0] });
    for (let i = 0; i < 5 && show.round<DiveRound>().step !== "accuse"; i++) show.onward();
    expect(show.round<DiveRound>().step).toBe("accuse");
    others.forEach((id, i) => show.as(id, { type: "accuse", dive: i < accusers }));
    return show;
  }
  const verdict = (show: Show) => show.s.round!.beats[0];

  it("pays an honest failure for every false accusation", () => {
    expect(verdict(miss("straight", 2))).toMatchObject({ t: "verdict", outcome: "framed", pay: 2 * DIVE.framed });
    expect(verdict(miss("straight", 0))).toMatchObject({ outcome: "honest", pay: 0 });
  });

  it("pays for a dive that fools the room, and fines one that doesn't", () => {
    expect(verdict(miss("dive", 1))).toMatchObject({ outcome: "gotAway", pay: DIVE.gotAway });
    const caught = miss("dive", 2);
    expect(verdict(caught)).toMatchObject({ outcome: "caught", pay: DIVE.caught });
    expect(caught.s.grudges).toHaveLength(1);
  });

  it("clears the table for a new challenge, so that nobody has bet on something they never read", () => {
    const show = dealt();
    const { order, challenge } = show.round<DiveRound>();
    const [performer, bettor] = [order[0], show.ids().find((id) => id !== order[0])!];
    const was = show.step;
    show.as(bettor, { type: "bet", make: true });
    show.as(performer, { type: "reroll" });
    expect(show.round<DiveRound>().challenge.text).not.toBe(challenge.text);
    expect(show.step).not.toBe(was);
    expect(show.move(bettor, { type: "bet", make: true }, { step: was, quiet: true })).toMatchObject({ ok: false, code: "stale" });
    expect(show.waitingFor()).toContain(bettor);
  });
});

describe("Cut Me In", () => {
  function offer(): { show: Show; driver: string; others: string[] } {
    const show = new Show(4, 1, ["speed", "cut"]).until("cut:offer");
    const { driver } = show.round<CutRound>();
    return { show, driver, others: show.ids().filter((id) => id !== driver) };
  }

  it("puts last place behind the wheel", () => {
    const { show, driver } = offer();
    expect(show.score(driver)).toBe(Math.min(...show.ids().map((id) => show.score(id))));
  });

  it("pays out a deal that passes, and never more than there is", () => {
    const { show, driver, others } = offer();
    const pot = 4 * CUT.perPlayer;
    const before = show.ids().reduce((n, id) => n + show.score(id), 0);
    show.as(driver, { type: "cut", cuts: { [others[0]]: pot, [others[1]]: 25 } }, true);
    expect(Object.values(show.round<CutRound>().cuts).reduce((n, x) => n + x, 0)).toBeLessThanOrEqual(pot);
    show.as(driver, { type: "cut", cuts: { [others[0]]: 600, [others[1]]: 600, [others[2]]: 0 } });
    show.as(driver, { type: "ready" });
    others.forEach((id, i) => show.as(id, { type: "vote", yes: i < 2 }));
    show.settleUp();
    expect(show.ids().reduce((n, id) => n + show.score(id), 0) - before).toBe(pot);
  });

  it("burns a quarter each time, then the lot", () => {
    const { show } = offer();
    const pots: number[] = [];
    for (let deal = 0; deal < CUT.deals; deal++) {
      pots.push(show.round<CutRound>().pot);
      // Nobody votes, and not voting is a no.
      show.onward().onward();
      if (deal + 1 < CUT.deals) show.onward();
    }
    expect(pots).toEqual([2000, 1500, 1125]);
    expect(show.s.round!.beats.map((b) => b.t)).toEqual(["count", "ashes", "scores"]);
  });
});

describe("Grudges", () => {
  it("can be set from the title card, and only the one who holds it knows", () => {
    const show = new Show(4, 1, ["button", "price", "cut"]).until("button:vow");
    const ids = show.ids();
    ids.forEach((id, i) => show.as(id, { type: "vow", to: ids[(i + 1) % 4] }));
    show.onward();
    show.as("p1", { type: "press", on: true });
    show.onward().settleUp();
    for (let i = 0; i < 10 && show.s.stage !== "intro"; i++) show.onward();
    const [grudge] = show.phone("p2").me.grudges;
    expect(grudge).toMatchObject({ against: "p1", armed: false });
    expect(show.as("p3", { type: "grudge", id: grudge.id, on: true }, true)).toBe(false);
    show.as("p2", { type: "grudge", id: grudge.id, on: true });
    expect(show.phone("p2").me.grudges[0].armed).toBe(true);
    for (const id of [null, "p1", "p3"]) expect(JSON.stringify(show.phone(id))).not.toContain('"armed"');
  });

  it("take half of what the other one wins in the game they are set for, and are then gone", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const show = new Show(4, seed);
      let checked = 0;
      while (!show.over) {
        const beat = show.s.round?.step === "reveal" ? show.s.round.beats.at(-1) : undefined;
        for (const hit of beat?.t === "scores" ? beat.grudges : []) {
          if (beat?.t !== "scores") continue;
          checked++;
          const won = beat.deltas[hit.against].lines.filter((l) => !l.label.includes("a Grudge")).reduce((n, l) => n + l.points, 0);
          expect(hit.points).toBeLessThanOrEqual(won / 2);
          expect(beat.deltas[hit.holder].lines.some((l) => l.label === "Took with a Grudge")).toBe(true);
        }
        if (show.answer() === 0 && !show.pass()) throw new Error(`stuck at ${show.step}`);
      }
      if (checked) return;
    }
    throw new Error("no Grudge went off in thirty shows");
  });
});

describe("coming and going", () => {
  it("lets somebody who comes in halfway play from the next game, with the lowest score so far", () => {
    const show = new Show(4, 2).until("price:bid");
    show.arrive("p9");
    const late = () => show.s.players.find((p) => p.id === "p9")!;
    expect(late().score).toBe(Math.min(...["p1", "p2", "p3", "p4"].map((id) => show.score(id))));
    expect(show.s.round!.participants).not.toContain("p9");
    show.until("button:vow");
    expect(show.s.round!.participants).toContain("p9");
  });

  it("has somebody who comes in for the palms watch, and counts them last", () => {
    const show = new Show(4, 2).until((s) => s.stage === "finale");
    show.arrive("p9");
    expect(show.phone("p9").players.find((p) => p.id === "p9")).toMatchObject({ role: "audience" });
    show.play();
    expect(show.table.results!.places.find((p) => p.id === "p9")!.place).toBe(5);
  });

  it("keeps the seat, the points and the Grudges of somebody who leaves and returns", () => {
    const show = new Show(4, 4).until("button:vow");
    const had = show.score("p2");
    show.leave("p2");
    expect(show.ids()).not.toContain("p2");
    show.back("p2");
    expect(show.s.players.filter((x) => x.id === "p2")).toHaveLength(1);
    expect(show.score("p2")).toBe(had);
    show.play();
  });

  it("goes on when whoever has the stage walks out", () => {
    const show = new Show(4, 1, ["dive", "cut"]).until("dive:act");
    show.leave(show.round<DiveRound>().order[0]);
    show.play();
  });
});

/** Everything the TV and each phone are told at this moment, held against what is still a secret. */
function assertNoLeaks(show: Show, seen: Set<string>): void {
  const s = show.s;
  const r = s.round;
  for (const me of [null, ...show.ids()]) {
    const wire = show.view(me);
    const view = wire.view as ClientView;
    const json = JSON.stringify(wire);
    const at = `${me ?? "TV"} @ ${s.stage}/${r?.kind ?? "-"}/${r?.step ?? "-"}/${s.beat}`;
    seen.add(`${s.stage}/${r?.kind ?? "-"}/${r?.step ?? "-"}`);

    expect(json, at).not.toContain('"decks"');
    // Somebody else's Grudges are a number and nothing more.
    for (const p of view.players) expect(typeof p.grudges, at).toBe("number");
    if (!me) expect(view.me.grudges, at).toEqual([]);

    const v = view.round;
    if (!r || !v || s.stage !== "play") continue;
    if (!me) expect(v.my, at).toBeUndefined();
    if (r.step !== "reveal") expect(v.beats, at).toEqual([]);
    else expect(v.beats, at).toHaveLength(s.beat + 1);

    if (r.kind === "speed" && v.kind === "speed" && r.step !== "bell") {
      // An order is on one phone only.
      expect(v.my?.results, at).toBeUndefined();
      expect(v.my?.own, at).toBeUndefined();
      if (v.my?.card) expect(v.my.card.text, at).toBe(r.cards[me!].question.text);
      for (const [id, card] of Object.entries(r.cards)) if (id !== me && r.step !== "reveal") expect(json, at).not.toContain(JSON.stringify(card.question.text));
    }
    if (r.kind === "price" && v.kind === "price" && r.step === "bid") {
      expect(v.performer, at).toBeNull();
      expect(json, at).not.toContain('"bids"');
      expect(json, at).not.toContain('"guesses"');
    }
    if (r.kind === "button" && r.step === "hold") {
      // Nobody is told how long the fuse is, or whose thumb is where.
      expect([wire.clock, wire.wake, wire.fuse], at).toEqual([null, null, true]);
      expect(json, at).not.toContain(String(show.table.clock!.at));
      expect(v.done, at).toEqual([]);
      // Your own thumb is yours to know about.
      if (me) expect(v.my, at).toEqual({ vow: r.vows[me], pressed: !!r.pressed[me], touched: r.touched.includes(me) });
      else expect(json, at).not.toContain('"touched"');
      expect(wire.seats.every((x) => x.waiting), at).toBe(true);
    }
    if (r.kind === "identity") {
      expect(json, at).not.toContain('"roles"');
      if (me && v.kind === "identity") expect(v.my?.as, at).toBe(r.roles[me]);
    }
    if (r.kind === "dive" && v.kind === "dive" && r.step !== "reveal" && me !== v.performer) {
      expect(json, at).not.toContain('"choice"');
      expect(json, at).not.toContain('"bets"');
    }
    if (r.kind === "cut" && r.step === "vote") expect(json, at).not.toContain('"votes"');

    // A new Grudge gives the verdict away, so it waits for the hand.
    if (r.step === "reveal") {
      const shown = r.beats.findIndex((b) => b.t === "hands" || b.t === "count");
      const beat = r.beats[shown];
      if ((beat?.t === "hands" || beat?.t === "count") && s.beat <= shown)
        for (const { holder, against } of beat.grudges) {
          const older = s.grudges.filter((g) => g.holder === holder && !(g.against === against && g.game === s.index)).length;
          expect(view.players.find((p) => p.id === holder)!.grudges, at).toBeLessThanOrEqual(older);
        }
    }
  }
}

describe("what a screen is told", () => {
  it.each([3, 4, 8])("never holds a secret, at any step of a show for %i", (n) => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 4; seed++) {
      const show = new Show(n, seed);
      while (!show.over) {
        assertNoLeaks(show, seen);
        if (show.answer() === 0 && !show.pass()) throw new Error(`stuck at ${show.step}`);
      }
      assertNoLeaks(show, seen);
    }
    for (const step of ["play/speed/first", "play/price/perform", "play/button/hold", "play/identity/match", "play/dive/accuse", "play/cut/vote"]) expect([...seen]).toContain(step);
  });
});
