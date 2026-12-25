/**
 * C Is for Sofa. Two people spell a secret word with photos of things in the
 * house, one per letter, and everybody else has to read it.
 *
 * An evening goes: one reading of a word the TV spelled itself, then three
 * rounds of pairs (find each other), hunt (take the photos), develop (late
 * uploads), and for each team read, lock, show. "develop" and "lock" are the
 * short moments in which nothing can be started any more but whatever was on
 * its way still counts, which is why they share their step() with the moment
 * before them, and why they look after a stray Skip themselves (isStray).
 * "pairs" has such a second too, if somebody hasn't tapped yet.
 */

import { z } from "zod";
import { defineRules, refuse, type ClockInfo, type PlayerId, type Seat, type Table } from "@/hub/contract";
import { fairTime, pay, standings, zeros, type Scores } from "@/party/rules";
import { playBot } from "./bot";
import { artOf, drawDeck, drawings, limitText, warmupId, warmupOf, wordId, type Deck } from "./content";
import { initials } from "./content/things";
import { isRude } from "./content/words";
import { isQuick, judge, pairUp, PAY, remember, ROUNDS, showTimes, squeezeIn, type Guess, type Met, type Photo, type Reading } from "./engine";
import { LINES } from "./lines";
import { choose, speak, starLine, type Case, type Choice } from "./verdicts";

/** The first time, everybody has to find a partner and allow the camera. */
const FIRST_PAIRS_SECONDS = 18;
const PAIRS_SECONDS = 12;
/** Everybody has found their partner. */
const GO_SECONDS = 1.5;
/** The last round takes longest: one poses and one shoots, so the photos come one after the other. */
const HUNT_SECONDS = [60, 75, 80];
/** Every frame is full: time to retake the one that looks like a potato. */
const RETAKE_SECONDS = 8;
/** For photos that were still on their way when the bell rang. */
const DEVELOP_SECONDS = 5;
/** Also when every frame is full: the last retake may still be on its way, and the TV has photos to load. */
const DEVELOP_FULL_SECONDS = 3;
/** The warm-up comes with a keyboard nobody has seen before. Not 30: a relaxed table would get 45, the same as after +15s (see isExtended). */
const FIRST_READ_SECONDS = 31;
const READ_SECONDS = 21;
/** With four or five teams, see isQuick(). */
const QUICK_READ_SECONDS = 20;
/** Half of the readers are done: the others get this much longer... */
const HURRY_SECONDS = 8;
/** ...but never less than this in all, so that typing nonsense at once doesn't rush anybody. */
const READ_AT_LEAST = 12;
const FIRST_READ_AT_LEAST = 20;
const LOCK_SECONDS = 1;
/** A Skip that gets here this soon after the last one is the same Skip, pressed twice. The second press may have had the slower way. */
const STRAY_SECONDS = 1.2;
/** The hub's normal and relaxed pace. */
const PACES = [1, 1.5];
/** A team can't get bigger than this, however many people turn up late. */
const TEAM_MAX = 3;

export interface Team {
  who: PlayerId[];
  word: string;
  /** The id of their catch. */
  limit: string;
  frames: (Photo | null)[];
  /** Three drawings per letter, dealt as soon as a team turns out to have no camera. */
  box: string[][] | null;
}

/** One reading that is over. */
interface Hung {
  round: number;
  who: PlayerId[];
  word: string;
  photos: (Photo | null)[];
  words: Record<PlayerId, string>;
  asked: number;
  verdict: Reading["verdict"];
}

