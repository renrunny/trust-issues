/**
 * Sad Croissant. Six creatures on every phone, one of them on all phones, and
 * nobody may show theirs: the only way to find it is to say what you see.
 *
 * A round goes: deal (look at yours), hunt (30 seconds of talking and
 * tapping), lock, reveal, and then, if it has no name yet, name and plaque.
 * Five of those, and then the final: 60 seconds, one deal after another, full
 * of the creatures that got a name tonight.
 *
 * "lock" is one second in which screens have stopped offering buttons but
 * taps that were already on their way still count, which is why it shares its
 * step() with the hunt. Naming and the final end with such a second too, and
 * there it is called `closing`.
 *
 * The room waits for everybody who is awake, slow or not. In the final it
 * waits for the last one for six seconds, and then goes on without them: one
 * person, asleep or sly, must not be able to stop the clock for the others.
 */

import { z } from "zod";
import { shuffle, type Rng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Results, type Seat, type Table, type TableInfo } from "@/hub/contract";
import { fairTime, pay, present, standings, zeros, type Scores } from "@/party/rules";
import type { BlobId } from "./blobs";
import { NAME_MAX, SEEDS } from "./content";
import {
  callerOf,
  finder,
  FINAL_CALL,
  FINAL_MATCH,
  finalDeals,
  HAND,
  judge,
  LAST_SECONDS,
  LAST_SPARE,
  museumSays,
  numbered,
  oddOne,
  points,
  revealTimes,
  roundDeal,
  schedule,
  spareHand,
  STUCK_SECONDS,
  tallyTimes,
  PLAQUE,
  type Deal,
  type Kind,
  type Named,
  type Tap,
  type Verdict,
} from "./engine";

export const ROUNDS = 5;
const HUNT_SECONDS = 30;
/** Time to look at your six. The first time, the TV also says what this is about. */
const DEAL_SECONDS = 3.5;
const FIRST_DEAL_SECONDS = 7;
/** Everybody is in: a last chance to change your mind. Long enough to finish the argument. */
export const SETTLE_SECONDS = 4;
/** The same, but somebody's phone has gone dark: long enough for "Gran, your phone" and for Gran to find it. */
export const WAKE_SECONDS = 10;
const LOCK_SECONDS = 1;
/** After a miss, the first five of these are still laughter. */
export const NAME_SECONDS = 14;
/** Time to learn the names, because the phones will not print them, and to read one line about tapping. */
const READY_SECONDS = 7;
export const FINAL_SECONDS = 60;
/** A deal in the final that nobody can agree on goes back in the drawer after this long. */
export const FINAL_DEAL_SECONDS = 15;
/** More than anybody can get through. */
export const FINAL_DEALS = 16;
/** Strangers kept ready for one game. Five rounds use about fifty. */
const DECK = 100;

/** What the TV plays in the reveal, worked out once when the hunt ends. */
export interface Reveal {
  /** In the order in which the frames are filled: whoever disagrees comes last. `on` is how many phones had that blob. */
  frames: { id: PlayerId; blob: BlobId | null; on: number }[];
  answer: BlobId;
  /** Where it sat on the phone of each person in `frames`, 0 to 5. */
  where: Record<PlayerId, number>;
  all: boolean;
  /** Who had it, the earliest first. */
  right: PlayerId[];
  /** Who names it, if it has no name yet, match or no match. On a match they get the extra points too, name or no name. */
  finder: PlayerId | null;
  /** Has something else than all the others (or nothing), right or wrong. The TV asks after them before the verdict. */
  odd: PlayerId | null;
  /** Whole seconds each of them had left, already counted in the points. All zero if it wasn't a match. */
  left: Scores;
  points: Scores;
  /** The name it already had. Without one, somebody names it next: `finder`, or the museum if nobody had it. */
  known: string | null;
}

