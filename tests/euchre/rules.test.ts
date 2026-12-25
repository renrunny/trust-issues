/**
 * The rules of Euchre, written down a second time.
 *
 * These tests come from the rules as the family agreed them, not from reading
 * the engine. The first part deals hands on purpose and checks one rule at a
 * time. The second part plays thousands of random games next to a small
 * referee, which works everything out from plain lists of cards and has to
 * agree with the engine at every step.
 */

import { describe, expect, it } from "vitest";
import { pickOne, randInt, seededRng, type Rng } from "@/game/rng";
import { DECK, height, isTrump, legalCards, suitIn, winnerOf, type Card, type Suit } from "@/games/euchre/cards";
import {
  advance,
  apply,
  awaiting,
  dealCards,
  DEFAULT_RULES,
  IllegalMove,
  leftOf,
  newGame,
  partnerOf,
  resultOf,
  sitsOut,
  teamOf,
  type Game,
  type HouseRules,
  type Move,
  type Play,
  type ResultKind,
  type Seat,
  type Trick,
} from "@/games/euchre/engine";
import { viewFor, type Choices } from "@/games/euchre/view";

/* ------------------------------------------------------------------ */
/* Dealing on purpose                                                  */
/* ------------------------------------------------------------------ */

const ALL_SEATS: readonly Seat[] = [0, 1, 2, 3];
const ALL_SUITS: readonly Suit[] = ["C", "D", "S", "H"];

const cards = (text: string): Card[] => text.split(" ") as Card[];
const sorted = (list: readonly Card[]): Card[] => list.slice().sort();

type Hands = readonly [string, string, string, string];

interface Layout {
  /** Seat 3 unless it matters, so that seat 0 bids and leads first. */
  dealer?: Seat;
  /** Five cards for each seat, seat 0 first. */
  hands: Hands;
  up: string;
  rules?: Partial<HouseRules>;
}

/** The deck that deals these hands. Whatever isn't named goes to the kitty. */
function deckOf(dealer: Seat, hands: Hands, up: string): Card[] {
  const dealt = [1, 2, 3, 4].flatMap((step) => cards(hands[(dealer + step) % 4]));
  const seen = [...dealt, up as Card];
  if (hands.some((hand) => cards(hand).length !== 5)) throw new Error("Every seat needs five cards.");
  if (new Set(seen).size !== 21 || seen.some((card) => !DECK.includes(card))) throw new Error("These hands can't come from one deck.");
  return [...seen, ...DECK.filter((card) => !seen.includes(card))];
}

/** A game in which these hands were just dealt and the first player is asked. */
function dealt({ dealer = 3, hands, up, rules = {} }: Layout): Game {
  const game = newGame({ ...DEFAULT_RULES, ...rules }, seededRng(1));
  game.dealer = dealer;
  dealCards(game, deckOf(dealer, hands, up));
  advance(game, seededRng(2));
  expect(game.phase).toBe("order");
  return game;
}

/** Moves for whoever is asked, one after the other. */
function bid(game: Game, ...moves: Move[]): void {
  for (const move of moves) apply(game, awaiting(game)!, move);
}

/** Plays tricks written as cards in the order they fall, and says who won each. */
function playTricks(game: Game, ...tricks: string[]): Seat[] {
  return tricks.map((trick) => {
    for (const card of cards(trick)) {
      expect(game.phase, `${card} in ${trick}`).toBe("play");
      apply(game, game.turn, { t: "play", card });
    }
    expect(game.phase, `after ${trick}`).toBe("trick");
    const { winner } = game.tricks.at(-1)!;
    advance(game, seededRng(3));
    return winner;
  });
}

const pass: Move = { t: "pass" };
const order: Move = { t: "order" };
const orderAlone: Move = { t: "order", alone: true };
const name = (suit: Suit, alone = false): Move => ({ t: "name", suit, alone });
const bury = (card: string): Move => ({ t: "discard", card: card as Card });
const put = (card: string): Move => ({ t: "play", card: card as Card });
const defend = (alone: boolean): Move => ({ t: "defend", alone });
const farmer: Move = { t: "farmer" };

/** The move is turned down, and the game is exactly as it was. */
function refuses(game: Game, seat: Seat, move: Move): void {
  const before = JSON.stringify(game);
  expect(() => apply(game, seat, move), JSON.stringify(move)).toThrow(IllegalMove);
  expect(JSON.stringify(game)).toBe(before);
}

const can = (game: Game, seat: Seat = game.turn): Choices | null => viewFor(game, seat).me!.can;

/** Hands without any story, for tests about bidding. No seat has a farmer's hand. */
const PLAIN: Hands = ["9C TD JS QH AC", "TC JD QS KH AD", "JC QD KS AH 9S", "QC KD AS 9H TS"];
/** The turned card that goes with them. */
const PLAIN_UP = "JH";

/*
 * Four hands in which seat 0 orders spades up and the dealer, seat 3, picks up the nine.
 * They end in five, four, three and two tricks for the makers.
 */
const FIVE: Layout = { hands: ["JS JC AS KS QS", "9H TH QH KH AH", "9D TD JD QD KD", "9C TC QC KC AC"], up: "9S" };
const FOUR: Layout = { hands: ["JS JC AS KS 9D", "AH KH AD KD 9C", "TC QC KC TH TD", "TS QS QH QD AC"], up: "9S" };
const THREE: Layout = { hands: ["JS JC AS 9H 9D", "AH KH AD KD 9C", "TC QC KC TH TD", "TS QS QH QD AC"], up: "9S" };
const TWO: Layout = { hands: ["JS JC 9H 9D TH", "AH KH AD KD 9C", "TC QC KC TD JD", "AS KS QS QH AC"], up: "9S" };

/* ------------------------------------------------------------------ */
/* One rule at a time                                                  */
/* ------------------------------------------------------------------ */

describe("the table and the deck", () => {
  it("plays with 24 different cards, nine to ace in four suits", () => {
    const expected = ["9", "T", "J", "Q", "K", "A"].flatMap((rank) => ["C", "D", "H", "S"].map((suit) => rank + suit));
    expect(sorted(DECK)).toEqual(expected.sort());
  });

  it("goes clockwise, with partners across the table", () => {
    expect(ALL_SEATS.map(leftOf)).toEqual([1, 2, 3, 0]);
    expect(ALL_SEATS.map(partnerOf)).toEqual([2, 3, 0, 1]);
    expect(ALL_SEATS.map(teamOf)).toEqual([0, 1, 0, 1]);
  });
});

