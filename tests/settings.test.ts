/**
 * What the host can choose before a show: rounds in a row, a hand-picked list
 * of games, and who it is for.
 */

import { describe, expect, it } from "vitest";
import { hidingPlaces, PICK_MAX, ROUNDS_MAX, seasonAt, STREAK_MAX } from "@/game/constants";
import { mergePacks } from "@/game/content-merge";
import { ALL_STYLES, introSeconds, isAgain } from "@/game/pacing";
import { buildPlaylist, dealGifts, planShow, playlistContentIds, runAt, spread } from "@/game/playlist";
import { seededRng } from "@/game/rng";
import { actsOf, AGE_DEFAULTS, DEFAULT_SETTINGS, drawsFor, patchSettings, roundsOf, showMinutes, SHOW_ROUNDS, withDefaults } from "@/game/settings";
import type { PlaylistItem, RoundKind, Settings } from "@/game/types";
import { buildView } from "@/game/view";
import { ActionSchema } from "@/server/schemas";
import { PACKS } from "../content/packs.generated";
import { HOST, PLAIN, Sim, testLibrary } from "./sim";

type Game = Exclude<PlaylistItem, { kind: "board" }>;

const isGame = (it: PlaylistItem): it is Game => it.kind !== "board";

/** The running order of one show, not counting how it closes. */
function show(settings: Partial<Settings>, seed = 1, playerCount = 4): PlaylistItem[] {
  return buildPlaylist({ settings: { ...PLAIN, ...settings }, playerCount, library: testLibrary(), rng: seededRng(seed), exclude: [] });
}

const kindsOf = (items: PlaylistItem[]) => items.filter(isGame).map((it) => it.kind);

/** ["fib", "fib", "hot"] becomes [["fib", 2], ["hot", 1]]. */
function runs(kinds: RoundKind[]): Array<[RoundKind, number]> {
  const out: Array<[RoundKind, number]> = [];
  for (const k of kinds) {
    const last = out.at(-1);
    if (last?.[0] === k) last[1]++;
    else out.push([k, 1]);
  }
  return out;
}

function count(kinds: RoundKind[]): Partial<Record<RoundKind, number>> {
  const out: Partial<Record<RoundKind, number>> = {};
  for (const k of kinds) out[k] = (out[k] ?? 0) + 1;
  return out;
}

const viewOf = (sim: Sim) => buildView(sim.state, HOST, { version: 1, now: sim.now, presence: sim.allPresent() });

/* ------------------------------------------------------------------ */