/** One deal of the final that is over. */
export interface FinalDone {
  blob: BlobId;
  /** False if it went back in the drawer. */
  found: boolean;
  /** Whose turn it was to call. */
  caller: PlayerId | null;
  /** Found without this one, and what they had instead: "Gran had this." Null if everybody was in on it. */
  without: { id: PlayerId; blob: BlobId | null } | null;
}

/** In the final: the one person everybody is waiting for. */
export interface Last {
  id: PlayerId;
  /** "missing": hasn't picked anything. "wrong": has something else than all the others, who are right. */
  why: "missing" | "wrong";
}

export interface State {
  phase: "deal" | "hunt" | "lock" | "reveal" | "name" | "plaque" | "ready" | "final" | "tally" | "over";
  round: number;
  kinds: Kind[];
  opener: PlayerId | null;
  /** Seeds nobody has met yet, best first. */
  deck: number[];
  /** Everything that has been on a phone tonight. */
  met: BlobId[];
  deal: Deal;
  picks: Record<PlayerId, Tap>;
  /** Phones the room isn't waiting for this time (see rest()). One tap and they are back. */
  quiet: PlayerId[];
  /** How many times in a row somebody has not picked anything. */
  misses: Record<PlayerId, number>;
  /** Seconds of this hunt that went by before the running clock was started. */
  base: number;
  /** Everybody is in, and the short clock has started. */
  settling: boolean;
  /** Time is up for the name or for the final; only what was on its way still counts. */
  closing: boolean;
  /** How long the hunt lasts in real seconds: more than 30 at a relaxed table. */
  length: number;
  reveal: Reveal | null;
  /** Tonight's collection. */
  cast: Named[];
  scores: Scores;
  final: {
    deals: Deal[];
    at: number;
    /** Seconds of the final that went by before the running clock was started. */
    spent: number;
    /** In last place, so it's their turn to call, and they get extra for this one. */
    caller: PlayerId | null;
    /** It's down to one person, and the clock that is running is theirs. */
    last: Last | null;
    /** What happened to each deal so far. */
    done: FinalDone[];
    won: Scores;
  } | null;
}

export type Move = { type: "pick"; n: number; at?: number } | { type: "name"; text: string } | { type: "museum" };

export interface View {
  phase: State["phase"];
  round: number;
  rounds: number;
  /** Who starts talking. */
  opener: PlayerId | null;
  /** Everything with a plaque, oldest first. Phones print the name under any of these. */
  cast: Named[];
  /** Who has picked something. */
  in: PlayerId[];
  /** Phones the room isn't waiting for. */
  quiet: PlayerId[];
  /** Send `at: base + playhead` with a pick, so that a slow network can't cost anybody the first place. */
  base: number;
  /** Everybody who is awake is in; a few seconds to change your mind, or to pick up a phone that has gone dark. */
  settling: boolean;
  /** Time is up for the name or for the final, but for one more second things that are sent still count. */
  closing: boolean;
  scores: Scores;
  /** On my own phone: my six, and which one I picked. */
  hand?: BlobId[];
  mine?: number | null;
  reveal?: Reveal;
  /** Who is thinking of a name. */
  namer?: PlayerId;
  final?: {
    at: number;
    of: number;
    /** Time left in the final is `seconds - spent - playhead`. */
    seconds: number;
    spent: number;
    /** Whoever is in last place: they start the shouting, and they get extra for this one. */
    caller: PlayerId | null;
    done: FinalDone[];
    won: Scores;
    /** Everybody is in and it isn't a match: somebody has to change. */
    clash: boolean;
    /** Everybody is waiting for this one, and the running clock is how long they still will. */
    last: Last | null;
    /** On my own phone: my six for every deal of the final, so that the next one is there at once. */
    hands?: BlobId[][];
    /** On my own phone, once I have tapped something: I can change it as soon as `base + playhead` has reached this. */
    stuck?: number | null;
  };
}

