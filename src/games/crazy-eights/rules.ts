/**
 * Crazy Eights: which moves are allowed. What they do is in engine.ts and effects.ts, what the screens
 * see is in view.ts, and the house rules are listed in rules-list.ts.
 */

import { z } from "zod";
import { SUITS, type Card, type Suit } from "@/cards/cards";
import { by, placesBy, some, winnersOf, wins } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Table } from "@/hub/contract";
import { chooseMove, decide } from "./bot";
import { chooseCard, choosePlayer, play } from "./effects";
import { addRule, catchOut, deal, draw, offerRules, open, pass, playsItself, release, shout, show } from "./engine";
import { HOUSE_RULES, type RuleId } from "./rules-list";
import { canDraw, canPass, canShout, choosable, drawable, givable, isEight, playable, playing, waitingFor, type State } from "./state";
import { handOver, view, whyNot, type View } from "./view";

export type { Happening, State } from "./state";
export type { View } from "./view";

export type Move =
  /** `suit` is the one named with an eight. `shout` says "Last card!" together with the card. */
  | { type: "play"; card: Card; suit?: Suit; shout?: boolean }
  /** Draw one, or take what the twos have piled up. */
  | { type: "draw" }
  /** Keep the card just drawn, or give up the turn because there is nothing to draw. */
  | { type: "pass" }
  /** Whom a five or a seven is for. Null: I keep my own hand. */
  | { type: "choose"; player: PlayerId | null; shout?: boolean }
  /** The card I part with, because of a six, a ten or a king. */
  | { type: "give"; card: Card; shout?: boolean }
  /** The rule I add, after winning a hand. */
  | { type: "rule"; rule: RuleId }
  /** "Last card!" on its own: just before the move, or in a hurry after it. */
  | { type: "shout" }
  /** The one move that anybody may make at any time. */
  | { type: "catch"; target: PlayerId };

type Sent<T extends Move["type"]> = Extract<Move, { type: T }>;

const card = z.string().max(3);
const player = z.string().max(20);
const aloud = z.boolean().optional();

const moves = z.discriminatedUnion("type", [
  z.object({ type: z.literal("play"), card, suit: z.enum(SUITS).optional(), shout: aloud }),
  z.object({ type: z.literal("draw") }),
  z.object({ type: z.literal("pass") }),
  z.object({ type: z.literal("choose"), player: player.nullable(), shout: aloud }),
  z.object({ type: z.literal("give"), card, shout: aloud }),
  z.object({ type: z.literal("rule"), rule: z.enum(HOUSE_RULES.map((r) => r.id)) }),
  z.object({ type: z.literal("shout") }),
  z.object({ type: z.literal("catch"), target: player }),
]);

/* ------------------------------------------------------------------ */
/* On their turn                                                       */
/* ------------------------------------------------------------------ */

const NOT_YOURS = "You don't have that card.";
const NOTHING_LEFT = "There is nothing left to draw. Play a card.";

function tryPlay(s: State, me: PlayerId, move: Sent<"play">, table: Table): State | Refusal {
  const { card } = move;
  if (!s.hands[me].includes(card)) return refuse(NOT_YOURS);
  if (!playable(s, me).includes(card)) return refuse(whyNot(s, me));
  const lastOne = s.hands[me].length === 1;
  if (isEight(card) && !move.suit && !lastOne) return refuse("Choose the next suit for your eight.");
  // A suit named without an eight, or a "Last card!" without a reason to say it, is simply not heard.
  return play(s, me, card, { suit: isEight(card) ? move.suit : undefined, aloud: move.shout && canShout(s, me) }, table);
}

function tryDraw(s: State, me: PlayerId, table: Table): State | Refusal {
  if (s.drawn) return refuse("You have drawn already. Play the new card, or pass.");
  if (canDraw(s, me)) return draw(s, me, table);
  return refuse(canPass(s, me) ? "There is nothing left to draw. Pass instead." : NOTHING_LEFT);
}

function tryPass(s: State, me: PlayerId, table: Table): State | Refusal {
  if (canPass(s, me)) return pass(s, me, table);
  if (!drawable(s)) return refuse(NOTHING_LEFT);
  return refuse(s.pending ? whyNot(s, me) : "You can only pass after drawing a card.");
}

function tryTurn(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (s.turn !== me) return refuse("It isn't your turn yet.");
  if (move.type === "play") return tryPlay(s, me, move, table);
  if (move.type === "draw") return tryDraw(s, me, table);
  if (move.type === "pass") return tryPass(s, me, table);
  return refuse("There is nothing to choose now. Play a card, or draw one.");
}

/* ------------------------------------------------------------------ */
/* When a card asks for a choice                                       */
/* ------------------------------------------------------------------ */

