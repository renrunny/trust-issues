/** Woodpecker: the scoring, the awkward moments, the songs, and whether anybody can win. */

import { describe, expect, it } from "vitest";
import { pickOne, seededRng, type Rng } from "@/game/rng";
import { hear, knockLike } from "@/games/woodpecker/bot";
import * as E from "@/games/woodpecker/engine";
import * as I from "@/games/woodpecker/instead";
import { INSTRUMENTS, VOICE_IDS } from "@/games/woodpecker/instruments";
import * as L from "@/games/woodpecker/lines";
import meta from "@/games/woodpecker/meta";
import rules, { lastTimes, type Move, type State, type View } from "@/games/woodpecker/rules";
import { places, wordsOf } from "@/games/woodpecker/stage";
import * as T from "@/games/woodpecker/timing";
import { TUNE, TUNES } from "@/games/woodpecker/tunes";
import { isRefusal, type Table } from "@/hub/contract";
import { ems } from "@/hub/kit";
import { extendTable, returnTable } from "@/hub/table";
import { TestTable } from "../hub/harness";

const table = (people = 4, seed = 1, options = {}) => new TestTable(meta, rules, { people, seed, options });
const state = (t: TestTable) => t.table.state as State;
const see = (t: TestTable, me: string | null = null) => t.view(me).view as View;
const ids = (t: TestTable) => t.people.filter((p) => !p.gone).map((p) => p.id);
const performer = (t: TestTable) => see(t).performer!;
const others = (t: TestTable) => ids(t).filter((id) => id !== see(t).performer);
const truth = (t: TestTable) => (see(t).performer ? state(t).songs[performer(t)] : state(t).last[state(t).turn - state(t).order.length]);
const wrong = (t: TestTable) => state(t).board.find((id) => id !== truth(t))!;

/** Lets the clock run until the game gets to this phase (and pass). */
function until(t: TestTable, phase: State["phase"], pass?: 1 | 2) {
  for (let i = 0; i < 200; i++) {
    if (state(t).phase === phase && (pass === undefined || state(t).pass === pass)) return;
    if (!t.pass()) break;
  }
  throw new Error(`never got to ${phase} (at ${t.step})`);
}

/** Instruments and songs, and on to the first turn. */
function toLive(t: TestTable, songs: Record<string, string> = {}) {
  for (const [i, id] of ids(t).entries()) t.move(id, { type: "voice", voice: VOICE_IDS[i % VOICE_IDS.length] });
  until(t, "song");
  for (const id of ids(t)) t.move(id, { type: "song", song: songs[id] ?? state(t).offers[id][0] });
  until(t, "live", 1);
}

const tap = (t: TestTable) => t.move(performer(t), { type: "taps", at: see(t, performer(t)).me!.act!.at });
const guess = (t: TestTable, who: string, right = true) => t.move(who, { type: "guess", title: right ? truth(t) : wrong(t) });

/** One whole turn: these hear the knocks, those need the notes, and everybody else is wrong twice. */
function turn(t: TestTable, knocks: string[], notes: string[] = []) {
  until(t, "live", 1);
  tap(t);
  for (const id of others(t)) guess(t, id, knocks.includes(id));
  until(t, "count");
  t.pass();
  // The title comes before the taps: once everybody has it, the turn is over.
  for (const id of others(t).filter((x) => !knocks.includes(x))) if (notes.includes(id)) guess(t, id);
  tap(t);
  until(t, "reveal");
  return see(t).reveal!;
}

describe("a turn", () => {
  it("gets from the first screen to the first notes within a minute", () => {
    const t = table(4);
    const from = t.now;
    toLive(t);
    t.now += 7000;
    tap(t);
    until(t, "live", 2);
    // Nobody hurried and one person never even chose a title: the notes begin within the minute, give or take a breath.
    expect((t.now - from) / 1000).toBeLessThan(62);
  });

  it("pays 3 for the knocks and 1 for the notes, to the listener and to the performer", () => {
    const t = table(4);
    toLive(t);
    const by = performer(t);
    const [a, b, c] = others(t);
    const r = turn(t, [a], [b]);
    expect(r.knocks).toEqual([a]);
    expect(r.needed).toEqual([b]);
    expect(r.never).toEqual([c]);
    expect(r.points).toEqual({ [by]: 4, [a]: 3, [b]: 1, [c]: 0 });
    expect(Object.keys(r.instead).sort()).toEqual([b, c].sort());
    expect(r.inTime).toBe(100);
    // Paid once, when the page turns.
    expect(state(t).scores[a]).toBe(0);
    t.pass();
    expect(state(t).scores).toEqual({ [by]: 4, [a]: 3, [b]: 1, [c]: 0 });
  });

  it("skips the second pass's playback when everybody has it, and plays the tune under the reveal", () => {
    const t = table(4);
    toLive(t);
    tap(t);
    for (const id of others(t)) guess(t, id);
    until(t, "live", 2);
    expect(see(t).count).toEqual({ heard: others(t), of: 3, said: null, stand: false });
    tap(t);
    // Nobody has anything left to answer, so there is nothing to wait for.
    expect(state(t).phase).toBe("reveal");
    expect(see(t).reveal!.play).toMatchObject({ stand: false, taps: state(t).taps });
    expect(see(t).reveal!.points[performer(t)]).toBe(9);
  });

  it("asks the performer for a number, shows it and pays nothing for it", () => {
    const t = table(4);
    toLive(t);
    const by = performer(t);
    expect(see(t, by).me!.ask).toBeUndefined();
    tap(t);
    expect(see(t, by).me!.ask).toBe(3);
    t.move(by, { type: "say", n: 9 });
    expect(see(t, by).me!.said).toBe(3);
    // Nobody else may know the number before the count, but that there is one is no secret.
    expect(JSON.stringify(see(t, others(t)[0]))).not.toContain('"said"');
    expect(see(t).in).toContain(by);
    for (const id of others(t)) guess(t, id, false);
    until(t, "count");
    expect(see(t).count).toEqual({ heard: [], of: 3, said: 3, stand: false });
    until(t, "reveal");
    expect(see(t).reveal!.said).toBe(3);
    expect(Object.values(see(t).reveal!.points)).toEqual([0, 0, 0, 0]);
  });

  it("doubles in the last round and doubles again for the last song", () => {
    expect([0, 1].map((i) => lastTimes(4, i))).toEqual([2, 4]);
    expect([0, 1].map((i) => lastTimes(5, i))).toEqual([2, 4]);
    expect([0, 1].map((i) => lastTimes(6, i))).toEqual([3, 6]);
    const t = table(4);
    // Nobody performs, so that everybody comes to the last round with nothing.
    toLive(t);
    until(t, "last");
    const before = { ...state(t).scores };
    const paid: number[][] = [];
    for (let n = 1; n <= T.LAST_SONGS; n++) {
      until(t, "relay", 1);
      expect(see(t).last).toEqual({ n, of: 2 });
      expect(see(t).performer).toBeNull();
      const [a, b, c, d] = ids(t);
      guess(t, a);
      for (const id of [b, c, d]) guess(t, id, false);
      until(t, "relay", 2);
      guess(t, b);
      until(t, "reveal");
      paid.push([a, b, c].map((id) => see(t).reveal!.points[id]));
      t.pass();
    }
    expect(paid).toEqual([
      [6, 2, 0],
      [12, 4, 0],
    ]);
    expect(t.over).toBe(true);
    expect(state(t).scores.p1).toBe(before.p1 + 18);
    expect(t.table.results!.places[0].id).toBe("p1");
    expect(t.table.results!.headline).toBe(`Ana can hear it. ${before.p1 + 18} points`);
  });
});

