/**
 * The Trust Issues rules engine.
 *
 * `reduce(state, actor, action, ctx)` is a pure function: it never touches the
 * network, the clock or a random source except through `ctx`. The server loads
 * the room, calls reduce, and saves the result with a compare-and-swap, so the
 * same code runs identically on every serverless instance and in the tests.
 */

import {
  AVATAR_COUNT,
  CHEER_LIMIT,
  CHEERS,
  DOORS,
  EXTEND_SECONDS,
  HIDE,
  JOKE_MAX,
  LAST_CALL,
  MAX_PLAYERS,
  MEMO_MAX,
  MIN_PLAYERS,
  MIN_PLAYERS_FOR_RAT,
  NOBODY,
  PITCH_MAX,
  RECLAIM_MS,
  seasonAt,
  SECRETS_MAX,
  TIMERS,
} from "./constants";
import { drawStatements, isAnswer, isDark, secretsFor, toldFor } from "./detector";
import { buildFinaleBeats, finalStandings, standings } from "./finale";
import { emptyNight, remember } from "./night";
import { ALL_STYLES, beatSeconds, explains, howtoKey, introSeconds, isAgain, isAuto, paceFactor } from "./pacing";
import { buildPlaylist, ContentError, dealGifts, playlistContentIds, runAt } from "./playlist";
import { pickOne, shuffle, type Rng } from "./rng";
import {
  doorRisk,
  emptyOutcome,
  faceTally,
  hideSearches,
  hotPay,
  judge,
  payUnderdogs,
  potLimit,
  scoreChoiceRead,
  scoreDetector,
  scoreDilemma,
  scoreDoors,
  scoreFace,
  scoreFib,
  scoreGift,
  scoreHide,
  scoreHot,
  scoreMemo,
  scoreRat,
  scoreScaleRead,
  scoreSort,
  scoreTrust,
  uniqueMax,
  type Outcome,
} from "./scoring";
import { DEFAULT_SETTINGS, patchSettings } from "./settings";
import { countWords, doorLoot, doorStart, hotFuses, twistsFor, wordLimit } from "./twists";
import { cleanAnswer, cleanLine, cleanName, normalize, sameAnswer, tooCloseToTruth } from "./text";
import type {
  Action,
  Actor,
  Beat,
  Deltas,
  DetectorRound,
  DilemmaRound,
  DoorsRound,
  ErrorCode,
  FaceOption,
  FaceRound,
  FibOption,
  FibRound,
  GameState,
  GiftRound,
  HideRound,
  HotRound,
  HowtoKey,
  Library,
  MemoRound,
  Player,
  PlayerId,
  PlayerStats,
  PlaylistItem,
  ReadRound,
  ReduceResult,
  Round,
  SortRound,
  TrustRound,
  TwistId,
} from "./types";

export interface Ctx {
  now: number;
  rng: Rng;
  library: Library;
  /** When each piece of content was last played, for `start`. */
  seen?: Readonly<Record<string, number>>;
  /** Whether a player's phone is awake. Everyone is, unless told otherwise. */
  awake?: (id: PlayerId) => boolean;
}

const USED_LIMIT = 800;
/** How many ready-made lies a stuck player gets to choose from. */
const OFFERS = 3;
/** A "time's up" request is accepted this many ms early, to absorb clock rounding. */
const TICK_TOLERANCE_MS = 400;
/**
 * If the TV only asks to move on this long after a reveal's time ran out, it
 * was asleep or offline and nobody saw the moment. It gets shown again.
 */
const MISSED_MOMENT_MS = 6000;

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function done(state: GameState, changed = true): ReduceResult {
  return { ok: true, state, changed };
}

function fail(code: ErrorCode, message: string): ReduceResult {
  return { ok: false, code, message };
}

export function emptyStats(): PlayerStats {
  return {
    fooled: 0,
    fellFor: 0,
    truths: 0,
    likes: 0,
    reads: 0,
    trivia: 0,
    trustedBy: 0,
    selfTrust: 0,
    betrayals: 0,
    ratCatches: 0,
    ratEscapes: 0,
    laughs: 0,
    spotted: 0,
    blended: 0,
    alarms: 0,
    sorted: 0,
    booms: 0,
    hidden: 0,
    conned: 0,
    calls: 0,
  };
}

export function newGame(code: string, hostHash: string, now: number): GameState {
  return {
    schema: 1,
    code,
    createdAt: now,
    hostHash,
    settings: structuredClone(DEFAULT_SETTINGS),
    players: [],
    nextPlayerNo: 1,
    gameNo: 1,
    stage: "lobby",
    seq: 1,
    deadline: null,
    pausedLeft: null,
    playlist: [],
    index: -1,
    round: null,
    stageBeats: [],
    beat: 0,
    introsSeen: [],
    prophecy: null,
    used: [],
  };
}

/** Players who are in the game (not audience, not removed). */
export function activePlayers(s: GameState): Player[] {
  return s.players.filter((p) => p.role === "player" && !p.gone);
}

function isGone(s: GameState, id: PlayerId): boolean {
  const p = s.players.find((x) => x.id === id);
  return !p || p.gone;
}

/** Round participants who are still in the room. */
function live(s: GameState, r: Round): PlayerId[] {
  return r.participants.filter((id) => !isGone(s, id));
}

function nameOf(s: GameState): (id: PlayerId) => string {
  return (id) => s.players.find((p) => p.id === id)?.name ?? "Someone";
}

function setClock(s: GameState, seconds: number, now: number): void {
  s.deadline = now + Math.round(seconds * paceFactor(s.settings) * 1000);
  s.pausedLeft = null;
}

function setTimer(s: GameState, key: keyof typeof TIMERS, now: number): void {
  setClock(s, TIMERS[key], now);
}

function clearTimer(s: GameState): void {
  s.deadline = null;
  s.pausedLeft = null;
}

/** Whether somebody other than `me` is already this character. */
function avatarTaken(s: GameState, avatar: number, me?: PlayerId): boolean {
  return s.players.some((p) => !p.gone && p.id !== me && p.avatar === avatar);
}

function firstFreeAvatar(s: GameState, startAt = 0): number {
  const taken = new Set(s.players.filter((p) => !p.gone).map((p) => p.avatar));
  for (let i = 0; i < AVATAR_COUNT; i++) {
    const idx = (startAt + i) % AVATAR_COUNT;
    if (!taken.has(idx)) return idx;
  }
  return startAt % AVATAR_COUNT;
}

/* ------------------------------------------------------------------ */
/* Joining                                                             */
/* ------------------------------------------------------------------ */

export type JoinResult =
  | { ok: true; state: GameState; playerId: PlayerId; how: "joined" | "reclaimed" | "audience" }
  | { ok: false; code: ErrorCode; message: string };

/**
 * Adds a player (or returns their old seat).
 *
 * - Same name as someone whose phone has gone quiet: they get that seat back,
 *   with a fresh token, so a dead phone or a cleared browser is recoverable.
 * - Same name as someone still connected: a number is added ("Sam 2").
 * - Room full: they join the audience and watch.
 * - Game already running: they play from the next question, starting level
 *   with whoever is currently last, so arriving late is never an advantage.
 */
export function joinRoom(
  prev: GameState,
  args: {
    name: string;
    tokenHash: string;
    now: number;
    presence: Readonly<Record<string, number>>;
    /** The character this phone played last time. Theirs again, if nobody has taken it. */
    avatar?: number;
  },
): JoinResult {
  const s: GameState = structuredClone(prev);
  const name = cleanName(args.name);
  if (!name) return { ok: false, code: "invalid", message: "Please enter a name." };

  const key = normalize(name) || name.toLowerCase();
  const sameName = s.players.find((p) => !p.gone && (normalize(p.name) || p.name.toLowerCase()) === key);
  if (sameName) {
    const lastSeen = args.presence[sameName.id] ?? 0;
    if (args.now - lastSeen > RECLAIM_MS) {
      sameName.tokenHash = args.tokenHash;
      return { ok: true, state: s, playerId: sameName.id, how: "reclaimed" };
    }
  }

  let finalName = name;
  if (sameName) {
    const taken = new Set(s.players.filter((p) => !p.gone).map((p) => p.name.toLowerCase()));
    for (let n = 2; n < 50; n++) {
      const suffix = ` ${n}`;
      const candidate = Array.from(name).slice(0, 14 - suffix.length).join("").trim() + suffix;
      if (!taken.has(candidate.toLowerCase())) {
        finalName = candidate;
        break;
      }
    }
  }

  const inGame = s.stage !== "lobby";
  const showOver = s.stage === "finale" || s.stage === "done";
  const seats = activePlayers(s).length;
  const role: Player["role"] = seats >= MAX_PLAYERS || showOver ? "audience" : "player";
  const current = activePlayers(s);
  // Leaving and coming back is no way up the table.
  const before = s.players.filter((p) => p.gone && p.role === "player" && p.name.toLowerCase() === name.toLowerCase()).map((p) => p.score);
  const floor = current.length ? Math.min(...current.map((p) => p.score), ...before) : 0;

  const player: Player = {
    id: `p${s.nextPlayerNo++}`,
    name: finalName,
    avatar:
      args.avatar !== undefined && args.avatar >= 0 && args.avatar < AVATAR_COUNT && !avatarTaken(s, args.avatar)
        ? args.avatar
        : // Somewhere different in the cast for every room, and never two neighbours in a row.
          firstFreeAvatar(s, Math.floor(s.createdAt / 1000) + s.nextPlayerNo * 7),
    tokenHash: args.tokenHash,
    score: inGame && role === "player" ? floor : 0,
    role,
    joinedAt: args.now,
    activeFrom: inGame ? s.index + 1 : 0,
    remote: false,
    gone: false,
    stats: emptyStats(),
  };
  s.players.push(player);
  return { ok: true, state: s, playerId: player.id, how: role === "audience" ? "audience" : "joined" };
}

/* ------------------------------------------------------------------ */
/* Show flow                                                           */
/* ------------------------------------------------------------------ */

