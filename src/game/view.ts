/**
 * Builds what one screen is allowed to see.
 *
 * This is the privacy boundary of the game. The stored room state contains
 * every secret; a view contains only what its viewer may know *right now*:
 *  - the real answer is absent until the reveal beat that shows it
 *  - nobody sees who wrote a lie, or who picked what, until it is revealed
 *  - a player sees their own submissions, never anyone else's
 *  - only the Rat is told they are the Rat (and the truth)
 *
 * view.test.ts walks whole games and asserts these properties at every step.
 */

import { PRESENCE_MS } from "./constants";
import { finishedInput } from "./engine";
import { scoreRanks } from "./finale";
import { isAuto, stylesOf } from "./pacing";
import { playlistContentIds } from "./playlist";
import type {
  Beat,
  ClientView,
  GameState,
  IntroView,
  PlayerId,
  PublicPlayer,
  RoundView,
} from "./types";

export type Viewer = { kind: "host" } | { kind: "player"; id: PlayerId } | { kind: "guest" };

const ROUND_TITLES: Record<string, string> = {
  fib: "Fib",
  read: "Read the Room",
  trust: "Trust Fall",
  "dilemma:pot": "The Pot",
  "dilemma:unique": "Lone Wolf",
  "dilemma:rob": "Pickpocket",
  memo: "Wrong Memo",
  face: "Straight Face",
  doors: "One More Door",
  sort: "Sort Yourself Out",
};

function introFor(s: GameState): IntroView | null {
  const item = s.playlist[s.index];
  if (!item) return null;
  if (s.stage === "board" && item.kind === "board") {
    return { kind: "board", title: item.title, mult: item.mult, act: item.act, first: false, final: false };
  }
  if (s.stage !== "intro" || item.kind === "board") return null;
  const r = s.round;
  const title =
    item.kind === "dilemma" ? ROUND_TITLES[`dilemma:${item.sub}`] : item.kind === "fib" && item.final ? "The Final Fib" : ROUND_TITLES[item.kind];
  return {
    kind: item.kind,
    sub: item.kind === "read" || item.kind === "dilemma" ? item.sub : undefined,
    title,
    mult: item.mult,
    act: item.act,
    first: !s.introsSeen.includes(item.kind),
    final: s.index === s.playlist.length - 1,
    param: r?.kind === "dilemma" ? r.param : undefined,
    topic: item.kind === "sort" ? item.q.title : undefined,
  };
}

function roundFor(s: GameState, meId: PlayerId | null): RoundView | null {
  const r = s.round;
  if (s.stage !== "play" || !r) return null;
  // Some games go back to the phones between reveals (the Rat vote, guessing an
  // author, the next door). What has already been shown stays on screen.
  const midway = (r.kind === "fib" && r.step === "ratVote") || (r.kind === "face" && r.step === "guess") || r.kind === "doors";
  const revealed: Beat[] = r.step === "reveal" || (midway && r.beats.length > 0) ? r.beats.slice(0, s.beat + 1) : [];
  const participant = meId !== null && r.participants.includes(meId);
  const common = {
    mult: r.mult,
    participants: r.participants.filter((id) => s.players.some((p) => p.id === id && !p.gone)),
    done: finishedInput(s),
    beats: revealed,
  };

  switch (r.kind) {
    case "fib": {
      const showOptions = r.step !== "write";
      return {
        ...common,
        kind: "fib",
        step: r.step,
        category: r.q.category,
        prompt: r.q.prompt,
        final: r.final,
        options: showOptions
          ? r.options.map((o) => ({
              id: o.id,
              text: o.text,
              ...(participant && o.authors.includes(meId!) ? { mine: true } : {}),
            }))
          : undefined,
        suspects: r.step === "ratVote" ? common.participants : undefined,
        my: participant
          ? {
              rat: r.ratId === meId,
              truth: r.ratId === meId ? r.q.truth : undefined,
              lie: r.lies[meId!],
              borrowed: r.borrowed?.[meId!],
              pick: r.picks[meId!],
              liked: r.likes[meId!],
              ratVote: r.ratVotes[meId!],
            }
          : undefined,
      };
    }
    case "read": {
      const options = r.sub === "poll" ? (r.q as { options: string[] }).options.slice() : r.sub === "who" ? r.optionPids.slice() : [];
      const scale = r.sub === "scale" ? (r.q as { low: string; high: string }) : null;
      return {
        ...common,
        kind: "read",
        sub: r.sub,
        step: r.step,
        prompt: r.q.prompt,
        options,
        low: scale?.low,
        high: scale?.high,
        my: participant ? { own: r.answers[meId!]?.own, guess: r.answers[meId!]?.guess } : undefined,
      };
    }
    case "trust": {
      const open = r.step !== "trust";
      return {
        ...common,
        kind: "trust",
        step: r.step,
        category: r.q.category,
        question: open ? r.q.question : undefined,
        options: open ? r.q.options.slice() : undefined,
        trusts: open ? { ...r.trusts } : undefined,
        my: participant ? { trust: r.trusts[meId!], choice: r.answers[meId!] } : undefined,
      };
    }
    case "dilemma":
      return {
        ...common,
        kind: "dilemma",
        sub: r.sub,
        step: r.step,
        param: r.param,
        my: participant ? { choice: r.choices[meId!] } : undefined,
      };
    case "memo": {
      const open = r.step !== "write";
      const odd = r.oddId === meId;
      return {
        ...common,
        kind: "memo",
        step: r.step,
        question: open ? r.question : undefined,
        answers: open ? { ...r.answers } : undefined,
        my: participant
          ? {
              question: odd ? r.oddQuestion : r.question,
              // Before the question goes up, nobody is told anything, not even the odd one out.
              odd: open ? odd : undefined,
              answer: r.answers[meId!],
              vote: r.votes[meId!],
            }
          : undefined,
      };
    }
    case "face": {
      const top = r.options.find((o) => o.id === r.topId);
      return {
        ...common,
        kind: "face",
        step: r.step,
        prompt: r.q.prompt,
        options:
          r.step === "write"
            ? undefined
            : r.options.map((o) => ({ id: o.id, text: o.text, ...(participant && o.authors.includes(meId!) ? { mine: true } : {}) })),
        my: participant
          ? {
              joke: r.jokes[meId!],
              vote: r.votes[meId!],
              guess: r.guesses[meId!],
              author: r.step !== "write" && r.step !== "vote" && !!top?.authors.includes(meId!),
            }
          : undefined,
      };
    }
    case "doors":
      return {
        ...common,
        kind: "doors",
        step: r.step,
        door: r.door,
        crew: r.crew,
        inside: r.inside.filter((id) => common.participants.includes(id)),
        bags: { ...r.bags },
        caught: r.caught.slice(),
        my: participant ? { choice: r.choices[meId!], inside: r.inside.includes(meId!) } : undefined,
      };
    case "sort": {
      const mine = meId !== null ? r.answers[meId] ?? [] : [];
      return {
        ...common,
        kind: "sort",
        step: r.step,
        title: r.q.title,
        left: r.q.left,
        right: r.q.right,
        count: r.q.items.length,
        progress: Object.fromEntries(common.participants.map((id) => [id, r.answers[id]?.length ?? 0])),
        my: participant
          ? {
              items: r.step === "sort" ? r.q.items.map((i) => i.text) : undefined,
              answers: mine.slice(),
              marks: mine.map((side, i) => r.q.items[i].side === side),
            }
          : undefined,
      };
    }
  }
}