describe("rounds in a row", () => {
  it("plays every game that many times before moving on, finale included", () => {
    for (let streak = 1; streak <= STREAK_MAX; streak++) {
      for (const length of ["short", "full", "long"] as const) {
        for (let seed = 1; seed <= 25; seed++) {
          const kinds = kindsOf(show({ length, streak }, seed));
          expect(kinds).toHaveLength(drawsFor(length, streak) * streak);
          for (const [kind, n] of runs(kinds)) expect(n, `${kind} in ${kinds.join()}`).toBe(streak);
          expect(kinds.at(-1)).toBe("fib");
        }
      }
    }
  });

  it("makes a night of fewer different games, not a longer one", () => {
    const rounds = (length: Settings["length"]) => Array.from({ length: STREAK_MAX }, (_, i) => roundsOf({ ...DEFAULT_SETTINGS, ...PLAIN, length, streak: i + 1 }));
    // Two games is the least there is to a mix, so a short show has to grow in the end.
    expect(rounds("short")).toEqual([6, 6, 6, 8, 10]);
    expect(rounds("full")).toEqual([14, 14, 15, 16, 15]);
    expect(rounds("long")).toEqual([28, 28, 27, 28, 30]);
  });

  it("opens with an easy game and keeps the stealing for later, as long as there is a choice", () => {
    for (const ages of ["teens", "kids"] as const) {
      for (const length of ["short", "full", "long"] as const) {
        for (let streak = 1; streak <= STREAK_MAX; streak++) {
          const settings = { ...patchSettings({}, { ages }), ...PLAIN, length, streak };
          const openers = new Set<RoundKind>();
          for (let seed = 1; seed <= 60; seed++) {
            const [first] = planShow(settings, seededRng(seed));
            openers.add(first[0].kind);
            if (drawsFor(length, streak) === 2) continue;
            expect(["fib", "read", "memo", "sort", "gift"], `${length} ${streak}`).toContain(first[0].kind);
            for (const { kind } of first) expect(["dilemma", "doors"], `${length} ${streak}`).not.toContain(kind);
          }
          // With one game before the finale, every game gets to be it.
          if (drawsFor(length, streak) === 2) expect(openers.size).toBe(settings.styles.length - 1);
        }
      }
    }
  });

  it("asks a different question every time", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const items = show({ length: "short", streak: 3 }, seed).filter((it) => it.kind !== "dilemma" && it.kind !== "gift");
      const ids = playlistContentIds(items);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("plays the same Dilemma again, now that everyone knows how the others think", () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const subs = show({ mode: "pick", amounts: { dilemma: 3, hot: 3 }, streak: 3 }, seed).flatMap((it) => (it.kind === "dilemma" ? [it.sub] : []));
      expect(subs).toHaveLength(3);
      expect(new Set(subs).size).toBe(1);
      kinds.add(subs[0]);
    }
    expect(kinds.size).toBe(3);
  });

  it("never puts a break, or a change of points, in the middle of a run", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const items = show({ length: seed % 2 ? "full" : "long", streak: 2 + (seed % 4) }, seed);
      items.forEach((it, i) => {
        if (it.kind !== "board") return;
        expect((items[i - 1] as Game).kind).not.toBe((items[i + 1] as Game).kind);
      });
      const games = items.filter(isGame);
      games.slice(1, -1).forEach((it, i) => {
        if (it.kind === games[i].kind) expect(it.mult).toBe(games[i].mult);
      });
    }
  });

  it("numbers the rounds on the title card, and is quicker about the second one", () => {
    const sim = new Sim(4, { settings: { length: "short", streak: 3, prophecy: false } });
    sim.toFirstIntro();
    expect(viewOf(sim).intro).toMatchObject({ run: { no: 1, of: 3 } });
    expect(isAgain(viewOf(sim).intro!)).toBe(false);
    sim.playUpTo(1);
    const again = viewOf(sim).intro!;
    expect(again.run).toEqual({ no: 2, of: 3 });
    expect(isAgain(again)).toBe(true);
    expect(introSeconds(false, true)).toBeLessThan(introSeconds(false));
  });

  it("says nothing about runs when there are none", () => {
    const items = show({ length: "full" }, 5);
    items.forEach((_, i) => expect(runAt(items, i)).toBeUndefined());
  });
});

/* ------------------------------------------------------------------ */

