/**
 * Hot Goods, Hide and Sneak and White Lie Elephant, choosing a character, and
 * the how-tos that play before a game that is new to somebody.
 */

import { describe, expect, it } from "vitest";
import { AVATAR_COUNT, HIDE, HOT, POINTS, TIMERS } from "@/game/constants";
import { hotTargets, joinRoom, newTo } from "@/game/engine";
import { hotPay } from "@/game/scoring";
import type { GiftRound, HideRound, HotRound, RoundKind } from "@/game/types";
import { buildView } from "@/game/view";
import { as, HOST, Sim } from "./sim";

function at(kind: RoundKind, players = 5, seed = 3): Sim {
  const sim = new Sim(players, { seed });
  sim.openOnly(kind);
  return sim;
}
const deltaOf = (sim: Sim, id: string) => sim.state.round!.deltas![id];

/* ------------------------------------------------------------------ */

describe("Hot Goods", () => {
  const round = (sim: Sim) => sim.state.round as HotRound;
  const toss = (sim: Sim, target: string, pass = round(sim).passes) => sim.try(as(round(sim).holder!), { type: "throw", seq: sim.state.seq, pass, target });

  it("hands someone a parcel with a secret fuse of a sensible length", () => {
    const sim = at("hot");
    expect(sim.ids()).toContain(round(sim).holder);
    const fuse = (sim.state.deadline! - sim.now) / 1000;
    expect(fuse).toBeGreaterThanOrEqual(HOT.fuses[0][0]);
    expect(fuse).toBeLessThanOrEqual(HOT.fuses[0][1]);
  });

  it("pays by the second, and more the longer it has been ticking", () => {
    expect(hotPay(4, 5000, 8000)).toBeGreaterThan(hotPay(4, 0, 3000));
    expect(hotPay(8, 0, 3000)).toBeCloseTo(2 * hotPay(4, 0, 3000));
    expect(hotPay(4, 3000, 3000)).toBe(0);

    const sim = at("hot");
    const first = round(sim).holder!;
    const target = hotTargets(sim.state, round(sim))[0];
    sim.wait(3000);
    toss(sim, target);
    expect(round(sim).earned[first]).toBeCloseTo(hotPay(5, 0, 3000));
    expect(round(sim).holder).toBe(target);
  });

  it("doesn't let it be thrown straight back", () => {
    const sim = at("hot");
    const first = round(sim).holder!;
    toss(sim, hotTargets(sim.state, round(sim))[0]);
    expect(hotTargets(sim.state, round(sim))).not.toContain(first);
    expect(toss(sim, first).ok).toBe(false);
  });

  it("ignores throws from anyone who isn't holding it, and repeats of the same throw", () => {
    const sim = at("hot");
    const { holder, passes } = round(sim);
    const [a, b] = hotTargets(sim.state, round(sim));
    expect(sim.try(as(a), { type: "throw", seq: sim.state.seq, pass: 0, target: holder! }).ok).toBe(false);
    expect(toss(sim, a, passes).ok).toBe(true);
    // The first phone's request arrives twice.
    expect(sim.try(as(holder!), { type: "throw", seq: sim.state.seq, pass: passes, target: b }).ok).toBe(false);
    expect(round(sim).holder).toBe(a);
    expect(round(sim).passes).toBe(1);
  });

  it("only offers people whose phones are awake", () => {
    const sim = at("hot");
    const [quiet] = hotTargets(sim.state, round(sim));
    sim.asleep.add(quiet);
    expect(toss(sim, quiet).ok).toBe(false);
    const seen = buildView(sim.state, { kind: "player", id: round(sim).holder! }, { version: 1, now: sim.now, presence: { ...sim.allPresent(), [quiet]: 0 } });
    expect(seen.round?.kind === "hot" && seen.round.my?.targets).not.toContain(quiet);
  });

  it("takes everything the parcel paid from whoever is holding it at the bang", () => {
    const sim = at("hot");
    const victim = round(sim).holder!;
    sim.timeout();
    const boom = round(sim).beats[0];
    expect(boom).toMatchObject({ t: "hotBoom", victim, over: false, lot: 0 });
    expect(boom.t === "hotBoom" && boom.lost).toBeGreaterThan(50);
    // A second parcel, starting with somebody who has made as little as anyone.
    sim.next();
    expect(round(sim)).toMatchObject({ step: "hold", lot: 1, passes: 0, burned: 0 });
    const second = round(sim).holder!;
    const catcher = hotTargets(sim.state, round(sim))[0];
    sim.wait(5000);
    toss(sim, catcher);
    sim.timeout();
    expect(round(sim).beats.at(-1)?.t).toBe("scores");
    sim.next();
    const earned = Math.round(hotPay(5, 0, 5000) / 10) * 10;
    const mult = round(sim).mult;
    if (second !== victim) expect(deltaOf(sim, second).total).toBe(earned * mult);
    if (catcher !== victim) expect(deltaOf(sim, catcher).total).toBe(-HOT.blast * mult);
    expect(sim.state.players.every((p) => p.score >= 0)).toBe(true);
  });

  it("stops the clock and the pay while paused, and gives no hint of how long is left", () => {
    const sim = at("hot");
    const holder = round(sim).holder!;
    sim.wait(4000);
    sim.host({ type: "pause", seq: sim.state.seq });
    const left = sim.state.pausedLeft!;
    sim.wait(60_000);
    expect(toss(sim, hotTargets(sim.state, round(sim))[0]).ok).toBe(false);
    const view = buildView(sim.state, HOST, { version: 1, now: sim.now, presence: sim.allPresent() });
    expect(view.pausedLeft).toBe(0);
    expect(view.deadline).toBeNull();
    expect(JSON.stringify(view)).not.toContain(String(left));
    sim.host({ type: "resume", seq: sim.state.seq });
    sim.wait(1000);
    toss(sim, hotTargets(sim.state, round(sim))[0]);
    expect(round(sim).earned[holder]).toBeCloseTo(hotPay(5, 0, 5000));
  });

  it("can't be made longer by the host", () => {
    const sim = at("hot");
    const before = sim.state.deadline;
    sim.host({ type: "extend", seq: sim.state.seq });
    expect(sim.state.deadline).toBe(before);
  });

  it("tells a phone that asks nothing about how much time is left", () => {
    const sim = at("hot");
    const early = sim.try(as("p1"), { type: "tick", seq: sim.state.seq });
    expect(early).toMatchObject({ ok: true, changed: false });
  });

  it("moves the parcel on if whoever is holding it leaves", () => {
    const sim = at("hot");
    const holder = round(sim).holder!;
    sim.host({ type: "kick", pid: holder });
    expect(round(sim).holder).not.toBe(holder);
    expect(sim.ids()).toContain(round(sim).holder);
  });
});

