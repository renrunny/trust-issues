/**
 * Not the E! Everybody gets a secret thing from the wall and writes a clue of
 * three to six letters. The room reads the clues and guesses. Then the five
 * letters that were used most burn off every keyboard.
 *
 * A round goes: write, (guess, answer) for every clue, burn. Before the last
 * round one letter is voted back. "locked" is the moment before a step ends:
 * after a bell for taps that were already on their way, or because everybody
 * is in. Answers still count in it, which is why it doesn't change the step().
 */

import { z } from "zod";
import { shuffle } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { names, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { guessThing, wishFor, writeClue } from "./bot";
import { EARLY_WALLS, LATE_WALLS_LIST } from "./content";
import { blocked } from "./content/blocked";
import { chooseWall, freshest, handOut } from "./deck";
import { ALPHABET, burn, culprits, LATE_FROM, ROUNDS, saved, trouble, TROUBLE, without, type Ash, type Written } from "./engine";
import { answerTimes, backTimes, fireTimes } from "./show";

/** What a right guess is worth in each round, to the guesser and to the writer. */
export const WORTH = [1, 1, 1, 1, 3] as const;
/** From this many people on, two of them share a thing, so that there are never more than five to guess. */
const TWINS_FROM = 6;

const WRITE_SECONDS = [26, 20, 22, 24, 24] as const;
/** Seconds to guess one clue. The first needs reading, and noises need to be tried out loud. */
const guessSeconds = (round: number, turn: number): number => (round === 1 && turn === 0 ? 12 : round >= LATE_FROM ? 11 : 9);
const VOTE_SECONDS = 15;
/** After a bell, for taps that are still on their way. */
const LOCK_SECONDS = 1;
/** A Skip this soon after the bell is a second press of the same one, or was meant for the clock that has just run out. */
const STRAY_SECONDS = 0.55;
/** Everybody has tapped: long enough for the last one to notice a slip and fix it. */
const SETTLE_SECONDS = 1.5;
/** Everybody has voted, but not for the same letter: long enough to talk somebody round. Then the bell. */
const ARGUE_SECONDS = 5;
/** Everybody has pressed Send: a blink, then on. */
const SENT_SECONDS = 0.6;

/** A clue worth another look when the game is over. */
export interface Keepsake extends Written {
  thing: string;
  round: number;
}

export interface Answer {
  /** Position of the thing on the wall. */
  at: number;
  picks: Record<PlayerId, number>;
  right: PlayerId[];
  /** Who could have got it. Written down once: people may come and go while the TV is still saying so. */
  asked: PlayerId[];
  points: Scores;
}

export interface State {
  phase: "write" | "guess" | "answer" | "burn" | "vote" | "back" | "over";
  /** write, guess and vote are about to end. "bell": hands off. "settle": everybody is in, but taps may still be changed. */
  locked: false | "settle" | "bell";
  /** A stray Skip has been let go already since the bell. */
  hasty: boolean;
  round: number;
  /** Walls still in the box, the freshest first. */
  box: { early: string[]; late: string[] };
  wall: string[];
  /** Every thing that has been on a wall in this game. */
  used: string[];
  /** Who has which thing, as a position on the wall. */
  dealt: Record<PlayerId, number>;
  /** The last clue of each player that could be handed in. It counts at the bell, sent or not. */
  clues: Record<PlayerId, string>;
  sent: PlayerId[];
  /** The number of each player's newest clue this round, so that a slow draft can't undo a Send. */
  newest: Record<PlayerId, number>;
  /** Positions to guess this round, in order, and how far we are. */
  queue: number[];
  turn: number;
  picks: Record<PlayerId, number>;
  answer: Answer | null;
  alive: string;
  /** In the order in which they burned. */
  burnt: string;
  /** Who used each burnt letter most in the round that killed it. */
  blame: Record<string, PlayerId[]>;
  fire: Ash[] | null;
  votes: Record<PlayerId, string>;
  back: string | null;
  scores: Scores;
  gone: PlayerId[];
  /** Guesses made, or that could have been, and how many were right. */
  asked: number;
  hits: number;
  /** Everybody got it / nobody did. */
  gem: Keepsake | null;
  dud: Keepsake | null;
}

/** `n` counts up with every clue a phone sends. A clue with a lower number than the newest one is quietly dropped. */
export type Move = { type: "clue"; text: string; done: boolean; n: number } | { type: "guess"; at: number } | { type: "save"; letter: string };

export interface View {
  phase: State["phase"];
  /** "bell": time is up, buttons are dead. "settle": everybody is in, buttons stay alive for the last moment. */
  locked: State["locked"];
  round: number;
  rounds: number;
  /** What a right guess is worth this round, to both sides. */
  worth: number;
  /** Letters left, in alphabetical order. */
  alive: string;
  /** Letters lost, in the order they burned. */
  burnt: string;
  /** Who killed each of them: whoever used it most that round. Empty if nobody touched it. The letter that came back keeps its entry. */
  blame: Record<string, PlayerId[]>;
  /** Eight things. They change places once, when the reading starts. */
  wall: string[];
  /** Things already guessed this round, with their clues. */
  solved: { at: number; clues: Written[] }[];
  /** Who has sent, guessed or voted. */
  in: PlayerId[];
  scores: Scores;
  /** write, on my own phone. Null for somebody who joined after the things were dealt. */
  mine?: { thing: string; clue: string | null; sent: boolean; /** Number of the newest clue the server has; count on from here. */ n: number; /** Somebody else is writing about it too. */ twin: boolean } | null;
  /** guess and answer: what is being read. */
  reading?: { n: number; of: number; clues: Written[]; /** Everybody who had this thing, clue or not. */ by: PlayerId[] };
  /** guess and answer, on my own phone. */
  my?: { /** It's my own thing: nothing to do but suffer. */ writer: boolean; pick: number | null; /** Where my own thing is. It can't be the answer to somebody else's clue. */ own: number | null };
  answer?: Answer;
  /** burn: the clues in the order they were read, and the letters in the order they catch fire. */
  fire?: { clues: Written[]; ash: Ash[] };
  /** vote, on my own phone. */
  vote?: string | null;
  back?: { letter: string; votes: Record<PlayerId, string> };
  /** over */
  best?: { gem: Keepsake | null; dud: Keepsake | null };
}

/* ------------------------------------------------------------------ */
/* Who does what                                                       */
/* ------------------------------------------------------------------ */

const here = (s: State): PlayerId[] => Object.keys(s.scores).filter((id) => !s.gone.includes(id));
/** Everybody who was dealt the thing being read. */
const owners = (s: State): PlayerId[] => Object.keys(s.dealt).filter((id) => s.dealt[id] === s.queue[s.turn]);
const guessers = (s: State): PlayerId[] => here(s).filter((id) => s.dealt[id] !== s.queue[s.turn]);
const cluesFor = (s: State, at: number): Written[] => Object.keys(s.dealt).filter((id) => s.dealt[id] === at && s.clues[id]).map((by) => ({ by, text: s.clues[by] }));
const allClues = (s: State): Written[] => s.queue.flatMap((at) => cluesFor(s, at));
const worth = (round: number): number => WORTH[round - 1] ?? 1;

/** Things on the table at once: one each, or one for two in a crowd. */
export const slots = (people: number): number => (people >= TWINS_FROM ? Math.ceil(people / 2) : people);

/* ------------------------------------------------------------------ */
/* The steps                                                           */
/* ------------------------------------------------------------------ */

function hang(s: State, table: Table): void {
  const pile = s.round >= LATE_FROM ? s.box.late : s.box.early;
  const wall = chooseWall(pile, s.alive, slots(present(table.seats).length), s.used);
  pile.splice(pile.indexOf(wall.id), 1);
  s.wall = shuffle(wall.things, table.rng);
  s.used.push(...wall.things);
  table.markSeen([wall.id]);
}

function write(s: State, table: Table): State {
  const people = shuffle(present(table.seats), table.rng);
  const things = handOut(s.wall, s.alive, slots(people.length), table.rng);
  const share = people.length >= TWINS_FROM ? 2 : 1;
  s.phase = "write";
  s.dealt = Object.fromEntries(people.map((id, i) => [id, things[Math.floor(i / share)]]));
  s.clues = {};
  s.sent = [];
  s.newest = {};
  s.queue = [];
  s.turn = 0;
  s.picks = {};
  s.answer = null;
  s.fire = null;
  table.timer(WRITE_SECONDS[s.round - 1]);
  return s;
}

function round(s: State, table: Table): State {
  s.round++;
  hang(s, table);
  return write(s, table);
}

function lock(s: State, table: Table, how: "settle" | "bell", seconds: number): State {
  s.locked = how;
  s.hasty = false;
  table.timer(seconds, { steady: true });
  return s;
}

/** Everybody who can do something has done it. */
function ready(s: State): boolean {
  if (s.phase === "write") return Object.keys(s.dealt).every((id) => s.sent.includes(id) || s.gone.includes(id));
  if (s.phase === "guess") return guessers(s).every((id) => s.picks[id] !== undefined);
  return s.phase === "vote" && here(s).length > 0 && here(s).every((id) => s.votes[id] !== undefined);
}

function settle(s: State, table: Table): State {
  if (s.locked === "bell" || !ready(s)) return s;
  if (s.phase === "write") return lock(s, table, "bell", SENT_SECONDS);
  // The argument starts when everybody has a letter, and is over as soon as they all want the same one.
  // Nobody can talk round somebody who has gone home.
  const seconds = s.phase === "vote" && new Set(here(s).map((id) => s.votes[id])).size > 1 ? ARGUE_SECONDS : SETTLE_SECONDS;
  const left = s.locked && table.clock ? table.clock.total - table.clock.elapsed : Infinity;
  return seconds < left ? lock(s, table, "settle", seconds) : s;
}

/** The wall changes places so that nobody can agree on "AAA is the first one", and the reading starts. */
function read(s: State, table: Table): State {
  const order = shuffle(
    s.wall.map((_, i) => i),
    table.rng,
  );
  s.wall = order.map((i) => s.wall[i]);
  for (const id of Object.keys(s.dealt)) s.dealt[id] = order.indexOf(s.dealt[id]);
  s.queue = shuffle([...new Set(Object.keys(s.dealt).filter((id) => s.clues[id]).map((id) => s.dealt[id]))], table.rng);
  s.turn = -1;
  return next(s, table);
}

/** The next clue, or the fire if there is none left. */
function next(s: State, table: Table): State {
  s.turn++;
  s.picks = {};
  s.answer = null;
  if (s.turn >= s.queue.length) return s.round >= ROUNDS ? finish(s) : ignite(s, table);
  s.phase = "guess";
  // Once only noises are left people growl the clue at each other. Nothing ticks through that.
  table.timer(guessSeconds(s.round, s.turn), { quiet: s.round >= LATE_FROM });
  return settle(s, table);
}

function answer(s: State, table: Table): State {
  const at = s.queue[s.turn];
  // Whoever tapped and then left still counts: their face is on the wall.
  const by = Object.keys(s.scores).filter((id) => s.dealt[id] !== at && (!s.gone.includes(id) || s.picks[id] !== undefined));
  const right = by.filter((id) => s.picks[id] === at);
  const clues = cluesFor(s, at);
  const each = worth(s.round);
  const points: Scores = {};
  for (const id of right) points[id] = each;
  for (const c of clues) points[c.by] = right.length * each;
  s.phase = "answer";
  s.answer = { at, picks: s.picks, right, asked: by, points };
  s.asked += by.length;
  s.hits += right.length;
  if (by.length && (right.length === by.length || !right.length)) {
    // Fewer different letters is the greater feat, and later rounds beat earlier ones.
    const plain = [...clues].sort((a, b) => new Set(a.text).size - new Set(b.text).size)[0];
    const old = right.length ? s.gem : s.dud;
    const feat = (k: Written, r: number) => r * 10 - new Set(k.text).size;
    if (!old || feat(plain, s.round) >= feat(old, old.round)) s[right.length ? "gem" : "dud"] = { ...plain, thing: s.wall[at], round: s.round };
  }
  table.timer(answerTimes(s.round, s.turn + 1).end, { steady: true });
  return s;
}

function ignite(s: State, table: Table): State {
  const clues = allClues(s);
  s.phase = "burn";
  s.fire = burn(clues, s.alive);
  const gone = s.fire.map((a) => a.letter);
  s.alive = without(s.alive, gone);
  s.burnt += gone.join("");
  for (const a of s.fire) s.blame[a.letter] = culprits(a);
  table.timer(fireTimes(gone.length, clues.length > 0).end, { steady: true });
  return s;
}

function vote(s: State, table: Table): State {
  s.phase = "vote";
  s.round++;
  // The last wall goes up first, so that there is something to argue about.
  hang(s, table);
  s.votes = {};
  s.queue = [];
  s.turn = 0;
  s.fire = null;
  table.timer(VOTE_SECONDS);
  return s;
}

function comeBack(s: State, table: Table): State {
  s.phase = "back";
  s.back = saved(s.votes, s.burnt);
  s.burnt = without(s.burnt, [s.back]);
  s.alive = [...ALPHABET].filter((c) => s.alive.includes(c) || c === s.back).join("");
  table.timer(backTimes(Object.keys(s.votes).length > 0).end, { steady: true });
  return s;
}

function finish(s: State): State {
  s.phase = "over";
  return s;
}

const letter = z.string().regex(/^[A-Z]$/);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("clue"), text: z.string().regex(/^[A-Z]{0,12}$/), done: z.boolean(), n: z.number().int().min(0).max(9999) }),
    z.object({ type: z.literal("guess"), at: z.number().int().min(0).max(7) }),
    z.object({ type: z.literal("save"), letter }),
  ]),

  start(table) {
    return round(
      {
        phase: "write",
        locked: false,
        hasty: false,
        round: 0,
        box: { early: freshest(EARLY_WALLS, table.seen, table.rng).slice(0, 8), late: freshest(LATE_WALLS_LIST, table.seen, table.rng) },
        wall: [],
        used: [],
        dealt: {},
        clues: {},
        sent: [],
        newest: {},
        queue: [],
        turn: 0,
        picks: {},
        answer: null,
        alive: ALPHABET,
        burnt: "",
        blame: {},
        fire: null,
        votes: {},
        back: null,
        scores: zeros(table.seats),
        gone: [],
        asked: 0,
        hits: 0,
        gem: null,
        dud: null,
      },
      table,
    );
  },

  move(s, me, move, table) {
    if (move.type === "clue") {
      const at = s.dealt[me];
      if (s.phase !== "write") return refuse("Too late, they're reading.");
      if (at === undefined) return refuse(s.round === ROUNDS ? "The last things are out. You can still guess." : "You get a thing next round.");
      if (move.n < (s.newest[me] ?? 0)) return s;
      const wrong = trouble(move.text, s.wall[at], s.alive);
      if (wrong) return refuse(TROUBLE[wrong]);
      s.newest[me] = move.n;
      // A draft may pass through a word we don't want on its way to one we do. Only Send is told off.
      if (blocked(move.text)) return move.done ? refuse("Not that one. Try another.") : s;
      s.clues[me] = move.text;
      s.sent = s.sent.filter((id) => id !== me);
      if (move.done) s.sent.push(me);
    } else if (move.type === "guess") {
      if (s.phase !== "guess") return refuse("Too late, that one's done.");
      if (s.dealt[me] === s.queue[s.turn]) return refuse("That one's yours. Look innocent.");
      if (s.queue.slice(0, s.turn).includes(move.at) || s.dealt[me] === move.at) return refuse("It can't be that one.");
      s.picks[me] = move.at;
    } else {
      if (s.phase !== "vote") return refuse("Too late, the ashes are cold.");
      if (!s.burnt.includes(move.letter)) return refuse("That one never burned.");
      s.votes[me] = move.letter;
    }
    return settle(s, table);
  },

  timeout(s, table) {
    const open = s.phase === "write" || s.phase === "guess" || s.phase === "vote";
    // Unlike a moment to fix a slip, an argument has people changing sides until it ends.
    const argued = s.phase === "vote" && s.locked === "settle" && (table.clock?.total ?? 0) > SETTLE_SECONDS;
    if (open && (!s.locked || argued)) return lock(s, table, "bell", LOCK_SECONDS);
    // The hub can't tell this second from the step it belongs to, so a stray Skip has to be caught here: what is on its way still counts.
    const { elapsed, total } = table.clock ?? { elapsed: 0, total: 0 };
    if (s.locked === "bell" && !s.hasty && total >= LOCK_SECONDS && elapsed < STRAY_SECONDS) {
      s.hasty = true;
      table.timer(total - elapsed, { steady: true });
      return s;
    }
    s.locked = false;
    if (s.phase === "write") return read(s, table);
    if (s.phase === "guess") return answer(s, table);
    if (s.phase === "answer") {
      pay(s.scores, s.answer?.points ?? {});
      return next(s, table);
    }
    if (s.phase === "burn") return s.round === ROUNDS - 1 ? vote(s, table) : round(s, table);
    if (s.phase === "vote") return comeBack(s, table);
    if (s.phase === "back") return write(s, table);
    return s;
  },

  roster(s, table) {
    for (const seat of table.seats) s.scores[seat.id] ??= 0;
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    return settle(s, table);
  },

  view(s, me) {
    const reading = s.phase === "guess" || s.phase === "answer";
    const seated = me !== null && s.scores[me] !== undefined;
    const at = me === null ? undefined : s.dealt[me];
    const done = s.phase === "write" ? s.sent : s.phase === "guess" ? Object.keys(s.picks) : s.phase === "vote" ? Object.keys(s.votes) : [];
    return {
      phase: s.phase,
      locked: s.locked,
      round: s.round,
      rounds: ROUNDS,
      worth: worth(s.round),
      alive: s.alive,
      burnt: s.burnt,
      blame: s.blame,
      wall: s.wall,
      solved: (s.phase === "burn" ? s.queue : reading ? s.queue.slice(0, s.turn) : []).map((x) => ({ at: x, clues: cluesFor(s, x) })),
      in: done,
      scores: s.scores,
      ...(reading ? { reading: { n: s.turn + 1, of: s.queue.length, clues: cluesFor(s, s.queue[s.turn]), by: owners(s) } } : {}),
      ...(s.phase === "answer" && s.answer ? { answer: s.answer } : {}),
      ...(s.phase === "burn" && s.fire ? { fire: { clues: allClues(s), ash: s.fire } } : {}),
      ...(s.phase === "back" && s.back ? { back: { letter: s.back, votes: s.votes } } : {}),
      ...(s.phase === "over" ? { best: { gem: s.gem, dud: s.dud } } : {}),
      ...(seated && s.phase === "write"
        ? {
            mine:
              at === undefined
                ? null
                : { thing: s.wall[at], clue: s.clues[me] ?? null, sent: s.sent.includes(me), n: s.newest[me] ?? 0, twin: Object.entries(s.dealt).some(([id, x]) => id !== me && x === at) },
          }
        : {}),
      ...(seated && reading ? { my: { writer: at === s.queue[s.turn], pick: s.picks[me] ?? null, own: at ?? null } } : {}),
      ...(seated && s.phase === "vote" ? { vote: s.votes[me] ?? null } : {}),
    };
  },

  step(s) {
    if (s.phase === "guess" || s.phase === "answer") return `${s.phase}:${s.round}:${s.turn}`;
    return `${s.phase}:${s.round}`;
  },

  waiting(s) {
    if (s.locked) return [];
    if (s.phase === "write") return here(s).filter((id) => s.dealt[id] !== undefined && !s.sent.includes(id));
    if (s.phase === "guess") return guessers(s).filter((id) => s.picks[id] === undefined);
    if (s.phase === "vote") return here(s).filter((id) => s.votes[id] === undefined);
    return [];
  },

  scores: (s) => s.scores,

  results(s, seats) {
    if (s.phase !== "over") return null;
    // Two people always score the same, so for them it is a game against the fire.
    const pair = seats.length === 2 && s.hits > 0;
    const both = seats.map((x) => x.id);
    return standings(s.scores, seats, pair ? `${names(both, seats)} got ${s.hits} out of ${s.asked}` : undefined);
  },

  bot(view, me, rng) {
    if (view.locked) return null;
    if (view.phase === "write" && view.mine && !view.mine.sent) {
      const text = writeClue(view.mine.thing, view.alive, rng);
      return text ? { type: "clue", text, done: true, n: view.mine.n + 1 } : null;
    }
    if (view.phase === "guess" && view.my && !view.my.writer && view.my.pick === null) {
      const no = [...view.solved.map((x) => x.at), view.my.own];
      const open = view.wall.map((_, i) => i).filter((i) => !no.includes(i));
      const clues = (view.reading?.clues ?? []).map((c) => c.text);
      return { type: "guess", at: guessThing(clues, view.wall, open, view.alive, rng) };
    }
    if (view.phase === "vote" && view.vote === null) return { type: "save", letter: wishFor(view.burnt, view.alive, view.wall, rng) };
    return null;
  },
});