/** Who still needs this explained: anyone who hasn't seen it and hasn't asked to be spared. */
export function newTo(s: GameState, key: HowtoKey): PlayerId[] {
  if (!explains(s.settings) || s.introsSeen.includes(key)) return [];
  return activePlayers(s)
    .filter((p) => p.howto !== false && !p.knows?.includes(key))
    .map((p) => p.id);
}

/** Whether everybody here knows a game, whether or not anybody wants things explained. */
function allKnow(s: GameState, key: HowtoKey): boolean {
  return s.introsSeen.includes(key) || activePlayers(s).every((p) => p.knows?.includes(key));
}

function openShow(s: GameState, ctx: Ctx): void {
  s.stage = "opening";
  s.stageBeats = [];
  if (s.prophecy && Object.keys(s.prophecy.votes).length > 0) {
    s.stageBeats.push({ t: "doomed", doomed: s.prophecy.doomed });
  }
  if (newTo(s, "show").length) {
    s.stageBeats.push({ t: "howto" });
    s.introsSeen.push("show");
  }
  s.beat = 0;
  clearTimer(s);
  if (s.stageBeats.length) s.seq++;
  // A room full of regulars gets straight to it.
  else goToItem(s, 0, ctx);
}

function finishProphecy(s: GameState, ctx: Ctx): void {
  const prophecy = s.prophecy ?? { votes: {}, doomed: [] };
  const tally = new Map<PlayerId, number>();
  for (const [voter, target] of Object.entries(prophecy.votes)) {
    if (isGone(s, voter) || isGone(s, target)) continue;
    tally.set(target, (tally.get(target) ?? 0) + 1);
  }
  const max = Math.max(0, ...tally.values());
  const tied = [...tally.entries()].filter(([, n]) => n === max).map(([id]) => id);
  // A wide tie means the room has no real pick, so nobody is singled out.
  prophecy.doomed = max > 0 && tied.length <= 2 ? tied : [];
  s.prophecy = prophecy;
  openShow(s, ctx);
}

/** Seconds for the title card that is up. */
function titleSeconds(s: GameState): number {
  const item = s.playlist[s.index];
  if (!item || item.kind === "board") return TIMERS.board;
  return introSeconds(newTo(s, howtoKey(item)).length > 0, isAgain({ run: runAt(s.playlist, s.index), final: s.index === s.playlist.length - 1 }));
}

function goToItem(s: GameState, index: number, ctx: Ctx): void {
  if (index >= s.playlist.length) {
    // The last round is still in the envelope. This is how things stood when the room last saw the
    // scores: before it began, or in The Lie Detector just before the lights went out.
    const lit = s.round?.kind === "detector" ? s.round.beats.findLast((b) => b.t === "detectorResult" && b.totals) : undefined;
    const seen = lit?.t === "detectorResult" ? lit.totals : undefined;
    s.sealed = Object.fromEntries(s.players.map((p) => [p.id, seen?.[p.id] ?? p.score]));
  }
  if (s.round && !s.round.applied) applyScores(s);
  if (index >= s.playlist.length) {
    s.round = null;
    s.index = s.playlist.length;
    s.stage = "finale";
    s.final = standings(s);
    s.stageBeats = buildFinaleBeats(s);
    s.beat = 0;
    clearTimer(s);
    s.seq++;
    return;
  }
  const item = s.playlist[index];
  s.index = index;
  s.beat = 0;
  s.seq++;
  if (item.kind === "board") {
    s.round = null;
    s.stage = "board";
    clearTimer(s);
    return;
  }

  const participants = activePlayers(s)
    .filter((p) => p.activeFrom <= index)
    .map((p) => p.id);
  const twist = drawTwist(s, item, participants, ctx.rng);
  const base = {
    // Everything in a golden round counts double, which is what a multiplier is for.
    mult: item.mult * (twist === "golden" ? 2 : 1),
    participants,
    beats: [] as Beat[],
    deltas: null,
    statAdds: null,
    applied: false,
    ...(twist ? { twist } : {}),
    ...(twist === "underdog" ? { underdogs: underdogsOf(s, participants) } : {}),
  };
  if (item.kind === "fib") {
    s.round = {
      ...base,
      kind: "fib",
      q: item.q,
      final: item.final,
      ratId: null,
      step: "write",
      lies: {},
      options: [],
      picks: {},
      likes: {},
      ratVotes: {},
    };
  } else if (item.kind === "read") {
    s.round = {
      ...base,
      kind: "read",
      sub: item.sub,
      q: item.q,
      optionPids: item.sub === "who" ? participants.slice() : [],
      step: "answer",
      answers: {},
    };
  } else if (item.kind === "trust") {
    s.round = { ...base, kind: "trust", q: item.q, step: "trust", trusts: {}, answers: {} };
  } else if (item.kind === "memo") {
    s.round = {
      ...base,
      kind: "memo",
      question: item.q[item.real],
      oddQuestion: item.q[item.real === "a" ? "b" : "a"],
      oddId: null,
      step: "write",
      answers: {},
      votes: {},
    };
  } else if (item.kind === "face") {
    s.round = { ...base, kind: "face", q: item.q, step: "write", jokes: {}, options: [], votes: {}, topId: null, guesses: {} };
  } else if (item.kind === "doors") {
    s.round = {
      ...base,
      kind: "doors",
      step: "choose",
      door: 0,
      crew: participants.length,
      inside: participants.slice(),
      bags: Object.fromEntries(participants.map((id) => [id, doorStart(twist)])),
      choices: {},
      caught: [],
    };
  } else if (item.kind === "sort") {
    s.round = { ...base, kind: "sort", q: item.q, step: "sort", answers: {} };
  } else if (item.kind === "hot") {
    s.round = {
      ...base,
      kind: "hot",
      step: "hold",
      lot: 0,
      holder: null,
      from: null,
      burned: 0,
      since: 0,
      passes: 0,
      earned: {},
      banked: Object.fromEntries(participants.map((id) => [id, 0])),
      victims: [],
    };
  } else if (item.kind === "hide") {
    s.round = { ...base, kind: "hide", step: "hide", hides: {}, says: {}, seeks: {} };
  } else if (item.kind === "gift") {
    s.round = { ...base, kind: "gift", step: "pitch", ...dealGifts(item, participants, ctx.rng), pitches: {}, takes: {} };
  } else if (item.kind === "detector") {
    s.round = {
      ...base,
      kind: "detector",
      step: "call",
      statements: drawStatements(s, participants, item.facts, base.mult, ctx.rng),
      no: 0,
      swear: null,
      calls: {},
      banked: Object.fromEntries(participants.map((id) => [id, 0])),
      hits: {},
      fooled: {},
    };
    // Everybody has gone home. There is nobody left to say anything about.
    if (!(s.round as DetectorRound).statements.length) return goToItem(s, index + 1, ctx);
  } else {
    const param = item.sub === "pot" ? potLimit(participants.length) : item.sub === "unique" ? uniqueMax(participants.length) : 0;
    s.round = { ...base, kind: "dilemma", sub: item.sub, param, step: "choose", choices: {} };
  }
  s.stage = "intro";
  s.ready = [];
  // A how-to waits for a host who drives by hand. A title card that is only a
  // name moves on by itself.
  if (newTo(s, howtoKey(item)).length) clearTimer(s);
  else setClock(s, titleSeconds(s), ctx.now);
}

/** Everyone in last place, unless that is most of the room. */
function underdogsOf(s: GameState, participants: readonly PlayerId[]): PlayerId[] {
  const scores = participants.map((id) => s.players.find((p) => p.id === id)?.score ?? 0);
  const least = Math.min(...scores);
  const last = participants.filter((_, i) => scores[i] === least);
  return last.length * 2 <= participants.length ? last : [];
}

/**
 * A rule of its own for this round, if it was marked for one. If somebody is
 * still learning the game, the next round that suits gets it instead.
 */
function drawTwist(s: GameState, item: PlaylistItem, participants: readonly PlayerId[], rng: Rng): TwistId | undefined {
  if (!item.shake || item.kind === "board" || s.settings.twists === false) return undefined;
  const used = s.twisted ?? [];
  const fits = twistsFor(item.kind, s.settings.ages ?? "teens").filter((id) => !used.includes(id) && (id !== "underdog" || underdogsOf(s, participants).length > 0));
  if (!fits.length || !allKnow(s, howtoKey(item))) {
    item.shake = false;
    const later = s.playlist.slice(s.index + 1, -1).find((it) => it.kind !== "board" && !it.shake && !(it.kind === "fib" && it.rat));
    if (later) later.shake = true;
    return undefined;
  }
  // A twist made for this very game beats one that works anywhere, more often than not.
  const own = fits.filter((id) => id !== "golden" && id !== "underdog");
  const twist = pickOne(own.length && rng() < 0.7 ? own : fits, rng);
  s.twisted = [...used, twist];
  return twist;
}

function beginRound(s: GameState, ctx: Ctx): void {
  const r = s.round;
  const item = s.playlist[s.index];
  if (!r || !item) return;
  const key = howtoKey(r);
  if (!s.introsSeen.includes(key)) s.introsSeen.push(key);
  s.stage = "play";
  s.beat = 0;
  s.seq++;
  switch (r.kind) {
    case "fib": {
      const present = live(s, r);
      if (item.kind === "fib" && item.rat && present.length >= MIN_PLAYERS_FOR_RAT) {
        r.ratId = pickOne(present, ctx.rng);
      }
      r.step = "write";
      setTimer(s, "write", ctx.now);
      break;
    }
    case "read":
      r.step = "answer";
      setTimer(s, r.sub === "scale" ? "scale" : "read", ctx.now);
      break;
    case "trust":
      r.step = "trust";
      setTimer(s, "trust", ctx.now);
      break;
    case "dilemma":
      r.step = "choose";
      setTimer(s, "dilemma", ctx.now);
      break;
    case "memo": {
      const present = live(s, r);
      r.clean = r.twist === "clean" && ctx.rng() < 0.5;
      r.oddId = present.length && !r.clean ? pickOne(present, ctx.rng) : null;
      r.step = "write";
      setTimer(s, "memoWrite", ctx.now);
      break;
    }
    case "face":
      r.step = "write";
      setTimer(s, "jokeWrite", ctx.now);
      break;
    case "doors":
      r.step = "choose";
      setTimer(s, "door", ctx.now);
      break;
    case "sort":
      r.step = "sort";
      setTimer(s, "sort", ctx.now);
      break;
    case "hot":
      lightFuse(s, r, ctx);
      break;
    case "hide":
      r.step = "hide";
      setTimer(s, "hide", ctx.now);
      break;
    case "gift":
      r.step = "pitch";
      setTimer(s, "pitch", ctx.now);
      break;
    case "detector":
      if (!nextStatement(s, r, 0)) endDetector(s, r);
      else setTimer(s, "call", ctx.now);
      break;
  }
}

