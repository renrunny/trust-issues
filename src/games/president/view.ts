/** What each screen of President sees, put into words so that no screen has to know a rule. */

import { byRank, rankOf, type Card } from "@/cards/cards";
import { by, placesBy, some } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import * as game from "./engine";
import type { HandRecord, State } from "./engine";
import type { Choice, MySwap, MyView, TopView, View } from "./rules";
import { countName, countWord, groupsOf, setName, tooLow, valueOf, whatBeats } from "./sets";

/* ------------------------------------------------------------------ */
/* What everybody sees                                                 */
/* ------------------------------------------------------------------ */

function playersOf(s: State): View["players"] {
  const places = placesBy(game.scoresOf(s));
  return Object.fromEntries(
    s.order.map((id) => {
      const { score, place } = places.find((p) => p.id === id)!;
      const out = s.out.indexOf(id) + 1 || null;
      const title = out ? game.titleFor(out, s.order.length) : game.titleBefore(s, id);
      return [id, { cards: s.hands[id].length, passed: s.passed.includes(id), out, title, score: score!, place }];
    }),
  );
}

function topView(s: State): TopView | null {
  const top = s.pile.at(-1);
  if (!top) return null;
  return { ...top, name: setName(rankOf(top.cards[0]), top.cards.length), needs: whatBeats(top.cards) || null };
}

export const isSwapping = (s: State): boolean => s.phase === "swap" || s.phase === "swapped";

function momentOf(s: State): View["moment"] {
  if (s.phase !== "out") return null;
  return { id: s.turn, out: s.out.length, title: game.titleFor(s.out.length, s.order.length) };
}

/** Who leads the next pile, once that is settled. */
function leadsNext(s: State): PlayerId | null {
  if (s.phase === "swapped" || s.phase === "sweep") return s.turn;
  return s.phase === "out" && game.isSweeping(s) && game.stillIn(s).length > 1 ? game.leaderAfter(s) : null;
}

function summaryLine(hand: HandRecord): string {
  return `${by(hand.ranking[0])} is President. ${by(hand.ranking.at(-1)!)} gets the broom.`;
}

function summaryOf(s: State): View["summary"] {
  const hand = s.sheet.at(-1);
  if (!hand || (s.phase !== "score" && s.phase !== "over")) return null;
  const rows = placesBy(game.scoresOf(s)).map(({ id, score, place }) => {
    const out = hand.ranking.indexOf(id) + 1;
    return { id, out, title: game.titleFor(out, s.order.length), before: game.titleBefore(s, id), points: hand.points[id], total: score!, place };
  });
  return { line: summaryLine(hand), rows, left: hand.left, next: s.handNo < s.length ? game.swapsAfter(hand.ranking) : null };
}

/* ------------------------------------------------------------------ */
/* What only the owner of a hand sees                                  */
/* ------------------------------------------------------------------ */

/** Why these cards of one rank can't go on the pile. */
function whyNot(cards: readonly Card[], top: readonly Card[]): string {
  if (valueOf(cards[0]) <= valueOf(top[0])) return tooLow(cards, top);
  const held = countName(rankOf(cards[0]), cards.length);
  return `You need ${countWord(top.length)} of a kind for this pile, and you only have ${held}.`;
}

/** The cards I may play now, and how many at a time. */
function choicesOf(hand: readonly Card[], top: readonly Card[] | null): Choice[] {
  return groupsOf(top ? game.cardsThatBeat(hand, top) : hand).map(({ rank, cards }) => {
    const counts = top ? [top.length] : cards.map((_, i) => i + 1);
    return { rank, cards, plays: counts.map((count) => ({ count, label: `Play ${countName(rank, count)}` })) };
  });
}

function mySwap(s: State, me: PlayerId): MySwap | null {
  const swap = isSwapping(s) ? s.swaps.find((x) => x.from === me || x.to === me) : undefined;
  if (!swap) return null;
  const { from, to, count, up } = swap;
  const back = swap.back ?? [];
  if (me === to) return { with: from, count, choosing: s.phase === "swap" && !swap.back, gave: back, got: up };
  // What comes back stays a surprise until all the cards have changed hands.
  return { with: to, count, choosing: false, gave: up, got: s.phase === "swapped" ? back : [] };
}

function mineOf(s: State, me: PlayerId): MyView {
  const hand = byRank(s.hands[me], valueOf);
  const swap = mySwap(s, me);
  const view: MyView = { hand, legal: null, blocked: {}, choices: [], mayPass: false, auto: null, swap };
  if (swap?.choosing) return { ...view, legal: hand };
  if (s.phase !== "play" || s.turn !== me) return view;

  const top = game.topOf(s);
  const legal = top ? game.cardsThatBeat(hand, top) : hand;
  const dimmed = groupsOf(hand.filter((c) => !legal.includes(c))).flatMap((g) => g.cards.map((c) => [c, whyNot(g.cards, top!)]));
  return { ...view, legal, blocked: Object.fromEntries(dimmed), choices: choicesOf(hand, top), mayPass: !!top, auto: game.autoMove(s) };
}