/**
 * Content ids the host screen may remember, so that the next game brings new
 * questions. The ids of the question on screen and of those still to come are
 * held back: many ids name their own answer ("fa-flamboyance"), and the host's
 * laptop is a client like any other.
 */
function usedForHost(s: GameState): string[] {
  if (s.stage === "lobby" || s.stage === "finale" || s.stage === "done") return s.used.slice();
  const pending = new Set(playlistContentIds(s.playlist.slice(Math.max(0, s.index))));
  return s.used.filter((id) => !pending.has(id));
}

export function buildView(
  s: GameState,
  viewer: Viewer,
  opts: { version: number; now: number; presence: Readonly<Record<string, number>> },
): ClientView {
  const me = viewer.kind === "player" ? s.players.find((p) => p.id === viewer.id && !p.gone) ?? null : null;
  const ranks = scoreRanks(s);
  const inGame = s.stage !== "lobby";
  // The doomed are announced in the opening, so the badge appears from then on.
  const doomedKnown = s.stage !== "prophecy" && s.stage !== "lobby";

  const players: PublicPlayer[] = s.players
    .filter((p) => !p.gone)
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      score: p.score,
      rank: ranks[p.id] ?? 0,
      role: p.role,
      connected: opts.now - (opts.presence[p.id] ?? 0) <= PRESENCE_MS,
      remote: p.remote,
      doomed: doomedKnown && !!s.prophecy?.doomed.includes(p.id),
      waiting: inGame && p.role === "player" && p.activeFrom > Math.max(0, s.index),
    }));

  const questions = s.playlist.filter((it) => it.kind !== "board");
  const upTo = s.playlist.slice(0, Math.min(s.index, s.playlist.length - 1) + 1).filter((it) => it.kind !== "board").length;
  const item = s.playlist[Math.min(Math.max(s.index, 0), Math.max(0, s.playlist.length - 1))];

  const stageBeats = s.stage === "opening" || s.stage === "finale" || s.stage === "done" ? s.stageBeats : [];
  const beats = s.stage === "done" ? stageBeats : stageBeats.slice(0, s.beat + 1);
  const r = s.round;
  let moreBeats = false;
  if (s.stage === "opening" || s.stage === "finale") moreBeats = s.beat < s.stageBeats.length - 1;
  else if (s.stage === "play" && r && r.step === "reveal") {
    const last = r.beats[s.beat];
    const backToPhones = last?.t === "ratAlert" || last?.t === "faceTop" || (last?.t === "doorsTurn" && !last.over);
    moreBeats = s.beat < r.beats.length - 1 || backToPhones;
  }

  return {
    code: s.code,
    v: opts.version,
    seq: s.seq,
    stage: s.stage,
    now: opts.now,
    deadline: s.deadline,
    pausedLeft: s.pausedLeft,
    settings: { ...s.settings, auto: isAuto(s.settings), styles: stylesOf(s.settings) },
    players,
    progress: {
      question: upTo,
      of: questions.length,
      act: item?.act ?? 1,
      mult: item?.mult ?? 1,
    },
    intro: introFor(s),
    round: roundFor(s, me?.id ?? null),
    beats,
    moreBeats,
    lineup:
      s.stage === "prophecy" || s.stage === "opening"
        ? [...new Set(s.playlist.flatMap((it) => (it.kind === "board" ? [] : [it.kind])))]
        : undefined,
    prophecy:
      s.stage === "prophecy" && s.prophecy
        ? {
            enabled: true,
            voted: Object.keys(s.prophecy.votes),
            myVote: me ? s.prophecy.votes[me.id] : undefined,
          }
        : null,
    me:
      viewer.kind === "host"
        ? { kind: "host", canDrive: true }
        : me
          ? { kind: me.role === "audience" ? "audience" : "player", id: me.id, name: me.name, canDrive: me.remote }
          : { kind: "guest", canDrive: false },
    used: viewer.kind === "host" ? usedForHost(s) : undefined,
    gameNo: s.gameNo,
  };
}