describe("a hand-picked show", () => {
  it("plays exactly what was asked for", () => {
    const wishes: Array<Partial<Record<RoundKind, number>>> = [
      { fib: 10, hot: 5 },
      { fib: 1 },
      { doors: 2, hide: 2 },
      { sort: 7, read: 1, gift: 1 },
      Object.fromEntries(ALL_STYLES.map((k) => [k, 2])),
      { fib: PICK_MAX, trust: PICK_MAX, hot: PICK_MAX },
    ];
    for (const amounts of wishes) {
      for (let seed = 1; seed <= 25; seed++) {
        for (const streak of [1, 2, 3]) expect(count(kindsOf(show({ mode: "pick", amounts, streak }, seed)))).toEqual(amounts);
      }
    }
  });

  it("shuffles ten Fibs and five of something else, and never lumps them together", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const kinds = kindsOf(show({ mode: "pick", amounts: { fib: 10, hot: 5 } }, seed));
      // With five others to go in between, ten Fibs never need to come more than two at a time.
      for (const [kind, n] of runs(kinds)) expect(n, kinds.join()).toBeLessThanOrEqual(kind === "fib" ? 2 : 1);
      orders.add(kinds.join());
    }
    expect(orders.size).toBeGreaterThan(10);
    const loose = new Set(Array.from({ length: 100 }, (_, i) => kindsOf(show({ mode: "pick", amounts: { fib: 4, hot: 3, sort: 3, read: 2 } }, i + 1)).join()));
    expect(loose.size).toBeGreaterThan(80);
  });

  it("never repeats a game back to back when there is anything to put in between", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const kinds = kindsOf(show({ mode: "pick", amounts: { fib: 5, trust: 3, sort: 2 } }, seed));
      for (const [, n] of runs(kinds)) expect(n, kinds.join()).toBe(1);
    }
  });

  it("lays out any list there is, with only the game there is too much of ever coming twice", () => {
    for (let seed = 1; seed <= 1500; seed++) {
      const rng = seededRng(seed);
      const some = ALL_STYLES.slice(0, 1 + Math.floor(rng() * 5));
      const bag = some.flatMap((k) => Array.from({ length: Math.floor(rng() * (rng() < 0.2 ? 20 : 5)) }, () => k));
      const finale = some[Math.floor(rng() * some.length)];
      const order = [...spread(bag, finale, rng), finale];
      expect(count(order)).toEqual(count([...bag, finale]));
      const doubled = new Set(runs(order).flatMap(([kind, n]) => (n > 1 ? [kind] : [])));
      const all = count(order);
      for (const kind of doubled) expect(all[kind]!, order.join()).toBeGreaterThan(order.length / 2);
    }
  });

  it("copes with one game and nothing to shuffle it with", () => {
    expect(spread(["fib", "fib", "fib"], "fib", seededRng(1))).toEqual(["fib", "fib", "fib"]);
    expect(kindsOf(show({ mode: "pick", amounts: { hot: 4 } }))).toEqual(["hot", "hot", "hot", "hot"]);
  });

  it("goes together with rounds in a row", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const kinds = kindsOf(show({ mode: "pick", amounts: { fib: 7, hot: 6, sort: 3 }, streak: 3 }, seed));
      expect(count(kinds)).toEqual({ fib: 7, hot: 6, sort: 3 });
      expect(Math.max(...runs(kinds).map(([, n]) => n))).toBeLessThanOrEqual(4);
    }
  });

  it("puts the short block where two of the same have to touch", () => {
    // Three, three, three and one, and only two others to go in between.
    for (const amounts of [{ fib: 10, hot: 5 }, { fib: 7, hot: 3 }]) {
      for (let seed = 1; seed <= 200; seed++) {
        const kinds = kindsOf(show({ mode: "pick", amounts, streak: 3 }, seed));
        expect(Math.max(...runs(kinds).map(([, n]) => n)), kinds.join()).toBe(4);
      }
    }
  });

  it("gets through most of the pile before any box comes back", () => {
    const library = mergePacks(PACKS);
    for (const players of [3, 5, 8]) {
      for (let seed = 1; seed <= 40; seed++) {
        const rng = seededRng(seed);
        const items = buildPlaylist({ settings: { ages: "kids", mode: "pick", amounts: { gift: 20 } }, playerCount: players, library, rng, exclude: [] });
        const names = Array.from({ length: players }, (_, i) => `p${i}`);
        const opened: string[] = [];
        for (const it of items) if (it.kind === "gift") opened.push(...Object.values(dealGifts(it, names, rng).gifts).map((g) => g.id));
        const again = opened.findIndex((id, i) => opened.indexOf(id) < i);
        // Never quite all of it: a deal is not always half treasure, half junk.
        expect(again, `${players} players`).toBeGreaterThan(library.kids.gifts.length * 0.5);
      }
    }
  });

  it("starts from one of each, and will not start from nothing", () => {
    const sim = new Sim(3, { settings: PLAIN });
    sim.host({ type: "settings", patch: { mode: "pick" } });
    expect(sim.state.settings.amounts).toEqual(Object.fromEntries(ALL_STYLES.map((k) => [k, 1])));
    sim.host({ type: "settings", patch: { amounts: {} } });
    expect(sim.state.settings.amounts).toEqual({});
    expect(sim.try(HOST, { type: "start" })).toMatchObject({ ok: false });
    expect(sim.state.stage).toBe("lobby");
    sim.host({ type: "settings", patch: { amounts: { hot: 2 } } });
    sim.toFirstIntro();
    sim.playToEnd();
    expect(kindsOf(sim.state.playlist)).toEqual(["hot", "hot"]);
  });

  it("keeps the list when the host looks at the other mode and comes back", () => {
    const sim = new Sim(3, { settings: { mode: "pick", amounts: { fib: 10, hot: 5 } } });
    sim.host({ type: "settings", patch: { mode: "mix" } });
    sim.host({ type: "settings", patch: { mode: "pick" } });
    expect(sim.state.settings.amounts).toEqual({ fib: 10, hot: 5 });
  });

  it("holds no more rounds than a night does, whatever is sent", () => {
    const all = Object.fromEntries(ALL_STYLES.map((k) => [k, PICK_MAX]));
    expect(roundsOf(withDefaults({ ...PLAIN, mode: "pick", amounts: all }))).toBe(ROUNDS_MAX);
    const ok = (patch: unknown) => ActionSchema.safeParse({ type: "settings", patch }).success;
    expect(ok({ mode: "pick", amounts: { fib: 10, hot: 5 }, streak: 3, ages: "kids", length: "long" })).toBe(true);
    expect(ok({ amounts: { fib: -1 } })).toBe(false);
    expect(ok({ amounts: { fib: PICK_MAX + 1 } })).toBe(false);
    expect(ok({ amounts: { fib: 1.5 } })).toBe(false);
    expect(ok({ amounts: { chess: 1 } })).toBe(false);
    expect(ok({ streak: 0 })).toBe(false);
    expect(ok({ streak: STREAK_MAX + 1 })).toBe(false);
    expect(ok({ ages: "raunchy" })).toBe(false);
  });

  it("gives a night full of Fibs more than one Rat, and never a Rat in the first one", () => {
    let most = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const fibs = show({ mode: "pick", amounts: { fib: 15 } }, seed, 6).flatMap((it) => (it.kind === "fib" ? [it.rat] : []));
      expect(fibs[0]).toBe(false);
      most = Math.max(most, fibs.filter(Boolean).length);
    }
    expect(most).toBe(3);
  });
});