describe("the deal", () => {
  it("turns cards round the table until a black jack lands, and that seat deals", () => {
    const dealers = new Set<Seat>();
    for (let seed = 0; seed < 300; seed++) {
      const game = newGame(DEFAULT_RULES, seededRng(seed));
      expect(game.phase).toBe("cut");
      const black = game.cut.map((turned) => turned.card === "JC" || turned.card === "JS");
      expect(black.indexOf(true)).toBe(game.cut.length - 1);
      expect(new Set(game.cut.map((turned) => turned.card)).size).toBe(game.cut.length);
      for (let i = 1; i < game.cut.length; i++) expect(game.cut[i].seat).toBe((game.cut[i - 1].seat + 1) % 4);
      expect(game.dealer).toBe(game.cut.at(-1)!.seat);
      dealers.add(game.dealer);
      const { dealer } = game;
      advance(game, seededRng(seed));
      expect(game).toMatchObject({ phase: "deal", hand: 1, dealer });
    }
    expect(dealers.size).toBe(4);
  });

  it("gives five cards each, turns one up and leaves three in the kitty", () => {
    for (let seed = 0; seed < 50; seed++) {
      const game = newGame(DEFAULT_RULES, seededRng(seed));
      advance(game, seededRng(seed + 1000));
      expect(game.hands.map((hand) => hand.length)).toEqual([5, 5, 5, 5]);
      expect(game.kitty).toHaveLength(3);
      expect(sorted([...game.hands.flat(), game.up, ...game.kitty])).toEqual(sorted(DECK));
    }
  });

  it("lays out the hands a deck was built for", () => {
    for (const dealer of ALL_SEATS) {
      const game = dealt({ dealer, hands: PLAIN, up: PLAIN_UP });
      for (const seat of ALL_SEATS) expect(sorted(game.hands[seat])).toEqual(sorted(cards(PLAIN[seat])));
      expect(game.up).toBe(PLAIN_UP);
      expect(sorted(game.kitty)).toEqual(sorted(cards("9D TH KC")));
    }
  });

  it("passes the deal to the left after a hand that was played", () => {
    const game = dealt(FIVE);
    bid(game, order, bury("9C"));
    playTricks(game, "JS 9H 9D 9S", "JC TH TD TC", "AS QH JD QC", "KS KH QD KC", "QS AH KD AC");
    expect(game.phase).toBe("result");
    advance(game, seededRng(5));
    expect(game).toMatchObject({ phase: "deal", hand: 2, dealer: 0, trump: null, maker: null, buried: null, tricks: [], calls: [] });
    advance(game, seededRng(5));
    expect(awaiting(game)).toBe(1);
  });

  it("passes the deal to the left after a hand that was thrown in, every time", () => {
    const game = dealt({ dealer: 2, hands: PLAIN, up: PLAIN_UP, rules: { stick: false } });
    const rng = seededRng(6);
    for (const next of [3, 0, 1, 2, 3]) {
      bid(game, pass, pass, pass, pass, pass, pass, pass, pass);
      expect(game.phase).toBe("thrown");
      expect(awaiting(game)).toBeNull();
      advance(game, rng);
      expect(game).toMatchObject({ phase: "deal", dealer: next, score: [0, 0], history: [] });
      advance(game, rng);
      expect(awaiting(game)).toBe((next + 1) % 4);
    }
  });
});

describe("round one: ordering up the turned card", () => {
  it("asks everyone once, from the dealer's left round to the dealer", () => {
    for (const dealer of ALL_SEATS) {
      const game = dealt({ dealer, hands: PLAIN, up: PLAIN_UP });
      const asked: (Seat | null)[] = [];
      while (game.phase === "order") {
        asked.push(awaiting(game));
        bid(game, pass);
      }
      expect(asked).toEqual([1, 2, 3, 4].map((step) => (dealer + step) % 4));
    }
  });

  it("makes the turned suit trump and gives the dealer the card, whoever orders", () => {
    for (const passes of [0, 1, 2, 3]) {
      const game = dealt({ hands: PLAIN, up: PLAIN_UP });
      for (let i = 0; i < passes; i++) bid(game, pass);
      bid(game, order);
      expect(game).toMatchObject({ trump: "H", maker: passes, alone: false, phase: "discard", turn: 3 });
      expect(sorted(game.hands[3])).toEqual(sorted([...cards(PLAIN[3]), "JH"]));
      expect([0, 1, 2].map((seat) => game.hands[seat].length)).toEqual([5, 5, 5]);
    }
  });

  it("lets the dealer bury any one card, the turned card included", () => {
    for (const card of [...cards(PLAIN[3]), PLAIN_UP as Card]) {
      const game = dealt({ hands: PLAIN, up: PLAIN_UP });
      bid(game, order);
      expect(sorted(can(game)!.discard!)).toEqual(sorted([...cards(PLAIN[3]), "JH"]));
      bid(game, bury(card));
      expect(game.buried).toBe(card);
      expect(sorted(game.hands[3])).toEqual(sorted([...cards(PLAIN[3]), "JH" as Card].filter((c) => c !== card)));
      expect(game).toMatchObject({ phase: "play", turn: 0 });
    }
  });

  it("only lets the dealer bury, and only a card of their own", () => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP });
    bid(game, order);
    refuses(game, 3, bury("9C"));
    refuses(game, 3, bury("9D"));
    refuses(game, 0, bury("9C"));
    refuses(game, 3, put("QC"));
    refuses(game, 3, pass);
    bid(game, bury("QC"));
    refuses(game, 3, bury("KD"));
  });

  it("doesn't let anyone name a suit yet", () => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP });
    for (const suit of ALL_SUITS) refuses(game, 0, name(suit));
  });
});

describe("round two: naming another suit", () => {
  const turnedDown = (rules: Partial<HouseRules> = {}): Game => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP, rules });
    bid(game, pass, pass, pass, pass);
    return game;
  };

  it("turns the card down after four passes and starts again left of the dealer", () => {
    const game = turnedDown();
    expect(game).toMatchObject({ phase: "name", upState: "down", turn: 0, trump: null });
    refuses(game, 0, order);
    refuses(game, 0, orderAlone);
  });

  it("allows any suit but the one that was turned down, and nobody picks anything up", () => {
    expect(can(turnedDown())!.name!.slice().sort()).toEqual(["C", "D", "S"]);
    refuses(turnedDown(), 0, name("H"));
    refuses(turnedDown(), 0, name("H", true));
    for (const suit of ["C", "D", "S"] as const) {
      const game = turnedDown();
      bid(game, pass, name(suit));
      expect(game).toMatchObject({ trump: suit, maker: 1, alone: false, phase: "play", turn: 0, buried: null });
      expect(game.hands.map((hand) => hand.length)).toEqual([5, 5, 5, 5]);
      expect(game.hands[3]).not.toContain("JH");
    }
  });

  it("goes round to the dealer, who is stuck with the house rule on", () => {
    const game = turnedDown({ stick: true });
    const asked: (Seat | null)[] = [awaiting(game)];
    for (let i = 0; i < 3; i++) {
      expect(can(game)!.pass).toBe(true);
      bid(game, pass);
      asked.push(awaiting(game));
    }
    expect(asked).toEqual([0, 1, 2, 3]);
    expect(viewFor(game, null).stuck).toBe(true);
    expect(can(game)!.pass).toBe(false);
    refuses(game, 3, pass);
    refuses(game, 3, name("H"));
    bid(game, name("C"));
    expect(game).toMatchObject({ trump: "C", maker: 3, phase: "play" });
  });

  it("throws the hand in when all pass and the dealer isn't stuck", () => {
    const game = turnedDown({ stick: false });
    bid(game, pass, pass, pass);
    expect(viewFor(game, null).stuck).toBe(false);
    expect(can(game)!.pass).toBe(true);
    bid(game, pass);
    expect(game).toMatchObject({ phase: "thrown", trump: null, maker: null, result: null, score: [0, 0] });
  });

  it("lets a dealer who isn't stuck name a suit all the same", () => {
    const game = turnedDown({ stick: false });
    bid(game, pass, pass, pass, name("S"));
    expect(game).toMatchObject({ trump: "S", maker: 3, phase: "play" });
  });
});

/** Every trump suit, strongest first, spelled out so that nothing is computed. */
const TRUMPS: Record<Suit, readonly Card[]> = {
  S: cards("JS JC AS KS QS TS 9S"),
  C: cards("JC JS AC KC QC TC 9C"),
  H: cards("JH JD AH KH QH TH 9H"),
  D: cards("JD JH AD KD QD TD 9D"),
};

