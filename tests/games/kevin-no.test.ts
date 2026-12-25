import { describe, expect, it, vi } from "vitest";
import { seededRng, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { behind, bunches, forKevin, inARow, middleOfPen, onMap, place } from "@/games/kevin-no/bot";
import { DIDS, ENDINGS, FIELDS, HATLESS, HOME, KEVIN, LINES, MET, MOODS, TEACH, type Did } from "@/games/kevin-no/content";
import { BARKS, barksIn, COUNT, fill, haul, lastOutcome, moodOf, outcome, PERFECT, showTimes, TALLY, thanks, VERDICT, type Before } from "@/games/kevin-no/engine";
import { FIELD, flockIn, fromGate, isInPen, KEVIN_WORTH, lastSpot, makeField, onStraw, SHEEP, slot, STRAW, THINGS, whereIs, type Field, type Spot } from "@/games/kevin-no/field";
import { Finger } from "@/games/kevin-no/finger";
import { arrows, bark, FANS, flight, HELLO_ROOM, KEVIN_RUN, nearestDog, reach, RUN_SECONDS, tooClose, WALK_SECONDS, walkHome } from "@/games/kevin-no/flock";
import meta from "@/games/kevin-no/meta";
import { closeTo } from "@/games/kevin-no/camera";
import { LISTENS, lengthOf, nothingMoves, pauseOf, restOf, runsOf, stopsAt } from "@/games/kevin-no/pace";
import { atGate, faceOf, HEADROOM, himAt, labelsOf, lampSpots, listIn, standing } from "@/games/kevin-no/places";
import rules, { type State, type View } from "@/games/kevin-no/rules";
import { COLLARS, VOICES } from "@/games/kevin-no/dogs";
import { lampAt, penOf } from "@/games/kevin-no/yard";
import { shortName } from "@/party/rules";
import { afterBark, ask, split, underMap } from "@/games/kevin-no/words";
import { TestTable } from "../hub/harness";

// Thousands of barks take a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** An empty field with the gate in the middle of the right side. */
const BARE: Field = {
  scene: "meadow",
  grass: { x: 0, y: 0, w: 1260, h: 1000 },
  pen: { side: "right", x: 1260, y: 335, w: 240, h: 330, gate: [1260, 500], out: [-1, 0] },
  things: [],
  walls: [],
  tent: null,
};
const PEN = middleOfPen(BARE);
/** Out of everybody's way and out of earshot. */
const AWAY: Spot = [100, 900];

const before = (over: Partial<Before>): Before => {
  const sheep = over.sheep ?? [];
  return { field: BARE, sheep, penned: [], kevin: 0, dressed: [], helpers: sheep.map(() => []), dogs: {}, pack: 4, times: 1, ...over };
};
const far = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const state = (t: TestTable) => t.table.state as State;
const tv = (t: TestTable) => t.view(null).view as View;
const phone = (t: TestTable, id: PlayerId) => t.view(id).view as View;
const game = (people = 4, seed = 1) => new TestTable(meta, rules, { people, seed });
const dog = (x: number, y: number) => ({ type: "dog", x, y });
const mapIn = (t: TestTable): Field => makeField(FIELDS.find((f) => f.id === state(t).fields[state(t).field - 1])!);
/** Somewhere on the way from the gate straight out into the field. */
const before1 = (field: Field, by: number): Spot => [field.pen.gate[0] + field.pen.out[0] * by, field.pen.gate[1] + field.pen.out[1] * by];
/** Lets the clock run until the field is `field`, the bark `bark` and the phase `phase`. */
const until = (t: TestTable, field: number, bark: number, phase: State["phase"] = "place") => {
  while (!(state(t).field === field && state(t).bark === bark && state(t).phase === phase)) if (!t.pass()) throw new Error(`never got to ${phase} ${field}:${bark}`);
};

describe("the flock", () => {
  it("runs straight away from one dog, further the closer it is", () => {
    const run = bark(BARE, [AWAY, [700, 200], [700, 330]], [], 0, [{ x: 600, y: 200 }], 4);
    expect(run.by).toEqual([0, 0, 0]);
    expect(run.end[1][0]).toBeGreaterThan(1000);
    const ran = (i: number) => far(run.end[i], [[0, 0], [700, 200], [700, 330]][i] as Spot);
    expect(ran(1)).toBeGreaterThan(ran(2));
  });

  it("doesn't mind a dog out of earshot", () => {
    const run = bark(BARE, [AWAY, [700, 200]], [], 0, [{ x: 700, y: 200 + reach(4) }], 4);
    expect(run.by[1]).toBeNull();
    expect(run.end[1]).toEqual([700, 200]);
  });

  it("walks in by itself once it reaches the straw", () => {
    const run = bark(BARE, [AWAY, [760, 500]], [], 0, [{ x: 660, y: 500 }], 4);
    expect(run.penned).toEqual([1]);
    expect(run.inAt).toEqual([{ sheep: 1, t: expect.any(Number) }]);
    expect(isInPen(BARE, ...run.end[1])).toBe(true);
  });

  it("scatters when two dogs share a spot", () => {
    const flock: Spot[] = [AWAY, [600, 460], [600, 500], [600, 540], [650, 480], [650, 520]];
    const spread = (dogs: Spot[]) => {
      const ys = bark(BARE, flock, [], 0, dogs.map(([x, y]) => ({ x, y })), 4).path[30].filter((_, i) => i % 2 === 1).slice(1);
      return Math.max(...ys) - Math.min(...ys);
    };
    expect(spread([[500, 500], [505, 505]])).toBeGreaterThan(spread([[500, 500]]) + 150);
  });

  it("leaves when a dog barks in the gate", () => {
    const run = bark(BARE, [AWAY, [1050, 480], [1060, 560]], [], 0, [{ x: PEN[0], y: PEN[1] }], 4);
    expect(run.penned).toEqual([]);
    for (const i of [1, 2]) expect(fromGate(BARE, run.end[i])).toBeGreaterThan(fromGate(BARE, [1050, 480]) + 60);
  });

  it("stays in once it is in", () => {
    const run = bark(BARE, [AWAY, slot(BARE, 0)], [1], 0, [{ x: PEN[0], y: PEN[1] }], 4);
    expect(run.penned).toEqual([1]);
    expect(run.end[1]).toEqual(slot(BARE, 0));
  });

  it("follows the same path every time, in whole numbers, without jumps", () => {
    for (const card of FIELDS.filter((_, i) => i % 13 === 0)) {
      const field = makeField(card);
      const { sheep, kevin } = flockIn(field, card.seed, 4);
      const dogs = [behind(field, sheep.slice(0, 3)), behind(field, sheep.slice(5, 8)), [750, 500] as Spot].map(([x, y]) => ({ x: Math.round(x), y: Math.round(y) }));
      const run = bark(field, sheep, [], kevin, dogs, 4);
      expect(bark(field, sheep, [], kevin, dogs, 4)).toEqual(run);
      expect(run.path).toHaveLength(RUN_SECONDS * 10 + 1);
      expect(run.path[0]).toEqual(sheep.flat());
      expect(run.path.flat().every(Number.isInteger)).toBe(true);
      for (let i = 0; i < sheep.length; i++) {
        const at = (k: number): Spot => [run.path[k][2 * i], run.path[k][2 * i + 1]];
        for (let k = 1; k < run.path.length; k++) expect(far(at(k), at(k - 1)), `${card.id} sheep ${i} at ${k}`).toBeLessThan(85);
        // Whoever isn't in stands on the grass where the path left it; whoever is in has reached its place in the hay.
        expect(far(at(run.path.length - 1), run.end[i]), `${card.id} sheep ${i}`).toBeLessThan(60);
        const { grass } = field;
        if (!run.penned.includes(i)) expect(run.end[i][0] > grass.x && run.end[i][0] < grass.x + grass.w && run.end[i][1] > grass.y && run.end[i][1] < grass.y + grass.h).toBe(true);
      }
    }
  });

  it("shows on the phone roughly where a sheep would run", () => {
    const at = flight(BARE, [300, 300], { x: 200, y: 300 }, 4)!;
    const run = bark(BARE, [AWAY, [300, 300]], [], 0, [{ x: 200, y: 300 }], 4);
    expect(far(at, run.end[1])).toBeLessThan(60);
    expect(flight(BARE, [300, 300], { x: 900, y: 900 }, 4)).toBeNull();
    // Kevin comes, his friends keep quiet about it, the others run. In the dark he is one of them.
    const s = { map: BARE, sheep: [[600, 500], [620, 520], [300, 300], [1200, 900]] as Spot[], penned: [], kevin: 0, pack: 4, last: false };
    expect(arrows(s, [300, 400]).map((a) => a.sheep)).toEqual([0, 2]);
    expect(arrows(s, [300, 400])[0].to).toEqual([300, 400]);
    expect(arrows({ ...s, kevin: null }, [300, 400]).map((a) => a.sheep)).toEqual([0, 1, 2]);
    expect(arrows({ ...s, last: true }, [300, 400]).map((a) => a.sheep)).toEqual([0]);
    expect(arrows({ ...s, last: true }, [100, 100])).toEqual([]);
  });

  it("never runs faster because there are more dogs about", () => {
    const card = FIELDS[5];
    const field = makeField(card);
    const { sheep, kevin } = flockIn(field, card.seed, 8);
    const rng = seededRng(3);
    for (let k = 0; k < 12; k++) {
      const dogs = Array.from({ length: 8 }, () => ({ x: 600 + Math.round(rng() * 300), y: 350 + Math.round(rng() * 300) }));
      const { path } = bark(field, sheep, [], kevin, dogs, 8);
      const fastest = Math.max(...path.slice(1).flatMap((p, j) => sheep.map((_, i) => Math.hypot(p[2 * i] - path[j][2 * i], p[2 * i + 1] - path[j][2 * i + 1]))));
      expect(fastest).toBeLessThan(90);
    }
  });

  it("credits both dogs when two did the same work, and only the near one when the other was far", () => {
    const pushers = (dogs: Spot[]) => bark(BARE, [AWAY, [700, 200]], [], 0, dogs.map(([x, y]) => ({ x, y })), 4).pushers[1];
    expect(pushers([[600, 190], [590, 220]])).toEqual([0, 1]);
    expect(pushers([[650, 200], [360, 220]])).toEqual([0]);
    expect(pushers([[100, 900]])).toEqual([]);
  });
});

describe("where a dog is", () => {
  it("has a name to shout", () => {
    const f: Field = { ...BARE, things: [{ kind: "pond", x: 300, y: 300, r: 118 }], walls: [{ x1: 700, y1: 800, x2: 900, y2: 800 }], tent: { x: 600, y: 100, w: 230, h: 190 } };
    const spots: [Spot, string][] = [
      [PEN, "in the pen"],
      [[330, 520], "at the pond"],
      [[700, 200], "in the wedding tent"],
      [[1100, 500], "on the straw"],
      [[800, 850], "at the wall"],
      [[690, 60], "at the tent"],
      [[60, 330], "left of the pond"],
      [[300, 20], "behind the pond"],
      [[290, 560], "in front of the pond"],
      [[500, 420], "between the pond and the gate"],
      [[60, 950], "out in the open, bottom left"],
      [[1200, 60], "out in the open, top right"],
      [[640, 600], "behind the wall"],
      [[1000, 820], "at the wall"],
      [[1050, 820], "right of the wall"],
      // Just missed the pen: that is worth knowing.
      [[1380, 315], "in the yard, not in the pen"],
    ];
    for (const [at, words] of spots) expect(whereIs(f, at), String(at)).toBe(words);
    expect(whereIs(BARE, [750, 500])).toBe("right in the middle");
  });

  it("hardly ever has nothing to go by", () => {
    let vague = 0;
    let all = 0;
    for (const card of FIELDS) {
      const field = makeField(card);
      for (const bunch of bunches(flockIn(field, card.seed, 4).sheep, [])) {
        all++;
        if (/open|middle/.test(whereIs(field, onMap(behind(field, bunch))))) vague++;
      }
    }
    expect(vague / all).toBeLessThan(0.2);
  });
});

describe("Kevin", () => {
  it("runs to the nearest bark, and three friends come along", () => {
    const run = bark(BARE, [[400, 500], [350, 460], [350, 540], [450, 440], [470, 560], [1100, 100]], [], 0, [{ x: 640, y: 500 }, { x: 400, y: 990 }], 4);
    expect(run.caller).toBe(0);
    expect(run.fans).toHaveLength(FANS);
    expect(far(run.end[0], [640, 500])).toBeLessThan(80);
    for (const i of run.fans) expect(run.end[i][0]).toBeGreaterThan(400);
  });

  it("gets tired", () => {
    const run = bark(BARE, [[100, 100], [900, 900]], [], 0, [{ x: 1200, y: 100 }], 4);
    expect(run.end[0][0]).toBeGreaterThan(40 + KEVIN_RUN);
    expect(run.end[0][0]).toBeLessThan(110 + KEVIN_RUN);
  });

  it("doesn't care about hay, only about a dog in the pen", () => {
    expect(bark(BARE, [[1000, 500]], [], 0, [{ x: 1100, y: 500 }], 4).penned).toEqual([]);
    expect(bark(BARE, [[900, 300]], [], 0, [{ x: PEN[0], y: PEN[1] }], 4).penned).toEqual([0]);
  });

  it("has said hello to a dog that stands on top of him, and goes to see another one", () => {
    const at: Spot = [600, 500];
    const next = (dogs: Spot[], pack = 4, from = at) => nearestDog(BARE, from, dogs.map(([x, y]) => ({ x, y })), pack);
    expect(next([[620, 500], [900, 500]])).toBe(1);
    // Nobody else to see: then he stays with this one.
    expect(next([[620, 500]])).toBe(0);
    expect(next([[620, 500], [500, 500]])).toBe(0);
    // The one in the pen is always worth it, however close.
    const door: Spot = [1220, 500];
    expect(next([[1310, 500], [900, 500]], 4, door)).toBe(0);
    // The phone doesn't promise what won't happen.
    const s = { map: BARE, sheep: [at], penned: [], kevin: 0, pack: 4, last: false };
    expect(tooClose(s, [600, 500 + HELLO_ROOM - 1])).toBe(true);
    expect(arrows(s, [600, 500 + HELLO_ROOM - 1])).toEqual([]);
    expect(arrows(s, [600, 500 + HELLO_ROOM])).toHaveLength(1);
    expect(arrows({ ...s, last: true }, [600, 560])).toHaveLength(1);
    expect(tooClose({ ...s, kevin: null }, at)).toBe(false);
  });

  it("hears a dog in the pen better when there are many about", () => {
    const dogs = [{ x: 1300, y: 500 }, { x: 460, y: 500 }];
    expect(nearestDog(BARE, [860, 500], dogs, 4)).toBe(1);
    expect(nearestDog(BARE, [860, 500], dogs, 6)).toBe(0);
  });

  it("can be brought in from the far side of every kind of field within four barks", () => {
    for (const card of FIELDS) {
      const field = makeField(card);
      const flock = flockIn(field, card.seed, 4);
      let sheep = flock.sheep;
      let penned: number[] = [];
      for (let k = 0; k < BARKS && !penned.includes(flock.kevin); k++) {
        const lead = forKevin(field, sheep[flock.kevin]);
        const run = bark(field, sheep, penned, flock.kevin, [{ x: Math.round(lead[0]), y: Math.round(lead[1]) }], 4);
        ({ end: sheep, penned } = run);
      }
      expect(penned, `${card.id} ${card.name}`).toContain(flock.kevin);
    }
  });
});

describe("points", () => {
  it("gives everybody who barked a point a sheep, and one more to the dog that helped it", () => {
    // Ana sends one sheep in. Bo only gets a visit from Kevin.
    const o = outcome(before({ sheep: [AWAY, [760, 500]], dogs: { p1: [660, 500], p2: [260, 900] } }));
    expect(o.family).toBe(1);
    expect(o.deeds.p1).toMatchObject({ moved: 1, helped: 1, kevin: false, called: false, points: 2 });
    expect(o.deeds.p2).toMatchObject({ moved: 1, helped: 0, own: 0, called: true, points: 1 });
    expect(o.deeds.p3).toBeUndefined();
  });

  it("remembers who brought a sheep closer on an earlier bark", () => {
    const first = outcome(before({ sheep: [AWAY, [250, 500]], dogs: { p1: [150, 500] } }));
    expect(first.family).toBe(0);
    expect(first.helpers[1]).toEqual(["p1"]);
    const second = outcome(before({ sheep: first.end, helpers: first.helpers, dogs: { p1: [100, 100], p2: [first.end[1][0] - 100, 500] } }));
    expect(second.family).toBe(1);
    expect(second.deeds.p1.points).toBe(2);
    expect(second.deeds.p2.points).toBe(2);
  });

  it("doesn't thank a dog that sent it the wrong way", () => {
    const o = outcome(before({ sheep: [AWAY, [700, 500]], dogs: { p1: [800, 500] } }));
    expect(o.helpers[1]).toEqual([]);
  });

  it("counts Kevin as ten, five more for who brought him, and everything double in the last field", () => {
    const b = before({ sheep: [[900, 500], [100, 100]], dogs: { p1: PEN } });
    expect(outcome(b)).toMatchObject({ family: 10, did: "in", who: "p1", met: true });
    expect(outcome(b).deeds.p1).toMatchObject({ helped: 0, kevin: true, called: true, own: 5, points: 15 });
    expect(outcome({ ...b, times: 2 }).deeds.p1.points).toBe(30);
    expect(PERFECT).toBe(170);
  });

  it("counts everybody double who went through the wedding tent, also earlier", () => {
    const party: Field = { ...BARE, tent: { x: 640, y: 440, w: 230, h: 120 } };
    const o = outcome(before({ field: party, sheep: [AWAY, [600, 500], [1050, 300]], dogs: { p1: [560, 500] } }));
    expect(o.dressed).toContain(1);
    expect(o).toMatchObject({ penned: [1], family: 2 });
    expect(o.deeds.p1).toMatchObject({ helped: 1, own: 2, points: 4 });
    const kevin = outcome(before({ field: party, sheep: [[900, 500]], dressed: [0], dogs: { p1: PEN, p2: [100, 100] } }));
    expect(kevin).toMatchObject({ family: 20, did: "clear" });
    expect(kevin.deeds.p1.own).toBe(10);
    expect(kevin.deeds.p2.points).toBe(20);
  });

  it("pays two dogs side by side the same, and tells a dog that was drowned out by whom", () => {
    const flock: Spot[] = [AWAY, [760, 460], [760, 540]];
    const o = outcome(before({ sheep: flock, dogs: { p1: [660, 490], p2: [655, 515] } }));
    expect(o.family).toBe(2);
    expect(o.deeds.p1.points).toBe(o.deeds.p2.points);
    const far = outcome(before({ sheep: flock, dogs: { p1: [660, 490], p2: [420, 500], p3: [300, 900] } }));
    expect(far.deeds.p2).toMatchObject({ moved: 0, own: 0, louder: "p1" });
    expect(far.deeds.p1.louder).toBeNull();
  });

  it("tells every bark from where Kevin stands", () => {
    const flock: Spot[] = [AWAY, [600, 460], [600, 500], [600, 540]];
    const did = (over: Partial<Before>) => outcome(before({ sheep: flock, ...over })).did;
    expect(did({})).toBe("asleep");
    expect(did({ dogs: { p1: [300, 300], p2: [310, 300], p3: [320, 310], p4: [900, 900] } })).toBe("crowd");
    const barn: Field = { ...BARE, things: [{ kind: "bathtub", x: 330, y: 300, r: 44 }] };
    expect(outcome(before({ field: barn, sheep: flock, dogs: { p1: [300, 300], p2: [310, 300], p3: [320, 310] } }))).toMatchObject({ did: "crowdAt", n: 3, thing: "bathtub" });
    expect(did({ dogs: { p1: [700, 500] } })).toBe("escape");
    expect(did({ sheep: [[700, 500], ...flock.slice(1)], dogs: { p1: [300, 500] } })).toBe("no");
    expect(did({ sheep: [[1000, 500], [700, 480]], dogs: { p1: PEN, p2: [600, 480] } })).toBe("clear");
    expect(did({ sheep: [[400, 500], [100, 100]], dogs: { p1: [700, 500] } })).toBe("closer");
    expect(did({ sheep: [[600, 500], [100, 100]], dogs: { p1: [450, 500] } })).toBe("farther");
    expect(did({ sheep: [[600, 500], [100, 100]], dogs: { p1: [600, 560] } })).toBe("beside");
    // He is in already: now it is about who joins him.
    const inside = { sheep: [slot(BARE, 0), [760, 500], AWAY] as Spot[], penned: [0] };
    expect(outcome(before({ ...inside, dogs: { p1: [660, 500] } }))).toMatchObject({ did: "homeSome", n: 1 });
    expect(did({ ...inside, dogs: { p1: [100, 100] } })).toBe("homeNone");
    const party: Field = { ...BARE, tent: { x: 500, y: 400, w: 230, h: 190 } };
    expect(did({ field: party, sheep: [[400, 500], AWAY], dogs: { p1: [800, 500] } })).toBe("guest");
  });

  it("has Kevin judge every field", () => {
    expect([moodOf(1, 12, true), moodOf(2, 11, true), moodOf(1, 20, false), moodOf(2, 0, false)]).toEqual(["inMany", "inFew", "outMany", "outFew"]);
    expect([moodOf(3, 20, true), moodOf(3, 20, false)]).toEqual(["nightIn", "nightOut"]);
  });

  it("writes it down nicely", () => {
    expect(fill("{N} dogs, one {thing}.", { n: 3, thing: "pond" })).toBe("Three dogs, one pond.");
    expect(fill("Well called, {dog}.", { dog: "Ana" })).toBe("Well called, Ana.");
    expect([haul(16, 1), haul(16, 0), haul(1, 0), haul(0, 0), haul(0, 1)]).toEqual(["16 sheep and Kevin", "16 sheep, no Kevin", "One sheep, no Kevin", "No sheep, no Kevin", "Just Kevin"]);
    expect([haul(47, 2), haul(47, 3), haul(47, 4)]).toEqual(["47 sheep and Kevin twice", "47 sheep and Kevin 3 times", "47 sheep and Kevin every time"]);
  });
});

describe("the last bark", () => {
  const far1 = (dogs: Record<PlayerId, Spot>, kevin: Spot = [300, 500]) => lastOutcome(before({ sheep: [kevin, [600, 200]], dogs, times: 2 }));

  it("is Kevin going from dog to dog into the pen, and thanks them more the later he meets them", () => {
    const o = far1({ p1: [990, 500], p2: [640, 520], p3: PEN, p4: [100, 40] });
    expect(o.visits.map((v) => v.id)).toEqual(["p2", "p1", "p3"]);
    expect(o).toMatchObject({ did: "lastIn", caller: "p3", family: 20, penned: [0], n: 3 });
    expect([o.deeds.p2.points, o.deeds.p1.points, o.deeds.p3.points, o.deeds.p4.points]).toEqual([30, 38, 45, 20]);
    expect([1, 2, 3, 4].map((k) => thanks(k, 4))).toEqual([10, 15, 20, 25]);
    expect(isInPen(BARE, ...o.end[0])).toBe(true);
    expect(o.inAt[0].t).toBeLessThan(lengthOf(o.path));
    // The others are asleep.
    expect(o.end[1]).toEqual([600, 200]);
    expect(o.path.every((p) => p[2] === 600 && p[3] === 200 && p.every(Number.isInteger))).toBe(true);
  });

  it("ends where he hears nobody new, and pays nobody", () => {
    const gap = far1({ p1: [600, 500], p3: PEN });
    expect(gap).toMatchObject({ did: "lastNo", who: "p1", family: 0, penned: [] });
    expect(Object.values(gap.deeds).every((d) => d.points === 0)).toBe(true);
    expect(far1({ p1: PEN, p2: PEN })).toMatchObject({ did: "lastDeaf", caller: null, family: 0 });
    expect(far1({})).toMatchObject({ did: "asleep", family: 0 });
  });

  it("goes to the nearest one first, even if that is the wrong way", () => {
    const o = far1({ p1: [600, 500], p2: [200, 500], p3: [900, 500], p4: PEN });
    expect(o.visits[0].id).toBe("p2");
    // From there p1 is out of earshot: 400 is as far as a bark carries.
    expect(o.did).toBe("lastNo");
  });

  it("can be done in every evening field, and never lasts too long", () => {
    for (const card of FIELDS.filter((f) => f.scene === "evening")) {
      const field = makeField(card);
      for (const pack of [2, 3, 4, 6, 10]) {
        const { sheep, kevin } = flockIn(field, card.seed, pack);
        const spot = lastSpot(field, card.seed, pack, sheep);
        const at = sheep.map((x, i) => (i === kevin ? spot : x));
        const row = Array.from({ length: pack }, (_, i) => inARow(field, spot, i + 1, pack)).map(([x, y]) => ({ x: Math.round(x), y: Math.round(y) }));
        const walk = walkHome(field, at, kevin, row, pack);
        expect(walk.home, `${card.id} with ${pack}`).not.toBeNull();
        expect(lengthOf(walk.path)).toBeLessThanOrEqual(WALK_SECONDS + 0.1);
        // Nobody brings him in alone.
        expect(walkHome(field, at, kevin, [row[pack - 1]], pack).home, `${card.id} alone of ${pack}`).toBeNull();
        for (let k = 1; k < walk.path.length; k++) expect(far([walk.path[k][2 * kevin], walk.path[k][2 * kevin + 1]], [walk.path[k - 1][2 * kevin], walk.path[k - 1][2 * kevin + 1]])).toBeLessThan(110);
      }
    }
  });

  it("forgives one person who has a better idea, from three dogs up", () => {
    for (const card of FIELDS.filter((f, i) => f.scene === "evening" && i % 2)) {
      const field = makeField(card);
      for (const pack of [3, 4, 6, 8]) {
        const { sheep, kevin } = flockIn(field, card.seed, pack);
        const spot = lastSpot(field, card.seed, pack, sheep);
        const at = sheep.map((x, i) => (i === kevin ? spot : x));
        const row = Array.from({ length: pack - 1 }, (_, i) => inARow(field, spot, i + 1, pack - 1)).map(([x, y]) => ({ x: Math.round(x), y: Math.round(y) }));
        expect(walkHome(field, at, kevin, row, pack).home, `${card.id}, ${pack - 1} of ${pack}`).not.toBeNull();
      }
    }
  });

  it("can be done by somebody who is left alone", () => {
    for (const card of FIELDS.filter((f) => f.scene === "evening")) {
      const field = makeField(card);
      const { sheep, kevin } = flockIn(field, card.seed, 1);
      const spot = lastSpot(field, card.seed, 1, sheep);
      const at = sheep.map((x, i) => (i === kevin ? spot : x));
      for (const [x, y] of [middleOfPen(field), inARow(field, spot, 1, 1)]) expect(walkHome(field, at, kevin, [{ x, y }], 1).home, card.id).not.toBeNull();
      // He has some way to go all the same.
      expect(fromGate(field, spot), card.id).toBeGreaterThan(STRAW);
    }
  });

  it("comes after the last field has been counted, and puts Kevin back outside with his hat on", () => {
    const t = game();
    until(t, 3, 3);
    const s = state(t);
    const field = mapIn(t);
    s.sheep[s.kevin] = before1(field, 300);
    expect(phone(t, "p1").kevin).toBeNull();
    const [x, y] = onMap(middleOfPen(field));
    t.move("p1", dog(x, y));
    t.pass();
    t.pass();
    // The TV has to know who is walking in; the phones hear about it afterwards.
    expect(tv(t).kevin).toBe(state(t).kevin);
    expect(phone(t, "p1").kevin).toBeNull();
    t.pass();
    // The field is counted now, and he keeps his opinion to himself.
    expect(state(t)).toMatchObject({ phase: "tally", bark: 3, verdict: null });
    expect(tv(t)).toMatchObject({ line: TEACH.counted, tally: { kevin: true, sheep: state(t).penned.length - 1 } });
    expect(tv(t).last).toBe(false);
    const { family } = state(t);
    t.pass();
    expect(state(t)).toMatchObject({ phase: "place", bark: 4, wasIn: true });
    const v = tv(t);
    expect(v).toMatchObject({ last: true, gotOut: true, kevin: state(t).kevin, line: TEACH.out, also: TEACH.also });
    expect(v.penned).not.toContain(v.kevin);
    expect(fromGate(field, v.sheep[v.kevin!])).toBeGreaterThan(500);
    // He doesn't make it this time. The first visit counts all the same.
    until(t, 3, 4, "verdict");
    expect(state(t).haul).toHaveLength(3);
    expect(state(t).haul[2]).toMatchObject({ kevin: true });
    expect(tv(t)).toMatchObject({ home: false, family });
    expect(tv(t).tally).toBeUndefined();
    expect(tv(t).line).toMatch(/^Kevin's verdict: /);
    t.pass();
    expect(state(t).phase).toBe("over");
    expect(tv(t).home).toBe(false);
  });

  it("says something else if he wasn't in the pen, and ends with him either way", () => {
    const t = game();
    until(t, 3, 4);
    expect(tv(t)).toMatchObject({ gotOut: false, line: TEACH["3:4"] });
    const field = mapIn(t);
    ["p1", "p2", "p3", "p4"].forEach((id, i) => {
      const [x, y] = onMap(inARow(field, state(t).sheep[state(t).kevin], i + 1, 4));
      t.move(id, dog(x, y));
    });
    until(t, 3, 4, "bark");
    expect(tv(t).show!.did).toBe("lastIn");
    until(t, 3, 4, "verdict");
    expect(tv(t)).toMatchObject({ home: true, family: 20 });
    expect(["p1", "p2", "p3", "p4"].map((id) => state(t).scores[id])).toEqual([30, 35, 40, 45]);
    t.pass();
    expect(t.table.results!.headline).toMatch(/Just Kevin: 20 of 170/);
  });
});

describe("a round", () => {
  it("counts a dog that arrives while the ears are up", () => {
    const t = game();
    t.move("p1", dog(300, 300));
    const step = t.step;
    t.pass();
    expect(state(t).phase).toBe("lock");
    expect(t.step).toBe(step);
    t.move("p2", dog(400, 400), { step });
    t.pass();
    expect(state(t).phase).toBe("bark");
    expect(tv(t).show!.dogs.map((d) => d.id)).toEqual(["p1", "p2"]);
    expect(t.move("p3", dog(500, 500), { quiet: true }).ok).toBe(false);
  });

  const ends = (t: TestTable) => t.view(null).clock!.deadline;

  it("leaves half of the clock for talking, however quick the thumbs are, and then a moment to change their mind", () => {
    const t = game();
    const start = t.now;
    for (const p of t.people) t.move(p.id, dog(700, 500));
    expect(ends(t)).toBe(start + 11_000);
    expect(phone(t, "p1").settling).toBe(true);
    until(t, 1, 2);
    const second = t.now;
    for (const id of ["p1", "p2", "p3"]) t.move(id, dog(700, 500));
    expect(phone(t, "p1").settling).toBe(false);
    t.now += 8000;
    t.move("p4", dog(700, 500));
    expect(ends(t)).toBe(second + 10_500);
  });

  it("lets the others hear of a dog that is moved late, but nobody waits longer than the clock said at first", () => {
    const t = game();
    const start = t.now;
    for (const p of t.people) t.move(p.id, dog(700, 500));
    // Plenty of time left: nothing changes.
    t.now = start + 5000;
    t.move("p1", dog(200, 200));
    expect(ends(t)).toBe(start + 11_000);
    t.now = start + 10_000;
    t.move("p1", dog(300, 200));
    expect(ends(t)).toBe(start + 12_500);
    expect(phone(t, "p1").mine).toEqual([300, 200]);
    // A dog that a phone sends because the time is up doesn't start it again.
    t.now = start + 12_450;
    t.move("p2", dog(400, 200));
    expect(ends(t)).toBe(start + 12_500);
    // Somebody who can't make up their mind gets to the end of the clock, and no further.
    const u = game();
    for (const p of u.people) u.move(p.id, dog(700, 500));
    for (let k = 1; state(u).phase === "place"; k++) {
      if (ends(u) - u.now <= 1000) u.pass();
      else {
        u.now += 1000;
        u.move("p1", dog(100 + (k % 9) * 100, 400));
      }
    }
    expect(u.now).toBe(start + 22_000);
  });

  it("keeps the ears up for a dog on its way, whoever presses Skip or Pause in between", () => {
    const t = game();
    for (const id of ["p1", "p2", "p3"]) t.move(id, dog(700, 500));
    const { step } = t;
    // Skip, pressed twice.
    t.skip();
    t.now += 300;
    t.skip();
    t.now += 200;
    expect(t.move("p4", dog(400, 400), { step, quiet: true }).ok).toBe(true);
    expect(ends(t)).toBe(t.now + 500);
    // The third one counts.
    t.skip();
    expect(state(t)).toMatchObject({ phase: "bark" });
    expect(tv(t).show!.dogs).toHaveLength(4);
    until(t, 1, 2, "lock");
    t.now += 900;
    t.pause();
    expect(ends(t)).toBe(t.now + 1000);
    expect(t.move("p4", dog(400, 400), { quiet: true }).ok).toBe(true);
    t.pass();
    expect(state(t).phase).toBe("bark");
  });

  it("never shows where the others put their dogs, nor the sheep before the TV has", () => {
    const t = game();
    for (const p of t.people) t.move(p.id, dog(700, 500));
    expect(tv(t).in).toHaveLength(4);
    expect(JSON.stringify(tv(t))).not.toContain("[700,500]");
    const then = phone(t, "p1").sheep;
    t.pass();
    t.pass();
    const mine = phone(t, "p1");
    expect(mine.show).toBeUndefined();
    expect(mine.sheep).toEqual(then);
    expect(mine.line).toBe("");
    expect(mine.deed!.points).toBeGreaterThanOrEqual(0);
    // It knows how long to look up, and that is the same for everybody.
    expect(mine.runs).toBe(tv(t).runs);
    expect(t.view(null).seats.every((s) => s.score === 0)).toBe(true);
    t.pass();
    expect(phone(t, "p1").sheep).toEqual(state(t).sheep);
  });

  it("pays nothing to a phone that does nothing", () => {
    const t = game();
    while (!t.over) {
      if (state(t).phase === "place") for (const id of ["p1", "p2", "p3"]) {
        const move = rules.bot(phone(t, id), id, t.rng, t.info());
        if (move) t.move(id, move);
      }
      t.pass();
    }
    expect(state(t).scores.p4).toBe(0);
    expect(t.table.results!.places.find((p) => p.id === "p4")!.place).toBe(4);
    expect(state(t).scores.p1).toBeGreaterThan(0);
  });

  it("goes on without anybody", () => {
    const t = game();
    for (const p of t.people) t.asleep.add(p.id);
    while (!t.over) t.pass();
    expect(state(t).family).toBe(0);
    expect(t.table.results!.headline).toBe("No sheep at all. Kevin had a lovely time.");
    expect(t.steps.filter((s) => s.startsWith("place"))).toHaveLength(12);
  });

  it("goes on when somebody leaves, and when the last one everybody waited for does", () => {
    const t = game();
    for (const id of ["p1", "p2", "p3"]) t.move(id, dog(700, 500));
    t.leave("p4");
    expect(state(t).settling).toBe(true);
    t.pass();
    t.pass();
    t.pass();
    // Nobody waits for them any more, or the countdown would tick with everybody in.
    expect(state(t).phase).toBe("place");
    expect(rules.waiting(state(t))).toEqual(["p1", "p2", "p3"]);
    for (const id of ["p1", "p2", "p3"]) t.move(id, dog(700, 500));
    expect(rules.waiting(state(t))).toEqual([]);
    t.play();
    expect(state(t).haul).toHaveLength(3);
  });

  it("lets somebody in halfway", () => {
    const t = game(3);
    t.pass();
    t.pass();
    t.arrive("p9");
    // With a voice nobody has yet.
    expect(new Set(Object.values(state(t).voices)).size).toBe(4);
    expect(phone(t, "p9").scores.p9).toBe(0);
    t.pass();
    expect(state(t).pack).toBe(4);
    t.move("p9", dog(10, 10));
    expect(phone(t, "p9").mine).toEqual([15, 15]);
  });

  it("ends a field when nobody is left outside", () => {
    const t = game();
    const s = state(t);
    const field = mapIn(t);
    s.penned = s.sheep.map((_, i) => i).filter((i) => i !== s.kevin);
    s.sheep = s.sheep.map((at, i) => (i === s.kevin ? before1(field, 300) : slot(field, s.penned.indexOf(i))));
    const [x, y] = onMap(middleOfPen(field));
    t.move("p1", dog(x, y));
    t.pass();
    t.pass();
    expect(tv(t).show!.did).toBe("clear");
    t.pass();
    expect(state(t)).toMatchObject({ phase: "tally", bark: 1, family: KEVIN_WORTH, haul: [{ sheep: SHEEP, dressed: 0, kevin: true, points: 30 }] });
  });

  it("hides Kevin in the third field until he is in or the field is counted", () => {
    const t = game();
    until(t, 3, 1);
    for (const id of [null, "p1"]) expect((t.view(id).view as View).kevin).toBeNull();
    expect(tv(t).line).toBe(TEACH["3:1"]);
    expect(tv(t).field.times).toBe(2);
    while (state(t).phase !== "tally") {
      expect(tv(t).kevin).toBeNull();
      t.pass();
    }
    expect(tv(t).kevin).toBe(state(t).kevin);
  });

  it("gives his hat to the phone whose dog he ran to, and to nobody else", () => {
    const t = game();
    until(t, 3, 1);
    const s = state(t);
    const field = mapIn(t);
    const at = s.sheep[s.kevin];
    // Away from the gate, so that he can't end up in the pen.
    const away = onMap([at[0] + (at[0] - field.pen.gate[0]) * 0.4, at[1] + (at[1] - field.pen.gate[1]) * 0.4]);
    const corner = onMap([field.pen.gate[0] > 750 ? 0 : 1500, field.pen.gate[1] > 500 ? 0 : 1000]);
    t.move("p2", dog(...away));
    if (far(away, at) < HELLO_ROOM) t.move("p2", dog(...onMap([at[0] - field.pen.out[1] * 200, at[1] + 200])));
    t.pass();
    t.pass();
    expect(phone(t, "p2").deed!.called).toBe(true);
    expect(afterBark(phone(t, "p2"), () => "")).toBe("Kevin came to you. Everybody else is guessing.");
    // Nothing on the TV gives him away, not even in small print.
    const show = tv(t).show!;
    expect([show.caller, ...Object.values(show.deeds).map((d) => d.called)]).toEqual([null, false]);
    if (show.did !== "escape") expect(tv(t).line).not.toContain("Bo");
    expect([null, "p1", "p2"].map((id) => (t.view(id).view as View).kevin)).toEqual([null, null, null]);
    t.pass();
    expect([null, "p1", "p2"].map((id) => (t.view(id).view as View).kevin)).toEqual([null, null, state(t).kevin]);
    expect(tv(t).line).toBe(TEACH["3:2"]);
    expect(ask(phone(t, "p2")).hint).toMatch(/Only you/);
    expect(ask(phone(t, "p1")).hint).toMatch(/One of them is Kevin/);
    // It is the latest one who knows.
    t.move("p3", dog(...onMap([state(t).sheep[state(t).kevin][0] > 750 ? 400 : 1100, corner[1]])));
    until(t, 3, 3);
    if (!state(t).penned.includes(state(t).kevin)) expect(phone(t, "p2").kevin).toBeNull();
  });

  it("never names the dog Kevin ran to while he is hiding, and tells nothing twice", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const t = game(4, seed);
      while (!t.over) {
        t.answer();
        t.pass();
        const s = state(t);
        if (s.phase !== "bark" || s.field < 3 || s.bark === BARKS || tv(t).kevin !== null) continue;
        if (s.shown!.did !== "escape") for (const name of ["Ana", "Bo", "Cy", "Dee"]) expect(tv(t).line).not.toContain(name);
      }
      expect(new Set(state(t).said).size).toBe(state(t).said.length);
    }
  });

  it("is about five minutes long and lets the show finish", () => {
    const t = game();
    const start = t.now;
    while (!t.over) t.pass();
    expect((t.now - start) / 1000).toBeGreaterThan(270);
    expect((t.now - start) / 1000).toBeLessThan(315);
    const show = showTimes();
    expect(show.woof + RUN_SECONDS).toBeLessThan(show.names);
    expect(show.line + 2.4).toBeLessThan(show.end);
    expect(show.end).toBeLessThan(10);
    // He looks at you before he speaks, and there is time to read what he says.
    for (const { kevin, line, end } of [TALLY, VERDICT]) {
      expect(line - kevin).toBeGreaterThan(0.89);
      expect(end - line).toBeGreaterThanOrEqual(2.5);
    }
    expect(COUNT.end).toBeLessThan(3);
    expect([1, 2, 3].map(barksIn)).toEqual([4, 4, 3]);
  });

  it("keeps what is stored and what is sent small", () => {
    const t = game(10, 3);
    let big = 0;
    while (!t.over) {
      t.answer();
      big = Math.max(big, JSON.stringify(state(t)).length);
      if (state(t).phase === "bark") {
        expect(JSON.stringify(tv(t)).length).toBeLessThan(20_000);
        expect(JSON.stringify(phone(t, "p1")).length).toBeLessThan(3_500);
      }
      t.pass();
    }
    expect(big).toBeLessThan(6_000);
  });

  it("remembers the best of the night, for these people only", () => {
    const now = 1_700_000_000_000;
    const played: string[] = [];
    const table = (names: string[], seen: Record<string, number> = {}, gameNo = 2) => ({ now, rng: seededRng(1), seats: names.map((name, i) => ({ id: `p${i + 1}`, name, avatar: i, bot: false, connected: true, gone: false })), options: {}, gameNo, seen, markSeen: (ids: readonly string[]) => void played.push(...ids), timer: () => {}, clock: null });
    const finish = (names: string[], family: number) => {
      rules.timeout({ ...rules.start(table(names)), phase: "verdict", family }, table(names));
      return played.at(-1)!;
    };
    const [good, older, old] = [71, 55, 90].map((n) => finish(["Ana", "Bo"], n));
    const strangers = finish(["Ana", "Zed"], 104);
    const seen = { [good]: now - 3_600_000, [older]: now - 60_000, [old]: now - 86_400_000, [strangers]: now - 60_000, m1: now };
    expect(rules.start(table(["bo ", "Ana"], seen)).best).toBe(71);
    expect(rules.start(table(["Ana", "Zed"], seen)).best).toBe(104);
    expect(rules.start(table(["Cy"], seen)).best).toBeNull();
    // The first game in a room has nothing to beat, whoever is called the same somewhere else.
    expect(rules.start(table(["Ana", "Bo"], seen, 1)).best).toBeNull();

    const s = rules.start(table(["Ana"]));
    const end = (family: number, best: number | null) => rules.results({ ...s, phase: "over", family, best, home: false, haul: [16, 14, 17].map((sheep, i) => ({ sheep, dressed: 0, kevin: i !== 1, points: 0 })) }, table(["Ana"]).seats)!.headline;
    expect(end(74, 71)).toBe("47 sheep and Kevin twice: 74, best tonight");
    expect(end(60, 71)).toBe("47 sheep and Kevin twice: 60. Best tonight: 71");
    expect(end(60, null)).toBe("47 sheep and Kevin twice: 60 of 170");
    for (const line of [end(74, 71), end(60, 71)]) expect(line.length).toBeLessThanOrEqual(48);
  });

  it("deals fields and lines that haven't been played", () => {
    const seen = Object.fromEntries([...FIELDS.filter((f) => !["m7", "w7", "e7"].includes(f.id)), ...KEVIN.slice(4), ...HATLESS.slice(2)].map((x) => [x.id, 5]));
    const s = rules.start({ now: 10, rng: seededRng(4), seats: [], options: {}, gameNo: 1, seen, markSeen: () => {}, timer: () => {}, clock: null });
    expect(s.fields).toEqual(["m7", "w7", "e7"]);
    expect([...s.deck.kevin].sort()).toEqual(["k1", "k2", "k3", "k4"]);
    expect([...s.deck.hatless].sort()).toEqual(["h1", "h2"]);
  });
});