describe("what each screen may know", () => {
  it("keeps the song from everybody but the performer until the reveal", () => {
    const t = table(4);
    toLive(t);
    const by = performer(t);
    const title = TUNE[truth(t)].title;
    const notes = E.notesOf(TUNE[truth(t)]).map((n) => n.note);
    const seen = (me: string | null) => JSON.stringify(see(t, me));
    expect(see(t, by).me!.act!.title).toBe(title);
    const check = () => {
      expect(see(t, by).board).toBeUndefined();
      for (const me of [null, ...others(t)]) {
        const v = see(t, me);
        expect(v.reveal).toBeUndefined();
        expect(v.me?.act).toBeUndefined();
        expect(seen(me)).not.toContain('"song"');
        expect(seen(me)).not.toContain('"syllables"');
        if (state(t).pass === 1) for (const word of ['"notes":[', '"note":', '"tune"']) expect(seen(me)).not.toContain(word);
        // The title is one of twelve or it isn't there at all.
        if (seen(me).includes(title)) expect(v.board).toHaveLength(E.BOARD);
      }
    };
    check();
    // The TV can't be tapped, so it only puts the titles up once it has something to play.
    expect(see(t).board).toBeUndefined();
    expect(see(t, others(t)[0]).board).toHaveLength(E.BOARD);
    tap(t);
    check();
    expect(see(t).board).toHaveLength(E.BOARD);
    for (const id of others(t)) guess(t, id, false);
    until(t, "count");
    check();
    until(t, "live", 2);
    check();
    tap(t);
    check();
    expect(see(t).play!.tune!.map((n) => n.note)).toEqual(notes);
    until(t, "reveal");
    expect(see(t).reveal!.title).toBe(title);
  });

  it("tells people whether they were right, but nobody else what they said", () => {
    const t = table(4);
    toLive(t);
    tap(t);
    const [a, b, c] = others(t);
    guess(t, a);
    const before = JSON.stringify(see(t, c));
    guess(t, b, false);
    // c can see that b has answered, and nothing more.
    expect(JSON.stringify({ ...see(t, c), in: [] })).toBe(JSON.stringify({ ...JSON.parse(before), in: [] }));
    // The phone can say which title it wasn't, so it still has the titles while the TV counts.
    until(t, "count");
    expect(see(t, b).board!.map((x) => x.id)).toContain(see(t, b).me!.struck);
    until(t, "live", 2);
    expect(see(t, a).me).toMatchObject({ heard: true });
    expect(see(t, b).me).toMatchObject({ heard: false, struck: wrong(t) });
    expect(see(t, c).me!.heard).toBe(false);
    expect(see(t, c).me!.struck).toBeUndefined();
    expect(t.move(a, { type: "guess", title: wrong(t) }, { quiet: true }).ok).toBe(false);
    expect(t.move(b, { type: "guess", title: wrong(t) }, { quiet: true }).ok).toBe(false);
    expect(t.move(b, { type: "guess", title: "not-a-song" }, { quiet: true }).ok).toBe(false);
    guess(t, b);
  });

  it("gives every phone only its own stretch of the last round's tunes, and the notes only in the second pass", () => {
    const t = table(4, 3);
    toLive(t);
    until(t, "relay", 1);
    const parts = see(t).play!.parts!;
    expect(parts.map((p) => p.from)).toEqual([0, ...parts.slice(0, -1).map((p) => p.to)]);
    for (const p of parts) {
      const mine = see(t, p.by).me!.part!;
      expect(mine).toEqual({ lead: T.LEAD.relayKnocks, taps: state(t).taps!.slice(p.from, p.to) });
    }
    expect(see(t).play!.tune).toBeUndefined();
    // Nobody performs, so nobody is kept from the titles, the TV included.
    for (const me of [null, ...Object.keys(state(t).scores)]) expect(see(t, me).board).toHaveLength(E.BOARD);
    until(t, "relay", 2);
    const tune = E.sing(TUNE[truth(t)], state(t).taps!);
    for (const p of parts) {
      expect(see(t, p.by).me!.part!.tune).toEqual(tune.filter((n) => n.tap >= p.from && n.tap < p.to));
      expect(see(t, p.by).play!.tune).toBeUndefined();
      expect(see(t, p.by).me!.voice).toBe(state(t).voices[p.by]);
    }
    expect(see(t).play!.tune).toEqual(tune);
  });

  it("stops whatever is playing in the locked second, when the clock starts at 0 again", () => {
    const t = table(4);
    toLive(t);
    for (let i = 0; i < 300 && !t.over; i++) {
      const v = see(t);
      const sounds = v.phase === "replay" || v.phase === "relay" || v.phase === "tail";
      expect(!!v.play, `${v.phase} ${v.locked}`).toBe(sounds && !v.locked);
      if (v.locked) for (const id of ids(t)) expect(see(t, id).me!.part).toBeUndefined();
      // What is played fits into its phase, with room for the last note to ring.
      if (v.play && v.phase !== "tail") expect(T.playTimes(v.play).end).toBeCloseTo(t.table.clock!.total / 1000, 2);
      if (v.play && v.phase === "tail") expect(T.playTimes(v.play).end - T.RING).toBeLessThan(T.SECONDS.tail);
      if (v.phase === "live" && !v.locked && state(t).turn % 2) tap(t);
      else t.pass();
    }
    expect(t.over).toBe(true);
  });

  it("never has the TV tick while there is something to listen to", () => {
    // The hub ticks through the last five seconds of a clock that isn't steady or quiet, for as long as anybody is waited for.
    const ticks = () => !t.table.clock!.steady && !t.table.clock!.quiet && rules.waiting(state(t)).length > 0;
    const t = table(4);
    toLive(t);
    const heard = new Set<string>();
    for (let i = 0; i < 300 && !t.over; i++) {
      const v = see(t);
      if (v.phase === "live" && !v.locked && !v.begun) {
        // Before the first tap it is an ordinary countdown, and the right thing to hear.
        expect(ticks()).toBe(true);
        t.move(performer(t), { type: "begin" });
        expect(ticks(), "live").toBe(false);
        t.now += 7000;
        tap(t);
        continue;
      }
      if (v.play) {
        heard.add(v.phase);
        expect(ticks(), v.phase).toBe(false);
      }
      t.pass();
    }
    expect([...heard].sort()).toEqual(["relay", "replay", "tail"]);
    // And where there are no live pings, the TV still hears of a playback before its first note.
    expect(meta.pollMs).toBeLessThanOrEqual(T.LEAD.replay * 500);
  });

  it("has the TV play for a phone that makes no sound, whenever somebody notices", () => {
    const t = table(3);
    t.move("p1", { type: "quiet", quiet: true });
    toLive(t);
    until(t, "relay", 1);
    expect(see(t).quiet).toEqual(["p1"]);
    for (const p of see(t).play!.parts!) expect(p.on).toBe(p.by === "p1" ? "tv" : "phone");
    expect(see(t, "p1").me!.part).toBeUndefined();
    // In the middle of the tune, and back again. Nothing else changes.
    const clock = t.table.clock;
    t.move("p2", { type: "quiet", quiet: true });
    t.move("p1", { type: "quiet", quiet: false });
    for (const p of see(t).play!.parts!) expect(p.on).toBe(p.by === "p2" ? "tv" : "phone");
    expect(see(t, "p1").me!.part).toBeDefined();
    expect(see(t, "p2").me!.part).toBeUndefined();
    expect(t.table.clock).toEqual(clock);
    expect(see(t).in).toEqual([]);
  });
});

describe("the instrument", () => {
  const victim = (t: TestTable, id: string) => see(t, id).me!.gift!.to;

  it("is picked by the person who performs before you, and stays a secret until your first note", () => {
    const t = table(4);
    const { order } = state(t);
    order.forEach((id, i) => expect(victim(t, id)).toBe(order[(i + 1) % 4]));
    for (const [i, id] of order.entries()) {
      t.move(id, { type: "voice", voice: VOICE_IDS[i] });
      expect(see(t, id).me!.gift).toEqual({ to: order[(i + 1) % 4], voice: VOICE_IDS[i], gone: [] });
    }
    until(t, "song");
    for (const id of order) t.move(id, { type: "song", song: state(t).offers[id][0] });
    until(t, "live", 1);
    const by = order[0];
    const theirs = VOICE_IDS[3];
    const secret = () => {
      for (const me of [null, ...order]) {
        expect(see(t, me).voices).toEqual({});
        expect(see(t, me).thanks).toBeUndefined();
        if (me !== by) expect(JSON.stringify(see(t, me))).not.toContain(theirs);
      }
    };
    secret();
    tap(t);
    secret();
    until(t, "live", 2);
    // Their own phone has to know, because it is about to play it. Nobody else does.
    expect(see(t, by).me!.voice).toBe(theirs);
    secret();
    t.move(by, { type: "begin" });
    for (const me of [null, ...order]) expect(see(t, me)).toMatchObject({ voices: { [by]: theirs }, thanks: order[3], begun: true });
    until(t, "curtain");
    // What has been heard stays known, and the next one is a secret again.
    expect(see(t)).toMatchObject({ voices: { [by]: theirs } });
    expect(see(t).thanks).toBeUndefined();
    until(t, "last");
    expect(see(t).voices).toEqual(state(t).voices);
  });

  it("is never given out twice: whoever comes second gets another and can pick again", () => {
    const t = table(4);
    const [a, b, c] = state(t).order;
    t.move(a, { type: "voice", voice: "goose" });
    const others = JSON.stringify(see(t, c));
    t.move(b, { type: "voice", voice: "goose" });
    const gift = see(t, b).me!.gift!;
    expect(gift).toMatchObject({ wanted: "goose", gone: ["goose"] });
    expect(gift.voice).toBeDefined();
    expect(gift.voice).not.toBe("goose");
    // Nobody else is told more than that b has answered.
    expect(JSON.stringify({ ...see(t, c), in: [] })).toBe(JSON.stringify({ ...JSON.parse(others), in: [] }));
    t.move(b, { type: "voice", voice: "tuba" });
    expect(see(t, b).me!.gift).toEqual({ to: c, voice: "tuba", gone: [] });
    // They keep what they have when they try for the goose once more, and get it when it is free.
    t.move(b, { type: "voice", voice: "goose" });
    expect(see(t, b).me!.gift).toMatchObject({ voice: "tuba", wanted: "goose" });
    t.move(a, { type: "voice", voice: "bee" });
    t.move(b, { type: "voice", voice: "goose" });
    expect(see(t, b).me!.gift).toEqual({ to: c, voice: "goose", gone: [] });
  });

  it("is a different one for everybody, however many there are and however few of them pick", () => {
    for (const people of [2, 4, 7, 10])
      for (let seed = 1; seed <= 20; seed++) {
        const t = table(people, seed);
        for (const id of ids(t)) if (t.rng() < 0.7) t.move(id, { type: "voice", voice: pickOne(VOICE_IDS, t.rng) });
        until(t, "song");
        expect(new Set(Object.values(state(t).voices)).size).toBe(people);
      }
  });

  it("thanks nobody when nobody picked it", () => {
    const t = table(3);
    until(t, "live", 1);
    tap(t);
    until(t, "live", 2);
    t.move(performer(t), { type: "begin" });
    expect(see(t).thanks).toBeNull();
  });
});