/* ------------------------------------------------------------------ */
/* One line for whoever is looking                                     */
/* ------------------------------------------------------------------ */

const cardsWord = (n: number): string => `${countWord(n)} ${n === 1 ? "card" : "cards"}`;

function swapPrompt(s: State, me: PlayerId | null): string {
  const mine = s.swaps.find((x) => x.from === me || x.to === me);
  if (mine && mine.to === me && !mine.back) return `Choose ${cardsWord(mine.count)} to give back to ${by(mine.from)}.`;
  if (mine && mine.from === me) {
    const best = mine.count === 1 ? "best card" : `${countWord(mine.count)} best cards`;
    return `Your ${best} went to ${by(mine.to)}. You get ${countWord(mine.count)} back.`;
  }
  const busy = s.swaps.filter((x) => !x.back).map((x) => by(x.to));
  return `${busy.join(" and ")} ${busy.length === 1 ? "is" : "are"} choosing what to give back.`;
}

function swappedPrompt(s: State, me: PlayerId | null): string {
  const mine = s.swaps.find((x) => x.from === me);
  if (mine) return `${by(mine.to)} gave you ${cardsWord(mine.count)} back.${s.turn === me ? " You lead." : ""}`;
  return `${by(s.turn)} leads.`;
}

/** A pass that plays itself is over in a second, so the reason stays on the phone until somebody plays. */
function passedPrompt(s: State, me: PlayerId, name: string): string {
  const could = game.cardsThatBeat(s.hands[me], game.topOf(s)!).length > 0;
  return `${could ? "You passed." : `Nothing you hold beats ${name}, so you passed.`} ${by(s.turn)} is next.`;
}

/** Somebody has just gone out, and the lead may pass to somebody else. */
function outPrompt(s: State, me: PlayerId | null): string {
  const { id, title } = momentOf(s)!;
  const news = id === me ? `You are out: ${title}.` : `${by(id)} is out: ${title}.`;
  const leader = leadsNext(s);
  if (!leader) return news;
  return leader === me ? `${news} You lead next.` : `${news} ${by(leader)} leads next.`;
}

function playPrompt(s: State, me: PlayerId | null): string {
  const top = topView(s);
  if (me && s.passed.includes(me)) return passedPrompt(s, me, top!.name);
  if (s.turn !== me) return top ? `${by(s.turn)} is next, to beat ${top.name}.` : `${by(s.turn)} leads.`;
  if (!top) return game.autoMove(s) ? "Your last card plays itself." : "You lead. Play one card, or more of the same rank.";
  return game.autoMove(s) ? `Nothing you hold beats ${top.name}. You pass.` : `Beat ${top.name}, or pass.`;
}

/** The pile belongs to the last to play, but the lead moves on if they have gone out. */
function sweepPrompt(s: State, me: PlayerId | null): string {
  if (s.turn !== me) return `${by(s.turn)} leads the next pile.`;
  const last = s.pile.at(-1)!.seat;
  return last === me ? "The pile is yours. You lead the next one." : `${by(last)} is out, so you lead the next pile.`;
}

function scorePrompt(s: State, me: PlayerId | null): string {
  const { line, rows } = summaryOf(s)!;
  const row = rows.find((r) => r.id === me);
  if (!row) return line;
  return `You are ${row.title}. ${row.points ? `That is ${some(row.points, "point")}.` : "No points this time."}`;
}

function promptFor(s: State, me: PlayerId | null): string {
  switch (s.phase) {
    case "deal":
      return s.dealer === me ? "You are dealing." : `${by(s.dealer)} is dealing.`;
    case "swap":
      return swapPrompt(s, me);
    case "swapped":
      return swappedPrompt(s, me);
    case "play":
      return playPrompt(s, me);
    case "out":
      return outPrompt(s, me);
    case "sweep":
      return sweepPrompt(s, me);
    default:
      return scorePrompt(s, me);
  }
}

export function viewFor(s: State, me: PlayerId | null): View {
  return {
    phase: s.phase,
    handNo: s.handNo,
    hands: s.length,
    prompt: promptFor(s, me),
    dealer: s.dealer,
    turn: s.phase === "play" ? s.turn : null,
    leads: leadsNext(s),
    players: playersOf(s),
    pile: s.pile,
    top: topView(s),
    sweeping: game.isSweeping(s),
    gone: byRank(s.gone, valueOf),
    swaps: isSwapping(s) ? s.swaps.map(({ from, to, count, back }) => ({ from, to, count, done: !!back })) : [],
    moment: momentOf(s),
    summary: summaryOf(s),
    sheet: s.sheet,
    news: s.news,
    ...(me && s.hands[me] ? { mine: mineOf(s, me) } : {}),
  };
}
