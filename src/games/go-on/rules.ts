/**
 * Please, Go On. One person talks for as long as their thumb is down, with
 * their back to the TV. The couch has chosen the subject, has secretly bet on
 * the seconds, and may now only ask questions (to keep them going) or pay
 * compliments (to make them finish).
 *
 * A turn goes: pick, bet, stage, talk, reveal.
 *
 * - "pick" and "bet" end with a locked moment in which nothing can be changed
 *   on screen any more but taps that were on their way still count.
 * - "stage" (thumb not down yet) and "talk" share one step(), so that the
 *   talker's phone keeps the same pad under the thumb and a thumb that comes
 *   up again straight away is never turned away as out of date.
 * - The talk is a timeline. The phone stamps its own thumb, down and up. At
 *   some second between 35 and 60 the hook comes and ends it. The clock runs
 *   BREATH seconds longer for a thumb that went up just in time. That is the
 *   "lock" of the talk.
 *
 * The talker holds the only phone that could give the bets away, so their view
 * never has them, nor the hook, nor who thinks it's time to end it. The
 * running clock goes to every phone, so it mustn't show when the hook comes
 * either: see goOn().
 */

import { z } from "zod";
import { pickOne, shuffle } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Seat, type Table } from "@/hub/contract";
import { clamp, fairTime, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { bot } from "./bot";
import { textOf } from "./content";
import { drawDeck, type Deck } from "./deck";
import {
  AGAIN_SECONDS,
  AROUND,
  BEAT_SECONDS,
  betSeconds,
  BREAK,
  BREATH,
  COUCH_AFTER,
  couchNeeds,
  drawHook,
  firstStretch,
  HOOK_STEP,
  LAST_FEW_FROM,
  LAST_FEW_SECONDS,
  lastFew,
  leaderFirst,
  LIMIT,
  LOCK_SECONDS,
  outcome,
  pickSeconds,
  revealTimes,
  roomFor,
  roundsFor,
  stageSeconds,
  TRIES,
  type End,
  type Outcome,
} from "./engine";
import { betLine, breakLine, LOCKED_LINE, LOST_LINE, pickLine, stageLine, verdictLine } from "./words";

/** More than one game can use. Should somebody leave and come back all evening, they come round again. */
const SUBJECTS_A_SHELF = 20;
/** Somebody who says "it's over" has said so for this long. */
const STOP_LASTS = 10;
/** In a crowd that talks only once, the second half of the evening begins after this many talks. */
const CROWD_LATER = 4;
/** A clock that runs out is noticed this soon, in seconds, also if a phone has to do it for the TV. Anything longer was a pause. */
const NOTICED = 1.5;

/** A subject, and who it is about if it is about somebody. */
interface Ref {
  id: string;
  who?: PlayerId;
}

export interface State {
  phase: "pick" | "bet" | "stage" | "talk" | "reveal" | "break" | "over";
  /** The last moment of pick, bet and stage. */
  locked: boolean;
  /** Nearly everybody has answered, and the clock has been cut short. */
  hurried: boolean;
  /** Goes up with every talker, from 0. */
  turn: number;
  round: 1 | 2;
  rounds: 1 | 2;
  /** No talk yet in this round. */
  opens: boolean;
  /** This is the last word: double. */
  last: boolean;
  talker: PlayerId;
  /** Who else still talks this round, in no promised order. Whoever has left keeps their place, in case they come back. */
  queue: PlayerId[];
  /** Who was let off talking again, just now. */
  excused: PlayerId[];
  /** Who has asked to watch one first. Once each. */
  passed: PlayerId[];
  /** Who has done so just now. */
  handed: PlayerId | null;
  /** Somebody has had the last word. */
  hadLast: boolean;
  deck: Deck;
  /** How often each person was among the three subjects. */
  about: Record<PlayerId, number>;
  offer: Ref[];
  picks: Record<PlayerId, number>;
  subject: Ref | null;
  /** Who is to blame for the subject. */
  by: PlayerId[];
  bets: Record<PlayerId, number>;
  /** Whose bet on the talker before this one was a good one. */
  knew: PlayerId[];
  /** Stage: seconds since it opened, not counting the clock that is running now. */
  waited: number;
  /** Taps instead of talks, this turn. */
  taps: number;
  /** Talk: seconds the thumb had been down when the running clock started, and when that was. */
  lead: number;
  since: number;
  /** The second at which the hook comes. Never for the talker. */
  hook: number;
  /** Who said that it's over, and at which second. */
  stops: Record<PlayerId, number>;
  result: Outcome | null;
  log: { talker: PlayerId; subject: Ref; seconds: number; end: End }[];
  gone: PlayerId[];
  scores: Scores;
}

export type Move =
  | { type: "pick"; n: number }
  | { type: "bet"; n: number }
  /** Thumb down. `at` is the playhead at that moment. */
  | { type: "down"; at: number }
  /** Thumb up, and it stayed up. `at` is how many seconds it had been down. */
  | { type: "up"; at: number }
  /** The couch: there is nothing more to hear. */
  | { type: "over" }
  /** The talker: somebody else first. */
  | { type: "pass" };

export interface View {
  phase: State["phase"];
  /** Too late to change anything, the TV is about to move on. */
  locked: boolean;
  turn: number;
  /** The second half of the evening: subjects about each other, one more line on the sign. */
  later: boolean;
  /** The last word. Everything counts double. */
  last: boolean;
  talker: PlayerId;
  /** THE line for the TV. Empty while somebody talks, unless their phone is gone. */
  line: string;
  /** From "bet" on. `about` is the person the subject is about, `by` is who chose it. */
  subject: { text: string; about: PlayerId | null; by: PlayerId[] } | null;
  /** Who has answered the open question. */
  in: PlayerId[];
  /** Stage: how often they have tapped instead of held. From 1 on it is another try. */
  taps: number;
  /** Talk: seconds spoken = playhead + lead. Both change whenever the clock starts again. */
  lead: number | null;
  /** Talk: the second at which the hook has reached the talker. Only for the TV. */
  hook: number | null;
  /** Talk: who says it's over, and how many it takes. Not for the talker. */
  stopped: { who: PlayerId[]; need: number } | null;
  /** Reveal. */
  result: Outcome | null;
  /** Break: who talks again, and who is let off. */
  encore: PlayerId[];
  excused: PlayerId[];
  /** Every talk so far. */
  log: { talker: PlayerId; text: string; seconds: number; end: End }[];
  scores: Scores;
  /** Only on my own phone. */
  mine?: {
    talking: boolean;
    /** Pick: I'm up, and may ask for somebody else to go first. */
    pass: boolean;
    /** Pick: the three subjects. */
    offer: string[] | null;
    pick: number | null;
    bet: number | null;
    /** I said that it's over. */
    stopped: boolean;
  };
}

/* ------------------------------------------------------------------ */
/* The turn                                                            */
/* ------------------------------------------------------------------ */

const couchOf = (s: State, table: Table): PlayerId[] => present(table.seats).filter((id) => id !== s.talker);
const spent = (s: State): number => s.log.reduce((sum, l) => sum + l.seconds + AROUND, 0);
const first = (s: State): boolean => s.log.length === 0;
const later = (s: State): boolean => s.round === 2 || (s.rounds === 1 && s.log.length >= CROWD_LATER);

/** Takes the top one and puts it back at the bottom, so that there is always another. */
function draw(pile: string[]): string {
  const id = pile.shift()!;
  pile.push(id);
  return id;
}

/** Three subjects of three kinds. Later on, one of them is about somebody on the couch. */
function deal(s: State, table: Table): Ref[] {
  const shelves = shuffle(["complain", "explain", "wonder"] as const, table.rng);
  const couch = couchOf(s, table);
  const personal = later(s) && table.options.about !== false && couch.length > 0;
  const refs: Ref[] = (personal ? shelves.slice(1) : shelves).map((shelf) => ({ id: draw(s.deck[shelf]) }));
  if (personal) {
    // Everybody gets their share of the attention.
    const times = (id: PlayerId) => s.about[id] ?? 0;
    const least = Math.min(...couch.map(times));
    const who = pickOne(
      couch.filter((id) => times(id) === least),
      table.rng,
    );
    s.about[who] = least + 1;
    refs.push({ id: draw(s.deck.person), who });
  }
  return shuffle(refs, table.rng);
}

/** Whoever would rather watch first talks at the end of round one. In a crowd the end is the last word, which can't be had by asking. */
function inOrder(s: State, waiting: PlayerId[]): PlayerId[] {
  if (s.round === 2) return waiting;
  const shy = waiting.filter((id) => s.passed.includes(id));
  const bold = waiting.filter((id) => !s.passed.includes(id));
  return s.rounds === 2 ? [...bold, ...shy] : [...bold.slice(0, -1), ...shy, ...bold.slice(-1)];
}

/** Whether the talker may still send somebody else up first. */
function mayPass(s: State): boolean {
  if (s.phase !== "pick" || s.locked || s.round === 2 || s.passed.includes(s.talker)) return false;
  const bold = s.queue.filter((id) => !s.passed.includes(id) && !s.gone.includes(id)).length;
  return bold > (s.rounds === 2 ? 0 : 1);
}

/** The next person gets up, or the round is over. `handed` has just asked to go later. */
function open(s: State, table: Table, handed: PlayerId | null = null): State {
  const here = present(table.seats);
  const byScore = (ids: PlayerId[]) =>
    leaderFirst(
      ids.filter((id) => here.includes(id)),
      s.scores,
      table.rng,
    );
  // Nobody talks after the last word, also if somebody has come back who still had a turn.
  let waiting = s.hadLast ? [] : inOrder(s, byScore(s.queue));
  // Whoever was to have the last word has left. Then it goes to whoever is behind now.
  if (!waiting.length && s.round === s.rounds && !s.hadLast && here.length > 1) waiting = byScore(here).slice(-1);
  // A long evening costs the leaders their second talk, never the last place its last word.
  const keep = s.round === 1 ? waiting.length : roomFor(waiting.length, spent(s));
  s.excused = waiting.slice(0, waiting.length - keep);
  const [talker, ...queue] = waiting.slice(waiting.length - keep);
  if (talker === undefined) return s.round < s.rounds ? pause(s, table) : over(s);
  s.phase = "pick";
  s.locked = false;
  s.hurried = false;
  s.talker = talker;
  s.queue = [...queue, ...s.queue.filter((id) => !here.includes(id))];
  s.handed = handed;
  s.last = queue.length === 0 && s.round === s.rounds;
  s.offer = deal(s, table);
  s.picks = {};
  s.subject = null;
  s.by = [];
  s.bets = {};
  s.waited = 0;
  s.taps = 0;
  s.lead = 0;
  s.stops = {};
  s.result = null;
  table.timer(pickSeconds(first(s)));
  return s;
}

/** Between the rounds: the standings, and who gets to talk again. */
function pause(s: State, table: Table): State {
  s.phase = "break";
  s.round = 2;
  s.opens = true;
  const all = leaderFirst(present(table.seats), s.scores, table.rng);
  const keep = roomFor(all.length, spent(s));
  s.excused = all.slice(0, all.length - keep);
  s.queue = [...all.slice(all.length - keep), ...s.gone];
  table.timer(BREAK.end, { steady: true });
  return s;
}

function over(s: State): State {
  s.phase = "over";
  s.locked = false;
  s.result = null;
  return s;
}

function lock(s: State, table: Table, seconds = LOCK_SECONDS): State {
  s.locked = true;
  s.waited += table.clock?.elapsed ?? 0;
  table.timer(seconds, { steady: true });
  return s;
}

/** Everybody on the couch has answered: no need to wait for the clock. Nearly everybody: not much longer. */
function hurry(s: State, table: Table): State {
  if (s.locked || (s.phase !== "pick" && s.phase !== "bet")) return s;
  const answers = s.phase === "pick" ? s.picks : s.bets;
  const couch = couchOf(s, table);
  const missing = couch.filter((id) => answers[id] === undefined).length;
  if (couch.length > 0 && missing === 0) return lock(s, table, BEAT_SECONDS);
  // The very first turn takes as long as it takes.
  if (missing <= lastFew(couch.length) && couch.length > 1 && !first(s) && !s.hurried && table.clock) {
    const { elapsed, total } = table.clock;
    const more = Math.max(LAST_FEW_SECONDS, LAST_FEW_FROM[s.phase] - elapsed);
    // Whoever has pressed "+15s" did it for the ones who are missing now. A relaxed pace alone makes no clock twice as long.
    const given = total > 2 * (s.phase === "pick" ? pickSeconds(false) : betSeconds(false));
    if (more < total - elapsed && !given) {
      s.hurried = true;
      table.timer(more);
    }
  }
  return s;
}

function bet(s: State, table: Table): State {
  const votes = s.offer.map((_, n) => Object.keys(s.picks).filter((id) => s.picks[id] === n));
  const most = Math.max(...votes.map((v) => v.length));
  const n = pickOne(
    votes.flatMap((v, i) => (v.length === most ? [i] : [])),
    table.rng,
  );
  s.phase = "bet";
  s.locked = false;
  s.hurried = false;
  s.subject = s.offer[n];
  s.by = votes[n];
  table.markSeen([s.subject.id]);
  table.timer(betSeconds(first(s)));
  return s;
}

function stage(s: State, table: Table, seconds: number): State {
  s.phase = "stage";
  s.locked = false;
  s.waited = 0;
  s.stops = {};
  table.timer(seconds);
  return s;
}

/** Works out everything the TV is about to show. */
function finish(s: State, table: Table, at: number, end: End): State {
  const seconds = end === "silent" ? 0 : clamp(Math.floor(at), 1, LIMIT);
  s.phase = "reveal";
  s.locked = false;
  s.opens = false;
  s.hadLast ||= s.last;
  s.result = outcome({ talker: s.talker, seconds, end, bets: s.bets, couch: couchOf(s, table).length, times: s.last ? 2 : 1 });
  s.log.push({ talker: s.talker, subject: s.subject!, seconds, end });
  table.timer(revealTimes(s.result).end, { steady: true });
  return s;
}

/** Seconds since the thumb went down. */
const spoken = (s: State, clock: { elapsed: number } | null): number => (clock?.elapsed ?? 0) + s.lead;

/**
 * The clock of a talk has run out, but the hook isn't here yet. Every screen
 * can see a clock, so it runs out every few seconds, whether the hook comes
 * or not, and starts again where it was.
 */
function goOn(s: State, table: Table): State {
  const elapsed = table.clock?.elapsed ?? 0;
  const late = (table.now - s.since) / 1000 - elapsed;
  s.lead += elapsed + (late > 0 && late < NOTICED ? late : 0);
  s.since = table.now;
  // To the next of the moments at which it could be over. All of them look the same from outside.
  const wait = (((s.hook + BREATH - s.lead) % HOOK_STEP) + HOOK_STEP) % HOOK_STEP;
  table.timer(wait < 1 ? wait + HOOK_STEP : wait, { steady: true });
  return s;
}

const onTheLine = (s: State, seats: readonly Seat[]): boolean => seats.some((x) => x.id === s.talker && x.connected);

/** Who says that it's over, and how many it takes. Phones that are asleep don't count. */
function votes(s: State, seats: readonly Seat[], t: number): { who: PlayerId[]; need: number } {
  const couch = seats.filter((x) => !x.gone && x.id !== s.talker);
  const who = couch.filter((x) => t - (s.stops[x.id] ?? -Infinity) <= STOP_LASTS).map((x) => x.id);
  return { who, need: couchNeeds(couch.filter((x) => x.connected || who.includes(x.id)).length, onTheLine(s, seats)) };
}

/** Ends the talk if enough of the couch say so. It ended when the first of them noticed. */
function count(s: State, table: Table): State {
  const { who, need } = votes(s, table.seats, spoken(s, table.clock));
  return who.length >= need ? finish(s, table, Math.min(...who.map((id) => s.stops[id])), onTheLine(s, table.seats) ? "couch" : "line") : s;
}

/* ------------------------------------------------------------------ */

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("pick"), n: z.number().int().min(0).max(2) }),
    z.object({ type: z.literal("bet"), n: z.number().int().min(1).max(LIMIT) }),
    z.object({ type: z.literal("down"), at: z.number().min(0).max(900) }),
    // No upper limit: a phone that gets it wrong is put right by fairTime, not turned away with the talk still running.
    z.object({ type: z.literal("up"), at: z.number().min(0) }),
    z.object({ type: z.literal("over") }),
    z.object({ type: z.literal("pass") }),
  ]),

  start(table) {
    return open(
      {
        phase: "pick",
        locked: false,
        hurried: false,
        turn: 0,
        round: 1,
        rounds: roundsFor(table.seats.length),
        opens: true,
        last: false,
        talker: table.seats[0].id,
        queue: table.seats.map((x) => x.id),
        excused: [],
        passed: [],
        handed: null,
        hadLast: false,
        deck: drawDeck(SUBJECTS_A_SHELF, table.rng, table.seen),
        about: {},
        offer: [],
        picks: {},
        subject: null,
        by: [],
        bets: {},
        knew: [],
        waited: 0,
        taps: 0,
        lead: 0,
        since: 0,
        hook: LIMIT,
        stops: {},
        result: null,
        log: [],
        gone: table.seats.filter((x) => x.gone).map((x) => x.id),
        scores: zeros(table.seats),
      },
      table,
    );
  },

  move(s, me, move, table) {
    const talking = me === s.talker;
    if (move.type === "pick") {
      if (s.phase !== "pick") return refuse("The subject is already up.");
      if (talking) return refuse("You don't get to choose. You get to talk.");
      if (move.n >= s.offer.length) return refuse("That one isn't on the list.");
      s.picks[me] = move.n;
      return hurry(s, table);
    }
    if (move.type === "bet") {
      if (s.phase !== "bet") return refuse("Too late, the bets are closed.");
      if (talking) return refuse("No betting on yourself.");
      s.bets[me] = move.n;
      return hurry(s, table);
    }
    if (move.type === "over") {
      if (s.phase !== "talk") return refuse("Nobody is talking right now.");
      if (talking) return refuse("Lift your thumb when you're finished.");
      const t = spoken(s, table.clock);
      if (t < COUCH_AFTER) return refuse("Give them a moment.");
      if (t >= s.hook) return s;
      // Said twice, it still counts from the first time.
      if (!votes(s, table.seats, t).who.includes(me)) s.stops[me] = t;
      return count(s, table);
    }
    if (move.type === "pass") {
      if (!talking || !mayPass(s)) return refuse("Too late for that. It's your turn.");
      s.passed.push(me);
      s.queue.push(me);
      s.turn++;
      return open(s, table, me);
    }

    if (!talking || (s.phase !== "stage" && s.phase !== "talk")) return refuse("It isn't your turn to talk.");
    if (move.type === "down") {
      if (s.phase === "talk") return s;
      // The clock starts here, but the thumb was down a moment earlier.
      s.lead = s.locked ? 0 : clamp((table.clock?.elapsed ?? 0) - move.at, 0, 2);
      s.since = table.now;
      s.hook = drawHook(table.rng);
      s.phase = "talk";
      s.locked = false;
      table.timer(firstStretch(s.hook) - s.lead, { steady: true });
      return s;
    }
    // Thumb up. If "down" never made it here, the phone still knows how long it was, but no longer than there was time for.
    const up = s.phase === "stage" ? Math.min(move.at, s.waited + (table.clock?.elapsed ?? 0)) : fairTime(move.at, spoken(s, table.clock), { ahead: 0.5, behind: 8 });
    if (s.phase === "talk" && up >= s.hook) return finish(s, table, s.hook, "hook");
    if (up >= 1) return finish(s, table, up, "lift");
    if (s.phase === "stage") return s;
    // Shorter than a second was a tap, and a tap is nobody's speech.
    s.taps++;
    return s.taps >= TRIES ? finish(s, table, 0, "silent") : stage(s, table, AGAIN_SECONDS);
  },

  timeout(s, table) {
    if (s.phase === "pick") return s.locked ? bet(s, table) : lock(s, table);
    if (s.phase === "bet") return s.locked ? stage(s, table, stageSeconds(first(s))) : lock(s, table);
    if (s.phase === "stage") return s.locked ? finish(s, table, 0, "silent") : lock(s, table);
    if (s.phase === "talk") {
      const t = spoken(s, table.clock);
      if (t >= s.hook) return finish(s, table, s.hook, "hook");
      // With time left on the clock, this is the host pressing Skip.
      const ranOut = !table.clock || table.clock.total - table.clock.elapsed < 0.5;
      // Pressed in the first second, it was meant for the waiting that is just over. Nobody loses their turn to that.
      if (!ranOut) return t < 1 ? goOn(s, table) : finish(s, table, t, "skip");
      // A phone may have gone quiet since the last of them said that it's over, and then it takes fewer.
      return count(s, table).phase === "talk" ? goOn(s, table) : s;
    }
    if (s.phase === "reveal") {
      pay(s.scores, s.result?.points ?? {});
      s.knew = s.result?.bets.filter((b) => b.how === "close" || b.how === "near").map((b) => b.id) ?? [];
      s.turn++;
      return open(s, table);
    }
    if (s.phase === "break") return open(s, table);
    return s;
  },

  roster(s, table) {
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    for (const { id, gone } of table.seats) {
      s.scores[id] ??= 0;
      const due = s.round === 1 && !s.last && !gone && id !== s.talker && !s.queue.includes(id) && !s.log.some((l) => l.talker === id);
      if (due) s.queue.push(id);
    }
    if (s.gone.includes(s.talker) && ["pick", "bet", "stage", "talk"].includes(s.phase)) {
      // Theirs again, should they come back before the round is over.
      s.queue.push(s.talker);
      s.turn++;
      return open(s, table);
    }
    return s.phase === "talk" ? count(s, table) : hurry(s, table);
  },

  view(s, me, table) {
    const { seats } = table;
    const nameOf = (id?: PlayerId) => seats.find((x) => x.id === id)?.name;
    const words = (r: Ref) => textOf(r.id, nameOf(r.who));
    const talking = me === s.talker && s.phase !== "break" && s.phase !== "over";
    const stopped = s.phase === "talk" ? votes(s, seats, spoken(s, table.clock)) : null;
    const encore = s.phase === "break" ? s.queue.filter((id) => !s.gone.includes(id)) : [];
    const lines: Record<State["phase"], () => string> = {
      pick: () => (s.locked ? LOCKED_LINE[Object.keys(s.picks).length ? "pick" : "nobody"] : pickLine({ seats, talker: s.talker, first: first(s), round: s.round, opens: s.opens, last: s.last, handed: s.handed, excused: s.excused, best: s.knew })),
      bet: () => (s.locked ? LOCKED_LINE.bet : betLine(seats, s.talker)),
      stage: () => stageLine(seats, s.talker, s.taps > 0),
      talk: () => (onTheLine(s, seats) ? "" : LOST_LINE),
      reveal: () => (s.result ? verdictLine(s.result, seats, s.turn) : ""),
      break: () => breakLine(encore.length, encore.length + s.excused.length),
      over: () => "",
    };
    return {
      phase: s.phase,
      locked: s.locked,
      turn: s.turn,
      later: later(s),
      last: s.last,
      talker: s.talker,
      line: lines[s.phase](),
      subject: s.subject && s.phase !== "break" && s.phase !== "over" ? { text: words(s.subject), about: s.subject.who ?? null, by: s.by } : null,
      in: s.phase === "pick" ? Object.keys(s.picks) : s.phase === "bet" ? Object.keys(s.bets) : [],
      taps: s.taps,
      lead: s.phase === "talk" ? s.lead : null,
      hook: s.phase === "talk" && !me ? s.hook : null,
      stopped: talking ? null : stopped,
      result: s.phase === "reveal" ? s.result : null,
      encore,
      excused: s.excused,
      log: s.log.map((l) => ({ talker: l.talker, text: words(l.subject), seconds: l.seconds, end: l.end })),
      scores: s.scores,
      ...(me
        ? {
            mine: {
              talking,
              pass: talking && mayPass(s),
              offer: s.phase === "pick" && !talking ? s.offer.map(words) : null,
              pick: s.picks[me] ?? null,
              bet: s.bets[me] ?? null,
              stopped: !talking && !!stopped?.who.includes(me),
            },
          }
        : {}),
    };
  },

  step(s) {
    if (s.phase === "break" || s.phase === "over") return s.phase;
    return `${s.phase === "stage" ? "talk" : s.phase}:${s.turn}`;
  },

  waiting(s) {
    if (s.phase === "stage" || s.phase === "talk") return [s.talker];
    if (s.locked || (s.phase !== "pick" && s.phase !== "bet")) return [];
    const answers = s.phase === "pick" ? s.picks : s.bets;
    return Object.keys(s.scores).filter((id) => id !== s.talker && !s.gone.includes(id) && answers[id] === undefined);
  },

  scores: (s) => s.scores,

  results: (s, seats) => (s.phase === "over" ? standings(s.scores, seats) : null),

  bot,
});