describe("two songs with the same knocks", () => {
  /** A table where the first performer has a song whose twin is on the board. */
  const twinTable = () => {
    for (let seed = 1; seed < 400; seed++) {
      const t = table(4, seed);
      const by = state(t).order[0];
      const song = state(t).offers[by].find((id) => TUNES.some((o) => E.twins(o, TUNE[id])));
      if (!song) continue;
      toLive(t, { [by]: song });
      const twin = state(t).board.find((id) => E.twins(TUNE[id], TUNE[song]));
      if (twin) return { t, twin };
    }
    throw new Error("no twins");
  };

  it("counts the one as the other, for the listener and for the performer, but only at the reveal", () => {
    const { t, twin } = twinTable();
    const by = performer(t);
    const [a, b, c] = others(t);
    tap(t);
    t.move(a, { type: "guess", title: twin });
    guess(t, b);
    guess(t, c, false);
    until(t, "count");
    expect(see(t).count!.heard).toEqual([b]);
    until(t, "live", 2);
    expect(see(t, a).me).toMatchObject({ heard: false, struck: twin });
    guess(t, c);
    // Even though they never get it with the notes.
    tap(t);
    until(t, "reveal");
    const r = see(t).reveal!;
    expect(r).toMatchObject({ knocks: [b, a], needed: [c], never: [], twin: { title: TUNE[twin].title, who: [a] } });
    expect(r.points).toEqual({ [by]: 7, [a]: 3, [b]: 3, [c]: 1 });
    expect(r.instead[a]).toBe(TUNE[twin].title);
  });

  it("does the same in the last round, times whatever the song is worth", () => {
    for (let seed = 1; seed < 600; seed++) {
      const t = table(4, seed);
      const twinned = state(t).last.findIndex((id) => TUNES.some((o) => E.twins(o, TUNE[id])));
      if (twinned < 0) continue;
      toLive(t);
      for (let n = 0; n <= twinned; n++) {
        until(t, "relay", 1);
        if (n < twinned) until(t, "reveal");
      }
      const twin = state(t).board.find((id) => E.twins(TUNE[id], TUNE[truth(t)]));
      if (!twin) continue;
      const [a, b] = ids(t);
      t.move(a, { type: "guess", title: twin });
      until(t, "relay", 2);
      guess(t, a);
      guess(t, b);
      until(t, "reveal");
      const r = see(t).reveal!;
      expect(r.knocks).toEqual([a]);
      expect(r.points[a]).toBe(3 * lastTimes(4, twinned));
      expect(r.points[b]).toBe(lastTimes(4, twinned));
      return;
    }
    throw new Error("never dealt");
  });
});