describe("what is written", () => {
  const said = DIDS.flatMap((d) => LINES[d]);
  const endings = MOODS.flatMap((m) => ENDINGS[m]);
  const lines = [...KEVIN, ...HATLESS, ...HOME, ...said, ...endings];

  it("is enough, and nothing is there twice", () => {
    for (const scene of ["meadow", "wedding", "evening"]) expect(FIELDS.filter((f) => f.scene === scene)).toHaveLength(24);
    expect(KEVIN.length).toBeGreaterThanOrEqual(60);
    expect(HATLESS.length).toBeGreaterThanOrEqual(36);
    expect(said.length).toBeGreaterThanOrEqual(150);
    expect(endings.length).toBeGreaterThanOrEqual(50);
    const ids = [...lines, ...FIELDS].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    const texts = [...lines.map((l) => l.text), ...FIELDS.map((f) => f.name), ...Object.values(TEACH)].map((x) => x.toLowerCase());
    expect(new Set(texts).size).toBe(texts.length);
    expect(VOICES.length).toBeGreaterThanOrEqual(meta.players.max);
    expect(new Set(VOICES.map((v) => v.id)).size).toBe(VOICES.length);
    expect(new Set(COLLARS).size).toBe(meta.players.max);
  });

  it("fits on the TV and sounds like us", () => {
    const all = [...lines.filter((l) => !endings.includes(l)), ...endings.map(({ id, text }) => ({ id, text: `Kevin's verdict: ${text}` })), ...Object.values(TEACH).map((text) => ({ id: "teach", text }))];
    for (const { id, text } of all) {
      const said = fill(text, { dog: "Bartholomew", n: 12, thing: "oak tree" });
      expect(said.length, `${id}: ${said}`).toBeLessThanOrEqual(66);
      expect(said, id).not.toMatch(/[{}!—–]|\p{Extended_Pictographic}/u);
      expect(said, id).toMatch(/[.?]$/);
    }
    for (const f of FIELDS) expect(f.name.length, f.name).toBeLessThanOrEqual(26);
  });

  it("knows which lines are only true if he got there", () => {
    for (const id of MET) expect(said.find((l) => l.id === id)?.text, id).toContain("{dog}");
    // And has enough left for when he didn't, and for the evening, when the dog mustn't be named.
    for (const did of ["no", "closer", "farther", "beside"] as const) expect(LINES[did].filter((l) => !l.text.includes("{dog}")).length, did).toBeGreaterThanOrEqual(5);
  });

  it("is about Kevin, every time", () => {
    for (const { id, text } of said) expect(text, id).toContain("Kevin");
  });

  it("only leaves gaps the game can fill", () => {
    const n = ["n", "N"];
    const gaps: Partial<Record<Did, string[]>> = {
      in: ["dog"],
      no: ["dog"],
      guest: ["dog"],
      crowdAt: [...n, "thing"],
      crowd: n,
      escape: ["dog", ...n],
      wedding: n,
      big: n,
      closer: ["dog"],
      farther: ["dog"],
      beside: ["dog"],
      homeSome: n,
      lastIn: ["dog", ...n],
      lastNo: ["dog"],
    };
    for (const d of DIDS) for (const { id, text } of LINES[d]) for (const [, gap] of text.matchAll(/\{(\w+)\}/g)) expect(gaps[d] ?? [], `${id}: ${text}`).toContain(gap);
    for (const { id, text } of [...KEVIN, ...HATLESS, ...HOME, ...endings]) expect(text, id).not.toContain("{");
  });

  it("puts every field together properly, for any number of dogs", () => {
    for (const card of FIELDS) {
      const field = makeField(card);
      const { things, walls, tent, pen, grass } = field;
      expect(things.length, card.id).toBe(4);
      expect(new Set(things.map((t) => t.kind)).size, card.id).toBe(4);
      for (const t of things) expect(THINGS[t.kind], t.kind).toBeTruthy();
      expect(walls, card.id).toHaveLength(1);
      expect(tent !== null, card.id).toBe(card.scene === "wedding");
      expect(pen.x >= 0 && pen.y >= 0 && pen.x + pen.w <= FIELD.w && pen.y + pen.h <= FIELD.h, card.id).toBe(true);
      for (const t of things) expect(onStraw(field, t.x, t.y), `${card.id} ${t.kind}`).toBe(false);
      for (const dogs of [2, 3, 4, 7, 10]) {
        const { sheep, kevin } = flockIn(field, card.seed, dogs);
        expect(sheep, `${card.id} for ${dogs}`).toHaveLength(SHEEP + 1);
        expect(kevin).toBeGreaterThanOrEqual(0);
        for (const [x, y] of sheep) {
          expect(onStraw(field, x, y) || x < grass.x || y < grass.y || x > grass.x + grass.w || y > grass.y + grass.h, `${card.id} for ${dogs}`).toBe(false);
        }
        expect(fromGate(field, sheep[kevin]), card.id).toBeGreaterThan(card.scene === "evening" ? 330 : 450);
      }
    }
  });
});