/* ------------------------------------------------------------------ */

describe("acts and points", () => {
  it("fits the story to the number of rounds, and says so in the lobby", () => {
    const cases: Array<[Partial<Settings>, number]> = [
      [{ mode: "pick", amounts: { hot: 1 } }, 1],
      [{ mode: "pick", amounts: { hot: 2, sort: 2 } }, 1],
      [{ length: "short" }, 2],
      [{ mode: "pick", amounts: { fib: 10, hot: 5 } }, 3],
      [{ length: "full" }, 3],
      [{ length: "long" }, 4],
      // Two runs can't be cut into three acts.
      [{ mode: "pick", amounts: { fib: 5, hot: 5 }, streak: 5 }, 2],
    ];
    for (const [settings, acts] of cases) {
      const items = show(settings, 3);
      expect(items.filter((it) => it.kind === "board").length, JSON.stringify(settings)).toBe(acts - 1);
      expect(actsOf(withDefaults({ ...PLAIN, ...settings }))).toBe(acts);
      const last = items.at(-1) as Game;
      expect(last.mult).toBe(acts + 1);
      items.slice(0, -1).forEach((it) => expect(it.mult).toBe(it.act));
      expect(items[0].kind).not.toBe("board");
    }
  });

  it("always starts every act with a game, however the runs fall", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = seededRng(seed);
      const amounts = Object.fromEntries(ALL_STYLES.map((k) => [k, rng() < 0.5 ? 0 : Math.floor(rng() * 8)]));
      if (!Object.values(amounts).some(Boolean)) continue;
      const settings = withDefaults({ ...PLAIN, mode: "pick", amounts, streak: 1 + (seed % STREAK_MAX) });
      const items = show(settings, seed);
      expect(items.filter((it) => it.kind === "board").length + 1).toBe(actsOf(settings));
      items.forEach((it, i) => {
        if (it.kind === "board") expect(items[i + 1]?.kind).not.toBe("board");
      });
      expect(count(kindsOf(items))).toEqual(settings.amounts);
    }
  });
});