/* ------------------------------------------------------------------ */

describe("Hide and Sneak", () => {
  const round = (sim: Sim) => sim.state.round as HideRound;

  it("opens the most suspected places, least suspected of those first", () => {
    const sim = at("hide", 6);
    // Everyone hides in 0 to 5 in turn and says so. Four search 0, one 1, one 2.
    sim.answerAll((_, i) => ({ at: i, say: i }));
    sim.answerAll((_, i) => ({ spot: [1, 0, 0, 0, 0, 2][i] }));
    const searches = round(sim).beats.filter((b) => b.t === "hideSearch");
    expect(searches.length).toBe(HIDE.searches.big);
    const seekers = searches.map((b) => (b.t === "hideSearch" ? b.seekers.length : 0));
    expect(seekers).toEqual([1, 1, 4]);
    const last = searches.at(-1)!;
    expect(last.t === "hideSearch" && last.spot).toBe(0);
    expect(last.t === "hideSearch" && last.found).toEqual(["p1"]);
  });

  it("pays double for telling the truth and getting away with it", () => {
    const sim = at("hide", 4);
    // p1 tells the truth, p2 lies, both survive; everyone looks elsewhere.
    sim.answerAll((_, i) => ({ at: [0, 1, 4, 5][i], say: [0, 3, 4, 5][i] }));
    sim.answerAll((_, i) => ({ spot: [3, 5, 3, 3][i] }));
    const mult = round(sim).mult;
    expect(deltaOf(sim, "p1").total).toBe((POINTS.hideSafe + POINTS.hideHonest) * mult);
    // p2 also sent three people to an empty cupboard, and found p4 in the laundry.
    expect(deltaOf(sim, "p2").total).toBe((POINTS.hideSafe + 3 * POINTS.hideDecoy + POINTS.hideFind) * mult);
    expect(deltaOf(sim, "p4").total).toBe(0);
  });

  it("won't let you search the place you are standing in", () => {
    const sim = at("hide", 4);
    sim.answerAll((_, i) => ({ at: i, say: i }));
    expect(sim.try(as("p2"), { type: "seek", seq: sim.state.seq, spot: 1 }).ok).toBe(false);
    expect(sim.try(as("p2"), { type: "seek", seq: sim.state.seq, spot: 0 }).ok).toBe(true);
  });

  it("gives nothing to people who never hid", () => {
    const sim = at("hide", 4);
    sim.do(as("p1"), { type: "hide", seq: sim.state.seq, at: 2, say: 3 });
    sim.timeout();
    sim.timeout();
    const safe = round(sim).beats.find((b) => b.t === "hideSafe");
    expect(safe).toMatchObject({ safe: [{ id: "p1", at: 2 }], exposed: ["p2", "p3", "p4"] });
    for (const id of ["p2", "p3", "p4"]) expect(deltaOf(sim, id).total).toBe(0);
  });

  it("keeps the first answer when a phone sends another", () => {
    const sim = at("hide", 4);
    const seq = sim.state.seq;
    sim.do(as("p1"), { type: "hide", seq, at: 2, say: 3 });
    expect(sim.try(as("p1"), { type: "hide", seq, at: 5, say: 5 })).toMatchObject({ ok: true, changed: false });
    expect(round(sim).hides.p1).toBe(2);
  });
});

