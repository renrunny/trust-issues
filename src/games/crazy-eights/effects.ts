/** Crazy Eights: putting a card down, and what it does to everybody. One small function for each house rule. */

import { cardName, isRed, rankOf, SUIT_NAMES, suitOf, without, type Card, type Suit } from "@/cards/cards";
import { by, some, turnClock } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { again, begin, countDown, finish, PENALTY, receive, report, take } from "./engine";
import type { RuleId } from "./rules-list";
import { beside, isEight, leftOf, ruleOf, wanted, type Choice, type Happening, type Moved, type State } from "./state";

/** What came of a card, or of a choice. */
interface Outcome extends Pick<Happening, "effect" | "target" | "moved" | "shuffled"> {
  /** The rest of the line that says what happened. */
  words: string;
  /** Whose turn it is after this. Left out: the next player's. */
  next?: PlayerId;
  /** Somebody has to choose before the game goes on. */
  ask?: Choice;
}

type Effect = (s: State, me: PlayerId, table: Table) => Outcome;

const NOTHING: Outcome = { words: "" };

const ask = (rule: Choice["rule"], who: PlayerId[], words: string, cards: Choice["cards"] = {}): Outcome => ({ words, effect: "ask", ask: { rule, who, cards } });

/** What each rule does once its card is on the pile. */
const EFFECTS: Record<RuleId, Effect> = {
  twos(s, me) {
    s.pending += PENALTY;
    const target = beside(s, me);
    return { words: ` ${by(target)} has to answer with a two or take ${some(s.pending, "card")}.`, effect: "twos", target };
  },

  threes(s, me, table) {
    // Whoever is next draws first, in case there isn't enough for everybody.
    const drew: PlayerId[] = [];
    let shuffled = false;
    for (let id = beside(s, me); id !== me; id = beside(s, id)) {
      const taken = take(s, id, 1, { how: "made", from: me }, table);
      if (taken.got.length) drew.push(id);
      shuffled ||= taken.shuffled;
    }
    const all = drew.length === s.order.length - 1;
    const words = all ? " Everybody else draws a card." : ` There are only enough cards for ${drew.map(by).join(" and ")} to draw one.`;
    return { words: `${words}${again(shuffled)}`, effect: "draw", moved: drew.map((id) => ({ from: "stock", to: id, cards: 1 })), shuffled };
  },

  fours: (_s, me) => ({ words: ` ${by(me)} goes again.`, effect: "again", next: me }),

  fives: (_s, me) => ask("fives", [me], ` ${by(me)} chooses who draws a card.`),

  sixes(s, me) {
    const to = by(leftOf(s, me));
    // With only one card left there is nothing to choose.
    if (s.hands[me].length === 1) return { ...give(s, me, s.hands[me][0]), words: ` The last one goes to ${to}.` };
    return ask("sixes", [me], ` ${by(me)} chooses a card for ${to}.`);
  },

  sevens: (_s, me) => ask("sevens", [me], ` ${by(me)} may swap hands with somebody.`),

  nines: (s) => ({ words: ` Only ${wanted(s)} will do now.`, effect: "strict" }),

  tens(s) {
    // Whoever has only one card has nothing to choose either.
    const cards = Object.fromEntries(s.order.filter((id) => s.hands[id].length === 1).map((id) => [id, s.hands[id][0]]));
    if (s.order.every((id) => cards[id])) return { ...passOn(s, cards), words: " Everybody passes on the only card they have." };
    return ask("tens", [...s.order], " Everybody chooses a card for the next player.", cards);
  },

  jacks(s) {
    // It only changes where a jack fits. The table gets a word of explanation when nothing but the colour
    // did. After an eight it can't be said any more, because the suit that was named is forgotten by now.
    const [before, jack] = s.pile.slice(-2);
    if (suitOf(before) === suitOf(jack) || "J8".includes(rankOf(before))) return NOTHING;
    const colour = isRed(jack) ? "red" : "black";
    return { words: ` A ${colour} jack goes on anything ${colour}.` };
  },

  queens(s, me) {
    const target = beside(s, me);
    const next = beside(s, target);
    return { words: ` ${by(target)} is skipped${next === me ? ` and ${by(me)} goes again` : ""}.`, effect: "skip", target, next };
  },

  kings(s) {
    const most = Math.max(...s.order.map((id) => s.hands[id].length));
    const [who, ...tied] = s.order.filter((id) => s.hands[id].length === most);
    if (tied.length) return { words: " It's a tie for the most cards, so nobody gets rid of one." };
    return ask("kings", [who], ` ${by(who)} holds the most cards and gets rid of one.`);
  },

  aces(s, me, table) {
    // With two at the table there is no other way round.
    if (s.order.length === 2) return EFFECTS.queens(s, me, table);
    s.direction = s.direction === 1 ? -1 : 1;
    const target = beside(s, me);
    return { words: ` Everything goes the other way round, and ${by(target)} is next.`, effect: "turn", target };
  },
};