/* ------------------------------------------------------------------ */
/* Is it a good game? Whole fields, played by dogs of different sorts. */
/* ------------------------------------------------------------------ */

type Team = (s: { field: Field; sheep: Spot[]; penned: number[]; kevin: number; bark: number }, rng: Rng) => Spot[];
const four = [0, 1, 2, 3];
const TEAMS: Record<string, Team> = {
  random: (_, rng) => four.map(() => onMap([rng() * FIELD.w, rng() * FIELD.h])),
  // Everybody has the same idea.
  herd: ({ field, sheep, penned, kevin }, rng) => {
    const [bunch] = bunches(sheep, [...penned, kevin]);
    const at = bunch ? behind(field, bunch) : middleOfPen(field);
    return four.map(() => onMap([at[0] + (rng() - 0.5) * 100, at[1] + (rng() - 0.5) * 100]));
  },
  // One for Kevin, one bunch each for the others: what the shipped computer players do.
  talking: ({ field, sheep, penned, kevin, bark: k }, rng) => four.map((seat) => place({ map: field, sheep, penned, dressed: [], kevin, field: 1, bark: k, last: false, seat, dogs: 4 }, rng)),
};

function score(team: Team, every: number): { sheep: number; kevin: number } {
  const cards = FIELDS.filter((_, i) => i % every === 0);
  let inside = 0;
  let kevins = 0;
  cards.forEach((card, i) => {
    const rng = seededRng(i + 1);
    const field = makeField(card);
    const flock = flockIn(field, card.seed, 4);
    let sheep = flock.sheep;
    let penned: number[] = [];
    for (let k = 1; k <= BARKS; k++) {
      const dogs = team({ field, sheep, penned, kevin: flock.kevin, bark: k }, rng).map(([x, y]) => ({ x, y }));
      ({ end: sheep, penned } = bark(field, sheep, penned, flock.kevin, dogs, 4));
    }
    const kevin = penned.includes(flock.kevin);
    inside += penned.length - (kevin ? 1 : 0);
    kevins += kevin ? 1 : 0;
  });
  return { sheep: inside / cards.length, kevin: kevins / cards.length };
}

