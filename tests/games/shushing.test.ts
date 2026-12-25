/**
 * Shushing Counts: how she sleeps, what a line is worth, the phone that
 * listens, the awkward moments, the lines themselves, and a room full of
 * made-up gigglers to see whether any way of playing beats the others.
 */

import { describe, expect, it } from "vitest";
import { MEMBERS } from "@/components/cast/members";
import { pickOne, seededRng } from "@/game/rng";
import { ASIDES } from "@/games/shushing/content/asides";
import { EXCHANGES } from "@/games/shushing/content/exchanges";
import { SCENES } from "@/games/shushing/content/scenes";
import { SOLOS } from "@/games/shushing/content/solos";
import { deal, newDeck, speakersFor, type Script } from "@/games/shushing/deal";
import { ABOVE, clear, decibels, faint, fresh, hear, hushed, newEar, report, type Ear } from "@/games/shushing/ear";
import {
  accused,
  ALL_OUT,
  anyway,
  armOrder,
  AWAKE_SHOW,
  BEHIND,
  calmTimes,
  enough,
  FINE,
  fineTimes,
  FIRST,
  firstPays,
  GRACE,
  HUSH_AFTER,
  HUSH_LEAST,
  hurryAt,
  LAG,
  longest,
  neediest,
  nextNerves,
  NERVES,
  OPENS,
  PRACTICE,
  settle,
  sleeper,
  speaking,
  stageOf,
  STAGES,
  STRETCHES,
  stretchSeconds,
  timesOf,
} from "@/games/shushing/engine";
import { hintFor, whereAmI } from "@/games/shushing/hints";
import { fill, mentions, piecesOf, template, THINGS, wording } from "@/games/shushing/lines";
import meta from "@/games/shushing/meta";
import rules, { type Move, type State, type View } from "@/games/shushing/rules";
import { agreed, curve, levelAt, merge, sleepAt, wakesAt, without, type Span } from "@/games/shushing/sleep";
import { balloonFor, buttonsCount, headOf, linesIn, placesToPoint, placesToTalk, shownAt, soundBy } from "@/games/shushing/stage";
import { isRefusal, type PlayerId, type Seat, type Table } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { returnTable } from "@/hub/table";
import { TestTable, type AnyRules } from "../hub/harness";

const her = { start: 25, lift: 10, sink: 5 };

describe("the librarian", () => {
  it("rises with sound, sinks in silence and never sinks below fast asleep", () => {
    const sound: Span[] = [[1, 3], [10, 11]];
    expect(sleepAt(sound, her, 1)).toBeCloseTo(20);
    expect(sleepAt(sound, her, 3)).toBeCloseTo(40);
    expect(sleepAt(sound, her, 5)).toBeCloseTo(30);
    expect(sleepAt(sound, her, 9.5)).toBeCloseTo(7.5);
    expect(sleepAt(sound, her, 30)).toBe(0);
    expect(sleepAt([], her, 60)).toBe(0);
  });

  it("wakes at a hundred and stays awake", () => {
    expect(wakesAt([[0, 7]], her, 10)).toBeNull();
    expect(wakesAt([[0, 8]], her, 10)).toBeCloseTo(7.5);
    expect(sleepAt([[0, 8]], her, 20)).toBe(100);
    // Not if the library closes first.
    expect(wakesAt([[0, 8]], her, 7)).toBeNull();
  });

  it("reads the same from a curve as moment by moment", () => {
    const rng = seededRng(4);
    for (let k = 0; k < 40; k++) {
      const sound = merge(Array.from({ length: 6 }, (): Span => [rng() * 14, 0]).map(([a]): Span => [a, a + rng() * 1.5]));
      const corners = curve(sound, her, 16);
      let level = her.start;
      let awake = false;
      let worst = 0;
      for (let t = 0; t < 16; t += 0.01) {
        if (!awake) worst = Math.max(worst, Math.abs(levelAt(corners, t) - level));
        level = Math.max(0, level + (sound.some(([a, b]) => t >= a && t < b) ? her.lift : -her.sink) * 0.01);
        awake ||= level >= 100;
      }
      expect(worst).toBeLessThan(1);
    }
  });

  it("hears four people laughing as one noise, and a breath as no silence", () => {
    expect(merge([[1, 2], [1.5, 3], [1.2, 1.4], [3.1, 4], [6, 6]])).toEqual([[1, 4]]);
    expect(without([[1, 5]], [[2, 3], [4.5, 9]])).toEqual([[1, 2], [3, 4.5]]);
  });

  it("only believes in a laugh that two buttons agree on", () => {
    const tells = [
      { who: "a", from: 1, to: 4 },
      { who: "b", from: 2, to: 3 },
      { who: "c", from: 2.5, to: 6 },
      // Twice on the same phone is still one person.
      { who: "d", from: 8, to: 10 },
      { who: "d", from: 8.5, to: 10 },
    ];
    expect(agreed(tells, 2)).toEqual([[2, 4]]);
    expect(agreed(tells, 3)).toEqual([[2.5, 3]]);
    expect(agreed(tells, 1)).toEqual([[1, 6], [8, 10]]);
    expect(agreed([], 2)).toEqual([]);
  });

  it("sleeps deeper after being woken, lighter after a quiet stretch, and much the same for the last conversation", () => {
    const woken = { woke: 4, peak: 100 };
    const quiet = { woke: null, peak: 50 };
    expect(nextNerves(1, woken, 15, 1)).toBeLessThan(nextNerves(1, { woke: 14, peak: 100 }, 15, 1));
    expect(nextNerves(1, { woke: 14, peak: 100 }, 15, 1)).toBeLessThan(1);
    expect(nextNerves(1, quiet, 15, 1)).toBeGreaterThan(nextNerves(1, { woke: null, peak: 90 }, 15, 1));
    for (const how of [woken, quiet]) {
      expect(nextNerves(1, how, 15, 5)).toBeGreaterThanOrEqual(NERVES.steady);
      expect(nextNerves(1, how, 15, 5)).toBeLessThanOrEqual(1);
    }
    let n: number = NERVES.first;
    for (let i = 0; i < 20; i++) n = nextNerves(n, quiet, 15, 1);
    expect(n).toBe(NERVES.high);
  });

  it.each([2, 3, 4, 5, 6])("lets %i people say their lines if they space them out, but not with a lot of laughing", (n) => {
    const talk = n * 1.9;
    const long = stretchSeconds(talk, 3);
    const sleep = sleeper(n, talk, n, 1);
    const gap = (long - OPENS - talk - 0.5) / n;
    const lines = Array.from({ length: n }, (_, i): Span => [OPENS + i * (1.9 + gap), OPENS + i * (1.9 + gap) + 1.9]);
    expect(wakesAt(merge(lines), sleep, long)).toBeNull();
    // One two-second laugh in the last gap can be survived. Six seconds of it can't.
    expect(wakesAt(merge([...lines, [lines[n - 1][1], lines[n - 1][1] + 6]]), sleep, long + 7)).not.toBeNull();
    expect(long).toBeGreaterThanOrEqual(10);
    expect(long).toBeLessThanOrEqual(24);
    // One after the other, a second for the news and a second to pluck up courage: it has to fit.
    expect(long).toBeGreaterThan(OPENS + 0.5 + talk + (n - 1) * 1.2);
  });
});

describe("what a line is worth", () => {
  const quietly = { start: 0, lift: 10, sink: 5 };

  it("pays 1, 2 or 3 by how near she was when the line began", () => {
    expect(STAGES.map((s) => s.pays)).toEqual([1, 2, 3]);
    expect([0, 34.9, 35, 59.9, 60, 99].map(stageOf)).toEqual([0, 0, 1, 1, 2, 2]);
    const out = settle({
      stretch: 1,
      sound: [[0, 8]],
      her: quietly,
      closing: 12,
      holds: { a: { from: 0, to: 1.5 }, b: { from: 4, to: 5 }, c: { from: 6.5, to: 8 } },
      speakers: ["a", "b", "c", "d"],
    });
    expect(out.points).toEqual({ a: 1 + FIRST, b: 2, c: 3, d: 0 });
    // Going first is worth as much as waiting until she stirs, and the eyelid more than either.
    expect(out.points.a).toBe(out.points.b);
    expect(out).toMatchObject({ woke: null, all: false, clash: false });
    expect(out.peak).toBeCloseTo(80);
  });

  it("goes by what the TV showed a moment ago", () => {
    // She has sunk from 62 to 57 in the second it takes to press the button.
    const at = (from: number) => settle({ stretch: 3, sound: [[0, 6.2]], her: quietly, closing: 20, holds: { a: { from, to: from + 1 } }, speakers: ["a", "b"] }).said[0].stage;
    expect(at(7.2)).toBe(2);
    expect(at(8.5)).toBe(1);
  });

  const sound: Span[] = [[1, 2], [3, 4]];
  const holds = { a: { from: 3, to: 4 }, b: { from: 1, to: 2 } };
  const two = (over: Partial<Parameters<typeof settle>[0]>) => settle({ stretch: 1, sound, her: quietly, closing: 9, holds, speakers: ["a", "b"], ...over });

  it("adds one for whoever breaks the silence, and one for everybody if every line is out", () => {
    const both = two({});
    expect(both.said.map((s) => [s.id, s.first])).toEqual([["b", true], ["a", false]]);
    expect(both).toMatchObject({ all: true, points: { a: 1 + ALL_OUT, b: 1 + FIRST + ALL_OUT } });
    expect(two({ speakers: ["a", "b", "c"] })).toMatchObject({ all: false, points: { a: 1, b: 1 + FIRST, c: 0 } });
    expect(two({ sound: [], holds: {}, speakers: [] })).toMatchObject({ all: false, said: [], points: {} });
  });

  it("calls nobody first if two began at once, or if somebody had to begin anyway", () => {
    const over = two({ tries: [{ from: 1.2, to: 2.3, why: "together" }] });
    expect(over).toMatchObject({ clash: true, points: { a: 1 + ALL_OUT, b: 1 + ALL_OUT } });
    expect(over.said.some((x) => x.first)).toBe(false);
    // Talking over the second line takes nothing from the first, and nor does a whisper.
    expect(two({ tries: [{ from: 3.2, to: 4.3, why: "together" }] })).toMatchObject({ clash: false, points: { b: 1 + FIRST + ALL_OUT } });
    expect(two({ tries: [{ from: 1.2, to: 2.3, why: "unheard" }] })).toMatchObject({ clash: false });
    // Nor does whoever talks into the end of it, a second after everybody has heard who was first.
    expect(two({ holds: { ...holds, b: { from: 1, to: 2.8 } }, tries: [{ from: 2, to: 3.4, why: "together" }] })).toMatchObject({ clash: false, points: { b: 1 + FIRST + ALL_OUT } });
    expect([1, 2, 3, 4, 5, 6].map(firstPays)).toEqual([true, true, false, false, false, false]);
    expect(two({ stretch: 3 }).points).toEqual({ a: 1 + ALL_OUT, b: 1 + ALL_OUT });
  });

  it("pays nothing to whoever let the others go ahead, or holding them up would pay", () => {
    const long = { stretch: 3, sound: [[2, 9]] as Span[], closing: 12, holds: { a: { from: 8, to: 9 }, b: { from: 2, to: 4 }, c: { from: 6.5, to: 7.8 } }, speakers: ["a", "b", "c"], turns: true };
    const out = two(long);
    expect(out.said.map((x) => [x.id, x.late, x.stage])).toEqual([["b", false, 0], ["c", false, 1], ["a", true, 0]]);
    expect(out.points).toEqual({ b: 1 + ALL_OUT, c: 2 + ALL_OUT, a: ALL_OUT });
    // On the first night there is no order, so nobody is late.
    expect(two({ ...long, turns: false }).said.map((x) => x.stage)).toEqual([0, 1, 2]);
    // A try counts as going ahead too.
    expect(two({ ...long, holds: { a: long.holds.a }, tries: [{ who: "b", from: 2, to: 4, why: "unheard" }] }).said[0]).toMatchObject({ late: true, stage: 0 });
    // Whoever tried in time isn't late, but whispering on purpose and saying it again when she's more awake doesn't pay either.
    expect(two({ ...long, tries: [{ who: "a", from: 1, to: 2, why: "unheard" }] }).said[2]).toMatchObject({ id: "a", from: 8, late: false, stage: 0 });
  });

  it("pays an audience that kept quiet, but only when everything got out", () => {
    expect(two({ audience: ["x", "y"] }).points).toMatchObject({ x: ALL_OUT, y: ALL_OUT });
    expect(two({ audience: ["x"], speakers: ["a", "b", "c"] }).points).toMatchObject({ x: 0 });
    expect(two({ audience: ["x"], sound: [[1, 8.9]], her: { start: 50, lift: 10, sink: 5 } })).toMatchObject({ points: { x: 0, a: 0 } });
  });

  it("counts double on the last night", () => {
    expect([1, 2, 3, 4, 5, 6].map(timesOf)).toEqual([1, 1, 1, 1, 2, 2]);
    expect(two({ stretch: 6, holds: { a: holds.a }, speakers: ["a"], audience: ["x"] }).points).toEqual({ a: (1 + ALL_OUT) * 2, x: ALL_OUT * 2 });
  });

  it("is worth nothing at all once she is awake, and marks the noise nobody signed for", () => {
    const out = settle({ stretch: 1, sound: [[1, 3], [5, 15]], her: { start: 20, lift: 10, sink: 5 }, closing: 16, holds: { a: { from: 1, to: 3 } }, speakers: ["a", "b"] });
    expect(out.woke).toBeCloseTo(12.5);
    expect(out.points).toEqual({ a: 0, b: 0 });
    expect(out.said).toHaveLength(1);
    expect(out.mystery).toEqual([[5, 15]]);
    // Whoever tried and didn't count was seen trying. That's no mystery.
    expect(settle({ stretch: 1, sound: [[1, 3], [5, 7]], her, closing: 16, holds: {}, speakers: ["a"], tries: [{ from: 5, to: 7, why: "together" }] }).mystery).toEqual([[1, 3]]);
  });

  it("only fines somebody who stands out", () => {
    expect(accused({ a: "b", c: "b", b: "a" })).toBe("b");
    expect(accused({ a: "b", b: "a" })).toBeNull();
    expect(accused({ a: "b", b: "a", c: "b", d: "a" })).toBeNull();
    expect(accused({})).toBeNull();
  });

  it("hands the last fine to whoever has least", () => {
    expect(neediest({ a: 9, b: 2, c: 5 }, ["a", "c"])).toEqual(["c"]);
    expect(neediest({ a: 9, b: 2, c: 2 }, ["a", "b", "c"])).toEqual(["b", "c"]);
  });

  it("asks for about as long as the words take", () => {
    const llama = "Not in front of the llama.";
    expect(speaking(llama)).toBeCloseTo(2.07);
    // One loud word and a mumble isn't enough. "Dig." is.
    expect(enough(llama)).toBeGreaterThan(0.7);
    expect(enough("Dig.")).toBe(0.3);
    expect(longest(llama)).toBeGreaterThan(speaking(llama) * 2);
    expect(longest("Dig.")).toBe(2.5);
    expect(hurryAt(llama, 16)).toBeCloseTo(11.43);
    // The last one in a conversation can still say theirs if nobody before them did. The second one has to leave room for the rest.
    const scene = Object.values(SCENES)[0];
    const opens = [1, 2, 3].map((i) => anyway(17, scene.slice(i)));
    expect(17 - opens[2]).toBeGreaterThan(speaking(scene[3]) + 1);
    expect(opens[1]).toBeLessThan(opens[2] - 2);
    expect(opens[0]).toBeGreaterThan(OPENS + 2);
    expect(anyway(5, scene)).toBe(OPENS);
  });

  it("has shows that run forward and don't take all night", () => {
    for (let n = 0; n <= 10; n++) {
      const calm = calmTimes(Math.min(n, 6), n > 0);
      const beats = [0, ...calm.gains, ...(calm.bonus === null ? [] : [calm.bonus]), calm.end];
      expect([...beats].sort((a, b) => a - b)).toEqual(beats);
      expect(calm.end).toBeLessThan(7);
      const fine = fineTimes(n);
      expect(fine.arms).toHaveLength(n);
      expect(fine.verdict).toBeGreaterThan(fine.arms.at(-1) ?? 0);
      expect(fine).toMatchObject({ gift: null });
      expect(fine.end).toBeLessThan(6);
      const handed = fineTimes(n, true);
      expect(handed.gift).toBeGreaterThan(handed.verdict + 1);
      expect(handed.end).toBeLessThan(8);
    }
    expect(AWAKE_SHOW.end).toBeLessThan(6);
  });

  it("points at whoever pays last, and keeps everybody waiting for the last finger", () => {
    const votes = { a: "b", b: "a", c: "b", d: "c" };
    expect(armOrder(votes, "b")).toEqual(["b", "d", "a", "c"]);
    expect(armOrder(votes, null)).toEqual(["a", "b", "c", "d"]);
    const { arms } = fineTimes(4);
    expect(arms[3] - arms[2]).toBeCloseTo(arms[1] - arms[0] + 0.5);
  });
});