describe("bowers", () => {
  it("ranks trump as right bower, left bower, ace, king, queen, ten, nine", () => {
    for (const trump of ALL_SUITS) {
      const ranking = TRUMPS[trump];
      expect(sorted(DECK.filter((card) => isTrump(card, trump)))).toEqual(sorted(ranking));
      expect(ranking.slice().sort((a, b) => height(b, trump) - height(a, trump))).toEqual(ranking);
      for (const [i, high] of ranking.entries()) {
        for (const low of ranking.slice(i + 1)) {
          expect(winnerOf([high, low], trump), `${high} over ${low}`).toBe(0);
          expect(winnerOf([low, high], trump), `${high} over ${low}`).toBe(1);
        }
      }
    }
  });

  it("counts the left bower as trump and the other two jacks as plain cards", () => {
    expect(ALL_SUITS.map((trump) => suitIn("JC", trump))).toEqual(["C", "C", "S", "C"]);
    expect(ALL_SUITS.map((trump) => suitIn("JH", trump))).toEqual(["H", "D", "H", "H"]);
    expect(suitIn("JC", null)).toBe("C");
    expect(winnerOf(cards("JD QD"), "S")).toBe(1);
    expect(winnerOf(cards("TD JD"), "S")).toBe(1);
  });

  it("doesn't let the left bower follow its printed suit while there is a real one to play", () => {
    const game = dealt({ hands: ["AC AH KH QH TS", "JC 9C KD TH 9H", "TD JD 9D AD QD", "TC QC KC AS KS"], up: "9S" });
    bid(game, order, bury("9S"), put("AC"));
    expect(can(game)!.play).toEqual(["9C"]);
    refuses(game, 1, put("JC"));
  });

  it("leaves a hand free when its only card of the led suit is really the left bower", () => {
    const game = dealt({ hands: ["AC AH KH QH TS", "JC JH KD TH 9H", "TD JD 9D AD QD", "TC QC KC AS KS"], up: "9S" });
    bid(game, order, bury("9S"), put("AC"));
    expect(sorted(can(game)!.play!)).toEqual(sorted(cards("JC JH KD TH 9H")));
    bid(game, put("JC"), put("TD"), put("TC"));
    expect(game.tricks[0].winner).toBe(1);
  });

  it("asks for trump when the left bower is led", () => {
    const game = dealt({ hands: ["JC AH KH QH 9H", "TS AC KC TH JH", "9C TC QC 9D TD", "AS KS JD QD KD"], up: "9S" });
    bid(game, order, bury("JD"), put("JC"));
    expect(viewFor(game, null).led).toBe("S");
    expect(can(game)!.play).toEqual(["TS"]);
    refuses(game, 1, put("AC"));
    bid(game, put("TS"));
    expect(can(game)!.play).toHaveLength(5);
    bid(game, put("9C"));
    expect(sorted(can(game)!.play!)).toEqual(sorted(cards("AS KS 9S")));
    refuses(game, 3, put("QD"));
    bid(game, put("AS"));
    expect(game.tricks[0].winner).toBe(0);
  });

  it("lets a hand answer a trump lead with the left bower, and makes it if that is all there is", () => {
    expect(legalCards(cards("JC 9C AH"), "S", "S")).toEqual(["JC"]);
    expect(legalCards(cards("JC 9S AH"), "S", "S")).toEqual(["JC", "9S"]);
    expect(legalCards(cards("JC AC AH"), "S", "C")).toEqual(["AC"]);
  });
});

describe("tricks", () => {
  it.each([
    ["the highest card of the led suit wins when nobody trumps", "9H TH AH KH", "S", 2],
    ["aces of other suits are worth nothing", "9H AD AC KC", "S", 0],
    ["the lowest trump beats the ace that was led", "AH 9S KH QH", "S", 1],
    ["the highest trump wins when two people trump", "AH 9S QS TS", "S", 2],
    ["the left bower beats the ace of trump", "AS JC KS QS", "S", 1],
    ["the right bower beats the left bower", "JC JS AS KS", "S", 1],
    ["a red left bower works the same", "AH KH JD QH", "H", 2],
    ["a jack of the other colour is an ordinary jack", "TD JD QD 9D", "C", 2],
  ] as const)("%s", (_, trick, trump, winner) => {
    expect(winnerOf(cards(trick), trump)).toBe(winner);
  });

  it("makes a player follow suit if they can and leaves them free if they can't", () => {
    const game = dealt(THREE);
    bid(game, order, bury("AC"), put("9H"));
    expect(sorted(can(game)!.play!)).toEqual(["AH", "KH"]);
    for (const card of ["AD", "KD", "9C"]) refuses(game, 1, put(card));
    bid(game, put("KH"));
    expect(can(game)!.play).toEqual(["TH"]);
    bid(game, put("TH"));
    // Holding trump is no way out of following hearts.
    refuses(game, 3, put("TS"));
    bid(game, put("QH"));
    expect(game.tricks[0].winner).toBe(1);
    advance(game, seededRng(1));
    bid(game, put("9C"));
    // Seat 2 has clubs to follow with. The dealer buried the only one, and may throw something off or trump.
    expect(sorted(can(game)!.play!)).toEqual(sorted(cards("TC QC KC")));
    bid(game, put("TC"));
    expect(sorted(can(game)!.play!)).toEqual(sorted(cards("TS QS QD 9S")));
  });

  it("only takes cards from the player's own hand, once, and in turn", () => {
    const game = dealt(FIVE);
    bid(game, order, bury("9C"));
    refuses(game, 0, put("TS"));
    refuses(game, 0, put("9H"));
    refuses(game, 1, put("9H"));
    refuses(game, 2, put("9D"));
    bid(game, put("JS"));
    refuses(game, 0, put("JC"));
    bid(game, put("9H"), put("9D"), put("9S"));
    // The finished trick lies there for a moment, and nobody can play over it.
    expect(awaiting(game)).toBeNull();
    for (const seat of ALL_SEATS) for (const card of game.hands[seat]) refuses(game, seat, put(card));
    advance(game, seededRng(1));
    refuses(game, 0, put("JS"));
    refuses(game, 3, put("9C"));
  });

  it("lets the winner of a trick lead the next one", () => {
    const game = dealt(TWO);
    bid(game, order, bury("QH"));
    const leaders: Seat[] = [];
    for (const trick of ["JS 9C TC 9S", "JC KD QC QS", "9H AH KC AC", "KH TD KS TH", "AS 9D AD JD"]) {
      leaders.push(game.turn);
      const [winner] = playTricks(game, trick);
      if (game.phase === "play") expect(game.turn).toBe(winner);
    }
    expect(leaders).toEqual([0, 0, 0, 1, 3]);
    expect(game.tricks.map((trick) => trick.winner)).toEqual([0, 0, 1, 3, 3]);
  });
});

