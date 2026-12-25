/**
 * Kevin, No. Everybody secretly puts a dog in the field, all the dogs bark at
 * once, and the sheep run away from the noise. Kevin runs towards it.
 *
 * Three fields of four barks. A bark goes: place, lock, bark. "lock" is one
 * second of ears up in which phones offer nothing any more but a dog that was
 * already on its way still counts, which is why it shares its step() with
 * "place". After the fourth bark, or when nobody is left outside, the field is
 * counted and Kevin gives his verdict ("tally").
 *
 * The last field is counted after three, and then comes one more bark, about
 * Kevin alone. The others sleep, he has his hat back and stands far out, and
 * runs from one dog to the next. After that only he speaks ("verdict").
 */

import { z } from "zod";
import { shuffle, type Rng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { allIn, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { onMap, place as botPlace } from "./bot";
import { DIDS, ENDINGS, FIELDS, HATLESS, HOME, KEVIN, LINES, MET, MOODS, TEACH, type Did, type Mood, type Text } from "./content";
import { BARKS, barksIn, COUNT, FIELDS_A_GAME, fill, haul, isLast, lastOutcome, moodOf, outcome, PERFECT, showTimes, TALLY, timesOf, VERDICT, worth, type Deed, type Outcome } from "./engine";
import { FIELD, flockIn, lastSpot, makeField, THINGS, type Field, type FieldCard, type Scene, type Spot } from "./field";
import { reach } from "./flock";
import { VOICES } from "./dogs";
import { runsOf } from "./pace";

const PLACE_SECONDS = 12;
/** The first bark of a field: there is a new place to look at. The very first of the night: and a phone to understand. */
const NEW_FIELD_SECONDS = 15;
const FIRST_SECONDS = 22;
/** The last bark: five dogs in a row take some shouting. */
const LAST_SECONDS = 20;
/** Everybody's dog is out there: a last chance to move it. Whoever does gives the others as long to hear of it. */
const SETTLE_SECONDS = 2.5;
/**
 * But nobody barks before this much of the clock has gone, however quick the thumbs are: people have to tell each other
 * where they stand. At a relaxed pace it is more, because the hub stretches what is left once again.
 */
const TALK = 0.5;
/** What arrives this close to the end was in somebody's hand until the time was up, and asks for no more of it. */
const TOO_LATE = 0.3;
const LOCK_SECONDS = 1;
/** A Skip this soon after the ears have gone up was meant for the dogs before that, or is the same one pressed twice. */
const STRAY_SECONDS = 0.5;
/** "Tonight" for the best of the night. */
const NIGHT_MS = 12 * 60 * 60 * 1000;

const SCENES: readonly Scene[] = ["meadow", "wedding", "evening"];

/** What came of one field. */
export interface Haul {
  /** Without Kevin. */
  sheep: number;
  /** How many of those went through the wedding tent and count double. */
  dressed: number;
  kevin: boolean;
  /** For the family, everything doubled that has to be. Without the last bark. */
  points: number;
}

export interface State {
  phase: "place" | "lock" | "bark" | "tally" | "verdict" | "over";
  /** 1 to 3. */
  field: number;
  /** 1 to 4. */
  bark: number;
  /** Ids of tonight's fields. */
  fields: string[];
  /** What is said when, drawn at the start so that nothing is told twice: ids of lines by where they go. */
  deck: Record<"kevin" | "hatless" | "home" | Did | Mood, string[]>;
  /** Lines about a bark that have been on the TV, for when the deck runs out. */
  said: string[];
  /** What the TV says while the dogs are placed: the id of a line, or of a rule when one is due. */
  thought: string;
  /** How many dogs the family has for this bark. More dogs, smaller voices. */
  pack: number;
  sheep: Spot[];
  /** Which sheep is Kevin. A secret in field 3 until he is in, or the field has been counted. */
  kevin: number;
  /** Field 3: whose dog he ran to last. That phone shows his hat, and nobody else's does. */
  knows: PlayerId | null;
  /** In the last field: he was in the pen before he got out again for the last bark. */
  wasIn: boolean;
  penned: number[];
  dressed: number[];
  /** For each sheep, the dogs that have brought it closer to the gate in this field. */
  helpers: PlayerId[][];
  dogs: Record<PlayerId, Spot>;
  /** Everybody's dog is out there, and a shorter clock is running. */
  settling: boolean;
  /** What was left of the bark's own clock when that one began, in seconds. Whoever still moves a dog gets some of it back. */
  rest: number;
  /** A stray Skip has come while the ears were up. The next one counts. */
  hasty: boolean;
  /** The bark on the TV: where everybody stood before it, and what came of it. The path is not stored: view() works it out again. */
  shown: ({ before: { sheep: Spot[]; penned: number[]; dressed: number[]; helpers: PlayerId[][] }; line: string; runs: number } & Pick<Outcome, "by" | "deeds" | "family" | "did" | "who" | "n" | "thing">) | null;
  /** Kevin's verdict on this field, or on the night: an id. */
  verdict: string | null;
  haul: Haul[];
  /** After the last bark: did he get home? */
  home: boolean | null;
  family: number;
  scores: Scores;
  voices: Record<PlayerId, number>;
  /** Has left the game. Nobody waits for them. */
  gone: PlayerId[];
  /** The family score to beat tonight, or null before anybody has one. */
  best: number | null;
}

export type Move = { type: "dog"; x: number; y: number };

export interface View {
  phase: State["phase"];
  field: { no: number; of: number; name: string; scene: Scene; times: 1 | 2; map: Field };
  bark: number;
  barks: number;
  /** The last bark of the game, and all that comes after it: the others sleep, Kevin has his hat again. */
  last: boolean;
  /**
   * The one line on the TV. In "bark" it belongs at showTimes().line, in "tally" at TALLY.line (in the last field at
   * once) and in "verdict" at VERDICT.line, and not before. Phones don't get it in "bark".
   */
  line: string;
  /** Only while the dogs are placed for the last bark: the second half of the rule. It takes the line's place after a few seconds. */
  also?: string;
  /** Where the sheep stand. During the show: where they stood before the bark. */
  sheep: Spot[];
  /** In the pen, in the order they went in. During the show: before the bark. */
  penned: number[];
  /** Wearing something from the wedding. They count double. */
  dressed: number[];
  /** Which one is Kevin, or null when this screen isn't supposed to know. In the third field one phone may know: see State.knows. */
  kevin: number | null;
  /** The last bark, and he was in the pen a moment ago: there is a hole in the hedge. */
  gotOut: boolean;
  /** How far a bark carries, in field units. */
  reach: number;
  pack: number;
  /** Whose dog is in the field. Never where. */
  in: PlayerId[];
  /** All of them are, and it won't be long now. */
  settling: boolean;
  /** Index into VOICES, for every dog. */
  voices: Record<PlayerId, number>;
  /** Out of `perfect`. Changes when the TV has shown it. */
  family: number;
  perfect: number;
  best: number | null;
  scores: Scores;
  /** In "bark" only, for phones too: seconds the running on the TV takes. showTimes(runs) says when it is over. */
  runs?: number;
  /** On my own phone: where my dog is, and what it did in the bark that is on the TV. */
  mine?: Spot;
  deed?: Deed;
  /** On the TV only, from the moment the dogs are where they are. */
  show?: {
    dogs: { id: PlayerId; at: Spot }[];
    /** Ten pictures a second from the woof on: x and y of every sheep in turn. */
    path: number[][];
    /** Seconds after the woof at which each one passed the gate. */
    inAt: { sheep: number; t: number }[];
    by: (PlayerId | null)[];
    /** The dog Kevin ran to, or null if he didn't or if nobody is supposed to know. On the last bark the last one he got to. */
    caller: PlayerId | null;
    /** Last bark: who he met on the way, and how many seconds after the woof. Otherwise empty. */
    visits: { id: PlayerId; t: number }[];
    /** Went through the marquee on this bark. */
    dressed: number[];
    deeds: Record<PlayerId, Deed>;
    did: Did;
    family: number;
  };
  /** "tally" only. */
  tally?: Haul;
  /** "verdict" and "over": Kevin got home on the last bark. */
  home?: boolean;
}

const card = (id: string): FieldCard => FIELDS.find((f) => f.id === id) ?? FIELDS[0];
const byId = new Map<string, string>([...Object.entries(TEACH), ...[KEVIN, HATLESS, HOME, ...Object.values(LINES), ...Object.values(ENDINGS)].flat().map((t): [string, string] => [t.id, t.text])]);
/** How many lines of a kind a game may need. */
const ENOUGH: Partial<Record<Did | Mood, number>> = { asleep: 5, closer: 6, no: 5, homeSome: 5, big: 6, crowd: 6, crowdAt: 6, escape: 6, farther: 4, beside: 4, lastIn: 1, lastNo: 1, lastDeaf: 1, nightIn: 1, nightOut: 1 };

/** Draws `n`, those that were never played or longest ago first. */
function draw(from: readonly Pick<Text, "id">[], n: number, seen: Table["seen"], rng: Rng): string[] {
  return shuffle(from, rng)
    .map((t) => ({ id: t.id, at: seen[t.id] ?? 0 }))
    .sort((a, b) => a.at - b.at)
    .slice(0, n)
    .map((t) => t.id);
}

/** Who is playing, in a few letters. What has been played is remembered for all rooms together, and a record belongs to one family. */
function crew(seats: Table["seats"]): string {
  const names = seats.filter((x) => !x.gone).map((x) => x.name.trim().toLowerCase());
  let h = 0;
  for (const c of names.sort().join("|")) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

/** These people's best score of the last twelve hours. Kept among the things played, as "best:1x9k2f:71". Nothing to beat in a room's first game. */
function bestTonight(table: Table): number | null {
  if (table.gameNo <= 1) return null;
  const mine = `best:${crew(table.seats)}:`;
  const scores = Object.entries(table.seen).flatMap(([id, at]) => {
    const n = Number(id.slice(mine.length));
    return id.startsWith(mine) && Number.isInteger(n) && table.now - at < NIGHT_MS ? [n] : [];
  });
  return scores.length ? Math.max(...scores) : null;
}

function openField(s: State, table: Table): State {
  const { id, scene, seed } = card(s.fields[s.field - 1]);
  s.pack = present(table.seats).length;
  const flock = flockIn(makeField({ scene, seed }), seed, s.pack);
  s.bark = 1;
  s.sheep = flock.sheep;
  s.kevin = flock.kevin;
  s.knows = null;
  s.penned = [];
  s.wasIn = false;
  s.dressed = [];
  s.helpers = flock.sheep.map(() => []);
  table.markSeen([id]);
  return openBark(s, table);
}

function openBark(s: State, table: Table): State {
  s.phase = "place";
  s.pack = Math.max(1, present(table.seats).length);
  s.dogs = {};
  s.settling = false;
  s.rest = 0;
  s.hasty = false;
  s.shown = null;
  s.verdict = null;
  const last = isLast(s.field, s.bark);
  if (last) {
    // Everybody sleeps but Kevin. If he was in, he got out again.
    s.wasIn = s.penned.includes(s.kevin);
    s.penned = s.penned.filter((i) => i !== s.kevin);
    const { seed } = card(s.fields[s.field - 1]);
    const spot = lastSpot(mapOf(s), seed, s.pack, s.sheep.filter((_, i) => i !== s.kevin));
    s.sheep = s.sheep.map((at, i) => (i === s.kevin ? spot : at));
  }
  const pool = s.penned.includes(s.kevin) ? s.deck.home : s.field === FIELDS_A_GAME ? s.deck.hatless : s.deck.kevin;
  const rule = lesson(s);
  s.thought = rule ?? pool.shift() ?? "1:1";
  if (!rule) table.markSeen([s.thought]);
  table.timer(last ? LAST_SECONDS : s.bark > 1 ? PLACE_SECONDS : s.field > 1 ? NEW_FIELD_SECONDS : FIRST_SECONDS);
  return s;
}

/** The rule that is due at this bark (its key in TEACH), or nothing. Nobody has to be told what they have just done. */
function lesson(s: State): keyof typeof TEACH | null {
  if (isLast(s.field, s.bark)) return s.wasIn ? "out" : "3:4";
  const key = `${s.field}:${s.bark}`;
  if (key === "1:2" && s.penned.includes(s.kevin)) return null;
  if (key === "3:2") return s.knows && !s.gone.includes(s.knows) && !s.penned.includes(s.kevin) ? key : null;
  return key === "1:1" || key === "1:2" || key === "1:3" || key === "2:1" || key === "3:1" ? key : null;
}

/** Nobody but the owner of the dog he ran to is supposed to know which one is Kevin. */
const isHidden = (s: State, penned: readonly number[]) => s.field === FIELDS_A_GAME && s.bark < BARKS && s.phase !== "tally" && !penned.includes(s.kevin);

/** The next line about a bark: the first in the deck that is true and gives nothing away, or else any that hasn't been said. */
function lineFor(s: State, { did, met }: Pick<Outcome, "did" | "met">): string {
  const secret = isHidden(s, s.penned) && (["no", "guest", "closer", "farther", "beside"] as Did[]).includes(did);
  const fits = (id: string) => (met || !MET.includes(id)) && !(secret && byId.get(id)?.includes("{dog}"));
  const all = LINES[did].map((t) => t.id).filter(fits);
  return s.deck[did].find(fits) ?? all.find((id) => !s.said.includes(id)) ?? all[(s.field * BARKS + s.bark) % all.length];
}

const mapOf = (s: State): Field => makeField(card(s.fields[s.field - 1]));

type Situation = NonNullable<State["shown"]>["before"];

/** What this bark does. The same answer however often it is asked. */
function run(s: State, before: Situation): Outcome {
  const all = { field: mapOf(s), ...before, kevin: s.kevin, dogs: s.dogs, pack: s.pack, times: timesOf(s.field) };
  return isLast(s.field, s.bark) ? lastOutcome(all) : outcome(all);
}

function woof(s: State, table: Table): State {
  s.phase = "bark";
  const before = { sheep: s.sheep, penned: s.penned, dressed: s.dressed, helpers: s.helpers };
  const o = run(s, before);
  s.sheep = o.end;
  s.penned = o.penned;
  s.dressed = [...s.dressed, ...o.dressed.filter((i) => !s.dressed.includes(i))];
  s.helpers = o.helpers;
  const line = lineFor(s, o);
  s.deck[o.did] = s.deck[o.did].filter((id) => id !== line);
  s.said.push(line);
  table.markSeen([line]);
  // As long as he is one of the crowd, nothing he does takes longer than it does for the others.
  s.shown = { before, line, runs: runsOf(o, isHidden(s, s.penned) ? null : s.kevin, isLast(s.field, s.bark), mapOf(s)), by: o.by, deeds: o.deeds, family: o.family, did: o.did, who: o.who, n: o.n, thing: o.thing };
  table.timer(showTimes(s.shown.runs).end, { steady: true });
  return s;
}

function judge(s: State, mood: Mood, table: Table): void {
  s.verdict = s.deck[mood].shift() ?? ENDINGS[mood][0].id;
  table.markSeen([s.verdict]);
}

/** The TV has shown it: now it counts. */
function settle(s: State, table: Table): State {
  if (s.shown) {
    const deeds = Object.entries(s.shown.deeds);
    s.family += s.shown.family;
    pay(s.scores, Object.fromEntries(deeds.map(([id, d]) => [id, d.points])));
    if (s.field === FIELDS_A_GAME) s.knows = deeds.find(([, d]) => d.called)?.[0] ?? s.knows;
  }
  const isIn = s.penned.includes(s.kevin);
  if (isLast(s.field, s.bark)) {
    s.phase = "verdict";
    s.home = isIn;
    judge(s, moodOf(s.field, 0, isIn), table);
    table.timer(VERDICT.end, { steady: true });
  } else if (s.bark < barksIn(s.field) && s.penned.length < s.sheep.length) {
    s.bark++;
    return openBark(s, table);
  } else {
    const sheep = s.penned.filter((i) => i !== s.kevin);
    s.phase = "tally";
    s.haul.push({
      sheep: sheep.length,
      dressed: sheep.filter((i) => s.dressed.includes(i)).length,
      kevin: isIn,
      points: s.penned.reduce((n, i) => n + worth(i, s.kevin, s.dressed), 0) * timesOf(s.field),
    });
    // The last field isn't over yet, so he keeps his opinion to himself.
    if (s.field < FIELDS_A_GAME) judge(s, moodOf(s.field, sheep.length, isIn), table);
    table.timer((s.field < FIELDS_A_GAME ? TALLY : COUNT).end, { steady: true });
  }
  s.shown = null;
  s.dogs = {};
  return s;
}

/** What the TV says about the bark. */
function lineOf(s: State, seats: Table["seats"]): string {
  const { shown } = s;
  if (!shown) return "";
  return fill(byId.get(shown.line) ?? "", { dog: seats.find((x) => x.id === shown.who)?.name, n: shown.n, thing: shown.thing ? THINGS[shown.thing] : undefined });
}

function headline(s: State): string {
  const sheep = s.haul.reduce((n, h) => n + h.sheep, 0);
  const kevins = s.haul.filter((h) => h.kevin).length + (s.home ? 1 : 0);
  if (!s.family) return "No sheep at all. Kevin had a lovely time.";
  const what = haul(sheep, kevins);
  if (s.best === null) return `${what}: ${s.family} of ${PERFECT}`;
  if (s.family > s.best) return `${what}: ${s.family}, best tonight`;
  return `${what}: ${s.family}. Best tonight: ${s.best}`;
}

/** Once every dog that is still in the game is out: a short clock. */
function settleIn(s: State, table: Table): void {
  if (s.phase !== "place" || s.settling || !allIn(table.seats, s.dogs)) return;
  s.settling = true;
  const { elapsed, total } = table.clock ?? { elapsed: 0, total: 0 };
  s.rest = total - elapsed;
  table.timer(Math.max(SETTLE_SECONDS, total * TALK - elapsed));
}

/** Somebody has moved a dog at the last moment: the others get to hear of it, but nobody waits longer than the bark's own clock would have. */
function hearOut(s: State, table: Table): void {
  if (s.phase !== "place" || !s.settling || !table.clock) return;
  const { elapsed, total } = table.clock;
  const left = total - elapsed;
  const wait = Math.min(SETTLE_SECONDS, s.rest - elapsed);
  if (left < TOO_LATE || wait <= left) return;
  s.rest -= elapsed;
  table.timer(wait);
}

export default defineRules<State, Move, View>({
  moves: z.object({ type: z.literal("dog"), x: z.number().int().min(0).max(FIELD.w), y: z.number().int().min(0).max(FIELD.h) }),

  start(table) {
    const { seen, rng } = table;
    const order = shuffle(VOICES.map((_, i) => i), rng);
    const said = { ...LINES, ...ENDINGS };
    const lines = Object.fromEntries([...DIDS, ...MOODS].map((k) => [k, draw(said[k], ENOUGH[k] ?? 3, seen, rng)])) as Record<Did | Mood, string[]>;
    const s: State = {
      phase: "place",
      field: 1,
      bark: 1,
      fields: SCENES.map((scene) => draw(FIELDS.filter((f) => f.scene === scene), 1, seen, rng)[0]),
      deck: { ...lines, kevin: draw(KEVIN, 4, seen, rng), hatless: draw(HATLESS, 2, seen, rng), home: draw(HOME, 6, seen, rng) },
      said: [],
      thought: "1:1",
      pack: table.seats.length,
      sheep: [],
      kevin: 0,
      knows: null,
      wasIn: false,
      penned: [],
      dressed: [],
      helpers: [],
      dogs: {},
      settling: false,
      rest: 0,
      hasty: false,
      shown: null,
      verdict: null,
      haul: [],
      home: null,
      family: 0,
      scores: zeros(table.seats),
      voices: Object.fromEntries(table.seats.map((p, i) => [p.id, order[i % order.length]])),
      gone: table.seats.filter((p) => p.gone).map((p) => p.id),
      best: bestTonight(table),
    };
    return openField(s, table);
  },

  move(s, me, move, table) {
    if (s.phase !== "place" && s.phase !== "lock") return refuse("Too late, they've already barked.");
    s.dogs[me] = onMap([move.x, move.y]);
    hearOut(s, table);
    settleIn(s, table);
    return s;
  },

  timeout(s, table) {
    if (s.phase === "place") {
      s.phase = "lock";
      table.timer(LOCK_SECONDS, { steady: true });
    } else if (s.phase === "lock") {
      const elapsed = table.clock?.elapsed ?? LOCK_SECONDS;
      // "place" and "lock" share a step(), so the hub lets it through. The dogs on their way still get their second.
      if (!s.hasty && elapsed < STRAY_SECONDS) {
        s.hasty = true;
        table.timer(LOCK_SECONDS - elapsed, { steady: true });
      } else woof(s, table);
    } else if (s.phase === "bark") settle(s, table);
    else if (s.phase === "tally") {
      if (s.field < FIELDS_A_GAME) {
        s.field++;
        openField(s, table);
      } else {
        s.bark = BARKS;
        openBark(s, table);
      }
    } else if (s.phase === "verdict") {
      s.phase = "over";
      table.markSeen([`best:${crew(table.seats)}:${s.family}`]);
    }
    return s;
  },

  /** A dog that arrives during a pause is turned away, and its phone sends it again afterwards. That takes the whole second too. */
  rewind: (s) => (s.phase === "lock" ? LOCK_SECONDS : 0),

  /** Somebody left, came back or arrived. A new dog joins at the next bark, or at this one if they are quick. */
  roster(s, table) {
    s.gone = table.seats.filter((p) => p.gone).map((p) => p.id);
    for (const [i, p] of table.seats.entries()) {
      if (s.scores[p.id] !== undefined) continue;
      s.scores[p.id] = 0;
      // A voice nobody has yet.
      const taken = Object.values(s.voices);
      const free = VOICES.findIndex((_, k) => !taken.includes(k));
      s.voices[p.id] = free < 0 ? i % VOICES.length : free;
    }
    // The one everybody was waiting for may have gone home.
    settleIn(s, table);
    return s;
  },

  view(s, me, table) {
    const { name, scene, seed } = card(s.fields[s.field - 1]);
    const map = makeField({ scene, seed });
    const barking = s.phase === "bark" ? s.shown : null;
    const was = barking?.before ?? s;
    const last = isLast(s.field, s.bark);
    const placing = s.phase === "place" || s.phase === "lock";
    const speaking = s.phase === "tally" || s.phase === "verdict";
    // Without his hat, Kevin is found when he goes in: the TV needs to know as he does, the phones when it has been shown.
    // Until then only the phone whose dog he ran to can tell him from the others, from the next bark on.
    const known = !isHidden(s, (me ? was : s).penned) || (placing && me !== null && me === s.knows);
    const here = s.haul[s.haul.length - 1];

    let show: View["show"];
    if (barking && !me) {
      const o = run(s, barking.before);
      const deeds = known ? o.deeds : Object.fromEntries(Object.entries(o.deeds).map(([id, d]) => [id, { ...d, called: false, met: false }]));
      show = { dogs: Object.entries(s.dogs).map(([id, at]) => ({ id, at })), path: o.path, inAt: o.inAt, by: o.by, caller: known ? o.caller : null, visits: o.visits, dressed: o.dressed, deeds, did: o.did, family: o.family };
    }
    let line = "";
    if (s.phase === "over") line = `${headline(s)}.`;
    else if (barking) line = me ? "" : lineOf(s, table.seats);
    else if (speaking) line = s.phase === "tally" && s.field === FIELDS_A_GAME ? TEACH.counted : `Kevin's verdict: ${byId.get(s.verdict ?? "") ?? ""}`;
    else line = byId.get(s.thought) ?? "";
    return {
      phase: s.phase,
      field: { no: s.field, of: FIELDS_A_GAME, name, scene, times: timesOf(s.field), map },
      bark: s.bark,
      barks: BARKS,
      last,
      line,
      ...(last && placing ? { also: TEACH.also } : {}),
      sheep: was.sheep,
      penned: was.penned,
      dressed: was.dressed,
      kevin: known ? s.kevin : null,
      gotOut: last && s.wasIn,
      reach: reach(s.pack),
      pack: s.pack,
      in: Object.keys(s.dogs),
      settling: s.settling,
      voices: s.voices,
      family: s.family,
      perfect: PERFECT,
      best: s.best,
      scores: s.scores,
      ...(barking ? { runs: barking.runs } : {}),
      ...(me && s.dogs[me] ? { mine: s.dogs[me] } : {}),
      ...(me && barking?.deeds[me] ? { deed: barking.deeds[me] } : {}),
      ...(show ? { show } : {}),
      ...(s.phase === "tally" && here ? { tally: here } : {}),
      ...(s.home !== null ? { home: s.home } : {}),
    };
  },

  step: (s) => (s.phase === "place" || s.phase === "lock" ? `place:${s.field}:${s.bark}` : `${s.phase}:${s.field}:${s.bark}`),

  waiting: (s) => (s.phase === "place" ? Object.keys(s.scores).filter((id) => !s.dogs[id] && !s.gone.includes(id)) : []),

  scores: (s) => s.scores,

  results: (s, seats) => (s.phase === "over" ? standings(s.scores, seats, headline(s)) : null),

  bot(view, me, rng, table) {
    if (view.phase !== "place" || view.mine) return null;
    const seat = Math.max(0, table.seats.findIndex((x) => x.id === me));
    const [x, y] = botPlace({ map: view.field.map, sheep: view.sheep, penned: view.penned, dressed: view.dressed, kevin: view.kevin, field: view.field.no, bark: view.bark, last: view.last, seat, dogs: Math.max(1, table.seats.length) }, rng);
    return { type: "dog", x, y };
  },
});