describe("when people are late, gone or not in the mood", () => {
  it("plays the song from the top after a pause, and keeps the answers", () => {
    const t = table(4);
    toLive(t);
    tap(t);
    expect(state(t)).toMatchObject({ phase: "replay", locked: false });
    const [a] = others(t);
    t.now += 1500;
    guess(t, a);
    t.pause();
    expect(t.info().clock!.elapsed).toBe(0);
    expect(state(t)).toMatchObject({ phase: "replay", locked: false });
    expect(state(t).first[a]).toBe(truth(t));
    // The same when it is played once more.
    t.pass();
    expect(state(t).phase).toBe("tail");
    t.now += 3000;
    t.pause();
    expect(t.info().clock).toMatchObject({ elapsed: 0, total: T.SECONDS.tail });
    // Anywhere else it goes on where it was.
    for (const id of others(t)) guess(t, id);
    expect(see(t).play).toBeUndefined();
    t.now += 1000;
    t.pause();
    expect(t.info().clock!.elapsed).toBe(1);
  });

  it("shows whoever is still thinking how long they have, and lets the host give them more", () => {
    for (const last of [false, true]) {
      const t = table(4);
      toLive(t);
      if (last) until(t, "relay", 1);
      until(t, "tail");
      expect(rules.waiting(state(t)).length).toBeGreaterThan(2);
      // Quiet, not steady: the screens draw a countdown, and nothing ticks into the song.
      const { clock } = t.table;
      expect(clock).toMatchObject({ quiet: true });
      expect(clock!.steady).toBeUndefined();
      t.now += 2000;
      t.table = extendTable(t.table, 15);
      expect(t.table.clock!.at).toBe(clock!.at + 15_000);
      // What is playing goes on where it was.
      expect(t.info().clock!.elapsed).toBe(2);
    }
    // At a relaxed table they have half as long again.
    const slow = table(4);
    const ctx = slow.ctx.bind(slow);
    slow.ctx = () => ({ ...ctx(), pace: 1.5 });
    until(slow, "tail");
    expect(slow.table.clock!.total).toBe(T.SECONDS.tail * 1500);
  });

  it("lets the last one to answer notice that it was the wrong button", () => {
    for (const phase of ["replay", "tail"] as const) {
      const t = table(3);
      toLive(t);
      tap(t);
      const [a, b] = others(t);
      guess(t, a);
      guess(t, b, false);
      until(t, "live", 2);
      tap(t);
      until(t, phase, 2);
      const third = state(t).board.find((id) => id !== truth(t) && id !== state(t).first[b])!;
      t.move(b, { type: "guess", title: third });
      // The TV has stopped playing, and the phone still takes another answer.
      expect(see(t)).toMatchObject({ phase, locked: true });
      expect(see(t).play).toBeUndefined();
      expect(see(t, b)).toMatchObject({ phase, locked: false });
      const due = t.table.clock!.at;
      t.now += 1000;
      guess(t, b);
      expect(t.table.clock!.at, "changing it doesn't start the wait again").toBe(due);
      t.pass();
      expect(see(t, b).locked).toBe(true);
      t.pass();
      expect(see(t).reveal!.needed, phase).toEqual([b]);
    }
  });

  it("still counts taps and answers that arrive in the locked second, and doesn't wait for the performer's number", () => {
    const t = table(4);
    toLive(t);
    const by = performer(t);
    const [a, b, c] = others(t);
    const at = see(t, by).me!.act!.at;
    t.pass();
    expect(state(t)).toMatchObject({ phase: "live", locked: true });
    t.now += 300;
    t.move(by, { type: "taps", at });
    expect(state(t)).toMatchObject({ phase: "replay", locked: false, own: [true, false] });
    expect(rules.waiting(state(t))).toContain(by);
    t.pass();
    expect(state(t).phase).toBe("tail");
    // They may still say it, but nobody is kept waiting for it.
    expect(see(t, by).me!.ask).toBe(3);
    expect(rules.waiting(state(t))).toEqual([a, b, c]);
    t.pass();
    expect(state(t)).toMatchObject({ phase: "tail", locked: true });
    t.now += 300;
    guess(t, a);
    t.now += 300;
    t.move(by, { type: "say", n: 2 });
    expect(state(t).locked).toBe(true);
    const step = t.step;
    t.pass();
    expect(state(t).phase).toBe("count");
    expect(see(t).count).toEqual({ heard: [a], of: 3, said: 2, stand: false });
    // And a second later it is too late, whatever step the phone believes it is in.
    expect(t.move(b, { type: "guess", title: truth(t) }, { step, quiet: true }).ok).toBe(false);
    expect(t.move(b, { type: "guess", title: truth(t) }, { quiet: true }).ok).toBe(false);
  });

  it("goes on at once when only the performer hasn't said anything", () => {
    const t = table(4);
    toLive(t);
    tap(t);
    for (const id of others(t)) guess(t, id, false);
    t.pass();
    expect(state(t)).toMatchObject({ phase: "replay", locked: true });
    t.pass();
    expect(see(t).count).toEqual({ heard: [], of: 3, said: null, stand: false });
  });

  it("waits for a guess that is on its way when the second pass ends early", () => {
    const t = table(3);
    toLive(t);
    tap(t);
    const [a, b] = others(t);
    guess(t, a, false);
    guess(t, b, false);
    until(t, "live", 2);
    guess(t, a, true);
    guess(t, b, true);
    // Everybody has answered, but the performer isn't interrupted.
    expect(state(t)).toMatchObject({ phase: "live", locked: false });
    tap(t);
    expect(state(t).locked).toBe(true);
    const third = state(t).board.find((id) => id !== truth(t) && id !== state(t).first[b])!;
    t.now += 200;
    t.move(b, { type: "guess", title: third });
    t.pass();
    expect(see(t).reveal!.needed).toEqual([a]);
  });

  it("breaks the second playback off when the last one has it", () => {
    const t = table(3);
    toLive(t);
    tap(t);
    const [a, b] = others(t);
    guess(t, a);
    until(t, "live", 2);
    tap(t);
    expect(state(t)).toMatchObject({ phase: "replay", pass: 2, locked: false });
    guess(t, b);
    expect(state(t)).toMatchObject({ phase: "replay", settling: true });
    expect(see(t).play).toBeUndefined();
    until(t, "reveal");
    // Everybody has just heard it, and it was knocked well: no need for the tune again.
    expect(see(t).reveal).toMatchObject({ needed: [b], play: null });
  });

  it("plays it once more in the tail: the same knocks, and later the notes as they are written", () => {
    const t = table(3);
    toLive(t);
    const by = performer(t);
    const tune = TUNE[truth(t)];
    const slow = E.perfect(tune, 0.5);
    t.move(by, { type: "taps", at: slow });
    until(t, "tail");
    const { taps, stand } = see(t).play!;
    expect(stand).toBe(true);
    expect(see(t).play!.tune).toBeUndefined();
    expect(taps.at(-1)).toBeLessThanOrEqual(T.AGAIN_MS);
    expect(E.rhythmGap(E.gapsIn(taps), E.gapsOf(tune))).toBeLessThan(0.02);
    until(t, "live", 2);
    t.move(by, { type: "taps", at: slow.map((x, i) => x + (i % 2) * 300) });
    until(t, "tail");
    expect(see(t).play!.taps).toEqual(E.within(E.perfect(tune), T.AGAIN_MS));
    expect(see(t).play!.tune!.length).toBe(E.notesOf(tune).length);
    until(t, "reveal");
    // They have never got it, but the TV has just played it properly to the end.
    expect(see(t).reveal).toMatchObject({ play: null });
    expect(see(t).reveal!.never).toHaveLength(2);
  });

  it("has the woodpecker step in for somebody who doesn't knock, and still gives them their instrument", () => {
    const t = table(4);
    toLive(t);
    const by = performer(t);
    const [a, b, c] = others(t);
    until(t, "replay", 1);
    expect(see(t).play).toMatchObject({ stand: true, taps: E.perfect(TUNE[truth(t)]) });
    expect(see(t, by).me!.ask).toBeUndefined();
    guess(t, a);
    until(t, "count");
    expect(see(t).count).toMatchObject({ said: null, stand: true });
    expect(see(t, by).me!.tapped).toBe(false);
    t.pass();
    expect(state(t)).toMatchObject({ phase: "live", pass: 2 });
    guess(t, b);
    tap(t);
    expect(see(t).play).toMatchObject({ stand: false });
    until(t, "reveal");
    // Nothing for the knocks, which weren't theirs, and one for whoever needed their notes.
    expect(see(t).reveal!.points).toEqual({ [by]: 1, [a]: 3, [b]: 1, [c]: 0 });
    expect(see(t).reveal!.inTime).toBeNull();
    // And if they never do anything at all, they get nothing at all.
    const u = table(4);
    toLive(u);
    for (const id of others(u)) guess(u, id);
    until(u, "reveal");
    expect(see(u).reveal!.points[performer(u)]).toBe(0);
  });

  it("gives somebody who starts late the whole time to finish", () => {
    const t = table(4);
    const from = (toLive(t), t.now);
    const by = performer(t);
    expect(see(t).begun).toBe(false);
    expect(t.table.clock!.total).toBe(T.SECONDS.begin * 1000);
    // Their first tap lands in the very last moment, and the news of it in the locked second.
    t.pass();
    expect(state(t).locked).toBe(true);
    t.now += 400;
    t.move(by, { type: "begin" });
    expect(see(t)).toMatchObject({ begun: true, locked: false });
    expect(t.table.clock!.total).toBe(T.SECONDS.live * 1000);
    const { at } = t.table.clock!;
    // A repeat of the news doesn't buy more time, and nobody else can send it.
    t.now += 3000;
    t.move(by, { type: "begin" });
    t.move(others(t)[0], { type: "begin" });
    expect(t.table.clock!.at).toBe(at);
    t.now += 4000;
    tap(t);
    expect(state(t)).toMatchObject({ phase: "replay", own: [true, false] });
    // News that arrives after the taps it was about is no news.
    t.move(by, { type: "begin" });
    expect(state(t).phase).toBe("replay");
    expect(t.now - from).toBeLessThan((T.SECONDS.begin + T.SECONDS.live + T.SECONDS.lock) * 1000);
  });

  it("gives somebody who was interrupted by a pause the whole time again", () => {
    const t = table(4);
    toLive(t);
    const by = performer(t);
    t.move(by, { type: "begin" });
    const due = t.table.clock!.at;
    t.now += 6000;
    // The phone has thrown the first few taps away, and this is the new first one.
    expect(t.move(others(t)[0], { type: "begin", again: true }).ok).toBe(true);
    expect(t.table.clock!.at).toBe(due);
    t.move(by, { type: "begin", again: true });
    expect(t.table.clock).toMatchObject({ at: due + 6000, total: T.SECONDS.live * 1000 });
    t.now += 9000;
    tap(t);
    expect(see(t).play!.stand).toBe(false);
    expect(state(t).own).toEqual([true, false]);
    // Not once the taps are in, and not once the time is over.
    const { clock } = t.table;
    t.move(by, { type: "begin", again: true });
    expect(t.table.clock).toEqual(clock);
  });

  it("doesn't take a stray thumb for a performance", () => {
    const t = table(4);
    toLive(t);
    const by = performer(t);
    const tune = TUNE[truth(t)];
    t.move(by, { type: "taps", at: [1234] });
    expect(see(t).play).toMatchObject({ stand: true, taps: E.perfect(tune) });
    expect(state(t).own).toEqual([false, false]);
    for (const id of others(t)) guess(t, id, false);
    until(t, "live", 2);
    // The second time they stop halfway: it counts, and the reveal plays the whole line.
    const most = see(t, by).me!.act!.at.slice(0, Math.ceil(E.countOf(tune) / 2) + 1);
    t.move(by, { type: "taps", at: most });
    expect(see(t).play).toMatchObject({ stand: false, taps: most });
    for (const id of others(t)) guess(t, id);
    until(t, "reveal");
    expect(see(t).reveal!.play).toMatchObject({ stand: true, taps: E.perfect(tune) });
    expect(see(t).reveal!.points[by]).toBe(3);
  });

  it("plays the first pass again if the second is never tapped, and pays the performer for the first only", () => {
    const t = table(3);
    toLive(t);
    const by = performer(t);
    const [a, b] = others(t);
    tap(t);
    guess(t, a);
    guess(t, b, false);
    until(t, "live", 2);
    until(t, "replay", 2);
    expect(see(t).play).toMatchObject({ taps: state(t).knocks, stand: true });
    guess(t, b);
    until(t, "reveal");
    expect(see(t).reveal!.points).toEqual({ [by]: 3, [a]: 3, [b]: 1 });
    // Nothing they could play again if the first was cut off, so then it comes as it is written.
    const u = table(3);
    toLive(u);
    const { at } = see(u, performer(u)).me!.act!;
    u.move(performer(u), { type: "taps", at: at.slice(0, -1) });
    until(u, "replay", 2);
    expect(see(u).play!.taps).toEqual(at);
  });

  it("makes something playable of taps that are too many, too slow or backwards", () => {
    const t = table(3);
    toLive(t);
    const by = performer(t);
    const n = E.countOf(TUNE[truth(t)]);
    t.move(by, { type: "taps", at: [500, 400, 900, 30_000, ...Array.from({ length: 20 }, (_, i) => 30_000 + i)] });
    const taps = state(t).taps!;
    expect(taps).toHaveLength(n);
    expect(taps[0]).toBe(0);
    for (let i = 1; i < n; i++) {
      expect(taps[i] - taps[i - 1]).toBeGreaterThanOrEqual(50);
      expect(taps[i] - taps[i - 1]).toBeLessThanOrEqual(1700);
    }
    const again = t.move(by, { type: "taps", at: [0, 1] }, { quiet: true });
    expect(again.ok ? "" : again.message).toBe("Your taps are in. Look innocent.");
    // Sixteen very slow ones are the same song, a little faster.
    const slow = E.tidy(Array.from({ length: 16 }, (_, i) => i * 1700), 16);
    expect(T.playTimes({ taps: slow, lead: T.LEAD.replay }).end).toBeCloseTo(T.LEAD.replay + 9 + T.RING);
    expect(E.rhythmGap(E.gapsIn(slow), Array.from({ length: 15 }, () => 1))).toBeLessThan(0.001);
  });

  it("goes on when the performer leaves, before, during and after their taps", () => {
    for (const when of ["curtain", "live", "replay", "live2"] as const) {
      const t = table(4, 5);
      if (when === "curtain") {
        until(t, "curtain");
        const by = performer(t);
        t.leave(by);
        expect(state(t).phase).toBe("curtain");
        expect(performer(t)).not.toBe(by);
        // Nobody has performed yet, so the next one still has to explain the game.
        expect(see(t).turn).toMatchObject({ n: 2, first: true });
      } else {
        toLive(t);
        const by = performer(t);
        if (when !== "live") tap(t);
        if (when === "live2") {
          for (const id of others(t)) guess(t, id, false);
          until(t, "live", 2);
        }
        t.leave(by);
        expect(see(t).performer).toBe(by);
        expect(state(t).phase).toBe("replay");
        until(t, "reveal");
        expect(see(t).reveal!.of).toBe(3);
        // They have shown everybody what this is, gone or not.
        until(t, "curtain");
        expect(see(t).turn!.first).toBe(false);
      }
      t.play();
      expect(t.over).toBe(true);
    }
  });

  it("gives a phone that is asleep the time to pick it up, and a second chance", () => {
    const sleeper = () => {
      const t = table(4);
      until(t, "curtain");
      const by = performer(t);
      t.asleep.add(by);
      t.presence[by] = 0;
      return { t, by, from: t.now };
    };
    const { t, by, from } = sleeper();
    until(t, "replay", 1);
    expect((t.now - from) / 1000).toBeLessThanOrEqual(T.SECONDS.firstCurtain + T.SECONDS.pickUp + T.SECONDS.lock);
    expect(see(t).play!.stand).toBe(true);
    until(t, "count");
    t.asleep.delete(by);
    t.pass();
    expect(state(t)).toMatchObject({ phase: "live", pass: 2 });
    tap(t);
    expect(state(t).own).toEqual([false, true]);
    // Awake five seconds after the curtain. The first tap gives them as long as everybody else.
    const u = sleeper();
    until(u.t, "live", 1);
    u.t.now += 5000;
    u.t.asleep.delete(u.by);
    u.t.move(u.by, { type: "begin" });
    expect(u.t.table.clock!.total).toBe(T.SECONDS.live * 1000);
    u.t.now += 7000;
    tap(u.t);
    expect(state(u.t).own).toEqual([true, false]);
    // They have shown that they are there, so they are waited for a second time. Somebody who never came isn't.
    until(u.t, "count");
    u.t.asleep.add(u.by);
    u.t.presence[u.by] = 0;
    u.t.pass();
    expect(state(u.t)).toMatchObject({ phase: "live", pass: 2 });
    const v = sleeper();
    until(v.t, "count");
    v.t.pass();
    expect(state(v.t)).toMatchObject({ phase: "replay", pass: 2 });
  });

  it("leaves no hole in the last round when a phone goes quiet, to sleep or home between the passes", () => {
    for (const how of ["leaves", "sleeps", "leaves in the middle"] as const) {
      const t = table(4, 3);
      toLive(t);
      until(t, "relay", how === "leaves in the middle" ? 2 : 1);
      const who = see(t).play!.parts![0].by;
      expect(see(t).play!.parts![0].on).toBe("phone");
      if (how === "sleeps") {
        t.asleep.add(who);
        t.presence[who] = 0;
      } else t.leave(who);
      until(t, "relay", 2);
      const parts = see(t).play!.parts!;
      expect(parts.map((p) => p.on), how).toEqual(parts.map((p) => (p.by === who ? "tv" : "phone")));
    }
  });

  it("remembers that somebody had it from the knocks when they were out for the count", () => {
    for (const back of ["count", "live", "replay"] as const) {
      const t = table(4);
      toLive(t);
      const by = performer(t);
      const [a, b, c] = others(t);
      tap(t);
      guess(t, a);
      for (const id of [b, c]) guess(t, id, false);
      t.leave(a);
      until(t, "count");
      expect(see(t).count).toMatchObject({ heard: [], of: 2 });
      until(t, back);
      if (back === "live") until(t, "live", 2);
      t.people.find((p) => p.id === a)!.gone = false;
      t.table = returnTable(t.table, rules, a, t.ctx()).table;
      expect(see(t).count).toMatchObject({ heard: [a], of: 3 });
      expect(see(t, a).me).toMatchObject({ heard: true });
      expect(see(t, a).me!.struck).toBeUndefined();
      if (back !== "replay") {
        until(t, "live", 2);
        tap(t);
      }
      until(t, "reveal");
      expect(see(t).reveal).toMatchObject({ knocks: [a], never: [b, c], of: 3, points: { [by]: 3, [a]: 3, [b]: 0, [c]: 0 } });
      expect(see(t).reveal!.instead[a]).toBeUndefined();
    }
  });

  it("doesn't wait for a listener who has left", () => {
    const t = table(4);
    toLive(t);
    tap(t);
    const [a, b, c] = others(t);
    guess(t, a);
    guess(t, b);
    t.move(performer(t), { type: "say", n: 1 });
    until(t, "tail");
    t.leave(c);
    expect(state(t).settling).toBe(true);
    until(t, "count");
    expect(see(t).count).toEqual({ heard: [a, b], of: 2, said: 1, stand: false });
    t.play();
  });

  it("runs to the end when nobody touches anything, and still has a last picture", () => {
    const t = table(4);
    const from = t.now;
    while (!t.over) if (!t.pass()) throw new Error(`stuck at ${t.step}`);
    expect(Object.values(state(t).scores)).toEqual([0, 0, 0, 0]);
    expect(t.table.results!.headline).not.toContain("can hear it");
    expect(rules.results({ ...state(t), scores: { p1: 1, p2: 0, p3: 0, p4: 0 } }, t.info().seats)!.headline).toBe("Ana can hear it. 1 point");
    expect(see(t).awards).toEqual({ best: { by: null, inTime: 100 }, least: null });
    expect(see(t).encore).toHaveLength(1);
    expect(see(t).encore![0].title).toBe(TUNE[state(t).last[1]].title);
    expect((t.now - from) / 60_000).toBeLessThan(7);
  });

  it("holds together when people come, go, sleep and tap whatever they like", () => {
    for (let seed = 1; seed <= 36; seed++) {
      const t = table(2 + (seed % 9), seed);
      const { rng } = t;
      const lazy = rng() * 0.9;
      const steps = new Set<string>();
      let before = "";
      let owed: Record<string, number> | null = null;
      let paid = { ...state(t).scores };
      for (let i = 0; !t.over; i++) {
        if (i > 1500) throw new Error(`no end, seed ${seed}`);
        const s = state(t);
        const people = ids(t).filter((id) => !t.asleep.has(id));
        const who = people.length ? pickOne(people, rng) : null;
        const luck = rng();
        if (luck < 0.02 && people.length > 1) t.leave(who!);
        else if (luck < 0.04) {
          const back = t.people.find((p) => p.gone);
          if (back) {
            back.gone = false;
            t.table = returnTable(t.table, rules, back.id, t.ctx()).table;
          }
        } else if (luck < 0.06 && who) t.asleep.add(who);
        else if (luck < 0.08) t.asleep.clear();
        else if (luck < 0.1) t.pause(7000);
        else if (luck < 0.12) t.skip();
        else if (luck < 0.14) t.table = extendTable(t.table, 15);
        else if (luck < 0.7 && who && rng() > lazy) {
          const m = see(t, who).me!;
          const taps = m.act?.at.map((x) => x * (0.7 + rng() * 0.8)).sort((x, y) => x - y);
          const wild: Move[] = [{ type: "begin", again: true }, { type: "quiet", quiet: rng() < 0.5 }, { type: "voice", voice: pickOne(VOICE_IDS, rng) }, { type: "song", song: m.offers?.[0].id ?? "ode" }, { type: "say", n: 3 }, { type: "taps", at: taps ?? [0] }];
          if (s.board.length) wild.push({ type: "guess", title: rng() < 0.4 ? truth(t) : pickOne(s.board, rng) }, { type: "guess", title: pickOne(s.board, rng) });
          t.now += Math.round(rng() * 900);
          t.move(who, pickOne(wild, rng), { quiet: true });
        } else t.pass();

        const now = state(t);
        const at = `seed ${seed} at ${t.step} ${now.phase}`;
        // Always a clock, nobody who has left is waited for, and no step comes twice.
        expect(t.over || t.table.clock !== null, at).toBe(true);
        for (const id of rules.waiting(now)) expect(ids(t), at).toContain(id);
        if (t.step !== before) {
          expect(steps.has(t.step), at).toBe(false);
          steps.add((before = t.step));
        }
        // Everybody gets what was shown, once.
        if (now.phase === "reveal") owed = now.reveal!.points;
        else if (owed) {
          for (const id of Object.keys(paid)) expect(now.scores[id], at).toBe(paid[id] + owed[id]);
          paid = { ...now.scores };
          owed = null;
        }
      }
      expect(t.table.results!.headline).not.toMatch(/\b1 points|undefined|NaN/);
    }
  }, 30_000);

  it("works for two and for ten, and lets everybody's instrument be heard in the last round", () => {
    for (const [people, minutes] of [
      [2, 4],
      [10, 12],
    ]) {
      const t = table(people, 11);
      const from = t.now;
      t.play();
      expect(new Set(t.steps.filter((x) => x.startsWith("reveal"))).size).toBe(people + T.LAST_SONGS);
      expect((t.now - from) / 60_000).toBeLessThan(minutes);
      expect(JSON.stringify(t.table.state).length).toBeLessThan(6500);
    }
    for (const people of [3, 6, 8, 9, 10])
      for (let seed = 1; seed <= 5; seed++) {
        const t = table(people, seed);
        while (!t.over) t.pass();
        expect(new Set(state(t).played).size, `${people} people, seed ${seed}`).toBe(people);
      }
  });

  it("puts the better ear of two ahead before the last round", () => {
    const t = table(2);
    toLive(t);
    const by = performer(t);
    const [a] = others(t);
    expect(see(t).worth).toEqual({ knocks: 3, notes: 1, performer: 2 });
    expect(turn(t, [a]).points).toEqual({ [by]: 2, [a]: 3 });
  });

  it("goes straight to the last round when only one person is left to perform for", () => {
    const t = table(2);
    toLive(t);
    t.leave(others(t)[0]);
    t.play();
    expect(t.over).toBe(true);
  });
});

