/**
 * Woodpecker. You knock the rhythm of a song everybody knows and nobody can
 * hear it, until you knock it again and your phone adds the notes, on an
 * instrument that somebody else has picked for you.
 *
 * A turn: curtain, live (the performer taps), replay (the TV plays it back and
 * the others pick a title), tail (once more, for whoever is late), count; then
 * live and replay again with notes, and the reveal. In the last round nobody
 * performs: "relay" hands each tune round all the phones.
 *
 * `locked` is the second at the end of a question in which nothing can be
 * changed on screen any more but taps that were already on their way still
 * count. That is why it doesn't change the step().
 */

import { z } from "zod";
import { pickOne, shuffle } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { names, pay, standings, zeros, type Scores } from "@/party/rules";
import { bot } from "./bot";
import { board, countOf, inTime, lineOf, perfect, sing, split, syllables, tidy, twins, within, type Part } from "./engine";
import { VOICE_IDS, type VoiceId } from "./instruments";
import { GRADED } from "./lines";
import { AGAIN_MS, COUNT, LAST_SONGS, LAST_SPEED, LEAD, playTimes, revealTimes, SECONDS, type Sound, type Tapped } from "./timing";
import { TUNE, TUNES, type Tune } from "./tunes";

/** For hearing it in the knocks and for hearing it in the notes. The performer gets the same, for each person who does. */
const POINTS = { knocks: 3, notes: 1 } as const;
/** With a single listener, both would always score the same, and the turns would decide nothing. */
const performerPoints = (listeners: number): number => (listeners === 1 ? 2 : POINTS.knocks);
/** From this many people on there have been so many turns that the last round has to count for more. */
const BIG_TABLE = 6;
/** What a song of the last round is multiplied by. The very last one counts double again. */
export const lastTimes = (players: number, song: number): number => (players >= BIG_TABLE ? 3 : 2) * (song === LAST_SONGS - 1 ? 2 : 1);

/** What somebody can be waiting for or watching. "relay" is the last round's playback. */
export type Phase = "voice" | "song" | "curtain" | "live" | "replay" | "relay" | "tail" | "count" | "reveal" | "last" | "over";

export interface PlayedPart extends Part {
  /** Whose speaker it comes from. The TV plays for phones that can't. */
  on: "phone" | "tv";
}

/** Something that sounds in this phase. Whenever a view has one, it is being played. */
export interface Play extends Tapped {
  taps: number[];
  /** Second pass: the notes. Without it, knocks. */
  tune?: Sound[];
  /** The woodpecker plays it, and not the performer. */
  stand: boolean;
  /** Last round: whose instrument has which taps. */
  parts?: PlayedPart[];
}

export interface Reveal {
  title: string;
  syllables: string[];
  /** The tune under the reveal. `stand`: this is how it goes, because it hasn't been heard properly yet. Null if it has. */
  play: Play | null;
  /** Who heard it in the knocks, who needed the notes, and who never did. */
  knocks: PlayerId[];
  needed: PlayerId[];
  never: PlayerId[];
  /** What people took the knocks for, if it was something else. */
  instead: Record<PlayerId, string>;
  said: number | null;
  of: number;
  /** How well it was knocked, 0 to 100. Null if the performer didn't. */
  inTime: number | null;
  /** Another title on the board with exactly the same rhythm. Whoever took it for that one (`who`) heard it right, and is in `knocks`. */
  twin: { title: string; who: PlayerId[] } | null;
  points: Scores;
}

/** What is left of a performance when it is over. */
interface Done {
  song: string;
  inTime: number | null;
  heard: number;
  of: number;
}

export interface State {
  phase: Phase;
  locked: boolean;
  /** Everyone is in and the short clock has started. Whatever was being played has broken off, and answers can still be changed. */
  settling: boolean;
  /** 1: knocks. 2: notes. */
  pass: 1 | 2;
  /** Place in `order`; from order.length on, the songs of the last round. */
  turn: number;
  /** Who performs when. Everybody picks the instrument of whoever comes after them, and the last one that of the first. */
  order: PlayerId[];
  /** Somebody has got as far as the pad, so the game needn't be explained again. */
  opened: boolean;
  /** What everybody performs on, and who has had a say in that. */
  voices: Record<PlayerId, VoiceId>;
  picked: PlayerId[];
  /** Somebody tapped an instrument that was gone: which one, and all that were gone at that moment. */
  bumped: Record<PlayerId, { wanted: VoiceId; gone: VoiceId[] }>;
  /** Their phone makes no sound, so the TV plays their part. */
  quiet: PlayerId[];
  offers: Record<PlayerId, string[]>;
  songs: Record<PlayerId, string>;
  last: string[];
  board: string[];
  /** The performer's first tap has landed. */
  begun: boolean;
  /** What is being played in this pass, in ms from the first tap. */
  taps: number[] | null;
  /** What was knocked in the first pass. */
  knocks: number[] | null;
  /** Did the performer tap it themselves, in each pass? If not, there is nothing to be paid for. */
  own: [boolean, boolean];
  /** The TV has played the notes as they are written. */
  proper: boolean;
  said: number | null;
  first: Record<PlayerId, string>;
  second: Record<PlayerId, string>;
  /** Who had it from the knocks. Known once they have been counted. */
  heard: PlayerId[];
  /** How many were guessing when the knocks were counted, and whoever has come back since. */
  asked: number;
  parts: PlayedPart[];
  /** Whose instruments have been heard in the last round. */
  played: PlayerId[];
  reveal: Reveal | null;
  scores: Scores;
  /** Everybody who has performed. For the awards and the encore. */
  done: Record<PlayerId, Done>;
  /** Left the room. */
  away: PlayerId[];
}

