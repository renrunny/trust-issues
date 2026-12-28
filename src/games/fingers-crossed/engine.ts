/**
 * The show around the games: the opening, title cards, promises and Grudges
 * carried from one game to the next, and the palm readings at the end.
 *
 * Each game is a small set of steps in ./rounds. A step either asks the phones
 * for something, or puts moments on the TV for the room to watch. How long it
 * all lasts is worked out here, and rules.ts tells the hub.
 */

import { shuffle } from "@/game/rng";
import { HAND_COUNT } from "./constants";
import { finaleBeats } from "./finale";
import { beatSeconds, GAME_ORDER, gameAt, introSeconds, isInputStep } from "./pacing";
import { rulesFor } from "./rounds";
import { smoulder } from "./rounds/button";
import { activePlayers, applyPoints, refuse, type Ctx, type Reply } from "./stage";
import type { Content, GameState, HowtoKey, Move, Player, PlayerId, Settings, Stats } from "./types";

export function emptyStats(): Stats {
  return {
    kept: 0,
    broken: 0,
    jilted: 0,
    fooled: 0,
    heard: 0,
    believed: 0,
    read: 0,
    dares: 0,
    backedOut: 0,
    spotted: 0,
    presses: 0,
    impressions: 0,
    nailed: 0,
    dives: 0,
    gotAway: 0,
    framed: 0,
    deals: 0,
    revenge: 0,
  };
}

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

/** The hand that goes with a character, or the next one along if somebody here is already wearing it. */
function handFor(taken: readonly Player[], avatar: number): number {
  for (let i = 0; i < HAND_COUNT; i++) {
    const hand = (avatar + i) % HAND_COUNT;
    if (!taken.some((p) => p.role === "player" && p.hand === hand)) return hand;
  }
  return avatar % HAND_COUNT;
}

type Newcomer = Pick<Player, "id" | "name"> & { avatar: number };

function seat(s: GameState, who: Newcomer): Player {
  const p: Player = {
    id: who.id,
    name: who.name,
    hand: handFor(s.players, who.avatar),
    score: 0,
    role: "player",
    activeFrom: 0,
    gone: false,
    stats: emptyStats(),
    lowest: null,
  };
  s.players.push(p);
  return p;
}

/**
 * Somebody walks in on the show. They play from the next game, level with
 * whoever is last, so arriving late is never an advantage. Once the palms are
 * being read they watch.
 */
export function arrive(s: GameState, who: Newcomer): void {
  const scores = activePlayers(s).map((p) => p.score);
  const p = seat(s, who);
  p.score = scores.length ? Math.min(...scores) : 0;
  p.activeFrom = s.index + 1;
  if (s.stage === "finale") p.role = "audience";
}

export function leave(s: GameState, id: PlayerId, ctx: Ctx): void {
  const p = s.players.find((x) => x.id === id);
  if (!p || p.gone) return;
  p.gone = true;
  if (s.stage === "play" && s.round) rulesFor(s.round.kind).left?.(s, s.round, id, ctx);
  maybeAdvance(s, ctx);
  closeIntro(s, ctx);
}

/** Back in their old seat, with their score and their Grudges. */
export function comeBack(s: GameState, id: PlayerId): void {
  const p = s.players.find((x) => x.id === id);
  if (p) p.gone = false;
}

/* ------------------------------------------------------------------ */
/* Show flow                                                           */
/* ------------------------------------------------------------------ */

/** Whether the title card still has to say how this works. */
export function explains(s: GameState, key: HowtoKey): boolean {
  return s.settings.howto && !s.introsSeen.includes(key);
}

/** Never played first, then whatever was played longest ago. */
function freshest<T extends { id: string }>(cards: readonly T[], keep: number, ctx: Ctx): T[] {
  return shuffle(cards, ctx.rng)
    .sort((a, b) => (ctx.seen[a.id] ?? 0) - (ctx.seen[b.id] ?? 0))
    .slice(0, keep);
}

function dealDecks(s: GameState, ctx: Ctx): Content {
  const n = activePlayers(s).length;
  const { questions, dares, situations, challenges } = ctx.content;
  return {
    questions: freshest(questions, n * 5, ctx),
    dares: freshest(
      dares.filter((d) => s.settings.calls || !d.call),
      4,
      ctx,
    ),
    situations: freshest(situations, 2, ctx),
    challenges: (["words", "body"] as const).flatMap((deck) =>
      freshest(
        challenges.filter((c) => c.deck === deck),
        n + 2,
        ctx,
      ),
    ),
  };
}

export function newShow(who: readonly Newcomer[], settings: Settings, ctx: Ctx): GameState {
  const s: GameState = {
    settings,
    players: [],
    salt: Math.floor(ctx.rng() * 2 ** 31),
    stage: "opening",
    seq: 1,
    seconds: 0,
    playlist: GAME_ORDER.filter((kind) => settings.games.includes(kind)),
    index: -1,
    round: null,
    stageBeats: [{ t: "cast" }],
    beat: 0,
    introsSeen: [],
    introReady: [],
    vows: [],
    grudges: [],
    nextNo: 1,
    decks: { questions: [], dares: [], situations: [], challenges: [] },
  };
  for (const w of who) seat(s, w);
  s.decks = dealDecks(s, ctx);
  if (explains(s, "show")) {
    s.stageBeats.push({ t: "rule" });
    s.introsSeen.push("show");
  }
  return s;
}