/* ------------------------------------------------------------------ */

describe("White Lie Elephant", () => {
  const round = (sim: Sim) => sim.state.round as GiftRound;

  it("deals everybody one box, some good and some bad, and different things to say", () => {
    for (let n = 3; n <= 10; n++) {
      for (let seed = 1; seed <= 12; seed++) {
        const r = round(at("gift", n, seed));
        const boxes = Object.values(r.gifts);
        expect(boxes.length).toBe(n);
        const good = boxes.filter((b) => b.good).length;
        expect(good).toBeGreaterThan(0);
        expect(good).toBeLessThan(n);
        expect(new Set(boxes.map((b) => b.id)).size).toBe(n);
        const lines = Object.values(r.lines).flat();
        expect(new Set(lines).size).toBe(lines.length);
        for (const l of Object.values(r.lines)) expect(l.length).toBeGreaterThan(0);
      }
    }
  });

  it("never pays anyone who sat it out, whatever was in their box", () => {
    for (let seed = 1; seed <= 20; seed++) {
      // Nobody does anything at all.
      const idle = at("gift", 4, seed);
      idle.timeout();
      idle.timeout();
      for (const id of idle.ids()) expect(deltaOf(idle, id).total).toBeLessThanOrEqual(0);

      // One player takes nothing while the others all want that player's box.
      const sim = at("gift", 4, seed);
      const [lazy, other] = round(sim).participants;
      sim.answerAll();
      for (const id of round(sim).participants) {
        if (id !== lazy) sim.do(as(id), { type: "take", seq: sim.state.seq, target: lazy });
      }
      sim.timeout();
      expect(deltaOf(sim, lazy).total).toBe(0);
      expect(deltaOf(sim, other).total).not.toBe(0);
    }
  });

  it("pays whoever ends up with treasure, and whoever palms off junk", () => {
    const sim = at("gift", 4);
    const r = round(sim);
    const good = r.participants.find((id) => r.gifts[id].good)!;
    const bad = r.participants.find((id) => !r.gifts[id].good)!;
    sim.answerAll();
    // Everyone takes the junk, except its owner, who takes the treasure.
    sim.answerAll((id) => ({ target: id === bad ? good : bad }));
    const mult = round(sim).mult;
    expect(deltaOf(sim, bad).total).toBe((POINTS.giftGood + 3 * POINTS.giftSold) * mult);
    expect(deltaOf(sim, good).parts.some((p) => p.pts === -POINTS.giftJunk * mult)).toBe(true);
    const best = round(sim).beats.find((b) => b.t === "giftBest");
    expect(best).toMatchObject({ from: bad, pitch: `Pitch from ${bad}` });
  });

  it("leaves an untouched box with its owner", () => {
    const sim = at("gift", 4);
    const r = round(sim);
    const good = r.participants.find((id) => r.gifts[id].good)!;
    const others = r.participants.filter((id) => id !== good);
    sim.answerAll();
    sim.answerAll((id) => ({ target: id === others[0] ? others[1] : others[0] }));
    expect(deltaOf(sim, good).parts).toContainEqual(expect.objectContaining({ pts: POINTS.giftGood * round(sim).mult }));
  });

  it("refuses your own box", () => {
    const sim = at("gift", 4);
    sim.answerAll();
    expect(sim.try(as("p1"), { type: "take", seq: sim.state.seq, target: "p1" }).ok).toBe(false);
  });
});