describe("the last picture", () => {
  const over = (done: State["done"]) => {
    const t = table(4);
    toLive(t);
    while (!t.over) t.pass();
    state(t).order = ["p1", "p2", "p3", "p4"];
    state(t).done = done;
    return see(t).awards!;
  };
  const did = (inTime: number | null, heard: number) => ({ song: "ode", inTime, heard, of: 3 });

  it("has an award for the best knocker and one for whoever nobody understood", () => {
    expect(over({ p1: did(80, 2), p2: did(94, 1), p3: did(71, 0), p4: did(90, 0) })).toEqual({ best: { by: "p2", inTime: 94 }, least: { by: "p4", heard: 0, of: 3 } });
    // Often the same person.
    expect(over({ p1: did(80, 2), p2: did(94, 0) })).toEqual({ best: { by: "p2", inTime: 94 }, least: { by: "p2", heard: 0, of: 3 } });
    // Jazz wins nothing, the woodpecker does. And if everybody was understood, nobody is the least.
    expect(over({ p1: did(41, 3), p2: did(null, 0) })).toEqual({ best: { by: null, inTime: 100 }, least: null });
  });

  it("plays the song nobody understood and then the winner's, and no more, however many there were", () => {
    const t = table(4);
    toLive(t);
    const { order } = state(t);
    // The third one is the least understood, the last one wins.
    turn(t, others(t));
    turn(t, others(t));
    turn(t, []);
    turn(t, others(t));
    while (!t.over) t.pass();
    const { scores } = state(t);
    const best = [...order].sort((a, b) => scores[b] - scores[a])[0];
    expect(best).not.toBe(order[2]);
    expect(see(t).encore!.map((x) => x.by)).toEqual([order[2], best]);
  });

  it("plays only songs that were really performed", () => {
    const t = table(3);
    toLive(t);
    const [first, second, third] = state(t).order;
    turn(t, others(t));
    until(t, "curtain");
    until(t, "live", 1);
    expect(performer(t)).toBe(second);
    until(t, "curtain");
    turn(t, []);
    while (!t.over) t.pass();
    const e = see(t).encore!;
    expect(e.map((x) => x.by)).toEqual([third, first]);
    for (const x of e) expect(x.tune).toEqual(E.sing(TUNE[state(t).songs[x.by]], x.taps));
  });
});

