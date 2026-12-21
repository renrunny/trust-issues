/**
 * The Trust Issues rules engine.
 *
 * `reduce(state, actor, action, ctx)` is a pure function: it never touches the
 * network, the clock or a random source except through `ctx`. The server loads
 * the room, calls reduce, and saves the result with a compare-and-swap, so the
 * same code runs identically on every serverless instance and in the tests.
 */

import {
  AVATARS,
  EXTEND_SECONDS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  MIN_PLAYERS_FOR_RAT,
  RECLAIM_MS,
  RELAXED_FACTOR,
  TIMERS,
} from "./constants";
import { buildFinaleBeats } from "./finale";
import { buildPlaylist, ContentError, playlistContentIds } from "./playlist";
import { pickOne, shuffle, type Rng } from "./rng";
import {
  emptyOutcome,
  potLimit,
  scoreChoiceRead,
  scoreDilemma,
  scoreFib,
  scoreRat,
  scoreScaleRead,
  scoreTrust,
  uniqueMax,
  type Outcome,
} from "./scoring";
import { cleanAnswer, cleanName, normalize, sameAnswer, tooCloseToTruth } from "./text";
import type {
  Action,
  Actor,
  Beat,
  ContentLibrary,
  DilemmaRound,
  ErrorCode,
  FibOption,
  FibRound,
  GameState,
  Player,
  PlayerId,
  PlayerStats,
  ReadRound,
  ReduceResult,
  Round,
  RoundKind,
  Settings,
  TrustRound,
} from "./types";

export interface Ctx {
  now: number;
  rng: Rng;
  content: ContentLibrary;
}

const USED_LIMIT = 800;
/** A "time's up" request is accepted this many ms early, to absorb clock rounding. */
const TICK_TOLERANCE_MS = 400;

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
  };
}

export const DEFAULT_SETTINGS: Settings = { length: "full", pace: "normal", prophecy: true };