describe("who leads first", () => {
  /** The seat left of the dealer, or the next one round whose cards aren't down. */
  const firstOf = (dealer: Seat, out: Seat[]) => ([1, 2, 3, 4].map((step) => (dealer + step) % 4) as Seat[]).find((seat) => !out.includes(seat));

  it.each(ALL_SEATS)("is the player left of the dealer, or the next seat if that one is down (dealer %i)", (dealer) => {
    for (const maker of ALL_SEATS) {
      const partner = ((maker + 2) % 4) as Seat;
      const others = [(maker + 1) % 4, (maker + 3) % 4] as Seat[];
      const upTo = (rules: Partial<HouseRules>): Game => {
        const game = dealt({ dealer, hands: PLAIN, up: PLAIN_UP, rules });
        bid(game, pass, pass, pass, pass);
        while (game.turn !== maker) bid(game, pass);
        return game;
      };

      const together = upTo({});
      bid(together, name("S"));
      expect(together.turn).toBe(leftOf(dealer));

      const alone = upTo({});
      bid(alone, name("S", true));
      expect(alone.turn).toBe(firstOf(dealer, [partner]));

      for (const [i, defender] of others.entries()) {
        const duel = upTo({ defendAlone: true });
        bid(duel, name("S", true));
        if (i === 1) bid(duel, defend(false));
        bid(duel, defend(true));
        expect(duel.phase).toBe("play");
        expect(duel.turn).toBe(firstOf(dealer, [partner, ((defender + 2) % 4) as Seat]));
      }
    }
  });
});

describe("going alone", () => {
  it("puts the partner's cards down and skips that seat", () => {
    const game = dealt(FIVE);
    bid(game, orderAlone, bury("9C"));
    expect(game).toMatchObject({ alone: true, maker: 0, phase: "play", turn: 0 });
    expect(viewFor(game, null).out).toEqual([2]);
    expect(viewFor(game, 2).me).toMatchObject({ out: true, can: null });
    bid(game, put("JS"), put("9H"));
    expect(awaiting(game)).toBe(3);
    refuses(game, 2, put("9D"));
    bid(game, put("9S"));
    expect(game.tricks[0].plays.map((play) => play.seat)).toEqual([0, 1, 3]);
    advance(game, seededRng(1));
    playTricks(game, "JC TH TC", "AS QH QC", "KS KH KC", "QS AH AC");
    expect(game.phase).toBe("result");
    expect(sorted(game.hands[2])).toEqual(sorted(cards(FIVE.hands[2])));
  });

  it("leaves the turned card on the table when the dealer's partner orders it up alone", () => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP });
    bid(game, pass, orderAlone);
    // Seat 1 is the partner of dealer 3.
    expect(game).toMatchObject({ trump: "H", maker: 1, alone: true, phase: "play", turn: 0, buried: null });
    expect(game.upState).not.toBe("taken");
    expect(viewFor(game, null).out).toEqual([3]);
    expect(sorted(game.hands[3])).toEqual(sorted(cards(PLAIN[3])));
    expect(game.hands.flat()).not.toContain("JH");
  });

  it("still has the dealer pick up when the dealer's partner orders it up together", () => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP });
    bid(game, pass, order);
    expect(game).toMatchObject({ maker: 1, alone: false, phase: "discard", turn: 3 });
    expect(game.hands[3]).toContain("JH");
  });

  it("has the dealer pick up and bury when an opponent goes alone", () => {
    for (const passes of [0, 2]) {
      const game = dealt({ hands: PLAIN, up: PLAIN_UP });
      for (let i = 0; i < passes; i++) bid(game, pass);
      bid(game, orderAlone);
      expect(game).toMatchObject({ maker: passes, alone: true, phase: "discard", turn: 3 });
      expect(game.hands[3]).toHaveLength(6);
      bid(game, bury("JH"));
      expect(game).toMatchObject({ phase: "play", buried: "JH" });
      expect(viewFor(game, null).out).toEqual([(passes + 2) % 4]);
    }
  });

  it("has a dealer who goes alone pick up and bury too", () => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP });
    bid(game, pass, pass, pass, orderAlone);
    expect(game).toMatchObject({ maker: 3, alone: true, phase: "discard", turn: 3 });
    bid(game, bury("QC"));
    expect(game.hands[3]).toHaveLength(5);
    expect(viewFor(game, null).out).toEqual([1]);
    expect(game.turn).toBe(0);
  });

  it("works in round two as well", () => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP });
    bid(game, pass, pass, pass, pass, pass, pass, name("C", true));
    expect(game).toMatchObject({ maker: 2, alone: true, phase: "play", turn: 1, trump: "C" });
    expect(viewFor(game, null).out).toEqual([0]);
  });

  it("isn't on offer to anyone who hasn't asked for it", () => {
    const game = dealt(FIVE);
    bid(game, order, bury("9C"));
    expect(viewFor(game, null)).toMatchObject({ alone: false, out: [] });
  });
});

describe("scoring", () => {
  const SEAT_0_TAKES_5 = ["JS 9H 9D 9S", "JC TH TD TC", "AS QH JD QC", "KS KH QD KC", "QS AH KD AC"];
  const SEAT_0_TAKES_2 = ["JS 9C TC 9S", "JC KD QC QS", "9H AH KC AC", "KH TD KS TH", "AS 9D AD JD"];

  it.each([
    ["three tricks are 1 point", THREE, "AC", ["JS 9C TC 9S", "JC KH QC TS", "AS KD KC QS", "9H AH TH QH", "AD TD QD 9D"], [3, 2], [1, 0], "made"],
    ["four tricks are 1 point", FOUR, "AC", ["JS 9C TC 9S", "JC KH QC TS", "AS AH KC QS", "KS KD TH QH", "9D AD TD QD"], [4, 1], [1, 0], "made"],
    ["all five are 2 points", FIVE, "9C", SEAT_0_TAKES_5, [5, 0], [2, 0], "march"],
    ["fewer than three are 2 points for the others", TWO, "QH", SEAT_0_TAKES_2, [2, 3], [0, 2], "euchre"],
  ] as const)("%s", (_, layout, buried, tricks, took, score, kind) => {
    const game = dealt(layout);
    bid(game, order, bury(buried));
    playTricks(game, ...tricks);
    expect(game).toMatchObject({ phase: "result", score, winner: null });
    expect(game.result).toMatchObject({ kind, tricks: took, maker: 0, alone: false, loneDefender: null, trump: "S" });
    expect(game.history).toHaveLength(1);
  });

  it.each([
    ["three or four tricks alone are still 1 point", FOUR, "AC", ["JS 9C 9S", "JC KH TS", "AS AH QS", "KS KD QH", "9D AD QD"], [4, 1], [1, 0], "made"],
    ["all five alone are 4 points", FIVE, "9C", ["JS 9H 9S", "JC TH TC", "AS QH QC", "KS KH KC", "QS AH AC"], [5, 0], [4, 0], "loner"],
    ["a loner who falls short gives the others 2 points", TWO, "QH", ["JS 9C 9S", "JC KD QS", "9H AH AC", "KH KS TH", "AS 9D AD"], [2, 3], [0, 2], "euchre"],
  ] as const)("%s", (_, layout, buried, tricks, took, score, kind) => {
    const game = dealt(layout);
    bid(game, orderAlone, bury(buried));
    playTricks(game, ...tricks);
    expect(game).toMatchObject({ phase: "result", score });
    expect(game.result).toMatchObject({ kind, tricks: took, alone: true, loneDefender: null });
  });

  it.each([
    ["a lone defender who stops a loner gets 4 points", TWO, "QH", ["JS 9S", "JC QS", "9H KS", "AS 9D", "AC TH"], [2, 3], [0, 4], "euchre"],
    ["a loner who holds out against a lone defender gets 1 point", THREE, "AC", ["JS 9S", "JC TS", "AS QS", "9H QH", "QD 9D"], [3, 2], [1, 0], "made"],
    ["a loner who sweeps a lone defender gets 4 points", FIVE, "9C", ["JS 9S", "JC TC", "AS QC", "KS KC", "QS AC"], [5, 0], [4, 0], "loner"],
  ] as const)("%s", (_, layout, buried, tricks, took, score, kind) => {
    const game = dealt({ ...layout, rules: { defendAlone: true } });
    bid(game, orderAlone, bury(buried), defend(false), defend(true));
    playTricks(game, ...tricks);
    expect(game).toMatchObject({ phase: "result", score });
    expect(game.result).toMatchObject({ kind, tricks: took, alone: true, loneDefender: 3 });
  });

  it("gives the right points for every number of tricks, whoever makes trump", () => {
    for (const maker of ALL_SEATS) {
      const makers = maker % 2;
      for (const [alone, loneDefender] of [[false, null], [true, null], [true, (maker + 1) % 4]] as [boolean, Seat | null][]) {
        for (let took = 0; took <= 5; took++) {
          const tricks: Trick[] = [1, 2, 3, 4, 5].map((n) => ({ plays: [], winner: (n <= took ? maker : (maker + 1) % 4) as Seat }));
          const result = resultOf({ tricks, maker, alone, loneDefender, trump: "S" });
          const points = took < 3 ? (loneDefender === null ? 2 : 4) : took < 5 ? 1 : alone ? 4 : 2;
          expect(result).toMatchObject({ points, team: took < 3 ? 1 - makers : makers });
          expect(result.tricks[makers]).toBe(took);
          expect(result.tricks[1 - makers]).toBe(5 - took);
        }
      }
    }
  });
});

