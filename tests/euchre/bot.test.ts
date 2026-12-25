import { describe, expect, it } from "vitest";
import { randInt, seededRng, shuffle, type Rng } from "@/game/rng";
import { chooseMove, hintFor, type Skill } from "@/games/euchre/bot";
import { DECK, legalCards, SUITS, suitIn, winnerOf, type Card, type Suit } from "@/games/euchre/cards";
import {
  advance,
  apply,
  awaiting,
  deal,
  DEFAULT_RULES,
  newGame,
  SEATS,
  teamOf,
  type Game,
  type HouseRules,
  type Move,
  type Play,
  type Seat,
} from "@/games/euchre/engine";
import { ending, lay, ranked, setOf } from "@/games/euchre/solver";
import { viewFor, type TableView } from "@/games/euchre/view";

const SKILLS: readonly Skill[] = ["easy", "normal", "sharp"];

function randomRules(rng: Rng): HouseRules {
  const coin = () => rng() < 0.5;
  return { target: [5, 7, 10, 11][randInt(rng, 4)], stick: coin(), partnerAlone: coin(), farmers: coin(), mustHold: coin(), defendAlone: coin() };
}

/** Plays a whole game. The engine throws if anybody does something it doesn't allow. */
function playGame(rules: HouseRules, rng: Rng, skillOf: (seat: Seat) => Skill, watch?: (view: TableView, move: Move) => void): Game {
  const game = newGame(rules, rng);
  while (game.phase !== "over") {
    const seat = awaiting(game);
    if (seat === null) {
      advance(game, rng);
      continue;
    }
    const view = viewFor(game, seat);
    const move = chooseMove(view, rng, skillOf(seat));
    if (!move) throw new Error(`No move in ${game.phase}.`);
    watch?.(view, move);
    apply(game, seat, move);
  }
  return game;
}

/** Five cards that nobody may look at. What they are makes no difference to seat 0. */
const five = (): Card[] => ["9C", "9C", "9C", "9C", "9C"];

/** A table in the middle of a hand, with the cards laid out by hand. Seat 0 is about to act. */
function midway(patch: Partial<Game> & { hands: Card[][] }): TableView {
  const usual: Partial<Game> = { hand: 1, dealer: 3, phase: "play", turn: 0, up: "9C", upState: "down", trump: "H", maker: 1, leader: 0 };
  const game: Game = { ...newGame(DEFAULT_RULES, seededRng(1)), ...usual, ...patch };
  return viewFor(game, 0);
}

const trick = (from: Seat, ...cards: Card[]): Play[] => cards.map((card, i) => ({ seat: ((from + i) % 4) as Seat, card }));
/** A finished trick, won by whoever the rules say. */
function done(trump: Suit, from: Seat, ...cards: Card[]) {
  const plays = trick(from, ...cards);
  return { plays, winner: plays[winnerOf(cards, trump)].seat };
}

/** Seat 0 has to say whether to order up the turned card. */
const firstRound = (hand: Card[], up: Card, dealer: Seat = 3, score: [number, number] = [0, 0]): TableView =>
  midway({ hands: [hand, five(), five(), five()], dealer, phase: "order", trump: null, maker: null, up, upState: "up", score });

/** Every skill that shouldn't get an obvious thing wrong, with a few different dice. */
function everyone(view: TableView, check: (move: Move) => void, skills: readonly Skill[] = ["normal", "sharp"]): void {
  for (const skill of skills) for (let seed = 1; seed <= 5; seed++) check(chooseMove(view, seededRng(seed), skill)!);
  check(hintFor(view, seededRng(9))!.move);
}

describe("computer players", () => {
  it.each(SKILLS)("finish whole games without an illegal move, whatever the house rules (%s)", (skill) => {
    const rng = seededRng(42);
    for (let i = 0; i < (skill === "sharp" ? 4 : 60); i++) expect(playGame(randomRules(rng), rng, () => skill).winner).not.toBeNull();
  }, 60_000);

  it("can share a table with each other", () => {
    const rng = seededRng(43);
    for (let i = 0; i < 3; i++) playGame(randomRules(rng), rng, (seat) => SKILLS[(seat + i) % 3]);
  }, 60_000);

  it("have nothing to say when it isn't their turn, or when they only watch", () => {
    const game = newGame(DEFAULT_RULES, seededRng(3));
    expect(chooseMove(viewFor(game, 0), seededRng(1), "sharp")).toBeNull();
    deal(game, seededRng(3));
    advance(game, seededRng(3));
    for (const seat of SEATS) {
      expect(chooseMove(viewFor(game, seat), seededRng(1), "normal") === null).toBe(seat !== game.turn);
      expect(hintFor(viewFor(game, seat), seededRng(1)) === null).toBe(seat !== game.turn);
    }
    expect(chooseMove(viewFor(game, null), seededRng(1), "easy")).toBeNull();
  });

  it("decide the same thing when only the hidden cards are different, and leave the view as it was", () => {
    const rng = seededRng(7);
    let looked = 0;
    for (let i = 0; i < 6; i++) {
      const game = newGame({ ...randomRules(rng), farmers: false }, rng);
      deal(game, rng);
      advance(game, rng);
      while (game.phase !== "result" && game.phase !== "thrown") {
        const seat = awaiting(game);
        if (seat === null) {
          advance(game, rng);
          continue;
        }
        const view = viewFor(game, seat);
        const other = structuredClone(viewFor(reshuffled(game, seat, rng), seat));
        expect(other).toEqual(view);
        for (const skill of SKILLS) expect(chooseMove(other, seededRng(i), skill)).toEqual(chooseMove(view, seededRng(i), skill));
        expect(hintFor(other, seededRng(i))).toEqual(hintFor(view, seededRng(i)));
        expect(view).toEqual(other);
        looked++;
        apply(game, seat, chooseMove(view, rng, "normal")!);
      }
    }
    expect(looked).toBeGreaterThan(80);
  }, 60_000);
});