/* ------------------------------------------------------------------ */
/* Who is playing                                                      */
/* ------------------------------------------------------------------ */

type Seats = readonly Seat[];

/** Everybody the room is waiting for right now. */
function expected(s: State, seats: Seats): PlayerId[] {
  return seats.filter((x) => !x.gone && x.connected && s.deal.hands[x.id] && !s.quiet.includes(x.id)).map((x) => x.id);
}

/** Everybody whose answer matters: the ones the room waited for, and anybody who picked something after all. */
function counted(s: State, seats: Seats): PlayerId[] {
  const awaited = expected(s, seats);
  return seats.map((x) => x.id).filter((id) => s.deal.hands[id] && (s.picks[id] || awaited.includes(id)));
}

function everybodyIn(s: State, seats: Seats): boolean {
  const awaited = expected(s, seats);
  return awaited.length > 0 && awaited.every((id) => s.picks[id]);
}

/**
 * What the taps in the final are worth so far, `without` somebody if the others
 * go on by themselves. Nobody waits for a person who is late or sits this one
 * out, but as long as their phone is awake, "on every phone" means theirs too.
 */
function verdict(s: State, seats: Seats, without: PlayerId | null = null): Verdict {
  const ids = counted(s, seats).filter((id) => id !== without);
  const awake = seats.filter((x) => !x.gone && x.connected && s.deal.hands[x.id]).map((x) => x.id);
  return judge(s.deal, s.picks, ids, [...ids, ...awake]);
}

/** Seconds since this hunt began. */
const sofar = (s: State, table: Pick<Table, "clock">) => s.base + (table.clock?.elapsed ?? 0);

/* ------------------------------------------------------------------ */
/* A round                                                             */
/* ------------------------------------------------------------------ */

/**
 * Who the room doesn't wait for next time. A phone that is asleep, at once,
 * unless it is back before the next round (see awake()).
 * One that is awake only after two misses in a row, and only for one round:
 * somebody slow is not somebody who has gone to bed.
 */
function rest(s: State, table: Table): void {
  s.quiet = [];
  for (const id of Object.keys(s.deal.hands)) {
    s.misses[id] = s.picks[id] ? 0 : (s.misses[id] ?? 0) + 1;
    if (s.picks[id] || (s.misses[id] < 2 && table.seats.some((x) => x.id === id && x.connected))) continue;
    s.misses[id] = 0;
    s.quiet.push(id);
  }
}

function awake(s: State, table: Table): { live: PlayerId[]; spare: PlayerId[] } {
  const here = present(table.seats);
  const up = (id: PlayerId) => table.seats.some((x) => x.id === id && x.connected);
  // Whoever wasn't in the last reveal has read "You're in from the next round" (see account()). If their phone is on by now, they are.
  if (s.reveal) s.quiet = s.quiet.filter((id) => s.reveal!.frames.some((f) => f.id === id) || !up(id));
  const live = here.filter((id) => !s.quiet.includes(id) && up(id));
  if (live.length >= 2) return { live, spare: here.filter((id) => !live.includes(id)) };
  // With fewer than two there is nothing to agree on, so everybody gets a fresh chance.
  s.quiet = [];
  return { live: here, spare: [] };
}

function openRound(s: State, table: Table): State {
  const { live, spare } = awake(s, table);
  s.phase = "deal";
  s.picks = {};
  s.base = 0;
  s.settling = false;
  s.closing = false;
  s.length = HUNT_SECONDS;
  s.reveal = null;
  // A different person starts every round, and every game.
  const from = (table.gameNo - 1 + s.round - 1) % table.seats.length;
  const turn = [...table.seats.slice(from), ...table.seats.slice(0, from)].map((x) => x.id);
  s.opener = turn.find((id) => live.includes(id)) ?? null;
  s.deal = roundDeal({ round: s.round, kind: s.kinds[s.round - 1], cast: s.cast, live, spare, deck: s.deck, rng: table.rng });
  const blobs = [...new Set(Object.values(s.deal.hands).flat())];
  s.met = [...new Set([...s.met, ...blobs])];
  table.markSeen(blobs.filter((b) => !b.includes("+")));
  table.timer(s.round === 1 ? FIRST_DEAL_SECONDS : DEAL_SECONDS);
  return s;
}