export interface State {
  phase: "read" | "lock" | "show" | "pairs" | "hunt" | "develop" | "over";
  /** 0 is the warm-up. */
  round: number;
  deck: Deck;
  teams: Team[];
  met: Met;
  /** Who has left. Nobody waits for them. */
  gone: PlayerId[];
  /** Who has found their partner this round. */
  found: PlayerId[];
  /** Who has a camera and who only points, for as long as they don't say otherwise. */
  camera: Record<PlayerId, boolean>;
  /** The last round in which each phone was touched. */
  awake: Record<PlayerId, number>;
  /** The short clock at the end of a step has started. */
  settling: boolean;
  /** Time was up in the partner step, and taps that were on their way get one more second. */
  grace: boolean;
  /** A stray Skip has been let go already in this "develop" or "lock". */
  hasty?: boolean;
  /** Nobody took a single photo last round. */
  bare: boolean;
  /** Whose photos are up: an index into teams, or -1 for the warm-up. */
  up: number;
  guesses: Record<PlayerId, Guess & { /** `at` as the phone put it, to tell which of two is the newer one. */ said: number; done: boolean }>;
  /** How long the photos had been up when the running clock was started. */
  ran: number;
  reading: Reading | null;
  /** What the TV says about it. */
  told: Choice | null;
  /** The wordings this game has used, so that none comes back. */
  used: string[];
  wall: Hung[];
  scores: Scores;
}

export type Move =
  /** I've found my partner. `camera: false`: I point, somebody else shoots. Also for changing one's mind during the hunt. */
  | { type: "ready"; camera: boolean }
  | { type: "snap"; slot: number; clip: string }
  | { type: "draw"; slot: number; art: string }
  /** `done: false` keeps what is in the boxes so far, in case the clock runs out. */
  | { type: "read"; word: string; at: number; done: boolean };

export interface View {
  phase: State["phase"];
  round: number;
  rounds: number;
  /** 1, or 3 in the last round. */
  times: number;
  /** "drawn" is the warm-up. */
  kind: "drawn" | "things" | "bodies";
  /** This round's teams, in the order in which they will be read. Empty in the warm-up. `limit` is their catch, ready to print. */
  teams: { who: PlayerId[]; limit: string; filled: boolean[] }[];
  /** Who has found their partner. */
  found: PlayerId[];
  /** In pairs: everybody has. In the hunt: every frame is full. In a reading: half of the readers are done, and the clock has been cut, unless the host had given them more time. */
  settling: boolean;
  /** Nobody took a single photo last round. */
  bare: boolean;
  /** The photos that are up now, or null while nobody is reading. */
  card: Card | null;
  /** How long the photos had been up when the running clock was started: add it to the playhead for `at`. */
  ran: number;
  /** Who has locked in a word. */
  in: PlayerId[];
  scores: Scores;
  /** My own team, on my own phone, for as long as the round lasts. */
  mine?: {
    team: number;
    /** Null until the hunt starts. */
    word: string | null;
    limit: string;
    frames: (Photo | null)[];
    /** Drawings to choose from: for whoever has said no, for as long as nobody on the team has a camera. */
    box: string[][] | null;
    /** What I last said, also in an earlier round: null for nothing yet, and then I'm treated as if I had one. */
    camera: boolean | null;
    /** The same for my partners, so that somebody knows who shoots. */
    partners: Record<PlayerId, boolean | null>;
  };
  /** What I'm to do with the card. */
  role?: "read" | "make";
  guess?: { word: string; done: boolean };
  /** Once the pencils are down and the show has begun. */
  show?: {
    word: string;
    reading: Reading;
    /** The verdict, ready to print. */
    line: string;
    /** The question to the room under the photo, or null. */
    ask: string | null;
    /** For showTimes(): how many teams there are this round. */
    teams: number;
  };
  /** TV only, once a team can't do much more than retake: load these. In no particular order. */
  preload?: string[];
  /** When it's over: everything that was hung tonight, and the frame of the evening. */
  wall?: Exhibit[];
  star?: { hung: number; slot: number; line: string } | null;
}

type Exhibit = Pick<Hung, "word" | "photos"> & {
  /** Per frame: somebody misread it, so it hangs crooked. */
  crooked: boolean[];
};

interface Card {
  /** Index into teams, or -1 for the warm-up. */
  team: number;
  who: PlayerId[];
  limit: string;
  photos: (Photo | null)[];
}

/* ------------------------------------------------------------------ */
/* Who is who                                                          */
/* ------------------------------------------------------------------ */