/* ------------------------------------------------------------------ */

describe("the phone on the table", () => {
  /** Plays loudness into it, forty times a second, and collects what it reports. */
  function listenTo(ear: Ear, seconds: number, loud: (t: number) => number) {
    const sent: NonNullable<ReturnType<typeof report>>[] = [];
    for (let t = 0; t <= seconds; t += 0.025) {
      hear(ear, t, loud(t));
      const r = report(ear);
      if (r) sent.push(r);
    }
    return sent;
  }
  const room = (db = -52) => {
    const ear = newEar();
    for (let i = 0; i < 120; i++) hushed(ear, db + Math.sin(i) * 1.5);
    return fresh(ear);
  };
  const during = (spans: readonly Span[], high = -25, low = -52) => (t: number) => (spans.some(([a, b]) => t >= a && t < b) ? high : low);
  /** What the rules would have made of all those reports. */
  const heard = (sent: ReturnType<typeof listenTo>) => {
    let all: Span[] = [];
    for (const r of sent) all = merge([...all.filter((s) => s[0] < r.since).map(([a, b]): Span => [a, Math.min(b, r.since)]), ...r.spans], 0.02);
    return all;
  };

  it("finds a voice to within a tenth of a second, and ignores taps and cups", () => {
    const ear = room();
    const got = heard(listenTo(ear, 12, during([[1, 2.4], [4, 4.08], [6, 8.5], [10, 10.1]])));
    expect(got).toHaveLength(2);
    [[1, 2.4], [6, 8.5]].forEach(([a, b], i) => {
      expect(Math.abs(got[i][0] - a)).toBeLessThan(0.1);
      expect(Math.abs(got[i][1] - b)).toBeLessThan(0.1);
    });
    expect(clear(ear)).toBe(true);
  });

  it("reports at most twice a second, and never goes quiet for long", () => {
    const sent = listenTo(room(), 20, during([[1, 1.4], [1.7, 2], [2.4, 3], [8, 12]]));
    for (let i = 1; i < sent.length; i++) {
      expect(sent[i].upTo - sent[i - 1].upTo).toBeGreaterThan(0.45);
      expect(sent[i].upTo - sent[i - 1].upTo).toBeLessThan(1.1);
    }
    expect(sent.length).toBeLessThan(34);
  });

  it("doesn't need every report to arrive", () => {
    const sounds: Span[] = [[1, 2], [3, 4.5], [7, 7.5], [9, 11]];
    const all = listenTo(room(), 14, during(sounds));
    expect(heard(all.filter((_, i) => i % 3 !== 1))).toEqual(heard(all));
  });

  it("has nothing to say about the time before it was switched on", () => {
    // Reloaded five seconds into a stretch, in the middle of a laugh.
    const sent: NonNullable<ReturnType<typeof report>>[] = [];
    const ear = room();
    for (let t = 5; t <= 9; t += 0.025) {
      hear(ear, t, during([[3, 6]])(t));
      const r = report(ear);
      if (r) sent.push(r);
    }
    expect(Math.min(...sent.map((r) => r.since))).toBeGreaterThanOrEqual(5);
    expect(heard([{ type: "heard", since: 0, upTo: 4.8, on: true, spans: [[3, 4.8]] }, ...sent])[0]).toEqual([3, 4.8]);
  });

  it("doesn't take a phone call for a very long laugh", () => {
    const ear = room();
    listenTo(ear, 2, during([[1.5, 3]]));
    // Four seconds without a single measurement, and then it is quiet.
    for (let t = 6; t <= 8; t += 0.025) hear(ear, t, -52);
    expect(ear.spans).toHaveLength(1);
    expect(ear.spans[0][1]).toBeLessThan(2.1);
  });

  it("gets used to a dishwasher, but not to a voice", () => {
    const ear = room();
    const got = heard(listenTo(ear, 30, (t) => (t < 3 ? -52 : (t > 20 && t < 22 ? -20 : -38))));
    expect(got.reduce((n, [a, b]) => n + b - a, 0)).toBeLessThan(10);
    expect(got.at(-1)![0]).toBeCloseTo(20, 0);
    expect(ear.hush).toBeGreaterThan(-45);
  });

  it("admits it when a voice is hardly louder than the room", () => {
    const ear = room(-34);
    listenTo(ear, 6, during([[1, 4]], -34 + ABOVE + 1, -34));
    expect(clear(ear)).toBe(false);
    expect(faint(ear)).toBe(true);
    // Nobody has said a word: that isn't the room's fault.
    const mute = room();
    listenTo(mute, 3, during([]));
    expect(faint(mute)).toBe(false);
  });
});

/* ------------------------------------------------------------------ */

describe("the microphone", () => {
  const rng = seededRng(9);
  const noise = (rms: number, n = 2048) => Array.from({ length: n }, () => (rng() * 2 - 1) * rms * Math.sqrt(3));

  it("turns samples into decibels", () => {
    expect(decibels([])).toBe(-90);
    expect(decibels(new Float32Array(2048))).toBe(-90);
    expect(decibels([1, -1, 1, -1])).toBeCloseTo(0);
    expect(decibels(noise(0.1))).toBeCloseTo(-20, 0);
    // Twice as loud is six more.
    expect(decibels(noise(0.02)) - decibels(noise(0.01))).toBeCloseTo(6, 0);
  });

  it("hears a sentence in a room with a fridge in it, syllables and all", () => {
    const ear = newEar();
    for (let i = 0; i < 80; i++) hushed(ear, decibels(noise(0.002)));
    const voice = (t: number) => (t > 2 && t < 4 ? (t % 0.18 < 0.12 ? 0.06 : 0.02) : 0);
    for (let t = 0; t < 6; t += 0.033) hear(ear, t, decibels(noise(Math.hypot(0.002, voice(t)))));
    expect(ear.spans).toHaveLength(1);
    expect(ear.spans[0][0]).toBeCloseTo(2, 0);
    expect(ear.spans[0][1]).toBeCloseTo(4, 0);
    expect(clear(ear)).toBe(true);
  });
});

