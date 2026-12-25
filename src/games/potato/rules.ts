/**
 * Potato Beats Remote. Everybody fetches three things from around the house.
 * Six times the TV names a contest, everybody raises one thing at the same
 * moment, and then the things really compete on the living room floor.
 *
 * One contest goes: think, raise, back, do, result, name, plaque. The room does
 * the work and the phones only answer "who?": who will win, and, while it is
 * still going on, who did. A contest is over when enough phones have said so.
 * After every question comes "lock": one second in which nothing can be changed
 * on screen any more but taps that were already on their way still count, which
 * is why it shares its step() with the question before it.
 *
 * Two contests bend the rule. In the fifth everybody picks for the next person
 * in line, who has to perform with it. In the last one everybody raises all
 * they have left, hears what it is for, and keeps one.
 *
 * Nobody tells the server what is lying on the rug. It counts wins and trusts
 * the family with the rest, so nothing can get out of step.
 */

import { z } from "zod";
import { pickOne, randInt, shuffle } from "@/game/rng";
import { cleanLine } from "@/game/text";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { pay, present, standings, zeros, type Scores } from "@/party/rules";
import { contest, NOTES, type Contest } from "./content";
import { drawContests } from "./draw";
import {
  AGAIN_SECONDS, BACK_SECONDS, BRIEF, callTimes, DASH_SECONDS, doSeconds, judge, JUDGE_SECONDS, juryOf, KNOWN, LAST_VOTES_SECONDS, LOCK_SECONDS,
  makeSides, NAME_SECONDS, outsiders, PAIRS_FROM, PLAQUE, RAISE, RAISE_SWAP, resultTimes, REVEAL, ring, ROUNDS, SETTLE_SECONDS, sideOf,
  SIT_SECONDS, SWAP, thinkSeconds, timesOf, voteAfter, votesNeeded, type Outcome, type Side,
} from "./engine";
import { KINDS, NAME_MAX, pictureOf, type Kind, type Picture } from "./museum";
import { againLine, ALL_IN_LINE, CALLING_LINE, dashLine, gossipLine, headline, LOCKED_LINE, nameLine, ownerLine, resultLine, thinkLine, whole, wonLine, type Talk } from "./words";

type Question = "back" | "do" | "judge" | "name";

/** One thing in the museum. */
export interface Piece {
  round: number;
  /** The contest it won. */
  won: string;
  /** Whose it is. */
  side: PlayerId;
  /** Who won with it: the same side, except in the swap. */
  by: PlayerId;
  kind: Kind;
  name: string;
  picture: Picture;
  /** The curator's remark. */
  note: string;
}

export interface State {
  phase: "brief" | "dash" | "think" | "raise" | "reveal" | Question | "lock" | "result" | "plaque" | "over";
  /** What "lock" came after. */
  from: Question;
  /** 1 to 6; 0 until everybody has sat down. */
  round: number;
  /** All six, by id. Only the first four are public before their turn. */
  row: string[];
  sides: Side[];
  /** Everybody who hasn't left. */
  here: PlayerId[];
  /** At most this many things left, per side. */
  left: Record<PlayerId, number>;
  /** Back from the dash. */
  home: PlayerId[];
  /** The sides in this contest, in the order of play. On every screen they are in the order of their seats. */
  lineup: PlayerId[];
  /** In the swap: who picks for each side. Empty in every other contest. */
  givers: Record<PlayerId, PlayerId>;
  /** Those who can win it now: the whole line-up, or the ones who are level. */
  among: PlayerId[];
  /** The contest is being repeated because of a tie. */
  rematch: boolean;
  backs: Record<PlayerId, PlayerId>;
  votes: Record<PlayerId, PlayerId>;
  /** Phones that did anything at all in this contest. */
  tapped: PlayerId[];
  /** "do" is still on its own clock. The calls and the opening of the vote go by that one, and not by the short clocks that may follow. */
  playing: boolean;
  /** More than half have voted, and the rest are being hurried along. */
  calling: boolean;
  /** Everybody has answered, and the short clock has started. */
  settling: boolean;
  outcome: Outcome | null;
  shelf: Piece[];
  /** How often each person voted for a side that then didn't win. */
  wrong: Record<PlayerId, Record<PlayerId, number>>;
  /** Picks one of several ways to say the same thing. */
  mood: number;
  scores: Scores;
}