/** What the card on the pile does. */
function effectOf(s: State, me: PlayerId, card: Card, table: Table): Outcome {
  if (isEight(card)) return { words: ` Now it has to be ${SUIT_NAMES[s.suit]}.`, effect: "suit" };
  const rule = ruleOf(s, card);
  return rule ? EFFECTS[rule](s, me, table) : NOTHING;
}

/**
 * Where every card and every choice ends up.
 *
 * This is the one place that says when a hand is won: whoever has no cards left has won on the spot,
 * however the last one left them. If they played it, what the card would have done no longer matters.
 * If they gave it away, because of a six, that counts just the same.
 */
function goOn(s: State, { ask, next }: Outcome, table: Table): State {
  const out = s.order.find((id) => !s.hands[id].length);
  if (out) return finish(s, out, table);
  s.choice = ask ?? null;
  if (!ask) return begin(s, next ?? beside(s, s.turn), table);
  s.phase = "choice";
  s.moment++;
  turnClock(table);
  return s;
}

/** Takes a card out of somebody's hand, because of a move of their own. What they picked up before that is old news. */
function part(s: State, me: PlayerId, card: Card): void {
  s.hands[me] = without(s.hands[me], [card]);
  s.arrived[me] = [];
}

/**
 * Puts a card down, does what it says, and goes on. `suit` is the one named with an eight. `aloud`:
 * they say "Last card!" with it. The caller has checked that all of this is allowed.
 */
export function play(s: State, me: PlayerId, card: Card, how: { suit?: Suit; aloud?: boolean }, table: Table): State {
  part(s, me, card);
  s.pile.push(card);
  s.suit = how.suit ?? suitOf(card);
  s.slip = null;
  s.drawn = null;

  const does = s.hands[me].length ? effectOf(s, me, card, table) : NOTHING;
  const { effect, target, shuffled } = does;
  const moved: Moved[] = [{ from: me, to: "pile", cards: 1 }, ...(does.moved ?? [])];
  const ending = countDown(s, me, !!how.aloud);
  const sound = !s.hands[me].length ? "big" : how.aloud ? "knock" : effect ? "reveal" : "card";
  // All in one line, because the TV shows only the newest one large.
  report(s, { kind: "play", who: me, card, moved, effect, target, shuffled }, `${by(me)} plays the ${cardName(card)}${ending}${does.words}`, sound);
  return goOn(s, does, table);
}

/* ------------------------------------------------------------------ */
/* Choices                                                             */
/* ------------------------------------------------------------------ */

/** Whoever played a five or a seven has chosen somebody, or keeps their own hand (null). */
export function choosePlayer(s: State, me: PlayerId, target: PlayerId | null, aloud: boolean, table: Table): State {
  if (!target) report(s, { kind: "choice", who: me, effect: "keep" }, `${by(me)} looks round the table and keeps their own hand.`);
  else if (s.choice!.rule === "sevens") swap(s, me, target, aloud);
  else pointAt(s, me, target, table);
  return goOn(s, NOTHING, table);
}

