/**
 * One Each. The TV names a set, everybody is quiet for five seconds, and on the
 * fourth beat everybody shouts one name from it at the same moment. The room
 * hears it; phones only report. Alone on a name gets you a chair.
 *
 * A set goes: shout, report, (fill), (lock), show, and if somebody doubted what
 * they saw, room and verdict. "fill" is where others may say what somebody
 * shouted whose phone hasn't. "lock" is a last second for taps that are on
 * their way. Those three share one step(), because they are one question.
 *
 * Before the shout is over no phone holds a name from the set, and the TV holds
 * exactly one: the one it gives away.
 */

import { z } from "zod";
import { pickOne, shuffle } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Refusal, type Seat, type Table } from "@/hub/contract";
import { names as listNames, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { OPEN, PEOPLE } from "./content/family";
import { LISTS } from "./content/lists";
import type { Verb } from "./content/types";
import { deal, SETS } from "./deal";
import { allowed, GIVEN, LAST_TIMES, MINE, NOISE, settle, shoutTimes, showTimes, VERDICT_AT, type Beat, type Dealt, type Kind, type Result, type ShoutTimes } from "./engine";
import {
  beatLine,
  caseChoices,
  caseLine,
  caseQuestion,
  choices,
  fillLine,
  givenLine,
  LINES,
  question,
  recapLine,
  ruleLine,
  verdictLine,
  type Case,
  type Choice,
  type Fate,
  type Past,
} from "./words";

const REPORT_SECONDS = 6;
/** The first time people have to find the buttons, and an open set asks a harder question. Everybody in means onward, so this is only a limit. */
const LONG_REPORT_SECONDS = 10;
/** From here on, anybody may answer for whoever is still laughing. */
const FILL_SECONDS = 6;
/** Everybody is in: a last chance to change your mind, or what somebody else said for you. */
const SETTLE_SECONDS = 2;
const LOCK_SECONDS = 1;
/** A Skip this soon after the last one is the same Skip, pressed twice. */
const STRAY_SECONDS = 0.7;
const ROOM_SECONDS = 6;
const VERDICT_SECONDS = 2.8;
/** One to be doubted, one who doubts, and somebody to settle it. */
const DOUBT_FROM = 3;

export { SETS };

export interface State {
  phase: "warmup" | "shout" | "report" | "fill" | "lock" | "show" | "room" | "verdict" | "over";
  /** Which set, from 1. 0 while warming up. */
  n: number;
  /** The drawn sets. The last one is chosen when it is time. */
  deck: string[];
  /** Who is in this set: everybody in the room, but nobody who came in after the shout. */
  here: PlayerId[];
  set: (Dealt & { id: string; about: PlayerId | null; encore: boolean }) | null;
  /** What everybody shouted. */
  says: Record<PlayerId, string>;
  /** Whose thumb said so: their own, or somebody else's. */
  by: Record<PlayerId, PlayerId>;
  /** Everybody is in, and the short last clock is running. */
  settling: boolean;
  /** A stray Skip has been let go already in this set. */
  hasty?: boolean;
  result: Result | null;
  /** Somebody heard something else. `votes`: is the report what the others heard? */
  trial: { who: PlayerId; by: PlayerId; votes: Record<PlayerId, boolean>; kept: boolean | null } | null;
  /** Who has used up their doubt. One a game. */
  doubted: PlayerId[];
  past: Past[];
  scores: Scores;
}

export type Move =
  /** What I shouted. `seat` is for answering for somebody else. */
  | { type: "said"; say: string; seat?: string }
  /** "That is not what I heard." */
  | { type: "doubt"; who: string }
  /** The room decides: is the report what I heard? */
  | { type: "vote"; heard: boolean };

export interface View {
  phase: State["phase"];
  n: number;
  of: number;
  /** What this set's points are multiplied by. */
  times: number;
  /** One for everybody here. */
  chairs: number;
  scores: Scores;
  /** On the TV: the one line to print while no beat of the show is running. */
  line?: string;
  /** The title card. Null while warming up. */
  card: {
    id: string;
    kind: Kind;
    title: string;
    /** "Any four of the seven. No doubles." */
    rule: string;
    note?: string;
    /** On the TV only, for a set with a list: the name it gives away, and what it pays. */
    given?: { name: string; pays: number; line: string };
    /** The set is about this person. */
    about?: PlayerId;
    /** A set from earlier, once more. */
    encore: boolean;
    /** On the TV only, for an encore: what happened last time, and a chair that has stood empty ever since. */
    recap?: string;
    cobweb?: number;
  } | null;
  /** Whose shout has been reported. */
  in: PlayerId[];
  /** Everybody is in, and it is the last chance to change something. */
  settling: boolean;
  /** On a phone, once the shout is over: the one question it asks. */
  ask?: {
    /** Me, or somebody whose phone hasn't said. */
    seat: PlayerId;
    question: string;
    choices: Choice[];
    /** What has been tapped for me so far. */
    picked?: string;
    /** Somebody else tapped it. I can still change it. */
    by?: PlayerId;
  };
  /** The show, on the TV. Its timing is showTimes(beats). */
  show?: {
    chairs: number;
    beats: (Omit<Beat, "names"> & { labels: string[]; /** For a set about the people here: whose name it is. */ faces: PlayerId[]; line: string })[];
    silent: PlayerId[];
    points: Record<PlayerId, number>;
    full: boolean;
  };
  /** The same, on a phone: only my own part, and the second at which the TV says it: the points, or what the room thinks of them. */
  won?: { points: number; fate: Fate; full: boolean; at: number };
  /** On a phone during the show: whom I may doubt. Missing once I have used it up or somebody was faster. */
  doubt?: PlayerId[];
  /** On my phone, for the rest of the show: whom I have doubted. */
  doubting?: PlayerId;
  /** The room decides about one report. */
  trial?: {
    who: PlayerId;
    by: PlayerId;
    /** Who has answered. */
    in: PlayerId[];
    /** On the phones of everybody but those two. */
    ask?: { question: string; choices: { heard: boolean; label: string }[]; picked?: boolean };
    /** Once it is decided: do they keep their points? */
    kept?: boolean;
  };
}

const timesOf = (n: number) => (n === SETS ? LAST_TIMES : 1);
const listCard = (id: string) => LISTS.find((c) => c.id === id);
const familyCard = (id: string) => [...PEOPLE, ...OPEN].find((c) => c.id === id);
const verbOf = (set: NonNullable<State["set"]>): Verb => (set.kind === "people" ? (familyCard(set.id)?.verb ?? "blamed") : "said");
const timesOfShout = (n: number): ShoutTimes => shoutTimes(n === 1 ? "first" : n === SETS ? "last" : "set");

/** Text on the title card. `{name}` is whoever this one is about. */
function cardOf(s: State, seats: readonly Seat[]): Pick<NonNullable<View["card"]>, "title" | "note"> {
  const { id, about } = s.set!;
  const list = listCard(id);
  if (list) return { title: list.title, ...(list.note ? { note: list.note } : {}) };
  return { title: (familyCard(id)?.title ?? "Anything at all").replace("{name}", about ? listNames([about], seats) : "somebody") };
}

/**
 * The set for the encore: the one with the biggest crash. Between two alike,
 * the one more people had a name for, so that nobody plays for triple with a
 * set they have never heard of, and then the one longer ago.
 */
function worst(past: readonly Past[]): string | undefined {
  const pile = (p: Past) => p.crash?.who.length ?? 0;
  const worse = (a: Past, b: Past) => pile(b) - pile(a) || b.crashed - a.crashed || (pile(a) ? a.noises - b.noises : b.noises - a.noises);
  return past.length ? past.reduce((a, b) => (worse(a, b) > 0 ? b : a)).id : undefined;
}

function open(s: State, table: Table): State {
  s.n++;
  s.phase = "shout";
  s.says = {};
  s.by = {};
  s.settling = false;
  s.hasty = false;
  s.result = null;
  s.trial = null;
  s.here = present(table.seats);
  const encore = s.n === SETS;
  let id = encore ? (worst(s.past) ?? s.deck[0]) : s.deck[s.n - 1];
  if (s.here.length < 3 && PEOPLE.some((c) => c.id === id)) {
    // By now there is only one other person to blame. Something that two can play, then.
    id = pickOne(OPEN.filter((c) => !c.xmas && !s.deck.includes(c.id)), table.rng).id;
    s.deck[s.n - 1] = id;
  }
  const list = listCard(id);
  if (list) {
    const order = shuffle(list.names.map((_, i) => i), table.rng);
    s.set = { id, kind: "list", names: order.map((i) => list.names[i]), rank: order, about: null, encore };
  } else {
    const people = PEOPLE.some((c) => c.id === id);
    const about = !people && familyCard(id)?.title.includes("{name}") && s.here.length ? pickOne(s.here, table.rng) : null;
    s.set = { id, kind: people ? "people" : "open", names: people ? shuffle(s.here, table.rng) : [], rank: [], about, encore };
  }
  if (!encore) table.markSeen([id]);
  table.timer(timesOfShout(s.n).end, { steady: true });
  return s;
}

function next(s: State, table: Table): State {
  if (s.n < SETS) return open(s, table);
  s.phase = "over";
  return s;
}

function missing(s: State): PlayerId[] {
  return s.here.filter((id) => s.says[id] === undefined);
}

function fill(s: State, table: Table): State {
  s.phase = "fill";
  table.timer(FILL_SECONDS);
  return s;
}

/** After every report, and whenever somebody comes or goes: does anybody still have to say something? */
function onward(s: State, table: Table): State {
  if ((s.phase !== "report" && s.phase !== "fill") || s.settling) return s;
  if (s.here.length && !missing(s).length) {
    s.settling = true;
    // Steady, or "+15s" pressed in this very moment would leave the room waiting for nobody.
    table.timer(SETTLE_SECONDS, { steady: true });
    return s;
  }
  // Nobody waits for a phone the hub already knows to be asleep.
  const asleep = (id: PlayerId) => !table.seats.find((x) => x.id === id)?.connected;
  return s.phase === "report" && Object.keys(s.says).length && missing(s).every(asleep) ? fill(s, table) : s;
}

function show(s: State, table: Table): State {
  s.phase = "show";
  s.settling = false;
  const set = s.set!;
  const r = settle(set, s.says, s.here, timesOf(s.n), table.rng);
  // "Bo heard Dee. Dee is not owning up." That takes two people who have both tapped for themselves.
  for (const b of r.beats) if (b.denies && b.who.some((id) => s.by[id] !== id)) delete b.denies;
  s.result = r;
  // A set that nobody said a word about isn't worth bringing back.
  if (set.kind === "list" && !set.encore && Object.keys(s.says).length) {
    const crashes = r.beats.filter((b) => b.kind === "crash");
    const biggest = crashes.at(-1);
    const empty = r.beats.find((b) => b.kind === "empty");
    s.past.push({
      id: set.id,
      crash: biggest ? { who: biggest.who, name: biggest.names[0] } : null,
      crashed: crashes.reduce((sum, b) => sum + b.who.length, 0),
      noises: r.beats.find((b) => b.kind === "noise")?.who.length ?? 0,
      missing: (empty?.gold ? empty.names[0] : empty?.names.at(-1)) ?? null,
      empty: empty?.chairs ?? [],
      told: !r.silent.length,
      named: r.beats.some((b) => b.kind === "sit" || b.kind === "crash"),
      full: r.full,
    });
  }
  table.timer(showTimes(r.beats).end, { steady: true });
  return s;
}

/** The set is over. Only now are the points paid out, or the numbers in the frame would give the ending away. */
function finish(s: State, table: Table): State {
  pay(s.scores, s.result?.points ?? {});
  return next(s, table);
}

/* "That is not what I heard." The room is the referee, and this is its whistle. */

const seatedAlone = (s: State, id: PlayerId) => s.result?.beats.some((b) => b.kind === "sit" && b.who[0] === id) ?? false;
const jurors = (s: State) => s.here.filter((id) => id !== s.trial?.who && id !== s.trial?.by);
const undecided = (s: State) => jurors(s).filter((id) => s.trial?.votes[id] === undefined);

function doubt(s: State, me: PlayerId, who: PlayerId, table: Table): State | Refusal {
  if (s.phase !== "show") return refuse("You can say that while the chairs fill up.");
  if (s.trial) return refuse("Somebody was faster. You'll get to vote.");
  if (s.doubted.includes(me)) return refuse("You've already done that tonight. Once is all you get.");
  if (s.here.length < DOUBT_FROM) return refuse("It takes three people to argue about that.");
  if (who === me) return refuse("Then you should have tapped something else.");
  if (!seatedAlone(s, who)) return refuse(`${listNames([who], table.seats)} got nothing for it anyway.`);
  s.trial = { who, by: me, votes: {}, kept: null };
  s.doubted.push(me);
  return s;
}

/** Everybody who can vote has. Gives them a second to change it, once. */
function settleVote(s: State, table: Table): State {
  if (s.phase === "room" && !s.settling && !undecided(s).length) {
    s.settling = true;
    table.timer(LOCK_SECONDS, { steady: true });
  }
  return s;
}

function room(s: State, table: Table): State {
  s.phase = "room";
  s.settling = false;
  table.timer(ROOM_SECONDS);
  return settleVote(s, table);
}

function verdict(s: State, table: Table): State {
  const trial = s.trial!;
  const votes = Object.values(trial.votes);
  // Whoever doubted counts as one. Somebody has to back them up, and a tie goes to the one in the chair.
  const against = 1 + votes.filter((heard) => !heard).length;
  trial.kept = against < 2 || against <= votes.filter((heard) => heard).length;
  // Everybody else keeps what they got, or nobody would object to a fib that fills every chair.
  if (!trial.kept) s.result!.points[trial.who] = 0;
  s.phase = "verdict";
  s.settling = false;
  table.timer(VERDICT_SECONDS, { steady: true });
  return s;
}

function caseOf(s: State, seats: readonly Seat[]): Case {
  const { who, by } = s.trial!;
  const at = s.result!.beats.find((b) => b.kind === "sit" && b.who[0] === who)?.names[0];
  return {
    kind: s.set!.kind,
    who: listNames([who], seats),
    by: listNames([by], seats),
    label: at === undefined ? null : s.set!.kind === "people" ? listNames([at], seats) : at,
    helper: s.by[who] === undefined || s.by[who] === who ? null : listNames([s.by[who]], seats),
  };
}

/** Whom a phone is asked about: its owner first, then the next person round the room who hasn't said. */
function askedAbout(s: State, me: PlayerId): PlayerId {
  // Also when somebody else has answered for me: I should see it, and have the last word.
  if (s.phase !== "fill" || s.says[me] === undefined || s.by[me] !== me) return me;
  const i = s.here.indexOf(me);
  // Counting from my own seat, so that the person I am asked about stays the same until they are in.
  return s.here.map((_, k) => s.here[(i + 1 + k) % s.here.length]).find((id) => s.says[id] === undefined) ?? me;
}

function fateOf(s: State, me: PlayerId): Fate {
  if (s.trial?.who === me && s.trial.kept === false) return "overruled";
  const mine = s.result?.beats.find((b) => (b.kind === "sit" || b.kind === "crash" || b.kind === "noise") && b.who.includes(me));
  if (!mine) return "silent";
  if (mine.kind !== "sit") return mine.kind === "crash" ? "double" : "noise";
  return mine.gold ? "given" : mine.rare ? "forgotten" : "alone";
}

/** The line on the TV while no beat of the show is running. */
function lineOf(s: State, seats: readonly Seat[]): string | undefined {
  switch (s.phase) {
    case "warmup":
      return LINES.warmup;
    case "shout":
      // From the third set on they know.
      return s.n <= 2 ? LINES.quiet : undefined;
    case "report":
    case "fill":
      if (s.settling) return LINES.settling;
      return s.phase === "fill" ? fillLine(missing(s), s.here.length, seats) : s.set?.kind === "open" ? LINES.reportOpen : LINES.report;
    case "lock":
      return LINES.lock;
    case "room":
      return caseLine(caseOf(s, seats), !s.settling);
    case "verdict":
      return verdictLine(caseOf(s, seats), s.trial!.kept!, Object.keys(s.trial!.votes).length > 0);
    default:
      return undefined;
  }
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("said"), say: z.string().max(12), seat: z.string().max(12).optional() }),
    z.object({ type: z.literal("doubt"), who: z.string().max(12) }),
    z.object({ type: z.literal("vote"), heard: z.boolean() }),
  ]),

  start(table) {
    table.timer(shoutTimes("warmup").end, { steady: true });
    return {
      phase: "warmup",
      n: 0,
      deck: deal({ people: table.seats.length, gameNo: table.gameNo, kids: table.options.kids === true, now: table.now, seen: table.seen, rng: table.rng }),
      here: present(table.seats),
      set: null,
      says: {},
      by: {},
      settling: false,
      result: null,
      trial: null,
      doubted: [],
      past: [],
      scores: zeros(table.seats),
    };
  },

  move(s, me, move, table) {
    if (move.type === "doubt") return doubt(s, me, move.who, table);
    if (move.type === "vote") {
      if (s.phase !== "room" || !s.trial) return refuse("There is nothing to decide right now.");
      if (!jurors(s).includes(me)) return refuse("This one is for the others to decide.");
      s.trial.votes[me] = move.heard;
      return settleVote(s, table);
    }
    if (!s.set || (s.phase !== "report" && s.phase !== "fill" && s.phase !== "lock")) return refuse("Not yet. Shout first.");
    const seat = move.seat ?? me;
    if (seat !== me) {
      if (!s.here.includes(seat)) return refuse("They are not playing this one.");
      // Three phones ask about the same slowpoke, and the first answer counts. The others did nothing wrong.
      if (s.says[seat] !== undefined) return s;
      if (s.phase === "report") return refuse(`Give ${listNames([seat], table.seats)} a second.`);
    }
    if (!allowed(s.set, seat, move.say, s.here)) return refuse(s.set.kind === "people" ? "Nobody shouts their own name. That's the rule." : "That one isn't in this set.");
    // My own word always counts over what somebody else said for me.
    s.says[seat] = move.say;
    s.by[seat] = me;
    return onward(s, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "warmup":
        return open(s, table);
      case "shout":
        // Skipped before anybody opened their mouth: nobody wants this one.
        if ((table.clock?.elapsed ?? Infinity) < timesOfShout(s.n).shout) return next(s, table);
        s.phase = "report";
        table.timer(s.n === 1 || s.set?.kind === "open" ? LONG_REPORT_SECONDS : REPORT_SECONDS);
        return s;
      case "report":
        return s.settling ? show(s, table) : fill(s, table);
      case "fill":
        if (s.settling) return show(s, table);
        if (!s.hasty && (table.clock?.elapsed ?? 0) < STRAY_SECONDS) {
          s.hasty = true;
          return fill(s, table);
        }
        s.phase = "lock";
        table.timer(LOCK_SECONDS, { steady: true });
        return s;
      case "lock":
        return show(s, table);
      case "show":
        return s.trial ? room(s, table) : finish(s, table);
      case "room":
        if (s.settling) return verdict(s, table);
        // The same second of grace as everywhere: a tap that is on its way still counts.
        s.settling = true;
        table.timer(LOCK_SECONDS, { steady: true });
        return s;
      case "verdict":
        return finish(s, table);
      default:
        return s;
    }
  },

  /** Nobody shouts together after half a count. A pause in the drums starts them again, with a moment to look up. */
  rewind(s, { clock }) {
    if (!clock || (s.phase !== "warmup" && s.phase !== "shout")) return 0;
    const { drums, shout } = s.phase === "warmup" ? shoutTimes("warmup") : timesOfShout(s.n);
    return clock.elapsed > drums[0] - 1 && clock.elapsed < shout ? clock.elapsed - drums[0] + 2 : 0;
  },

  roster(s, table) {
    const here = present(table.seats);
    // Whoever comes back after the shout has nothing to tell. Nobody waits for them, and the next set has a chair for them again.
    s.here = s.phase === "warmup" || s.phase === "shout" ? here : here.filter((id) => s.here.includes(id));
    return settleVote(onward(s, table), table);
  },

  view(s, me, table) {
    const { set, result, trial } = s;
    const times = timesOf(s.n);
    const line = me === null ? lineOf(s, table.seats) : undefined;
    const v: View = {
      phase: s.phase,
      n: s.n,
      of: SETS,
      times,
      chairs: s.here.length,
      scores: s.scores,
      ...(line ? { line } : {}),
      card: null,
      in: Object.keys(s.says),
      settling: s.settling,
    };
    if (!set) return v;

    // What only the TV gets to know.
    const past = set.encore && me === null ? s.past.find((p) => p.id === set.id) : undefined;
    const given = set.kind === "list" && me === null ? set.names[set.rank.indexOf(0)] : undefined;
    v.card = {
      id: set.id,
      kind: set.kind,
      ...cardOf(s, table.seats),
      // There are never fewer names than people, but there may be more by now: somebody can have left since the deal.
      rule: ruleLine(set.kind, s.here.length, set.names.length),
      encore: set.encore,
      ...(given ? { given: { name: given, pays: GIVEN * times, line: givenLine(given, times) } } : {}),
      ...(set.about ? { about: set.about } : {}),
      ...(past ? { recap: recapLine(past, table.seats) } : {}),
      ...(past && past.empty[0] < s.here.length ? { cobweb: past.empty[0] } : {}),
    };

    if (me !== null && (s.phase === "report" || s.phase === "fill" || s.phase === "lock")) {
      const seat = askedAbout(s, me);
      const name = seat === me ? null : listNames([seat], table.seats);
      v.ask = {
        seat,
        question: question(set.kind, name),
        choices: choices(set, seat, name, s.here, table.seats),
        ...(seat === me && s.says[me] !== undefined ? { picked: s.says[me] } : {}),
        ...(seat === me && s.by[me] !== undefined && s.by[me] !== me ? { by: s.by[me] } : {}),
      };
    }

    if (result && me === null) {
      const telling = { kind: set.kind, verb: verbOf(set), chairs: result.chairs, size: set.names.length, times, silent: result.silent.length, turn: s.n, seats: table.seats };
      v.show = {
        chairs: result.chairs,
        beats: result.beats.map(({ names, ...b }) => {
          const labels = set.kind === "people" ? names.map((id) => listNames([id], table.seats)) : names;
          const [one] = b.who;
          const helper = b.kind === "sit" && (s.by[one] ?? one) !== one ? listNames([s.by[one]], table.seats) : undefined;
          return { ...b, labels, faces: set.kind === "people" ? names : [], line: beatLine({ ...b, names }, { ...telling, labels, helper }) };
        }),
        silent: result.silent,
        points: result.points,
        full: result.full,
      };
    }
    if (result && me !== null && s.phase !== "room") {
      v.won = { points: result.points[me] ?? 0, fate: fateOf(s, me), full: result.full, at: s.phase === "show" ? showTimes(result.beats).points : VERDICT_AT };
    }

    if (me !== null && s.phase === "show") {
      if (trial?.by === me) v.doubting = trial.who;
      // Everybody who reported, and not only those who sat down: the TV hasn't said yet who they are.
      if (!trial && !s.doubted.includes(me) && s.here.length >= DOUBT_FROM) v.doubt = Object.keys(s.says).filter((id) => id !== me);
    }
    if (trial && (s.phase === "room" || s.phase === "verdict")) {
      const it = caseOf(s, table.seats);
      v.trial = {
        who: trial.who,
        by: trial.by,
        in: Object.keys(trial.votes),
        ...(s.phase === "room" && me !== null && jurors(s).includes(me)
          ? { ask: { question: caseQuestion(it), choices: caseChoices(it), ...(trial.votes[me] !== undefined ? { picked: trial.votes[me] } : {}) } }
          : {}),
        ...(trial.kept !== null ? { kept: trial.kept } : {}),
      };
    }
    return v;
  },

  step: (s) => (s.phase === "report" || s.phase === "fill" || s.phase === "lock" ? `said:${s.n}` : `${s.phase}:${s.n}`),

  waiting: (s) => (s.phase === "report" || s.phase === "fill" ? missing(s) : s.phase === "room" ? undecided(s) : []),

  scores: (s) => s.scores,

  results(s, seats) {
    if (s.phase !== "over") return null;
    return standings(s.scores, seats);
  },

  /**
   * Computers can't shout, so none are ever seated (no `fillTo`). This plays
   * the shared tests: mostly a name from the list, now and then a noise.
   */
  bot(view, me, rng) {
    if (view.trial?.ask) return view.trial.ask.picked === undefined ? { type: "vote", heard: rng() < 0.5 } : null;
    if (view.ask?.seat !== me || view.ask.picked !== undefined || view.phase === "lock") return null;
    const real = view.ask.choices.filter((c) => c.say !== NOISE);
    if (view.card?.kind === "open" && rng() < 0.7) return { type: "said", say: MINE };
    return { type: "said", say: real.length && rng() < 0.93 ? pickOne(real, rng).say : NOISE };
  },
});