export type Move =
  | { type: "voice"; voice: VoiceId }
  | { type: "quiet"; quiet: boolean }
  | { type: "song"; song: string }
  /** The performer's first tap has landed, so the TV can stop asking for it. */
  | {
      type: "begin";
      /** Once more from the first syllable, because the game was paused in the middle of the song. */
      again?: boolean;
    }
  | { type: "taps"; at: number[] }
  | { type: "say"; n: number }
  | { type: "guess"; title: string };

export interface Title {
  id: string;
  title: string;
  /** What people call it who don't know what it is called. Small, under the title. */
  aka?: string;
}

/** The performer's sheet music. */
export interface Act {
  title: string;
  /** "Jin-", "gle", "bells,": one tap each. */
  syllables: string[];
  /**
   * What each tap sings. Pass 1 must not play it. `then`: the syllable goes on
   * to a second note by itself, `after` seconds after the tap.
   */
  notes: { note: number; then?: { note: number; after: number } }[];
  /** When each tap would come if it were sung properly, in ms: use it to space the syllables. */
  at: number[];
}

export interface Me {
  role: "performer" | "guesser";
  quiet: boolean;
  /** The instrument step: who I am picking for, what they are on so far, and what I wanted that was gone (with everything else that was). */
  gift?: { to: PlayerId; voice?: VoiceId; wanted?: VoiceId; gone: VoiceId[] };
  /** What I play. Only once everybody may know. */
  voice?: VoiceId;
  /** Two songs to choose from, and the one chosen. */
  offers?: (Title & { words: string })[];
  song?: string;
  act?: Act;
  /** The performer knocked it themselves in the first pass. */
  tapped?: boolean;
  /** Set when the performer can be asked "how many of them got that?": the most they can say. */
  ask?: number;
  said?: number;
  /** This pass's answer. */
  guess?: string;
  /** After the count: whether the answer to the knocks was right. */
  heard?: boolean;
  /** The title it turned out not to be. */
  struck?: string;
  /** Last round: the taps this phone plays by itself, in ms from the first tap of the song. Notes only in the second pass. */
  part?: { lead: number; taps: number[]; tune?: Sound[] };
}

export interface View {
  phase: Phase;
  /** Hands off. On the TV also in the moment before, when the last answer has just come in and phones can still change theirs. */
  locked: boolean;
  pass: 1 | 2;
  /** Which performance this is, from 1, and how many there are. `first`: explain the game. Null once the last round has begun. */
  turn: { n: number; of: number; first: boolean } | null;
  /** What this song's points are multiplied by, and what that makes them. `performer`: for each person who hears the knocks. */
  times: number;
  worth: { knocks: number; notes: number; performer: number };
  /** Which song of the last round, from 1. */
  last: { n: number; of: number } | null;
  scores: Scores;
  /** The instruments that everybody may know: whoever has got as far as their notes. All of them from the last round on. */
  voices: Record<PlayerId, VoiceId>;
  /** Who picked the performer's instrument, from the moment it is known. Null if nobody did. */
  thanks?: PlayerId | null;
  quiet: PlayerId[];
  performer: PlayerId | null;
  /** While somebody performs: whether their first tap has landed. */
  begun?: boolean;
  /** Who has answered what is being asked now. */
  in: PlayerId[];
  /** The twelve titles, in alphabetical order. */
  board?: Title[];
  /** What sounds in this phase (replay, relay, tail). Gone the moment it is locked. */
  play?: Play;
  /** From the count on, while there is a second pass: who heard it, but not what it was. `stand`: the woodpecker knocked, so nobody was asked for a number. */
  count?: { heard: PlayerId[]; of: number; said: number | null; stand: boolean };
  reveal?: Reveal;
  /** When it is over: one or two of tonight's songs, played properly. First that of whoever nobody understood, then that of the best of those who performed. Never empty. */
  encore?: { by: PlayerId; title: string; taps: number[]; tune: Sound[] }[];
  /** Two awards. `best.by` null: the woodpecker. `least` null: everybody was understood. */
  awards?: { best: { by: PlayerId | null; inTime: number }; least: { by: PlayerId; heard: number; of: number } | null };
  /** On a player's own phone. */
  me?: Me;
}