export type Move =
  | { type: "home" }
  | { type: "back"; on: string }
  | { type: "won"; on: string }
  | { type: "name"; kind: Kind; text?: string };

export type Card = Pick<Contest, "id" | "family" | "title" | "how" | "needs" | "turns" | "silly">;

export interface View {
  /** "lock" is never sent as such: `locked` says that the question in `phase` is closed. */
  phase: Exclude<State["phase"], "lock">;
  locked: boolean;
  round: number;
  rounds: number;
  /** 2 in the last contest. */
  times: 1 | 2;
  /** The one line of text on the TV. Empty where the show itself has the words (brief, raise, reveal, plaque, and most of do). */
  line: string;
  /** What the phones are asking right now, or empty. */
  question: string;
  /** All six places. Null is a surprise. */
  row: (Card | null)[];
  /** The one being played; null before the first and while the last one is still a secret. */
  contest: Card | null;
  /** How many things everybody fetches. */
  things: number;
  sides: Side[];
  left: Record<PlayerId, number>;
  lineup: PlayerId[];
  /** The swap: who picks for each side in the line-up. Null in every other contest. */
  givers: Record<PlayerId, PlayerId> | null;
  among: PlayerId[];
  rematch: boolean;
  /** Who is asked in the open question. */
  jury: PlayerId[];
  /** Who has answered it (or come back from the dash). */
  in: PlayerId[];
  /** "do": the phones offer the vote once the playhead has passed this. 0 when a shorter clock has taken over. */
  opens: number;
  /** "do": what the TV asks for on top, and when, in seconds on the playhead. Empty when a shorter clock has taken over. */
  calls: { at: number; say: string }[];
  /** Who backed whom, from the moment nobody can change it. */
  backs: Record<PlayerId, PlayerId> | null;
  outcome: Outcome | null;
  /** The museum so far, this contest's piece included as soon as it hangs. */
  shelf: (Piece & { title: string; owner: string })[];
  /** Once it is over: a remark about somebody's voting, or null. */
  gossip: string | null;
  scores: Scores;
  /** On my own phone only. */
  mine?: {
    side: PlayerId;
    /** Whom I may tap now. Empty: no question for me. */
    can: PlayerId[];
    back: PlayerId | null;
    vote: PlayerId | null;
    /** In the swap: the side I pick an object for. */
    picksFor: PlayerId | null;
    /** I have won, and the museum wants to know what this is. */
    naming: boolean;
    /** Points my side only gets by naming it, because none of us has tapped anything else in this contest. Usually 0. */
    claim: number;
  };
}

const things = (table: Pick<Table, "options">) => (table.options.things === 4 ? 4 : 3);
const card = ({ id, family, title, how, needs, turns, silly }: Contest): Card => ({ id, family, title, how, ...(needs && { needs }), ...(turns && { turns }), ...(silly && { silly }) });
const asking = (s: State) => (s.phase === "lock" ? s.from : s.phase);
const current = (s: State): Contest => contest(s.row[s.round - 1]);
/** The last thing is raised before anybody knows what for. */
const secret = (s: State) => s.round === ROUNDS && (s.phase === "think" || s.phase === "raise");
const swapping = (s: State) => Object.keys(s.givers).length > 0;
/** Somebody of this side is still here. */
const inhabited = (s: State, id: PlayerId) => !!s.sides.find((x) => x.id === id)?.who.some((p) => s.here.includes(p));
/** Points per side. Two who share a pile win together, but each of them backs alone. */
const standing = (s: State): Record<PlayerId, number> => Object.fromEntries(s.sides.map((x) => [x.id, Math.max(0, ...x.who.map((p) => s.scores[p] ?? 0))]));

/** The sides this person may tap in the open question. */
function choices(s: State, me: PlayerId): PlayerId[] {
  const q = asking(s);
  if (q === "back") return s.lineup;
  if ((q !== "do" && q !== "judge") || !juryOf(s.here, s.sides, s.among, s.rematch).includes(me)) return [];
  const own = sideOf(s.sides, me)?.id;
  return current(s).silly || s.rematch ? s.among.filter((id) => id !== own) : s.among;
}