describe("winning the game", () => {
  const march = (score: [number, number], target: number): Game => {
    const game = dealt({ ...FIVE, rules: { target } });
    game.score = score;
    bid(game, order, bury("9C"));
    playTricks(game, "JS 9H 9D 9S", "JC TH TD TC", "AS QH JD QC", "KS KH QD KC", "QS AH KD AC");
    return game;
  };

  it("ends right after the result of the hand that reaches the target", () => {
    for (const [score, target] of [[[8, 9], 10], [[9, 9], 10], [[3, 0], 5], [[13, 14], 15]] as [[number, number], number][]) {
      const game = march([...score], target);
      expect(game).toMatchObject({ phase: "result", winner: 0, score: [score[0] + 2, score[1]] });
      const { hand } = game;
      advance(game, seededRng(1));
      expect(game).toMatchObject({ phase: "over", winner: 0, hand });
      const before = JSON.stringify(game);
      advance(game, seededRng(1));
      expect(JSON.stringify(game)).toBe(before);
      for (const seat of ALL_SEATS) refuses(game, seat, pass);
    }
  });

  it("goes on while nobody is there yet", () => {
    const game = march([7, 9], 10);
    expect(game).toMatchObject({ phase: "result", winner: null, score: [9, 9] });
    advance(game, seededRng(1));
    expect(game).toMatchObject({ phase: "deal", winner: null, hand: 2, score: [9, 9] });
  });

  it("can be won by the side that didn't make trump", () => {
    const game = dealt(TWO);
    game.score = [9, 8];
    bid(game, order, bury("QH"));
    playTricks(game, "JS 9C TC 9S", "JC KD QC QS", "9H AH KC AC", "KH TD KS TH", "AS 9D AD JD");
    expect(game).toMatchObject({ winner: 1, score: [9, 10] });
  });
});

describe("house rule: ordering your partner up means going alone", () => {
  const rules = { partnerAlone: true };

  it("sends the dealer's partner alone, however they put it", () => {
    for (const move of [order, orderAlone]) {
      const game = dealt({ hands: PLAIN, up: PLAIN_UP, rules });
      bid(game, pass);
      expect(can(game)!.order).toEqual({ mustBeAlone: true });
      bid(game, move);
      expect(game).toMatchObject({ maker: 1, alone: true, phase: "play", buried: null });
      expect(viewFor(game, null).out).toEqual([3]);
    }
  });

  it("leaves the others alone, and everyone in round two", () => {
    for (const passes of [0, 2, 3]) {
      const game = dealt({ hands: PLAIN, up: PLAIN_UP, rules });
      for (let i = 0; i < passes; i++) bid(game, pass);
      expect(can(game)!.order).toEqual({ mustBeAlone: false });
      bid(game, order);
      expect(game).toMatchObject({ maker: passes, alone: false, phase: "discard" });
    }
    const game = dealt({ hands: PLAIN, up: PLAIN_UP, rules });
    bid(game, pass, pass, pass, pass, pass, name("D"));
    expect(game).toMatchObject({ maker: 1, alone: false, phase: "play" });
  });

  it("is off unless asked for", () => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP });
    bid(game, pass);
    expect(can(game)!.order).toEqual({ mustBeAlone: false });
  });
});

describe("house rule: you need a card of the suit you call", () => {
  const rules = { mustHold: true };
  /** Hearts turned up. Seat 0 has none, seat 1 only the left bower, seat 2 one heart, and the dealer none. */
  const HEARTS_UP: Layout = { hands: ["9C TC QC 9S TS", "JD KC AC QS KS", "9H 9D TD JC JS", "QD KD AD AS KH"], up: "AH", rules };
  const DEALER_WITHOUT: Layout = { hands: ["9C TC QC 9S TS", "JD KC AC QS KS", "9H 9D TD JC JS", "QD KD AD AS JH"], up: "KH", rules };

  it("keeps a hand without the suit from ordering it up", () => {
    const game = dealt(HEARTS_UP);
    expect(can(game)).toEqual({ pass: true });
    refuses(game, 0, order);
    refuses(game, 0, orderAlone);
  });

  it("counts the left bower", () => {
    const game = dealt(HEARTS_UP);
    bid(game, pass);
    expect(can(game)!.order).toBeDefined();
    bid(game, order);
    expect(game).toMatchObject({ maker: 1, trump: "H" });
  });

  it("always lets the dealer pick the card up", () => {
    const game = dealt({ ...HEARTS_UP, hands: ["9C TC QC 9S TS", "JD KC AC QS KS", "9H TH KH JC JS", "QD KD AD AS 9D"] });
    expect(game.hands[3].some((card) => TRUMPS.H.includes(card))).toBe(false);
    bid(game, pass, pass, pass);
    expect(can(game)!.order).toBeDefined();
    bid(game, order);
    expect(game).toMatchObject({ maker: 3, trump: "H", phase: "discard" });
  });

  it("only offers the suits a hand holds in round two, left bowers included", () => {
    const game = dealt(DEALER_WITHOUT);
    bid(game, pass, pass, pass, pass);
    expect(can(game)!.name!.slice().sort()).toEqual(["C", "S"]);
    refuses(game, 0, name("D"));
    bid(game, pass);
    // The jack of diamonds is a diamond.
    expect(can(game)!.name!.slice().sort()).toEqual(["C", "D", "S"]);
    bid(game, pass, pass);
    // Seat 3 has the jack of hearts, which would be the left bower in diamonds, and no club or black jack.
    expect(can(game)!.name!.slice().sort()).toEqual(["D", "S"]);
    refuses(game, 3, name("C"));
    refuses(game, 3, name("H"));
  });

  it("lets a hand with only a left bower name that suit", () => {
    const game = dealt({ hands: ["9H TH QH KH JH", "9C TC QC KC AC", "9S TS QS KS AS", "9D TD QD KD AD"], up: "AH", rules });
    bid(game, pass, pass, pass, pass);
    expect(can(game)!.name).toEqual(["D"]);
    refuses(game, 0, name("S"));
    bid(game, name("D"));
    expect(game.trump).toBe("D");
  });

  it("lets a stuck dealer without any open suit name any of them, but nobody else", () => {
    // The dealer is stuck with five hearts under the jack of hearts.
    const hands: Hands = ["9C TC QC KC AC", "9S TS QS KS AS", "9D TD QD KD AD", "9H TH QH KH AH"];
    const stuck = dealt({ hands, up: "JH", rules });
    bid(stuck, pass, pass, pass, pass, pass, pass, pass);
    expect(can(stuck)).toMatchObject({ pass: false });
    expect(can(stuck)!.name!.slice().sort()).toEqual(["C", "D", "S"]);
    refuses(stuck, 3, pass);
    refuses(stuck, 3, name("H"));
    bid(stuck, name("C"));
    expect(stuck).toMatchObject({ trump: "C", maker: 3 });

    // The same hand in another chair, or for a dealer who may pass, has nothing to name.
    const elsewhere = dealt({ dealer: 2, hands, up: "JH", rules });
    bid(elsewhere, pass, pass, pass, pass);
    expect(can(elsewhere)).toMatchObject({ pass: true, name: [] });
    for (const suit of ALL_SUITS) refuses(elsewhere, 3, name(suit));
    const free = dealt({ hands, up: "JH", rules: { ...rules, stick: false } });
    bid(free, pass, pass, pass, pass, pass, pass, pass);
    for (const suit of ALL_SUITS) refuses(free, 3, name(suit));
    bid(free, pass);
    expect(free.phase).toBe("thrown");
  });

  it("is off unless asked for", () => {
    const game = dealt({ ...HEARTS_UP, rules: {} });
    bid(game, order);
    expect(game).toMatchObject({ maker: 0, trump: "H" });
  });
});