function settle(s: State, table: Table): void {
  if (s.phase !== "hunt" || s.settling || !everybodyIn(s, table.seats)) return;
  // Phones that have gone dark since the deal, or that were put down during a pause. From here on they only count if
  // somebody taps something on them: the others must not lose their match because one was picked up in the last second.
  const dark = present(table.seats).filter((id) => s.deal.hands[id] && !s.picks[id] && !s.quiet.includes(id));
  s.quiet.push(...dark);
  s.settling = true;
  s.base = sofar(s, table);
  table.timer(dark.length ? WAKE_SECONDS : SETTLE_SECONDS);
}

function openReveal(s: State, table: Table): State {
  const ids = counted(s, table.seats);
  const v = judge(s.deal, s.picks, ids);
  const known = s.cast.find((c) => c.blob === v.answer)?.name ?? null;
  const first = v.all || !known ? finder(v.right, s.cast, known !== null) : null;
  const odd = oddOne(s.picks, ids);
  const size = (b: BlobId | null) => ids.filter((id) => (s.picks[id]?.blob ?? null) === b).length;
  const biggest = Math.max(0, ...ids.map((id) => (s.picks[id] ? size(s.picks[id].blob) : 0)));
  // The biggest group first, then the empty frames, then whoever has something else.
  const rank = (id: PlayerId) => (!s.picks[id] ? 50 : size(s.picks[id].blob) === biggest && (biggest > 1 || v.right.includes(id)) ? 0 : 100 - size(s.picks[id].blob));
  const frames = [...ids]
    .sort((a, b) => rank(a) - rank(b) || (s.picks[a]?.blob ?? "").localeCompare(s.picks[b]?.blob ?? "") || (s.picks[a]?.at ?? 0) - (s.picks[b]?.at ?? 0))
    .map((id) => {
      const blob = s.picks[id]?.blob ?? null;
      return { id, blob, on: blob ? ids.filter((x) => s.deal.hands[x].includes(blob)).length : 0 };
    });
  s.reveal = {
    frames,
    answer: v.answer,
    where: Object.fromEntries(ids.map((id) => [id, s.deal.hands[id].indexOf(v.answer)])),
    all: v.all,
    right: v.right,
    finder: first,
    odd,
    left: Object.fromEntries(ids.map((id) => [id, v.all ? s.picks[id].left : 0])),
    points: points(v, s.picks, ids, first),
    known,
  };
  rest(s, table);
  s.phase = "reveal";
  table.timer(revealTimes({ frames: frames.length, all: v.all, odd: odd !== null }).end, { steady: true });
  return s;
}

function afterReveal(s: State, table: Table): State {
  pay(s.scores, s.reveal!.points);
  return s.reveal!.known ? nextRound(s, table) : askName(s, table);
}

/** Somebody who had it names it. If they have left, the next one does. */
function askName(s: State, table: Table): State {
  const r = s.reveal!;
  const here = present(table.seats);
  if (!r.finder || !here.includes(r.finder)) r.finder = finder(r.right.filter((id) => here.includes(id)), s.cast, false);
  if (!r.finder) return hang(s, null, table);
  s.phase = "name";
  s.closing = false;
  table.timer(NAME_SECONDS);
  return s;
}

/** The new blob gets its name and a bow. Without a name, the museum thinks of one, and the museum has no taste. */
function hang(s: State, name: string | null, table: Table): State {
  const { answer: blob, finder: turn } = s.reveal!;
  s.cast.push({ blob, name: name === null ? museumSays(blob, s.cast) : numbered(name, s.cast), by: name === null ? null : turn, turn, round: s.round });
  s.phase = "plaque";
  s.closing = false;
  table.timer(PLAQUE.end, { steady: true });
  return s;
}