/** Everybody who has something to answer now. */
function asked(s: State): PlayerId[] {
  const q = asking(s);
  if (q === "dash") return s.here;
  if (q === "name") return s.here.filter((id) => sideOf(s.sides, id)?.id === s.outcome?.top[0]);
  return s.here.filter((id) => choices(s, id).length > 0);
}

function missing(s: State): PlayerId[] {
  if (s.phase === "lock") return [];
  const done = s.phase === "dash" ? s.home : Object.keys(s.phase === "back" ? s.backs : s.phase === "name" ? {} : s.votes);
  return asked(s).filter((id) => !done.includes(id));
}

/* ------------------------------------------------------------------ */
/* Turning the pages                                                   */
/* ------------------------------------------------------------------ */

function openRound(s: State, table: Table): State {
  if (s.round >= ROUNDS) {
    s.phase = "over";
    return s;
  }
  s.round++;
  s.phase = "think";
  const seated = s.sides.map((x) => x.id).filter((id) => inhabited(s, id));
  // In the swap everybody picks for whoever stands beside them.
  s.lineup = s.round === SWAP ? seated : shuffle(seated, table.rng);
  s.givers = s.round === SWAP ? ring(s.lineup) : {};
  s.among = s.lineup;
  s.rematch = false;
  s.backs = {};
  s.votes = {};
  s.tapped = [];
  s.outcome = null;
  s.mood = randInt(table.rng, 12);
  if (s.round > KNOWN && s.round < ROUNDS) table.markSeen([s.row[s.round - 1]]);
  table.timer(thinkSeconds(s.round, !!current(s).needs && !secret(s)));
  return s;
}

/** Everybody is listening to an object, so the TV mustn't tick. */
const hush = (s: State): boolean => s.phase === "do" && current(s).family === "sound";

function ask(s: State, table: Table, what: Question, seconds: number): State {
  s.phase = what;
  s.playing = what === "do";
  s.settling = false;
  s.calling = false;
  table.timer(seconds, { quiet: hush(s) });
  return s;
}

/** To the floor. The votes are cast while everybody is still down there. */
function perform(s: State, table: Table): State {
  s.votes = {};
  return checkAll(ask(s, table, "do", doSeconds(!!current(s).turns, s.among.length, s.rematch)), table);
}

function lock(s: State, table: Table): State {
  s.from = s.phase as Question;
  s.phase = "lock";
  table.timer(LOCK_SECONDS, { steady: true });
  return s;
}

/** Works out the whole result once. The TV only plays it. */
function settle(s: State, table: Table): State {
  s.phase = "result";
  s.outcome = judge({
    // Whoever has left wins nothing any more, whatever their partner still does.
    sides: s.sides.filter((x) => s.lineup.includes(x.id)).map((x) => ({ ...x, who: x.who.filter((id) => s.here.includes(id)) })),
    among: s.among,
    jury: juryOf(s.here, s.sides, s.among, s.rematch),
    backs: s.backs,
    votes: s.votes,
    tapped: s.tapped,
    rematch: s.rematch,
    times: timesOf(s.round),
    standing: standing(s),
  });
  table.timer(resultTimes(s.outcome).end, { steady: true });
  return s;
}

/** The side whose object this is: in the swap, not the one that won with it. */
const ownerOf = (s: State, winner: PlayerId): PlayerId => s.givers[winner] ?? winner;

function afterResult(s: State, table: Table): State {
  const o = s.outcome;
  if (!o || o.kind === "void") return openRound(s, table);
  if (o.kind === "tie") {
    s.rematch = true;
    s.lineup = s.lineup.filter((id) => inhabited(s, id));
    s.among = s.lineup.filter((id) => o.top.includes(id));
    return perform(s, table);
  }
  // Taste can't be wrong, and neither can a vote that was level to the end.
  if (o.kind === "win" && !o.behind && !current(s).silly) {
    for (const { by, on } of o.ballots) {
      if (on === o.top[0]) continue;
      s.wrong[by] ??= {};
      s.wrong[by][on] = (s.wrong[by][on] ?? 0) + 1;
    }
  }
  pay(s.scores, o.points);
  // Nothing between them: nobody's thing retires, so there is nothing to hang.
  if (o.kind === "split") return openRound(s, table);
  const owner = ownerOf(s, o.top[0]);
  s.left[owner] = Math.max(0, (s.left[owner] ?? 0) - 1);
  return inhabited(s, o.top[0]) ? ask(s, table, "name", NAME_SECONDS) : hang(s, table, "secret", "");
}