describe("house rule: a farmer's hand", () => {
  const rules = { farmers: true };
  /** Seats 0 and 1 both have a farmer's hand, seat 2 has two low cards. The kitty is TH JD QC. */
  const LOW: Layout = { hands: ["9C TC 9D AS KS", "9H 9S TS TD AC", "JC JS QS QD KC", "JH QH KH AD KD"], up: "AH", rules };

  it("swaps three nines and tens for the kitty, and the player still gets to bid", () => {
    const game = dealt(LOW);
    expect(sorted(can(game)!.farmer!)).toEqual(sorted(cards("9C TC 9D")));
    bid(game, farmer);
    expect(sorted(game.hands[0])).toEqual(sorted(cards("TH JD QC AS KS")));
    expect(sorted(game.kitty)).toEqual(sorted(cards("9C TC 9D")));
    expect(game).toMatchObject({ phase: "order", turn: 0, farmer: 0 });
    expect(can(game)).toMatchObject({ pass: true, order: { mustBeAlone: false } });
    bid(game, order);
    expect(game).toMatchObject({ maker: 0, trump: "H" });
  });

  it("can only be done once in a hand, by one player", () => {
    const game = dealt(LOW);
    bid(game, farmer);
    refuses(game, 0, farmer);
    bid(game, pass);
    expect(can(game)!.farmer).toBeUndefined();
    refuses(game, 1, farmer);
  });

  it("is still open to the next player if the first one lets it go", () => {
    const game = dealt(LOW);
    bid(game, pass);
    const given = can(game)!.farmer!;
    expect(new Set(given).size).toBe(3);
    // With four low cards, exactly three of them go.
    for (const card of given) expect(cards("9H 9S TS TD")).toContain(card);
    bid(game, farmer);
    expect(sorted(game.kitty)).toEqual(sorted(given));
    expect(game.hands[1]).toHaveLength(5);
    expect(game.hands[1]).toEqual(expect.arrayContaining(cards("TH JD QC AC")));
    expect(game).toMatchObject({ turn: 1, farmer: 1 });
  });

  it("needs three nines or tens", () => {
    const game = dealt({ hands: ["9C TC JD AS KS", "9H 9S TS TD AC", "JC JS QS QD KC", "JH QH KH AD KD"], up: "AH", rules });
    expect(can(game)!.farmer).toBeUndefined();
    refuses(game, 0, farmer);
  });

  it("works for the dealer too, but only on their own turn", () => {
    const game = dealt({ ...LOW, dealer: 0 });
    refuses(game, 0, farmer);
    bid(game, pass, pass, pass, farmer);
    expect(game).toMatchObject({ farmer: 0, turn: 0, phase: "order" });
    bid(game, order);
    expect(game.hands[0]).toHaveLength(6);
  });

  it("is over once the card has been turned down", () => {
    const game = dealt(LOW);
    bid(game, pass, pass, pass, pass);
    refuses(game, 0, farmer);
  });

  it("is open again in the next hand", () => {
    const game = dealt({ ...LOW, rules: { farmers: true, stick: false } });
    bid(game, farmer, pass, pass, pass, pass, pass, pass, pass, pass);
    advance(game, seededRng(1));
    expect(game).toMatchObject({ phase: "deal", farmer: null });
  });

  it("is off unless asked for", () => {
    const game = dealt({ ...LOW, rules: {} });
    expect(can(game)!.farmer).toBeUndefined();
    refuses(game, 0, farmer);
  });
});

describe("house rule: defending alone", () => {
  const rules = { defendAlone: true };

  it("asks the opponents in turn, from the maker's left, and plays three-handed if both say no", () => {
    for (const maker of ALL_SEATS) {
      const game = dealt({ dealer: 1, hands: PLAIN, up: PLAIN_UP, rules });
      bid(game, pass, pass, pass, pass);
      while (game.turn !== maker) bid(game, pass);
      bid(game, name("S", true));
      expect(game).toMatchObject({ phase: "defend", turn: (maker + 1) % 4 });
      expect(can(game)).toEqual({ defend: true });
      refuses(game, ((maker + 3) % 4) as Seat, defend(true));
      refuses(game, game.turn, pass);
      bid(game, defend(false));
      expect(game).toMatchObject({ phase: "defend", turn: (maker + 3) % 4 });
      bid(game, defend(false));
      expect(game).toMatchObject({ phase: "play", loneDefender: null });
      expect(viewFor(game, null).out).toEqual([(maker + 2) % 4]);
    }
  });

  it("puts the other defender's cards down as soon as one says yes", () => {
    for (const second of [false, true]) {
      const game = dealt({ ...FIVE, rules });
      bid(game, orderAlone, bury("9C"));
      if (second) bid(game, defend(false));
      bid(game, defend(true));
      expect(game).toMatchObject({ phase: "play", loneDefender: second ? 3 : 1 });
      expect(viewFor(game, null).out).toEqual(second ? [1, 2] : [2, 3]);
      bid(game, put("JS"), put(second ? "9S" : "9H"));
      expect(game.phase).toBe("trick");
      expect(game.tricks[0].plays).toHaveLength(2);
    }
  });

  it("lets the dealer bury before anyone is asked", () => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP, rules });
    bid(game, orderAlone);
    expect(game.phase).toBe("discard");
    bid(game, bury("QC"));
    expect(game).toMatchObject({ phase: "defend", turn: 1 });
  });

  it("asks straight away when the dealer's partner went alone", () => {
    const game = dealt({ hands: PLAIN, up: PLAIN_UP, rules });
    bid(game, pass, orderAlone);
    expect(game).toMatchObject({ phase: "defend", turn: 2, buried: null });
    bid(game, defend(true));
    expect(viewFor(game, null).out).toEqual([0, 3]);
    expect(game.turn).toBe(1);
  });

  it("isn't asked when nobody is alone, or when the rule is off", () => {
    const together = dealt({ ...FIVE, rules });
    bid(together, order, bury("9C"));
    expect(together.phase).toBe("play");
    const off = dealt(FIVE);
    bid(off, orderAlone, bury("9C"));
    expect(off.phase).toBe("play");
    refuses(off, 0, defend(true));
  });
});