/* ------------------------------------------------------------------ */
/* Who, and what                                                       */
/* ------------------------------------------------------------------ */

const isLast = (s: State) => s.turn >= s.order.length;
const performerOf = (s: State): PlayerId | null => (s.turn < 0 || isLast(s) ? null : s.order[s.turn]);
const here = (s: State): PlayerId[] => Object.keys(s.scores).filter((id) => !s.away.includes(id));
/** Everybody who guesses this song. */
const guessers = (s: State): PlayerId[] => here(s).filter((id) => id !== performerOf(s));
/** Everybody's victim, and everybody's culprit. */
const victimOf = (s: State, id: PlayerId): PlayerId => s.order[(s.order.indexOf(id) + 1) % s.order.length];
const culpritOf = (s: State, id: PlayerId): PlayerId => s.order[(s.order.indexOf(id) + s.order.length - 1) % s.order.length];

function tuneOf(s: State): Tune {
  const by = performerOf(s);
  return TUNE[by ? (s.songs[by] ?? s.offers[by][0]) : s.last[Math.min(s.turn - s.order.length, s.last.length - 1)]];
}

const timesOf = (s: State) => (isLast(s) ? lastTimes(s.order.length, Math.min(LAST_SONGS - 1, s.turn - s.order.length)) : 1);
const answers = (s: State) => (s.pass === 1 ? s.first : s.second);
/** Who may still answer: everybody at first, then whoever didn't hear it in the knocks. */
const open = (s: State) => (s.pass === 1 ? guessers(s) : guessers(s).filter((id) => !s.heard.includes(id)));
const late = (s: State) => open(s).filter((id) => !answers(s)[id]);
const canSay = (s: State) => s.pass === 1 && s.own[0] && (s.phase === "replay" || s.phase === "tail");
/** The instrument is a surprise for the whole room, its player included, until its first note. */
const unwrapped = (s: State) => s.pass === 2 && (s.phase === "live" ? s.begun : s.phase !== "count");

function waiting(s: State): PlayerId[] {
  if (s.phase === "voice") return here(s).filter((id) => !s.picked.includes(id));
  if (s.phase === "song") return here(s).filter((id) => !s.songs[id]);
  const by = performerOf(s);
  // From their first tap on nobody hurries them: the TV ticks through the last seconds of whoever it waits for, right into the song.
  if (s.phase === "live") return by && !s.taps && !s.begun && !s.away.includes(by) ? [by] : [];
  // The performer may still name a number in the tail, but it pays nothing and nobody waits for it.
  if (s.phase === "tail" || s.phase === "relay") return late(s);
  if (s.phase !== "replay") return [];
  return by && canSay(s) && s.said === null && !s.away.includes(by) ? [...late(s), by] : late(s);
}

/* ------------------------------------------------------------------ */
/* What sounds                                                         */
/* ------------------------------------------------------------------ */

/** What is played in this phase, if anything. The clock of the phase is set by the same thing. */
function playOf(s: State): Play | null {
  // When the clock starts again at 0, whatever was playing must not.
  if (!s.taps || s.locked || s.settling || (s.phase !== "replay" && s.phase !== "relay" && s.phase !== "tail")) return null;
  const tune = tuneOf(s);
  const notes = s.pass === 2;
  const parts = isLast(s) ? { parts: s.parts } : {};
  if (s.phase === "tail") {
    // The woodpecker does it once more: the same knocks, or, once there are notes, the way they are written.
    const taps = within(notes && !isLast(s) ? perfect(tune) : s.taps, AGAIN_MS);
    return { taps, ...(notes ? { tune: sing(tune, taps), ...(isLast(s) ? { parts: s.parts.map((p) => ({ ...p, on: "tv" as const })) } : {}) } : {}), lead: LEAD.again, stand: true };
  }
  const lead = s.phase === "replay" ? LEAD.replay : notes ? LEAD.relayNotes : LEAD.relayKnocks;
  return { taps: s.taps, ...(notes ? { tune: sing(tune, s.taps) } : {}), ...parts, lead, stand: !isLast(s) && !s.own[s.pass - 1] };
}

/** In the last round: which parts come from their owner's phone, and which from the TV. */
function speakers(s: State, table: Table): void {
  const loud = (id: PlayerId) => !s.quiet.includes(id) && !s.away.includes(id) && table.seats.some((x) => x.id === id && !x.bot && x.connected);
  s.parts = s.parts.map((p) => ({ ...p, on: loud(p.by) ? "phone" : "tv" }));
}