describe("the songbook", () => {
  const syl = (id: string) => E.syllables(TUNE[id].words);

  it("has enough songs, each of them once, and none that is still somebody's property", () => {
    expect(TUNES.length).toBeGreaterThanOrEqual(60);
    expect(TUNES.filter((t) => t.fame < 3 && !t.carol).length).toBeGreaterThanOrEqual(45);
    expect(new Set(TUNES.map((t) => t.id)).size).toBe(TUNES.length);
    expect(new Set(TUNES.map((t) => t.title.toLowerCase())).size).toBe(TUNES.length);
    for (const t of TUNES) {
      expect(t.year, t.id).toBeLessThanOrEqual(1928);
      expect(t.id, t.id).toMatch(/^[a-z0-9-]{2,24}$/);
      expect(t.title.length, t.title).toBeLessThanOrEqual(36);
    }
  });

  it("has a syllable, a note and a length for every tap, all where a phone can sing them", () => {
    for (const t of TUNES) {
      const n = E.countOf(t);
      const notes = E.notesOf(t).map((x) => x.note);
      expect(E.syllables(t.words), t.id).toHaveLength(n);
      expect(E.beatsOf(t), t.id).toHaveLength(n);
      expect(n, t.id).toBeGreaterThanOrEqual(7);
      expect(n, t.id).toBeLessThanOrEqual(16);
      expect(Math.min(...notes), t.id).toBeGreaterThanOrEqual(60);
      expect(Math.max(...notes), t.id).toBeLessThanOrEqual(76);
      expect(Math.max(...notes) - Math.min(...notes), t.id).toBeLessThanOrEqual(18);
      expect(E.beatsOf(t).every((b) => b >= 0.25 && b <= 6), t.id).toBe(true);
      // Fits in the time the performer has, also for somebody who takes it half as fast again.
      expect((E.perfect(t).at(-1)! * 1.5) / 1000, t.id).toBeLessThan(T.SECONDS.live - 0.6);
      for (const s of syl(t.id)) expect(s.length, `${t.id}: ${s}`).toBeLessThanOrEqual(10);
      expect(t.words, t.id).not.toMatch(/[!–—]/);
    }
  });

  it("knows a few tunes the way a piano teacher does", () => {
    const steps = (id: string) => {
      const n = E.notesOf(TUNE[id]);
      return n.slice(1).map((x, i) => x.note - n[i].note);
    };
    expect(steps("birthday").slice(0, 5)).toEqual([0, 2, -2, 5, -1]);
    expect(steps("jingle").slice(0, 10)).toEqual([0, 0, 0, 0, 0, 0, 3, -7, 2, 2]);
    expect(steps("twinkle").slice(0, 6)).toEqual([0, 7, 0, 2, 0, -2]);
    expect(steps("mary").slice(0, 6)).toEqual([-2, -2, 2, 2, 0, 0]);
  });

  it("takes one tap for a syllable that is sung on two notes, and adds the second by itself", () => {
    const silent = TUNE.silent;
    expect(E.syllables(silent.words).slice(0, 5)).toEqual(["Si-", "lent", "night,", "ho-", "ly"]);
    expect(Object.fromEntries(["silent", "grace", "hark", "danny", "brahms", "what-child"].map((id) => [id, E.countOf(TUNE[id])]))).toEqual({ silent: 12, grace: 14, hark: 14, danny: 11, brahms: 12, "what-child": 8 });
    expect(E.beatsOf(silent).slice(0, 3)).toEqual([2, 1, 3]);
    // Played half as fast, the second note comes half as fast too.
    const [si, , lent] = E.sing(silent, E.perfect(silent, 0.5));
    const slur = E.sing(silent, E.perfect(silent, 0.5))[1];
    expect(slur).toEqual({ tap: 0, note: 71, at: Math.round(lent.at * 0.75) });
    expect(si).toEqual({ tap: 0, note: 69, at: 0 });
    // Only as many notes as there were taps, and all of them in order.
    expect(E.sing(silent, [0, 500]).map((n) => n.tap)).toEqual([0, 0, 1]);
    for (const t of TUNES) {
      const at = E.sing(t, E.perfect(t)).map((n) => n.at);
      expect(at, t.id).toEqual([...at].sort((a, b) => a - b));
    }
    // On the performer's phone: how long after the tap, at the speed they knocked it.
    for (let seed = 1; seed < 300; seed++) {
      const t = table(4, seed);
      const by = state(t).order[0];
      const song = state(t).offers[by].find((id) => TUNE[id].sol.includes("~"));
      if (!song) continue;
      toLive(t, { [by]: song });
      const act = see(t, by).me!.act!;
      const i = act.notes.findIndex((n) => n.then);
      const written = act.notes[i].then!;
      expect(written.after).toBeGreaterThan(0.1);
      t.move(by, { type: "taps", at: act.at.map((x) => x * 1.4) });
      until(t, "live", 2);
      expect(see(t, by).me!.act!.notes[i].then!.note).toBe(written.note);
      expect(see(t, by).me!.act!.notes[i].then!.after / written.after).toBeCloseTo(1.4, 1);
      return;
    }
    throw new Error("never dealt");
  });

  it("shows the performer the line as people write it", () => {
    for (const t of TUNES) expect(E.lineOf(t), t.id).not.toMatch(/([a-z])\1\1|\p{L}-(?!dah|nack|knack|riding|o\b)\p{L}/iu);
    expect(E.lineOf(TUNE.silent)).toBe("Silent night, holy night, all is calm, all is bright");
    expect(E.lineOf(TUNE.banner)).toBe("O say, can you see, by the dawn's early light");
    expect(E.lineOf(TUNE.bingo)).toBe("There was a farmer had a dog, and Bingo was his name-o");
    // A real hyphen parts two syllables like any other, and is still there when the TV puts them together again.
    const { parts } = wordsOf(E.syllables(TUNE.yankee.words))[5];
    expect(parts).toEqual(["a\u2011", "rid-", "ing"]);
    const t = table(4);
    until(t, "song");
    const [one] = see(t, "p1").me!.offers!;
    expect(one.words).toBe(E.lineOf(TUNE[one.id]));
  });

  it("puts twelve titles up, at least four of them with the right number of knocks and never the same tune twice", () => {
    for (const carols of [true, false])
      for (const t of TUNES.filter((x) => x.fame < 3 && (carols || !x.carol))) {
        const ids = E.board(t, { carols, played: new Set(), rather: new Set() }, seededRng(t.id.length + 7));
        expect(new Set(ids).size, t.id).toBe(E.BOARD);
        expect(ids).toContain(t.id);
        expect(ids.filter((id) => E.countOf(TUNE[id]) === E.countOf(t)).length, `${t.id}, carols ${carols}`).toBeGreaterThanOrEqual(E.countOf(t) === 16 ? 4 : 5);
        const tunes = ids.map((id) => TUNE[id].sameTuneAs).filter(Boolean);
        expect(new Set(tunes).size, t.id).toBe(tunes.length);
        if (!carols) expect(ids.some((id) => TUNE[id].carol)).toBe(false);
        // Even when everything of that length has been up tonight, counting isn't enough.
        const played = new Set(TUNES.filter((x) => x.id !== t.id && E.countOf(x) === E.countOf(t)).map((x) => x.id));
        const crowded = E.board(t, { carols, played, rather: new Set() }, seededRng(3));
        expect(crowded).toHaveLength(E.BOARD);
        expect(crowded.filter((id) => E.countOf(TUNE[id]) === E.countOf(t)), t.id).toHaveLength(4);
      }
  });

  it("doesn't give the song away to somebody who remembers the boards before it", () => {
    let right = 0;
    let others = 0;
    let songs = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const t = table(4, seed);
      const hung = new Set<string>();
      let turn = -1;
      while (!t.over) {
        const s = state(t);
        if (s.board.length && s.turn !== turn) {
          turn = s.turn;
          const by = s.order[turn];
          const song = by ? (s.songs[by] ?? s.offers[by][0]) : s.last[turn - s.order.length];
          if (turn >= 3) {
            songs++;
            right += Number(hung.has(song));
            others += s.board.filter((id) => id !== song && hung.has(id)).length / (E.BOARD - 1);
          }
          for (const id of s.board) hung.add(id);
        }
        t.pass();
      }
    }
    // By the fourth song most of the wrong titles are old friends. If the right one never were, nobody would have to listen.
    expect(right / songs).toBeGreaterThan((others / songs) * 0.5);
  });

  it("splits a tune over the phones without dropping a note", () => {
    for (const t of TUNES)
      for (const people of [1, 2, 3, 4, 7, 10]) {
        const parts = E.split(t, Array.from({ length: people }, (_, i) => `p${i}`));
        expect(parts[0].from).toBe(0);
        expect(parts.at(-1)!.to).toBe(E.countOf(t));
        parts.forEach((p, i) => {
          expect(p.to - p.from, t.id).toBeGreaterThanOrEqual(2);
          if (i > 0) expect(p.from).toBe(parts[i - 1].to);
        });
        expect(new Set(parts.map((p) => p.by)).size).toBe(parts.length);
      }
  });

  /** A table with a memory and no clock. */
  const bare = (rng: Rng, seen: Record<string, number>, people = 4, carols = true): Table => ({
    now: 0,
    rng,
    seats: Array.from({ length: people }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, avatar: i, bot: false, connected: true, gone: false })),
    options: { carols },
    gameNo: 1,
    seen,
    markSeen: () => {},
    timer: () => {},
    clock: null,
  });

  it("offers everybody a famous one and a second of another length, and brings the songs of last time back last", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = rules.start(bare(seededRng(seed), {}, 10));
      const all = [...Object.values(s.offers).flat(), ...s.last];
      expect(new Set(all).size).toBe(22);
      // One melody is only dealt once, whatever it calls itself.
      expect(all.filter((id) => TUNE[id].sameTuneAs).length).toBeLessThanOrEqual(1);
      for (const two of Object.values(s.offers)) {
        expect(two.some((id) => TUNE[id].fame === 1)).toBe(true);
        expect(two.some((id) => TUNE[id].fame === 3)).toBe(false);
      }
    }
    const first = rules.start(bare(seededRng(1), {}));
    const had = Object.fromEntries([...Object.values(first.offers).flat(), ...first.last].map((id) => [id, 5]));
    for (let seed = 2; seed < 30; seed++) {
      const again = rules.start(bare(seededRng(seed), had));
      expect([...Object.values(again.offers).flat(), ...again.last].filter((id) => had[id])).toEqual([]);
    }
    const summer = rules.start(bare(seededRng(3), {}, 10, false));
    expect([...Object.values(summer.offers).flat(), ...summer.last].some((id) => TUNE[id].carol)).toBe(false);
  });
});