/* ------------------------------------------------------------------ */
/* Random games next to a referee                                      */
/* ------------------------------------------------------------------ */

/** Fails with the position spelled out. Much cheaper than `expect` in a loop of a million steps. */
function check(ok: boolean, game: Game, what: string): asserts ok {
  if (!ok) throw new Error(`${what}\n${JSON.stringify(game)}`);
}

/** The referee's own idea of which cards may follow the first card of a trick. */
function mayFollow(hand: readonly Card[], trump: Suit, trick: readonly Play[]): Card[] {
  if (!trick.length) return hand.slice();
  const first = trick[0].card;
  const trumps = TRUMPS[trump];
  const follow = trumps.includes(first) ? hand.filter((c) => trumps.includes(c)) : hand.filter((c) => c[1] === first[1] && !trumps.includes(c));
  return follow.length ? follow : hand.slice();
}

/** The referee's own idea of who takes a trick: look for the best trump, then for the best card of the led suit. */
function takenBy(plays: readonly Play[], trump: Suit): Seat {
  const led = plays[0].card[1];
  for (const card of [...TRUMPS[trump], ...cards(`A${led} K${led} Q${led} J${led} T${led} 9${led}`)]) {
    const play = plays.find((p) => p.card === card);
    if (play) return play.seat;
  }
  throw new Error("Nobody took the trick.");
}

/** Everything the seat whose turn it is may do, from the rules alone. */
function refereeMoves(game: Game): Move[] {
  const { rules, turn, dealer } = game;
  const hand = game.hands[turn];
  const has = (suit: Suit) => hand.some((card) => TRUMPS[suit].includes(card));
  const turned = game.up[1] as Suit;
  switch (game.phase) {
    case "order": {
      const moves: Move[] = [pass];
      if (!rules.mustHold || turn === dealer || has(turned)) {
        if (!rules.partnerAlone || turn !== (dealer + 2) % 4) moves.push({ t: "order", alone: false });
        moves.push(orderAlone);
      }
      if (rules.farmers && game.farmer === null && hand.filter((card) => "9T".includes(card[0])).length >= 3) moves.push(farmer);
      return moves;
    }
    case "name": {
      const stuck = rules.stick && turn === dealer;
      const open = ALL_SUITS.filter((suit) => suit !== turned);
      const held = open.filter(has);
      const suits = !rules.mustHold || (stuck && !held.length) ? open : held;
      return [...(stuck ? [] : [pass]), ...suits.flatMap((suit) => [name(suit), name(suit, true)])];
    }
    case "discard":
      return hand.map(bury);
    case "defend":
      return [defend(false), defend(true)];
    case "play":
      return mayFollow(hand, game.trump!, game.trick).map(put);
    default:
      return [];
  }
}

/** The same list, but as a player's phone would offer it. */
function offered(choices: Choices): Move[] {
  return [
    ...(choices.pass ? [pass] : []),
    ...(choices.order ? (choices.order.mustBeAlone ? [orderAlone] : [{ t: "order", alone: false } as Move, orderAlone]) : []),
    ...(choices.farmer ? [farmer] : []),
    ...(choices.name ?? []).flatMap((suit) => [name(suit), name(suit, true)]),
    ...(choices.discard ?? []).map(bury),
    ...(choices.defend ? [defend(false), defend(true)] : []),
    ...(choices.play ?? []).map(put),
  ];
}

const spell = (move: Move): string =>
  [move.t, "suit" in move ? move.suit : "", "card" in move ? move.card : "", "alone" in move && move.alone ? "alone" : ""].join(" ");
const spellAll = (moves: Move[]): string => moves.map(spell).sort().join(", ");

/** Every move anyone could think of sending. */
const EVERY_MOVE: Move[] = [
  pass,
  { t: "order", alone: false },
  orderAlone,
  farmer,
  defend(false),
  defend(true),
  ...ALL_SUITS.flatMap((suit) => [name(suit), name(suit, true)]),
  ...DECK.flatMap((card) => [bury(card), put(card)]),
];

const BIT = new Map(DECK.map((card, i) => [card, 1 << i]));
const FULL_DECK = (1 << 24) - 1;

/** Things that are true at every moment of every hand. */
function inspect(game: Game): void {
  const { phase, dealer } = game;
  if (phase === "cut") return;
  const out = ALL_SEATS.filter((seat) => sitsOut(game, seat));

  // Each of the 24 cards is in exactly one place.
  let seen = 0;
  let count = 0;
  const see = (card: Card) => {
    seen |= BIT.get(card)!;
    count++;
  };
  for (const hand of game.hands) hand.forEach(see);
  game.kitty.forEach(see);
  if (game.upState !== "taken") see(game.up);
  if (game.buried !== null) see(game.buried);
  for (const trick of game.tricks) for (const play of trick.plays) see(play.card);
  if (phase === "play") for (const play of game.trick) see(play.card);
  check(count === 24 && seen === FULL_DECK, game, "The cards don't add up to one deck.");

  // Nobody has more or fewer cards than they should.
  for (const seat of ALL_SEATS) {
    const played = out.includes(seat) ? 0 : game.tricks.length + (phase === "play" && game.trick.some((play) => play.seat === seat) ? 1 : 0);
    const extra = phase === "discard" && seat === dealer ? 1 : 0;
    check(game.hands[seat].length === 5 - played + extra, game, `Seat ${seat} has the wrong number of cards.`);
  }

  // Only a maker's partner and a lone defender's partner sit out.
  const expected = game.alone ? [(game.maker! + 2) % 4, ...(game.loneDefender === null ? [] : [(game.loneDefender + 2) % 4])] : [];
  check(out.join() === expected.sort().join(), game, "The wrong seats sit out.");
  const waiting = awaiting(game);
  check(waiting === null || !out.includes(waiting), game, "It is the turn of a seat that sits out.");
  for (const seat of ALL_SEATS) check((viewFor(game, seat).me!.can !== null) === (seat === waiting), game, "The wrong seat is asked.");

  // Bids go round from the dealer's left, and tricks from whoever leads.
  for (const [i, call] of game.calls.entries()) check(call.seat === (dealer + 1 + i) % 4, game, "Someone bid out of turn.");
  const round = (from: number) => [0, 1, 2, 3].map((step) => ((from + step) % 4) as Seat).filter((seat) => !out.includes(seat));
  let leader = round(dealer + 1)[0];
  for (const trick of game.tricks) {
    check(trick.plays.map((play) => play.seat).join() === round(leader).join(), game, "Someone played out of turn.");
    check(trick.winner === takenBy(trick.plays, game.trump!), game, "The wrong player took a trick.");
    leader = trick.winner;
  }
  if (phase === "play") {
    const seats = round(leader);
    check(game.trick.every((play, i) => play.seat === seats[i]) && game.turn === seats[game.trick.length], game, "Someone plays out of turn.");
  }
  check(phase === "over" || phase === "result" || (game.winner === null && game.tricks.length <= 5), game, "The game went on after it was won.");
}