const timesOf = (round: number) => (round === ROUNDS ? PAY.last : 1);
const teamOf = (s: State, id: PlayerId) => s.teams.findIndex((t) => t.who.includes(id));
const isFull = (t: Team) => t.frames.every((f) => f !== null);
const isBare = (t: Team) => t.frames.every((f) => f === null);
/** Everybody at the table who hasn't left. */
const everyone = (s: State) => Object.keys(s.scores).filter((id) => !s.gone.includes(id));
const here = (s: State, t: Team) => t.who.filter((id) => !s.gone.includes(id));

/** The word that is up. */
const wordUp = (s: State) => (s.up < 0 ? s.deck.warmup : s.teams[s.up].word);
const photosUp = (s: State): (Photo | null)[] => (s.up < 0 ? artOf(warmupOf(s.deck.warmup)).map((art) => ({ by: null, art })) : s.teams[s.up].frames);
const readersOf = (s: State, up = s.up) => everyone(s).filter((id) => up < 0 || !s.teams[up].who.includes(id));

/** A team's drawings, for as long as nobody there has a camera. */
const boxOf = (s: State, t: Team) => (here(s, t).some((id) => s.camera[id]) ? null : t.box);

/**
 * The catch as the room reads it. It says nothing sensible about drawings, so a
 * team that only has those gets a line of its own. While they hunt, that is a
 * team in which everybody has said no: whoever hasn't answered may still shoot,
 * and needs to know the rule.
 */
function catchOf(s: State, t: Team): string {
  const drawn = s.phase === "hunt" || s.phase === "develop" ? t.box !== null && here(s, t).every((id) => s.camera[id] === false) : t.frames.some((f) => f?.art);
  return drawn && !t.frames.some((f) => f?.clip) ? LINES.drawnOnly : limitText(t.limit);
}

/** Did their part, or at least touched their phone since the partner step before this one: the grandmother who posed for every letter, but not the phone in the coat pocket. */
const makersOf = (s: State, t: Team) => t.who.filter((id) => s.awake[id] !== undefined && s.awake[id] >= s.round - 1);

/** Somebody in a hunt who still has a frame to fill and something to fill it with. */
function hunting(s: State, id: PlayerId): boolean {
  const t = s.teams[teamOf(s, id)];
  return !!t && !isFull(t) && (s.camera[id] !== false || boxOf(s, t) !== null);
}

/* ------------------------------------------------------------------ */
/* What is said about it                                               */
/* ------------------------------------------------------------------ */

/** The reading that is on show, as the sentences want it. */
const caseUp = (s: State, r: Reading): Case => ({ word: wordUp(s), words: r.words, asked: r.asked, verdict: r.verdict, photo: photosUp(s)[r.verdict.slot], makers: s.up < 0 ? [] : s.teams[s.up].who, bodies: s.round === ROUNDS, quick: isQuick(s.teams.length) });

/** The warm-up has a line of its own for whoever fell into its trap. Everything else is put together. */
function trapLine(s: State, r: Reading): string | null {
  if (s.up >= 0 || !r.verdict.as) return null;
  const w = warmupOf(s.deck.warmup);
  const fell = r.verdict.slot === w.trap && initials(artOf(w)[w.trap])[r.verdict.as] !== undefined;
  return fell ? w.line : null;
}

/** What was read worst, all evening. */
function starOf(s: State, seats: readonly Seat[]): View["star"] {
  const missed = (h: Hung) => Object.values(h.words).filter((w) => w[h.verdict.slot] !== h.word[h.verdict.slot]).length;
  const share = (h: Hung) => missed(h) / Math.max(1, Object.keys(h.words).length) + missed(h) / 100;
  const top = s.wall
    .map((h, hung) => ({ h, hung }))
    .filter(({ h }) => missed(h) > 0 && h.photos[h.verdict.slot])
    .sort((a, b) => share(b.h) - share(a.h))[0];
  if (!top) return null;
  const { h, hung } = top;
  const { slot } = h.verdict;
  return { hung, slot, line: starLine({ word: h.word, words: h.words, asked: h.asked, verdict: h.verdict, photo: h.photos[slot], makers: h.who, bodies: h.round === ROUNDS, quick: false }, seats) };
}