function hang(s: State, table: Table, kind: Kind, text: string): State {
  const typed = cleanLine(text, NAME_MAX);
  const picture = pictureOf(kind, typed);
  const notes = NOTES[picture === "potato" || picture === "remote" ? picture : kind];
  const fresh = notes.filter((n) => !s.shelf.some((p) => p.note === n));
  const by = s.outcome!.top[0];
  s.shelf.push({
    round: s.round,
    won: s.row[s.round - 1],
    side: ownerOf(s, by),
    by,
    kind,
    name: typed || KINDS.find((k) => k.id === kind)!.unnamed,
    picture,
    note: pickOne(fresh.length ? fresh : notes, table.rng),
  });
  s.phase = "plaque";
  table.timer(PLAQUE.end, { steady: true });
  return s;
}

/**
 * Whoever the question was waiting for may just have answered, or left. The
 * clocks go by how many have answered and never by what, because everybody can
 * read a clock.
 */
function checkAll(s: State, table: Table): State {
  if (s.settling || !["dash", "back", "do", "judge"].includes(s.phase) || !s.here.length) return s;
  const open = missing(s).length;
  if (!open) {
    s.playing = false;
    s.settling = true;
    table.timer(s.phase === "dash" ? SIT_SECONDS : SETTLE_SECONDS);
  } else if ((s.phase === "do" || s.phase === "judge") && !s.calling && open * 2 < asked(s).length) {
    s.playing = false;
    s.calling = true;
    table.timer(LAST_VOTES_SECONDS, { quiet: hush(s) });
  }
  return s;
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("home") }),
    z.object({ type: z.literal("back"), on: z.string().max(12) }),
    z.object({ type: z.literal("won"), on: z.string().max(12) }),
    z.object({ type: z.literal("name"), kind: z.enum(KINDS.map((k) => k.id) as [Kind, ...Kind[]]), text: z.string().max(60).optional() }),
  ]),

  start(table) {
    const sides = makeSides(table.seats.map((x) => x.id), table.rng);
    const row = drawContests(table.rng, table.seen, sides.length);
    table.markSeen(row.slice(0, KNOWN));
    table.timer(BRIEF.end, { steady: true });
    return {
      phase: "brief",
      from: "back",
      round: 0,
      row,
      sides,
      here: present(table.seats),
      left: Object.fromEntries(sides.map((x) => [x.id, things(table)])),
      home: [],
      lineup: sides.map((x) => x.id),
      givers: {},
      among: [],
      rematch: false,
      backs: {},
      votes: {},
      tapped: [],
      playing: false,
      calling: false,
      settling: false,
      outcome: null,
      shelf: [],
      wrong: {},
      mood: 0,
      scores: zeros(table.seats),
    };
  },

  move(s, me, move, table) {
    const q = asking(s);
    if (move.type === "home") {
      if (q !== "dash") return refuse("The dash is over. Stay where you are.");
      if (!s.home.includes(me)) s.home.push(me);
      return checkAll(s, table);
    }
    if (move.type === "name") {
      if (q !== "name" || !s.outcome || sideOf(s.sides, me)?.id !== s.outcome.top[0]) return refuse("The museum isn't asking you. Yet.");
      // They missed the questions but not the contest, and now they are here.
      pay(s.scores, Object.fromEntries(s.outcome.asleep.map((id) => [id, s.outcome!.claim])));
      return hang(s, table, move.kind, move.text ?? "");
    }
    if (move.type === "back" ? q !== "back" : q !== "do" && q !== "judge") return refuse("Not now. Eyes on the floor.");
    if (!choices(s, me).includes(move.on)) return refuse(sideOf(s.sides, me)?.id === move.on ? "Not yourself this time." : "You can't pick that one.");
    (move.type === "back" ? s.backs : s.votes)[me] = move.on;
    if (!s.tapped.includes(me)) s.tapped.push(me);
    return checkAll(s, table);
  },

  timeout(s, table) {
    switch (s.phase) {
      case "brief":
        s.phase = "dash";
        table.timer(DASH_SECONDS);
        return checkAll(s, table);
      case "dash":
        s.settling = false;
        return openRound(s, table);
      case "plaque":
        return openRound(s, table);
      case "think":
        s.phase = "raise";
        table.timer((swapping(s) ? RAISE_SWAP : RAISE).end, { steady: true });
        return s;
      case "raise":
        if (s.round < ROUNDS) return ask(s, table, "back", BACK_SECONDS);
        s.phase = "reveal";
        table.markSeen([s.row[s.round - 1]]);
        table.timer(REVEAL.end, { steady: true });
        return s;
      case "reveal":
        return ask(s, table, "back", BACK_SECONDS);
      case "back":
      case "do":
      case "judge":
      case "name":
        return lock(s, table);
      case "lock":
        if (s.from === "back") return perform(s, table);
        // Everybody was too busy to vote: ask once more, with nothing else going on.
        if (s.from === "do" && Object.keys(s.votes).length < Math.min(votesNeeded(s.rematch), asked(s).length)) return ask(s, table, "judge", JUDGE_SECONDS);
        if (s.from === "do" || s.from === "judge") return settle(s, table);
        return hang(s, table, "secret", "");
      case "result":
        return afterResult(s, table);
      case "over":
        return s;
    }
  },

  roster(s, table) {
    s.here = present(table.seats);
    for (const { id } of table.seats) {
      if (sideOf(s.sides, id)) continue;
      s.scores[id] ??= 0;
      const alive = s.sides.filter((x) => inhabited(s, x.id));
      const crew = (x: Side) => x.who.filter((p) => s.here.includes(p)).length;
      const smallest = [...alive].sort((a, b) => crew(a) - crew(b))[0];
      if (alive.length < PAIRS_FROM - 1 || !smallest) {
        s.sides.push({ id, who: [id] });
        // Until the dash is over they can still run. After that they play what they are wearing.
        s.left[id] = s.phase === "brief" || s.phase === "dash" ? things(table) : 0;
      } else smallest.who.push(id);
    }
    if (["think", "raise", "reveal", "back", "do", "judge", "lock"].includes(s.phase) && s.round > 0) {
      // A thing without an owner can't win any more, and whoever was for it may choose again.
      s.among = s.among.filter((id) => inhabited(s, id));
      s.lineup = s.lineup.filter((id) => inhabited(s, id));
      if (s.phase === "think" && swapping(s)) s.givers = ring(s.lineup);
      let again = false;
      const open = asking(s) === "back" ? s.backs : s.votes;
      for (const [by, on] of Object.entries(open)) {
        if (inhabited(s, on) && s.here.includes(by)) continue;
        delete open[by];
        again ||= s.here.includes(by);
      }
      if (again && s.phase !== "lock" && (s.settling || s.calling)) {
        s.playing = false;
        s.settling = false;
        s.calling = false;
        table.timer(AGAIN_SECONDS);
      }
    }
    if (s.phase === "name" && !missing(s).length) return hang(s, table, "secret", "");
    return checkAll(s, table);
  },

  /** After a pause the count starts at three again: everybody has put their hands down. */
  rewind: (s, { clock }) => (s.phase === "raise" && clock && clock.elapsed < RAISE.up ? clock.elapsed : 0),

  view(s, me, table) {
    const c = s.round > 0 && !secret(s) ? current(s) : null;
    const phase = asking(s) as View["phase"];
    const t: Talk = { seats: whole(table.seats), sides: s.sides, mood: s.mood };
    // After a tie: the ones who weren't in it, if there are any.
    const judges = s.rematch ? outsiders(s.here, s.sides, s.among) : [];
    const question = phase === "back" ? "Who do you back?" : phase === "do" || phase === "judge" ? wonLine(t, judges, s.rematch, !!c?.silly) : "";
    const line =
      s.phase === "lock" ? LOCKED_LINE[s.from]
      : phase === "dash" ? dashLine(t, things(table), missing(s))
      : phase === "think" ? thinkLine(s.round, swapping(s))
      : phase === "back" ? `Look around. ${question}`
      : phase === "do" ? (s.settling ? ALL_IN_LINE : s.calling ? CALLING_LINE : s.rematch ? againLine(t, s.among, judges) : "")
      : phase === "judge" ? `Time's up. ${question}`
      : phase === "result" && s.outcome && c ? resultLine(t, s.outcome, c, s.givers[s.outcome.top[0]] ?? null)
      : phase === "name" && s.outcome ? nameLine(t, s.outcome.top[0], ownerOf(s, s.outcome.top[0]))
      : "";
    const answered = phase === "dash" ? s.home : phase === "back" ? Object.keys(s.backs) : phase === "do" || phase === "judge" ? Object.keys(s.votes) : [];
    const side = me ? sideOf(s.sides, me)?.id : undefined;
    return {
      phase,
      locked: s.phase === "lock",
      round: s.round,
      rounds: ROUNDS,
      times: timesOf(s.round),
      line,
      question,
      row: s.row.map((id, i) => (i < KNOWN || i + 1 < s.round || (i + 1 === s.round && !secret(s)) ? card(contest(id)) : null)),
      contest: c && card(c),
      things: things(table),
      sides: s.sides,
      left: s.left,
      lineup: s.lineup,
      givers: swapping(s) ? s.givers : null,
      among: s.among,
      rematch: s.rematch,
      jury: question ? asked(s) : [],
      in: answered,
      opens: s.phase === "do" && s.playing ? voteAfter(!!c?.turns, s.among.length) : 0,
      calls: s.phase === "do" && s.playing && c?.calls ? callTimes(s.rematch).map((at, i) => ({ at, say: c.calls![i] })) : [],
      backs: ["do", "judge", "result", "name", "plaque"].includes(phase) ? s.backs : null,
      outcome: ["result", "name", "plaque", "over"].includes(phase) ? s.outcome : null,
      shelf: s.shelf.map((p) => ({ ...p, title: contest(p.won).title, owner: ownerLine(t, p.side) })),
      gossip: s.phase === "over" ? gossipLine(t, s.wrong) : null,
      scores: s.scores,
      ...(me && side
        ? {
            mine: {
              side,
              can: choices(s, me),
              back: s.backs[me] ?? null,
              vote: phase === "do" || phase === "judge" ? (s.votes[me] ?? null) : null,
              picksFor: Object.keys(s.givers).find((id) => s.givers[id] === side) ?? null,
              naming: phase === "name" && side === s.outcome?.top[0],
              claim: phase === "name" && s.outcome?.asleep.includes(me) ? s.outcome.claim : 0,
            },
          }
        : {}),
    };
  },

  step(s) {
    if (s.phase === "brief" || s.phase === "dash" || s.phase === "over") return s.phase;
    return `${asking(s)}:${s.round}${s.rematch ? ":again" : ""}`;
  },

  waiting: (s) => (["dash", "back", "do", "judge", "name"].includes(s.phase) ? missing(s) : []),

  scores: (s) => s.scores,

  results(s, seats) {
    if (s.phase !== "over") return null;
    const { places } = standings(s.scores, seats);
    const top = places.filter((p) => p.place === 1).map((p) => p.id);
    const best = s.scores[top[0]] ?? 0;
    if (best <= 0) return standings(s.scores, seats, "Nobody scored. The museum is very quiet.");
    // By the face on the frame: in the swap that is whoever won with it.
    const pieces = s.shelf.filter((p) => sideOf(s.sides, top[0])?.id === p.by).length;
    return standings(s.scores, seats, headline(top, best, pieces, seats));
  },

  /** Only for the shared tests: a computer has no hands. Most of them agree about what happened, as most families do. */
  bot(view, me, rng) {
    const { mine } = view;
    if (!mine) return null;
    if (view.phase === "dash") return view.in.includes(me) ? null : { type: "home" };
    if (view.phase === "name") return mine.naming ? { type: "name", kind: pickOne(KINDS, rng).id, ...(rng() < 0.7 ? { text: pickOne(["Potato", "Remote", "Colander", "Left sock", "Tape"], rng) } : {}) } : null;
    if (view.in.includes(me) || !mine.can.length) return null;
    // Something everybody in the room could have seen: the same for all, different every contest.
    const looks = (id: string, salt: string) => [...`${id}${salt}${view.contest?.id}${view.rematch}`].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7);
    const best = (salt: string) => [...mine.can].sort((a, b) => looks(b, salt) - looks(a, salt))[0];
    if (view.phase === "back") return { type: "back", on: rng() < 0.3 && mine.can.includes(mine.side) ? mine.side : rng() < 0.5 ? best("before") : pickOne(mine.can, rng) };
    return { type: "won", on: rng() < 0.85 ? best("after") : pickOne(mine.can, rng) };
  },
});