describe("balance", () => {
  it("rewards talking: random dogs pen a fifth, a sensible family about two thirds", () => {
    const random = score(TEAMS.random, 4);
    const herd = score(TEAMS.herd, 6);
    const talking = score(TEAMS.talking, 3);
    expect(random.sheep).toBeGreaterThan(2);
    expect(random.sheep).toBeLessThan(6.5);
    expect(herd.sheep).toBeLessThan(talking.sheep - 2);
    expect(talking.sheep).toBeGreaterThan(12);
    expect(talking.sheep).toBeLessThan(17);
    // Kevin can be fetched, but never by accident, and never for certain.
    expect(random.kevin).toBeLessThan(0.2);
    expect(talking.kevin).toBeGreaterThan(0.25);
    expect(talking.kevin).toBeLessThan(0.85);
  });
});

/* ------------------------------------------------------------------ */
/* What the phones say has to be true, whatever anybody did.           */
/* ------------------------------------------------------------------ */

describe("the pace", () => {
  it("is over as soon as everybody has stopped, and not before", () => {
    const took: number[] = [];
    for (let seed = 1; seed <= 6; seed++) {
      const t = game(4, seed);
      while (!t.over) {
        t.answer();
        const { shown, phase, field, bark } = state(t);
        if (phase === "bark" && !(field === 3 && bark === 4)) {
          const v = tv(t);
          const { path, inAt } = v.show!;
          const others = v.sheep.map((_, i) => i).filter((i) => i !== state(t).kevin);
          took.push(shown!.runs);
          expect(shown!.runs).toBeGreaterThanOrEqual(2.6);
          if (nothingMoves(path)) expect(shown!.runs).toBe(3.6);
          else for (const i of others) expect(shown!.runs).toBeGreaterThanOrEqual(Math.min(5, restOf(path, i)) - 0.051);
          // Kevin holds his breath in the gate, and then he needs a moment to get in.
          const his = inAt.find((e) => e.sheep === state(t).kevin);
          if (his && v.field.scene !== "evening") expect(shown!.runs).toBeGreaterThan(his.t + 2);
        }
        t.pass();
      }
    }
    took.sort((a, b) => a - b);
    expect(took[took.length >> 1]).toBeLessThan(4);
    expect(took[took.length - 1]).toBeLessThan(6);
  });

  it("gives the last bark a moment to shout at him, and one to be happy", () => {
    const flock: Spot[] = [[300, 500], [600, 200]];
    const row = Object.fromEntries([1, 2, 3, 4].map((i) => [`p${i}`, inARow(BARE, flock[0], i, 4)]));
    const won = lastOutcome(before({ sheep: flock, dogs: row }));
    const lost = lastOutcome(before({ sheep: flock, dogs: { p1: row.p1 } }));
    expect([won.did, lost.did]).toEqual(["lastIn", "lastNo"]);
    const gate = pauseOf(won, 0, true, BARE)!;
    expect(gate.where).toBe("gate");
    expect(runsOf(won, 0, true, BARE)).toBeGreaterThan(gate.at + gate.long + 1.8);
    // He stops, looks left, looks right, and the circle is there long enough to see what was missing.
    expect(runsOf(lost, 0, true, BARE)).toBeGreaterThan(lengthOf(lost.path) + LISTENS.dark);
    expect(LISTENS.dark - LISTENS.circle).toBeGreaterThanOrEqual(1);
    // Nobody is near enough: first everybody sees them all barking for nothing.
    const deaf = lastOutcome(before({ sheep: flock, dogs: { p1: PEN, p2: [1250, 900] } }));
    expect(deaf.did).toBe("lastDeaf");
    expect(stopsAt(deaf)).toBeGreaterThan(1.15);
  });

  it("talks about Kevin when he stops right in front of the gate, however many dogs are in a heap", () => {
    const heap = { p1: [1290, 420], p2: [1300, 430], p3: [1310, 440], p4: [1290, 450] } as Record<string, Spot>;
    let near = 0;
    for (let y = 100; y <= 900; y += 50)
      for (let x = 300; x <= 900; x += 50) {
        const o = outcome(before({ sheep: [[x, y], AWAY], dogs: heap }));
        const away = fromGate(BARE, o.end[0]) - fromGate(BARE, [x, y]);
        if (o.penned.includes(0) || !onStraw(BARE, ...o.end[0]) || away > -80) continue;
        near++;
        expect(o.did).toBe("closer");
      }
    expect(near).toBeGreaterThan(5);
  });

  it("doesn't explain how he gets in when he is in already", () => {
    const t = game();
    const s = state(t);
    const field = mapIn(t);
    s.sheep[s.kevin] = before1(field, 200);
    const [x, y] = onMap(middleOfPen(field));
    t.move("p1", dog(x, y));
    expect(tv(t).line).toBe(TEACH["1:1"]);
    until(t, 1, 2);
    expect(state(t).penned).toContain(state(t).kevin);
    expect(tv(t).line).not.toBe(TEACH["1:2"]);
    expect(tv(t).line).not.toBe("");
    const other = game();
    until(other, 1, 2);
    expect(tv(other).line).toBe(TEACH["1:2"]);
  });
});