export function newGame(code: string, hostHash: string, now: number): GameState {
  return {
    schema: 1,
    code,
    createdAt: now,
    hostHash,
    settings: { ...DEFAULT_SETTINGS },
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

function setTimer(s: GameState, key: keyof typeof TIMERS, now: number): void {
  const factor = s.settings.pace === "relaxed" ? RELAXED_FACTOR : 1;
  s.deadline = now + Math.round(TIMERS[key] * factor * 1000);
  s.pausedLeft = null;
}

function clearTimer(s: GameState): void {
  s.deadline = null;
  s.pausedLeft = null;
}

function firstFreeAvatar(s: GameState, startAt = 0): number {
  const taken = new Set(s.players.filter((p) => !p.gone).map((p) => p.avatar));
  for (let i = 0; i < AVATARS.length; i++) {
    const idx = (startAt + i) % AVATARS.length;
    if (!taken.has(idx)) return idx;
  }
  return startAt % AVATARS.length;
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
  args: { name: string; tokenHash: string; now: number; presence: Readonly<Record<string, number>> },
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
  const floor = current.length ? Math.min(...current.map((p) => p.score)) : 0;

  const player: Player = {
    id: `p${s.nextPlayerNo++}`,
    name: finalName,
    avatar: firstFreeAvatar(s, s.nextPlayerNo),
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

function openShow(s: GameState): void {
  s.stage = "opening";
  s.stageBeats = [];
  if (s.prophecy && Object.keys(s.prophecy.votes).length > 0) {
    s.stageBeats.push({ t: "doomed", doomed: s.prophecy.doomed });
  }
  s.stageBeats.push({ t: "howto" });
  s.beat = 0;
  clearTimer(s);
  s.seq++;
}

function finishProphecy(s: GameState): void {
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
  openShow(s);
}

function goToItem(s: GameState, index: number, ctx: Ctx): void {
  if (s.round && !s.round.applied) applyScores(s);
  if (index >= s.playlist.length) {
    s.round = null;
    s.index = s.playlist.length;
    s.stage = "finale";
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
  const base = { mult: item.mult, participants, beats: [] as Beat[], deltas: null, statAdds: null, applied: false };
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
  } else {
    const param = item.sub === "pot" ? potLimit(participants.length) : item.sub === "unique" ? uniqueMax(participants.length) : 0;
    s.round = { ...base, kind: "dilemma", sub: item.sub, param, step: "choose", choices: {} };
  }
  s.stage = "intro";
  // First meeting with a round type waits for the host; after that the title card moves on by itself.
  if (s.introsSeen.includes(item.kind)) setTimer(s, "introAuto", ctx.now);
  else clearTimer(s);
}

function beginRound(s: GameState, ctx: Ctx): void {
  const r = s.round;
  const item = s.playlist[s.index];
  if (!r || !item) return;
  if (!s.introsSeen.includes(r.kind)) s.introsSeen.push(r.kind as RoundKind);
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
  }
}

function applyScores(s: GameState): void {
  const r = s.round;
  if (!r || r.applied) return;
  r.applied = true;
  if (!r.deltas) return;
  for (const p of s.players) {
    const d = r.deltas[p.id];
    if (d) p.score = Math.max(0, p.score + d.total);
    const adds = r.statAdds?.[p.id];
    if (adds) {
      for (const [k, v] of Object.entries(adds) as [keyof PlayerStats, number][]) {
        p.stats[k] += v;
      }
    }
  }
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
  for (const decoy of shuffle(r.q.decoys, rng)) {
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
  const out = scoreFib({ mult: r.mult, participants: present, options: r.options, picks: r.picks, likes: r.likes, ratId: r.ratId });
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
    beats.push({ t: "fibLie", text: o.text, pickers: pickersOf(o), authors: o.authors.slice(), house: o.house, likes: heartsOf(o) });
  }
  beats.push({ t: "fibTruth", text: truth.text, pickers: pickersOf(truth), note: r.q.note });
  const left = lies.filter((o) => pickersOf(o).length === 0 && !o.house);
  if (left.length) {
    beats.push({ t: "fibLeft", items: left.map((o) => ({ text: o.text, authors: o.authors.slice(), likes: heartsOf(o) })) });
  }
  const ratInPlay = r.ratId !== null && present.includes(r.ratId) && present.length >= 3;
  if (!ratInPlay) r.ratId = null;
  beats.push(ratInPlay ? { t: "ratAlert" } : { t: "scores", deltas: out.deltas });
  startReveal(s, r, out, beats);
}

function resolveRat(s: GameState, r: FibRound): void {
  const present = live(s, r);
  const out: Outcome = { deltas: r.deltas ?? emptyOutcome(present).deltas, stats: r.statAdds ?? {} };
  const ratId = r.ratId!;
  const votes: Record<PlayerId, PlayerId> = {};
  for (const p of present) if (p !== ratId && r.ratVotes[p]) votes[p] = r.ratVotes[p];
  const res = scoreRat(out, { mult: r.mult, participants: present, ratId, votes });
  r.deltas = out.deltas;
  r.statAdds = out.stats;
  r.beats.push({ t: "ratReveal", ratId, accusers: res.accusers, votes, caught: res.caught });
  r.beats.push({ t: "scores", deltas: out.deltas });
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
      { t: "scores", deltas: res.deltas },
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
    { t: "scores", deltas: res.deltas },
  ]);
}

function resolveTrust(s: GameState, r: TrustRound): void {
  const present = live(s, r);
  const res = scoreTrust({ mult: r.mult, participants: present, trusts: r.trusts, answers: r.answers, correct: r.q.answer, nameOf: nameOf(s) });
  const answers: Record<PlayerId, number | null> = {};
  for (const p of present) answers[p] = r.answers[p] ?? null;
  startReveal(s, r, res, [
    { t: "trustAnswer", answers, correct: r.q.answer, note: r.q.note },
    { t: "scores", deltas: res.deltas },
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
    { t: "scores", deltas: res.deltas },
  ]);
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
      for (const p of live(s, r)) if (!r.trusts[p]) r.trusts[p] = p;
      r.step = "answer";
      setTimer(s, "answer", ctx.now);
      s.seq++;
    } else if (r.step === "answer") {
      resolveTrust(s, r);
    }
  } else if (r.kind === "dilemma") {
    if (r.step === "choose") resolveDilemma(s, r);
  }
}

function timeUp(s: GameState, ctx: Ctx): void {
  if (s.stage === "prophecy") finishProphecy(s);
  else if (s.stage === "intro") beginRound(s, ctx);
  else if (s.stage === "play") advanceStep(s, ctx);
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
  return r.step === "choose" ? Object.keys(r.choices) : [];
}

/** Moves on as soon as everyone who is still here has answered. */
function maybeAdvance(s: GameState, ctx: Ctx): void {
  if (!hasInputStep(s)) return;
  const finished = new Set(finishedInput(s));
  const needed = s.stage === "prophecy" ? activePlayers(s).map((p) => p.id) : live(s, s.round!);
  if (needed.every((id) => finished.has(id))) timeUp(s, ctx);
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
  s.gameNo++;
  clearTimer(s);
  s.seq++;
}