/* ------------------------------------------------------------------ */

describe("the closing act", () => {
  it("comes on top of a hand-picked list, once, whatever is on it", () => {
    for (const amounts of [{ fib: 10, hot: 5 }, { fib: 1 }, { doors: 2, hide: 2 }]) {
      for (const streak of [1, 2, 5]) {
        const settings = withDefaults({ ...DEFAULT_SETTINGS, mode: "pick", amounts, streak });
        const items = show(settings, streak);
        expect(count(kindsOf(items))).toEqual({ ...amounts, detector: 1 });
        expect(kindsOf(items).at(-1)).toBe("detector");
        expect(kindsOf(items)).toHaveLength(roundsOf(settings));
        expect(items.filter((it) => it.kind === "board").length + 1).toBe(actsOf(settings));
        const last = items.at(-1) as Game;
        expect(last.mult).toBe(last.act + 1);
      }
    }
    expect(roundsOf(withDefaults({ mode: "pick", amounts: {} }))).toBe(0);
  });

  it("leaves a mix as long as it was, and Fib in it", () => {
    for (const length of ["short", "full", "long"] as const) {
      for (let seed = 1; seed <= 60; seed++) {
        const kinds = kindsOf(show({ length, ending: "detector" }, seed));
        expect(kinds).toHaveLength(SHOW_ROUNDS[length]);
        expect(kinds).toContain("fib");
        expect(kinds.filter((k) => k === "detector")).toHaveLength(1);
      }
    }
  });
});

describe("twists", () => {
  const shaken = (settings: Partial<Settings>, seed: number) => show({ twists: true, ending: "detector", ...settings }, seed).filter(isGame);

  it("come up once in a short show and a few times in a long one, never early and never last", () => {
    for (const [length, wanted] of [["short", 1], ["full", 2], ["long", 5]] as const) {
      for (let seed = 1; seed <= 60; seed++) {
        const games = shaken({ length }, seed);
        expect(games.filter((it) => it.shake)).toHaveLength(wanted);
        expect(games.at(-1)!.shake).toBeFalsy();
        for (const it of games) if (it.shake) expect(it.act).toBeGreaterThan(1);
        for (const it of games) if (it.kind === "fib" && it.rat) expect(it.shake).toBeFalsy();
      }
    }
  });

  it("stay away when they are switched off", () => {
    for (let seed = 1; seed <= 20; seed++) expect(shaken({ length: "long", twists: false }, seed).some((it) => it.shake)).toBe(false);
  });
});

