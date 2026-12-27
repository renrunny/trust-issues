/** Blackjack: what each screen may see, worked out and put into words. */

import { rankName, rankOf, type Card } from "@/cards/cards";
import { placesBy, some, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import * as game from "./engine";
import type { Act, Hand, State } from "./engine";
import { countOf, countText, dealerDraws, isBust, isNatural, MOST, riskOf, type Outcome } from "./hands";

/** One hand, as whoever may see it sees it. */
export interface HandView {
  cards: Card[];
  /** What it counts, an ace as 11 wherever that fits. */
  total: number;
  /** An ace counts 11, so the next card can't be too many. */
  soft: boolean;
  /** "17", "21", "blackjack", "24, too many", and "7 or 17" with an ace that can still be both. */
  text: string;
  /** Chips on this hand, doubled ones included. */
  stake: number;
  /** Twice the bet, and one last card. */
  doubled: boolean;
  /** Over 21. The stake is gone, whatever the dealer does. */
  bust: boolean;
  /** 21 with the first two cards. Never on a split hand. */
  blackjack: boolean;
  /** Its owner has finished it. */
  done: boolean;
  /**
   * How it stands against the dealer: null until the dealer's second card is
   * turned over, except for "bust". While the dealer still has to draw this is
   * only how things stand now, so a "lose" can turn into a "win" and back. In
   * the phase "pay" it is final.
   */
  outcome: Outcome | null;
  /**
   * What `outcome` pays: chips won, or lost if below 0. Null as long as
   * `outcome` is. Losing a free bet costs 0. A dealer's blackjack only takes
   * the first bet, so then a doubled hand loses half of its stake, and the
   * second hand of a split pair 0.
   */
  change: number | null;
}

/** What everybody can see of one player. */
export interface PlayerView {
  /** Chips when the round began, and from payday on with what they won or lost. What they stake comes off only then. */
  chips: number;
  /** What the house has lent them so far: 0, 50 or 100. */
  lent: number;
  /** Chips less loans. This is what counts in the end, and the running points of the hub. */
  net: number;
  /** Place by `net`, 1 for the lead. Equal ones share it. */
  place: number;
  /** While everybody answers at once: they have bet, or played their hand. What it was, nobody knows yet. */
  done: boolean;
  /** Their bet. Null until everybody has bet, on their own phone too (see `mine.bet`). */
  bet: number | null;
  /** They have no chips and no more credit: they bet 5 that cost nothing, for the honour. */
  honour: boolean;
  /** Their cards: one hand, or two after a split. Null until everybody has played. */
  hands: HandView[] | null;
  /** What this round brought them. Null before payday. */
  change: number | null;
}

/** What may be done with a hand, and why not. */
export type Choices = Record<Act, { can: boolean; why: string | null }>;

/**
 * What only the owner is told. All of it is secret, also the words, so it
 * belongs where a phone that lies face down hides it.
 */
export interface MyView {
  /** One line about my cards while everybody plays, for next to them: "You have 13.", "You have 5 or 15.", "Blackjack!" Null in all other phases. */
  note: string | null;
  /** What I may bet now: 5, 10, 25, 50, and last everything I have. Null when I can't bet. I may think again until everybody has bet. */
  bets: { amount: number; all: boolean }[] | null;
  /** What I have bet in this round, or null. */
  bet: number | null;
  /** My chips that aren't on a hand. From payday on that is all of them. */
  free: number;
  /** My cards: none while everybody bets, two hands after a split. */
  hands: HandView[];
  /** Which of my hands I am playing, 0 or 1. Null when I am done, or can't play yet. */
  active: number | null;
  /** What I may do with that hand. Null when `active` is. With a blackjack only "stand" is left, which is a tap for the joy of it. */
  can: Choices | null;
  /** How often one more card would be too many, from 0 to 1. Null when `active` is. */
  risk: number | null;
  /** How many moves I have made in this round. Goes along with every move, so that a double tap doesn't take two cards. */
  act: number;
}

export interface View {
  /**
   * "bet": everybody bets at once, in secret. "deal": the bets are open and
   * the cards go round. "play": everybody plays their own hand at once, in
   * secret. "show": all hands are open. "dealer": the dealer has just turned
   * the second card over, or taken another one; every card is a step of its
   * own. "pay": everybody is paid; after the last round this is also the final
   * score. "over": the same, and the match is finished.
   */
  phase: State["phase"];
  /** The round being played, from 1. */
  round: number;
  rounds: number;
  /** This is the last round, so what isn't won now isn't won at all. */
  last: boolean;
  /** One line about what is going on, written to whoever is looking. It gives no bet and no hand away that isn't open. Ids in braces are names, as in the news. */
  prompt: string;
  /** Who has been lent 50 chips at the start of this round. */
  lent: PlayerId[];
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** All the chips staked in this round. Null until all bets are open, and while doubles are still a secret it doesn't count them. */
  staked: number | null;
  dealer: {
    /** Which of the cast is dealing, the same for the whole match and nobody at the table: an index for <Character>. */
    character: number;
    /** The dealer's cards from left to right; null is the one lying face down. Empty while everybody bets. */
    cards: (Card | null)[];
    /** What the open cards count. 0 while there are none. */
    total: number;
    /** "9", "6 or 16" while an ace can still be both, "17", "blackjack", "24, too many". Empty while there are no cards. */
    text: string;
    /** The dealer has to take another card, and it comes with the next step. */
    draws: boolean;
    /** Over 21: everybody still in wins. */
    bust: boolean;
    /** 21 with two cards, which beats everything but a blackjack. */
    blackjack: boolean;
  };
  /** Everybody's change in every finished round, oldest first: for a line that goes up and down. */
  sheet: Record<PlayerId, number>[];
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* Hands                                                               */
/* ------------------------------------------------------------------ */

/** `open`: another card may still come. */
function textOf(cards: readonly Card[], blackjack: boolean, open: boolean): string {
  if (blackjack) return "blackjack";
  return isBust(cards) ? `${countOf(cards).total}, too many` : countText(cards, open);
}

function handView(s: State, id: PlayerId, hand: Hand, at: number): HandView {
  const blackjack = game.hasBlackjack(s.hands[id]);
  const bust = isBust(hand.cards);
  const now = s.dealer.turned || bust ? game.settle(s, id).hands[at] : null;
  return {
    cards: hand.cards,
    ...countOf(hand.cards),
    text: textOf(hand.cards, blackjack, hand.done === null),
    stake: hand.stake,
    doubled: hand.doubled,
    bust,
    blackjack,
    done: hand.done !== null,
    outcome: now && now.outcome,
    change: now && now.change,
  };
}

/** Everybody has played, so there are no more secrets but the dealer's. */
const isOpen = (s: State): boolean => ["show", "dealer", "pay", "over"].includes(s.phase);

/* ------------------------------------------------------------------ */
/* What may be done                                                    */
/* ------------------------------------------------------------------ */

/** Why somebody can't do this with the hand they are playing. Null if they can. */
export function whyNot(s: State, me: PlayerId, what: Act): string | null {
  const hands = s.hands[me];
  const { cards, stake } = hands[game.activeHand(s, me)];
  if (what === "stand") return null;
  if (game.hasBlackjack(hands)) return "You have a blackjack. It doesn't get any better.";
  if (what === "hit") return null;
  if (what === "split") {
    if (hands.length > 1) return "You can only split once.";
    if (cards.length !== 2 || rankOf(cards[0]) !== rankOf(cards[1])) return "Only a pair can be split, before you take a card.";
  } else if (cards.length !== 2) return "You can only double before you take a card.";
  if (s.honour.includes(me)) return `The house gives you one free bet, and no second one to ${what}.`;
  const short = stake - game.freeChips(s, me);
  return short > 0 ? `You need ${some(stake, "more chip")} to ${what}, and you have ${stake - short || "none"} left.` : null;
}

function choicesOf(s: State, me: PlayerId): Choices {
  const about = (what: Act) => {
    const why = whyNot(s, me, what);
    return { can: why === null, why };
  };
  return { hit: about("hit"), stand: about("stand"), double: about("double"), split: about("split") };
}

/* ------------------------------------------------------------------ */
/* One line about what is going on                                     */
/* ------------------------------------------------------------------ */

function promptFor(s: State, me: PlayerId | null): string {
  const player = me !== null && s.order.includes(me) ? me : null;
  switch (s.phase) {
    case "bet":
      return betPrompt(s, player);
    case "deal":
      return player ? `Your bet: ${s.bets[player]}. The cards are going round.` : "The cards are going round.";
    case "play":
      return playPrompt(s, player);
    case "show":
      return s.order.length === 1 ? "Now the dealer." : "All hands are open. Now the dealer.";
    case "dealer":
      return dealerPrompt(s, player);
    default:
      return payPrompt(s, player);
  }
}

function stillThinking(s: State): string {
  const late = game.undecided(s);
  return late.length === 1 ? `Only {${late[0]}} is still ${s.phase === "bet" ? "thinking" : "playing"}.` : `${late.length} people are still ${s.phase === "bet" ? "thinking" : "playing"}.`;
}

function betPrompt(s: State, me: PlayerId | null): string {
  if (!me) return "Everybody bets at the same time.";
  if (s.honour.includes(me)) return "You are playing for the honour: 5 chips from the house.";
  if (s.bets[me] === undefined) return s.round === s.rounds ? "The last round. How much do you bet?" : "How much do you bet?";
  if (game.betsFor(s, me).length === 1) return `Your last ${s.chips[me] === 1 ? "chip goes" : `${s.chips[me]} chips go`} in.`;
  return "Your bet is in. You can change it until everybody has bet.";
}

function playPrompt(s: State, me: PlayerId | null): string {
  if (!me) return "Everybody is playing their own hand.";
  if (game.activeHand(s, me) < 0) return `You are done. ${stillThinking(s)}`;
  return `The dealer shows ${rankWord(s.dealer.cards[0])}. What do you do?`;
}

/** What the prompt keeps quiet about. */
function noteFor(s: State, me: PlayerId): string | null {
  if (s.phase !== "play") return null;
  const hands = s.hands[me];
  const at = game.activeHand(s, me);
  if (game.hasBlackjack(hands)) return at < 0 ? "Blackjack! Not a word to anybody." : "Blackjack!";
  if (hands.length > 1) return at < 0 ? "Both hands are done." : `${at ? "Second" : "First"} hand: you have ${countText(hands[at].cards, true)}.`;
  const [{ cards, done }] = hands;
  return isBust(cards) ? `${countOf(cards).total} is too many.` : `You have ${countText(cards, done === null)}.`;
}

function rankWord(card: Card): string {
  const rank = rankName(rankOf(card));
  return `${/^[ae]/.test(rank) ? "an" : "a"} ${rank}`;
}

function dealerPrompt(s: State, me: PlayerId | null): string {
  const { cards } = s.dealer;
  const { total } = countOf(cards);
  if (isNatural(cards)) {
    if (me && game.hasBlackjack(s.hands[me])) return "Two blackjacks. Your bet comes back.";
    return `The dealer has a blackjack.${me && game.stakeOf(s, me) > s.bets[me] ? " It only takes your first bet." : ""}`;
  }
  if (total > MOST) return `The dealer has ${total}, too many!`;
  if (game.mustDraw(s)) return `The dealer has ${game.dealerText(s)}, and has to take a card.`;
  return dealerDraws(cards) ? `The dealer has ${game.dealerText(s)}, and needn't take a card.` : `The dealer stops at ${total}.`;
}

/** "You win 25 chips." Written to whoever looks, because by now everybody only wants to know about themselves. */
function payPrompt(s: State, me: PlayerId | null): string {
  if (!me) return s.round === s.rounds ? "The last round has been paid." : `Round ${s.round} has been paid.`;
  const { change, hands } = s.paid![me];
  if (change > 0) return `You win ${some(change, "chip")}.`;
  if (change < 0) return `You lose ${some(-change, "chip")}.`;
  if (hands.every((hand) => hand.outcome === "push")) return "A draw. Your bet comes back.";
  return s.honour.includes(me) ? "Lost, but it was the house's money." : "One won, one lost. You are even.";
}

/* ------------------------------------------------------------------ */
/* The whole of it                                                     */
/* ------------------------------------------------------------------ */

function mineOf(s: State, me: PlayerId): MyView {
  const hands = s.hands[me] ?? [];
  const at = s.phase === "play" ? game.activeHand(s, me) : -1;
  const betting = s.phase === "bet" && game.betsFor(s, me).length > 1;
  return {
    note: noteFor(s, me),
    bets: betting ? game.betsFor(s, me).map((amount) => ({ amount, all: amount === s.chips[me] })) : null,
    bet: s.bets[me] ?? null,
    free: game.freeChips(s, me),
    hands: hands.map((hand, i) => handView(s, me, hand, i)),
    active: at < 0 ? null : at,
    can: at < 0 ? null : choicesOf(s, me),
    risk: at < 0 ? null : riskOf(hands[at].cards),
    act: s.acts[me],
  };
}

function playersOf(s: State): View["players"] {
  const places = placesBy(game.netsOf(s));
  const late = game.undecided(s);
  const asking = s.phase === "bet" || s.phase === "play";
  return Object.fromEntries(
    s.order.map((id): [PlayerId, PlayerView] => [
      id,
      {
        chips: s.chips[id],
        lent: s.loans[id] * game.LOAN,
        net: game.netOf(s, id),
        place: places.find((p) => p.id === id)!.place,
        done: asking && !late.includes(id),
        bet: s.phase === "bet" ? null : s.bets[id],
        honour: s.honour.includes(id),
        hands: isOpen(s) ? s.hands[id].map((hand, i) => handView(s, id, hand, i)) : null,
        change: s.paid?.[id].change ?? null,
      },
    ]),
  );
}

function dealerOf(s: State): View["dealer"] {
  const open = game.openCards(s);
  const natural = s.dealer.turned && isNatural(open);
  return {
    character: s.character,
    cards: s.dealer.cards.length ? [...open, ...(s.dealer.turned ? [] : [null])] : [],
    total: countOf(open).total,
    text: !open.length ? "" : natural ? "blackjack" : isBust(open) ? `${countOf(open).total}, too many` : game.dealerText(s),
    draws: s.phase === "dealer" && game.mustDraw(s),
    bust: isBust(open),
    blackjack: natural,
  };
}

/** `me` is null for what every phone is sent, and for everybody who only watches. */
export function viewFor(s: State, me: PlayerId | null): View {
  const staked = (id: PlayerId) => (isOpen(s) ? game.stakeOf(s, id) : s.bets[id]);
  return {
    phase: s.phase,
    round: s.round,
    rounds: s.rounds,
    last: s.round === s.rounds,
    prompt: promptFor(s, me),
    lent: s.lent,
    players: playersOf(s),
    staked: s.phase === "bet" ? null : s.order.reduce((sum, id) => sum + staked(id), 0),
    dealer: dealerOf(s),
    sheet: s.sheet,
    news: s.news,
    ...(me && s.order.includes(me) ? { mine: mineOf(s, me) } : {}),
  };
}