/* ------------------------------------------------------------------ */
/* One thing after another                                             */
/* ------------------------------------------------------------------ */

function lock(s: State, table: Table): State {
  s.locked = true;
  table.timer(SECONDS.lock, { steady: true });
  return s;
}

function to(s: State, phase: Phase): State {
  s.phase = phase;
  s.locked = false;
  s.settling = false;
  return s;
}

/** The next performer who is still here, then the last round, then the end. */
function next(s: State, table: Table): State {
  s.turn++;
  while (!isLast(s) && (s.away.includes(s.order[s.turn]) || guessers(s).length === 0)) s.turn++;
  Object.assign(s, blank());
  if (s.turn >= s.order.length + LAST_SONGS) return to(s, "over");
  if (s.turn === s.order.length) {
    to(s, "last");
    table.timer(SECONDS.last, { steady: true });
    return s;
  }
  if (isLast(s)) return relay(s, table);
  deal(s, table);
  to(s, "curtain");
  table.timer(s.opened ? SECONDS.curtain : SECONDS.firstCurtain, { steady: true });
  return s;
}

/** Everything that starts afresh with a song. */
const blank = () => ({ pass: 1 as const, begun: false, taps: null, knocks: null, own: [false, false] as [boolean, boolean], proper: false, said: null, first: {}, second: {}, heard: [], asked: 0, parts: [], board: [], reveal: null });

function deal(s: State, table: Table): void {
  const tune = tuneOf(s);
  const theirs = [...s.order.map((id) => s.songs[id] ?? s.offers[id][0]), ...s.last];
  // A song that is still to come may hang here as a wrong title. If none ever did, every title that has hung before would be wrong for the rest of the evening.
  s.board = board(tune, { carols: !!table.options.carols, played: new Set(theirs.slice(0, s.turn)), rather: new Set(Object.values(s.offers).flat().filter((id) => !theirs.includes(id))) }, table.rng);
  table.markSeen([tune.id]);
}

/**
 * The performer's turn at the pad. Somebody who has left isn't waited for: the
 * woodpecker starts at once. A phone that is asleep gets the time to pick it
 * up, but not a second time if nobody did.
 */
function live(s: State, table: Table): State {
  const by = performerOf(s)!;
  to(s, "live");
  s.opened = true;
  s.begun = false;
  s.taps = null;
  const awake = table.seats.some((x) => x.id === by && x.connected);
  if (s.away.includes(by) || (!awake && s.pass === 2 && !s.own[0])) return tapped(s, table);
  table.timer(awake ? SECONDS.begin : SECONDS.pickUp);
  return s;
}

/** The TV plays what was tapped, and the others answer. */
function replay(s: State, table: Table): State {
  to(s, "replay");
  table.timer(playTimes(playOf(s)!).end, { steady: true });
  return s;
}

/** The last round: every phone plays a stretch of the tune by itself. */
function relay(s: State, table: Table): State {
  to(s, "relay");
  if (s.pass === 1) {
    const tune = tuneOf(s);
    deal(s, table);
    s.taps = perfect(tune, LAST_SPEED[s.turn - s.order.length]);
    // Whoever hasn't been heard yet comes first, so that everybody's instrument gets its turn.
    const ring = s.order.filter((id) => !s.away.includes(id)).sort((a, b) => Number(s.played.includes(a)) - Number(s.played.includes(b)));
    s.parts = split(tune, ring).map((p) => ({ ...p, on: "tv" }));
    s.played.push(...s.parts.map((p) => p.by));
  }
  speakers(s, table);
  table.timer(playTimes(playOf(s)!).end, { steady: true });
  return s;
}

/** The knocks have been answered. */
function count(s: State, table: Table): State {
  const tune = tuneOf(s);
  s.asked = guessers(s).length;
  s.heard = guessers(s).filter((id) => s.first[id] === tune.id);
  s.knocks = s.taps;
  s.pass = 2;
  if (isLast(s)) return open(s).length > 0 ? relay(s, table) : reveal(s, true, table);
  to(s, "count");
  table.timer(COUNT.end, { steady: true });
  return s;
}

