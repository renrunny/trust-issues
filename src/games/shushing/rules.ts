/**
 * Shushing Counts. A library, very late, and the librarian is asleep. Every
 * phone has a line its owner must say out loud before closing time, and every
 * sound in the room wakes her a little: talking, laughing, and shushing.
 *
 * A game goes: ear, practice, and then six times read, stretch and either
 * calm (she slept through) or awake, blame, fine (she didn't).
 *
 * The rules never hear anything. They are told from when to when there was
 * sound: by one phone on the table that listens ("the ear"), or, without a
 * microphone, by the buttons: whoever says a line holds theirs, and when
 * somebody laughs, the others tell on them. sleep.ts turns that into how awake
 * she is. Nothing is ever guessed ahead: a report says what has already
 * happened, so a slow phone can't wake her by mistake.
 */

import { z } from "zod";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table, type TableInfo } from "@/hub/contract";
import { allIn, clamp, fairTime, names, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { botMove } from "./bot";
import { deal, newDeck, speakersFor, type Deck, type Script } from "./deal";
import {
  accused,
  anyway,
  AWAKE_SHOW,
  calmTimes,
  cupOf,
  enough,
  FINE,
  fineTimes,
  GRACE,
  HUSH_AFTER,
  HUSH_LEAST,
  LAG,
  longest,
  neediest,
  nextNerves,
  NERVES,
  nightOf,
  OPENS,
  OVERLAP,
  PRACTICE,
  settle,
  sleeper,
  speaking,
  STRETCHES,
  stretchSeconds,
  timesOf,
  type Again,
  type Cup,
  type Hold,
  type Outcome,
  type Try,
} from "./engine";
import { fill, template } from "./lines";
import { agreed, merge, soundIn, wakesAt, without, type Sleeper, type Span } from "./sleep";

const EAR_SECONDS = 22;
/** Nobody has to be asked for a phone: everybody still needs this long to tiptoe in before they practice. */
const ENTER_SECONDS = 3.5;
/** Time to read your line, not out loud. More when a night begins, because the TV has something to say too. */
const READ_SECONDS = { first: 9, night: 7, again: 5.5 };
/** Before the first line there is also this to be said: the phone on the table is no use. */
const GAVE_UP_SECONDS = 2;
const BLAME_SECONDS = 8;
/** Every finger is up: a last chance to point somewhere else. */
const SETTLE_SECONDS = 1.2;
const LOCK_SECONDS = 1;
/** Phones look at the clock five times a second, so their button shuts this much late. A line that begins just then still counts. */
const BLINK = 0.25;
/** So many buttons held for somebody else's noise are remembered. More than a stretch has, unless somebody drums on theirs. */
const TELLS = 80;
/** Two people can only point at each other. */
const BLAME_FROM = 3;
/** Without a microphone it takes two to say that somebody laughed, so that nobody can wake her all alone and in silence. With three people one has to do. */
const TELLERS_FROM = 4;
/** Quiet for this long means the ear itself has nodded off, and buttons take over. */
const DEAF_AFTER = 4;
/** That happened twice: no more microphones tonight. */
const STRIKES = 2;
/** The phone has to have heard this much of "Good night, Mrs. Pellet." */
const GOOD_NIGHT = 0.4;
/** A phone's stamp may be this old: the longest line, and a slow network. */
const LATE = 9;
/** A voice may begin this long before the button is down, or end this long after. */
const NEAR = 0.6;
/** After this much more has been heard, a line that wasn't in it wasn't said. */
const SURE = 0.7;
/** Somebody who only taps has just said their line, or is about to. So many seconds before and after the tap are searched for it. */
const TAPPED = { before: 4, after: 3 };
/** Nobody touched their phone for this many stretches: no more lines for them until they do. */
const DOZED = 2;

type Phase = "ear" | "practice" | "read" | "stretch" | "calm" | "awake" | "blame" | "lock" | "fine" | "over";

interface Pad extends Hold {
  /** The thumb is still down, as far as we know. */
  on: boolean;
}
interface LinePad extends Pad {
  /** It counts: not over somebody else, and heard. */
  ok: boolean;
  /** Only a tap so far. The ear is still looking for the line that goes with it. */
  tap: boolean;
}

export interface State {
  phase: Phase;
  /** 1 to 6. 0 before the first. */
  stretch: number;
  /** Whose phone listens. Null: buttons. */
  ear: PlayerId | null;
  /** The ear has nodded off, and buttons count for the rest of this stretch. */
  deaf: boolean;
  strikes: number;
  /** How often "Good night, Mrs. Pellet" has been practiced. */
  tries: number;
  /** Whose phone lay on the table and heard nothing, twice. Forgotten after the first stretch. */
  gaveUp: PlayerId | null;
  nerves: number;
  cup: Cup;
  /** Stretch seconds that had passed when the running clock was started. Below 0 if it only begins in a moment. */
  base: number;
  /** No line may begin after this. The clock on the wall shows it. */
  lastCall: number;
  /** When it is over: at `lastCall`, or a little later if somebody has only just spoken. */
  closing: number;
  /** When closing time was going to be, before anything happened. */
  planned: number;
  /** Every line is out, and closing time has been brought forward. */
  early: boolean;
  script: Script;
  /** Whoever had a line when the stretch began, in the order of the conversation. */
  order: PlayerId[];
  lines: Record<PlayerId, LinePad>;
  /** Tries that didn't count. They made a noise all the same. */
  spent: (Try & { who: PlayerId })[];
  again: Record<PlayerId, Again>;
  /** From when on somebody's button works. */
  opens: Record<PlayerId, number>;
  /** Whose turn has come, because everybody before them is done. */
  turned: PlayerId[];
  /** Buttons held because somebody else made a sound. Whose they were is nobody's business. */
  tells: (Pad & { who: PlayerId })[];
  /** How many of them it takes. Settled when the clock starts, so that nobody changes the past by leaving. */
  tellers: number;
  /** What the ear has heard, up to when, and whether it was still loud then. */
  heard: Span[];
  upTo: number;
  on: boolean;
  votes: Record<PlayerId, PlayerId>;
  settling: boolean;
  outcome: Outcome | null;
  /** The sleeper of the stretch that `outcome` is about. */
  her: Sleeper;
  /** Who pays how much, and in the last stretch who gets it. */
  fine: { who: PlayerId | null; paid: number; to: PlayerId[]; gets: number } | null;
  scores: Scores;
  /** How many fingers have pointed at them so far. Settles a tie at the end. */
  fingers: Scores;
  woken: number;
  deck: Deck;
  /** Balance: how early everybody has had to speak, and how many lines they have had. */
  sooner: Record<PlayerId, number>;
  spoken: Record<PlayerId, number>;
  /** Stretches in a row in which they had a line and didn't touch their phone. */
  idle: Record<PlayerId, number>;
  /** Phones touched in this stretch, and at any time tonight. */
  touched: PlayerId[];
  played: PlayerId[];
  /** Has left the game. Nobody waits for them. */
  gone: PlayerId[];
}

const seconds = z.number().finite().min(0).max(120);
const moves = z.discriminatedUnion("type", [
  /** This phone may use its microphone and lies on the table. */
  z.object({ type: z.literal("ear") }),
  /** No microphone: buttons for everybody. */
  z.object({ type: z.literal("thumbs") }),
  /** From the ear: everything it heard from `since` to `upTo`. */
  z.object({ type: z.literal("heard"), since: seconds, upTo: seconds, on: z.boolean(), spans: z.array(z.tuple([seconds, seconds])).max(40) }),
  /**
   * A thumb on a button, sent when it lands (to = from, on), about once a
   * second while it stays (without a listening phone), and when it leaves.
   * "line": I'm saying mine. "noise": somebody else is making a sound.
   * `taken`: it didn't leave by itself. A call came in, or the host paused.
   */
  z.object({ type: z.literal("pad"), what: z.enum(["line", "noise"]), from: seconds, to: seconds, on: z.boolean(), taken: z.literal(true).optional() }),
  z.object({ type: z.literal("blame"), who: z.string().max(12) }),
  /** Somebody who had dozed off is back. */
  z.object({ type: z.literal("here") }),
]);
export type Move = z.infer<typeof moves>;

/** A line somebody has begun to say. */
interface Bubble extends LinePad {
  id: PlayerId;
  /** Null until they have finished and it counts: nobody should read a joke before they hear it, or one that has to be said again. */
  text: string | null;
}

export interface View {
  phase: Phase;
  stretch: number;
  of: number;
  night: number;
  times: number;
  /** Who listens. Null: buttons. */
  ear: PlayerId | null;
  /** True while buttons count because the ear has nodded off. */
  deaf: boolean;
  /** Without a listening phone: how many have to hold their button for a sound to count. */
  tellers: number;
  /** 1, or 2 when "Good night" has to be said again, louder. */
  tries: number;
  /** In the first stretch: whose phone was going to listen, but couldn't hear them. Buttons count instead. */
  gaveUp: PlayerId | null;
  cup: Cup;
  her: Sleeper;
  /** Stretch time = base + playhead. */
  base: number;
  /** What the clock on the wall counts down to. No line may begin after it. */
  lastCall: number;
  /** When it is over: `lastCall`, or a little later if somebody is still talking or has only just stopped. */
  closing: number;
  early: boolean;
  /** From when to when there was sound, as far as we know, and up to when we know. `on`: the last one hasn't ended yet. */
  sound: Span[];
  upTo: number;
  on: boolean;
  /** Who has a line in this stretch, in the order of the conversation. */
  speakers: PlayerId[];
  bubbles: Bubble[];
  /** Whose last try didn't count, and why. Gone as soon as they try again. */
  again: Record<PlayerId, Again>;
  /** Whose phone nobody has touched for a while. They get no lines. */
  dozing: PlayerId[];
  /** Who is pointing at somebody. */
  in: PlayerId[];
  scores: Scores;
  /** How many fingers have pointed at them so far. If two have the most points, the one with fewer of these wins. */
  fingers: Scores;
  woken: number;

  /** On my own phone, while I have a line. */
  line?: {
    text: string;
    /** What I am answering, if anything. */
    cue: string | null;
    /** The button works from this moment of the stretch on. In a conversation it comes nearer once everybody before me is done. */
    opens: number;
    /** They are: the question has been asked, or the conversation before mine is over. */
    turn: boolean;
    /** Somebody comes after me and can't speak before I have. */
    waited: boolean;
    /** Somebody who comes after me has gone ahead. Mine pays nothing any more, but without it nobody gets the bonus. */
    late: boolean;
    /** The button lets go by itself after this long. */
    longest: number;
    /** A sound nobody has signed for that could have been this line, said without the button. */
    missed: Span | null;
  };
  vote?: PlayerId;
  /** On my own phone: nobody has touched it all evening, so I get nothing for being here. */
  untouched?: true;

  /** Once the stretch is over. */
  outcome?: Outcome;
  /** Lines that didn't get out in time. */
  unsaid?: { id: PlayerId; text: string }[];
  /** Once all fingers are out. `to` get `gets` each: only in the last stretch. */
  fine?: { votes: Record<PlayerId, PlayerId>; who: PlayerId | null; paid: number; to: PlayerId[]; gets: number };
  /** When it is all over. Empty if nobody scored. */
  winners?: PlayerId[];
}

/* ------------------------------------------------------------------ */
/* What is going on in the room                                        */
/* ------------------------------------------------------------------ */

type Clocked = Pick<Table, "clock">;
type Seated = Pick<Table, "seats">;

const clock = (s: State, table: Clocked): number => s.base + (table.clock?.elapsed ?? 0);
const listening = (s: State): boolean => s.ear !== null && !s.deaf;
const speakers = (s: State): PlayerId[] => s.order.filter((id) => s.script[id]);
const allSaid = (s: State): boolean => speakers(s).length > 0 && speakers(s).every((id) => s.lines[id]?.ok);
const here = (s: State): PlayerId[] => Object.keys(s.scores).filter((id) => !s.gone.includes(id));
/** Has touched their phone tonight, and not too long ago. Whoever hasn't gets nothing for being in the room. */
const awake = (s: State): PlayerId[] => here(s).filter((id) => s.played.includes(id) && (s.idle[id] ?? 0) < DOZED);
const span = (x: Hold): Span => [x.from, x.to];

/** From when to when there was sound: what the ear says, and what the buttons say for as long as it wasn't listening. */
function soundOf(s: State): Span[] {
  if (listening(s)) return merge(s.heard);
  const since = (x: Hold): Span => [Math.max(x.from, s.upTo), x.to];
  return merge([...s.heard, ...[...Object.values(s.lines), ...s.spent].map(since), ...agreed(s.tells, s.tellers).map(([from, to]) => since({ from, to }))]);
}

/** Whether the last of these sounds is still going on: a button that belongs to it is down. One that has only just come down hasn't been loud yet. */
function stillOn(s: State, sound: readonly Span[]): boolean {
  const last = sound[sound.length - 1];
  const inIt = (p: Pad) => p.on && p.from <= last[1] && p.to >= last[0];
  return !!last && (Object.values(s.lines).some(inIt) || new Set(s.tells.filter(inIt).map((p) => p.who)).size >= s.tellers);
}

const textOf = (s: State, id: PlayerId, { seats }: Seated): string => {
  const part = s.script[id];
  return part ? fill(template(part.key), seats.find((x) => x.id === part.about) ?? null) : "";
};

/** Everybody whose turn comes after this one's, in order. */
function after(s: State, id: PlayerId): PlayerId[] {
  const next = Object.keys(s.script).find((x) => s.script[x].after === id);
  return next ? [next, ...after(s, next)] : [];
}

/** When they first tried to say their line, whether it counted or not. */
const began = (s: State, id: PlayerId): number => Math.min(s.lines[id]?.from ?? Infinity, ...s.spent.filter((x) => x.who === id).map((x) => x.from));

/** What the ear has heard apart from everybody else's lines. */
const unsigned = (s: State, me: PlayerId): Span[] => without(s.heard, Object.entries(s.lines).filter(([id, l]) => id !== me && !l.on && !l.tap).map(([, l]) => span(l)));

/** The sound between two moments that is most like this line, if nobody has signed for it. One that is still going on has to wait. */
function found(s: State, me: PlayerId, text: string, from: number, to: number): Span | null {
  const start = s.opens[me];
  const off = (x: Span) => Math.abs(x[1] - x[0] - speaking(text));
  const fits = without(unsigned(s, me), s.spent.map(span))
    .filter(([a, b]) => b >= from && a <= to && (!s.on || b < s.upTo - 0.05))
    .map(([a, b]): Span => [Math.max(a, start), b])
    .filter(([a, b]) => b - a >= enough(text))
    .sort((x, y) => off(x) - off(y));
  return fits.length ? [fits[0][0], Math.min(fits[0][1], fits[0][0] + longest(text))] : null;
}

/* ------------------------------------------------------------------ */
/* Before the first night                                              */
/* ------------------------------------------------------------------ */

function clear(s: State): void {
  s.lines = {};
  s.spent = [];
  s.again = {};
  s.opens = {};
  s.turned = [];
  s.tells = [];
  s.tellers = here(s).length >= TELLERS_FROM ? 2 : 1;
  s.heard = [];
  s.upTo = 0;
  s.on = false;
  s.base = 0;
  s.early = false;
}

/** `lead`: seconds before it begins. */
function practice(s: State, table: Table, lead = 0): State {
  s.phase = "practice";
  s.tries++;
  clear(s);
  s.base = -lead;
  s.closing = s.lastCall = PRACTICE.end;
  s.her = sleeper(4, 8, 4, 1);
  table.timer(lead + PRACTICE.end, { steady: true });
  return s;
}

/* ------------------------------------------------------------------ */
/* A stretch                                                           */
/* ------------------------------------------------------------------ */

function read(s: State, table: Table): State {
  if (s.stretch >= STRETCHES) {
    s.phase = "over";
    return s;
  }
  s.stretch++;
  s.phase = "read";
  clear(s);
  s.deaf = s.strikes >= STRIKES;
  s.touched = [];
  if (s.stretch > 1) s.gaveUp = null;
  s.votes = {};
  s.settling = false;
  s.outcome = null;
  s.fine = null;

  const room = present(table.seats);
  const up = room.filter((id) => (s.idle[id] ?? 0) < DOZED && table.seats.find((x) => x.id === id)?.connected);
  s.order = speakersFor(s.stretch, up.length ? up : room, s.spoken, s.order, table.rng);
  const { script, used } = deal({ stretch: s.stretch, speakers: s.order, room, deck: s.deck, sooner: s.sooner, last: s.script, scores: s.scores, rng: table.rng });
  s.script = script;
  // As a conversation: whoever is answered comes before whoever answers.
  s.order = Object.keys(script);
  for (const id of s.order) s.spoken[id] = (s.spoken[id] ?? 0) + 1;
  const talk = s.order.reduce((sum, id) => sum + speaking(textOf(s, id, table)), 0);
  s.closing = s.lastCall = s.planned = stretchSeconds(talk, s.stretch);
  for (const id of s.order) s.opens[id] = script[id].after ? anyway(s.lastCall, [id, ...after(s, id)].map((x) => textOf(s, x, table))) : OPENS;
  s.her = sleeper(s.order.length, talk, Math.max(s.order.length, up.length), s.nerves);
  s.cup = cupOf(s.nerves);
  table.markSeen(used);
  table.timer(s.stretch === 1 ? READ_SECONDS.first + (s.gaveUp ? GAVE_UP_SECONDS : 0) : s.stretch % 2 ? READ_SECONDS.night : READ_SECONDS.again);
  return s;
}

function open(s: State, table: Table): State {
  s.phase = "stretch";
  s.base = 0;
  table.timer(s.closing + LAG, { steady: true });
  return s;
}

/** No word from the phone on the table for too long: from now on, buttons count. */
function nod(s: State, t: number): void {
  if (s.phase !== "stretch" || !listening(s) || t - s.upTo <= DEAF_AFTER) return;
  s.deaf = true;
  s.strikes++;
}

/** This line has to be said again. The noise it made stays made. */
function reject(s: State, id: PlayerId, why: Again): void {
  const { from, to } = s.lines[id];
  s.spent.push({ who: id, from, to, why });
  delete s.lines[id];
  s.again[id] = why;
}

/** They are done. Whoever comes after them may speak now. */
function unlock(s: State, id: PlayerId, at: number): void {
  const [next] = after(s, id);
  if (!next || s.turned.includes(next)) return;
  s.turned.push(next);
  s.opens[next] = Math.min(s.opens[next], at);
}

/** Somebody has left before they could say it. Whoever was waiting for them now waits for the one before. */
function drop(s: State, id: PlayerId): void {
  const [next] = after(s, id);
  const before = s.script[id].after;
  delete s.script[id];
  if (s.lines[id]) s.spent.push({ who: id, from: s.lines[id].from, to: s.lines[id].to, why: "unheard" });
  delete s.lines[id];
  if (!next) return;
  // Nobody is left to ask. Then it isn't an answer any more, just a strange thing to say.
  if (s.script[next].cue === id) s.script[next].cue = null;
  s.script[next].after = before;
  if (!before) s.opens[next] = OPENS;
  else if (s.turned.includes(id)) unlock(s, before, s.opens[id]);
}

/** Nobody is listening, and all we have is a tap: they have just said it, as soon after everybody else as that can be. */
function presume(s: State, me: PlayerId, text: string): void {
  const l = s.lines[me];
  const others = Object.entries(s.lines).filter(([id]) => id !== me).map(([, x]) => (x.on || x.to > l.to ? x.from + 0.01 : x.to));
  l.from = Math.min(l.to, Math.max(OPENS, l.to - speaking(text), ...others));
  l.tap = false;
}

/** Was that a line? Without a listening phone we take their word for it. `last`: there won't be any more reports. */
function judge(s: State, id: PlayerId, text: string, last = false): void {
  const l = s.lines[id];
  if (l.on || l.ok) return;
  let yes: boolean | null = null;
  if (!listening(s)) {
    if (l.tap) presume(s, id, text);
    yes = true;
  } else if (l.tap) {
    const it = found(s, id, text, l.to - TAPPED.before, l.to + TAPPED.after);
    if (it) {
      [l.from, l.to] = it;
      l.tap = false;
      yes = true;
    } else if (last || s.upTo >= l.to + TAPPED.after + SURE) yes = false;
  } else {
    const got = soundIn(unsigned(s, id), l.from - NEAR, l.to + NEAR);
    if (got >= enough(text)) yes = true;
    else if (s.upTo >= l.to + SURE) yes = false;
    // The reports stopped before the line did. We take their word for whatever nobody could hear, and only for that.
    else if (last) yes = got + Math.max(0, l.to - s.upTo) >= enough(text);
  }
  if (yes === false) reject(s, id, "unheard");
  else if (yes) {
    l.ok = true;
    unlock(s, id, l.to);
  }
}

/** Looks at everything known so far: which lines count, whether she is awake, when it is over. */
function follow(s: State, table: Table): State {
  const t = clock(s, table);
  nod(s, t);
  for (const id of speakers(s)) if (s.lines[id]) judge(s, id, textOf(s, id, table));
  if (wakesAt(soundOf(s), s.her, s.closing) !== null) return over(s, table);
  if (s.early) return s;

  const lines = speakers(s).flatMap((id) => (s.lines[id] ? [{ id, ...s.lines[id] }] : []));
  // However late the last line was, the laugh after it counts.
  let closing = Math.max(s.lastCall, ...lines.filter((l) => !l.on).map((l) => l.to + HUSH_LEAST));
  if (allSaid(s)) {
    s.early = true;
    const soon = Math.max(t, ...lines.map((l) => l.to)) + HUSH_AFTER;
    if (soon < closing - 0.5) closing = s.lastCall = soon;
  } else if (lines.some((l) => l.on && l.from + longest(textOf(s, l.id, table)) > s.lastCall)) closing = Math.max(closing, s.lastCall + GRACE);
  if (Math.abs(closing - s.closing) > 0.02) {
    s.closing = closing;
    s.base = t;
    table.timer(Math.max(0.3, closing + LAG - t), { steady: true });
  }
  return s;
}

/** Closing time, or she is awake. Everything the TV will show is worked out here. */
function over(s: State, table: Table): State {
  const t = clock(s, table);
  s.closing = Math.min(s.closing, Math.max(t, 0.1));
  for (const id of speakers(s)) {
    const l = s.lines[id];
    if (!l) continue;
    const text = textOf(s, id, table);
    // Still talking, or the message that they had finished got lost.
    if (l.on) Object.assign(l, { on: false, to: listening(s) ? Math.max(l.to, Math.min(s.closing, l.from + longest(text))) : l.to });
    judge(s, id, text, true);
  }
  s.outcome = settle({
    stretch: s.stretch,
    sound: soundOf(s),
    her: s.her,
    closing: s.closing,
    holds: Object.fromEntries(Object.entries(s.lines).filter(([id]) => s.script[id])),
    speakers: speakers(s),
    tries: s.spent,
    turns: speakers(s).some((id) => s.script[id].after),
    // Whoever left and came back has no line any more, and their phone says what keeping quiet is worth.
    audience: awake(s).filter((id) => !s.script[id]),
  });
  for (const id of s.order) s.idle[id] = s.touched.includes(id) ? 0 : (s.idle[id] ?? 0) + 1;
  s.nerves = nextNerves(s.nerves, s.outcome, s.planned, s.stretch);
  if (s.outcome.woke !== null) {
    s.woken++;
    s.phase = "awake";
    table.timer(AWAKE_SHOW.end, { steady: true });
  } else {
    s.phase = "calm";
    table.timer(calmTimes(s.outcome.said.length, s.outcome.all).end, { steady: true });
  }
  return s;
}

/** Somebody tells on somebody: a sound that wasn't a line. */
function tell(s: State, me: PlayerId, move: Extract<Move, { type: "pad" }>, table: Table): State {
  const t = clock(s, table);
  // The phone on the table hears for itself.
  if (listening(s)) return s;
  // The longest laugh of the evening counts to its end.
  const from = fairTime(move.from, t, { behind: 60 });
  const to = Math.max(from, Math.min(move.to, t + 0.15));
  const mine = s.tells.find((p) => p.who === me && Math.abs(p.from - from) < 0.06);
  // Once let go, it stays so: the last "still holding" may have taken a detour.
  if (mine) Object.assign(mine, { to: Math.max(mine.to, to), on: mine.on && move.on });
  else s.tells.push({ who: me, from, to, on: move.on });
  if (s.tells.length > TELLS) {
    // The shortest tap goes, and never a laugh that everybody has heard.
    const [least] = s.tells.filter((p) => !p.on).sort((a, b) => a.to - a.from - (b.to - b.from));
    s.tells.splice(least ? s.tells.indexOf(least) : 0, 1);
  }
  return s.phase === "stretch" ? follow(s, table) : s;
}

/** A thumb on the button for my own line. */
function press(s: State, me: PlayerId, move: Extract<Move, { type: "pad" }>, table: Table): State | Refusal {
  const t = clock(s, table);
  if (!s.script[me]) return refuse("You have no line this time. Quiet is also a contribution.");
  const text = textOf(s, me, table);
  const from = fairTime(move.from, t, { behind: LATE });
  const to = Math.max(from, Math.min(move.to, t + 0.15, from + longest(text)));
  const same = (p: Hold) => Math.abs(p.from - from) < 0.06;
  // An old message that took a detour. That try is over.
  if (s.spent.some((p) => p.who === me && same(p))) return s;

  const l = s.lines[me];
  if (l && !l.on && same(l)) return s;
  // Lifted by the phone before it can have been a line: as if it had never come down. Unless the ear is listening, which knows better.
  if (move.taken && !listening(s) && to - from < enough(text)) {
    s.spent.push({ who: me, from, to, why: "unheard" });
    // By now they may have begun again.
    if (l?.on && l.from < move.from + 0.06) delete s.lines[me];
    return follow(s, table);
  }
  if (l && !l.on && !l.tap) return refuse("You've said yours.");
  const held = l && same(l) ? l : null;
  if (!held && from >= s.lastCall + BLINK) return refuse("The library is closed.");
  if (!held && from < s.opens[me] - 0.2) return refuse(!s.script[me].after ? "Let it get quiet first." : s.script[me].cue ? "Wait for your question." : "Not yet. Let them finish.");
  const mine: LinePad = { from: held?.from ?? from, to: Math.max(held?.to ?? 0, to), on: move.on, ok: false, tap: false };
  delete s.again[me];
  s.lines[me] = mine;
  if (move.on) return follow(s, table);

  if (mine.to - mine.from < enough(text)) {
    mine.tap = true;
    if (!listening(s)) presume(s, me, text);
  }
  if (!mine.tap) {
    // Two at once: whoever began first was talking, everybody else was mumbling.
    const until = (id: PlayerId, x: LinePad) => (x.on ? Math.min(t, x.from + longest(textOf(s, id, table))) : x.to);
    const crowd = Object.entries(s.lines).filter(([id, x]) => id !== me && !x.tap && Math.min(until(id, x), mine.to) - Math.max(x.from, mine.from) > OVERLAP);
    if (crowd.some(([, x]) => x.from <= mine.from)) {
      // If all they did was tap, they began then, and not when we presumed.
      mine.from = held?.from ?? from;
      reject(s, me, "together");
    } else {
      for (const [id, x] of crowd) if (!x.on) reject(s, id, "together");
      unlock(s, me, mine.to);
    }
  }
  return follow(s, table);
}

function listen(s: State, move: Extract<Move, { type: "heard" }>, table: Table): State {
  const t = clock(s, table);
  const upTo = fairTime(move.upTo, t, { behind: LATE });
  if (upTo <= s.upTo) return s;
  const since = clamp(move.since, 0, upTo);
  const cut = (spans: readonly Span[], a: number, b: number) => spans.map(([x, y]): Span => [Math.max(a, x), Math.min(b, y)]).filter(([x, y]) => y > x);
  s.heard = merge([...cut(s.heard, 0, since), ...cut(move.spans, since, upTo)], 0.02);
  s.upTo = upTo;
  s.on = move.on;
  return s.phase === "stretch" ? follow(s, table) : s;
}

/* ------------------------------------------------------------------ */
/* Who was that?                                                       */
/* ------------------------------------------------------------------ */

function blame(s: State, table: Table): State {
  if (here(s).length < BLAME_FROM) return read(s, table);
  s.phase = "blame";
  table.timer(BLAME_SECONDS);
  return s;
}

/** Once every finger is up, a short clock: enough to point somewhere else. */
function point(s: State, table: Table): State {
  if (s.phase === "blame" && !s.settling && allIn(table.seats, s.votes)) {
    s.settling = true;
    table.timer(SETTLE_SECONDS);
  }
  return s;
}

function verdict(s: State, table: Table): State {
  s.phase = "fine";
  for (const id of Object.values(s.votes)) s.fingers[id] = (s.fingers[id] ?? 0) + 1;
  const who = accused(s.votes);
  const due = FINE * timesOf(s.stretch);
  // The very last one doesn't vanish: it goes to whoever has least.
  const heirs = who !== null && s.stretch === STRETCHES ? awake(s).filter((id) => id !== who) : [];
  const to = heirs.length ? neediest(s.scores, heirs) : [];
  s.fine = { who, paid: who === null ? 0 : Math.min(s.scores[who] ?? 0, due), to, gets: to.length ? due : 0 };
  table.timer(fineTimes(Object.keys(s.votes).length, to.length > 0).end, { steady: true });
  return s;
}

/** Most points. If that is more than one, whoever had the fewest fingers pointed at them all evening. */
function winners(s: State, seats: readonly Seat[]): { best: number; level: PlayerId[]; won: PlayerId[] } {
  const best = Math.max(0, ...Object.values(s.scores));
  const level = seats.map((x) => x.id).filter((id) => best > 0 && (s.scores[id] ?? 0) === best);
  const fewest = Math.min(...level.map((id) => s.fingers[id] ?? 0));
  return { best, level, won: level.filter((id) => (s.fingers[id] ?? 0) === fewest) };
}

const NUMBERS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const inWords = (n: number): string => NUMBERS[n] ?? String(n);

/** The hub has two lines for it, about eighty letters. The last thing it says is why somebody won, so more than two names become a number. */
function finish(s: State, seats: readonly Seat[]): Results {
  const { best, level, won } = winners(s, seats);
  const times = s.woken === 1 ? "once" : s.woken === 2 ? "twice" : `${s.woken} times`;
  const her = s.woken === 0 ? "Mrs. Pellet never noticed." : `Mrs. Pellet woke up ${times}.`;
  if (!won.length) return standings(s.scores, seats, s.woken ? `Nobody scored. ${her}` : "Not one line got out. Mrs. Pellet has never slept better.");
  if (won.length === level.length) {
    const who = won.length <= 2 ? names(won, seats) : won.length === seats.length ? "Everybody" : inWords(won.length);
    return standings(s.scores, seats, `${who} ${won.length === 1 ? "wins" : who === "Everybody" ? "shares it" : "share it"} with ${best}. ${her}`);
  }
  const tie = level.length === 2 ? `${names(level, seats)} tie on ${best}. Fewer` : `${level.length === seats.length ? "All" : inWords(level.length)} tied on ${best}. Fewest`;
  const { places, headline } = standings(s.scores, seats, `${tie} fingers pointed at ${won.length <= 2 ? names(won, seats) : `${inWords(won.length).toLowerCase()} of them`}.`);
  for (const p of places) if (level.includes(p.id) && !won.includes(p.id)) p.place = 1 + won.length;
  return { places: places.sort((a, b) => a.place - b.place), headline };
}

export default defineRules<State, Move, View>({
  moves,

  start(table) {
    const s: State = {
      phase: "ear",
      stretch: 0,
      ear: null,
      deaf: false,
      strikes: 0,
      tries: 0,
      gaveUp: null,
      nerves: NERVES.first,
      cup: "milk",
      base: 0,
      lastCall: 0,
      closing: 0,
      planned: 0,
      early: false,
      script: {},
      order: [],
      lines: {},
      spent: [],
      again: {},
      opens: {},
      turned: [],
      tells: [],
      tellers: 1,
      heard: [],
      upTo: 0,
      on: false,
      votes: {},
      settling: false,
      outcome: null,
      her: sleeper(4, 8, 4, 1),
      fine: null,
      scores: zeros(table.seats),
      fingers: zeros(table.seats),
      woken: 0,
      deck: newDeck(table.rng, table.seen),
      sooner: {},
      spoken: {},
      idle: {},
      touched: [],
      played: [],
      gone: table.seats.filter((x) => x.gone).map((x) => x.id),
    };
    if (table.options.listen === false) return practice(s, table, ENTER_SECONDS);
    table.timer(EAR_SECONDS);
    return s;
  },

  move(s, me, move, table) {
    // The phone on the table reports by itself. That doesn't mean its owner is awake.
    if (move.type !== "heard") {
      for (const list of [s.touched, s.played]) if (!list.includes(me)) list.push(me);
      s.idle[me] = 0;
    }
    switch (move.type) {
      case "here":
        return s;
      case "ear":
        if (s.ear === me) {
          // It had nodded off and somebody has seen to it. The slate is clean, but this stretch goes on with buttons.
          s.strikes = 0;
          if (s.phase === "read") s.deaf = false;
          return s;
        }
        if (s.ear !== null) return refuse("Another phone is already listening.");
        // Phones ask for permission first, and that can take its owner a while.
        if (s.phase !== "ear" && s.phase !== "practice") return refuse("Too late for that. Hold the button instead.");
        s.ear = me;
        s.tries = 0;
        return practice(s, table);
      case "thumbs":
        if (s.phase === "ear") return practice(s, table);
        if (s.ear !== me) return refuse("That's up to whoever's phone is on the table.");
        s.ear = null;
        s.deaf = false;
        return s;
      case "heard":
        if (s.ear !== me || s.deaf || (s.phase !== "stretch" && s.phase !== "practice")) return s;
        return listen(s, move, table);
      case "pad":
        if (s.phase !== "stretch" && s.phase !== "practice") return refuse(s.phase === "read" ? "Not yet. Only read it." : "Closed. She's looking.");
        nod(s, clock(s, table));
        return move.what === "noise" || s.phase === "practice" ? tell(s, me, move, table) : press(s, me, move, table);
      case "blame":
        if (s.phase !== "blame" && s.phase !== "lock") return refuse("Too late to point fingers.");
        if (move.who === me) return refuse("Noble. But point at somebody else.");
        if (!here(s).includes(move.who)) return refuse("They've already left.");
        s.votes[me] = move.who;
        return point(s, table);
    }
  },

  timeout(s, table) {
    switch (s.phase) {
      case "ear":
        return practice(s, table);
      case "practice":
        // The phone couldn't hear them. Once more, louder, and then it's buttons for everybody. Not if the host skipped it.
        if (s.ear !== null && clock(s, table) >= PRACTICE.end - 1 && soundIn(s.heard, PRACTICE.say, PRACTICE.end) < GOOD_NIGHT) {
          if (s.tries < 2) return practice(s, table);
          s.gaveUp = s.ear;
          s.ear = null;
        }
        return read(s, table);
      case "read":
        return open(s, table);
      case "stretch":
        // A Skip that was meant for the reading and came a moment late: the stretch just goes on. The next one counts.
        if (s.base === 0 && clock(s, table) < OPENS) {
          s.base = Math.max(0.01, clock(s, table));
          table.timer(s.closing + LAG - s.base, { steady: true });
          return s;
        }
        nod(s, clock(s, table));
        return over(s, table);
      case "calm":
        pay(s.scores, s.outcome?.points ?? {});
        return read(s, table);
      case "awake":
        return blame(s, table);
      case "blame":
        // With every finger up there was already a last chance.
        if (s.settling) return verdict(s, table);
        s.phase = "lock";
        table.timer(LOCK_SECONDS, { steady: true });
        return s;
      case "lock":
        return verdict(s, table);
      case "fine":
        if (s.fine?.who) s.scores[s.fine.who] -= s.fine.paid;
        for (const id of s.fine?.to ?? []) s.scores[id] += s.fine!.gets;
        return read(s, table);
      case "over":
        return s;
    }
  },

  /**
   * A pause in "Good night, Mrs. Pellet" would leave them half a second to say
   * it in. So the room gets quiet once more and they say all of it. Not if
   * somebody has made a sound: that was at a certain moment, and it would come
   * again by itself.
   */
  rewind(s, table) {
    const t = clock(s, table);
    return s.phase === "practice" && t > 0 && t < PRACTICE.stop && !s.heard.length && !s.tells.length ? t : 0;
  },

  roster(s, table) {
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    for (const { id } of table.seats) for (const list of [s.scores, s.fingers]) list[id] ??= 0;
    // Without the phone on the table, everybody uses their thumbs.
    if (s.ear !== null && s.gone.includes(s.ear)) s.ear = null;
    for (const id of Object.keys(s.script)) if (s.gone.includes(id) && !s.lines[id]?.ok) drop(s, id);
    if (s.phase === "stretch" && here(s).length) return follow(s, table);
    if (s.phase === "blame") {
      // An empty chair neither points nor pays.
      const dropped = Object.keys(s.votes).filter((id) => s.gone.includes(id) || s.gone.includes(s.votes[id]));
      for (const id of dropped) delete s.votes[id];
      if (s.settling && !allIn(table.seats, s.votes)) {
        s.settling = false;
        table.timer(BLAME_SECONDS);
      }
      return point(s, table);
    }
    if (s.phase === "lock") for (const id of Object.keys(s.votes)) if (s.gone.includes(id) || s.gone.includes(s.votes[id])) delete s.votes[id];
    return s;
  },

  view(s, me, table) {
    const heard = listening(s);
    const sound = soundOf(s);
    const t = clock(s, table);
    const part = me ? s.script[me] : undefined;
    const bubble = (id: PlayerId): Bubble[] => (s.lines[id] ? [{ id, ...s.lines[id], text: s.lines[id].ok ? textOf(s, id, table) : null }] : []);
    const line = (id: PlayerId, cue: PlayerId | null): View["line"] => {
      const text = textOf(s, id, table);
      return {
        text,
        cue: cue ? textOf(s, cue, table) : null,
        opens: s.opens[id],
        turn: s.turned.includes(id),
        waited: after(s, id).length > 0,
        late: after(s, id).some((x) => began(s, x) < began(s, id)),
        longest: longest(text),
        missed: s.phase === "stretch" && heard && !s.on && !s.lines[id] ? found(s, id, text, s.upTo - TAPPED.before, s.upTo) : null,
      };
    };
    return {
      phase: s.phase,
      stretch: s.stretch,
      of: STRETCHES,
      night: Math.max(1, nightOf(s.stretch)),
      times: timesOf(Math.max(1, s.stretch)),
      ear: s.ear,
      deaf: s.deaf,
      tellers: s.tellers,
      tries: s.tries,
      gaveUp: s.gaveUp ?? null,
      cup: s.cup,
      her: s.her,
      base: s.base,
      lastCall: s.lastCall,
      closing: s.closing,
      early: s.early,
      sound,
      upTo: heard ? s.upTo : t,
      on: heard ? s.on : stillOn(s, sound),
      speakers: speakers(s),
      bubbles: speakers(s).flatMap(bubble),
      again: s.again,
      dozing: here(s).filter((id) => (s.idle[id] ?? 0) >= DOZED && !s.script[id]),
      in: Object.keys(s.votes),
      scores: s.scores,
      fingers: s.fingers,
      woken: s.woken,
      ...(s.phase === "over" ? { winners: winners(s, table.seats).won } : {}),
      ...(me && part && (s.phase === "read" || s.phase === "stretch") ? { line: line(me, part.cue) } : {}),
      ...(me && s.votes[me] ? { vote: s.votes[me] } : {}),
      ...(me && !s.played.includes(me) ? { untouched: true as const } : {}),
      ...(s.outcome
        ? {
            outcome: s.outcome,
            unsaid: speakers(s)
              .filter((id) => !s.lines[id])
              .map((id) => ({ id, text: textOf(s, id, table) })),
          }
        : {}),
      ...(s.fine ? { fine: { votes: s.votes, ...s.fine } } : {}),
    };
  },

  // Reading and saying a line share a label, so that a phone buzzes once, before it has to be quiet.
  step(s) {
    if (s.phase === "ear" || s.phase === "over") return s.phase;
    if (s.phase === "practice") return `practice:${s.tries}`;
    const label = s.phase === "read" || s.phase === "stretch" ? "line" : s.phase === "lock" ? "blame" : s.phase;
    return `${label}:${s.stretch}`;
  },

  waiting(s) {
    if (s.phase === "ear") return here(s);
    if (s.phase === "read") return speakers(s);
    if (s.phase === "stretch") return speakers(s).filter((id) => !s.lines[id] || s.lines[id].on);
    if (s.phase === "blame") return here(s).filter((id) => !s.votes[id]);
    return [];
  },

  scores: (s) => s.scores,

  results: (s, seats) => (s.phase === "over" ? finish(s, seats) : null),

  bot: (view: View, me: PlayerId, rng, table: TableInfo) => botMove(view, me, rng, table),
});