/** The same game for this seat, with every card it can't see somewhere else. */
function reshuffled(game: Game, seat: Seat, rng: Rng): Game {
  const buried = game.buried !== null && seat !== game.dealer;
  const others = SEATS.filter((s) => s !== seat);
  const cards = shuffle([...others.flatMap((s) => game.hands[s]), ...game.kitty, ...(buried ? [game.buried!] : [])], rng);
  const hands = game.hands.map((hand, s) => (s === seat ? hand : cards.splice(0, hand.length)));
  return { ...game, hands, kitty: cards.splice(0, 3), buried: buried ? cards[0] : game.buried };
}

describe("obvious plays", () => {
  it("leaves the trick to a partner who has already won it", () => {
    // Seat 2 has the ace of spades on the table, and seat 0 plays last with a trump it could waste.
    const view = midway({
      hands: [["AH", "9D", "KC"], ["AC", "QH"], ["KS", "QD"], ["TC", "JC"]],
      trick: trick(1, "9S", "AS", "TS"),
      leader: 1,
      tricks: [done("H", 1, "KD", "AD", "TD", "JS"), done("H", 2, "QC", "9C", "JD", "QS")],
    });
    everyone(view, (move) => expect(move).not.toEqual({ t: "play", card: "AH" }), SKILLS);
  });

  it("takes the trick that decides the hand", () => {
    // Two tricks each, and one trump left against an ace.
    const view = midway({
      hands: [["9H", "9D"], ["AC"], ["KS"], ["TC"]],
      trick: trick(1, "AS", "QS", "TS"),
      leader: 1,
      tricks: [done("H", 0, "AD", "TD", "QD", "KD"), done("H", 0, "KC", "JC", "QC", "JH"), done("H", 3, "AH", "KH", "TH", "JD")],
    });
    everyone(view, (move) => expect(move).toEqual({ t: "play", card: "9H" }));
  });

  it("takes the euchre when it is there", () => {
    // Seat 1 made trump, and the third trick against it only needs the cheapest winner.
    const view = midway({
      hands: [["TH", "AH", "9S"], ["JH", "AC"], ["9D", "QS"], ["KS", "TC"]],
      trick: trick(1, "AD", "TD", "QD"),
      leader: 1,
      tricks: [done("H", 0, "AS", "JS", "TS", "9C"), done("H", 0, "KC", "QC", "JC", "KD")],
    });
    everyone(view, (move) => expect(move).toEqual({ t: "play", card: "TH" }));
  });

  it("names something when the dealer is stuck", () => {
    const hands = [["9C", "TC", "9D", "QD", "9S"], five(), five(), five()] as Card[][];
    const view = midway({ hands, dealer: 0, phase: "name", trump: null, maker: null, up: "AH", calls: [] });
    everyone(view, (move) => expect(move.t).toBe("name"), SKILLS);
  });

  it("orders up three trumps with both bowers", () => {
    // Not asked of the first seat. There it is a real toss-up: pass, and the dealer may well walk into them.
    for (const dealer of [0, 1, 2] as const) everyone(firstRound(["JH", "JD", "9H", "AS", "TC"], "QH", dealer), (move) => expect(move.t).toBe("order"));
  });

  it("goes alone with a hand that can't lose a trick", () => {
    everyone(firstRound(["JH", "JD", "AH", "KH", "AS"], "QH"), (move) => expect(move).toEqual({ t: "order", alone: true }));
  });

  it("calls a hand that can't lose, however far ahead or behind", () => {
    const scores: [number, number][] = [[9, 0], [9, 5], [9, 8], [8, 2], [5, 9], [0, 9]];
    for (const score of scores) everyone(firstRound(["JH", "JD", "AH", "KH", "AS"], "QH", 3, score), (move) => expect(move.t).toBe("order"), ["sharp"]);
  });

  it("passes with nothing at all", () => {
    everyone(firstRound(["9C", "TD", "9S", "QD", "TC"], "JH"), (move) => expect(move).toEqual({ t: "pass" }));
  });

  it("doesn't gamble on a loner when one point wins the game", () => {
    const hands = [["JH", "AH", "QH", "AS", "KS"], five(), five(), five()] as Card[][];
    const view = midway({ hands, dealer: 0, phase: "name", trump: null, maker: null, up: "9C", calls: [], score: [9, 6] });
    everyone(view, (move) => expect(move).toEqual({ t: "name", suit: "H", alone: false }), ["sharp"]);
  });
});