describe("what the screens say, and when", () => {
  it("fits, keeps its voice down, and is true for one, two and many", () => {
    const lines: (string | null)[] = [L.VOICE_LINE, L.SONG_LINE, L.HOW, L.AGAIN_LINE, L.LAST_LINE, L.timesLine(1), L.timesLine(2), L.timesLine(3), L.timesLine(6), L.bestLine(null, 100)];
    const longest = TUNES.filter((t) => TUNES.some((o) => E.twins(o, t))).map((t) => t.title).sort((x, y) => y.length - x.length)[0];
    for (const name of ["Bo", "Grandma Rose"]) {
      lines.push(L.nudgeLine(name), L.bestLine(name, 94), L.leastLine(name, 0, 3, true), L.leastLine(name, 0, 1, false));
      for (const pass of [1, 2] as const)
        for (const flag of [true, false]) lines.push(L.liveLine(name, pass, flag), L.liveLine(name, pass, flag, false), L.playLine(name, pass, flag), L.curtainLine(name, flag));
      for (const v of VOICE_IDS) lines.push(L.thanksLine(name, v, "Grandma Rose").join(" "), L.thanksLine(name, v, null, true).join(" "), L.PHONE.gave(name, v));
      for (const of of [1, 2, 3, 9])
        for (let k = 0; k <= of; k++) {
          lines.push(L.heardLine(k, of, true), L.heardLine(k, of, false), L.saidLine(name, k, of, false), L.saidLine(name, null, of, false), L.saidLine(name, null, of, true), L.PHONE.said(k, of), L.PHONE.performed(k, of - k, false), L.PHONE.performed(k, of - k, true));
          for (const said of [null, k, of])
            for (const inTime of [null, 30, 70, 95])
              for (const twin of [null, longest]) {
                const o = L.outcomeLines({ performer: name, said, knocks: k, notes: of - k, of, inTime, twin, took: k > 0 });
                lines.push(o.line, o.note);
              }
        }
      lines.push(L.PHONE.voice(name), L.PHONE.voiceHint(name), L.PHONE.askOne(name));
    }
    for (const v of VOICE_IDS) lines.push(INSTRUMENTS[v].name, INSTRUMENTS[v].about);
    for (const line of lines.filter((x) => x !== null)) expect(line.length, line).toBeLessThanOrEqual(72);
    lines.push(...Object.values(L.PHONE).filter((x) => typeof x === "string"), L.PHONE.voiceTaken("Dad", "door"), L.PHONE.worth(3, 2), L.PHONE.wasnt(longest), L.PHONE.fromTwin(longest), L.PHONE.was(longest));
    for (const line of lines.filter((x) => x !== null)) expect(line, line).not.toMatch(/[!–—]|undefined|null|NaN|\.\./);
    expect(VOICE_IDS).toHaveLength(10);
    expect(L.heardLine(0, 3, true)).toBe("0 of 3 hear it.");
    expect(L.heardLine(1, 3, true)).toBe("1 of 3 hears it.");
    expect(L.heardLine(3, 3, true)).toBe("All 3 hear it. Did somebody hum?");
    expect(L.heardLine(4, 4, false)).toBe("All 4 hear it.");
    expect(L.saidLine("Dad", null, 3, true)).toBe("The woodpecker isn't taking questions.");
    expect(L.saidLine("Dad", 1, 1, false)).toBe("Dad said yes.");
    expect(L.thanksLine("Dad", "goose", "Mom")).toEqual(["Dad is on goose.", "Thank Mom."]);
    expect(L.thanksLine("Dad", "cat", "Mom")).toEqual(["Dad is on cat at 5 a.m.", "Thank Mom."]);
    expect(L.PHONE.voiceTaken("Dad", "cat")).toBe("Taken. Dad is on cat at 5 a.m., unless you pick again.");
    const o = { performer: "Dad", said: 3, knocks: 0, notes: 3, of: 3, inTime: 96, twin: null, took: false };
    expect(L.outcomeLines(o)).toEqual({ line: "Dad said 3. It was 0.", note: "The knocking was 96% right. It wasn't the knocking." });
    // Nobody gets a bad mark on television.
    expect(L.outcomeLines({ ...o, inTime: 23 }).note).toBe("There was some jazz in there.");
    expect(L.outcomeLines({ ...o, knocks: 1, twin: "Mary Had a Little Lamb", took: true })).toEqual({ line: "Dad said 3. It was 1.", note: "Exactly the same knocks as Mary Had a Little Lamb. That counts." });
  });

  it("hangs up what people had heard instead where it covers neither a face nor another bubble", () => {
    const titles = TUNES.map((t) => t.title);
    const wide = (b: I.Bubble) => Math.max(...b.lines.map(ems)) * I.BUBBLE.type * 16 + I.BUBBLE.air;
    const [mountain, king] = [TUNE.mountain.title, TUNE.king.title];
    for (const people of [3, 4, 5, 6]) {
      const ids = Array.from({ length: people }, (_, i) => `p${i + 1}`);
      const { at } = places({ phase: "reveal", performer: "p1", last: null } as View, ids);
      for (const [i, title] of titles.entries()) {
        // Never more than two of them from five people on.
        const wrong = I.mistakes({ p2: title, p3: titles[(i * 7 + 3) % titles.length], ...(people === 4 ? { p4: titles[(i * 3 + 5) % titles.length] } : {}) }, ids);
        const all = I.bubbles(wrong, at);
        all.forEach((b, k) => {
          const last = all[k - 1];
          expect(b.lines.join(" "), title).toBe(wrong.find((w) => w.who.includes(b.id))!.title);
          if (last && last.y === b.y) expect(b.x - last.x, `${last.lines} / ${b.lines}`).toBeGreaterThanOrEqual((wide(last) + wide(b)) / 2 - 1);
        });
      }
    }
    // On two lines with neighbors of an ordinary size, and clear of the words of the song.
    const four = places({ phase: "reveal", performer: "p1", last: null } as View, ["p1", "p2", "p3", "p4"]).at;
    const said = I.bubbles(I.mistakes({ p2: "Jolly Old Saint Nicholas", p3: mountain }, ["p2", "p3"]), four);
    expect(said.map((b) => b.lines)).toEqual([["Jolly Old", "Saint Nicholas"], ["She'll Be Coming", "'Round the Mountain"]]);
    expect(I.topOf(said)).toBeGreaterThan(245);
    // Two very long ones side by side have to stay narrow.
    expect(I.topOf(I.bubbles(I.mistakes({ p2: king, p3: mountain }, ["p2", "p3"]), four))).toBeLessThan(245);
  });

  it("lists what a crowd had heard instead on three lines, and counts whatever is left", () => {
    const rng = seededRng(5);
    for (let k = 0; k < 200; k++) {
      const wrong = Array.from({ length: k % 10 }, () => ({ title: pickOne(TUNES, rng).title, who: rng() < 0.3 ? ["a", "b"] : ["a"] }));
      const { lines, more } = I.listOf(wrong);
      expect(lines.length).toBeLessThanOrEqual(I.LIST.lines);
      expect(lines.flat()).toEqual(wrong.slice(0, wrong.length - more));
      if (more) expect(lines).toHaveLength(I.LIST.lines);
    }
  });

  it("shows everything in order and before the page turns", () => {
    const at = (taps: number[]) => ({ taps, lead: T.LEAD.reveal });
    for (const play of [null, at([0]), at(E.perfect(TUNES[0])), at(E.tidy(Array.from({ length: 16 }, (_, i) => i * 1700), 16))]) {
      const r = T.revealTimes(play);
      const order = [0, r.alone, r.title, r.words, r.faces, r.line, r.points, r.end];
      expect(order).toEqual([...order].sort((a, b) => a - b));
      // Whoever plays stays at the piano for the last note.
      expect(r.rest).toBeGreaterThanOrEqual(r.line);
      if (play) expect(r.rest).toBeGreaterThan(T.playTimes(play).end - T.RING);
      expect(r.rest).toBeLessThan(r.end - 1);
      // The title and the words are up before the first note.
      expect(r.words).toBeLessThan(T.LEAD.reveal);
      if (play) expect(r.end).toBeGreaterThan(T.playTimes(play).end);
      expect(r.end).toBeLessThan(12);
    }
    for (const t of TUNES) expect(T.revealTimes(at(E.perfect(t))).end, t.id).toBeLessThan(10.5);
    // A TV that hears of a song half a second late still has its first knock.
    expect(Math.min(T.LEAD.replay, T.LEAD.again, T.LEAD.reveal)).toBeGreaterThan(0.5);
    // A second note after the last tap is waited for.
    const taps = E.perfect(TUNE.brahms);
    const tune = E.sing(TUNE.brahms, taps);
    expect(T.playTimes({ taps, tune, lead: 0 }).end).toBeCloseTo(tune.at(-1)!.at / 1000 + T.RING);
    expect(T.playTimes({ taps, tune, lead: 0 }).end).toBeGreaterThan(T.playTimes({ taps, lead: 0 }).end + 0.4);
  });
});