function nextRound(s: State, table: Table): State {
  if (s.round < ROUNDS) {
    s.round++;
    return openRound(s, table);
  }
  s.phase = "ready";
  s.opener = null;
  table.timer(READY_SECONDS);
  return s;
}

/** What somebody typed, or why it can't go on a plaque. */
function readName(text: string): string | { why: string } {
  const name = text
    .normalize("NFC")
    .replace(/[\p{C}\s]+/gu, " ")
    .trim();
  if (!/[\p{L}\p{N}]/u.test(name)) return { why: "It needs at least one letter." };
  if ([...name].length > NAME_MAX) return { why: `The plaque only fits ${NAME_MAX} letters.` };
  return name;
}

/* ------------------------------------------------------------------ */
/* The final                                                           */
/* ------------------------------------------------------------------ */

function openFinal(s: State, table: Table): State {
  const { live, spare } = awake(s, table);
  const deals = finalDeals({ n: FINAL_DEALS, cast: s.cast, met: s.met, live, spare, rng: table.rng });
  s.phase = "final";
  s.reveal = null;
  s.closing = false;
  s.final = { deals, at: 0, spent: 0, caller: null, last: null, done: [], won: zeros(table.seats) };
  return openFinalDeal(s, table);
}

function openFinalDeal(s: State, table: Table): State {
  const f = s.final!;
  if (s.closing || f.at >= f.deals.length || f.spent >= FINAL_SECONDS - 0.5) return openTally(s, table);
  s.deal = f.deals[f.at];
  s.picks = {};
  s.base = 0;
  // As in a round: with fewer than two there is nothing to agree on. If nobody has tapped anything for two deals, the
  // first two to agree would otherwise win the next one by themselves.
  if (expected(s, table.seats).length < 2) s.quiet = [];
  f.caller = callerOf(expected(s, table.seats), s.scores, f.caller);
  return finalClock(s, table);
}

/** The one person everybody is waiting for, if it is one. With two people there is no "everybody". */
function lastOne(s: State, seats: Seats): Last | null {
  const ids = counted(s, seats);
  const missing = ids.filter((id) => !s.picks[id]);
  if (ids.length < 3 || missing.length > 1) return null;
  if (missing.length) return { id: missing[0], why: "missing" };
  // Not a word about who is wrong before everybody has tapped something.
  const { but } = verdict(s, seats);
  return but ? { id: but, why: "wrong" } : null;
}

/** Starts the clock for what is left of this deal, or for the last one. */
function finalClock(s: State, table: Table): State {
  const f = s.final!;
  f.last = lastOne(s, table.seats);
  table.timer(Math.max(0.1, Math.min(f.last ? LAST_SECONDS + LAST_SPARE : FINAL_DEAL_SECONDS - s.base, FINAL_SECONDS - f.spent)), { steady: true });
  return s;
}

/** Books the time the running clock has used, because another one is about to start. */
function book(s: State, table: Table): void {
  const { elapsed } = table.clock ?? { elapsed: 0 };
  s.final!.spent += elapsed;
  s.base += elapsed;
}

/** Everybody on the same one? Then on to the next. */
function tryFinal(s: State, table: Table): State {
  const f = s.final!;
  const v = verdict(s, table.seats);
  if (v.all) {
    book(s, table);
    return found(s, v, null, table);
  }
  const last = lastOne(s, table.seats);
  if (s.closing || (last?.id === f.last?.id && last?.why === f.last?.why)) return s;
  book(s, table);
  return finalClock(s, table);
}