function applyScores(s: GameState): void {
  const r = s.round;
  if (!r || r.applied) return;
  r.applied = true;
  if (!r.deltas) return;
  remember(s, r);
  for (const p of s.players) {
    const d = r.deltas[p.id];
    if (d) p.score = Math.max(0, p.score + d.total);
    const adds = r.statAdds?.[p.id];
    if (adds) {
      for (const [k, v] of Object.entries(adds) as [keyof PlayerStats, number][]) {
        // Rooms saved before a counter existed don't have it yet.
        p.stats[k] = (p.stats[k] ?? 0) + v;
      }
    }
  }
}

/**
 * The end of a round: its scores. In the last round of the show they go into
 * an envelope instead, and stay there until the finale.
 */
function scoresBeat(s: GameState, r: Round, deltas: Deltas): Beat {
  if (r.underdogs) payUnderdogs({ deltas }, r.underdogs);
  return s.index === s.playlist.length - 1 ? { t: "sealed" } : { t: "scores", deltas, before: Object.fromEntries(activePlayers(s).map((p) => [p.id, p.score])) };
}

function startReveal(s: GameState, r: Round, out: Outcome, beats: Beat[]): void {
  r.deltas = out.deltas;
  r.statAdds = out.stats;
  r.beats = beats;
  r.step = "reveal";
  s.beat = 0;
  clearTimer(s);
  s.seq++;
  if (beats[0]?.t === "scores") applyScores(s);
}

/* ------------------------------------------------------------------ */
/* Fib                                                                 */
/* ------------------------------------------------------------------ */

function buildFibOptions(s: GameState, r: FibRound, rng: Rng): FibOption[] {
  const truthText = cleanAnswer(r.q.truth);
  const lies: Omit<FibOption, "id">[] = [];
  for (const p of live(s, r)) {
    const lie = r.lies[p];
    if (!lie) continue;
    const twin = lies.find((l) => sameAnswer(l.text, lie));
    if (twin) twin.authors.push(p);
    else lies.push({ text: lie, truth: false, authors: [p], house: false });
  }
  // Small rooms and missing answers are padded with house lies, so there are
  // always at least four wrong answers to choose from.
  const want = Math.max(4, lies.length);
  // Ones that a stuck player has already looked at come last: they know those aren't true.
  const shown = Object.values(r.offers ?? {}).flat();
  const decoys = shuffle(r.q.decoys, rng).sort((a, b) => Number(shown.includes(cleanAnswer(a))) - Number(shown.includes(cleanAnswer(b))));
  for (const decoy of decoys) {
    if (lies.length >= want) break;
    const text = cleanAnswer(decoy);
    if (!text || sameAnswer(text, truthText) || lies.some((l) => sameAnswer(l.text, text))) continue;
    lies.push({ text, truth: false, authors: [], house: true });
  }
  const all = shuffle([{ text: truthText, truth: true, authors: [], house: false }, ...lies], rng);
  return all.map((o, i) => ({ ...o, id: String.fromCharCode(97 + i) }));
}

