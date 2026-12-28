/**
 * The computer player. It sees what a person in its seat would see: its own
 * view, and nothing else.
 *
 * It decides everything the same way. It deals the cards it can't see at random
 * a few dozen times, in ways that fit what everybody has done so far, has each
 * of those hands played out by rules of thumb (see imagine.ts), and does what
 * leaves it with the best chance to win the match. With so few tries it is
 * sometimes a little brave and sometimes a little careful, like anybody.
 */

import type { Card } from "@/cards/cards";
import { shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { packFor } from "./cards";
import { codeOf, lay, newTable, playOut, putAway, wouldStay, type Code, type Table } from "./imagine";
import type { Move } from "./rules";
import { ALONE, changeFor } from "./scoring";
import type { View } from "./view";

/** How many deals it imagines for each decision. */
const TRIES = { stay: 60, swap: 30, play: 24 };
/** With one hand to come, a lead of this many points wins it about three times in four. The longer it still goes on, the less it means. */
const LEAD = 2.75;
/** What a point is worth when it doesn't change who wins: enough to go on playing properly once the match is decided. */
const PRIDE = 0.002;
/** Dealing again until a rival's hand is one they would have stayed in with, but not for ever. */
const PATIENCE = 5;

/* ------------------------------------------------------------------ */
/* What a score is worth                                               */
/* ------------------------------------------------------------------ */

/** How good this is for me: my chance to win the match from here, and a little for every point. `scores[0]` is mine. */
const worthOf = (scores: readonly number[], toCome: number): number => chance(scores, toCome) - PRIDE * scores[0];

/** My chance to win the match from here, with at most so many hands to come. */
function chance(scores: readonly number[], toCome: number): number {
  const best = Math.min(...scores);
  // It is over: somebody is home, or that was the last hand. Then second place is worth nothing.
  if (best <= 0 || !toCome) return scores[0] === best ? 1 / scores.filter((n) => n === best).length : 0;
  // Whoever leads needs about two points a hand to get home.
  const lead = LEAD * Math.sqrt(Math.max(1, Math.min(toCome, best / 2)));
  let all = 0;
  for (const n of scores) all += Math.exp((best - n) / lead);
  return Math.exp((best - scores[0]) / lead) / all;
}

/* ------------------------------------------------------------------ */
/* Reading the table                                                   */
/* ------------------------------------------------------------------ */

/** What the player knows. Places count from their own seat to the left, so they are always 0. */
interface Reading {
  view: View;
  ids: PlayerId[];
  scores: number[];
  /** Hands that can still come after this one. */
  toCome: number;
  /** Cards that could be in other hands, or were never dealt. */
  unseen: Code[];
  /** By code: 1 for whatever can't turn up any more. */
  gone: Uint8Array;
  /** The place of the dealer. */
  dealer: number;
  /** The turned-up card. */
  up: Code;
  code: (card: Card) => Code;
}

function read(view: View, me: PlayerId): Reading {
  const order = Object.keys(view.players);
  const at = order.indexOf(me);
  const ids = [...order.slice(at), ...order.slice(0, at)];
  const code = (card: Card) => codeOf(card, view.trumps);
  const { hand, buried } = view.mine!;
  const played = [...view.tricks.flatMap((x) => x.plays), ...view.trick].map((p) => p.card);
  const lies = !view.picked && ["swapped", "play", "trick"].includes(view.phase) ? [view.upcard] : [];
  const seen = new Set([...hand, ...played, view.upcard, ...(buried ? [buried] : [])]);
  const all = packFor(order.length);
  const gone = new Uint8Array(128).fill(1);
  for (const card of all) gone[code(card)] = 0;
  for (const card of [...played, ...lies, ...(buried ? [buried] : [])]) gone[code(card)] = 1;
  return { view, ids, scores: ids.map((id) => view.players[id].score), toCome: view.most - view.handNo, unseen: all.filter((c) => !seen.has(c)).map(code), gone, dealer: ids.indexOf(view.dealer), up: code(view.upcard), code };
}

/** The mean of what `once` says over a number of imagined deals. */
function mean(tries: number, options: number, once: () => number[]): number[] {
  const sum = new Array<number>(options).fill(0);
  for (let i = 0; i < tries; i++) once().forEach((x, k) => (sum[k] += x));
  return sum.map((x) => x / tries);
}

/** The index of the highest number, the first of equals. */
const bestOf = (numbers: readonly number[]): number => numbers.indexOf(Math.max(...numbers));

/* ------------------------------------------------------------------ */
/* In or out                                                           */
/* ------------------------------------------------------------------ */

/** What a hand does to everybody's points if these places stay in, with these cards. */
function settle(r: Reading, staying: readonly number[], hands: readonly Code[][]): number[] {
  const after = [...r.scores];
  const places = staying.length ? staying : [r.dealer];
  if (places.length === 1) {
    after[places[0]] -= ALONE;
    return after;
  }
  const mine = places.map((p) => [...hands[p]]);
  const d = places.indexOf(r.dealer);
  if (d >= 0) {
    const out = putAway([...mine[d], r.up]);
    if (out !== r.up) mine[d][mine[d].indexOf(out)] = r.up;
  }
  // The first of them from the dealer's left leads.
  const n = r.ids.length;
  const first = [...places].sort((a, b) => ((a - r.dealer - 1 + n) % n) - ((b - r.dealer - 1 + n) % n))[0];
  const taken = playOut(newTable(mine, places.map(() => 0), places.indexOf(first), r.gone.slice()));
  places.forEach((p, i) => (after[p] += changeFor(taken[i])));
  return after;
}

/** How much better it is to be in than to be out. */
function edge(view: View, me: PlayerId, rng: Rng, tries: number): number {
  const r = read(view, me);
  const mine = view.mine!.hand.map(r.code);
  const n = r.ids.length;
  const [stay, drop] = mean(tries, 2, () => {
    const deck = shuffle(r.unseen, rng);
    const hands = r.ids.map((_, p) => (p === 0 ? mine : deck.splice(0, 5)));
    // The dealer has the turned-up card to look forward to.
    const others = hands.flatMap((hand, p) => (p > 0 && wouldStay(p === r.dealer ? [...hand, r.up] : hand, n, rng) ? [p] : []));
    return [worthOf(settle(r, [0, ...others], hands), r.toCome), worthOf(settle(r, others, hands), r.toCome)];
  });
  return stay - drop;
}

/* ------------------------------------------------------------------ */
/* Imagining the other hands                                           */
/* ------------------------------------------------------------------ */

/** What is known about one rival who is in. */
interface Rival {
  place: number;
  cards: number;
  /** Suits they have failed to follow. */
  voids: number[];
  /** What they have played so far. */
  played: Code[];
  /** They took the turned-up card and haven't played it. */
  hasUp: boolean;
}

function rivalsOf(r: Reading): Rival[] {
  const { view } = r;
  const tricks = [...view.tricks.map((x) => x.plays), view.trick];
  return r.ids.flatMap((id, place) => {
    if (!place || !view.players[id].in) return [];
    const played: Code[] = [];
    const voids: number[] = [];
    for (const plays of tricks) {
      const theirs = plays.find((p) => p.seat === id);
      if (!theirs) continue;
      const c = r.code(theirs.card);
      const led = r.code(plays[0].card) >> 5;
      played.push(c);
      if (c >> 5 !== led && !voids.includes(led)) voids.push(led);
    }
    return [{ place, cards: view.players[id].cards, voids, played, hasUp: view.picked && place === r.dealer && !played.includes(r.up) }];
  });
}

/** Cards for all rivals, in a way that fits what they have shown, and mostly in a way they would have stayed in with. */
function imagine(r: Reading, rivals: readonly Rival[], rng: Rng): Code[][] {
  const hands: Code[][] = [];
  const deck = shuffle(r.unseen, rng);
  // Whoever is known to be out of most suits is served first.
  for (const x of [...rivals].sort((a, b) => b.voids.length - a.voids.length)) {
    const need = x.cards - (x.hasUp ? 1 : 0);
    let hand: Code[] = [];
    for (let i = 0; i < PATIENCE; i++) {
      hand = draw(deck, need, x.voids, rng);
      if (r.view.dirty || wouldStay([...hand, ...x.played, ...(x.hasUp ? [r.up] : [])], r.ids.length, rng)) break;
      if (i < PATIENCE - 1) deck.push(...hand.splice(0));
    }
    hands[x.place] = x.hasUp ? [...hand, r.up] : hand;
  }
  return hands;
}

/** Takes `n` cards out of the deck, none of these suits if it can be helped. */
function draw(deck: Code[], n: number, voids: readonly number[], rng: Rng): Code[] {
  const hand: Code[] = [];
  for (let tries = 0; hand.length < n && deck.length; tries++) {
    const i = Math.floor(rng() * deck.length);
    if (tries < 40 && voids.includes(deck[i] >> 5)) continue;
    hand.push(deck[i]);
    deck[i] = deck[deck.length - 1];
    deck.pop();
  }
  return hand;
}

/* ------------------------------------------------------------------ */
/* The turned-up card, and the tricks                                  */
/* ------------------------------------------------------------------ */

/** Everybody who is in, as a table in the head: my hand and the imagined ones, in the order they sit. */
function tableFrom(r: Reading, rivals: readonly Rival[], mine: Code[], hands: readonly Code[][], turn: PlayerId): Table {
  const places = [0, ...rivals.map((x) => x.place)];
  const t = newTable(
    places.map((p) => (p ? hands[p] : [...mine])),
    places.map((p) => r.view.players[r.ids[p]].taken),
    places.indexOf(r.ids.indexOf(turn)),
    r.gone.slice(),
  );
  for (const play of r.view.trick) {
    const c = r.code(play.card);
    const by = places.indexOf(r.ids.indexOf(play.seat));
    if (t.led < 0) t.led = c >> 5;
    if (t.bestBy < 0 || (c >> 5 === t.best >> 5 ? c > t.best : c < 32)) [t.best, t.bestBy] = [c, by];
    t.down++;
  }
  return t;
}

/** How good it is for me if the hand ends like this. */
function worthAfter(r: Reading, rivals: readonly Rival[], taken: readonly number[]): number {
  const after = [...r.scores];
  [0, ...rivals.map((x) => x.place)].forEach((p, i) => (after[p] += changeFor(taken[i])));
  return worthOf(after, r.toCome);
}

function chooseSwap(view: View, me: PlayerId, rng: Rng): Card | null {
  const r = read(view, me);
  const rivals = rivalsOf(r);
  const { hand } = view.mine!;
  const options: (Card | null)[] = [null, ...hand];
  const odds = mean(TRIES.swap, options.length, () => {
    const hands = imagine(r, rivals, rng);
    return options.map((card) => {
      const mine = card ? [...hand.filter((c) => c !== card), view.upcard] : hand;
      const t = tableFrom(r, rivals, mine.map(r.code), hands.map((h) => [...h]), view.leader!);
      t.gone[r.code(card ?? view.upcard)] = 1;
      return worthAfter(r, rivals, playOut(t));
    });
  });
  return options[bestOf(odds)];
}

function chooseCard(view: View, me: PlayerId, rng: Rng): Card {
  const { hand, legal } = view.mine!;
  if (legal!.length === 1) return legal![0];
  const r = read(view, me);
  const rivals = rivalsOf(r);
  // Low cards first, so that a tie is settled by keeping the better card.
  const options = [...legal!].reverse();
  const mine = hand.map(r.code);
  const odds = mean(TRIES.play, options.length, () => {
    const hands = imagine(r, rivals, rng);
    return options.map((card) => {
      const t = tableFrom(r, rivals, mine, hands.map((h) => [...h]), me);
      lay(t, r.code(card));
      return worthAfter(r, rivals, playOut(t));
    });
  });
  return options[bestOf(odds)];
}

/** What the computer would do in this seat, or null if there is nothing to do. */
export function chooseMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const { canChoose, swap, legal } = view.mine ?? {};
  if (view.answered.includes(me)) return null;
  if (canChoose) return { type: "stay", in: edge(view, me, rng, TRIES.stay) > 0 };
  if (swap) return { type: "swap", card: chooseSwap(view, me, rng) };
  return legal ? { type: "play", card: chooseCard(view, me, rng) } : null;
}