function goTo(s: GameState, index: number, ctx: Ctx): void {
  s.beat = 0;
  s.seq++;
  s.index = index;
  s.introReady = [];
  const kind = s.playlist[index];
  if (!kind) {
    s.round = null;
    s.stage = "finale";
    s.stageBeats = finaleBeats(s);
    return;
  }
  const participants = activePlayers(s)
    .filter((p) => p.activeFrom <= index)
    .map((p) => p.id);
  s.round = rulesFor(kind).deal(s, { participants, ready: [], beats: [], points: {}, tally: {}, applied: false }, ctx);
  s.stage = "intro";
}

function begin(s: GameState, ctx: Ctx): void {
  const r = s.round;
  if (!r) return;
  if (!s.introsSeen.includes(r.kind)) s.introsSeen.push(r.kind);
  s.stage = "play";
  s.beat = 0;
  rulesFor(r.kind).begin(s, r, ctx);
}

/** Holds a Grudge that could be used on the game about to start. */
export function canStrike(s: GameState): PlayerId[] {
  // In the last game they all go off by themselves.
  if (s.stage !== "intro" || s.index >= s.playlist.length - 1) return [];
  const here = new Set(activePlayers(s).map((p) => p.id));
  return [...new Set(s.grudges.filter((g) => !g.spent && here.has(g.holder)).map((g) => g.holder))];
}

/** Moves the show on from something the room is only watching. */
function advanceShow(s: GameState, ctx: Ctx): void {
  switch (s.stage) {
    case "opening":
      if (s.beat < s.stageBeats.length - 1) {
        s.beat++;
        s.seq++;
      } else goTo(s, 0, ctx);
      return;
    case "intro":
      begin(s, ctx);
      return;
    case "play": {
      const r = s.round;
      if (!r || r.step !== "reveal") return;
      if (s.beat < r.beats.length - 1) {
        s.beat++;
        s.seq++;
        if (r.beats[s.beat].t === "scores") applyPoints(s);
      } else if (!rulesFor(r.kind).more(s, r, ctx)) goTo(s, s.index + 1, ctx);
      return;
    }
    case "finale":
      if (s.beat < s.stageBeats.length - 1) {
        s.beat++;
        s.seq++;
      }
  }
}

/**
 * The clock ran out, or the host pressed Skip. Nobody but the fuse can tell
 * the two apart: `skipped` sets it off at once.
 */
export function timeUp(s: GameState, skipped: boolean, ctx: Ctx): void {
  const r = s.round;
  if (!isInputStep(s) || !r) {
    advanceShow(s, ctx);
    return;
  }
  if (r.kind === "button" && r.step === "hold" && !skipped && smoulder(s, r)) return;
  rulesFor(r.kind).close(s, r, ctx);
}

/** Moves on as soon as everyone the step is waiting for has answered. */
function maybeAdvance(s: GameState, ctx: Ctx): void {
  const r = s.round;
  if (!isInputStep(s) || !r) return;
  // The fuse burns whatever anybody does.
  if (r.kind === "button" && r.step === "hold") return;
  if (!missing(s).length) rulesFor(r.kind).close(s, r, ctx);
}

/** Who a title card stays up for: everybody if it explains something, and whoever could use a Grudge. */
export function wanted(s: GameState): PlayerId[] {
  const kind = gameAt(s);
  if (s.stage !== "intro" || !kind) return [];
  return explains(s, kind) ? activePlayers(s).map((p) => p.id) : canStrike(s);
}

/** Starts a title card early once nobody still wants it. */
function closeIntro(s: GameState, ctx: Ctx): void {
  const ids = wanted(s);
  if (ids.length && ids.every((id) => s.introReady.includes(id) || !ctx.awake(id))) begin(s, ctx);
}

/** Who the open step is still waiting for. */
function missing(s: GameState): PlayerId[] {
  const r = s.round;
  if (!isInputStep(s) || !r) return [];
  const rules = rulesFor(r.kind);
  const finished = new Set(rules.finished(s, r));
  return rules.expected(s, r).filter((id) => !finished.has(id));
}

/** Whose phone is being asked for something right now. */
export function waitingFor(s: GameState): PlayerId[] {
  return s.stage === "intro" ? wanted(s).filter((id) => !s.introReady.includes(id)) : missing(s);
}

/** How long the moment that has just begun should last. */
export function momentSeconds(s: GameState): number {
  switch (s.stage) {
    case "opening":
    case "finale":
      return beatSeconds(s.stageBeats[s.beat]);
    case "intro":
      return introSeconds(explains(s, gameAt(s)!), canStrike(s).length > 0);
    case "play": {
      const r = s.round!;
      return r.step === "reveal" ? beatSeconds(r.beats[s.beat]) : s.seconds;
    }
  }
}

/* ------------------------------------------------------------------ */
/* What a phone sends                                                  */
/* ------------------------------------------------------------------ */

export function play(s: GameState, me: PlayerId, move: Move, ctx: Ctx): Reply {
  const player = s.players.find((p) => p.id === me);
  if (!player || player.role === "audience") return refuse("You're watching this one.");
  if (move.type === "grudge") {
    if (!canStrike(s).includes(me)) return refuse("Too late for this game.");
    const grudge = s.grudges.find((g) => g.id === move.id && g.holder === me && !g.spent);
    if (!grudge) return refuse("You don't hold that one.");
    grudge.armed = move.on ? s.index : null;
    return "ok";
  }
  if (s.stage === "intro" && move.type === "ready") {
    if (s.introReady.includes(me)) return "same";
    s.introReady.push(me);
    closeIntro(s, ctx);
    return "ok";
  }
  const r = s.round;
  if (!r || !isInputStep(s)) return refuse("That isn't happening right now.");
  if (!r.participants.includes(me)) return refuse("You'll join in from the next game.");
  const reply = rulesFor(r.kind).act(s, r, me, move, ctx);
  if (reply === "ok") maybeAdvance(s, ctx);
  return reply;
}