describe("who stands where", () => {
  const NAMES = ["Grandma Jo", "Christopher", "Aunt Theresa", "Grandpa Bill", "Bartholomew", "Uncle Walter", "Maximilian", "Dad", "Elisabeth", "Kit"];
  const share = (a: ReturnType<typeof himAt>, b: ReturnType<typeof himAt>) => (Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))) / ((a.r - a.l) * (a.b - a.t));

  it("calls everybody by a name of their own at a table of six", () => {
    const six = NAMES.slice(0, 6);
    expect(six.map((n) => shortName(n, six))).toEqual(["Grandma", "Christopher", "Theresa", "Grandpa", "Bartholomew", "Walter"]);
  });

  it("shows every face in a crowded pen, and their names next to it", () => {
    for (const card of FIELDS)
      for (const n of [3, 4, 6, 10]) {
        const map = makeField(card);
        const dogs = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, at: [map.pen.x + map.pen.w * (0.2 + 0.6 * ((i * 0.37) % 1)), map.pen.y + map.pen.h * (0.2 + 0.6 * ((i * 0.61) % 1))] as Spot }));
        const at = { x: 400, y: 300 };
        const s = standing(map, dogs, n, (id) => `${NAMES[+id.slice(1)]} +12`, { from: at, to: at, gate: null, wasIn: false, isIn: true, dog: "p1" });
        const faces = s.dogs.map(faceOf);
        s.dogs.forEach((d, i) => {
          expect(d.tag, "on the list, or on nobody's face").toBeNull();
          faces.forEach((f, k) => k !== i && expect(share(faces[i], f), `${card.id} with ${n}`).toBeLessThan(0.12));
          if (s.kevin!.y >= d.y) expect(share(faces[i], himAt(s.kevin!)), `${card.id} with ${n}`).toBeLessThan(0.25);
        });
        // Seven names next to each other are no help to anybody.
        expect(s.crowd === null).toBe(n > 6);
        const list = labelsOf(s).find((l) => l.id === "crowd")?.boxes(1).at(-1);
        if (list) for (const f of faces) expect(share(f, list), `${card.id} with ${n}`).toBeLessThan(0.05);
      }
  });

  it("puts nobody behind Kevin when the dogs appear", () => {
    for (const card of FIELDS)
      for (const [dx, dy] of [[0, 0], [30, 10], [-40, 20], [10, -40]]) {
        const map = makeField(card);
        const { sheep, kevin } = flockIn(map, card.seed, 4);
        const [x, y] = sheep[kevin];
        const feet = { x: Math.min(836, Math.max(44, x * 0.5867)), y: Math.max(HEADROOM, y * 0.5867 + 14) };
        const s = standing(map, [{ id: "p1", at: [x + dx, y + dy] }, { id: "p2", at: [x + 200, y] }], 4, (id) => id, { from: feet, to: feet, gate: null, wasIn: false, isIn: false, dog: "p1" });
        for (const d of s.dogs) for (const him of [feet, s.kevin!]) expect(share(faceOf(d), himAt(him)), `${card.id} ${d.id}`).toBeLessThan(0.36);
      }
  });

  it("has Kevin inside the pen when he is in, not on its fence, and never in front of the lamp", () => {
    for (const card of FIELDS)
      for (const n of [1, 2, 3, 4])
        for (const last of [false, true]) {
          const map = makeField(card);
          const p = penOf(map);
          const what = `${card.id} with ${n}${last ? ", last bark" : ""}`;
          const dogs = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, at: [map.pen.x + map.pen.w * (0.3 + 0.13 * i), map.pen.y + map.pen.h * (i % 2 ? 0.7 : 0.4)] as Spot }));
          const at = { x: p.x + p.w / 2, y: p.y + p.h / 2 };
          const lamp = lampAt(map);
          const s = standing(map, dogs, 4, (id) => NAMES[+id.slice(1)], { from: { x: 440, y: 300 }, to: at, gate: null, wasIn: false, isIn: true, dog: "p0" }, last ? lamp : null);
          const feet = s.kevin!;
          if (p.upright) expect(feet.y - p.y, what).toBeGreaterThanOrEqual(60);
          expect(feet.y, what).toBeGreaterThanOrEqual(HEADROOM);
          expect(feet.y, what).toBeLessThanOrEqual(p.y + p.h);
          expect([feet.x > p.x, feet.x < p.x + p.w], what).toEqual([true, true]);
          if (last) expect(share({ l: lamp.x - 17, r: lamp.x + 17, t: lamp.y - 58, b: lamp.y }, himAt(feet)), what).toBeLessThan(0.1);
          // One dog alone keeps its name.
          expect(s.dogs.every((d) => (n === 1 ? !!d.tag : true)), what).toBe(true);
        }
  });

  it("keeps the gate free for him, and gives every lamp to the dog it is for", () => {
    let wrong = 0;
    let lamps = 0;
    for (const card of FIELDS) {
      const map = makeField(card);
      const p = penOf(map);
      const [ox, oy] = map.pen.out;
      const gate = { x: p.gx, y: Math.max(HEADROOM, p.gy + 14) };
      // Four in a row to the pen, and the third is exactly where he will stop.
      const dogs = [620, 330, 10, -70].map((by, i) => ({ id: `p${i}`, at: before1(map, by).map((v, k) => Math.min(k ? 1000 : 1500, Math.max(0, v + (k ? Math.abs(ox) : Math.abs(oy)) * (i % 2 ? 40 : -40)))) as Spot }));
      const lamp = lampAt(map);
      const s = standing(map, dogs, 4, (id) => NAMES[+id.slice(1)], { from: { x: 440, y: 300 }, to: { x: p.x + p.w / 2, y: p.y + p.h / 2 }, gate, wasIn: false, isIn: true, dog: "p3" }, lamp);
      // At a pen along the far edge the lamp is on the other side of that dog, and it keeps an ear in the gate.
      for (const d of s.dogs) if (d.id !== "p3") expect(share(faceOf(d), himAt(gate)), `${card.id} ${d.id}`).toBeLessThan(map.pen.side === "top" ? 0.3 : 0.1);
      const spots = lampSpots(dogs.map((d) => d.id), s.dogs, [s.kevin!, gate], lamp);
      expect(spots.size).toBe(4);
      for (const d of s.dogs) {
        const at = spots.get(d.id)!;
        lamps++;
        const box = { l: at.x - 14, r: at.x + 14, t: at.y - 40, b: at.y };
        for (const o of s.dogs) if (o !== d) expect(share(box, faceOf(o)), `${card.id} ${d.id} on ${o.id}`).toBeLessThan(0.5);
        const to = (o: typeof d) => Math.hypot(o.x - at.x, o.y - o.size * 0.7 - (at.y - 24));
        if (s.dogs.some((o) => o !== d && to(o) < to(d))) wrong++;
      }
    }
    expect(wrong / lamps).toBeLessThan(0.02);
  });

  it("writes the name of the dog he ran to under its own paws", () => {
    let wrong = 0;
    for (const card of FIELDS) {
      const map = makeField(card);
      const { sheep, kevin } = flockIn(map, card.seed, 4);
      const [x, y] = sheep[kevin];
      const at: Spot[] = [[x + 150, y], [x + 150, y + 90], [x + 60, y + 120]];
      const feet = { x: x * 0.5867, y: Math.max(HEADROOM, y * 0.5867 + 14) };
      const s = standing(map, at.map((a, i) => ({ id: `p${i}`, at: a })), 4, (id) => NAMES[+id.slice(1)], { from: feet, to: feet, gate: null, wasIn: false, isIn: false, dog: "p0" });
      const his = s.dogs.find((d) => d.id === "p0")!;
      const under = s.dogs.filter((d) => d.tag && Math.abs(d.tag.x - his.x) < d.tag.wide / 2 && d.tag.y >= his.y && d.tag.y < his.y + 12);
      if (under.length && under[0].id !== "p0") wrong++;
    }
    // Three dogs in a heap in the corner: once there is really no room.
    expect(wrong).toBeLessThanOrEqual(1);
  });

  it("takes the names along into the closeup only if their dogs are in it", () => {
    for (const card of FIELDS) {
      const map = makeField(card);
      const dogs = [0.25, 0.5, 0.75].map((f, i) => ({ id: `p${i}`, at: [map.pen.x + map.pen.w * f, map.pen.y + map.pen.h * 0.6] as Spot }));
      const close = (at: { x: number; y: number }, isIn: boolean) => {
        const s = standing(map, dogs, 4, (id) => NAMES[+id.slice(1)], { from: { x: 440, y: 300 }, to: at, gate: null, wasIn: false, isIn, dog: isIn ? "p1" : null });
        return listIn(closeTo({ x: s.kevin!.x, y: s.kevin!.y - 38 }, 2.15, map.pen.side), s, map.pen.side);
      };
      expect(close({ x: 440, y: 300 }, true), card.id).not.toBeNull();
      // As far from the pen as he can get.
      const { side } = map.pen;
      expect(close({ x: side === "left" ? 800 : side === "right" ? 80 : 440, y: side === "top" ? 540 : side === "bottom" ? 120 : 300 }, false), card.id).toBeNull();
    }
  });

  it("writes no points at the gate on anybody's face", () => {
    for (const card of FIELDS)
      for (const spots of [[[0, 0]], [[0, 90]], [[-90, 40], [90, 40]], [[0, -60]]]) {
        const map = makeField(card);
        const [gx, gy] = map.pen.gate;
        const [ox, oy] = map.pen.out;
        const dogs = spots.map(([along, out], i) => ({ id: `p${i}`, at: [gx + ox * out + Math.abs(oy) * along, gy + oy * out + Math.abs(ox) * along] as Spot }));
        const s = standing(map, dogs, 4, (id) => `${NAMES[+id.slice(1)]} +3`, null);
        const { x, y } = atGate(map, s, false).others;
        for (const d of s.dogs) expect(share({ l: x - 32, r: x + 32, t: y - 18, b: y + 18 }, faceOf(d)), `${card.id} ${JSON.stringify(spots)}`).toBeLessThan(0.1);
      }
  });
});