/* ------------------------------------------------------------------ */

describe("choosing a character", () => {
  it("has thirty-two, and gives you the one you ask for", () => {
    expect(AVATAR_COUNT).toBe(32);
    const sim = new Sim(3);
    const free = Array.from({ length: AVATAR_COUNT }, (_, i) => i).find((i) => sim.state.players.every((p) => p.avatar !== i))!;
    sim.do(as("p1"), { type: "avatar", index: free });
    expect(sim.state.players[0].avatar).toBe(free);
  });

  it("never lets two people be the same one", () => {
    const sim = new Sim(3);
    const theirs = sim.state.players[1].avatar;
    const res = sim.try(as("p1"), { type: "avatar", index: theirs });
    expect(res).toMatchObject({ ok: false, message: "Someone got there first. Pick another." });
    expect(new Set(sim.state.players.map((p) => p.avatar)).size).toBe(3);
  });

  it("gives a returning phone the character it had last time, if it is still free", () => {
    const sim = new Sim(1);
    const wanted = (sim.state.players[0].avatar + 5) % AVATAR_COUNT;
    const join = (name: string) => {
      const res = joinRoom(sim.state, { name, tokenHash: name, now: sim.now, presence: sim.allPresent(), avatar: wanted });
      if (!res.ok) throw new Error(res.message);
      sim.state = res.state;
      return sim.state.players.at(-1)!.avatar;
    };
    expect(join("First")).toBe(wanted);
    expect(join("Second")).not.toBe(wanted);
  });
});

/* ------------------------------------------------------------------ */