describe("the screens", () => {
  const six = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
  const view = (over: Partial<View>): View => ({ phase: "stretch", stretch: 1, night: 1, speakers: ["a", "b"], bubbles: [], again: {}, lastCall: 14, closing: 14, early: false, ear: null, deaf: false, upTo: 0, base: 0, sound: [], on: false, ...over }) as View;
  const line = (over: Partial<NonNullable<View["line"]>> = {}): View["line"] => ({ text: "My pillow tastes different.", cue: null, opens: 2, turn: false, waited: false, late: false, longest: 3, missed: null, ...over });

  it("finds a place for everybody, and nobody's words leave the picture", () => {
    for (let n = 2; n <= 10; n++) {
      const ids = six.slice(0, n);
      const talk = placesToTalk(ids.slice(0, Math.min(n, 6)), ids.slice(6));
      const point = placesToPoint(ids);
      for (const id of ids) for (const places of [talk, point]) expect(places[id].x, `${id} of ${n}`).toBeGreaterThan(40);
      for (const id of ids.slice(0, 6)) {
        const box = balloonFor(talk[id], talk, "Somebody should tell Grandma Jo about the goose.", false);
        expect(box.x).toBeGreaterThanOrEqual(-16);
        expect(box.x + box.w).toBeLessThanOrEqual(1232);
        expect(box.bottom).toBeLessThan(headOf(talk[id]) + 1);
        expect(box.type).toBeGreaterThanOrEqual(1.4);
      }
    }
  });

  it("has room for every word of every line on every seat", () => {
    const longest = { name: "Christopher", avatar: THINGS.indexOf([...THINGS].sort((a, b) => ems(b) - ems(a))[0]) };
    const lines = [SOLOS, ASIDES, EXCHANGES, SCENES].flatMap((book) => Object.values<string | readonly string[]>(book).flat()).map((text) => fill(text, longest));
    for (let n = 3; n <= 6; n++) {
      const ids = six.slice(0, n);
      const places = placesToTalk(ids, []);
      for (const id of ids)
        for (const text of lines)
          for (const answers of [false, true]) {
            const { w, type } = balloonFor(places[id], places, text, answers);
            expect(linesIn(`“${text}”`, w, type), `${text} (${id} of ${n})`).toBeLessThan(Infinity);
          }
    }
  });

  it("shows her a second late, but never later than closing time", () => {
    expect(shownAt({ base: 3, closing: 14 }, 2)).toBe(4);
    expect(shownAt({ base: 3, closing: 14 }, 20)).toBe(14);
    // Still loud in the last report: it goes on. A report that is too old says nothing.
    expect(soundBy(view({ ear: "a", sound: [[2, 4]], on: true, upTo: 4 }), 5)).toEqual([[2, 5]]);
    expect(soundBy(view({ ear: "a", sound: [[2, 4]], on: false, upTo: 4 }), 5)).toEqual([[2, 4]]);
    // Buttons only report now and then, and nobody knows of anything after that.
    expect(soundBy(view({ sound: [[2, 4]], on: true, upTo: 5.6 }), 4.9)).toEqual([[2, 4.9]]);
    expect(soundBy(view({ sound: [[2, 4]], on: true, upTo: 6.6 }), 5.9)).toEqual([[2, 4]]);
  });

  it("brings out the second button by itself when the phone on the table has gone quiet", () => {
    expect(buttonsCount(view({}), 1)).toBe(true);
    expect(buttonsCount(view({ ear: "a", upTo: 3 }), 6.9)).toBe(false);
    expect(buttonsCount(view({ ear: "a", upTo: 3 }), 7.1)).toBe(true);
    expect(buttonsCount(view({ ear: "a", deaf: true, upTo: 3 }), 4)).toBe(true);
  });

  it("knows where I am with my line", () => {
    const at = (v: Partial<View>, t: number, held = false) => whereAmI(view({ line: line(), ...v }), "a", t, held, null);
    const mine = { id: "a", from: 3, to: 5, on: false, ok: false, tap: false, text: null };
    expect(at({}, 1)).toBe("locked");
    expect(at({}, 3)).toBe("free");
    expect(at({}, 15)).toBe("closed");
    // Whoever is talking at closing time may finish.
    expect(at({}, 15, true)).toBe("held");
    expect(at({ bubbles: [mine] }, 6)).toBe("said");
    expect(at({ bubbles: [{ ...mine, tap: true }] }, 6)).toBe("tapped");
    expect(at({ phase: "read" }, 0)).toBe("locked");
  });

  it("says one thing at a time above the button, the most urgent first", () => {
    const hint = (v: Partial<View>, t: number, where: Parameters<typeof hintFor>[3] = "free") => hintFor(view({ line: line(), ...v }), "a", t, where);
    expect(hint({}, 1, "locked")).toBe("Let it get quiet first.");
    expect(hint({}, 3)).toBe("First to speak gets 1 more.");
    expect(hint({ again: { a: "unheard" } }, 12)).toMatch(/^Too quiet to count/);
    expect(hint({}, 13)).toBe("Closing time.");
    const later = { night: 2, stretch: 3, speakers: ["b", "a"] };
    expect(hint({ ...later, line: line({ cue: "Is that your foot?", opens: 9 }) }, 4, "locked")).toBe("Wait for your question.");
    expect(hint({ ...later, line: line({ cue: "Is that your foot?", opens: 4, turn: true }) }, 5)).toBe("They asked. Go on.");
    expect(hint({ ...later, line: line({ opens: 9 }) }, 4, "locked")).toBe("Not yet. Let them finish.");
    for (const text of [hint({}, 1, "said"), hint({ early: true }, 1, "said"), hint({}, 1, "closed"), hint({}, 1, "tapped")]) expect(text).toBeTruthy();
  });
});

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

describe("who says what", () => {
  it.each([1, 2, 3, 4, 5, 6])("gives each of %i people one line, and every answer somebody to answer", (n) => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = seededRng(seed);
      const deck = newDeck(rng, {});
      const sooner: Record<PlayerId, number> = {};
      const scores = Object.fromEntries(ids(n).map((id, i) => [id, i * 3]));
      let last: Script = {};
      const seen = new Set<string>();
      for (let stretch = 1; stretch <= STRETCHES; stretch++) {
        const { script, used } = deal({ stretch, speakers: ids(n), room: ids(n), deck, sooner, last, scores, rng });
        const order = Object.keys(script);
        expect([...order].sort()).toEqual(ids(n));
        for (const [id, part] of Object.entries(script)) {
          expect(template(part.key).length).toBeGreaterThan(2);
          expect(part.about).not.toBe(id);
          if (mentions(part.key.split(":").slice(0, 2).join(":"))) expect(ids(n)).toContain(part.about);
          // You can only answer whoever spoke right before you.
          if (part.cue) expect(part.cue).toBe(part.after);
        }
        // From night two on it goes round, one after the other, and everybody is part of a conversation.
        expect(order.map((id) => script[id].after)).toEqual(order.map((_, i) => (stretch <= 2 || n === 1 || i === 0 ? null : order[i - 1])));
        const talking = Object.entries(script).filter(([id, p]) => p.cue || Object.values(script).some((x) => x.cue === id));
        expect(talking).toHaveLength(stretch <= 2 || n === 1 ? 0 : n);
        if (stretch === 4 && n >= 4) for (const [id, p] of Object.entries(script)) if (p.cue) expect(last[id].cue === p.cue || last[p.cue].cue === id).toBe(false);
        for (const u of used) {
          expect(seen.has(u)).toBe(false);
          seen.add(u);
        }
        last = script;
        // Speaking early pays less, so it goes round.
        const counts = ids(n).map((id) => sooner[id] ?? 0);
        if (stretch === 4) expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual([0, 0, 0, 2, 2, 4, 4][n]);
      }
    }
  });

  it.each([3, 4, 5, 6])("lets whoever is ahead open the last conversation, and whoever is behind finish it, with %i", (n) => {
    const scores = Object.fromEntries(ids(n).map((id, i) => [id, (i * 7) % 10]));
    const { script } = deal({ stretch: 6, speakers: ids(n), room: ids(n), deck: newDeck(seededRng(1), {}), sooner: {}, last: {}, scores, rng: seededRng(2) });
    const order = Object.keys(script);
    expect(order).toEqual(ids(n).sort((a, b) => scores[b] - scores[a]));
    const kinds = order.map((id) => script[id].key.split(":")[0]);
    expect(kinds).toEqual({ 3: ["scene", "scene", "scene"], 4: Array(4).fill("scene"), 5: [...Array(4).fill("scene"), "aside"], 6: ["pair", "pair", ...Array(4).fill("scene")] }[n]);
  });

  it.each([7, 8, 9, 10])("takes turns with %i people, three lines each", (n) => {
    const spoken: Record<PlayerId, number> = {};
    let before: PlayerId[] = [];
    const rng = seededRng(n);
    for (let stretch = 1; stretch <= STRETCHES; stretch++) {
      const now = speakersFor(stretch, ids(n), spoken, before, rng);
      expect(now.length).toBeLessThanOrEqual(5);
      expect(now.length).toBeGreaterThanOrEqual(3);
      if (stretch % 2 === 0) expect(now.some((id) => before.includes(id))).toBe(false);
      for (const id of now) spoken[id] = (spoken[id] ?? 0) + 1;
      before = now;
    }
    expect(ids(n).map((id) => spoken[id])).toEqual(ids(n).map(() => 3));
  });

  it.each([7, 8, 9, 10])("never leaves a second stretch to the one or two of %i people who were away for the first", (n) => {
    for (let away = 1; away <= n - 3; away++) {
      const first = speakersFor(1, ids(n).slice(away), {}, [], seededRng(away));
      const now = speakersFor(2, ids(n), Object.fromEntries(first.map((id) => [id, 1])), first, seededRng(away));
      expect(now.length).toBeGreaterThanOrEqual(3);
      expect(now.length).toBeLessThanOrEqual(6);
      // Whoever was away comes first.
      expect(ids(away).filter((id) => now.includes(id)).length).toBe(Math.min(away, now.length));
    }
  });

  it("brings nothing back that this house has heard, as long as there is something new", () => {
    const seen: Record<string, number> = {};
    for (let game = 1; game <= 12; game++) {
      const deck = newDeck(seededRng(game), seen);
      for (const p of [...deck.solo.slice(0, 9), ...deck.pair.slice(0, 7), ...deck.scene.slice(0, 1)]) {
        expect(seen[p]).toBeUndefined();
        seen[p] = game;
      }
    }
  });
});

describe("the last conversation", () => {
  it.each([3, 4])("is never about somebody when all %i of them are in it, however often a house has played", (n) => {
    const all = ids(n);
    const seen: Record<string, number> = {};
    for (let game = 1; game <= 70; game++) {
      const rng = seededRng(game);
      const { used } = deal({ stretch: STRETCHES, speakers: all, room: all, deck: newDeck(rng, seen), sooner: {}, last: {}, scores: {}, rng });
      expect(used.filter(mentions), `game ${game}`).toEqual([]);
      for (const piece of used) seen[piece] = game;
    }
  });
});