/* ------------------------------------------------------------------ */
/* Turning the page                                                    */
/* ------------------------------------------------------------------ */

/** What the reading that is up is given. */
const readSeconds = (s: State) => (s.up < 0 ? FIRST_READ_SECONDS : isQuick(s.teams.length) ? QUICK_READ_SECONDS : READ_SECONDS);

/** The host has pressed +15s: this clock is neither the one we asked for nor what a relaxed table makes of it. */
const isExtended = (clock: ClockInfo, asked: number) => PACES.every((pace) => Math.abs(clock.total - asked * pace) > 0.01);

/**
 * Skip was pressed twice, or just as time ran out. The hub ignores that when
 * the step has changed, but "develop" and "lock" belong to the step before
 * them, and photos and words that are still on their way would be lost. So
 * their clock starts again, once. The next Skip counts.
 */
function isStray(s: State, table: Table): boolean {
  if ((s.phase !== "develop" && s.phase !== "lock") || s.hasty || !table.clock) return false;
  const { elapsed, total } = table.clock;
  // Screens may call time a little early, which is a lot of one second.
  if (elapsed >= Math.min(STRAY_SECONDS, total / 2)) return false;
  s.hasty = true;
  if (s.phase === "lock") s.ran += elapsed;
  table.timer(total, { steady: true });
  return true;
}

function read(s: State, up: number, table: Table): State {
  s.phase = "read";
  s.up = up;
  s.guesses = {};
  s.ran = 0;
  s.reading = null;
  s.told = null;
  s.settling = false;
  table.timer(readSeconds(s));
  return s;
}

function lock(s: State, table: Table): State {
  s.phase = "lock";
  s.hasty = false;
  s.ran += table.clock?.elapsed ?? 0;
  table.timer(LOCK_SECONDS, { steady: true });
  return s;
}

function show(s: State, table: Table): State {
  s.phase = "show";
  const word = wordUp(s);
  // Nothing in any box is the same as not having answered.
  const typed = Object.fromEntries(Object.entries(s.guesses).filter(([, g]) => /[A-Z]/.test(g.word)));
  const asked = new Set([...readersOf(s), ...Object.keys(typed)]).size;
  const r = judge(word, photosUp(s), typed, s.up < 0 ? [] : makersOf(s, s.teams[s.up]), { times: timesOf(s.round), asked, few: everyone(s).length <= 3 });
  s.reading = r;
  s.told = choose(caseUp(s, r), table.seats, s.used, table.rng);
  table.timer(showTimes(word.length, s.teams.length, r.verdict.kind).end, { steady: true });
  return s;
}

/** The next team that has something to look at, or the next round, or the end. */
function onwards(s: State, table: Table): State {
  const next = s.teams.findIndex((t, i) => i > s.up && !isBare(t) && readersOf(s, i).length > 0);
  if (next >= 0 && s.round > 0) return read(s, next, table);
  return pairs(s, table, s.round > 0 && s.teams.every(isBare));
}

function pairs(s: State, table: Table, bare = false): State {
  const ids = everyone(s);
  s.settling = false;
  s.grace = false;
  s.bare = bare;
  s.up = -1;
  s.guesses = {};
  s.reading = null;
  s.told = null;
  if (s.round >= ROUNDS || ids.length < 2) {
    s.phase = "over";
    return s;
  }
  s.phase = "pairs";
  s.round++;
  s.found = [];
  const who = pairUp(ids, s.met, table.rng);
  remember(s.met, who);
  const solo = [...s.deck.solo[s.round - 1]];
  s.teams = who.map((team, i) => {
    // Somebody without a partner gets three letters, also when the others have four.
    const word = (team.length === 1 && solo.shift()) || s.deck.words[s.round - 1][i];
    return { who: team, word, limit: s.deck.limits[s.round - 1][i], frames: [...word].map(() => null), box: null };
  });
  table.timer(s.round === 1 ? FIRST_PAIRS_SECONDS : PAIRS_SECONDS);
  return s;
}

