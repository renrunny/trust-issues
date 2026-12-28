/**
 * Builds what one screen is allowed to see.
 *
 * This is the privacy boundary of the game. The stored room contains every
 * secret; a view contains only what its viewer may know right now:
 *  - an order to lie is on one phone only, until the bell
 *  - prices, guesses, bets and votes stay hidden until the TV shows them
 *  - nobody is told that a button is pressed, or by whom
 *  - a promise is public once everybody has made theirs, and whether it was
 *    kept is not, until hands are out
 */

import { BUTTON, CUT, PRICE } from "./constants";
import { canStrike, explains } from "./engine";
import { ranks } from "./finale";
import { gameAt } from "./pacing";
import { rulesFor } from "./rounds";
import { inOnIt } from "./rounds/button";
import { needed, shares } from "./rounds/cut";
import { performerOf, roomCount } from "./rounds/dive";
import { cellFor, judgedBy, pairsAt, spareAt, speakers, subjectOf } from "./rounds/speed";
import { live } from "./stage";
import type { ClientView, GameState, Grudge, IntroView, PlayerId, PublicPlayer, RoundView, SpeedRound, SpeedView } from "./types";

/**
 * The Grudges a player holds as far as the room has seen. One that has just
 * been earned stays off the screens until its hand has been out, and one that
 * is about to go off stays on them until it has.
 */
function grudgesOf(s: GameState, id: PlayerId): Grudge[] {
  const r = s.stage === "play" && s.round?.step === "reveal" ? s.round : null;
  const at = r ? r.beats.findIndex((b) => b.t === "hands" || b.t === "count") : -1;
  const dealt = r?.beats[at];
  const fresh = (dealt?.t === "hands" || dealt?.t === "count") && s.beat <= at ? dealt.grudges : [];
  const last = r?.beats.at(-1);
  const struck = last?.t === "scores" && s.beat < r!.beats.length - 1 ? last.grudges : [];
  const among = (list: readonly { holder: PlayerId; against: PlayerId }[], g: Grudge) => list.some((x) => x.holder === g.holder && x.against === g.against);
  return s.grudges.filter((g) => {
    if (g.holder !== id) return false;
    return g.game === s.index ? !g.spent && !among(fresh, g) : !g.spent || among(struck, g);
  });
}

function introFor(s: GameState): IntroView | null {
  const kind = gameAt(s);
  if (s.stage !== "intro" || !kind) return null;
  return { kind, first: explains(s, kind), strikers: canStrike(s), ready: s.introReady, final: s.index === s.playlist.length - 1 };
}

function speedFor(r: SpeedRound, me: PlayerId): SpeedView["my"] {
  const pair = pairsAt(r).find((p) => p.includes(me));
  const spare = spareAt(r);
  const watching = spare?.id === me ? spare.watches : null;
  const partner = pair ? pair.find((id) => id !== me)! : null;
  const answering = speakers(r).includes(me);
  const subject = subjectOf(r, me);
  const card = r.cards[me];
  const own = partner ? cellFor(r, me, partner) : null;
  return {
    partner,
    watching,
    role: answering ? "answer" : subject ? "listen" : "rest",
    subject,
    card: answering && card ? { text: card.question.text, lie: card.lie, canSwap: card.swaps < 2 } : undefined,
    nosy: subject ? r.cards[subject]?.question.nosy : undefined,
    said: subject ? r.verdicts[subject]?.[me] : undefined,
    ...(r.step === "bell"
      ? {
          results: judgedBy(r, me).map((who) => {
            const { lie, said, disputed } = cellFor(r, who, me);
            return { who, lie, said, disputed };
          }),
          own: own ? { judge: own.judge, lie: own.lie, said: own.said } : undefined,
        }
      : {}),
  };
}