function found(s: State, v: Verdict, without: PlayerId | null, table: Table): State {
  const f = s.final!;
  const won = Object.fromEntries(v.right.map((id) => [id, FINAL_MATCH + (id === f.caller ? FINAL_CALL : 0)]));
  pay(f.won, won);
  // Paid on the spot: in the final, the numbers under the names are half the fun.
  pay(s.scores, won);
  return nextFinalDeal(s, { blob: v.answer, found: true, caller: f.caller, without: without === null ? null : { id: without, blob: s.picks[without]?.blob ?? null } }, table);
}

function nextFinalDeal(s: State, done: FinalDone, table: Table, skipped = false): State {
  s.final!.done.push(done);
  // Nobody misses anything in a deal that is skipped, so everybody is waited for in the next one.
  if (skipped) s.quiet = [];
  else rest(s, table);
  s.final!.at++;
  return openFinalDeal(s, table);
}

function finalTimeout(s: State, table: Table): State {
  const f = s.final!;
  const { elapsed, total } = table.clock ?? { elapsed: 0, total: 0 };
  const putAway: FinalDone = { blob: s.deal.shared, found: false, caller: f.caller, without: null };
  const skipped = !s.closing && elapsed < total - 0.6;
  book(s, table);
  if (!skipped && !s.closing && f.spent >= FINAL_SECONDS - 0.5) {
    s.closing = true;
    table.timer(LOCK_SECONDS, { steady: true });
    return s;
  }
  // Time is up for the last one, or the host doesn't want to wait for them: were the others right?
  const last = lastOne(s, table.seats);
  const late = last && (s.closing || last.id === f.last?.id) ? last.id : null;
  const v = verdict(s, table.seats, late);
  if (v.all) return found(s, v, late, table);
  // Skip goes on to the next six, and not to the end. Nobody can get the minute back.
  if (skipped) return nextFinalDeal(s, putAway, table, true);
  if (s.closing) return openTally(s, table);
  if (s.base < FINAL_DEAL_SECONDS - 1) {
    // They weren't, so they carry on by themselves.
    if (late !== null) s.quiet.push(late);
    return finalClock(s, table);
  }
  return nextFinalDeal(s, putAway, table);
}

function openTally(s: State, table: Table): State {
  s.phase = "tally";
  s.closing = false;
  table.timer(tallyTimes(s.cast.length).end, { steady: true });
  return s;
}

/** In the final: from when on somebody may tap another one, in seconds since the deal began. */
const stuckUntil = (pick: Tap | undefined): number | null => (pick ? pick.at + STUCK_SECONDS : null);

/** Who won, and the word of the night, because that is what they will remember. */
function ending(s: State, seats: Seats): Results {
  const plain = standings(s.scores, seats);
  // Three names and more already fill the hub's two lines, and the word is on the wall above them.
  if (!plain.places.some((p) => p.score) || plain.places.filter((p) => p.place === 1).length > 2) return plain;
  const shouted = (blob: BlobId) => s.final?.done.filter((d) => d.found && d.blob === blob).length ?? 0;
  const top = s.cast.reduce<Named | null>((best, c) => (shouted(c.blob) > (best ? shouted(best.blob) : 0) ? c : best), null);
  const times = top ? shouted(top.blob) : 0;
  const word = top ? `${top.name} was shouted ${times === 1 ? "once" : times === 2 ? "twice" : `${times} times`}.` : "Nobody shouted anything useful.";
  return { ...plain, headline: `${plain.headline}. ${word}` };
}

/* ------------------------------------------------------------------ */
/* Computer players                                                    */
/* ------------------------------------------------------------------ */

/**
 * A computer can't join in the talking, so nobody is ever given one to play
 * with (see meta.ts). This is for the tests: it leans towards the oldest name
 * it can see and otherwise towards the lowest number, which is a habit two of
 * them can share, and a share of the time it just points at something.
 */