/** `play`: the TV hasn't played the notes yet, because everybody had answered. */
function reveal(s: State, play: boolean, table: Table): State {
  const tune = tuneOf(s);
  const by = performerOf(s);
  const times = timesOf(s);
  // Whoever took it for a song with exactly the same knocks has heard them perfectly well.
  const twin = s.board.map((id) => TUNE[id]).find((t) => twins(t, tune)) ?? null;
  const took = twin ? open(s).filter((id) => s.first[id] === twin.id) : [];
  const knocks = [...s.heard, ...took];
  const needed = open(s).filter((id) => !took.includes(id) && s.second[id] === tune.id);
  const never = open(s).filter((id) => !took.includes(id) && !needed.includes(id));
  const right = by && s.own[0] ? inTime(s.knocks!, tune) : null;

  const points = Object.fromEntries(Object.keys(s.scores).map((id) => [id, (knocks.includes(id) ? POINTS.knocks : needed.includes(id) ? POINTS.notes : 0) * times]));
  if (by) points[by] = (s.own[0] ? knocks.length * performerPoints(s.asked) : 0) + (s.own[1] ? needed.length * POINTS.notes : 0);
  if (by && (s.own[0] || s.own[1])) s.done[by] = { song: tune.id, inTime: right, heard: knocks.length, of: s.asked };

  // Somebody still doesn't know it, or it came out as jazz, or only half of it did: then the room gets to hear how it goes.
  const muddled = never.length > 0 || s.taps!.length < countOf(tune) || (right !== null && right < GRADED);
  const how = by !== null && muddled && !s.proper;
  const taps = how ? perfect(tune) : play ? s.taps : null;
  s.reveal = {
    title: tune.title,
    syllables: syllables(tune.words),
    play: taps && { taps, tune: sing(tune, taps), lead: LEAD.reveal, stand: how || (by !== null && !s.own[1]), ...(by ? {} : { parts: s.parts.map((p) => ({ ...p, on: "tv" as const })) }) },
    knocks,
    needed,
    never,
    instead: Object.fromEntries(open(s).flatMap((id) => (s.first[id] ? [[id, TUNE[s.first[id]].title]] : []))),
    said: s.said,
    of: s.asked,
    inTime: right,
    twin: twin && { title: twin.title, who: took },
    points,
  };
  to(s, "reveal");
  table.timer(revealTimes(s.reveal.play).end, { steady: true });
  return s;
}

/** The performer's taps are in, or their time is up without any (or with so few that nobody could call it a song). */
function tapped(s: State, table: Table): State {
  const tune = tuneOf(s);
  if (s.pass === 1) {
    s.taps ??= perfect(tune);
    return replay(s, table);
  }
  if (!s.taps) {
    const theirs = s.own[0] && s.knocks!.length === countOf(tune);
    s.taps = theirs ? s.knocks : perfect(tune);
    s.proper = !theirs && late(s).length > 0;
  }
  // Everybody has answered already: the TV plays it under the reveal instead.
  return late(s).length === 0 ? reveal(s, true, table) : replay(s, table);
}

/** The page has been read, or the question has been answered. */
function onward(s: State, table: Table): State {
  switch (s.phase) {
    case "voice": {
      const spare = shuffle(VOICE_IDS, table.rng).filter((v) => !Object.values(s.voices).includes(v));
      for (const id of s.order) if (!s.voices[id]) s.voices[id] = spare.shift() ?? pickOne(VOICE_IDS, table.rng);
      to(s, "song");
      table.timer(SECONDS.song);
      return s;
    }
    case "song":
      return next(s, table);
    case "reveal":
      pay(s.scores, s.reveal!.points);
      return next(s, table);
    case "curtain":
    case "count":
      // Also for somebody who didn't knock: the woodpecker has shown them how, and they still have a goose to play.
      return live(s, table);
    case "live":
      return tapped(s, table);
    case "tail":
      // Nobody cut it short, so the notes have been heard as they are written.
      if (s.pass === 2 && late(s).length > 0) s.proper = true;
      return s.pass === 1 ? count(s, table) : reveal(s, false, table);
    case "replay":
    case "relay":
      return s.pass === 1 ? count(s, table) : reveal(s, false, table);
    case "last":
      return relay(s, table);
    default:
      return s;
  }
}