/* ------------------------------------------------------------------ */
/* The reducer                                                         */
/* ------------------------------------------------------------------ */

export function reduce(prev: GameState, actor: Actor, action: Action, ctx: Ctx): ReduceResult {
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
    if (!r.participants.includes(me.id)) return fail("not_now", "You'll join in from the next question.");
    return r as Extract<Round, { kind: K }>;
  }
  const isError = (x: unknown): x is ReduceResult => typeof x === "object" && x !== null && "ok" in x;

  switch (action.type) {
    /* ---------------- host ---------------- */
    case "settings": {
      if (!isHost) return forbidden();
      if (s.stage !== "lobby") return fail("not_now", "Settings can only change in the lobby.");
      const p = action.patch;
      if (p.length === "short" || p.length === "full") s.settings.length = p.length;
      if (p.pace === "normal" || p.pace === "relaxed") s.settings.pace = p.pace;
      if (typeof p.prophecy === "boolean") s.settings.prophecy = p.prophecy;
      return done(s);
    }

    case "start": {
      if (!isHost) return forbidden();
      if (s.stage !== "lobby") return unchanged();
      const players = activePlayers(s);
      if (players.length < MIN_PLAYERS) {
        return fail("need_players", `You need at least ${MIN_PLAYERS} players to start.`);
      }
      const exclude = [...s.used, ...(action.exclude ?? [])];
      try {
        s.playlist = buildPlaylist({ settings: s.settings, playerCount: players.length, content: ctx.content, rng: ctx.rng, exclude });
      } catch (err) {
        if (err instanceof ContentError) return fail("invalid", err.message);
        throw err;
      }
      s.used = [...new Set([...s.used, ...playlistContentIds(s.playlist)])].slice(-USED_LIMIT);
      s.index = -1;
      s.round = null;
      s.introsSeen = [];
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
        openShow(s);
      }
      return done(s);
    }

    case "next": {
      if (!canDrive) return forbidden();
      if (action.seq !== s.seq) return unchanged();
      switch (s.stage) {
        case "prophecy":
          finishProphecy(s);
          return done(s);
        case "opening":
          if (s.beat < s.stageBeats.length - 1) {
            s.beat++;
            s.seq++;
          } else {
            goToItem(s, 0, ctx);
          }
          return done(s);
        case "intro":
          beginRound(s, ctx);
          return done(s);
        case "board":
          goToItem(s, s.index + 1, ctx);
          return done(s);
        case "play": {
          const r = s.round!;
          if (r.step !== "reveal") return fail("not_now", "Still waiting for answers. Use Skip to move on.");
          const current = r.beats[s.beat];
          if (s.beat < r.beats.length - 1) {
            s.beat++;
            s.seq++;
            if (r.beats[s.beat].t === "scores") applyScores(s);
          } else if (r.kind === "fib" && current?.t === "ratAlert") {
            r.step = "ratVote";
            setTimer(s, "ratVote", ctx.now);
            s.seq++;
          } else {
            goToItem(s, s.index + 1, ctx);
          }
          return done(s);
        }
        case "finale":
          if (s.beat < s.stageBeats.length - 1) {
            s.beat++;
          } else {
            s.stage = "done";
          }
          s.seq++;
          return done(s);
        default:
          return unchanged();
      }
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
      if (s.deadline !== null) s.deadline = Math.max(s.deadline, ctx.now) + EXTEND_SECONDS * 1000;
      else if (s.pausedLeft !== null) s.pausedLeft += EXTEND_SECONDS * 1000;
      else return unchanged();
      return done(s);
    }

    case "pause": {
      if (!canDrive) return forbidden();
      if (action.seq !== s.seq || s.deadline === null) return unchanged();
      s.pausedLeft = Math.max(0, s.deadline - ctx.now);
      s.deadline = null;
      return done(s);
    }

    case "resume": {
      if (!canDrive) return forbidden();
      if (action.seq !== s.seq || s.pausedLeft === null) return unchanged();
      s.deadline = ctx.now + s.pausedLeft;
      s.pausedLeft = null;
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
      timeUp(s, ctx);
      return done(s);
    }

    /* ---------------- players ---------------- */
    case "avatar": {
      if (!me) return fail("forbidden", "Only players have avatars.");
      me.avatar = firstFreeAvatar(s, me.avatar + 1);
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
      if (!text) return fail("invalid", "Type an answer first.");
      if (tooCloseToTruth(text, [r.q.truth, ...(r.q.accept ?? [])])) {
        return fail("too_close", "That's the real answer (or too close to it). Enter a lie instead.");
      }
      r.lies[me!.id] = text;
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
  }
}