describe("the time of year", () => {
  const library = testLibrary();
  // Half of the first few questions are about Christmas.
  library.teens.fib = library.teens.fib.concat(library.teens.fib.map((q) => ({ ...q, id: `x-${q.id}`, season: "christmas" as const })));
  const fibsOf = (over: Partial<Parameters<typeof buildPlaylist>[0]>, seed: number) =>
    buildPlaylist({ settings: { ...PLAIN, mode: "pick", amounts: { fib: 4 } }, playerCount: 4, library, rng: seededRng(seed), exclude: [], ...over }).flatMap((it) => (it.kind === "fib" ? [it.q] : []));

  it("brings out its questions in season, and mixes them with the others", () => {
    let festive = 0;
    for (let seed = 1; seed <= 50; seed++) festive += fibsOf({ season: "christmas" }, seed).filter((q) => q.season).length;
    expect(festive).toBeGreaterThan(70);
    expect(festive).toBeLessThan(130);
  });

  it("puts them away for the rest of the year, and when the host says so", () => {
    for (let seed = 1; seed <= 50; seed++) {
      for (const season of [null, undefined, "halloween"] as const) expect(fibsOf({ season }, seed).some((q) => q.season)).toBe(false);
      expect(fibsOf({ season: "christmas", settings: { ...PLAIN, mode: "pick", amounts: { fib: 4 }, festive: false } }, seed).some((q) => q.season)).toBe(false);
    }
  });

  it("stops insisting once everything for the season has been played", () => {
    const seen = Object.fromEntries(library.teens.fib.filter((q) => q.season).map((q) => [q.id, 5000]));
    for (let seed = 1; seed <= 30; seed++) expect(fibsOf({ season: "christmas", seen }, seed).some((q) => q.season)).toBe(false);
  });

  it("knows when each one is", () => {
    const at = (day: string) => seasonAt(Date.parse(`${day}T20:00:00Z`));
    expect(at("2026-12-24")).toBe("christmas");
    expect(at("2026-12-31")).toBe("new-year");
    expect(at("2027-01-01")).toBe("new-year");
    expect(at("2026-10-31")).toBe("halloween");
    // Late on Halloween it is already November in London.
    expect(seasonAt(Date.parse("2026-11-01T03:00:00Z"))).toBe("halloween");
    expect(at("2026-07-04")).toBeNull();
  });
});

describe("the ages", () => {
  it("plays only the questions for those ages", () => {
    const library = mergePacks(PACKS);
    const ids = (shelf: (typeof library)["kids"]) =>
      new Set([shelf.fib, shelf.trivia, shelf.polls, shelf.who, shelf.scales, shelf.memos, shelf.faces, shelf.sorts, shelf.gifts].flat().map((q) => q.id));
    const shelves = { kids: ids(library.kids), teens: ids(library.teens) };
    for (const id of shelves.kids) expect(shelves.teens.has(id), id).toBe(false);
    for (const ages of ["kids", "teens"] as const) {
      for (let seed = 1; seed <= 10; seed++) {
        const items = buildPlaylist({ settings: { ages, length: "long", styles: ALL_STYLES.slice() }, playerCount: 5, library, rng: seededRng(seed), exclude: [] });
        for (const id of playlistContentIds(items)) if (!id.startsWith("dilemma:")) expect(shelves[ages].has(id), `${id} for ${ages}`).toBe(true);
      }
    }
  });

  it("brings settings of its own, and leaves alone what was changed by hand", () => {
    const kids = patchSettings(DEFAULT_SETTINGS, { ages: "kids" });
    expect(kids).toMatchObject({ ages: "kids", ...AGE_DEFAULTS.kids });
    expect(kids.pace).toBe("relaxed");
    expect(kids.length).toBe("short");
    // There and back again is where you started.
    expect(patchSettings(kids, { ages: "teens" })).toEqual(DEFAULT_SETTINGS);

    const own = patchSettings({ styles: ["fib", "hot"], length: "long", streak: 3, auto: false }, { ages: "kids" });
    expect(own).toMatchObject({ styles: ["fib", "hot"], length: "long", streak: 3, auto: false, pace: "relaxed", prophecy: false });
    // Picking the ages that are already on changes nothing.
    expect(patchSettings({ ...kids, pace: "normal" }, { ages: "kids" }).pace).toBe("normal");
    // Something chosen in the same breath wins.
    expect(patchSettings({}, { ages: "kids", length: "full" }).length).toBe("full");
  });

  it("gives back what was set by hand after a look at the other ages", () => {
    const own = [{ pace: "relaxed", length: "short", prophecy: false }, { pace: "relaxed" }, { styles: ["fib", "hot"] }] as const;
    for (const patch of own) {
      const before = patchSettings({}, patch as Partial<Settings>);
      expect(patchSettings(patchSettings(before, { ages: "kids" }), { ages: "teens" })).toEqual(before);
    }
    // Changed and changed back again is as good as never touched.
    const undone = patchSettings(patchSettings({}, { pace: "relaxed" }), { pace: "normal" });
    expect(patchSettings(undone, { ages: "kids" }).pace).toBe("relaxed");
  });

  it("changes the list to start from along with the ages, but not one the host has worked on", () => {
    const list = (...patches: Partial<Settings>[]) => Object.keys(patches.reduce<Settings>((s, p) => patchSettings(s, p), DEFAULT_SETTINGS).amounts);
    expect(list({ mode: "pick" }, { ages: "kids" })).toEqual(AGE_DEFAULTS.kids.styles);
    expect(list({ ages: "kids" }, { mode: "pick" })).toEqual(AGE_DEFAULTS.kids.styles);
    expect(list({ ages: "kids" }, { mode: "pick" }, { ages: "teens" })).toEqual(ALL_STYLES);
    expect(list({ mode: "pick" }, { amounts: { memo: 2, fib: 3 } }, { ages: "kids" })).toEqual(["fib", "memo"]);
  });

  it("has nobody hide in the fridge when there are children", () => {
    const [kids, teens] = [hidingPlaces("kids"), hidingPlaces("teens")];
    expect(kids).toHaveLength(teens.length);
    expect(teens.map((p) => p.id)).toContain("fridge");
    expect(kids.map((p) => p.id)).not.toContain("fridge");
  });

  it("can be changed in the lobby and not in the middle of a show", () => {
    const sim = new Sim(3, { settings: { ages: "kids" } });
    sim.toFirstIntro();
    expect(playlistContentIds(sim.state.playlist).filter((id) => !id.startsWith("dilemma:")).every((id) => id.startsWith("kids-"))).toBe(true);
    expect(sim.try(HOST, { type: "settings", patch: { ages: "teens" } }).ok).toBe(false);
  });

  it("finishes a kids' show with every game switched on", () => {
    const sim = new Sim(4, { settings: { ages: "kids", length: "full", styles: ALL_STYLES.slice() } });
    sim.playToEnd();
    expect(sim.state.stage).toBe("done");
  });
});