function guess(hand: readonly BlobId[], cast: readonly Named[], rng: Rng): number {
  if (rng() < 0.35) return Math.floor(rng() * hand.length);
  const rank = (b: BlobId) => {
    const at = cast.findIndex((c) => c.blob === b);
    return at < 0 ? 1000 + Number.parseInt(b, 10) : at;
  };
  return hand.reduce((best, b, i) => (rank(b) < rank(hand[best]) ? i : best), 0);
}

/* ------------------------------------------------------------------ */

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("pick"), n: z.number().int().min(0).max(HAND - 1), at: z.number().min(0).max(600).optional() }),
    z.object({ type: z.literal("name"), text: z.string().max(80) }),
    z.object({ type: z.literal("museum") }),
  ]),

  start(table) {
    // Unseen first, then whatever was seen longest ago.
    const deck = shuffle(SEEDS, table.rng).sort((a, b) => (table.seen[a] ?? 0) - (table.seen[b] ?? 0));
    return openRound(
      {
        phase: "deal",
        round: 1,
        kinds: schedule(ROUNDS, table.rng),
        opener: null,
        deck: deck.slice(0, DECK),
        met: [],
        deal: { shared: "", hands: {} },
        picks: {},
        quiet: [],
        misses: {},
        base: 0,
        settling: false,
        closing: false,
        length: HUNT_SECONDS,
        reveal: null,
        cast: [],
        scores: zeros(table.seats),
        final: null,
      },
      table,
    );
  },

  move(s, me, move, table) {
    if (move.type !== "pick") {
      if (s.phase !== "name" || s.reveal?.finder !== me) return refuse("Somebody else gets to name this one.");
      if (move.type === "museum") return hang(s, null, table);
      const name = readName(move.text);
      return typeof name === "string" ? hang(s, name, table) : refuse(name.why);
    }
    if (s.phase === "deal") return refuse("Have a look first. Picking starts in a moment.");
    if (s.phase !== "hunt" && s.phase !== "lock" && s.phase !== "final") return refuse("Too late for this one.");
    const blob = s.deal.hands[me]?.[move.n];
    if (!blob) return refuse("You're in from the next round.");
    const now = sofar(s, table);
    const before = s.picks[me];
    // Tapping the same one again changes nothing, not even when you had it.
    if (before?.blob !== blob) {
      if (s.phase === "hunt" && !s.settling && table.clock) s.length = table.clock.total;
      const at = fairTime(move.at ?? now, now, { behind: 2 });
      if (s.phase === "final" && at < (stuckUntil(before) ?? 0) - 0.2) return refuse("You're stuck with that one for a moment. Ask somebody.");
      // As a share of the clock, so that a relaxed table doesn't earn more for the same speed.
      s.picks[me] = { blob, at, left: Math.max(0, Math.floor((1 - at / s.length) * HUNT_SECONDS)), changes: before ? before.changes + 1 : 0 };
    }
    s.quiet = s.quiet.filter((id) => id !== me);
    if (s.phase === "final") return tryFinal(s, table);
    settle(s, table);
    return s;
  },

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        s.phase = "hunt";
        table.timer(HUNT_SECONDS);
        return s;
      case "hunt":
        s.base = sofar(s, table);
        s.phase = "lock";
        table.timer(LOCK_SECONDS, { steady: true });
        return s;
      case "lock":
        return openReveal(s, table);
      case "reveal":
        return afterReveal(s, table);
      case "name":
        if (s.closing) return hang(s, null, table);
        // One more second for a name that is on its way. It would be a shame about it.
        s.closing = true;
        table.timer(LOCK_SECONDS, { steady: true });
        return s;
      case "plaque":
        return nextRound(s, table);
      case "ready":
        return openFinal(s, table);
      case "final":
        return finalTimeout(s, table);
      case "tally":
        s.phase = "over";
        return s;
      default:
        return s;
    }
  },

  roster(s, table) {
    const deals = s.phase === "final" ? s.final!.deals : ["deal", "hunt", "lock"].includes(s.phase) ? [s.deal] : [];
    for (const x of table.seats) {
      if (x.gone) {
        for (const d of [s.deal, ...deals]) delete d.hands[x.id];
        delete s.picks[x.id];
        s.quiet = s.quiet.filter((id) => id !== x.id);
        continue;
      }
      // Somebody walked in, or is back. In the middle of a deal they get six, and nobody waits for them until they tap one.
      const without = deals.filter((d) => !d.hands[x.id]);
      for (const d of without) d.hands[x.id] = spareHand(d, table.rng);
      if (without.length && !s.quiet.includes(x.id)) s.quiet.push(x.id);
      s.scores[x.id] ??= 0;
    }
    if (s.phase === "final") {
      const f = s.final!;
      s.deal = f.deals[f.at];
      if (!f.caller || !s.deal.hands[f.caller]) f.caller = callerOf(expected(s, table.seats), s.scores, f.caller);
      return tryFinal(s, table);
    }
    settle(s, table);
    if (s.phase === "name" && !present(table.seats).includes(s.reveal!.finder!)) return askName(s, table);
    return s;
  },

  view(s, me, table: TableInfo) {
    const hand = me ? s.deal.hands[me] : undefined;
    const picked = Object.keys(s.picks);
    const inRound = s.phase !== "ready" && s.phase !== "tally" && s.phase !== "over";
    const f = s.final;
    return {
      phase: s.phase,
      round: s.round,
      rounds: ROUNDS,
      opener: s.opener,
      cast: s.cast,
      in: inRound ? picked : [],
      quiet: s.quiet,
      base: s.base,
      settling: s.settling,
      closing: s.closing,
      scores: s.scores,
      ...(hand && inRound ? { hand, mine: s.picks[me!] ? hand.indexOf(s.picks[me!].blob) : null } : {}),
      ...(s.reveal && (s.phase === "reveal" || s.phase === "name" || s.phase === "plaque") ? { reveal: s.reveal } : {}),
      ...(s.phase === "name" && s.reveal?.finder ? { namer: s.reveal.finder } : {}),
      ...(f
        ? {
            final: {
              at: f.at,
              of: f.deals.length,
              seconds: FINAL_SECONDS,
              spent: f.spent,
              caller: f.caller,
              done: f.done,
              won: f.won,
              // Not simply "nothing has moved on": a phone that dies can leave three people who are all right. And whoever is
              // the first one back after a pause isn't wrong, only alone.
              clash: s.phase === "final" && everybodyIn(s, table.seats) && counted(s, table.seats).length > 1 && !verdict(s, table.seats).all,
              last: s.phase === "final" ? f.last : null,
              ...(me && s.phase === "final" ? { hands: f.deals.map((d) => d.hands[me] ?? []), stuck: stuckUntil(s.picks[me]) } : {}),
            },
          }
        : {}),
    };
  },

  step(s) {
    if (s.phase === "lock") return `hunt:${s.round}`;
    if (s.phase === "final") return `final:${s.final?.at ?? 0}`;
    return `${s.phase}:${s.round}`;
  },

  waiting(s) {
    if (s.phase === "hunt" || s.phase === "final") return Object.keys(s.deal.hands).filter((id) => !s.picks[id] && !s.quiet.includes(id));
    if (s.phase === "name") return s.reveal?.finder ? [s.reveal.finder] : [];
    return [];
  },

  scores: (s) => s.scores,

  results: (s, seats) => (s.phase === "over" ? ending(s, seats) : null),

  bot(view, me, rng, table) {
    if (view.phase === "name" && view.namer === me) return rng() < 0.5 ? { type: "name", text: "Lump" } : { type: "museum" };
    if ((view.phase !== "hunt" && view.phase !== "final") || !view.hand || view.mine !== null) return null;
    return { type: "pick", n: guess(view.hand, view.cast, rng), at: view.base + (table.clock?.elapsed ?? 0) };
  },
});