describe("a finger on the map", () => {
  const A: Spot = [300, 300];
  const B: Spot = [700, 500];
  const C: Spot = [900, 200];
  const setup = () => {
    vi.useFakeTimers();
    const asked: Spot[] = [];
    let shown: Spot | null = null;
    const finger = new Finger((at) => asked.push(at), (at) => (shown = at));
    return { finger, asked, shown: () => shown };
  };

  it("doesn't mind a pause while it is down", () => {
    const { finger, asked, shown } = setup();
    finger.press(1, A);
    finger.pause(true, null);
    // The dog stays where it was, and nothing is asked of a game that stands still.
    vi.advanceTimersByTime(3000);
    finger.lift(1);
    expect(asked).toEqual([]);
    expect(shown()).toEqual(A);
    finger.pause(false, null);
    expect(asked).toEqual([A]);
    expect(shown()).toBeNull();
    // And the next tap is a new finger.
    finger.press(2, B);
    finger.lift(2);
    expect(asked).toEqual([A, B]);
    vi.useRealTimers();
  });

  it("gets its dog onto the server after a pause", () => {
    vi.useFakeTimers();
    const t = game();
    let paused = false;
    const finger = new Finger((at) => void (paused || t.move("p1", dog(...at))), () => {});
    finger.press(1, A);
    paused = true;
    finger.pause(true, null);
    finger.lift(1);
    expect(phone(t, "p1").mine).toBeUndefined();
    paused = false;
    finger.pause(false, phone(t, "p1").mine ?? null);
    expect(phone(t, "p1").mine).toEqual(A);
    finger.press(2, B);
    finger.lift(2);
    expect(phone(t, "p1").mine).toEqual(B);
    vi.useRealTimers();
  });

  it("is replaced by the next one if nobody saw it go", () => {
    const { finger, asked } = setup();
    finger.press(1, A);
    finger.press(2, B);
    finger.drag(1, C, true);
    finger.lift(1);
    finger.lift(2);
    expect(asked).toEqual([B]);
    vi.useRealTimers();
  });

  it("keeps the dog from the next one only while it is really moving", () => {
    const { finger } = setup();
    finger.press(1, A);
    expect(finger.moving).toBe(false);
    finger.drag(1, B, true);
    expect(finger.moving).toBe(true);
    // Somebody stops to look, and trembles.
    vi.advanceTimersByTime(500);
    finger.drag(1, B, false);
    expect(finger.moving).toBe(true);
    // It lies there now.
    vi.advanceTimersByTime(300);
    expect([finger.moving, finger.busy]).toEqual([false, true]);
    finger.drag(1, C, true);
    finger.press(2, A);
    expect(finger.moving).toBe(false);
    vi.useRealTimers();
  });

  it("counts when it holds still, and where it is when time is up", () => {
    const { finger, asked } = setup();
    finger.press(1, A);
    finger.drag(1, B, true);
    vi.advanceTimersByTime(1100);
    expect(asked).toEqual([B]);
    finger.drag(1, C, true);
    finger.lift();
    expect(asked).toEqual([B, C]);
    expect(finger.holds(1)).toBe(false);
    vi.useRealTimers();
  });
});

