/** What the dealer says, and the one line over my cards. Nothing in here is a secret that isn't mine. */

import type { Mood } from "@/hub/kit";
import type { HandView, View } from "./rules";

const CALLS = ["Good evening!", "Feeling lucky?", "Who dares?", "Money on the table.", "I have all night.", "Again?"];

/** The dealer speaks: in a few words, because the news has the facts and the numbers lie beside the cards. */
export function dealerSays(view: View): string | null {
  const { dealer, players } = view;
  switch (view.phase) {
    case "bet":
      if (view.lent.length) return "I want that back.";
      return view.last ? "Be brave." : CALLS[(view.round - 1) % CALLS.length];
    case "show":
      return "My turn.";
    case "dealer":
      if (dealer.blackjack) return "Nothing personal.";
      if (dealer.bust) return "Oh no. Too many!";
      if (dealer.draws) return dealer.cards.length > 3 ? "And another one!" : dealer.total > 11 ? "I have to draw." : "One more card.";
      return dealer.total >= 17 ? "I have to stop here." : "I needn\u2019t even draw.";
    case "pay": {
      const changes = Object.values(players).map((p) => p.change ?? 0);
      const many = changes.length > 1;
      if (changes.every((n) => n > 0)) return many ? "I need a new job." : "Well played.";
      if (changes.every((n) => n < 0)) return many ? "Thanks, everybody!" : "Thank you very much.";
      return dealer.bust ? "Take it. Quickly." : "A pleasure.";
    }
    default:
      return null;
  }
}

export function dealerMood(view: View): Mood {
  const { dealer, players } = view;
  if (view.phase === "bet") return view.lent.length ? "sly" : "happy";
  if (view.phase === "dealer") return dealer.bust ? "shock" : dealer.blackjack ? "sly" : dealer.draws ? "think" : dealer.total > 18 ? "happy" : "deadpan";
  if (view.phase === "pay") {
    const changes = Object.values(players).map((p) => p.change ?? 0);
    return changes.every((n) => n > 0) ? "sad" : changes.every((n) => n < 0) ? "win" : dealer.bust ? "sad" : "idle";
  }
  return "idle";
}

/** How my hands are doing while the dealer is still at it. */
function soFar(hands: readonly HandView[], drawing: boolean): string {
  const live = hands.filter((h) => !h.bust);
  if (!live.length) return "Over 21. Your bet is gone.";
  if (hands.every((h) => h.blackjack)) return hands[0].outcome === "push" ? "Two blackjacks. A draw!" : "Nothing beats your blackjack.";
  const ahead = live.filter((h) => h.outcome === "win").length;
  const behind = live.filter((h) => h.outcome === "lose").length;
  const now = drawing ? ", for now" : "";
  if (ahead && behind) return `One is ahead, one behind${now}.`;
  if (ahead) return drawing ? "You are ahead, for now." : "You win!";
  if (behind) return drawing ? "You are behind, for now." : "The dealer beats you.";
  return `A draw${now}.`;
}

/** What decided it, for whoever has never played. How much it was stands beside the cards. */
function whyPaid(view: View, prompt: string): string {
  const { dealer } = view;
  const [hand, second] = view.mine!.hands;
  const { outcome, total, change } = hand;
  // Two hands can end in two ways, and a free bet that is lost costs nothing.
  if (second || (change === 0 && outcome !== "push")) return prompt;
  switch (outcome) {
    case "blackjack":
      return "Blackjack! That pays extra.";
    case "bust":
      return "Over 21. Your bet is gone.";
    case "win":
      return dealer.bust ? "The dealer is over 21. You win!" : `Your ${total} beats ${dealer.total}.`;
    case "push":
      return `${hand.blackjack ? "Two blackjacks" : `${total} and ${total}`}. Your bet comes back.`;
    default:
      return dealer.blackjack ? (hand.doubled ? "A blackjack. Half of it comes back." : "Nothing beats a blackjack.") : `Your ${total} loses to ${dealer.total}.`;
  }
}

/** One thing worth knowing while the cards go round, for the first few rounds. */
const TIPS = [
  "As close to 21 as you can. Over 21 and your bet is gone.",
  "Kings, queens and jacks count 10. An ace is 1 or 11.",
  "Double: twice the bet, and exactly one more card.",
  "A pair can be split into two hands, each with a bet of its own.",
  "If the dealer goes over 21, everybody who is still in wins.",
];
export const tipFor = (round: number): string | null => TIPS[round - 1] ?? null;

/** The line over my cards. While they are a secret it says nothing about them. `late`: who we are waiting for. */
export function askFor(view: View, prompt: string, late: string): string {
  const mine = view.mine!;
  switch (view.phase) {
    case "bet":
      return mine.bets && mine.bet === null ? (view.last ? "The last round. How much?" : "How much do you bet?") : mine.bets ? `${late}.` : prompt;
    case "deal":
      return "The cards are going round.";
    case "play":
      return mine.active === null ? `${late}.` : "Another card, or stop?";
    case "show":
      return "Now the dealer.";
    case "dealer":
      return soFar(mine.hands, view.dealer.draws);
    case "pay":
      return whyPaid(view, prompt);
    default:
      return prompt;
  }
}

/** What a bet brings if it wins, and with a blackjack. */
export const wouldWin = (bet: number): { win: number; blackjack: number } => ({ win: bet, blackjack: Math.ceil(bet * 1.5) });

/** How likely one more card is too many. */
export const riskWords = (risk: number): string => (risk === 0 ? "can\u2019t go over 21" : `${Math.round(risk * 100)}% goes over 21`);