/** Has everybody answered? Then don't make them wait, but leave the last one time to notice that it was the wrong button. */
function hurry(s: State, table: Table): State {
  if (s.locked || s.settling || waiting(s).length > 0) return s;
  if (s.phase === "voice" || s.phase === "song") {
    s.settling = true;
    table.timer(SECONDS.settle);
  } else if (s.phase === "tail" || (s.phase === "replay" && s.pass === 2)) {
    // Whatever was being played breaks off here.
    s.proper = false;
    s.settling = true;
    table.timer(SECONDS.rethink, { steady: true });
  }
  return s;
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

/**
 * Two songs for everybody and two for the last round, all different, the ones
 * this family hasn't had for longest first. One of the two is always a song
 * that everybody knows.
 */
function songbook(table: Table): Pick<State, "offers" | "last"> {
  let fresh = shuffle(TUNES, table.rng)
    .filter((t) => t.fame < 3 && (table.options.carols || !t.carol))
    .sort((a, b) => (table.seen[a.id] ?? 0) - (table.seen[b.id] ?? 0));
  const draw = (ok: (t: Tune) => boolean): string => {
    const t = fresh.find(ok) ?? fresh[0];
    // The alphabet and the little star are one melody, and one evening needs it once.
    fresh = fresh.filter((o) => o !== t && (!t.sameTuneAs || o.sameTuneAs !== t.sameTuneAs));
    return t.id;
  };
  // Long enough for everybody's phone to have three taps somewhere in the last round.
  const taps = Math.max(10, 3 * Math.ceil(table.seats.length / LAST_SONGS));
  const last = Array.from({ length: LAST_SONGS }, () => draw((t) => t.fame === 1 && countOf(t) >= taps));
  const famous = Object.fromEntries(table.seats.map((x) => [x.id, draw((t) => t.fame === 1)]));
  const offers = Object.fromEntries(table.seats.map((x) => [x.id, shuffle([famous[x.id], draw((t) => countOf(t) !== countOf(TUNE[famous[x.id]]))], table.rng)]));
  return { offers, last };
}

const titleOf = (id: string): Title => ({ id, title: TUNE[id].title, ...(TUNE[id].aka ? { aka: TUNE[id].aka } : {}) });

/* ------------------------------------------------------------------ */
/* What each screen gets                                               */
/* ------------------------------------------------------------------ */

function encore(s: State): NonNullable<View["encore"]> {
  // Not more than two: people are waiting for their points, and for the plaque they will quote tomorrow.
  const best = s.order.filter((id) => s.done[id]).sort((a, b) => s.scores[b] - s.scores[a])[0];
  const played = [...new Set([awards(s).least?.by, best])].flatMap((by) => (by ? [{ by, song: s.done[by].song }] : []));
  // If nobody did, there is still the song that ended the last round.
  return (played.length ? played : [{ by: s.order[0], song: s.last[s.last.length - 1] }]).map(({ by, song }) => {
    const taps = perfect(TUNE[song]);
    return { by, title: TUNE[song].title, taps, tune: sing(TUNE[song], taps) };
  });
}

/** The best knocker, and the one nobody understood. It takes no ear to win either. */
function awards(s: State): NonNullable<View["awards"]> {
  const all = s.order.filter((id) => s.done[id] && s.done[id].inTime !== null).map((by) => ({ by, inTime: s.done[by].inTime!, heard: s.done[by].heard, of: s.done[by].of, share: s.done[by].heard / Math.max(1, s.done[by].of) }));
  const best = all.filter((x) => x.inTime >= GRADED).sort((a, b) => b.inTime - a.inTime || a.share - b.share)[0];
  // Of two who weren't understood, the one who knocked it better has more to complain about.
  const least = all.filter((x) => x.heard < x.of).sort((a, b) => a.share - b.share || b.inTime - a.inTime)[0];
  return { best: best ? { by: best.by, inTime: best.inTime } : { by: null, inTime: 100 }, least: least ? { by: least.by, heard: least.heard, of: least.of } : null };
}

function known(s: State): Record<PlayerId, VoiceId> {
  if (s.phase === "voice" || s.phase === "song") return {};
  const ids = isLast(s) ? s.order : s.order.slice(0, s.turn + (unwrapped(s) ? 1 : 0));
  return Object.fromEntries(ids.map((id) => [id, s.voices[id]]));
}

function act(s: State): Act {
  const t = tuneOf(s);
  const at = perfect(t);
  // The second note of a slur keeps to the speed they knocked it at.
  const pace = s.own[0] && s.knocks?.length === at.length ? s.knocks : at;
  const tune = sing(t, pace);
  return {
    title: t.title,
    syllables: syllables(t.words),
    at,
    notes: at.map((_, i) => {
      const [one, two] = tune.filter((n) => n.tap === i);
      return { note: one.note, ...(two ? { then: { note: two.note, after: Math.round(two.at - pace[i]) / 1000 } } : {}) };
    }),
  };
}

function mine(s: State, id: PlayerId): Me {
  const playing = performerOf(s) === id;
  const me: Me = { role: playing ? "performer" : "guesser", quiet: s.quiet.includes(id) };
  if (s.phase === "voice") {
    const to = victimOf(s, id);
    const bump = s.bumped[id];
    return { ...me, gift: { to, ...(s.picked.includes(id) ? { voice: s.voices[to] } : {}), ...(bump ? { wanted: bump.wanted } : {}), gone: bump?.gone ?? [] } };
  }
  if (s.phase === "song" || s.phase === "over") return { ...me, offers: s.offers[id].map((x) => ({ ...titleOf(x), words: lineOf(TUNE[x]) })), song: s.songs[id], ...(s.phase === "over" ? { voice: s.voices[id] } : {}) };
  const voice = known(s)[id] ?? (playing && s.phase === "live" && s.pass === 2 ? s.voices[id] : undefined);
  if (voice) me.voice = voice;
  if (s.phase === "last" || s.phase === "reveal") return me;
  if (playing) return { ...me, act: act(s), tapped: s.own[0], ...(canSay(s) ? { ask: guessers(s).length } : {}), ...(s.said !== null ? { said: s.said } : {}) };
  me.guess = answers(s)[id];
  if (s.pass === 2) {
    me.heard = s.heard.includes(id);
    if (!me.heard) me.struck = s.first[id];
  }
  const part = s.phase === "relay" && !s.locked && s.parts.find((p) => p.by === id && p.on === "phone");
  if (part) {
    const { lead, taps, tune } = playOf(s)!;
    me.part = { lead, taps: taps.slice(part.from, part.to), ...(tune ? { tune: tune.filter((n) => n.tap >= part.from && n.tap < part.to) } : {}) };
  }
  return me;
}

/* ------------------------------------------------------------------ */
/* The rules                                                           */
/* ------------------------------------------------------------------ */

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("voice"), voice: z.enum(VOICE_IDS) }),
    z.object({ type: z.literal("quiet"), quiet: z.boolean() }),
    z.object({ type: z.literal("song"), song: z.string().max(24) }),
    z.object({ type: z.literal("begin"), again: z.boolean().optional() }),
    z.object({ type: z.literal("taps"), at: z.array(z.number().min(0).max(60_000)).min(1).max(24) }),
    z.object({ type: z.literal("say"), n: z.number().int().min(0).max(12) }),
    z.object({ type: z.literal("guess"), title: z.string().max(24) }),
  ]),

  start(table) {
    table.timer(SECONDS.voice);
    return {
      phase: "voice",
      locked: false,
      settling: false,
      turn: -1,
      order: shuffle(
        table.seats.map((x) => x.id),
        table.rng,
      ),
      opened: false,
      voices: {},
      picked: [],
      bumped: {},
      quiet: [],
      ...songbook(table),
      songs: {},
      ...blank(),
      played: [],
      scores: zeros(table.seats),
      done: {},
      away: [],
    };
  },

  move(s, me, move, table) {
    const by = performerOf(s);
    switch (move.type) {
      case "voice": {
        if (s.phase !== "voice") return refuse("The instruments have been handed out.");
        const victim = victimOf(s, me);
        const gone = Object.entries(s.voices).flatMap(([id, v]) => (id === victim ? [] : [v]));
        delete s.bumped[me];
        if (!gone.includes(move.voice)) s.voices[victim] = move.voice;
        else {
          // First come, first served. They keep what they had, or get one that is left, and can pick again.
          s.bumped[me] = { wanted: move.voice, gone };
          s.voices[victim] ??= pickOne(
            VOICE_IDS.filter((v) => !gone.includes(v)),
            table.rng,
          );
        }
        if (!s.picked.includes(me)) s.picked.push(me);
        break;
      }
      case "quiet":
        // Works at any time, and takes effect at once: somebody has just noticed that their phone is silent.
        s.quiet = s.quiet.filter((id) => id !== me).concat(move.quiet ? [me] : []);
        if (s.phase === "relay") speakers(s, table);
        return s;
      case "song":
        if (s.phase !== "song") return refuse("Too late, the songs are fixed.");
        if (!s.offers[me].includes(move.song)) return refuse("That one isn't on your list.");
        s.songs[me] = move.song;
        break;
      case "begin":
        // Only news for the TV, so it is never turned away. Somebody who starts late still gets the whole time to finish.
        if (me === by && s.phase === "live" && (!s.begun || (move.again && !s.locked))) {
          s.begun = true;
          s.locked = false;
          table.timer(SECONDS.live);
        }
        return s;
      case "taps": {
        if (me !== by) return refuse("It's not your song. You're listening.");
        if (s.own[s.pass - 1]) return refuse("Your taps are in. Look innocent.");
        if (s.phase !== "live") return refuse("Too late, the woodpecker took over.");
        const n = countOf(tuneOf(s));
        const taps = tidy(move.at, n);
        // A stray thumb isn't a performance.
        if (taps.length * 2 >= n) {
          s.taps = taps;
          s.own[s.pass - 1] = true;
        }
        s.begun = true;
        // With notes, somebody may have answered a moment ago. Give that a second to arrive.
        return s.pass === 2 && open(s).length > 0 && late(s).length === 0 ? lock(s, table) : tapped(s, table);
      }
      case "say":
        if (me !== by || !canSay(s)) return refuse("Nobody is asking you that right now.");
        s.said = Math.min(move.n, guessers(s).length);
        break;
      case "guess":
        if (me === by) return refuse("You know what it is. Look innocent.");
        if (s.phase !== "live" && s.phase !== "replay" && s.phase !== "relay" && s.phase !== "tail") return refuse("Too late for that one.");
        if (!s.board.includes(move.title)) return refuse("That title isn't up there.");
        if (s.pass === 2 && s.heard.includes(me)) return refuse("You already have it.");
        if (s.pass === 2 && s.first[me] === move.title) return refuse("It wasn't that one. Try another.");
        answers(s)[me] = move.title;
    }
    return hurry(s, table);
  },

  timeout(s, table) {
    const asks = s.phase === "voice" || s.phase === "song" || s.phase === "live" || s.phase === "replay" || s.phase === "relay" || s.phase === "tail";
    if (!asks || s.locked) return onward(s, table);
    if ((s.phase === "replay" || s.phase === "relay") && late(s).length > 0) {
      to(s, "tail");
      // Quiet, because there is a song to listen to. But whoever is still reading twelve titles gets to see the clock, and more time from the host.
      table.timer(SECONDS.tail, { quiet: true });
      return s;
    }
    return lock(s, table);
  },

  /** Half a song tells nobody anything, so after a pause it is played from the top. */
  rewind: (s, { clock }) => (playOf(s) ? (clock?.elapsed ?? 0) : 0),

  roster(s, table) {
    s.away = table.seats.filter((x) => x.gone).map((x) => x.id);
    if (s.phase === "relay") speakers(s, table);
    if (s.pass === 2 && s.phase !== "reveal") {
      // Somebody who had it from the knocks was out when they were counted, and is back: it is still what they heard.
      s.heard.push(...guessers(s).filter((id) => !s.heard.includes(id) && s.first[id] === tuneOf(s).id));
      s.asked = Math.max(s.asked, guessers(s).length, s.heard.length);
    }
    const by = performerOf(s);
    if (by && s.away.includes(by)) {
      if (s.phase === "curtain") return next(s, table);
      if (s.phase === "live") return tapped(s, table);
    }
    return hurry(s, table);
  },

  view(s, me) {
    const by = performerOf(s);
    const asking = s.phase === "live" || s.phase === "replay" || s.phase === "relay" || s.phase === "tail";
    // The performer never sees the board, and the TV only shows it once nothing can be tapped to it any more.
    const seesBoard = (by === null || me !== by) && (s.phase === "count" || (asking && (me !== null || s.phase !== "live" || s.pass === 2)) || (me === null && s.phase === "reveal"));
    const play = playOf(s);
    const all = Object.keys(s.scores);
    const times = timesOf(s);
    return {
      phase: s.phase,
      locked: s.locked || (me === null && s.settling),
      pass: s.pass,
      turn: s.turn >= 0 && !isLast(s) ? { n: s.turn + 1, of: s.order.length, first: !s.opened } : null,
      times,
      worth: { knocks: POINTS.knocks * times, notes: POINTS.notes * times, performer: performerPoints(guessers(s).length) },
      last: isLast(s) ? { n: Math.min(LAST_SONGS, s.turn - s.order.length + 1), of: LAST_SONGS } : null,
      scores: s.scores,
      voices: known(s),
      ...(by && unwrapped(s) ? { thanks: s.picked.includes(culpritOf(s, by)) ? culpritOf(s, by) : null } : {}),
      quiet: s.quiet,
      performer: by,
      ...(s.phase === "live" ? { begun: s.begun } : {}),
      in: s.phase === "voice" ? all.filter((id) => s.picked.includes(id)) : s.phase === "song" ? all.filter((id) => s.songs[id]) : asking ? all.filter((id) => answers(s)[id] || (id === by && s.said !== null && s.pass === 1)) : [],
      ...(seesBoard ? { board: s.board.map(titleOf) } : {}),
      // A phone in the last round has its own part and no business with the others' notes.
      ...(play ? { play: play.parts && me !== null ? { ...play, tune: undefined } : play } : {}),
      ...(s.pass === 2 && s.phase !== "reveal" ? { count: { heard: s.heard, of: s.asked, said: s.said, stand: by !== null && !s.own[0] } } : {}),
      ...(s.phase === "reveal" && s.reveal ? { reveal: s.reveal } : {}),
      ...(s.phase === "over" ? { encore: encore(s), awards: awards(s) } : {}),
      ...(me ? { me: mine(s, me) } : {}),
    };
  },

  step(s) {
    if (s.phase === "live" || s.phase === "replay" || s.phase === "relay" || s.phase === "tail") return `${s.pass === 1 ? "knocks" : "notes"}:${s.turn}`;
    return s.phase === "curtain" || s.phase === "count" || s.phase === "reveal" ? `${s.phase}:${s.turn}` : s.phase;
  },

  waiting,

  scores: (s) => s.scores,

  results(s, seats) {
    if (s.phase !== "over") return null;
    const r = standings(s.scores, seats);
    const top = r.places.filter((p) => p.place === 1).map((p) => p.id);
    const best = r.places[0]?.score ?? 0;
    return best > 0 && top.length === 1 ? { ...r, headline: `${names(top, seats)} can hear it. ${best} ${best === 1 ? "point" : "points"}` } : r;
  },

  bot: (view, _me, rng) => bot(view, rng),
});