/** A finished hand, scored by the referee. Returns what the makers did. */
function inspectResult(game: Game, before: readonly [number, number]): ResultKind {
  const makers = game.maker! % 2;
  const took = game.tricks.filter((trick) => trick.winner % 2 === makers).length;
  const euchred = took < 3;
  const points = euchred ? (game.loneDefender === null ? 2 : 4) : took < 5 ? 1 : game.alone ? 4 : 2;
  const team = euchred ? 1 - makers : makers;
  check(game.tricks.length === 5, game, "A hand has five tricks.");
  check(game.score[team] === before[team] + points && game.score[1 - team] === before[1 - team], game, "The score is wrong.");
  check(game.result!.points === points && game.result!.team === team, game, "The result is wrong.");
  check(game.history.at(-1)!.points === points && game.history.at(-1)!.score.join() === game.score.join(), game, "The history is wrong.");
  check((game.winner !== null) === game.score[team] >= game.rules.target, game, "The game should end when a side reaches the target, and only then.");
  check(game.winner === null || game.winner === team, game, "The wrong side won.");
  return game.result!.kind;
}

const anyRules = (rng: Rng): HouseRules => ({
  target: pickOne([3, 5, 7, 10, 11], rng),
  stick: rng() < 0.5,
  partnerAlone: rng() < 0.5,
  farmers: rng() < 0.5,
  mustHold: rng() < 0.5,
  defendAlone: rng() < 0.5,
});

/** How the players of one game behave. Shy ones pass a lot, and keen ones play their best card, so that every kind of hand comes up. */
interface Mood {
  shy: number;
  keen: boolean;
}

const strength = (card: Card, trump: Suit): number => (TRUMPS[trump].includes(card) ? 20 - TRUMPS[trump].indexOf(card) : "9TJQKA".indexOf(card[0]));

/** Any legal move, in the mood of the table. Passing aside, it picks a kind of move first, so that four suits don't drown out the rest. */
function anyMove(game: Game, moves: Move[], mood: Mood, rng: Rng): Move {
  if (game.phase === "play" && mood.keen) {
    const trump = game.trump!;
    return moves.reduce((best, move) => ("card" in best && "card" in move && strength(move.card, trump) > strength(best.card, trump) ? move : best));
  }
  const others = moves.filter((move) => move.t !== "pass");
  if (!others.length || (others.length < moves.length && rng() < mood.shy)) return pass;
  const kind = pickOne([...new Set(others.map((move) => move.t))], rng);
  return pickOne(others.filter((move) => move.t === kind), rng);
}

/** Plays one random game from start to finish. `look` sees every position before it is left. */
function randomGame(seed: number, look: (game: Game, moves: Move[], rng: Rng) => void): Game {
  const rng = seededRng(seed);
  const game = newGame(anyRules(rng), rng);
  const mood: Mood = { shy: rng() * 0.95, keen: rng() < 0.5 };
  for (let step = 0; step < 50_000; step++) {
    if (game.phase === "over") {
      look(game, [], rng);
      return game;
    }
    const seat = awaiting(game);
    const moves = seat === null ? [] : offered(viewFor(game, seat).me!.can!);
    look(game, moves, rng);
    if (seat === null) advance(game, rng);
    else apply(game, seat, anyMove(game, moves, mood, rng));
  }
  throw new Error(`Game ${seed} never ended.`);
}

describe("random games", () => {
  it.each([0, 1, 2, 3])("obey the rules at every step (batch %i)", { timeout: 60_000 }, (batch) => {
    const kinds: Record<ResultKind, number> = { made: 0, march: 0, loner: 0, euchre: 0 };
    let thrown = 0;
    let swaps = 0;
    let duels = 0;
    let fours = 0;
    for (let i = 0; i < 1000; i++) {
      let score: [number, number] = [0, 0];
      let dealer: Seat | null = null;
      let hand = 0;
      let phase = "";
      const game = randomGame(batch * 100_000 + i, (now, moves) => {
        inspect(now);
        if (now.phase === "deal") {
          check(now.hand === hand + 1 && (dealer === null || now.dealer === (dealer + 1) % 4), now, "The deal passes to the left.");
          ({ dealer, hand } = now);
        }
        if (now.phase === "result" && phase !== "result") {
          kinds[inspectResult(now, score)]++;
          if (now.loneDefender !== null) duels++;
          if (now.result!.kind === "euchre" && now.result!.points === 4) fours++;
          score = [...now.score];
        }
        check(now.score[0] === score[0] && now.score[1] === score[1], now, "The score changed in the middle of a hand.");
        if (awaiting(now) !== null) {
          const [given, right] = [spellAll(moves), spellAll(refereeMoves(now))];
          check(given === right, now, `Offered ${given}, but the rules say ${right}.`);
        }
        if (now.phase === "thrown") thrown++;
        if (now.farmer !== null && now.phase === "deal") throw new Error("A new hand starts without a farmer.");
        if (now.phase === "result" && now.farmer !== null) swaps++;
        phase = now.phase;
      });
      const reached = game.score.filter((points) => points >= game.rules.target);
      check(reached.length === 1 && game.score[game.winner!] >= game.rules.target, game, "Exactly one side wins.");
      check(game.history.length === game.stats.reduce((sum, seat) => sum + seat.calls, 0), game, "Every finished hand has one maker.");
      check(game.stats.reduce((sum, seat) => sum + seat.tricks, 0) === 5 * game.history.length, game, "Every finished hand has five tricks.");
    }
    // Everything the tests above are about has to have come up, or they prove nothing.
    for (const seen of [...Object.values(kinds), thrown, swaps, duels, fours]) expect(seen).toBeGreaterThan(20);
  });

  it("turn down every move the rules don't allow, and stay as they were", { timeout: 60_000 }, () => {
    const phases = new Set<string>();
    for (let seed = 0; seed < 120; seed++) {
      randomGame(700_000 + seed, (game, _, rng) => {
        if (randInt(rng, 12) !== 0) return;
        phases.add(game.phase);
        const before = JSON.stringify(game);
        const waiting = awaiting(game);
        const legal = new Set(waiting === null ? [] : refereeMoves(game).map(spell));
        // Ordering up without a word about going alone is understood as alone, so it isn't a mistake.
        if (legal.has(spell(orderAlone))) legal.add(spell(order));
        for (const seat of ALL_SEATS) {
          for (const move of EVERY_MOVE) {
            if (seat === waiting && legal.has(spell(move))) continue;
            let error: unknown = null;
            try {
              apply(game, seat, move);
            } catch (caught) {
              error = caught;
            }
            check(error instanceof IllegalMove, game, `Seat ${seat} got away with "${spell(move)}".`);
          }
          viewFor(game, seat);
        }
        if (waiting !== null) advance(game, rng);
        check(JSON.stringify(game) === before, game, `Something changed. It was\n${before}\nand is now`);
      });
    }
    expect([...phases].sort()).toEqual(["cut", "deal", "defend", "discard", "name", "order", "over", "play", "result", "thrown", "trick"]);
  });

  it("allow every move the rules allow", { timeout: 60_000 }, () => {
    for (let seed = 0; seed < 60; seed++) {
      randomGame(800_000 + seed, (game, _, rng) => {
        const seat = awaiting(game);
        if (seat === null || randInt(rng, 5) !== 0) return;
        for (const move of refereeMoves(game)) {
          const copy = structuredClone(game);
          apply(copy, seat, move);
          inspect(copy);
        }
      });
    }
  });
});