function hunt(s: State, table: Table): State {
  s.phase = "hunt";
  s.settling = false;
  table.markSeen(s.teams.flatMap((t) => [wordId(t.word), t.limit]));
  table.timer(HUNT_SECONDS[s.round - 1]);
  return s;
}

/**
 * After every move, and when somebody comes or goes: deals the drawings to
 * teams without a camera, hurries on once nobody has anything to do, and gives
 * up on a round that nobody is left to read.
 */
function check(s: State, table: Table): State {
  if (s.phase === "pairs" || s.phase === "hunt" || s.phase === "develop") {
    if (!s.teams.some((t, i) => here(s, t).length && readersOf(s, i).length)) {
      // Nobody has seen a word yet: form new teams for the same round.
      if (s.phase === "pairs") {
        remember(s.met, s.teams.map((t) => t.who), -1);
        s.round--;
      }
      return pairs(s, table);
    }
  }
  if (s.phase === "hunt" || s.phase === "develop") {
    for (const t of s.teams) {
      const said = here(s, t).map((id) => s.camera[id]);
      if (!t.box && said.includes(false) && !said.includes(true)) t.box = drawings(t.word, s.round === ROUNDS, table.rng);
    }
  }
  const elapsed = table.clock?.elapsed ?? 0;
  const left = table.clock ? table.clock.total - elapsed : 0;
  if (s.phase === "read") {
    const readers = readersOf(s);
    // The only reader has left. Nobody would see these photos turn over.
    if (!readers.length && !Object.keys(s.guesses).length) return onwards(s, table);
    const done = readers.filter((id) => s.guesses[id]?.done).length;
    if (done === readers.length) return lock(s, table);
    const more = Math.max(HURRY_SECONDS, (s.up < 0 ? FIRST_READ_AT_LEAST : READ_AT_LEAST) - elapsed);
    if (!s.settling && done * 2 >= readers.length) {
      s.settling = true;
      // What the host has just given to somebody slow isn't taken away again.
      if (left > more && !(table.clock && isExtended(table.clock, readSeconds(s)))) {
        s.ran += elapsed;
        table.timer(more);
      }
    }
    return s;
  }
  if (s.settling) return s;
  const hurry = (seconds: number) => {
    s.settling = true;
    if (left > seconds) table.timer(seconds);
  };
  if (s.phase === "pairs" && !lost(s).length) hurry(GO_SECONDS);
  if (s.phase === "hunt" && s.teams.every((t) => isFull(t) || !here(s, t).length)) hurry(RETAKE_SECONDS);
  return s;
}

/** Who hasn't found their partner yet. */
const lost = (s: State) => s.teams.flatMap((t) => here(s, t)).filter((id) => !s.found.includes(id));

/* ------------------------------------------------------------------ */