function resolveFib(s: GameState, r: FibRound): void {
  const present = live(s, r);
  const out = scoreFib({ mult: r.mult, participants: present, options: r.options, picks: r.picks, likes: r.likes, ratId: r.ratId, borrowed: r.borrowed });
  const pickersOf = (o: FibOption) => present.filter((p) => r.picks[p] === o.id);
  const heartsOf = (o: FibOption) => present.filter((p) => r.likes[p] === o.id && !o.authors.includes(p)).length;
  const lies = r.options.filter((o) => !o.truth);
  const truth = r.options.find((o) => o.truth)!;

  const beats: Beat[] = [];
  const picked = lies
    .map((o, order) => ({ o, order, n: pickersOf(o).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => a.n - b.n || a.order - b.order);
  for (const { o } of picked) {
    const borrowed = o.authors.filter((id) => r.borrowed?.[id]);
    beats.push({ t: "fibLie", text: o.text, pickers: pickersOf(o), authors: o.authors.slice(), house: o.house, likes: heartsOf(o), ...(borrowed.length ? { borrowed } : {}) });
  }
  beats.push({ t: "fibTruth", text: truth.text, pickers: pickersOf(truth), note: r.q.note });
  const left = lies.filter((o) => pickersOf(o).length === 0 && !o.house);
  if (left.length) {
    beats.push({ t: "fibLeft", items: left.map((o) => ({ text: o.text, authors: o.authors.slice(), likes: heartsOf(o) })) });
  }
  const ratInPlay = r.ratId !== null && present.includes(r.ratId) && present.length >= 3;
  if (!ratInPlay) r.ratId = null;
  beats.push(ratInPlay ? { t: "ratAlert" } : scoresBeat(s, r, out.deltas));
  startReveal(s, r, out, beats);
}

function resolveRat(s: GameState, r: FibRound): void {
  const present = live(s, r);
  const out: Outcome = { deltas: r.deltas ?? emptyOutcome(present).deltas, stats: r.statAdds ?? {} };
  const ratId = r.ratId!;
  const votes: Record<PlayerId, PlayerId> = {};
  for (const p of present) if (p !== ratId && r.ratVotes[p]) votes[p] = r.ratVotes[p];
  const res = scoreRat(out, { mult: r.mult, participants: present, ratId, wrote: r.lies[ratId] !== undefined, votes });
  r.deltas = out.deltas;
  r.statAdds = out.stats;
  r.beats.push({ t: "ratReveal", ratId, accusers: res.accusers, votes, caught: res.caught });
  r.beats.push(scoresBeat(s, r, out.deltas));
  r.step = "reveal";
  s.beat = r.beats.findIndex((b) => b.t === "ratReveal");
  clearTimer(s);
  s.seq++;
}

/* ------------------------------------------------------------------ */
/* Read the Room, Trust Fall, Dilemma                                  */
/* ------------------------------------------------------------------ */

function resolveRead(s: GameState, r: ReadRound): void {
  const present = live(s, r);
  const answers: ReadRound["answers"] = {};
  for (const p of present) if (r.answers[p]) answers[p] = r.answers[p];
  if (r.sub === "scale") {
    const res = scoreScaleRead({ mult: r.mult, participants: present, answers });
    const values: Record<PlayerId, number> = {};
    const guesses: Record<PlayerId, number> = {};
    for (const [p, a] of Object.entries(answers)) {
      values[p] = a.own;
      guesses[p] = a.guess;
    }
    startReveal(s, r, res, [
      { t: "scaleTally", values, avg: res.avg },
      { t: "scaleGuesses", guesses, off: res.off, avg: res.avg },
      scoresBeat(s, r, res.deltas),
    ]);
    return;
  }
  const optionCount = r.sub === "who" ? r.optionPids.length : (r.q as { options: string[] }).options.length;
  const res = scoreChoiceRead({ mult: r.mult, participants: present, optionCount, answers });
  const guesses: Record<PlayerId, number> = {};
  for (const [p, a] of Object.entries(answers)) guesses[p] = a.guess;
  startReveal(s, r, res, [
    { t: "readTally", counts: res.counts, top: res.top },
    { t: "readGuesses", guesses, result: res.result },
    scoresBeat(s, r, res.deltas),
  ]);
}

function resolveTrust(s: GameState, r: TrustRound): void {
  const present = live(s, r);
  const res = scoreTrust({ mult: r.mult, participants: present, trusts: r.trusts, answers: r.answers, correct: r.q.answer, nameOf: nameOf(s), noSelf: r.twist === "noself" });
  const answers: Record<PlayerId, number | null> = {};
  for (const p of present) answers[p] = r.answers[p] ?? null;
  startReveal(s, r, res, [
    { t: "trustAnswer", answers, correct: r.q.answer, note: r.q.note },
    scoresBeat(s, r, res.deltas),
  ]);
}

function resolveDilemma(s: GameState, r: DilemmaRound): void {
  const present = live(s, r);
  const res = scoreDilemma({ mult: r.mult, sub: r.sub, param: r.param, participants: present, choices: r.choices, nameOf: nameOf(s) });
  const choices: Record<PlayerId, string | null> = {};
  for (const p of present) choices[p] = r.choices[p] ?? null;
  startReveal(s, r, res, [
    { t: "dilemmaChoices", choices },
    { t: "dilemmaOutcome", headline: res.headline, lines: res.lines, winners: res.winners, losers: res.losers },
    scoresBeat(s, r, res.deltas),
  ]);
}

/* ------------------------------------------------------------------ */
/* Wrong Memo                                                          */
/* ------------------------------------------------------------------ */

function resolveMemo(s: GameState, r: MemoRound): void {
  const present = live(s, r);
  const oddId = r.oddId !== null && present.includes(r.oddId) ? r.oddId : null;
  const votes: Record<PlayerId, PlayerId> = {};
  for (const p of present) if (r.votes[p] && (r.votes[p] === NOBODY || present.includes(r.votes[p]))) votes[p] = r.votes[p];
  const clean = r.clean ? { clean: true } : {};
  const res = scoreMemo({ mult: r.mult, participants: present, oddId, ...clean, answered: (id) => r.answers[id] !== undefined, votes });
  startReveal(s, r, res, [
    { t: "memoVotes", votes },
    { t: "memoReveal", oddId, ...clean, question: r.clean ? r.question : r.oddQuestion, spotted: res.spotted, fooled: res.fooled },
    scoresBeat(s, r, res.deltas),
  ]);
}

/* ------------------------------------------------------------------ */
/* Straight Face                                                       */
/* ------------------------------------------------------------------ */

function buildFaceOptions(s: GameState, r: FaceRound, rng: Rng): FaceOption[] {
  const jokes: Omit<FaceOption, "id">[] = [];
  for (const p of live(s, r)) {
    const text = r.jokes[p];
    if (!text) continue;
    const twin = jokes.find((j) => sameAnswer(j.text, text));
    if (twin) twin.authors.push(p);
    else jokes.push({ text, authors: [p] });
  }
  return shuffle(jokes, rng).map((j, i) => ({ ...j, id: String.fromCharCode(97 + i) }));
}

/** The votes are in: the winning joke goes up, unsigned. */
function showTopJoke(s: GameState, r: FaceRound, rng: Rng): void {
  const present = live(s, r);
  const tally = faceTally(r.options, present, r.votes);
  const most = Math.max(0, ...r.options.map((o) => tally[o.id].length));
  const top = pickOne(r.options.filter((o) => tally[o.id].length === most), rng);
  r.topId = top.id;
  const tied = r.options.some((o) => o.id !== top.id && tally[o.id].length === most);
  startReveal(s, r, emptyOutcome(present), [{ t: "faceTop", text: top.text, voters: tally[top.id], ...(tied ? { tied } : {}) }]);
}

function resolveFace(s: GameState, r: FaceRound): void {
  const present = live(s, r);
  const res = scoreFace({ mult: r.mult, participants: present, options: r.options, votes: r.votes, topId: r.topId, guesses: r.guesses });
  const tally = faceTally(r.options, present, r.votes);
  const top = r.options.find((o) => o.id === r.topId)!;
  const guesses: Record<PlayerId, PlayerId> = {};
  // The author's own guess was only for show.
  for (const p of present) if (!top.authors.includes(p) && r.guesses[p]) guesses[p] = r.guesses[p];
  const rest = r.options
    .filter((o) => o.id !== top.id)
    .map((o) => ({ text: o.text, authors: o.authors.slice(), votes: tally[o.id].length, ...(tally[o.id].length === tally[top.id].length ? { tied: true } : {}) }))
    .sort((a, b) => b.votes - a.votes);
  r.deltas = res.deltas;
  r.statAdds = res.stats;
  r.beats.push({ t: "faceUnmask", text: top.text, authors: top.authors.slice(), guesses, right: res.right });
  if (rest.length) r.beats.push({ t: "faceRest", items: rest });
  r.beats.push(scoresBeat(s, r, res.deltas));
  r.step = "reveal";
  s.beat = r.beats.findIndex((b) => b.t === "faceUnmask");
  clearTimer(s);
  s.seq++;
}

/* ------------------------------------------------------------------ */
/* One More Door                                                       */
/* ------------------------------------------------------------------ */

/** Everyone inside has chosen (or frozen): settle this door and roll for the alarm. */
function resolveDoor(s: GameState, r: DoorsRound, rng: Rng): void {
  const inside = r.inside.filter((id) => !isGone(s, id));
  const stayed = inside.filter((p) => r.choices[p] === "stay");
  const ran = inside.filter((p) => r.choices[p] === "run");
  const froze = inside.filter((p) => r.choices[p] === undefined);
  for (const p of froze) r.bags[p] = 0;

  const risk = doorRisk(r.door, stayed.length, r.crew, r.twist);
  const alarm = stayed.length > 0 && rng() * 100 < risk;
  for (const p of stayed) {
    if (alarm) {
      r.bags[p] = 0;
      r.caught.push(p);
    } else {
      r.bags[p] += doorLoot(r.door, r.twist);
    }
  }
  const lastDoor = r.door === DOORS.loot.length - 1;
  const over = alarm || stayed.length === 0 || lastDoor;
  r.inside = over ? [] : stayed;
  const beat: Beat = { t: "doorsTurn", door: r.door, ran, stayed, froze, risk, alarm, bags: { ...r.bags }, over };
  r.choices = {};

  if (r.beats.length === 0) startReveal(s, r, emptyOutcome(live(s, r)), [beat]);
  else {
    r.beats.push(beat);
    r.step = "reveal";
    s.beat = r.beats.length - 1;
    clearTimer(s);
    s.seq++;
  }
  if (over) {
    const res = scoreDoors({ mult: r.mult, participants: live(s, r), bags: r.bags, caught: r.caught });
    r.deltas = res.deltas;
    r.statAdds = res.stats;
    r.beats.push(scoresBeat(s, r, res.deltas));
  }
}

/* ------------------------------------------------------------------ */
/* Sort Yourself Out                                                   */
/* ------------------------------------------------------------------ */

const TRICKIEST = 3;

function resolveSort(s: GameState, r: SortRound): void {
  const present = live(s, r);
  const res = scoreSort({ mult: r.mult, participants: present, items: r.q.items, answers: r.answers });
  const tricky = r.q.items
    .map((item, i) => {
      const got = present.map((p) => r.answers[p]?.[i]).filter((a) => a !== undefined);
      return { text: item.text, side: item.side, note: item.note, wrong: got.filter((a) => a !== item.side).length, of: got.length };
    })
    .filter((x) => x.wrong > 0)
    .sort((a, b) => b.wrong / b.of - a.wrong / a.of || b.wrong - a.wrong)
    .slice(0, TRICKIEST);
  const beats: Beat[] = [{ t: "sortResult", right: res.right, wrong: res.wrong }];
  if (tricky.length) beats.push({ t: "sortTricky", items: tricky });
  beats.push(scoresBeat(s, r, res.deltas));
  startReveal(s, r, res, beats);
}

/* ------------------------------------------------------------------ */
/* Hot Goods                                                           */
/* ------------------------------------------------------------------ */

/** Hands out the next parcel and lights it. Whoever has made least so far gets it first. */
function lightFuse(s: GameState, r: HotRound, ctx: Ctx): void {
  const present = live(s, r);
  const awake = present.filter((id) => ctx.awake?.(id) !== false);
  const pool = awake.length ? awake : present;
  const least = Math.min(...pool.map((id) => r.banked[id] ?? 0));
  const poorest = pool.filter((id) => (r.banked[id] ?? 0) === least);
  r.step = "hold";
  r.holder = poorest.length ? pickOne(poorest, ctx.rng) : null;
  r.from = null;
  r.burned = 0;
  r.since = ctx.now;
  r.passes = 0;
  r.earned = Object.fromEntries(r.participants.map((id) => [id, 0]));
  const [low, high] = hotFuses(r.twist)[r.lot];
  setClock(s, low + ctx.rng() * (high - low), ctx.now);
}

/** Pays the holder for the time since they were last paid. */
function settleHot(r: HotRound, now: number): void {
  const until = r.burned + Math.max(0, now - r.since);
  if (r.holder) r.earned[r.holder] = (r.earned[r.holder] ?? 0) + hotPay(r.participants.length, r.burned, until);
  r.burned = until;
  r.since = now;
}

/** Who the holder may throw to: anyone awake, except whoever just threw it to them (unless that leaves nobody). */
export function hotTargets(s: GameState, r: HotRound, awake: (id: PlayerId) => boolean = () => true): PlayerId[] {
  const others = live(s, r).filter((id) => id !== r.holder && awake(id));
  const fair = others.filter((id) => id !== r.from);
  return fair.length ? fair : others;
}

function throwTo(r: HotRound, target: PlayerId, now: number): void {
  settleHot(r, now);
  r.from = r.holder;
  r.holder = target;
  r.passes++;
}

function explode(s: GameState, r: HotRound, now: number): void {
  // Nobody is paid for time after the bang, however late the news arrives, or for time on pause.
  settleHot(r, s.deadline === null ? r.since : Math.min(now, Math.max(r.since, s.deadline)));
  const victim = r.holder;
  const lost = victim ? Math.round(r.earned[victim] ?? 0) : 0;
  if (victim) {
    r.earned[victim] = 0;
    r.victims.push(victim);
  }
  const by = victim && r.from && r.from !== victim ? r.from : undefined;
  if (victim && by) r.blame = [...(r.blame ?? []), { by, to: victim }];
  for (const id of r.participants) r.banked[id] = Math.round((r.banked[id] ?? 0) + (r.earned[id] ?? 0));
  r.earned = {};
  r.holder = null;
  const present = live(s, r);
  const over = r.lot === hotFuses(r.twist).length - 1 || present.length < 2 || !victim;
  const beat: Beat | null = victim ? { t: "hotBoom", lot: r.lot, victim, ...(by ? { by } : {}), lost, bags: { ...r.banked }, passes: r.passes, over } : null;
  if (r.beats.length === 0) startReveal(s, r, emptyOutcome(present), beat ? [beat] : []);
  else {
    if (beat) r.beats.push(beat);
    r.step = "reveal";
    s.beat = r.beats.length - 1;
    clearTimer(s);
    s.seq++;
  }
  if (over) {
    const res = scoreHot({ mult: r.mult, participants: present, banked: r.banked, victims: r.victims });
    r.deltas = res.deltas;
    r.statAdds = res.stats;
    r.beats.push(scoresBeat(s, r, res.deltas));
    if (r.beats.length === 1) applyScores(s);
  }
}

/* ------------------------------------------------------------------ */
/* Hide and Sneak                                                      */
/* ------------------------------------------------------------------ */

function resolveHide(s: GameState, r: HideRound, rng: Rng): void {
  const present = live(s, r);
  const votes = HIDE.spots.map((_, spot) => present.filter((p) => r.seeks[p] === spot));
  // The most suspected places get searched, a coin toss deciding between equals.
  const searched = shuffle(votes.map((v, spot) => ({ spot, n: v.length })).filter((v) => v.n > 0), rng)
    .sort((a, b) => b.n - a.n)
    .slice(0, hideSearches(r.participants.length))
    .map((v) => v.spot);
  const res = scoreHide({ mult: r.mult, participants: present, hides: r.hides, says: r.says, seeks: r.seeks, searched });
  // Least suspected first, so the tension builds.
  const order = searched.slice().reverse();
  const beats: Beat[] = order.map((spot, i) => ({
    t: "hideSearch",
    spot,
    no: i + 1,
    of: order.length,
    seekers: votes[spot],
    found: present.filter((p) => r.hides[p] === spot),
  }));
  beats.push(
    {
      t: "hideSafe",
      safe: res.safe.map((id) => ({ id, at: r.hides[id] })),
      honest: res.honest,
      decoys: res.decoys,
      exposed: present.filter((p) => r.hides[p] === undefined),
    },
    scoresBeat(s, r, res.deltas),
  );
  startReveal(s, r, res, beats);
}

/* ------------------------------------------------------------------ */
/* White Lie Elephant                                                  */
/* ------------------------------------------------------------------ */

function resolveGift(s: GameState, r: GiftRound, rng: Rng): void {
  const present = live(s, r);
  // A box whose owner has left the room is gone with them.
  for (const p of present) if (r.takes[p] !== undefined && !present.includes(r.takes[p])) delete r.takes[p];
  const res = scoreGift({ mult: r.mult, participants: present, gifts: r.gifts, takes: r.takes });
  const open = shuffle(present, rng)
    .map((from) => ({ from, name: r.gifts[from].name, emoji: r.gifts[from].emoji, good: r.gifts[from].good, takers: res.takers[from] }))
    .sort((a, b) => a.takers.length - b.takers.length);
  const beats: Beat[] = [{ t: "giftOpen", gifts: open }];
  const best = open.findLast((g) => !g.good && g.takers.length >= Math.min(2, present.length - 1));
  if (best) beats.push({ t: "giftBest", from: best.from, name: best.name, emoji: best.emoji, pitch: r.pitches[best.from] ?? "", takers: best.takers });
  beats.push(scoresBeat(s, r, res.deltas));
  startReveal(s, r, res, beats);
}

/* ------------------------------------------------------------------ */
/* The Lie Detector                                                    */
/* ------------------------------------------------------------------ */

/** Opens the first statement from `at` on whose subject is still in the room. False if there is none. */
function nextStatement(s: GameState, r: DetectorRound, at: number): boolean {
  const next = r.statements.findIndex((st, i) => i >= at && !isGone(s, st.who));
  if (next < 0) return false;
  r.no = next;
  r.step = "call";
  r.swear = null;
  r.sworeAt = undefined;
  r.calls = {};
  return true;
}

function resolveStatement(s: GameState, r: DetectorRound): void {
  const present = live(s, r);
  const st = r.statements[r.no];
  const { right, wrong, earned } = judge({ participants: present, chair: st.who, truth: st.truth, swore: r.swear, calls: r.calls, pts: st.pts });
  for (const [p, pts] of Object.entries(earned)) r.banked[p] = (r.banked[p] ?? 0) + pts;
  for (const p of right) r.hits[p] = (r.hits[p] ?? 0) + 1;
  if (earned[st.who]) r.fooled[st.who] = (r.fooled[st.who] ?? 0) + wrong.length;
  const over = !r.statements.some((x, i) => i > r.no && !isGone(s, x.who));
  const beat: Beat = {
    t: "detectorResult",
    no: r.no + 1,
    of: r.statements.length,
    who: st.who,
    text: st.text,
    truth: st.truth,
    ...(st.really ? { really: st.really } : {}),
    swore: r.swear,
    right,
    wrong,
    worth: st.pts * r.mult,
    took: (earned[st.who] ?? 0) * r.mult,
    ...(!over && !isDark(s, r) ? { totals: detectorTotals(s, r) } : {}),
    over,
  };
  if (r.beats.length === 0) startReveal(s, r, emptyOutcome(present), [beat]);
  else {
    r.beats.push(beat);
    r.step = "reveal";
    s.beat = r.beats.length - 1;
    clearTimer(s);
    s.seq++;
  }
  if (over) endDetector(s, r);
}

/** Everyone's score with what they have won in this round so far. */
export function detectorTotals(s: GameState, r: DetectorRound): Record<PlayerId, number> {
  return Object.fromEntries(live(s, r).map((id) => [id, (s.players.find((p) => p.id === id)?.score ?? 0) + (r.banked[id] ?? 0) * r.mult]));
}

function endDetector(s: GameState, r: DetectorRound): void {
  const res = scoreDetector({ mult: r.mult, participants: live(s, r), banked: r.banked, hits: r.hits, fooled: r.fooled });
  r.deltas = res.deltas;
  r.statAdds = res.stats;
  r.beats.push(scoresBeat(s, r, res.deltas));
  // Nobody left to say anything about.
  if (r.beats.length === 1) r.step = "reveal";
}

/* ------------------------------------------------------------------ */
/* Step transitions                                                    */
/* ------------------------------------------------------------------ */

/** Ends the current input step, whether because everyone answered or the clock ran out. */
function advanceStep(s: GameState, ctx: Ctx): void {
  const r = s.round;
  if (s.stage !== "play" || !r) return;
  if (r.kind === "fib") {
    if (r.step === "write") {
      r.options = buildFibOptions(s, r, ctx.rng);
      r.step = "pick";
      setTimer(s, "pick", ctx.now);
      s.seq++;
    } else if (r.step === "pick") {
      resolveFib(s, r);
    } else if (r.step === "ratVote") {
      resolveRat(s, r);
    }
  } else if (r.kind === "read") {
    if (r.step === "answer") resolveRead(s, r);
  } else if (r.kind === "trust") {
    if (r.step === "trust") {
      // Anyone who didn't choose is betting on their own brain.
      if (r.twist !== "noself") for (const p of live(s, r)) if (!r.trusts[p]) r.trusts[p] = p;
      r.step = "answer";
      setTimer(s, s.settings.ages === "kids" ? "answerKids" : "answer", ctx.now);
      s.seq++;
    } else if (r.step === "answer") {
      resolveTrust(s, r);
    }
  } else if (r.kind === "dilemma") {
    if (r.step === "choose") resolveDilemma(s, r);
  } else if (r.kind === "memo") {
    if (r.step === "write") {
      r.step = "vote";
      setTimer(s, "memoVote", ctx.now);
      s.seq++;
    } else if (r.step === "vote") {
      resolveMemo(s, r);
    }
  } else if (r.kind === "face") {
    if (r.step === "write") {
      r.options = buildFaceOptions(s, r, ctx.rng);
      if (r.options.length === 0) {
        const out = emptyOutcome(live(s, r));
        startReveal(s, r, out, [{ t: "faceSilence" }, scoresBeat(s, r, out.deltas)]);
      } else if (r.options.length === 1) {
        // One joke wins by default; there is still the question of who wrote it.
        showTopJoke(s, r, ctx.rng);
      } else {
        r.step = "vote";
        setTimer(s, "jokeVote", ctx.now);
        s.seq++;
      }
    } else if (r.step === "vote") {
      showTopJoke(s, r, ctx.rng);
    } else if (r.step === "guess") {
      resolveFace(s, r);
    }
  } else if (r.kind === "doors") {
    if (r.step === "choose") resolveDoor(s, r, ctx.rng);
  } else if (r.kind === "sort") {
    if (r.step === "sort") resolveSort(s, r);
  } else if (r.kind === "hot") {
    if (r.step === "hold") explode(s, r, ctx.now);
  } else if (r.kind === "hide") {
    if (r.step === "hide") {
      r.step = "seek";
      setTimer(s, "seek", ctx.now);
      s.seq++;
    } else if (r.step === "seek") {
      resolveHide(s, r, ctx.rng);
    }
  } else if (r.kind === "gift") {
    if (r.step === "pitch") {
      r.step = "take";
      setTimer(s, "take", ctx.now);
      s.seq++;
    } else if (r.step === "take") {
      resolveGift(s, r, ctx.rng);
    }
  } else if (r.kind === "detector") {
    if (r.step === "call") resolveStatement(s, r);
  }
}

/**
 * Moves the show on from something the room is only watching: the opening, a
 * title card, a reveal, the standings, the finale. Used by the Next button and
 * by the clock alike. Returns false if there is nothing to move on from.
 */
function advanceShow(s: GameState, ctx: Ctx): boolean {
  // Whatever is left on this moment's clock (or a pause) doesn't carry over to the next one.
  clearTimer(s);
  switch (s.stage) {
    case "opening":
      if (s.beat < s.stageBeats.length - 1) {
        s.beat++;
        s.seq++;
      } else {
        goToItem(s, 0, ctx);
      }
      return true;
    case "intro":
      beginRound(s, ctx);
      return true;
    case "board":
      goToItem(s, s.index + 1, ctx);
      return true;
    case "play": {
      const r = s.round;
      if (!r || r.step !== "reveal") return false;
      const current = r.beats[s.beat];
      if (s.beat < r.beats.length - 1) {
        s.beat++;
        s.seq++;
        if (r.beats[s.beat].t === "scores") applyScores(s);
      } else if (r.kind === "fib" && current?.t === "ratAlert") {
        r.step = "ratVote";
        setTimer(s, "ratVote", ctx.now);
        s.seq++;
      } else if (r.kind === "face" && current?.t === "faceTop") {
        r.step = "guess";
        setTimer(s, "faceGuess", ctx.now);
        s.seq++;
      } else if (r.kind === "doors" && current?.t === "doorsTurn") {
        r.door++;
        r.step = "choose";
        setTimer(s, "door", ctx.now);
        s.seq++;
      } else if (r.kind === "hot" && current?.t === "hotBoom") {
        r.lot++;
        lightFuse(s, r, ctx);
        s.seq++;
      } else if (r.kind === "detector" && current?.t === "detectorResult" && nextStatement(s, r, r.no + 1)) {
        setTimer(s, "call", ctx.now);
        s.seq++;
      } else if (r.kind === "detector" && current?.t === "detectorResult") {
        // Everybody who was still to come has gone home, and nobody knew that when this verdict fell.
        endDetector(s, r);
        s.beat = r.beats.length - 1;
        s.seq++;
      } else {
        goToItem(s, s.index + 1, ctx);
      }
      return true;
    }
    case "finale":
      if (s.beat < s.stageBeats.length - 1) s.beat++;
      else s.stage = "done";
      if (s.stageBeats[s.beat].t === "winner") crown(s);
      s.seq++;
      return true;
    default:
      return false;
  }
}

/** The winner is on screen: that counts, whatever happens next. */
function crown(s: GameState): void {
  if (s.champions && s.wins && s.sealed === undefined) return;
  const before = s.streaks ?? {};
  s.champions = finalStandings(s).filter((r) => r.place === 1).map((r) => r.id);
  s.wins = { ...s.wins };
  for (const id of s.champions) s.wins[id] = (s.wins[id] ?? 0) + 1;
  s.streaks = Object.fromEntries(s.champions.map((id) => [id, (before[id] ?? 0) + 1]));
  s.sealed = undefined;
}

/** Seconds the moment on screen should last if the show runs itself, or null for input steps. */
export function momentSeconds(s: GameState): number | null {
  switch (s.stage) {
    case "opening":
    case "finale": {
      const beat = s.stageBeats[s.beat];
      return beat ? beatSeconds(beat) : null;
    }
    case "intro":
      return s.round ? titleSeconds(s) : null;
    case "board":
      return TIMERS.board;
    case "play": {
      const beat = s.round?.step === "reveal" ? s.round.beats[s.beat] : undefined;
      return beat ? beatSeconds(beat) : null;
    }
    default:
      return null;
  }
}

/** Starts the clock on a moment the room is only watching, unless the host drives by hand. */
function armShowClock(s: GameState, now: number): void {
  if (s.deadline !== null || s.pausedLeft !== null || !isAuto(s.settings)) return;
  const seconds = momentSeconds(s);
  if (seconds !== null) setClock(s, seconds, now);
}

function timeUp(s: GameState, ctx: Ctx): void {
  if (s.stage === "prophecy") finishProphecy(s, ctx);
  else if (hasInputStep(s)) advanceStep(s, ctx);
  else advanceShow(s, ctx);
}

function hasInputStep(s: GameState): boolean {
  if (s.stage === "prophecy") return true;
  return s.stage === "play" && !!s.round && s.round.step !== "reveal";
}

/** Who has finished the current input step. */
export function finishedInput(s: GameState): PlayerId[] {
  if (s.stage === "prophecy") return Object.keys(s.prophecy?.votes ?? {});
  const r = s.round;
  if (s.stage !== "play" || !r) return [];
  if (r.kind === "fib") {
    if (r.step === "write") return Object.keys(r.lies);
    if (r.step === "pick") return Object.keys(r.likes);
    if (r.step === "ratVote") return Object.keys(r.ratVotes);
    return [];
  }
  if (r.kind === "read") return r.step === "answer" ? Object.keys(r.answers) : [];
  if (r.kind === "trust") {
    if (r.step === "trust") return Object.keys(r.trusts);
    if (r.step === "answer") return Object.keys(r.answers);
    return [];
  }
  if (r.kind === "memo") return r.step === "write" ? Object.keys(r.answers) : r.step === "vote" ? Object.keys(r.votes) : [];
  if (r.kind === "face") {
    if (r.step === "write") return Object.keys(r.jokes);
    if (r.step === "vote") return Object.keys(r.votes);
    if (r.step === "guess") return Object.keys(r.guesses);
    return [];
  }
  if (r.kind === "sort") {
    return r.step === "sort" ? Object.keys(r.answers).filter((id) => r.answers[id].length >= r.q.items.length) : [];
  }
  // Nobody is ever finished with a ticking parcel.
  if (r.kind === "hot") return [];
  if (r.kind === "hide") return r.step === "hide" ? Object.keys(r.hides) : r.step === "seek" ? Object.keys(r.seeks) : [];
  if (r.kind === "gift") return r.step === "pitch" ? Object.keys(r.pitches) : r.step === "take" ? Object.keys(r.takes) : [];
  if (r.kind === "detector") return r.step === "call" ? [...Object.keys(r.calls), ...(r.swear !== null ? [r.statements[r.no].who] : [])] : [];
  return r.step === "choose" ? Object.keys(r.choices) : [];
}

/** Who the current input step wants something from. Usually everyone, but not always. */
export function expectedInput(s: GameState): PlayerId[] {
  if (!hasInputStep(s)) return [];
  if (s.stage === "prophecy") return activePlayers(s).map((p) => p.id);
  const r = s.round!;
  const present = live(s, r);
  if (r.kind === "doors") return present.filter((p) => r.inside.includes(p));
  // Nothing to vote for: every joke on the board is their own.
  if (r.kind === "face" && r.step === "vote") return present.filter((p) => r.options.some((o) => !o.authors.includes(p)));
  return present;
}

/** Steps in which people type. The last one gets a little longer there. */
const TYPING: readonly string[] = ["write", "pitch"];

/** Who the current input step is still waiting for. */
export function stillWaiting(s: GameState): PlayerId[] {
  if (!hasInputStep(s)) return [];
  const finished = new Set(finishedInput(s));
  return expectedInput(s).filter((id) => !finished.has(id));
}

/**
 * Moves on as soon as everyone who is still here has answered. When it is down
 * to the last one, or to phones that have gone to sleep, the clock is cut short.
 */
function maybeAdvance(s: GameState, ctx: Ctx): void {
  if (!hasInputStep(s)) return;
  const waiting = stillWaiting(s);
  const r = s.stage === "play" ? s.round : null;
  if (!waiting.length) {
    // Everybody had made up their mind before the oath: they still get to hear it.
    const heard = r?.kind === "detector" && r.sworeAt !== undefined ? r.sworeAt + LAST_CALL.oath * 1000 : 0;
    if (s.deadline === null || heard <= ctx.now) return timeUp(s, ctx);
    s.deadline = Math.min(s.deadline, heard);
    return;
  }
  // Two games are nothing but their clock.
  if (s.deadline === null || r?.kind === "hot" || r?.kind === "sort") return;
  const asleep = waiting.every((id) => ctx.awake?.(id) === false);
  const last = !s.stretched && waiting.length === 1 && expectedInput(s).length > 2;
  if (!asleep && !last) return;
  const seconds = asleep ? LAST_CALL.away : r && TYPING.includes(r.step) ? LAST_CALL.write : LAST_CALL.tap;
  const cut = ctx.now + seconds * paceFactor(s.settings) * 1000;
  if (cut < s.deadline) {
    s.deadline = cut;
    s.hurry = true;
  }
}

/** Ends a how-to early once nobody it is for still wants it. */
function closeHowto(s: GameState, ctx: Ctx): void {
  const item = s.playlist[s.index];
  if (s.stage !== "intro" || !item || item.kind === "board" || s.introsSeen.includes(howtoKey(item))) return;
  const waiting = newTo(s, howtoKey(item)).filter((id) => !s.ready?.includes(id) && ctx.awake?.(id) !== false);
  if (!waiting.length) {
    clearTimer(s);
    beginRound(s, ctx);
  }
}

function resetToLobby(s: GameState): void {
  // A game that was stopped early never showed its remaining questions, so they
  // go back in the pool (and their ids stay off the host screen's list).
  const unseen = new Set(playlistContentIds(s.playlist.slice(Math.max(0, s.index + 1))));
  if (unseen.size) s.used = s.used.filter((id) => !unseen.has(id));
  s.players = s.players.filter((p) => !p.gone);
  let seats = 0;
  for (const p of s.players) {
    p.score = 0;
    p.stats = emptyStats();
    p.activeFrom = 0;
    // What this show explained needn't be explained again in the next one.
    if (p.role === "player") p.knows = [...new Set([...(p.knows ?? []), ...s.introsSeen])];
    if (seats < MAX_PLAYERS) {
      p.role = "player";
      seats++;
    } else {
      p.role = "audience";
    }
  }
  s.stage = "lobby";
  s.playlist = [];
  s.index = -1;
  s.round = null;
  s.stageBeats = [];
  s.beat = 0;
  s.prophecy = null;
  s.introsSeen = [];
  s.night = undefined;
  s.final = undefined;
  s.sealed = undefined;
  s.twisted = undefined;
  s.champions = s.champions?.filter((id) => s.players.some((p) => p.id === id));
  s.gameNo++;
  clearTimer(s);
  s.seq++;
}

/* ------------------------------------------------------------------ */
/* The reducer                                                         */
/* ------------------------------------------------------------------ */

export function reduce(prev: GameState, actor: Actor, action: Action, ctx: Ctx): ReduceResult {
  const res = apply(prev, actor, action, ctx);
  if (res.ok && res.changed && res.state.seq !== prev.seq) {
    res.state.hurry = undefined;
    res.state.stretched = undefined;
    // Every new moment gets its clock here, in one place, however it came about.
    armShowClock(res.state, ctx.now);
  }
  return res;
}

function apply(prev: GameState, actor: Actor, action: Action, ctx: Ctx): ReduceResult {
  const s: GameState = structuredClone(prev);
  const me = actor.kind === "player" ? s.players.find((p) => p.id === actor.id && !p.gone) : undefined;
  if (actor.kind === "player" && !me) return fail("forbidden", "You are no longer in this room.");
  const isHost = actor.kind === "host";
  const canDrive = isHost || !!me?.remote;
  const unchanged = () => done(prev, false);
  const forbidden = () => fail("forbidden", "Only the host can do that.");

  /** Validates a player's round input and returns the round, or an error. */
  function roundFor<K extends Round["kind"]>(kind: K, step: string, seq: number): Extract<Round, { kind: K }> | ReduceResult {
    if (!me) return fail("forbidden", "Only players can answer.");
    if (seq !== s.seq) return fail("stale", "That moment has passed.");
    const r = s.round;
    if (s.stage !== "play" || !r || r.kind !== kind || r.step !== step) return fail("not_now", "That isn't happening right now.");
    if (!r.participants.includes(me.id)) return fail("not_now", "You'll join in from the next game.");
    return r as Extract<Round, { kind: K }>;
  }
  const isError = (x: unknown): x is ReduceResult => typeof x === "object" && x !== null && "ok" in x;

  switch (action.type) {
    /* ---------------- host ---------------- */
    case "settings": {
      if (!isHost) return forbidden();
      const p = action.patch;
      // Pace and hands-free can change mid-show; the running order cannot.
      const shapesShow = [p.ages, p.mode, p.length, p.streak, p.amounts, p.prophecy, p.styles, p.ending, p.twists, p.festive].some((x) => x !== undefined);
      if (shapesShow && s.stage !== "lobby") return fail("not_now", "That can only change in the lobby.");
      if (p.styles && !ALL_STYLES.some((k) => p.styles!.includes(k))) return fail("invalid", "Keep at least one game switched on.");
      const wasAuto = isAuto(s.settings);
      s.settings = patchSettings(s.settings, p);
      if (s.settings.auto !== wasAuto && momentSeconds(s) !== null) {
        clearTimer(s);
        armShowClock(s, ctx.now);
      }
      return done(s);
    }

    case "start": {
      if (!isHost) return forbidden();
      if (s.stage !== "lobby") return unchanged();
      const players = activePlayers(s);
      if (players.length < MIN_PLAYERS) {
        return fail("need_players", `You need at least ${MIN_PLAYERS} players to start.`);
      }
      try {
        s.playlist = buildPlaylist({ settings: s.settings, playerCount: players.length, library: ctx.library, rng: ctx.rng, exclude: s.used, seen: ctx.seen, season: seasonAt(ctx.now), regulars: allKnow(s, "fib") });
      } catch (err) {
        if (err instanceof ContentError) return fail("invalid", err.message);
        throw err;
      }
      s.used = [...new Set([...s.used, ...playlistContentIds(s.playlist)])].slice(-USED_LIMIT);
      s.index = -1;
      s.round = null;
      s.introsSeen = [];
      s.night = emptyNight();
      s.final = undefined;
      s.sealed = undefined;
      s.twisted = undefined;
      for (const p of s.players) {
        p.score = 0;
        p.stats = emptyStats();
        p.activeFrom = 0;
      }
      if (s.settings.prophecy) {
        s.stage = "prophecy";
        s.prophecy = { votes: {}, doomed: [] };
        setTimer(s, "prophecy", ctx.now);
        s.seq++;
      } else {
        s.prophecy = null;
        openShow(s, ctx);
      }
      return done(s);
    }

    case "next": {
      if (!canDrive) return forbidden();
      if (action.seq !== s.seq) return unchanged();
      if (s.stage === "prophecy") {
        finishProphecy(s, ctx);
        return done(s);
      }
      if (hasInputStep(s)) return fail("not_now", "Still waiting for answers. Use Skip to move on.");
      return advanceShow(s, ctx) ? done(s) : unchanged();
    }

    case "skip": {
      if (!canDrive) return forbidden();
      if (action.seq !== s.seq) return unchanged();
      if (!hasInputStep(s) && s.stage !== "intro") return fail("not_now", "Nothing to skip right now.");
      timeUp(s, ctx);
      return done(s);
    }

    case "extend": {
      if (!canDrive) return forbidden();
      if (action.seq !== s.seq) return unchanged();
      // Not even the host can make a fuse longer.
      if (s.stage === "play" && s.round?.kind === "hot" && s.round.step === "hold") return unchanged();
      if (s.deadline !== null) s.deadline = Math.max(s.deadline, ctx.now) + EXTEND_SECONDS * 1000;
      else if (s.pausedLeft !== null) s.pausedLeft += EXTEND_SECONDS * 1000;
      else return unchanged();
      s.stretched = true;
      return done(s);
    }

    case "pause": {
      if (!canDrive) return forbidden();
      if (action.seq !== s.seq || s.deadline === null) return unchanged();
      if (s.stage === "play" && s.round?.kind === "hot" && s.round.step === "hold") settleHot(s.round, ctx.now);
      s.pausedLeft = Math.max(0, s.deadline - ctx.now);
      s.deadline = null;
      return done(s);
    }

    case "resume": {
      if (!canDrive) return forbidden();
      if (action.seq !== s.seq || s.pausedLeft === null) return unchanged();
      s.deadline = ctx.now + s.pausedLeft;
      s.pausedLeft = null;
      if (s.stage === "play" && s.round?.kind === "hot") s.round.since = ctx.now;
      return done(s);
    }

    case "kick":
    case "leave": {
      const targetId = action.type === "kick" ? action.pid : me?.id;
      if (action.type === "kick" && !isHost) return forbidden();
      const target = s.players.find((p) => p.id === targetId && !p.gone);
      if (!target) return unchanged();
      if (s.stage === "lobby") {
        s.players = s.players.filter((p) => p.id !== target.id);
      } else {
        target.gone = true;
        target.remote = false;
        const r = s.round;
        if (s.stage === "play" && r?.kind === "hot" && r.step === "hold" && r.holder === target.id) {
          // They don't get to take the parcel with them.
          const heirs = hotTargets(s, r, ctx.awake);
          if (heirs.length) throwTo(r, pickOne(heirs, ctx.rng), s.pausedLeft === null ? ctx.now : r.since);
          else timeUp(s, ctx);
        } else if (s.stage === "play" && r?.kind === "detector" && r.step === "call" && r.statements[r.no].who === target.id) {
          // An empty chair can't swear to anything. Whoever had made the call is paid, and on with the show.
          timeUp(s, ctx);
        }
        maybeAdvance(s, ctx);
      }
      return done(s);
    }

    case "remote": {
      if (!isHost) return forbidden();
      const target = s.players.find((p) => p.id === action.pid && !p.gone);
      if (!target) return unchanged();
      target.remote = !!action.on;
      return done(s);
    }

    case "again": {
      if (!canDrive) return forbidden();
      if (s.stage !== "done" && s.stage !== "finale") return unchanged();
      resetToLobby(s);
      return done(s);
    }

    case "abort": {
      if (!isHost) return forbidden();
      if (s.stage === "lobby") return unchanged();
      resetToLobby(s);
      return done(s);
    }

    /* ---------------- anyone signed in ---------------- */
    case "tick": {
      if (action.seq !== s.seq || s.deadline === null) return unchanged();
      if (ctx.now < s.deadline - TICK_TOLERANCE_MS) return unchanged();
      if (!hasInputStep(s)) {
        // Only the TV turns the page. If it is asleep or gone, the show waits
        // for it instead of playing on to an empty screen.
        if (!isHost) return unchanged();
        const seconds = momentSeconds(s);
        if (seconds !== null && ctx.now - s.deadline > MISSED_MOMENT_MS) {
          setClock(s, seconds, ctx.now);
          return done(s);
        }
      }
      timeUp(s, ctx);
      return done(s);
    }

    /* ---------------- players ---------------- */
    case "avatar": {
      if (!me) return fail("forbidden", "Only players have avatars.");
      if (action.index === undefined) {
        me.avatar = firstFreeAvatar(s, me.avatar + 1);
        return done(s);
      }
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= AVATAR_COUNT) return fail("invalid", "Choose from the characters shown.");
      if (action.index === me.avatar) return unchanged();
      if (avatarTaken(s, action.index, me.id)) return fail("invalid", "Someone got there first. Pick another.");
      me.avatar = action.index;
      return done(s);
    }

    case "howto": {
      if (!me) return fail("forbidden", "Only players can choose that.");
      if (typeof action.want === "boolean") me.howto = action.want;
      if (action.knows) me.knows = [...new Set([...(me.knows ?? []), ...action.knows])];
      // Skipping the how-tos also skips the one that is on now, if it was only for them.
      if (s.stage === "intro") closeHowto(s, ctx);
      return done(s);
    }

    case "gotit": {
      if (!me) return fail("forbidden", "Only players can do that.");
      if (action.seq !== s.seq || s.stage !== "intro") return unchanged();
      if (s.ready?.includes(me.id)) return unchanged();
      s.ready = [...(s.ready ?? []), me.id];
      closeHowto(s, ctx);
      return done(s);
    }

    case "prophecy": {
      if (!me || me.role !== "player") return fail("forbidden", "Only players can vote.");
      if (action.seq !== s.seq) return fail("stale", "That moment has passed.");
      if (s.stage !== "prophecy" || !s.prophecy) return fail("not_now", "The prophecy is closed.");
      if (!activePlayers(s).some((p) => p.id === action.target)) return fail("invalid", "Pick someone who is playing.");
      if (s.prophecy.votes[me.id]) return unchanged();
      s.prophecy.votes[me.id] = action.target;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "lie": {
      const r = roundFor("fib", "write", action.seq);
      if (isError(r)) return r;
      if (r.lies[me!.id]) return unchanged();
      const text = cleanAnswer(action.text);
      // Copying out one of the house lies is still borrowing it.
      if (r.offers?.[me!.id]?.some((o) => sameAnswer(o, text))) r.borrowed = { ...r.borrowed, [me!.id]: true };
      if (!text) return fail("invalid", "Type an answer first.");
      if (tooCloseToTruth(text, [r.q.truth, ...(r.q.accept ?? [])])) {
        return fail("too_close", "That's the real answer (or too close to it). Enter a lie instead.");
      }
      r.lies[me!.id] = text;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "borrow": {
      const r = roundFor("fib", "write", action.seq);
      if (isError(r)) return r;
      if (r.lies[me!.id]) return unchanged();
      const offers = r.offers?.[me!.id];
      if (!offers) {
        const truths = [r.q.truth, ...(r.q.accept ?? [])];
        const taken = Object.values(r.lies);
        const spare = r.q.decoys.map(cleanAnswer).filter((d) => d && !tooCloseToTruth(d, truths) && !taken.some((t) => sameAnswer(t, d)));
        if (!spare.length) return fail("not_now", "The house is out of lies. You're on your own.");
        r.offers = { ...r.offers, [me!.id]: shuffle(spare, ctx.rng).slice(0, OFFERS) };
        return done(s);
      }
      if (action.choice === undefined) return unchanged();
      const lie = offers[action.choice];
      if (!lie) return fail("invalid", "Choose from the lies shown.");
      r.lies[me!.id] = lie;
      r.borrowed = { ...r.borrowed, [me!.id]: true };
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "pick": {
      const r = roundFor("fib", "pick", action.seq);
      if (isError(r)) return r;
      if (r.picks[me!.id]) return unchanged();
      const opt = r.options.find((o) => o.id === action.option);
      if (!opt) return fail("invalid", "Pick one of the answers.");
      if (opt.authors.includes(me!.id)) return fail("invalid", "You can't pick your own lie.");
      r.picks[me!.id] = opt.id;
      return done(s);
    }

    case "like": {
      const r = roundFor("fib", "pick", action.seq);
      if (isError(r)) return r;
      if (!r.picks[me!.id]) return fail("not_now", "Pick an answer first.");
      if (r.likes[me!.id] !== undefined) return unchanged();
      if (action.option !== "") {
        const opt = r.options.find((o) => o.id === action.option);
        if (!opt) return fail("invalid", "Pick one of the answers.");
        if (opt.authors.includes(me!.id)) return fail("invalid", "You can't heart your own lie.");
      }
      r.likes[me!.id] = action.option;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "ratVote": {
      const r = roundFor("fib", "ratVote", action.seq);
      if (isError(r)) return r;
      if (r.ratVotes[me!.id]) return unchanged();
      if (action.target === me!.id) return fail("invalid", "You can't accuse yourself.");
      if (!live(s, r).includes(action.target)) return fail("invalid", "Pick someone who is playing.");
      r.ratVotes[me!.id] = action.target;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "read": {
      const r = roundFor("read", "answer", action.seq);
      if (isError(r)) return r;
      if (r.answers[me!.id]) return unchanged();
      const { own, guess } = action;
      const valid =
        r.sub === "scale"
          ? [own, guess].every((n) => Number.isInteger(n) && n >= 1 && n <= 10)
          : [own, guess].every(
              (n) =>
                Number.isInteger(n) &&
                n >= 0 &&
                n < (r.sub === "who" ? r.optionPids.length : (r.q as { options: string[] }).options.length),
            );
      if (!valid) return fail("invalid", "Choose from the options shown.");
      r.answers[me!.id] = { own, guess };
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "trust": {
      const r = roundFor("trust", "trust", action.seq);
      if (isError(r)) return r;
      if (r.trusts[me!.id]) return unchanged();
      if (!live(s, r).includes(action.target)) return fail("invalid", "Pick someone who is playing.");
      if (r.twist === "noself" && action.target === me!.id) return fail("invalid", "Not yourself. Not this time.");
      r.trusts[me!.id] = action.target;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "answer": {
      const r = roundFor("trust", "answer", action.seq);
      if (isError(r)) return r;
      if (r.answers[me!.id] !== undefined) return unchanged();
      if (!Number.isInteger(action.choice) || action.choice < 0 || action.choice >= r.q.options.length) {
        return fail("invalid", "Choose from the options shown.");
      }
      r.answers[me!.id] = action.choice;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "dilemma": {
      const r = roundFor("dilemma", "choose", action.seq);
      if (isError(r)) return r;
      if (r.choices[me!.id] !== undefined) return unchanged();
      const c = action.choice;
      let valid = false;
      if (r.sub === "pot") valid = c === "share" || c === "snatch";
      else if (r.sub === "unique") valid = /^\d$/.test(c) && Number(c) >= 1 && Number(c) <= r.param;
      else valid = c === "home" || (c !== me!.id && live(s, r).includes(c));
      if (!valid) return fail("invalid", "Choose from the options shown.");
      r.choices[me!.id] = c;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "memo": {
      const r = roundFor("memo", "write", action.seq);
      if (isError(r)) return r;
      if (r.answers[me!.id] !== undefined) return unchanged();
      const text = cleanLine(action.text, MEMO_MAX);
      if (!text) return fail("invalid", "Type an answer first.");
      r.answers[me!.id] = text;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "memoVote": {
      const r = roundFor("memo", "vote", action.seq);
      if (isError(r)) return r;
      if (r.votes[me!.id]) return unchanged();
      if (action.target === me!.id) return fail("invalid", "Accuse someone else.");
      const nobody = action.target === NOBODY && r.twist === "clean";
      if (!nobody && !live(s, r).includes(action.target)) return fail("invalid", "Pick someone who is playing.");
      r.votes[me!.id] = action.target;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "joke": {
      const r = roundFor("face", "write", action.seq);
      if (isError(r)) return r;
      if (r.jokes[me!.id] !== undefined) return unchanged();
      const text = cleanLine(action.text, JOKE_MAX);
      if (!text) return fail("invalid", "Type something first.");
      const most = wordLimit(r.twist);
      if (most !== null && countWords(text) > most) return fail("invalid", `That's ${countWords(text)} words. You get ${most}.`);
      r.jokes[me!.id] = text;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "faceVote": {
      const r = roundFor("face", "vote", action.seq);
      if (isError(r)) return r;
      if (r.votes[me!.id]) return unchanged();
      const option = r.options.find((o) => o.id === action.option);
      if (!option) return fail("invalid", "Choose from the options shown.");
      if (option.authors.includes(me!.id)) return fail("invalid", "That one is yours. Nice try.");
      r.votes[me!.id] = option.id;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "faceGuess": {
      const r = roundFor("face", "guess", action.seq);
      if (isError(r)) return r;
      if (r.guesses[me!.id]) return unchanged();
      if (action.target === me!.id) return fail("invalid", "Point at someone else.");
      if (!live(s, r).includes(action.target)) return fail("invalid", "Pick someone who is playing.");
      r.guesses[me!.id] = action.target;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "door": {
      const r = roundFor("doors", "choose", action.seq);
      if (isError(r)) return r;
      if (!r.inside.includes(me!.id)) return fail("not_now", "You're already out.");
      if (r.choices[me!.id]) return unchanged();
      r.choices[me!.id] = action.choice === "stay" ? "stay" : "run";
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "sort": {
      const r = roundFor("sort", "sort", action.seq);
      if (isError(r)) return r;
      const before = r.answers[me!.id] ?? [];
      const given = action.answers;
      if (given.length > r.q.items.length || given.some((a) => a !== 0 && a !== 1)) return fail("invalid", "Choose from the options shown.");
      // What is already in stays as it was, so a late or repeated request can't rewrite it.
      if (given.length <= before.length) return unchanged();
      r.answers[me!.id] = [...before, ...given.slice(before.length)];
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "throw": {
      const r = roundFor("hot", "hold", action.seq);
      if (isError(r)) return r;
      if (r.holder !== me!.id || action.pass !== r.passes) return fail("stale", "You're not holding it.");
      if (s.deadline === null) return fail("not_now", "The game is paused.");
      if (ctx.now >= s.deadline) {
        // Too late. It just hasn't reached the TV yet.
        timeUp(s, ctx);
        return done(s);
      }
      if (!hotTargets(s, r, ctx.awake).includes(action.target)) return fail("invalid", "You can't throw it there.");
      throwTo(r, action.target, ctx.now);
      return done(s);
    }

    case "hide": {
      const r = roundFor("hide", "hide", action.seq);
      if (isError(r)) return r;
      if (r.hides[me!.id] !== undefined) return unchanged();
      if (![action.at, action.say].every((n) => Number.isInteger(n) && n >= 0 && n < HIDE.spots.length)) {
        return fail("invalid", "Choose from the places shown.");
      }
      r.hides[me!.id] = action.at;
      r.says[me!.id] = action.say;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "seek": {
      const r = roundFor("hide", "seek", action.seq);
      if (isError(r)) return r;
      if (r.seeks[me!.id] !== undefined) return unchanged();
      if (!Number.isInteger(action.spot) || action.spot < 0 || action.spot >= HIDE.spots.length) return fail("invalid", "Choose from the places shown.");
      if (action.spot === r.hides[me!.id]) return fail("invalid", "You're in there. Search somewhere else.");
      r.seeks[me!.id] = action.spot;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "pitch": {
      const r = roundFor("gift", "pitch", action.seq);
      if (isError(r)) return r;
      if (r.pitches[me!.id] !== undefined) return unchanged();
      const text = cleanLine(action.text, PITCH_MAX);
      if (!text) return fail("invalid", "Say something about your box first.");
      r.pitches[me!.id] = text;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "take": {
      const r = roundFor("gift", "take", action.seq);
      if (isError(r)) return r;
      if (r.takes[me!.id] !== undefined) return unchanged();
      if (action.target === me!.id) return fail("invalid", "You can't take your own box.");
      if (!live(s, r).includes(action.target)) return fail("invalid", "Choose from the boxes shown.");
      r.takes[me!.id] = action.target;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "swear": {
      const r = roundFor("detector", "call", action.seq);
      if (isError(r)) return r;
      if (r.statements[r.no].who !== me!.id) return fail("not_now", "You're not in the chair.");
      if (r.swear !== null) return unchanged();
      r.swear = action.truth;
      r.sworeAt = ctx.now;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "call": {
      const r = roundFor("detector", "call", action.seq);
      if (isError(r)) return r;
      if (r.statements[r.no].who === me!.id) return fail("not_now", "You're in the chair. Swear to something.");
      if (r.calls[me!.id] !== undefined) return unchanged();
      r.calls[me!.id] = action.truth;
      maybeAdvance(s, ctx);
      return done(s);
    }

    case "cheer": {
      if (!me) return fail("forbidden", "Only phones can do that.");
      if (!Number.isInteger(action.e) || action.e < 0 || action.e >= CHEERS.length) return fail("invalid", "Choose from the ones shown.");
      // While phones are answering, they have something better to do, and so has the server.
      if (hasInputStep(s)) return unchanged();
      const recent = (s.cheers ?? []).filter((c) => ctx.now - c.at < CHEER_LIMIT.showMs);
      if (recent.filter((c) => c.id === me.id && ctx.now - c.at < CHEER_LIMIT.perMs).length >= CHEER_LIMIT.count) return unchanged();
      s.cheers = [...recent, { no: (s.cheers?.at(-1)?.no ?? 0) + 1, id: me.id, e: action.e, at: ctx.now }].slice(-CHEER_LIMIT.keep);
      return done(s);
    }

    case "secret": {
      if (!me || me.role !== "player") return fail("forbidden", "Only players have secrets.");
      if (s.stage !== "lobby") return fail("not_now", "Too late. The show has started.");
      const q = secretsFor(s.settings.ages ?? "teens").find((x) => x.id === action.id);
      if (!q || !isAnswer(q, action.value)) return fail("invalid", "Choose from the answers shown.");
      const told = toldFor(s.settings.ages ?? "teens", me.secrets);
      if (told.some((x) => x.id === q.id)) return unchanged();
      if (told.length >= SECRETS_MAX) return unchanged();
      me.secrets = [...(me.secrets ?? []), { id: q.id, value: action.value }];
      return done(s);
    }
  }
}