describe("the lines", () => {
  const solos = Object.values(SOLOS);
  const asides = Object.values(ASIDES);
  const pairs = Object.values(EXCHANGES);
  const scenes = Object.values(SCENES);
  const all = [...solos, ...asides, ...pairs.flat(), ...scenes.flat()];

  it("are enough for a long winter", () => {
    expect(solos.length).toBeGreaterThanOrEqual(120);
    expect(pairs.length).toBeGreaterThanOrEqual(190);
    expect(scenes.length).toBeGreaterThanOrEqual(48);
    expect(asides.length).toBeGreaterThanOrEqual(40);
    expect(piecesOf("pair").filter(mentions).length).toBeGreaterThanOrEqual(15);
    expect(piecesOf("solo").filter(mentions).length).toBeGreaterThanOrEqual(15);
    // Two people alone need lines that aren't about a third.
    expect(piecesOf("scene").filter((p) => !mentions(p)).length).toBeGreaterThan(40);
  });

  it("are short enough to say in one breath and to read at arm's length", () => {
    for (const line of all) {
      expect(line.length, line).toBeLessThanOrEqual(52);
      expect(line.split(" ").length, line).toBeLessThanOrEqual(10);
      expect(speaking(line), line).toBeLessThanOrEqual(3.2);
    }
  });

  it("are written plainly: whole sentences, no shouting, nothing a phone can't show", () => {
    for (const line of all) {
      expect(line, line).toMatch(/^[A-Z{].*[.?]$/);
      expect(line, line).toMatch(/^[\x20-\x7e]+$/);
      expect(line, line).not.toMatch(/!|"|\s\s/);
      expect(line.replace(/\{(name|thing)\}/g, ""), line).not.toMatch(/[{}]/);
    }
    for (const [, answer] of pairs) expect(answer.length).toBeGreaterThan(2);
  });

  it("are all different", () => {
    const plain = (s: string) => s.toLowerCase().replace(/[^a-z{}]/g, "");
    expect(new Set(all.map(plain)).size).toBe(all.length);
  });

  it("have ids that can be found again", () => {
    for (const kind of ["solo", "aside", "pair", "scene"] as const)
      for (const piece of piecesOf(kind)) {
        expect(piece).toMatch(/^[a-z]+:[a-z-]+$/);
        const n = { solo: 1, aside: 1, pair: 2, scene: 4 }[kind];
        expect(wording(piece)).toHaveLength(n);
        for (let i = 0; i < n; i++) expect(template(`${piece}:${i}`)).toBe(wording(piece)[i]);
      }
  });

  it("know what every character in the cast is called", () => {
    expect(THINGS).toHaveLength(MEMBERS.length);
    expect(new Set(THINGS).size).toBe(THINGS.length);
    // The cast describes itself at length ("egg in a bowler hat"). Every short name has to come from there.
    const odd = MEMBERS.map((m, i) => [m.what, THINGS[i]]).filter(([what, thing]) => !what.includes(thing));
    expect(odd.map(([, thing]) => thing)).toEqual(["herring", "duck", "popsicle", "dice"].filter((x) => odd.some(([, t]) => t === x)));
    expect(fill("{name} and the {thing}. {name}.", { name: "Gran", avatar: 0 })).toBe("Gran and the pickle. Gran.");
    expect(fill("Not now, {name}.", null)).toBe("Not now, somebody.");
  });
});

/* ------------------------------------------------------------------ */

type Opts = { seed?: number; listen?: boolean };
const table = (people: number, opts: Opts = {}) => new TestTable(meta, rules as AnyRules, { people, bots: 0, seed: opts.seed ?? 1, options: { listen: opts.listen ?? false } });
const state = (t: TestTable) => t.table.state as State;
const view = (t: TestTable, me: PlayerId | null = null) => t.view(me).view as View;
const send = (t: TestTable, me: PlayerId, move: Move, quiet = false) => t.move(me, move, { quiet });

/** Lets the clock run until a phase (of a certain stretch) comes up. */
function until(t: TestTable, phase: State["phase"], stretch?: number) {
  for (let i = 0; i < 100 && (state(t).phase !== phase || (stretch !== undefined && state(t).stretch !== stretch)); i++) if (!t.pass()) break;
  expect(state(t).phase).toBe(phase);
}
/** Moves the clock to a moment in the stretch, in stretch seconds. */
function goTo(t: TestTable, seconds: number) {
  const c = t.table.clock!;
  t.now = Math.round(c.at - c.total + (seconds - state(t).base) * 1000);
}
/** Presses the button and lets go again, both arriving on time. */
function say(t: TestTable, me: PlayerId, from: number, to: number, what: "line" | "noise" = "line") {
  goTo(t, from);
  send(t, me, { type: "pad", what, from, to: from, on: true }, true);
  goTo(t, to);
  return send(t, me, { type: "pad", what, from, to, on: false }, true);
}
const press = (t: TestTable, me: PlayerId, from: number) => {
  goTo(t, from);
  return send(t, me, { type: "pad", what: "line", from, to: from, on: true }, true);
};
/** Whoever has left sits down again. */
function comeBack(t: TestTable, id: PlayerId) {
  t.people.find((p) => p.id === id)!.gone = false;
  t.table = returnTable(t.table, rules as AnyRules, id, t.ctx()).table;
}
/** Everybody in turn, a second apart, each for as long as their line takes. */
function converse(t: TestTable, ids: readonly PlayerId[], from = 2.2) {
  for (const id of ids) {
    const to = from + speaking(view(t, id).line!.text);
    say(t, id, from, to);
    from = to + 1;
  }
}

describe("a stretch", () => {
  it("pays everybody when every line is out and she sleeps on", () => {
    const t = table(4);
    until(t, "stretch", 1);
    const v = view(t);
    expect(v.speakers).toHaveLength(4);
    expect(v.bubbles).toEqual([]);
    converse(t, ["p1", "p2", "p3"], 2.1);
    expect(state(t).early).toBe(false);
    converse(t, ["p4"], state(t).lines.p3.to + 1);
    // Nothing left to say: five more seconds of silence, or closing time if that is sooner.
    expect(state(t)).toMatchObject({ phase: "stretch", early: true });
    expect(state(t).closing).toBeLessThanOrEqual(state(t).lines.p4.to + HUSH_AFTER + 0.01);
    expect(rules.waiting(state(t))).toEqual([]);
    until(t, "calm");
    const out = view(t).outcome!;
    expect(out).toMatchObject({ woke: null, all: true });
    expect(out.said.map((s) => s.id)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(out.said.map((s) => s.first)).toEqual([true, false, false, false]);
    expect(rules.scores!(state(t))).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    until(t, "read", 2);
    expect(rules.scores!(state(t))).toEqual(out.points);
    for (const n of Object.values(out.points)) expect(n).toBeGreaterThanOrEqual(1 + ALL_OUT);
  });

  it("begins with two seconds of silence, on every phone alike", () => {
    const t = table(3);
    until(t, "stretch", 1);
    expect(view(t, "p1").line).toMatchObject({ opens: OPENS, turn: false, waited: false, late: false });
    expect(press(t, "p1", OPENS - 0.5)).toMatchObject({ ok: false, message: "Let it get quiet first." });
    expect(press(t, "p1", OPENS).ok).toBe(true);
    // A phone that hears about it late, but whose owner was in time, isn't second for it.
    goTo(t, OPENS + 2.5);
    send(t, "p1", { type: "pad", what: "line", from: OPENS, to: OPENS + 1.8, on: false });
    expect(state(t).lines.p1).toMatchObject({ from: OPENS, ok: true });
  });

  it("isn't over before it began because somebody skipped the reading a moment late", () => {
    const t = table(3);
    until(t, "stretch", 1);
    const { lastCall } = state(t);
    goTo(t, 0.3);
    t.skip();
    expect(state(t)).toMatchObject({ phase: "stretch", lastCall });
    expect(state(t).base + t.info().clock!.elapsed).toBeCloseTo(0.3, 1);
    converse(t, ["p1"]);
    expect(state(t).lines.p1.ok).toBe(true);
    // The next one means it.
    t.skip();
    expect(state(t).phase).toBe("calm");
    until(t, "stretch", 2);
    goTo(t, 0.3);
    t.skip();
    t.skip();
    expect(state(t).phase).toBe("calm");
  });

  it("tells somebody whose try was turned down at closing time why, and not that they kept quiet", () => {
    const t = table(3);
    until(t, "stretch", 1);
    const end = state(t).lastCall;
    goTo(t, end + 1);
    send(t, "p1", { type: "pad", what: "line", from: end - 1.2, to: end + 0.8, on: false });
    send(t, "p2", { type: "pad", what: "line", from: end - 0.9, to: end + 0.9, on: false }, true);
    const v = view(t, "p2");
    expect(v.again).toEqual({ p2: "together" });
    expect(hintFor(v, "p2", end + 1, "closed")).toBe("Somebody was talking already. Too late to say it again.");
    until(t, "calm");
    expect(view(t, "p2")).toMatchObject({ again: { p2: "together" }, unsaid: [{ id: "p2" }, { id: "p3" }] });
  });

  it("keeps a line secret, and off the TV until it has been said", () => {
    const t = table(4, { seed: 5 });
    until(t, "read", 3);
    const lines = Object.fromEntries(t.people.map((p) => [p.id, view(t, p.id).line!]));
    for (const p of t.people) {
      expect(lines[p.id].text).not.toMatch(/[{}]/);
      for (const q of [null, ...t.people.map((x) => x.id)]) {
        const sees = JSON.stringify(t.view(q).view);
        // The one who answers may know the question. Nobody else may.
        if (q !== p.id && (q === null || lines[q].cue !== lines[p.id].text)) expect(sees).not.toContain(JSON.stringify(lines[p.id].text));
      }
    }
    until(t, "stretch", 3);
    const [first, second, third] = view(t).speakers;
    press(t, first, 2.2);
    // Three dots and a moving mouth: nobody reads the joke before they hear it.
    expect(view(t).bubbles).toMatchObject([{ id: first, text: null, on: true, ok: false }]);
    expect(JSON.stringify(view(t, third))).not.toContain(JSON.stringify(lines[first].text));
    say(t, first, 2.2, 4);
    expect(view(t).bubbles).toMatchObject([{ id: first, text: lines[first].text, on: false, ok: true }]);
    expect(view(t, second).line).toMatchObject({ cue: lines[first].text, turn: true, opens: 4 });
  });

  it("goes round in a conversation: nobody can answer before they are asked", () => {
    const t = table(4, { seed: 2 });
    until(t, "stretch", 3);
    const [a, b, c, d] = view(t).speakers;
    expect(view(t, a).line).toMatchObject({ cue: null, opens: OPENS, waited: true });
    expect(view(t, d).line).toMatchObject({ waited: false });
    expect(press(t, b, 2.5)).toMatchObject({ ok: false, message: "Wait for your question." });
    expect(press(t, c, 2.6)).toMatchObject({ ok: false, message: "Not yet. Let them finish." });
    press(t, a, 3);
    expect(press(t, b, 3.8).ok).toBe(false);
    say(t, a, 3, 4.6);
    expect(press(t, c, 5).ok).toBe(false);
    converse(t, [b, c, d], 5.8);
    expect(state(t).early).toBe(true);
    until(t, "calm");
    expect(view(t).outcome!.said.map((x) => x.id)).toEqual([a, b, c, d]);
    expect(view(t).outcome!.said.some((x) => x.first || x.late)).toBe(false);
  });

  it("goes on without somebody who doesn't ask, and still takes their line, for nothing", () => {
    const t = table(4, { seed: 2 });
    until(t, "stretch", 3);
    const [a, b, c] = view(t).speakers;
    const { opens } = view(t, b).line!;
    expect(opens).toBeGreaterThan(OPENS + 2);
    expect(opens).toBeLessThan(view(t, c).line!.opens);
    expect(press(t, b, opens - 0.5).ok).toBe(false);
    say(t, b, opens + 0.1, opens + 1.7);
    expect(state(t).lines[b].ok).toBe(true);
    expect(view(t, a).line).toMatchObject({ late: true });
    say(t, c, opens + 2.2, opens + 3.8);
    say(t, a, opens + 4.2, opens + 5.4);
    until(t, "calm");
    const { said, points } = view(t).outcome!;
    expect(said.map((x) => [x.id, x.late])).toEqual([[b, false], [c, false], [a, true]]);
    expect(points[a]).toBe(0);
  });

  it("stays open for whoever began in time, and lets the laugh after it count", () => {
    const t = table(3);
    until(t, "stretch", 1);
    const end = state(t).lastCall;
    expect(state(t).closing).toBe(end);
    press(t, "p1", end - 0.3);
    expect(state(t)).toMatchObject({ lastCall: end });
    expect(state(t).closing).toBeCloseTo(end + GRACE);
    expect(press(t, "p2", end + 0.3)).toMatchObject({ ok: false, message: "The library is closed." });
    say(t, "p1", end - 0.3, end + 1.5);
    expect(state(t).closing).toBeCloseTo(end + 1.5 + HUSH_LEAST);
    const now = t.now;
    until(t, "calm");
    // The hub ends a step a blink early.
    expect((t.now - now) / 1000).toBeGreaterThan(HUSH_LEAST + LAG - 0.5);
    const v = view(t, "p2");
    expect(v.outcome!.said.map((s) => s.id)).toEqual(["p1"]);
    expect(v.unsaid!.map((u) => u.id).sort()).toEqual(["p2", "p3"]);
  });

  it("takes a line that begins a blink after closing time, because phones shut their button a blink late", () => {
    const t = table(3);
    until(t, "stretch", 1);
    const end = state(t).lastCall;
    expect(press(t, "p1", end + 0.2).ok).toBe(true);
    say(t, "p1", end + 0.2, end + 1.8);
    until(t, "calm");
    expect(view(t).outcome!.said.map((s) => s.id)).toEqual(["p1"]);
  });

  it("takes a line whose last word arrives after closing time", () => {
    const t = table(3);
    until(t, "stretch", 1);
    const end = state(t).closing;
    goTo(t, end + 0.9);
    send(t, "p1", { type: "pad", what: "line", from: end - 1.8, to: end - 0.1, on: false });
    until(t, "calm");
    expect(view(t).outcome!.said.map((s) => s.id)).toEqual(["p1"]);
  });

  it("forgets a thumb that the phone took away before it can have said anything", () => {
    const t = table(3);
    until(t, "stretch", 1);
    const { text } = view(t, "p1").line!;
    const taken = (from: number, to: number) => send(t, "p1", { type: "pad", what: "line", from, to, on: false, taken: true }, true);
    press(t, "p1", 2.4);
    goTo(t, 6);
    expect(taken(2.4, 2.7).ok).toBe(true);
    expect(view(t)).toMatchObject({ bubbles: [], again: {} });
    expect(rules.waiting(state(t))).toContain("p1");
    // The message that it had come down is even slower.
    send(t, "p1", { type: "pad", what: "line", from: 2.4, to: 2.4, on: true });
    expect(view(t).bubbles).toEqual([]);
    // Or it is the last to arrive, when they have already begun again. That one stays.
    press(t, "p1", 6.5);
    taken(5.9, 6.1);
    expect(view(t).bubbles).toMatchObject([{ id: "p1", from: 6.5, on: true }]);
    say(t, "p1", 6.5, 8.1);
    expect(view(t).bubbles).toMatchObject([{ id: "p1", from: 6.5, ok: true, text }]);
    // Taken away in the middle of their line, they have said it.
    say(t, "p2", 8.4, 8.5);
    press(t, "p3", 9);
    goTo(t, 11);
    send(t, "p3", { type: "pad", what: "line", from: 9, to: 11, on: false, taken: true });
    expect(state(t).lines.p3).toMatchObject({ from: 9, to: 11, ok: true });
  });

  it("believes a phone that dropped out in the middle of a line", () => {
    const t = table(3);
    until(t, "stretch", 1);
    press(t, "p1", 2.2);
    until(t, "calm");
    expect(view(t).outcome!.said.map((s) => s.id)).toEqual(["p1"]);
    expect(view(t).bubbles[0]).toMatchObject({ on: false, text: expect.any(String) });
  });

  it("only takes the first of two lines said together, whichever message is quicker, and calls nobody first", () => {
    for (const quicker of ["p1", "p2"]) {
      const t = table(3);
      until(t, "stretch", 1);
      goTo(t, 5);
      const pads = { p1: { from: 2.1, to: 4 }, p2: { from: 2.4, to: 4.3 } };
      for (const id of quicker === "p1" ? (["p1", "p2"] as const) : (["p2", "p1"] as const)) send(t, id, { type: "pad", what: "line", ...pads[id], on: false });
      expect(Object.keys(state(t).lines)).toEqual(["p1"]);
      expect(view(t).again).toEqual({ p2: "together" });
      expect(rules.waiting(state(t))).toContain("p2");
      // It made a noise all the same, and can be said again.
      expect(view(t).sound).toEqual([[2.1, 4.3]]);
      // An old "still holding" that took a detour doesn't bring it back.
      send(t, "p2", { type: "pad", what: "line", from: 2.4, to: 3.9, on: true });
      expect(Object.keys(state(t).lines)).toEqual(["p1"]);
      say(t, "p2", 6, 8);
      expect(view(t).again).toEqual({});
      expect(state(t).lines.p2).toMatchObject({ from: 6, ok: true });
      until(t, "calm");
      expect(view(t).outcome).toMatchObject({ clash: true, said: [{ id: "p1", first: false }, { id: "p2", first: false }] });
    }
  });

  it("turns down a line spoken over somebody at once, before anybody can read it", () => {
    const t = table(3);
    until(t, "stretch", 1);
    press(t, "p1", 2.1);
    say(t, "p2", 2.4, 3.6);
    expect(view(t).again).toEqual({ p2: "together" });
    expect(view(t).bubbles.map((b) => b.id)).toEqual(["p1"]);
    expect(view(t, "p2").line!.text).toBeTruthy();
  });

  it("doesn't take going first away from anybody because a thumb slipped, or because the next one came in too soon", () => {
    const t = table(4);
    until(t, "stretch", 1);
    press(t, "p1", 2.6);
    // Two seconds into it, somebody brushes their button, and somebody else can't wait.
    say(t, "p3", 4.3, 4.4);
    press(t, "p2", 4.5);
    say(t, "p1", 2.6, 5.1);
    say(t, "p2", 4.5, 6);
    expect(view(t).again).toEqual({ p2: "together", p3: "together" });
    expect(state(t).spent.map((x) => x.from)).toEqual([4.3, 4.5]);
    until(t, "calm");
    expect(view(t).outcome).toMatchObject({ clash: false, said: [{ id: "p1", first: true }] });
  });

  it("lets somebody tread on somebody else's heels", () => {
    const t = table(3);
    until(t, "stretch", 1);
    say(t, "p1", 2.1, 4);
    goTo(t, 6);
    send(t, "p2", { type: "pad", what: "line", from: 3.7, to: 5.4, on: false });
    expect(Object.keys(state(t).lines)).toEqual(["p1", "p2"]);
  });

  it("takes a tap for a line, because not everybody holds a button while they talk", () => {
    const t = table(4);
    until(t, "stretch", 1);
    const { text } = view(t, "p1").line!;
    say(t, "p1", 7, 7.1);
    expect(state(t).lines.p1).toMatchObject({ to: 7.1, ok: true, tap: false });
    expect(state(t).lines.p1.from).toBeCloseTo(7.1 - speaking(text), 1);
    // Never over the one before, but not while somebody else is talking either.
    say(t, "p2", 7.5, 7.6);
    expect(state(t).lines.p2).toMatchObject({ from: 7.1, ok: true });
    press(t, "p3", 9);
    say(t, "p4", 10, 10.1);
    expect(view(t).again).toEqual({ p4: "together" });
    expect(state(t).lines.p3.on).toBe(true);
  });

  it("isn't fooled by a phone that claims to have spoken long ago or tomorrow", () => {
    const t = table(3);
    until(t, "stretch", 1);
    goTo(t, 4);
    send(t, "p1", { type: "pad", what: "line", from: 100, to: 104, on: false }, true);
    expect(Math.max(...view(t).sound.map((x) => x[1]))).toBeLessThanOrEqual(4.2);
    // Whoever has said theirs has said theirs.
    expect(send(t, "p1", { type: "pad", what: "line", from: 3, to: 3, on: true }, true)).toMatchObject({ ok: false, message: "You've said yours." });
  });

  it("wakes her when two of them tell on a laugh, and then nothing counts and somebody pays", () => {
    const t = table(4);
    until(t, "stretch", 2);
    expect(view(t).tellers).toBe(2);
    say(t, "p1", 2.2, 4);
    const hold = (id: PlayerId, at: number) => send(t, id, { type: "pad", what: "noise", from: 4.5, to: at, on: true }, true);
    // One of them alone can't wake her, however long.
    for (let at = 5; at < 9; at++) {
      goTo(t, at);
      hold("p2", at);
    }
    expect(view(t).sound).toEqual([[2.2, 4]]);
    // The longest laugh of the evening counts from beginning to end.
    for (let at = 9; at < 30 && state(t).phase === "stretch"; at++) {
      goTo(t, at);
      hold("p2", at);
      hold("p3", at);
    }
    expect(state(t)).toMatchObject({ phase: "awake", woken: 1 });
    expect(state(t).tells).toHaveLength(2);
    const v = view(t);
    expect(v.outcome!.woke).toBeGreaterThan(6);
    expect(v.outcome!.points).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    expect(v.outcome!.mystery.length).toBeGreaterThan(0);
    // The TV shows that somebody laughed, never who told.
    expect(JSON.stringify(v.sound) + JSON.stringify(v.outcome!.mystery)).not.toContain("p2");

    until(t, "blame");
    expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3", "p4"]);
    expect(send(t, "p1", { type: "blame", who: "p1" }, true).ok).toBe(false);
    for (const id of ["p1", "p3", "p4"]) send(t, id, { type: "blame", who: "p2" });
    expect(view(t, "p4")).toMatchObject({ in: ["p1", "p3", "p4"], vote: "p2" });
    expect(view(t, "p4").fine).toBeUndefined();
    until(t, "fine");
    expect(view(t).fine).toMatchObject({ who: "p2", to: [], gets: 0 });
  });

  it("shows a laugh without a gap, and only while it lasts", () => {
    const t = table(4);
    until(t, "stretch", 2);
    const laugh = { from: 3, to: 9 };
    // One thumb after the other. They report every 0.8 seconds, and it takes a while to get there.
    const mail = ["p2", "p3"].flatMap((id, i) => {
      const from = laugh.from + i * 0.3;
      return [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6].map((k) => ({ id, at: from + k + 0.35, from, to: from + k, on: true })).concat({ id, at: laugh.to + 0.35, from, to: laugh.to, on: false });
    });
    mail.sort((a, b) => a.at - b.at);
    // Somebody begins their line just after it. That hasn't been loud yet.
    const begins = { at: laugh.to + 0.9, from: laugh.to + 0.9, to: laugh.to + 0.9, on: true };
    let shown = view(t);
    for (let now = 2.5; now < 10.4; now += 0.05) {
      for (; mail.length && mail[0].at <= now; shown = view(t)) {
        const { id, at, ...pad } = mail.shift()!;
        goTo(t, at);
        send(t, id, { type: "pad", what: "noise", ...pad });
      }
      if (now >= begins.at && !shown.bubbles.length) {
        press(t, "p1", begins.from);
        shown = view(t);
      }
      const at = now - BEHIND;
      const loud = soundBy(shown, at).some(([a, b]) => a <= at && b >= at - 0.12);
      if (at > laugh.from + 0.5 && at < laugh.to) expect(loud, `at ${at.toFixed(2)}`).toBe(true);
      if (at < laugh.from || at > laugh.to + 0.2) expect(loud, `at ${at.toFixed(2)}`).toBe(false);
    }
  });

  it("doesn't forget a laugh because somebody drums on that button", () => {
    const t = table(4);
    until(t, "stretch", 2);
    goTo(t, 4.6);
    for (const id of ["p3", "p4"]) send(t, id, { type: "pad", what: "noise", from: 2.5, to: 4.5, on: false });
    for (let k = 0; k < 100; k++) say(t, k % 2 ? "p1" : "p2", 5 + k * 0.08, 5.04 + k * 0.08, "noise");
    expect(state(t).tells.length).toBeLessThanOrEqual(80);
    expect(view(t).sound[0]).toEqual([2.5, 4.5]);
  });

  it("doesn't change what has been heard when somebody leaves or joins", () => {
    const four = table(4);
    until(four, "stretch", 1);
    say(four, "p2", 2.5, 9, "noise");
    four.leave("p4");
    expect(view(four)).toMatchObject({ phase: "stretch", tellers: 2, sound: [] });
    until(four, "read", 2);
    expect(view(four).tellers).toBe(1);

    const three = table(3);
    until(three, "stretch", 1);
    say(three, "p2", 2.5, 4, "noise");
    const { sound } = view(three);
    expect(sound).toEqual([[2.5, 4]]);
    three.arrive("p9");
    expect(view(three).sound).toEqual(sound);
  });

  it("keeps a noise button up once it has been let go, whatever arrives later", () => {
    const t = table(3);
    until(t, "stretch", 1);
    say(t, "p2", 3, 3.85, "noise");
    expect(view(t).on).toBe(false);
    send(t, "p2", { type: "pad", what: "noise", from: 3, to: 3.8, on: true });
    expect(view(t).on).toBe(false);
    expect(view(t).sound).toEqual([[3, 3.85]]);
  });

  it("fines the one most fingers point at, and hands the last fine to whoever has least", () => {
    const blame = (stretch: number, votes: Record<PlayerId, PlayerId>, played = ["p1", "p2", "p3", "p4"]) => {
      const t = table(4);
      until(t, "read", stretch);
      Object.assign(state(t), { phase: "blame", scores: { p1: 9, p2: 9, p3: 7, p4: 1 }, played, idle: {} });
      for (const [id, who] of Object.entries(votes)) send(t, id, { type: "blame", who });
      until(t, "fine");
      const fine = view(t).fine!;
      expect(Object.values(view(t).fingers).reduce((a, b) => a + b, 0)).toBe(Object.keys(votes).length);
      t.pass();
      return { fine, scores: state(t).scores };
    };
    expect(FINE).toBe(2);
    expect(blame(2, { p1: "p2", p3: "p2", p2: "p1" })).toMatchObject({ fine: { who: "p2", paid: 2, to: [] }, scores: { p1: 9, p2: 7, p3: 7, p4: 1 } });
    expect(blame(5, { p1: "p2", p3: "p2", p2: "p1" })).toMatchObject({ fine: { who: "p2", paid: 4, to: [] }, scores: { p2: 5, p4: 1 } });
    expect(blame(6, { p1: "p2", p3: "p2", p2: "p1" })).toMatchObject({ fine: { who: "p2", paid: 4, to: ["p4"], gets: 4 }, scores: { p1: 9, p2: 5, p3: 7, p4: 5 } });
    // All of it, even if the one who pays hasn't got that much.
    expect(blame(6, { p1: "p4", p3: "p4" })).toMatchObject({ fine: { who: "p4", paid: 1, to: ["p3"], gets: 4 }, scores: { p3: 11, p4: 0 } });
    // A phone nobody has touched all evening gets nothing for lying there.
    expect(blame(6, { p1: "p2", p3: "p2" }, ["p1", "p2", "p3"])).toMatchObject({ fine: { to: ["p3"] }, scores: { p3: 11, p4: 1 } });
    expect(blame(6, { p1: "p2", p2: "p1" })).toMatchObject({ fine: { who: null, paid: 0, to: [], gets: 0 }, scores: { p1: 9, p2: 9, p4: 1 } });
  });

  it("still takes a finger that arrives a moment after time, and doesn't wait once every finger is up", () => {
    const t = table(3);
    until(t, "read", 1);
    Object.assign(state(t), { phase: "blame" });
    const step = t.step;
    until(t, "lock");
    expect(t.step).toBe(step);
    send(t, "p1", { type: "blame", who: "p3" });
    until(t, "fine");
    expect(view(t).fine!.who).toBe("p3");
    expect(send(t, "p2", { type: "blame", who: "p3" }, true).ok).toBe(false);

    const all = table(3);
    until(all, "read", 1);
    Object.assign(state(all), { phase: "blame" });
    for (const [id, who] of [["p1", "p2"], ["p2", "p3"], ["p3", "p2"]]) send(all, id, { type: "blame", who });
    send(all, "p3", { type: "blame", who: "p1" });
    all.pass();
    expect(state(all)).toMatchObject({ phase: "fine", fine: { who: null } });
  });
});

describe("the ear", () => {
  const quiet = (t: TestTable, upTo: number, spans: Span[] = [], on = false) => {
    goTo(t, upTo + 0.2);
    send(t, "p1", { type: "heard", since: Math.max(0, upTo - 5), upTo, on, spans }, true);
  };
  const listening = (people = 3) => {
    const t = table(people, { listen: true });
    send(t, "p1", { type: "ear" });
    expect(state(t)).toMatchObject({ phase: "practice", ear: "p1" });
    quiet(t, 6.5, [[3.2, 4.6]]);
    until(t, "stretch", 1);
    expect(state(t)).toMatchObject({ ear: "p1", deaf: false });
    return t;
  };

  it("takes the first phone that offers, also when the permission comes late", () => {
    const t = table(3, { listen: true });
    until(t, "practice");
    expect(state(t).ear).toBeNull();
    send(t, "p2", { type: "ear" });
    expect(state(t)).toMatchObject({ ear: "p2", phase: "practice", tries: 1 });
    expect(send(t, "p1", { type: "ear" }, true)).toMatchObject({ ok: false, message: "Another phone is already listening." });
  });

  it("asks for one more good night if it heard nothing, and then goes over to buttons", () => {
    const t = table(3, { listen: true });
    send(t, "p1", { type: "ear" });
    expect(state(t).tries).toBe(1);
    t.pass();
    expect(state(t)).toMatchObject({ phase: "practice", tries: 2, ear: "p1" });
    t.pass();
    expect(state(t)).toMatchObject({ phase: "read", stretch: 1, ear: null });
    // Somebody has to be told, and that phone is still lying on the table.
    expect(view(t).gaveUp).toBe("p1");
    expect(hintFor(view(t, "p1"), "p1", 0, "locked")).toContain("Buttons it is.");
    expect(hintFor(view(t, "p2"), "p2", 0, "locked")).not.toContain("Buttons");
    until(t, "read", 2);
    expect(view(t).gaveUp).toBeNull();
    expect(PRACTICE.end).toBeLessThan(10);
  });

  it("lets everybody tiptoe in first if no phone is asked for", () => {
    const t = table(4);
    expect(state(t)).toMatchObject({ phase: "practice", ear: null });
    expect(view(t).base).toBeLessThan(-3);
    expect(t.table.clock!.total / 1000 + view(t).base).toBeCloseTo(PRACTICE.end);
    say(t, "p1", 3.2, 4.8, "noise");
    say(t, "p2", 3.4, 5, "noise");
    expect(view(t).sound).toEqual([[3.4, 4.8]]);
    until(t, "stretch", 1);
    expect(view(t).base).toBe(0);
  });

  it("lets them say good night from the beginning after a pause, unless somebody has already", () => {
    const at = (t: TestTable) => state(t).base + t.info().clock!.elapsed;
    const t = table(4);
    goTo(t, -2);
    t.pause();
    expect(at(t)).toBeCloseTo(-2, 1);
    for (const now of [2.5, 5.4]) {
      goTo(t, now);
      t.pause();
      expect(at(t)).toBeCloseTo(0, 1);
    }
    // One of them has made a sound. That was at a certain moment, which mustn't come again.
    say(t, "p1", 3.2, 4.8, "noise");
    t.pause();
    expect(at(t)).toBeCloseTo(4.8, 1);
    goTo(t, 7);
    t.pause();
    expect(at(t)).toBeCloseTo(7, 1);
    until(t, "stretch", 1);
    goTo(t, 5);
    t.pause();
    expect(at(t)).toBeCloseTo(5, 1);

    // The phone on the table has nothing to say until its clock is back where it was. What it says then goes back far enough.
    const ear = table(3, { listen: true });
    send(ear, "p1", { type: "ear" });
    quiet(ear, 5.2);
    ear.pause();
    expect(at(ear)).toBeCloseTo(0, 1);
    quiet(ear, 6, [[3.3, 4.7]]);
    until(ear, "read", 1);
    expect(state(ear).ear).toBe("p1");
  });

  it("isn't sent away because somebody pressed Skip", () => {
    const t = table(3, { listen: true });
    send(t, "p1", { type: "ear" });
    goTo(t, 2);
    t.skip();
    expect(state(t)).toMatchObject({ phase: "read", stretch: 1, ear: "p1" });
  });

  it("counts a line it heard, and asks for one it didn't once more", () => {
    const t = listening();
    say(t, "p2", 2.2, 4);
    // Until it is sure, the TV doesn't print it: they may have to say it again.
    expect(view(t).bubbles).toMatchObject([{ id: "p2", on: false, ok: false, text: null }]);
    quiet(t, 4.1, [[2.4, 3.9]]);
    expect(view(t).bubbles).toMatchObject([{ id: "p2", on: false, ok: true, text: view(t, "p2").line!.text }]);
    say(t, "p3", 5, 6.5);
    quiet(t, 7.3, [[2.4, 3.9]]);
    expect(state(t).lines.p3).toBeUndefined();
    expect(view(t).again).toEqual({ p3: "unheard" });
    // Only what the phone heard counts as noise.
    expect(view(t).sound).toEqual([[2.4, 3.9]]);
  });

  it("doesn't take one loud word and a mumble for a line, or somebody else's line for mine", () => {
    const t = listening();
    quiet(t, 1);
    const need = enough(view(t, "p2").line!.text);
    say(t, "p2", 2.2, 4.2);
    quiet(t, 5, [[2.4, 2.4 + need - 0.1]]);
    expect(view(t).again).toEqual({ p2: "unheard" });
    say(t, "p2", 5.5, 7.5);
    quiet(t, 7.6, [[5.6, 7.4]]);
    expect(state(t).lines.p2.ok).toBe(true);
    // p3 only moves their lips, right after p2.
    say(t, "p3", 7.6, 9);
    quiet(t, 9.8, [[5.6, 7.4]]);
    expect(view(t).again).toEqual({ p3: "unheard" });
  });

  it("finds the line that goes with a tap, before it or after it", () => {
    const t = listening();
    quiet(t, 4.9, [[2.5, 4.2]]);
    // Everybody who hasn't said theirs is asked whether that was it.
    expect(view(t, "p2").line!.missed).toEqual([2.5, 4.2]);
    say(t, "p2", 5, 5.1);
    expect(state(t).lines.p2).toMatchObject({ from: 2.5, to: 4.2, ok: true, tap: false });
    expect(view(t, "p3").line!.missed).toBeNull();
    // This one taps first and talks then. Until they have, the TV doesn't show it.
    say(t, "p3", 6, 6.1);
    expect(view(t).bubbles.find((b) => b.id === "p3")).toMatchObject({ tap: true, text: null });
    quiet(t, 7, [[2.5, 4.2], [6.5, 7]], true);
    expect(state(t).lines.p3.ok).toBe(false);
    quiet(t, 8.5, [[6.5, 8.2]]);
    expect(state(t).lines.p3).toMatchObject({ from: 6.5, to: 8.2, ok: true });
    expect(view(t).bubbles.find((b) => b.id === "p3")!.text).toBeTruthy();
  });

  it("doesn't make a line out of a tap in silence, and lets them hold the button after all", () => {
    const t = listening();
    say(t, "p2", 3, 3.1);
    quiet(t, 5);
    expect(state(t).lines.p2).toMatchObject({ tap: true });
    press(t, "p2", 5.2);
    expect(state(t).lines.p2).toMatchObject({ tap: false, on: true, from: 5.2 });
    say(t, "p2", 5.2, 7);
    quiet(t, 7.2, [[5.4, 6.9]]);
    expect(state(t).lines.p2.ok).toBe(true);
    say(t, "p3", 8, 8.1);
    for (const at of [9, 10, 11, 11.9]) quiet(t, at, [[5.4, 6.9]]);
    expect(view(t).again).toEqual({ p3: "unheard" });
  });

  it("wakes her by itself, without any thumbs, and never by guessing", () => {
    const t = listening();
    for (let at = 1; at < 14 && state(t).phase === "stretch"; at++) quiet(t, at, [[Math.max(0, at - 5), at]], true);
    expect(state(t).phase).toBe("awake");
    expect(view(t).outcome!.woke).toBeLessThan(13);
    expect(view(t).outcome!.mystery).toHaveLength(1);
  });

  it("mends a gap with the next report, and ignores one that comes too late", () => {
    const t = listening();
    quiet(t, 2, [[1, 1.5]]);
    quiet(t, 5, [[1, 1.5], [3, 4]]);
    goTo(t, 6);
    send(t, "p1", { type: "heard", since: 0, upTo: 3, on: true, spans: [[0, 3]] });
    expect(view(t).sound).toEqual([[1, 1.5], [3, 4]]);
    // Nobody else may say what was heard.
    send(t, "p2", { type: "heard", since: 0, upTo: 6, on: true, spans: [[0, 6]] });
    expect(view(t).sound).toEqual([[1, 1.5], [3, 4]]);
  });

  it("is replaced by buttons when it nods off, and for good the second time", () => {
    const t = listening();
    say(t, "p2", 5, 7);
    expect(state(t)).toMatchObject({ deaf: true, strikes: 1 });
    expect(state(t).lines.p2.ok).toBe(true);
    expect(view(t).sound).toEqual([[5, 7]]);
    until(t, "stretch", 2);
    expect(state(t).deaf).toBe(false);
    until(t, "stretch", 3);
    expect(state(t)).toMatchObject({ deaf: true, strikes: 2 });
  });

  it("is forgiven as soon as somebody taps that phone", () => {
    const t = listening();
    say(t, "p2", 5, 7);
    until(t, "stretch", 2);
    say(t, "p2", 5, 7);
    until(t, "read", 3);
    expect(state(t)).toMatchObject({ deaf: true, strikes: 2 });
    send(t, "p1", { type: "ear" });
    expect(state(t)).toMatchObject({ ear: "p1", deaf: false, strikes: 0 });
    until(t, "stretch", 3);
    expect(state(t).deaf).toBe(false);
  });

  it("isn't trusted any more once it has nodded off, even if the first to notice only tells on somebody", () => {
    const t = listening();
    quiet(t, 1);
    for (let at = 5; at <= 9; at++) {
      goTo(t, at);
      send(t, "p2", { type: "pad", what: "noise", from: 4.8, to: at, on: at < 9 }, true);
    }
    // At 4.8 the ear might still have been there. From 5 seconds on it can't have been.
    expect(state(t)).toMatchObject({ deaf: true, strikes: 1 });
    expect(view(t).sound[0][1]).toBe(9);
    expect(view(t).sound[0][1] - view(t).sound[0][0]).toBeGreaterThan(3.9);
  });

  it("doesn't pay for holding the button in silence until time is up", () => {
    for (const heardUntil of [0.4, -0.1]) {
      const t = listening();
      const end = state(t).lastCall;
      for (let at = 1; at < end - 2; at++) quiet(t, at);
      say(t, "p2", end - 1.8, end - 0.1);
      quiet(t, end + heardUntil);
      until(t, "calm");
      expect(view(t).outcome!.said).toEqual([]);
      expect(view(t).unsaid!.map((u) => u.id)).toContain("p2");
    }
    // But if the reports stopped before the line did, their word is enough.
    const t = listening();
    const end = state(t).lastCall;
    for (let at = 1; at < end - 2; at++) quiet(t, at);
    say(t, "p2", end - 1.8, end - 0.1);
    until(t, "calm");
    expect(view(t).outcome!.said.map((x) => x.id)).toEqual(["p2"]);
  });

  it("doesn't call anybody late whose first try was only too quiet", () => {
    const t = listening();
    for (const n of [1, 2]) {
      until(t, "stretch", n);
      quiet(t, state(t).lastCall);
    }
    until(t, "stretch", 3);
    expect(state(t).deaf).toBe(false);
    const [a, b] = view(t).speakers;
    quiet(t, 2);
    say(t, a, 2.2, 4);
    quiet(t, 4.1);
    // The one who answers has heard them, and goes on.
    say(t, b, 4.3, 6);
    quiet(t, 6.2, [[4.4, 6]]);
    expect(view(t).again).toEqual({ [a]: "unheard" });
    expect(view(t, a).line).toMatchObject({ late: false });
    say(t, a, 7, 8.8);
    quiet(t, 9, [[4.4, 6], [7.1, 8.8]]);
    until(t, "calm");
    expect(view(t).outcome!.said.map((x) => [x.id, x.late, x.stage])).toEqual([[b, false, 0], [a, false, 0]]);
    expect(view(t).outcome!.points[a]).toBe(1);
  });

  it("can leave with its owner", () => {
    const t = listening(4);
    say(t, "p2", 2.2, 4);
    t.leave("p1");
    expect(state(t).ear).toBeNull();
    expect(state(t).lines.p2.ok).toBe(true);
    t.play();
  });
});

describe("people", () => {
  it("doesn't wait for the line of somebody who has left", () => {
    const t = table(3);
    until(t, "stretch", 1);
    converse(t, ["p1", "p2"]);
    expect(state(t).early).toBe(false);
    t.leave("p3");
    expect(state(t).early).toBe(true);
    until(t, "calm");
    expect(view(t).outcome!.all).toBe(true);
    t.play();
    expect(t.table.results!.places).toHaveLength(3);
  });

  it("pays somebody who left and came back for keeping quiet, as their phone says", () => {
    const t = table(4);
    until(t, "stretch", 1);
    send(t, "p4", { type: "here" });
    t.leave("p4");
    comeBack(t, "p4");
    const phone = view(t, "p4");
    expect(phone.line).toBeUndefined();
    expect(phone).toMatchObject({ dozing: [], speakers: ["p1", "p2", "p3"] });
    converse(t, ["p1", "p2", "p3"]);
    until(t, "calm");
    expect(view(t).outcome).toMatchObject({ all: true, points: { p4: ALL_OUT } });
  });

  it("closes the gap in a conversation when somebody leaves", () => {
    for (const k of [0, 1, 2]) {
      const t = table(4, { seed: 2 });
      until(t, "stretch", 3);
      const order = view(t).speakers;
      if (k > 0) say(t, order[0], 2.2, 3.8);
      if (k > 1) say(t, order[1], 4.4, 6);
      t.leave(order[k]);
      const rest = order.filter((_, i) => i !== k);
      const next = view(t, order[k + 1]).line!;
      // Whoever had an answer to them now just has a strange thing to say.
      if (k !== 1) expect(next.cue).toBeNull();
      expect(next.opens).toBeLessThanOrEqual(k === 0 ? OPENS : k === 1 ? 3.8 : 6);
      converse(t, rest.slice(k), 6.5);
      expect(state(t).early).toBe(true);
      until(t, "calm");
      expect(view(t).outcome!.said.map((x) => x.id)).toEqual(rest);
      t.play();
    }
  });

  it("lets an empty chair neither point nor pay", () => {
    const t = table(5);
    until(t, "read", 2);
    Object.assign(state(t), { phase: "blame", scores: { p1: 5, p2: 5, p3: 5, p4: 5, p5: 5 } });
    for (const [id, who] of [["p1", "p2"], ["p3", "p2"], ["p2", "p4"]]) send(t, id, { type: "blame", who });
    t.leave("p2");
    expect(view(t).in).toEqual([]);
    expect(rules.waiting(state(t))).toEqual(["p1", "p3", "p4", "p5"]);
    expect(send(t, "p1", { type: "blame", who: "p2" }, true)).toMatchObject({ ok: false, message: "They've already left." });
    send(t, "p1", { type: "blame", who: "p3" });
    until(t, "fine");
    expect(view(t).fine).toMatchObject({ who: "p3" });
  });

  it("gives nothing to a phone that does nothing, and stops waiting for it", () => {
    const t = table(3, { seed: 3 });
    for (let guard = 0; guard < 80 && !t.over; guard++) {
      if (state(t).phase === "stretch") converse(t, view(t).speakers.filter((id) => id !== "p3"), state(t).stretch < 3 ? 2.2 : 2.4);
      if (state(t).stretch >= 3 && state(t).phase === "read") {
        expect(view(t).speakers).not.toContain("p3");
        expect(view(t).dozing).toEqual(["p3"]);
        expect(view(t, "p3").line).toBeUndefined();
      }
      t.pass();
    }
    expect(state(t).scores.p3).toBe(0);
    expect(state(t).scores.p1).toBeGreaterThan(5);
    expect(t.table.results!.places.at(-1)).toMatchObject({ id: "p3", place: 3 });
  });

  it("wakes a dozing phone with one tap", () => {
    const t = table(3, { seed: 3 });
    for (let k = 0; k < 2; k++) {
      until(t, "stretch", k + 1);
      converse(t, ["p1", "p2"]);
      t.pass();
    }
    until(t, "read", 3);
    expect(view(t).speakers).not.toContain("p3");
    send(t, "p3", { type: "here" });
    until(t, "read", 4);
    expect(view(t).speakers).toContain("p3");
  });

  it("doesn't call anybody dozing who has a line", () => {
    const t = table(4);
    until(t, "read", 3);
    expect(view(t).speakers).toHaveLength(4);
    expect(view(t).dozing).toEqual([]);
  });

  it("pays an audience that is awake", () => {
    const t = table(8);
    until(t, "stretch", 1);
    const lines = view(t).speakers;
    expect(lines).toHaveLength(4);
    const quiet = t.people.map((p) => p.id).filter((id) => !lines.includes(id));
    // With a phone on the table they would have nothing to press all evening, so they are asked.
    expect(view(t, quiet[1]).untouched).toBe(true);
    for (const id of quiet.slice(1)) send(t, id, { type: "here" });
    expect(view(t, quiet[0]).untouched).toBe(true);
    expect(view(t, quiet[1]).untouched).toBeUndefined();
    converse(t, lines);
    until(t, "read", 2);
    expect(state(t).scores).toMatchObject({ [quiet[0]]: 0, [quiet[1]]: ALL_OUT, [quiet[3]]: ALL_OUT });
  });

  it("settles a tie by who had fewer fingers pointed at them", () => {
    const end = (scores: number[], fingers: number[]) => {
      const t = table(4);
      until(t, "read", 6);
      const by = (list: number[]) => Object.fromEntries(list.map((n, i) => [`p${i + 1}`, n]));
      Object.assign(state(t), { phase: "fine", fine: null, scores: by(scores), fingers: by(fingers) });
      t.pass();
      const names = t.people.map((p) => p.name);
      return { won: view(t).winners, places: Object.fromEntries(t.table.results!.places.map((p) => [p.id, p.place])), headline: t.table.results!.headline, names };
    };
    const one = end([8, 8, 5, 5], [3, 1, 0, 2]);
    expect(one).toMatchObject({ won: ["p2"], places: { p1: 2, p2: 1, p3: 3, p4: 3 } });
    expect(one.headline).toBe(`${one.names[0]} and ${one.names[1]} tie on 8. Fewer fingers pointed at ${one.names[1]}.`);
    expect(end([8, 8, 8, 5], [3, 1, 1, 0])).toMatchObject({ won: ["p2", "p3"], places: { p1: 3, p2: 1, p3: 1, p4: 4 } });
    const both = end([8, 8, 5, 5], [1, 1, 0, 2]);
    expect(both).toMatchObject({ won: ["p1", "p2"], places: { p1: 1, p2: 1, p3: 3 } });
    expect(both.headline).toContain("share it with 8.");
    expect(end([9, 8, 5, 5], [4, 1, 0, 2]).won).toEqual(["p1"]);
    expect(end([0, 0, 0, 0], [4, 1, 0, 2]).won).toEqual([]);
  });

  it("says why somebody won in two lines, however many are tied and whatever they are called", () => {
    const long = ["Grandma Jo", "Aunt Theresa", "Christopher", "Wilhelmina", "Uncle Walter", "Grandpa Bill", "Elisabeth", "Alexander", "Mom", "Dad"];
    for (const n of [3, 4, 6, 10]) {
      for (let tied = 1; tied <= n; tied++) {
        for (let won = 1; won <= tied; won++) {
          for (const woken of [0, 1, 6]) {
            const t = table(n);
            until(t, "read", 6);
            t.people.forEach((p, i) => (p.name = long[i]));
            const by = (of: (i: number) => number) => Object.fromEntries(t.people.map((p, i) => [p.id, of(i)]));
            Object.assign(state(t), { phase: "fine", fine: null, woken, scores: by((i) => (i < tied ? 14 : 3)), fingers: by((i) => (i < won ? 1 : 2)) });
            t.pass();
            expect(view(t).winners).toHaveLength(won);
            expect(t.table.results!.headline.length, t.table.results!.headline).toBeLessThanOrEqual(84);
          }
        }
      }
    }
  });

  it("ends without a winner when nobody says a word", () => {
    const t = table(4);
    while (!t.over) t.pass();
    expect(state(t).scores).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    expect(t.table.results!.headline).toBe("Not one line got out. Mrs. Pellet has never slept better.");
    expect(state(t).woken).toBe(0);
  });

  it("skips the pointing when only two are left", () => {
    const t = table(3);
    t.leave("p3");
    until(t, "read", 2);
    Object.assign(state(t), { phase: "awake" });
    t.pass();
    expect(state(t)).toMatchObject({ phase: "read", stretch: 3 });
  });

  it("stays small and quick with ten", () => {
    const t = table(10, { seed: 2 }).play();
    expect(JSON.stringify(t.table.state).length).toBeLessThan(9000);
    expect(t.now - 1_700_000_000_000).toBeLessThan(6 * 60_000);
    expect(t.steps.filter((s) => s.startsWith("line:"))).toHaveLength(STRETCHES);
  });
});

describe("a family that doesn't do as it is told", () => {
  /** Buttons mashed, brushed and held for too long, all at once, while people leave, come back, and somebody presses Pause and Skip. */
  function mayhem(seed: number) {
    const rng = seededRng(seed);
    const chance = (p: number) => rng() < p;
    const t = table(3 + Math.floor(rng() * 7), { seed });
    const here = () => t.people.filter((p) => !p.gone).map((p) => p.id);
    const now = () => state(t).base + (t.info().clock?.elapsed ?? 0);
    /** Thumbs that are down: what on, since when, and until when. */
    const thumbs = new Map<PlayerId, { what: "line" | "noise"; from: number; to: number }>();
    let shown = "";
    for (let guard = 0; guard < 4000 && !t.over; guard++) {
      const s = state(t);
      const where = `seed ${seed}, ${s.phase} ${s.stretch}`;
      for (const id of rules.waiting(s)) expect(here(), where).toContain(id);
      if (s.phase !== "stretch") thumbs.clear();
      if (s.phase === "calm" && shown !== t.step) {
        shown = t.step;
        const { outcome, speakers, dozing } = view(t);
        const [first] = outcome!.said;
        const at = s.spent.filter((x) => x.why === "together").map((x) => x.from);
        // The phone says "First to speak gets 1 more", and to whoever has no line: "If they all get theirs out, you get 1 too."
        if (first && s.stretch < 3 && !at.some((from) => Math.abs(from - first.from) < 0.6)) expect(first.first, where).toBe(true);
        if (outcome!.all) for (const id of here()) if (!speakers.includes(id) && !dozing.includes(id) && !view(t, id).untouched) expect(outcome!.points[id], `${where}, ${id}`).toBe(ALL_OUT * timesOf(s.stretch));
      }
      if (chance(0.015)) {
        const id = pickOne(t.people, rng).id;
        if (!here().includes(id)) comeBack(t, id);
        else if (here().length > 1) t.leave(id);
      } else if (chance(0.01)) t.pause(5000);
      else if (chance(0.01)) t.skip();
      else if (s.phase === "stretch" && now() < s.closing + LAG - 0.3) {
        t.now += 200;
        const at = now();
        for (const id of here()) {
          const down = thumbs.get(id);
          if (down) {
            const on = at < down.to;
            send(t, id, { type: "pad", what: down.what, from: down.from, to: at, on }, true);
            if (!on) thumbs.delete(id);
          } else if (chance(0.12)) {
            const what = chance(0.8) && view(t, id).line ? "line" : "noise";
            thumbs.set(id, { what, from: at, to: at + (chance(0.2) ? 0.1 : 1 + rng() * 1.5) });
            send(t, id, { type: "pad", what, from: at, to: at, on: true }, true);
          }
          if (state(t).phase !== "stretch") break;
        }
      } else {
        for (const id of here()) if (s.phase === "blame" || (s.phase === "read" && chance(0.8))) send(t, id, s.phase === "blame" ? { type: "blame", who: pickOne(here(), rng) } : { type: "here" }, true);
        t.pass();
      }
    }
    expect(t.over, `seed ${seed}`).toBe(true);
    for (const n of Object.values(state(t).scores)) expect(n).toBeGreaterThanOrEqual(0);
    return state(t).woken;
  }

  it("still ends, waits for nobody who isn't there, and keeps what the phones have promised", () => {
    let woken = 0;
    for (let seed = 1; seed <= 24; seed++) woken += mayhem(seed);
    expect(woken).toBeGreaterThan(8);
  });
});

/* ------------------------------------------------------------------ */

/**
 * A living room in fast forward: four people with a line each, who start when
 * their temper tells them to, giggle at each other and at giggling, and tell
 * on each other with their buttons.
 */
type Temper = "early" | "patient" | "greedy" | "whenever" | "chatty" | "stalls" | "silent" | "shouts when ahead";

function evening(tempers: readonly Temper[], giggly: number, seed: number) {
  const rng = seededRng(seed);
  const seats: Seat[] = tempers.map((_, i) => ({ id: `p${i}`, name: `P${i}`, avatar: i, bot: false, connected: true, gone: false }));
  let start = 0;
  let total = 0;
  let now = 0;
  const tbl = {
    seats,
    rng,
    options: { listen: false },
    gameNo: 1,
    seen: {},
    markSeen: () => {},
    timer: (s: number | null) => ((start = now), (total = s ?? 0)),
    get now() {
      return now * 1000;
    },
    get clock() {
      return { elapsed: now - start, total, steady: true };
    },
  } as unknown as Table;
  let s = rules.start(tbl);
  const move = (id: PlayerId, m: Move) => {
    const next = rules.move(s, id, m, tbl);
    if (isRefusal(next)) return false;
    s = next;
    return true;
  };
  const DT = 0.1;
  let noise = tempers.map(() => 0);
  let early = 0;
  let before: number[] = [];
  while (s.phase !== "over") {
    if (s.phase !== "stretch") {
      if (s.phase === "blame") {
        const guess = noise.map((n) => n + rng() * 0.8);
        seats.forEach((x, i) => {
          const loudest = guess.map((n, j) => (j === i ? -1 : n));
          move(x.id, { type: "blame", who: `p${loudest.indexOf(Math.max(...loudest))}` });
        });
      }
      now = start + total;
      s = rules.timeout(s, tbl);
      continue;
    }
    // One stretch.
    const began = now;
    const round = s.stretch;
    before = seats.map((x) => s.scores[x.id]);
    noise = tempers.map(() => 0);
    const me = tempers.map((temper, i) => ({
      temper,
      id: `p${i}`,
      line: null as null | { from: number; to: number },
      tell: null as null | { from: number; to: number; down: boolean },
      said: false,
      laughs: null as null | { from: number; to: number },
      mood: rng(),
      sec: 1.6 + rng(),
    }));
    let level = s.her.start;
    const seen = [level];
    let quietSince = 0;
    while (s.phase === "stretch" && s.stretch === round) {
      now += DT;
      if (now - start >= total) {
        s = rules.timeout(s, tbl);
        break;
      }
      const t = now - began;
      const beat = Math.floor(t) !== Math.floor(t - DT);
      const talking = me.some((m) => m.line);
      const left = me.filter((m) => !m.said).length;
      const looks = seen[Math.max(0, seen.length - 13)];
      const laugh = (m: (typeof me)[number], from: number, to: number) => {
        m.laughs = { from, to };
        for (const o of me) if (o !== m && !o.tell && !o.line && rng() < 0.75) o.tell = { from: from + 0.3 + rng() * 0.5, to: to + 0.2 + rng() * 0.4, down: false };
      };
      for (const [i, m] of me.entries()) {
        if (m.tell && t >= m.tell.from) {
          if (t >= m.tell.to) {
            move(m.id, { type: "pad", what: "noise", from: m.tell.from, to: t, on: false });
            m.tell = null;
          } else if (!m.tell.down || beat) {
            m.tell.down = true;
            move(m.id, { type: "pad", what: "noise", from: m.tell.from, to: t, on: true });
          }
        }
        if (s.phase !== "stretch") break;
        const loud = level > 70 ? 2 : level > 45 ? 1 : 0.4;
        if (m.laughs && t >= m.laughs.from) {
          noise[i] += DT * loud;
          if (t >= m.laughs.to) m.laughs = null;
          continue;
        }
        if (m.line) {
          noise[i] += DT * loud;
          if (t < m.line.to) {
            if (beat) move(m.id, { type: "pad", what: "line", from: m.line.from, to: t, on: true });
            continue;
          }
          move(m.id, { type: "pad", what: "line", from: m.line.from, to: t, on: false });
          m.said = !!s.lines[m.id];
          m.line = null;
          for (const o of me) if (o !== m && rng() < giggly) laugh(o, t + 0.2 + rng() * 0.8, t + 1.3 + rng() * 1.6);
          continue;
        }
        const ahead = seats.every((x) => x.id === m.id || s.scores[m.id] > s.scores[x.id]);
        if (m.temper === "shouts when ahead" && round === STRETCHES && ahead && t > 5 && !m.laughs) {
          laugh(m, t, t + 14);
          continue;
        }
        if (m.said || talking || t > s.lastCall - 0.2 || t < s.opens[m.id] + 0.5) continue;
        const hush = t - quietSince;
        const hurry = s.lastCall - t < left * 2.5 + 0.5;
        const last = s.lastCall - t < m.sec + 0.6;
        // The TV is a second late, and so are people.
        const fits = looks + m.sec * s.her.lift < 104;
        const careful = hush > 0.4 && ((looks >= 35 && fits) || hurry);
        const waits = (looks >= 60 && looks < 90) || last;
        // Once it goes round, waiting only makes her sink. What is left to choose is whether she should.
        const turns = round > 2;
        const go = {
          early: hush > 0.4,
          patient: turns ? hush > 0.3 && (fits || t - s.opens[m.id] > 4) : careful,
          greedy: turns || waits,
          whenever: turns ? hush > m.mood * 2 : t > OPENS + m.mood * (s.lastCall - 6),
          chatty: turns ? hush > 0.2 : (quietSince > 0 && hush > 0.2) || hurry,
          stalls: waits,
          silent: false,
          "shouts when ahead": turns ? fits || t - s.opens[m.id] > 4 : careful,
        }[m.temper];
        if (go && rng() < 0.3 && move(m.id, { type: "pad", what: "line", from: t, to: t, on: true })) {
          m.line = { from: t, to: t + m.sec };
          const cue = s.script[m.id].cue;
          if (cue && !s.lines[cue]) early++;
        }
      }
      if (s.phase !== "stretch") break;
      const loud = me.some((m) => m.line || (m.laughs && t >= m.laughs.from));
      if (loud) quietSince = t;
      level = Math.max(0, level + (loud ? s.her.lift : -s.her.sink) * DT);
      seen.push(level);
    }
  }
  const points = seats.map((x) => s.scores[x.id]);
  return { points, before, woken: s.woken, seconds: now, early };
}

describe("a fair night", () => {
  /** Two or three seconds on a machine that has nothing else to do. */
  const SLOW = 40_000;
  const TEMPERS: Temper[] = ["early", "patient", "greedy", "whenever", "chatty"];
  const run = (games: number, giggly: number, who: (seed: number) => Temper[]) => {
    const wins: Partial<Record<Temper, number>> = {};
    const seats: Partial<Record<Temper, number>> = {};
    let woken = 0;
    let early = 0;
    let longestGame = 0;
    for (let seed = 1; seed <= games; seed++) {
      const tempers = who(seed);
      const g = evening(tempers, giggly, seed);
      const best = Math.max(...g.points);
      const top = tempers.filter((_, i) => best > 0 && g.points[i] === best);
      for (const x of tempers) seats[x] = (seats[x] ?? 0) + 1;
      for (const x of top) wins[x] = (wins[x] ?? 0) + 1 / top.length;
      woken += g.woken / games;
      early += g.early / games;
      longestGame = Math.max(longestGame, g.seconds);
    }
    return { rate: (x: Temper) => (wins[x] ?? 0) / (seats[x] ?? 1), woken, early, longestGame };
  };
  const mixed = (seed: number) => TEMPERS.map((_, i) => TEMPERS[(i + seed) % 5]).slice(0, 4);

  it("is won by every temper sometimes and by none most of the time", () => {
    const r = run(150, 0.2, mixed);
    for (const x of TEMPERS) {
      expect(r.rate(x), x).toBeGreaterThan(0.1);
      expect(r.rate(x), x).toBeLessThan(0.45);
    }
    expect(r.longestGame).toBeLessThan(5 * 60);
    // Of the twenty answers or so in a game, hardly one comes before its question.
    expect(r.early).toBeLessThan(1);
  }, SLOW);

  it("doesn't reward waiting for the eyelid, or letting the others go ahead", () => {
    const others: Temper[] = ["early", "whenever", "chatty"];
    for (const x of ["greedy", "stalls"] as const) expect(run(60, 0.2, (seed) => [...others.slice(0, seed % 4), x, ...others.slice(seed % 4)]).rate(x), x).toBeLessThan(0.45);
  }, SLOW);

  it("wakes her now and then, in a family of monks and in a family of gigglers", () => {
    const monks = run(40, 0, mixed).woken;
    const gigglers = run(40, 0.5, mixed).woken;
    expect(monks).toBeGreaterThan(0.5);
    expect(gigglers).toBeLessThan(4);
    expect(gigglers).toBeGreaterThan(monks);
  }, SLOW);

  it("doesn't pay to stay silent, or to shout when you're ahead", () => {
    const others: Temper[] = ["patient", "chatty", "whenever"];
    expect(run(10, 0.2, () => ["silent", ...others]).rate("silent")).toBe(0);
    // How often somebody who is alone in front before the last conversation still wins.
    const holds = (star: Temper) => {
      let led = 0;
      let won = 0;
      for (let seed = 1; seed <= 70; seed++) {
        const { points, before } = evening([star, ...others], 0.2, seed);
        if (before[0] <= Math.max(...before.slice(1))) continue;
        led++;
        if (points[0] === Math.max(...points)) won++;
      }
      expect(led).toBeGreaterThan(8);
      return won / led;
    };
    expect(holds("shouts when ahead")).toBeLessThan(holds("patient") - 0.1);
  }, SLOW);
});