describe("hints", () => {
  it("are always legal, and always come with a sentence", () => {
    const rng = seededRng(11);
    const said = new Set<string>();
    for (let i = 0; i < 2; i++) {
      playGame(randomRules(rng), rng, () => "normal", (view) => {
        const hint = hintFor(view, rng)!;
        const { can } = view.me!;
        const { move, why } = hint;
        if (move.t === "play") expect(can!.play).toContain(move.card);
        else if (move.t === "discard") expect(can!.discard).toContain(move.card);
        else if (move.t === "name") expect(can!.name).toContain(move.suit);
        else if (move.t === "order") expect(can!.order).toBeDefined();
        else if (move.t === "farmer") expect(can!.farmer).toBeDefined();
        else if (move.t === "defend") expect(can!.defend).toBe(true);
        else expect(can!.pass).toBe(true);
        expect(why).toMatch(/^[A-Z][^{}]+\.$/);
        expect(why.length).toBeLessThan(160);
        said.add(why);
        const [trump, card] = [view.trump!, move.t === "play" ? move.card : "9C"];
        if (why.startsWith("Nobody can beat this card")) expect(suitIn(card, trump)).toBe(trump);
        if (why.startsWith("You have no sure winner")) expect(view.me!.hand).not.toContain(`J${trump}`);
        if (why.startsWith("Your partner is already winning")) {
          const cards = view.trick.map((p) => p.card);
          expect(teamOf(view.trick[winnerOf(cards, view.trump)].seat)).toBe(teamOf(view.me!.seat));
        }
      });
    }
    expect(said.size).toBeGreaterThan(20);
  }, 60_000);
});

describe("what a hint says", () => {
  /** Seat 0 leads after one trick, in hearts. Seat 1 made trump. */
  const leading = (...hand: Card[]) =>
    hintFor(midway({ hands: [hand, five(), five(), five()], tricks: [done("H", 1, "AH", "9H", "KH", "TH")], leader: 0 }), seededRng(4))!;

  it("doesn't deny a sure winner that stays in the hand", () => {
    const { move, why } = leading("JH", "9D", "TS", "QS");
    expect(move).not.toEqual({ t: "play", card: "JH" });
    expect(why).not.toContain("no sure winner");
  });

  it("doesn't promise that a plain ace can't be trumped", () => {
    const hands = [["AC", "9C", "9D", "TS"], five(), five(), five()] as Card[][];
    const view = midway({ hands, trick: trick(3, "KC"), leader: 3, tricks: [done("H", 1, "AH", "9H", "KH", "TH")] });
    const { move, why } = hintFor(view, seededRng(4))!;
    expect(move).toEqual({ t: "play", card: "AC" });
    expect(why).toContain("unless somebody trumps it");
  });
});

describe("the solver", () => {
  /** The makers' tricks when everybody can see everything, worked out the slow way. */
  function slowly(hands: Card[][], trump: Suit, leader: number, table: Play[], makers: number): number {
    if (!table.length && !hands[leader].length) return 0;
    if (table.length === 4) {
      const { seat } = table[winnerOf(table.map((p) => p.card), trump)];
      return (seat % 2 === makers ? 1 : 0) + slowly(hands, trump, seat, [], makers);
    }
    const seat = ((leader + table.length) % 4) as Seat;
    const led = table.length ? suitIn(table[0].card, trump) : null;
    const ends = legalCards(hands[seat], trump, led).map((card) =>
      slowly(hands.map((hand, s) => (s === seat ? hand.filter((c) => c !== card) : hand)), trump, leader, [...table, { seat, card }], makers),
    );
    return seat % 2 === makers ? Math.max(...ends) : Math.min(...ends);
  }

  it("agrees with trying everything", () => {
    const rng = seededRng(5);
    for (let i = 0; i < 60; i++) {
      const deck = shuffle(DECK, rng);
      const hands = SEATS.map((s) => deck.slice(s * 3, s * 3 + 3));
      const [trump, leader, makers] = [randInt(rng, 4), randInt(rng, 4), randInt(rng, 2)];
      const [a, b, c, d] = hands.map((hand) => ranked(setOf(hand), trump));
      const more = slowly(hands, SUITS[trump], leader, [], makers);
      for (const took of [0, 1, 2]) {
        lay(a, b, c, d, 0, makers);
        expect(ending(leader, took, 2 - took)).toBe(took + more < 3 ? 0 : took + more < 5 ? 1 : 2);
      }
    }
  });
});