/* ------------------------------------------------------------------ */

describe("a room from before these settings existed", () => {
  it("plays on as a normal show for 15 and up", () => {
    const sim = new Sim(4);
    const { styles, length, pace, prophecy } = DEFAULT_SETTINGS;
    sim.state = { ...sim.state, settings: { styles, length, pace, prophecy } as Settings };
    expect(viewOf(sim).settings).toMatchObject({ ages: "teens", mode: "mix", streak: 1, amounts: {} });
    // Its TV may have been open since then, and can only draw what there was at the time.
    expect(viewOf(sim)).toMatchObject({ settings: { ending: "last", twists: false } });
    sim.toFirstIntro();
    expect(sim.state.playlist.filter(isGame)).toHaveLength(SHOW_ROUNDS.full);
    expect(sim.state.playlist.some((it) => it.kind === "detector")).toBe(false);
    sim.playToEnd();
  });
});

describe("the minutes in the lobby", () => {
  it("grow with the rounds, and with relaxed clocks", () => {
    const minutes = (s: Partial<Settings>) => showMinutes(withDefaults(s));
    expect(minutes({ mode: "pick", amounts: { fib: 1 } })).toBeLessThan(minutes({ mode: "pick", amounts: { fib: 5 } }));
    expect(minutes({ length: "short" })).toBeLessThan(minutes({ length: "full" }));
    expect(minutes({ length: "full" })).toBeLessThan(minutes({ length: "long" }));
    expect(minutes({ pace: "normal" })).toBeLessThan(minutes({ pace: "relaxed" }));
    expect(minutes({ mode: "pick", amounts: {} })).toBe(0);
  });
});