function pointAt(s: State, me: PlayerId, target: PlayerId, table: Table): void {
  const { got, shuffled } = take(s, target, 1, { how: "made", from: me }, table);
  const moved: Moved[] = [{ from: "stock", to: target, cards: got.length }];
  const words = got.length ? "who draws a card" : "but there is nothing left to draw";
  report(s, { kind: "choice", who: me, effect: "draw", target, moved, shuffled }, `${by(me)} points at ${by(target)}, ${words}.${again(shuffled)}`, "draw");
}

function swap(s: State, me: PlayerId, target: PlayerId, aloud: boolean): void {
  const mine = s.hands[me];
  const theirs = s.hands[target];
  const moved: Moved[] = [
    { from: me, to: target, cards: mine.length },
    { from: target, to: me, cards: theirs.length },
  ];
  for (const id of [me, target]) {
    s.hands[id] = [];
    // Whatever they had picked up before is somebody else's now.
    s.arrived[id] = [];
  }
  receive(s, me, { cards: theirs, how: "swap", from: target });
  receive(s, target, { cards: mine, how: "swap", from: me });
  // "Last card!" is only heard from somebody who has just taken a single card.
  const heard = aloud && theirs.length === 1;
  report(s, { kind: "choice", who: me, effect: "swap", target, moved }, `${by(me)} swaps hands with ${by(target)}${countDown(s, me, heard)}`, heard ? "knock" : "reveal");
}

/** Somebody has chosen the card they part with, because of a six, a ten or a king. */
export function chooseCard(s: State, me: PlayerId, card: Card, aloud: boolean, table: Table): State {
  const { rule, who, cards } = s.choice!;
  if (rule === "tens") {
    cards[me] = card;
    // One answer doesn't close the question for the others, so this is still the same moment.
    if (!who.every((id) => cards[id])) return s;
    const { effect, moved } = passOn(s, cards);
    report(s, { kind: "choice", who: s.turn, effect, moved }, "Everybody passes a card to the next player.", "card");
    return goOn(s, NOTHING, table);
  }
  const { effect, target, moved } = rule === "sixes" ? give(s, me, card) : tidy(s, me, card);
  const words = rule === "sixes" ? `gives ${by(target!)} a card` : "slips a card under the pile";
  report(s, { kind: "choice", who: me, effect, target, moved }, `${by(me)} ${words}${countDown(s, me, aloud)}`, aloud ? "knock" : "card");
  return goOn(s, NOTHING, table);
}

/** A six: one card to the left. */
function give(s: State, me: PlayerId, card: Card): Omit<Outcome, "words"> {
  const target = leftOf(s, me);
  part(s, me, card);
  receive(s, target, { cards: [card], how: "gift", from: me });
  return { effect: "give", target, moved: [{ from: me, to: target, cards: 1 }] };
}

/** A king: one card under the pile, where nobody sees which one it was. */
function tidy(s: State, me: PlayerId, card: Card): Omit<Outcome, "words"> {
  part(s, me, card);
  s.under.push(card);
  return { effect: "tidy", target: me, moved: [{ from: me, to: "under", cards: 1 }] };
}

/** A ten: everybody's card goes on at once. All of them leave before the first one arrives, so nobody runs out on the way. */
function passOn(s: State, cards: Readonly<Record<PlayerId, Card>>): Omit<Outcome, "words"> {
  for (const id of s.order) part(s, id, cards[id]);
  for (const id of s.order) receive(s, beside(s, id), { cards: [cards[id]], how: "gift", from: id });
  return { effect: "pass", moved: s.order.map((id) => ({ from: id, to: beside(s, id), cards: 1 })) };
}
