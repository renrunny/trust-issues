/**
 * Bots that play Trust Issues from the outside, using nothing but the view a
 * real screen would receive. Used by the service tests and by the end-to-end
 * scripts in e2e/, which drive a running server over HTTP.
 */

import { SHOW_EDITION } from "@/game/constants";
import type { Action, ClientView } from "@/game/types";

type Pick = <T>(items: readonly T[]) => T;

export function makePick(rand: () => number = Math.random): Pick {
  return (items) => items[Math.floor(rand() * items.length)];
}

/** What a player's phone should send next, or null if it has nothing to do. */
export function playerMove(view: ClientView, pick: Pick = makePick()): Action | null {
  const me = view.me;
  if (me.kind !== "player" || !me.id) return null;
  const seq = view.seq;

  if (view.stage === "prophecy" && view.prophecy && !view.prophecy.myVote) {
    const targets = view.players.filter((p) => p.role === "player");
    return { type: "prophecy", seq, target: pick(targets).id };
  }

  const r = view.round;
  if (view.stage !== "play" || !r || !r.my || !r.participants.includes(me.id)) return null;

  switch (r.kind) {
    case "fib": {
      const my = r.my;
      if (r.step === "write") {
        return my.lie === undefined ? { type: "lie", seq, text: `${me.name}'s whopper ${seq}` } : null;
      }
      if (r.step === "pick") {
        const others = (r.options ?? []).filter((o) => !o.mine);
        if (my.pick === undefined) return { type: "pick", seq, option: pick(others).id };
        if (my.liked === undefined) return { type: "like", seq, option: pick([...others.map((o) => o.id), ""]) };
        return null;
      }
      if (r.step === "ratVote" && my.ratVote === undefined) {
        const suspects = (r.suspects ?? []).filter((id) => id !== me.id);
        return suspects.length ? { type: "ratVote", seq, target: pick(suspects) } : null;
      }
      return null;
    }
    case "read": {
      if (r.step !== "answer" || r.my.own !== undefined) return null;
      const range = r.sub === "scale" ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : r.options.map((_, i) => i);
      return { type: "read", seq, own: pick(range), guess: pick(range) };
    }
    case "trust": {
      if (r.step === "trust" && r.my.trust === undefined) return { type: "trust", seq, target: pick(r.twist === "noself" ? r.participants.filter((id) => id !== me.id) : r.participants) };
      if (r.step === "answer" && r.my.choice === undefined) {
        return { type: "answer", seq, choice: pick((r.options ?? []).map((_, i) => i)) };
      }
      return null;
    }
    case "dilemma": {
      if (r.step !== "choose" || r.my.choice !== undefined) return null;
      if (r.sub === "pot") return { type: "dilemma", seq, choice: pick(["share", "share", "snatch"]) };
      if (r.sub === "unique") {
        return { type: "dilemma", seq, choice: String(pick(Array.from({ length: r.param }, (_, i) => i + 1))) };
      }
      const targets = r.participants.filter((id) => id !== me.id);
      return { type: "dilemma", seq, choice: pick(["home", ...targets]) };
    }
    case "memo": {
      if (r.step === "write") return r.my.answer === undefined ? { type: "memo", seq, text: `${me.name} says ${seq}` } : null;
      if (r.step !== "vote" || r.my.vote !== undefined) return null;
      const targets = [...r.participants.filter((id) => id !== me.id), ...(r.twist === "clean" ? ["nobody"] : [])];
      return { type: "memoVote", seq, target: pick(targets) };
    }
    case "face": {
      if (r.step === "write") return r.my.joke === undefined ? { type: "joke", seq, text: r.twist === "three" ? `${me.id} walks ${seq}` : `${me.name} walks into bar number ${seq}` } : null;
      if (r.step === "vote") {
        const others = (r.options ?? []).filter((o) => !o.mine);
        return r.my.vote === undefined && others.length ? { type: "faceVote", seq, option: pick(others).id } : null;
      }
      if (r.step === "guess") {
        const targets = r.participants.filter((id) => id !== me.id);
        return r.my.guess === undefined ? { type: "faceGuess", seq, target: pick(targets) } : null;
      }
      return null;
    }
    case "doors": {
      if (r.step !== "choose" || !r.my.inside || r.my.choice !== undefined) return null;
      return { type: "door", seq, choice: pick(["stay", "stay", "run"]) };
    }
    case "sort": {
      const items = r.my.items ?? [];
      const answers = r.my.answers;
      if (r.step !== "sort" || !items.length || answers.length >= items.length) return null;
      // A few at a time, the way a real phone reports them.
      const more = Array.from({ length: Math.min(4, items.length - answers.length) }, () => pick([0, 1]));
      return { type: "sort", seq, answers: [...answers, ...more] };
    }
    case "hot":
      return r.step === "hold" && r.my.targets.length ? { type: "throw", seq, pass: r.passes, target: pick(r.my.targets) } : null;
    case "hide": {
      const spots = [0, 1, 2, 3, 4, 5];
      if (r.step === "hide") return r.my.at === undefined ? { type: "hide", seq, at: pick(spots), say: pick(spots) } : null;
      return r.step === "seek" && r.my.seek === undefined ? { type: "seek", seq, spot: pick(spots.filter((n) => n !== r.my!.at)) } : null;
    }
    case "gift": {
      if (r.step === "pitch") return r.my.pitch === undefined ? { type: "pitch", seq, text: pick(["You will love this", "Trust me", `Straight from ${me.name}`]) } : null;
      const others = r.participants.filter((id) => id !== me.id);
      return r.step === "take" && r.my.take === undefined ? { type: "take", seq, target: pick(others) } : null;
    }
    case "detector": {
      if (r.step !== "call") return null;
      if (r.my.chair) return r.my.swear === undefined ? { type: "swear", seq, truth: pick([true, false]) } : null;
      return r.my.call === undefined ? { type: "call", seq, truth: pick([true, false]) } : null;
    }
  }
}

/** True while the room is waiting for phones rather than for the host. */
export function waitingOnPlayers(view: ClientView): boolean {
  if (view.stage === "prophecy") return true;
  return view.stage === "play" && !!view.round && view.round.step !== "reveal";
}

/** What the host should press next, or null if the room is waiting on players (or finished). */
export function hostMove(view: ClientView): Action | null {
  if (view.stage === "lobby") return { type: "start", tv: SHOW_EDITION };
  if (view.stage === "done") return null;
  if (waitingOnPlayers(view)) return null;
  return { type: "next", seq: view.seq };
}