function roundFor(s: GameState, meId: PlayerId | null): RoundView | null {
  const r = s.round;
  if (s.stage !== "play" || !r) return null;
  const mine = meId !== null && r.participants.includes(meId) ? meId : null;
  const reveal = r.step === "reveal";
  const common = {
    participants: live(s, r),
    done: reveal ? [] : rulesFor(r.kind).finished(s, r),
    beats: reveal ? r.beats.slice(0, s.beat + 1) : [],
  };
  switch (r.kind) {
    case "speed":
      return {
        ...common,
        kind: "speed",
        step: r.step,
        bell: r.bell,
        bells: r.bells,
        pairs: pairsAt(r),
        spare: spareAt(r),
        my: mine && !reveal ? speedFor(r, mine) : undefined,
      };
    case "price":
      return {
        ...common,
        kind: "price",
        step: r.step,
        auction: r.auction,
        of: PRICE.auctions,
        dare: r.dare.text,
        slow: !!r.dare.slow,
        resting: r.resting,
        // Before the tags have flipped there is nobody to name.
        performer: r.step === "perform" ? r.performer : null,
        pay: r.step === "perform" ? r.pay : 0,
        my: mine ? { bid: r.bids[mine], guess: r.guesses[mine], judged: r.judged[mine] } : undefined,
      };
    case "button":
      return {
        ...common,
        kind: "button",
        step: r.step,
        pot: BUTTON.share * (r.step === "vow" ? common.participants.length : Math.max(1, inOnIt(s, r).length)),
        report: r.step === "hold" ? r.report : null,
        my: mine ? { vow: r.vows[mine], pressed: !!r.pressed[mine], touched: r.touched.includes(mine) } : undefined,
      };
    case "identity":
      return {
        ...common,
        kind: "identity",
        step: r.step,
        situation: r.situation.text,
        order: r.order,
        turn: r.turn,
        performer: r.step === "perform" ? (r.order[r.turn] ?? null) : null,
        my: mine ? { as: r.roles[mine], guesses: r.guesses[mine] ?? {} } : undefined,
      };
    case "dive": {
      const performer = performerOf(r);
      const isMe = mine === performer;
      return {
        ...common,
        kind: "dive",
        step: r.step,
        turn: r.turn,
        of: r.order.length,
        performer,
        challenge: r.challenge.text,
        challengeNo: r.challengeNo,
        target: r.challenge.target ?? null,
        seconds: r.challenge.seconds,
        count: r.step === "act" ? roomCount(s, r) : 0,
        // Read out once the bets are in.
        swore: r.step === "deal" ? undefined : r.vows[performer],
        my: !mine
          ? undefined
          : isMe
            ? { choice: r.choice, canReroll: !r.rerolled && !r.choice, vow: r.vows[mine] }
            : { bet: r.bets[mine], count: r.counts[mine] ?? 0, judged: r.judged[mine], call: r.calls[mine] },
      };
    }
    case "cut":
      return {
        ...common,
        kind: "cut",
        step: r.step,
        pot: r.pot,
        deal: r.deal,
        deals: CUT.deals,
        driver: r.driver,
        need: needed(s, r),
        cuts: reveal ? {} : shares(s, r),
        demands: r.demands,
        sworn: Object.keys(r.vows),
        my: mine ? { vow: r.vows[mine] !== undefined, vote: r.votes[mine] } : undefined,
      };
  }
}

export function buildView(s: GameState, viewer: PlayerId | null, awake: (id: PlayerId) => boolean): ClientView {
  const me = viewer === null ? undefined : s.players.find((p) => p.id === viewer && !p.gone);
  const rank = ranks(s);
  const staged = s.stage === "opening" || s.stage === "finale";
  const beats = staged ? s.stageBeats.slice(0, s.beat + 1) : [];
  // The palms are read from last place up, so the scores stay covered until then.
  const covered = s.stage === "finale" && beats.at(-1)?.t !== "winner";
  const players: PublicPlayer[] = s.players
    .filter((p) => !p.gone)
    .map((p) => ({
      id: p.id,
      name: p.name,
      hand: p.hand,
      score: covered ? 0 : p.score,
      rank: covered ? 0 : (rank[p.id] ?? 0),
      role: p.role,
      connected: awake(p.id),
      waiting: p.role === "player" && !staged && p.activeFrom > s.index,
      grudges: grudgesOf(s, p.id).length,
    }));
  const strikes = me ? canStrike(s).includes(me.id) : false;
  return {
    stage: s.stage,
    seq: s.seq,
    players,
    me: {
      kind: me ? me.role : "tv",
      id: me?.id,
      grudges: me ? grudgesOf(s, me.id).map((g) => ({ id: g.id, against: g.against, armed: strikes && g.armed === s.index })) : [],
    },
    progress: { game: Math.min(s.playlist.length, Math.max(1, s.index + 1)), of: s.playlist.length },
    playlist: s.playlist,
    intro: introFor(s),
    beats,
    moreBeats: staged ? s.beat < s.stageBeats.length - 1 : s.round?.step === "reveal" ? s.beat < s.round.beats.length - 1 : false,
    round: roundFor(s, me?.role === "player" ? me.id : null),
  };
}