describe("the phone", () => {
  it("adds up, and only says what happened", () => {
    const heard = new Set<string>();
    for (let seed = 1; seed <= 16; seed++) {
      const t = game(4, seed);
      const rng = seededRng(seed);
      while (!t.over) {
        // Two sensible dogs, one anywhere, and one that sleeps now and then.
        if (state(t).phase === "place") {
          for (const id of ["p1", "p2"]) t.move(id, rules.bot(phone(t, id), id, t.rng, t.info()));
          t.move("p3", dog(Math.round(rng() * FIELD.w), Math.round(rng() * FIELD.h)));
          if (rng() < 0.7) t.move("p4", dog(Math.round(rng() * FIELD.w), Math.round(rng() * FIELD.h)));
        }
        t.pass();
        const s = state(t);
        if (s.phase !== "bark") continue;
        const { show, last } = tv(t);
        const gate = (at: Spot) => fromGate(mapIn(t), at);
        for (const { id } of t.people) {
          const v = phone(t, id);
          const words = afterBark(v, (who) => t.people.find((p) => p.id === who)!.name);
          heard.add(words.replace(/\d+/g, "2").replace(/Ana|Bo|Cy|Dee/g, "Bo"));
          const d = v.deed;
          if (!d) {
            expect(words).toBe("Your dog slept through it.");
            continue;
          }
          expect(d.points).toBe(show!.family + d.own);
          expect(d.closer + d.wrong).toBeLessThanOrEqual(d.moved);
          expect(d.louder).not.toBe(id);
          if (d.points) expect(split(d)).toContain(d.own ? `${show!.family} for everybody` : "The same");
          if (last) continue;
          const mine = v.mine!;
          const outside = v.sheep.flatMap((at, i) => (v.penned.includes(i) ? [] : [{ i, at }]));
          if (words === "No sheep near you.") expect(outside.every(({ at }) => far(at, mine) >= v.reach)).toBe(true);
          if (/went in\.$/.test(words) && !/helped bring/.test(words)) expect(s.shown!.family).toBeGreaterThan(0);
          if (/the wrong way/.test(words)) expect(outside.some(({ i, at }) => gate(s.sheep[i]) > gate(at))).toBe(true);
          if (/the right way/.test(words)) expect(outside.some(({ i, at }) => gate(s.sheep[i]) < gate(at))).toBe(true);
          if (/when (it goes|they go) in/.test(words)) expect(s.bark).toBeLessThan(barksIn(s.field));
          if (/barked closer/.test(words)) expect(d.own).toBe(0);
          // He may well have come in, to the dog next door. It must not sound as if he hadn't.
          if (/Kevin didn't come/.test(words)) expect([words, d.called]).toEqual(["Your dog waited in the pen. Kevin didn't come to you.", false]);
          // And while the TV cheers, nobody is told off.
          const cameIn = !v.penned.includes(s.kevin) && s.penned.includes(s.kevin);
          expect(d.kevinIn).toBe(cameIn);
          if (cameIn) expect(words).not.toMatch(/didn't come|other plans|No sheep near you|didn't mind/);
          if (/^Kevin is in\./.test(words)) expect([cameIn, words]).toEqual([true, isInPen(v.field.map, ...mine) ? "Kevin is in. You were right there." : "Kevin is in. Your dog saw it from outside."]);
          if (/^Kevin came to you/.test(words)) expect(far(s.sheep[s.kevin], mine)).toBeLessThan(130);
          if (/^Kevin ran toward you/.test(words)) expect(far(s.sheep[s.kevin], mine)).toBeGreaterThanOrEqual(130);
        }
      }
    }
    // Most of what can be said has come up by now.
    expect(heard.size).toBeGreaterThan(18);
    for (const words of heard) {
      expect(words.length, words).toBeLessThanOrEqual(70);
      expect(words, words).not.toMatch(/[{}!—–]|undefined/);
      expect(words, words).toMatch(/\.$/);
    }
  });

  it("says where to stand and what it is good for", () => {
    const t = game(6);
    const v = phone(t, "p1");
    expect(underMap(v, null)).toEqual({ say: "Tap the field.", note: "No dog, no points." });
    const kevin = v.sheep[v.kevin!];
    expect(underMap(v, [kevin[0] + 20, kevin[1]]).note).toMatch(/^Too close/);
    expect(underMap(v, onMap(middleOfPen(v.field.map)))).toEqual({ say: "Say it out loud: in the pen.", note: "There's an echo in here. Kevin hears you better." });
    expect(underMap({ ...v, pack: 4 }, onMap(middleOfPen(v.field.map))).note).toBe("You can still move it.");
    expect(underMap({ ...v, pack: 4, settling: true }, onMap(middleOfPen(v.field.map))).note).toBe("Last chance to move it.");
    until(t, 2, 1);
    expect(ask(phone(t, "p1")).hint).toMatch(/tent/);
    until(t, 3, 4);
    expect(ask(phone(t, "p1"))).toMatchObject({ title: "Make a row of dogs for Kevin.", hint: "Start inside his circle. End in the pen. Leave no gaps." });
  });
});