/* ------------------------------------------------------------------ */
/* Can anybody win?                                                    */
/* ------------------------------------------------------------------ */

/** `fuzz`: how badly they hear a rhythm. `melody`: how often they know a tune. `habit`: something they always do. */
interface Style {
  fuzz: number;
  melody: number;
  sloppy: number;
  habit?: "copies" | "mashes" | "waits" | "random";
}
const average: Style = { fuzz: 0.48, melody: 0.9, sloppy: 0.12 };

/** A whole game without a clock: everybody who is asked answers, in a random order. */
function game(styles: Style[], seed: number): { scores: number[]; heard: number; asked: number } {
  const rng = seededRng(seed);
  const seats = styles.map((_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, avatar: i, bot: false, connected: true, gone: false }));
  const t: Table = { now: 0, rng, seats, options: { carols: true }, gameNo: 1, seen: {}, markSeen: () => {}, timer: () => {}, clock: null };
  let s: State = rules.start(t);
  let heard = 0;
  let asked = 0;
  const send = (id: string, m: Move) => {
    const r = rules.move(s, id, m, t);
    if (!isRefusal(r)) s = r;
  };
  for (let i = 0; i < 400 && s.phase !== "over"; i++) {
    const phase = s.phase;
    const by = s.turn >= 0 && s.turn < s.order.length ? s.order[s.turn] : null;
    const song = by ? s.songs[by] : s.last[s.turn - s.order.length];
    const who = s.locked ? [] : rules.waiting(s);
    for (const id of who.map((x) => [rng(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1])) {
      const st = styles[Number(id.slice(1)) - 1];
      if (s.phase === "voice") send(id, { type: "voice", voice: pickOne(VOICE_IDS, rng) });
      else if (s.phase === "song") send(id, { type: "song", song: pickOne(s.offers[id], rng) });
      else if (id === by) {
        if (s.phase !== "live") send(id, { type: "say", n: 2 });
        else send(id, { type: "taps", at: st.habit === "mashes" ? E.perfect(TUNE[song]).map((_, k) => k * 130) : knockLike(E.perfect(TUNE[song]), rng, st.sloppy) });
      } else if (s.pass === 2) send(id, { type: "guess", title: rng() < st.melody ? song : pickOne(s.board, rng) });
      else if (st.habit === "waits") continue;
      else {
        const said = Object.values(s.first);
        send(id, { type: "guess", title: st.habit === "random" ? pickOne(s.board, rng) : st.habit === "copies" && said.length ? said[0] : hear(s.board, s.taps!, null, rng, st.fuzz) });
      }
    }
    // Their taps have moved the game on.
    if (s.phase !== phase) continue;
    if (phase !== "live") s.locked = true;
    if (s.phase === "reveal" && by) {
      heard += s.reveal!.knocks.length;
      asked += s.reveal!.of;
    }
    s = rules.timeout(s, t);
  }
  return { scores: seats.map((x) => s.scores[x.id]), heard, asked };
}

/**
 * Plays this many games: how often each of these wins (a shared win counts for
 * its share), their points per game, and how many of the knocks were heard.
 */
function evening(styles: Style[], games: number): { wins: number[]; points: number[]; heard: number } {
  const wins = styles.map(() => 0);
  const points = styles.map(() => 0);
  let heard = 0;
  let asked = 0;
  for (let seed = 1; seed <= games; seed++) {
    const g = game(styles, seed);
    heard += g.heard;
    asked += g.asked;
    const best = Math.max(...g.scores);
    const top = g.scores.filter((x) => x === best).length;
    g.scores.forEach((x, i) => {
      wins[i] += x === best ? 1 / top / games : 0;
      points[i] += x / games;
    });
  }
  return { wins, points, heard: heard / asked };
}

// Small samples, so that it stays quick; the margins allow for that, and the seeds are fixed.
describe("balance", () => {
  it("lets less than half of the knocks through, and gives four people like each other the same chance", () => {
    const { wins, heard } = evening([average, average, average, average], 40);
    expect(heard).toBeGreaterThan(0.3);
    expect(heard).toBeLessThan(0.55);
    for (const w of wins) expect(w).toBeGreaterThan(0.1);
  }, 30_000);

  it("rewards a good ear without handing it the evening, and rewards no trick", () => {
    const sharp: Style = { fuzz: 0.28, melody: 0.97, sloppy: 0.06 };
    const { wins } = evening([sharp, average, average, average], 40);
    expect(wins[0]).toBeGreaterThan(0.25);
    expect(wins[0]).toBeLessThan(0.7);
    // Who wins is mostly luck in fifteen games, so this looks at the points. (A sharp ear is worth 1.19 times the others over 600 games, copying 0.98.)
    for (const habit of ["copies", "mashes", "waits", "random"] as const) {
      const { points } = evening([{ ...average, habit }, average, average, average], 15);
      expect(points[0], habit).toBeLessThan(((points[1] + points[2] + points[3]) / 3) * 1.15);
    }
  }, 30_000);
});