describe("how-tos", () => {
  it("plays one before a game that is new to somebody, and not again in the same show", () => {
    const sim = new Sim(4, { settings: { prophecy: false, styles: ["sort"] } });
    sim.toFirstIntro();
    expect(newTo(sim.state, "sort").length).toBe(4);
    expect(sim.state.deadline).toBe(sim.now + TIMERS.introFirst * 1000);
    sim.playUpTo(1);
    // The same game again straight away needs even less of an introduction.
    expect(sim.state.deadline).toBe(sim.now + TIMERS.introAgain * 1000);
    expect(buildView(sim.state, HOST, { version: 1, now: sim.now, presence: {} }).intro).toMatchObject({ first: false, newTo: [], run: { no: 2 } });
  });

  it("plays only for people who haven't had it, and says who they are", () => {
    const sim = new Sim(4, { settings: { prophecy: false, styles: ["sort"] } });
    for (const id of ["p1", "p2", "p3"]) sim.do(as(id), { type: "howto", knows: ["show", "sort"] });
    sim.toFirstIntro();
    const view = buildView(sim.state, HOST, { version: 1, now: sim.now, presence: {} });
    expect(view.intro).toMatchObject({ first: true, newTo: ["p4"], key: "sort" });
  });

  it("goes straight to the games when everybody knows everything", () => {
    const sim = new Sim(3, { settings: { prophecy: false, styles: ["sort"] } });
    for (const id of sim.ids()) sim.do(as(id), { type: "howto", knows: ["show", "sort"] });
    sim.start();
    expect(sim.state.stage).toBe("intro");
    expect(sim.state.deadline).toBe(sim.now + TIMERS.introAuto * 1000);
  });

  it("ends early once everyone it is for says they've got it", () => {
    const sim = new Sim(3, { settings: { prophecy: false, styles: ["sort"] } });
    sim.do(as("p3"), { type: "howto", knows: ["sort"] });
    sim.toFirstIntro();
    const seq = sim.state.seq;
    sim.do(as("p1"), { type: "gotit", seq });
    expect(sim.state.stage).toBe("intro");
    // Someone who knows it already has no vote on when the others are done.
    sim.do(as("p3"), { type: "gotit", seq });
    expect(sim.state.stage).toBe("intro");
    sim.do(as("p2"), { type: "gotit", seq });
    expect(sim.state.stage).toBe("play");
    // Sent twice, or late: nothing happens.
    expect(sim.try(as("p2"), { type: "gotit", seq })).toMatchObject({ ok: true, changed: false });
  });

  it("doesn't wait for a phone that has gone to sleep", () => {
    const sim = new Sim(3, { settings: { prophecy: false, styles: ["sort"] } });
    sim.toFirstIntro();
    sim.asleep.add("p3");
    const seq = sim.state.seq;
    sim.do(as("p1"), { type: "gotit", seq });
    sim.do(as("p2"), { type: "gotit", seq });
    expect(sim.state.stage).toBe("play");
  });

  it("can be turned off by a player for themselves and by the host for everyone", () => {
    const sim = new Sim(3, { settings: { prophecy: false, styles: ["sort"] } });
    for (const id of ["p1", "p2"]) sim.do(as(id), { type: "howto", want: false });
    sim.toFirstIntro();
    expect(newTo(sim.state, "sort")).toEqual(["p3"]);
    // Opting out while it is on ends it, if nobody else needs it.
    sim.do(as("p3"), { type: "howto", want: false });
    expect(sim.state.stage).toBe("play");

    const quiet = new Sim(3, { settings: { prophecy: false, howto: false, styles: ["sort"] } });
    quiet.start();
    expect(quiet.state.stage).toBe("intro");
    expect(newTo(quiet.state, "sort")).toEqual([]);
  });

  it("explains each kind of dilemma separately", () => {
    const sim = new Sim(4, { settings: { prophecy: false, styles: ["dilemma"] } });
    sim.toFirstIntro();
    const first = sim.state.playlist[0];
    if (first.kind !== "dilemma") throw new Error("expected a dilemma");
    sim.playRound();
    expect(sim.state.introsSeen).toContain(`dilemma:${first.sub}`);
    expect(newTo(sim.state, first.sub === "pot" ? "dilemma:rob" : "dilemma:pot").length).toBe(4);
  });

  it("remembers in the lobby what the last show explained", () => {
    const sim = new Sim(3, { settings: { prophecy: false, length: "short", styles: ["sort"] } });
    sim.playToEnd();
    sim.host({ type: "again" });
    sim.start();
    expect(sim.state.stage).toBe("intro");
    expect(newTo(sim.state, "sort")).toEqual([]);
  });
});