function tryChoice(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (move.type === "choose" && choosable(s, me).length) return tryChoose(s, me, move, table);
  if (move.type === "give" && givable(s, me).length) {
    if (!givable(s, me).includes(move.card)) return refuse(NOT_YOURS);
    return chooseCard(s, me, move.card, !!move.shout && canShout(s, me), table);
  }
  return refuse(whyNot(s, me));
}

function tryChoose(s: State, me: PlayerId, move: Sent<"choose">, table: Table): State | Refusal {
  if (move.player === null && s.choice!.rule === "fives") return refuse("Somebody has to draw a card. Choose who.");
  if (move.player === me) return refuse("Choose somebody else.");
  if (move.player !== null && !choosable(s, me).includes(move.player)) return refuse("They aren't at this table.");
  return choosePlayer(s, me, move.player, !!move.shout && canShout(s, me), table);
}

function tryRule(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (!waitingFor(s).includes(me)) return refuse(move.type === "rule" ? "Only the winner of the hand can add a rule." : handOver(s));
  if (move.type !== "rule") return refuse("You won the hand. Choose a new rule first.");
  if (!s.offer.includes(move.rule)) return refuse("Choose one of the three rules on offer.");
  return addRule(s, me, move.rule, table);
}

/* ------------------------------------------------------------------ */
/* Last card                                                           */
/* ------------------------------------------------------------------ */

function tryShout(s: State, me: PlayerId, table: Table): State | Refusal {
  if (!s.shout) return refuse("Nobody has to say it in this game.");
  if (s.said.includes(me)) return refuse("You have already said it.");
  if (s.slip !== me && !canShout(s, me)) return refuse("Save it for when you are about to have one card left.");
  return shout(s, me, table);
}

function tryCatch(s: State, me: PlayerId, target: PlayerId, table: Table): State | Refusal {
  if (!s.shout) return refuse("Nobody can be caught in this game.");
  if (target === me) return refuse("You can't catch yourself.");
  if (s.slip === target) return catchOut(s, me, target, table);
  const name = table.seats.find((x) => x.id === target)?.name ?? "They";
  return refuse(s.said.includes(target) ? `Too late. ${name} has said it.` : "Too late. There is nobody to catch now.");
}

/* ------------------------------------------------------------------ */
/* The game                                                            */
/* ------------------------------------------------------------------ */

function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (s.phase === "pick") return tryRule(s, me, move, table);
  if (!playing(s)) return refuse(handOver(s));
  if (move.type === "catch") return tryCatch(s, me, move.target, table);
  if (move.type === "shout") return tryShout(s, me, table);
  return s.phase === "choice" ? tryChoice(s, me, move, table) : tryTurn(s, me, move, table);
}

/** Somebody is late: the table decides for them, and never forgets to say "Last card!". */
function playFor(s: State, late: PlayerId, table: Table): void {
  const before = s.news.at(-1)!.n;
  const answer = () => act(s, late, decide(view(s, late), late, table.rng)!, table);
  // Nobody is there for what comes next either: a card just drawn, and then what that card asks for.
  const unfinished = () => (s.drawn !== null || s.phase === "choice") && waitingFor(s).join() === late;
  answer();
  for (let i = 0; i < 2 && unfinished(); i++) answer();
  if (playsItself(table, late)) return;
  // Said in the same line as the move, because the TV shows only the newest one large.
  const line = s.news.filter((x) => x.n > before && x.text.startsWith(by(late))).at(-1);
  if (line) line.text = `The table steps in, and ${line.text}`;
}

function results(s: State, seats: Table["seats"]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(s.scores);
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${some(places[0].score!, "point")}` };
}

export default defineRules<State, Move, View>({
  moves,

  start: (table) => open(table),

  move: (s, me, move, table) => act(s, me, move, table),

  timeout(s, table) {
    switch (s.phase) {
      case "turn":
      case "choice":
        if (s.hold) return release(s, table);
        for (const late of waitingFor(s)) playFor(s, late, table);
        return s;
      case "out":
        return show(s, table);
      case "show":
        if (s.round < s.rounds) return s.grows ? offerRules(s, table) : deal(s, table);
        s.phase = "over";
        s.moment++;
        return s;
      case "pick":
        if (s.hold) return release(s, table);
        // They came up by chance, so the first is as good as any.
        return addRule(s, s.history.at(-1)!.winner, s.offer[0], table);
      case "added":
        return deal(s, table);
      case "over":
        return s;
    }
  },

  view: (s, me) => view(s, me),

  // A catch or a late "Last card!" keeps the label, so that whoever is playing meanwhile isn't turned away.
  step: (s) => `${s.phase}:${s.moment}`,

  waiting: waitingFor,

  scores: (s) => s.scores,

  results,

  bot: (view, me, rng, table) => chooseMove(view, me, rng, !playsItself(table, me)),
});