const slot = z.number().int().min(0).max(3);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("ready"), camera: z.boolean() }),
    z.object({ type: z.literal("snap"), slot, clip: z.string().regex(/^[a-z0-9]{8,24}$/) }),
    z.object({ type: z.literal("draw"), slot, art: z.string().max(12) }),
    z.object({ type: z.literal("read"), word: z.string().regex(/^[A-Z.]{3,4}$/), at: z.number().min(0).max(600), done: z.boolean() }),
  ]),

  start(table) {
    const deck = drawDeck(table.seen, table.rng, table.options.short === true);
    table.markSeen([warmupId(deck.warmup)]);
    const gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    return read(
      { phase: "read", round: 0, deck, teams: [], met: {}, gone, found: [], camera: {}, awake: {}, settling: false, grace: false, bare: false, up: -1, guesses: {}, ran: 0, reading: null, told: null, used: [], wall: [], scores: zeros(table.seats) },
      -1,
      table,
    );
  },

  move(s, me, move, table) {
    const team = s.teams[teamOf(s, me)] as Team | undefined;

    if (move.type === "read") {
      if (s.phase !== "read" && s.phase !== "lock") return refuse("Too late, the frames are turning.");
      if (s.up >= 0 && team === s.teams[s.up]) return refuse("Those are yours. Say nothing.");
      const was = s.guesses[me];
      // Boxes that were held up on the way, and arrive after the button or after newer ones, change nothing.
      if (was?.done) return move.done ? refuse("You have locked it in.") : s;
      if (was && !move.done && move.at < was.said) return s;
      const letters = wordUp(s).length;
      if (move.word.length !== letters) return refuse(`This one has ${letters === 3 ? "three" : "four"} letters.`);
      if (move.done && move.word.includes(".")) return refuse("There is still an empty box. Guess.");
      // Half a word that is only passing through isn't worth a scolding. It just isn't kept.
      if (isRude(move.word)) return move.done ? refuse("Not on this TV.") : s;
      const at = fairTime(move.at, s.ran + (table.clock?.elapsed ?? 0));
      // The button pressed late doesn't make a word later that has been here for a while.
      s.guesses[me] = { word: move.word, at: was?.word === move.word ? Math.min(was.at, at) : at, said: move.at, done: move.done };
      // A phone sends its boxes by itself when time runs out. Empty ones are nobody's doing.
      if (/[A-Z]/.test(move.word)) s.awake[me] = s.round;
      return s.phase === "read" ? check(s, table) : s;
    }

    if (!team) return refuse("You are reading this round. Watch the TV.");
    if (move.type === "ready") {
      if (s.phase !== "pairs" && s.phase !== "hunt" && s.phase !== "develop") return refuse("The photos are already up.");
      if (!s.found.includes(me)) s.found.push(me);
      s.camera[me] = move.camera;
      s.awake[me] = s.round;
      return check(s, table);
    }

    if (s.phase === "pairs") return refuse("Wait for your word.");
    if (s.phase !== "hunt" && s.phase !== "develop") return refuse("Too late, the photos are already up.");
    if (move.slot >= team.frames.length) return refuse("There is no such frame.");
    if (move.type === "snap") {
      if (s.teams.some((t) => t.frames.some((f, i) => f?.clip === move.clip && !(t === team && i === move.slot)))) return refuse("That photo is already in a frame. Take another.");
      team.frames[move.slot] = { by: me, clip: move.clip };
      s.camera[me] = true;
    } else {
      if (team.box && !boxOf(s, team)) return refuse("There is a camera on your team now. No more drawings.");
      if (!team.box?.[move.slot]?.includes(move.art)) return refuse("That drawing isn't in your box.");
      team.frames[move.slot] = { by: me, art: move.art };
      s.camera[me] ??= false;
    }
    s.awake[me] = s.round;
    return check(s, table);
  },

  timeout(s, table) {
    if (isStray(s, table)) return s;
    if (s.phase === "pairs") {
      if (!s.grace && lost(s).length) {
        s.grace = true;
        table.timer(LOCK_SECONDS, { steady: true });
        return s;
      }
      return check(hunt(s, table), table);
    }
    if (s.phase === "hunt") {
      s.phase = "develop";
      s.hasty = false;
      // Steady: +15s pressed a moment too late would only be fifteen more seconds of darkness, without a camera.
      table.timer(s.teams.every(isFull) ? DEVELOP_FULL_SECONDS : DEVELOP_SECONDS, { steady: true });
      return s;
    }
    if (s.phase === "develop") return onwards(s, table);
    if (s.phase === "read") return lock(s, table);
    if (s.phase === "lock") return show(s, table);
    if (s.phase === "show" && s.reading) {
      pay(s.scores, s.reading.points);
      if (s.up >= 0) {
        const t = s.teams[s.up];
        const { words, asked, verdict } = s.reading;
        s.wall.push({ round: s.round, who: t.who, word: t.word, photos: t.frames, words, asked, verdict });
      }
      return onwards(s, table);
    }
    return s;
  },

  roster(s, table) {
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    for (const seat of table.seats) s.scores[seat.id] ??= 0;
    if (s.phase === "pairs" || s.phase === "hunt") {
      // Whoever arrives now helps the smallest team, instead of watching a minute of other people running.
      for (const id of everyone(s).filter((x) => teamOf(s, x) < 0)) {
        const small = s.teams.filter((t) => t.who.length < TEAM_MAX && here(s, t).length).sort((a, b) => here(s, a).length - here(s, b).length)[0];
        if (small) squeezeIn(s.met, small.who, id);
      }
    }
    return check(s, table);
  },

  view(s, me, table) {
    const team = me ? teamOf(s, me) : -1;
    const t = s.teams[team] as Team | undefined;
    const up = s.phase === "read" || s.phase === "lock" || s.phase === "show";
    const reads = me !== null && up && !(s.up >= 0 && team === s.up);
    const said = (id: PlayerId) => s.camera[id] ?? null;
    return {
      phase: s.phase,
      round: s.round,
      rounds: ROUNDS,
      times: timesOf(s.round),
      kind: s.round === 0 ? "drawn" : s.round === ROUNDS ? "bodies" : "things",
      teams: s.teams.map((x) => ({ who: x.who, limit: catchOf(s, x), filled: x.frames.map((f) => f !== null) })),
      found: s.found,
      settling: s.settling,
      bare: s.phase === "pairs" && s.bare,
      card: up ? { team: s.up, who: s.up < 0 ? [] : s.teams[s.up].who, limit: s.up < 0 ? "" : catchOf(s, s.teams[s.up]), photos: photosUp(s) } : null,
      ran: s.ran,
      in: Object.keys(s.guesses).filter((id) => s.guesses[id].done),
      scores: s.scores,
      ...(t && s.phase !== "over"
        ? { mine: { team, word: s.phase === "pairs" ? null : t.word, limit: catchOf(s, t), frames: t.frames, box: said(me!) === false ? boxOf(s, t) : null, camera: said(me!), partners: Object.fromEntries(t.who.filter((id) => id !== me).map((id) => [id, said(id)])) } }
        : {}),
      ...(me && up ? { role: reads ? ("read" as const) : ("make" as const) } : {}),
      ...(me && s.guesses[me] ? { guess: { word: s.guesses[me].word, done: s.guesses[me].done } } : {}),
      ...(s.phase === "show" && s.reading ? { show: { word: wordUp(s), reading: s.reading, ...spoken(s, s.reading, table.seats), teams: s.teams.length } } : {}),
      ...(me === null && (s.phase === "develop" || (s.phase === "hunt" && s.settling)) ? { preload: s.teams.flatMap((x) => x.frames.flatMap((f) => f?.clip ?? [])).sort() } : {}),
      ...(s.phase === "over"
        ? {
            wall: s.wall.map(({ word, photos, words }) => ({ word, photos, crooked: photos.map((p, i) => !!p && Object.values(words).some((w) => w[i] !== word[i])) })),
            star: starOf(s, table.seats),
          }
        : {}),
    };
  },

  step: (s) => (s.phase === "pairs" || s.phase === "over" ? `${s.phase}:${s.round}` : s.phase === "hunt" || s.phase === "develop" ? `hunt:${s.round}` : `${s.phase === "show" ? "show" : "read"}:${s.round}:${s.up + 1}`),

  waiting(s) {
    if (s.phase === "pairs") return lost(s);
    if (s.phase === "hunt") return everyone(s).filter((id) => hunting(s, id));
    if (s.phase === "read") return readersOf(s).filter((id) => !s.guesses[id]?.done);
    return [];
  },

  scores: (s) => s.scores,

  results(s, seats) {
    return s.phase === "over" ? standings(s.scores, seats) : null;
  },

  bot: playBot,
});

/** The verdict and the question to the room. */
function spoken(s: State, r: Reading, seats: readonly Seat[]): { line: string; ask: string | null } {
  if (!s.told) return { line: "", ask: null };
  const said = speak(caseUp(s, r), s.told, seats);
  return { ...said, line: trapLine(s, r) ?? said.line };
}
