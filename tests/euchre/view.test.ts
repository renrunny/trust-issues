/**
 * Secrecy at the Euchre table.
 *
 * These tests walk random games and build the view of the TV and of all four
 * phones at every step. Every card in a view has to be one that its reader
 * already knows about, worked out here from what happened at the table. Then
 * the hidden cards are mixed up behind the reader's back, and nothing in the
 * view may change.
 */

import { describe, expect, it } from "vitest";
import { pickOne, randInt, seededRng, shuffle, type Rng } from "@/game/rng";
import { DECK, type Card } from "@/games/euchre/cards";
import {
  advance,
  apply,
  awaiting,
  dealCards,
  DEFAULT_RULES,
  newGame,
  type Game,
  type HouseRules,
  type Move,
  type Seat,
} from "@/games/euchre/engine";
import { viewFor, type Choices, type TableView } from "@/games/euchre/view";

const ALL_SEATS: readonly Seat[] = [0, 1, 2, 3];
/** The four phones, and the TV. */
const READERS: readonly (Seat | null)[] = [0, 1, 2, 3, null];

const cards = (text: string): Card[] => text.split(" ") as Card[];
const sorted = (list: readonly Card[]): Card[] => list.slice().sort();
const other = (list: readonly Card[], than: readonly Card[]): Card[] => list.filter((card) => !than.includes(card));

/** Every card spelled out anywhere in a piece of data, once each. */
const cardsIn = (data: unknown): Card[] => sorted([...new Set((JSON.stringify(data).match(/(?<=")[9TJQKA][CDHS](?=")/g) ?? []) as Card[])]);

/** A view without the cards that were turned over to find the first dealer. Everyone saw those, and they mustn't cover for a leak. */
const withoutCut = (view: TableView): TableView => ({ ...view, cut: [] });

/* ------------------------------------------------------------------ */
/* Walking through random games                                        */
/* ------------------------------------------------------------------ */

/** What only one seat found out this hand, noted down as it happened rather than read back from the game. */
interface Secrets {
  buried: Card[];
  /** Who swapped a farmer's hand, and the three cards they gave away. */
  farmer: Seat | null;
  given: Card[];
}

const noSecrets = (): Secrets => ({ buried: [], farmer: null, given: [] });

function movesFrom(can: Choices): Move[] {
  return [
    ...(can.pass ? [{ t: "pass" } as Move] : []),
    ...(can.order ? [{ t: "order", alone: can.order.mustBeAlone } as Move, { t: "order", alone: true } as Move] : []),
    ...(can.farmer ? [{ t: "farmer" } as Move] : []),
    ...(can.name ?? []).flatMap((suit): Move[] => [{ t: "name", suit, alone: false }, { t: "name", suit, alone: true }]),
    ...(can.discard ?? []).map((card): Move => ({ t: "discard", card })),
    ...(can.defend ? [{ t: "defend", alone: false } as Move, { t: "defend", alone: true } as Move] : []),
    ...(can.play ?? []).map((card): Move => ({ t: "play", card })),
  ];
}

/** Plays a random game and shows every position to `look`. */
function walk(seed: number, look: (game: Game, secrets: Secrets, rng: Rng) => void): void {
  const rng = seededRng(seed);
  const flag = () => rng() < 0.5;
  const rules: HouseRules = { target: 5, stick: flag(), partnerAlone: flag(), farmers: flag(), mustHold: flag(), defendAlone: flag() };
  const game = newGame(rules, rng);
  let secrets = noSecrets();
  while (game.phase !== "over") {
    look(game, secrets, rng);
    const seat = awaiting(game);
    if (seat === null) {
      const { hand } = game;
      advance(game, rng);
      if (game.hand !== hand) secrets = noSecrets();
      continue;
    }
    const moves = movesFrom(viewFor(game, seat).me!.can!);
    const move = moves[0].t === "pass" && rng() < 0.6 ? moves[0] : pickOne(moves, rng);
    const before = game.hands[seat].slice();
    apply(game, seat, move);
    if (move.t === "discard") secrets.buried = [move.card];
    if (move.t === "farmer") secrets = { ...secrets, farmer: seat, given: other(before, game.hands[seat]) };
  }
  look(game, secrets, rng);
}

const finished = (game: Game): boolean => game.phase === "result" || game.phase === "over";

/** The cards this reader has seen, by the rules of the table. Leaves the cut cards out: those are checked on their own. */
function knownTo(reader: Seat | null, game: Game, secrets: Secrets): Card[] {
  if (game.phase === "cut") return [];
  const open = [game.up, ...game.tricks.flatMap((trick) => trick.plays.map((play) => play.card)), ...game.trick.map((play) => play.card)];
  const own = reader === null ? [] : game.hands[reader];
  const noted = [...(reader !== null && reader === game.dealer ? secrets.buried : []), ...(reader !== null && reader === secrets.farmer ? secrets.given : [])];
  // Once the hand is over, everything left is turned face up.
  const after = finished(game) ? [...game.kitty, ...secrets.buried, ...game.hands.flat()] : [];
  return sorted([...new Set([...open, ...own, ...noted, ...after])]);
}

const place = (reader: Seat | null, game: Game): string => `${reader === null ? "the TV" : `seat ${reader}`} during "${game.phase}" of hand ${game.hand}`;

/**
 * The same position with everything this reader can't see dealt out differently.
 * The turned card stays where it is, because everyone saw where it went.
 */
function mixedUp(game: Game, reader: Seat | null, rng: Rng): Game {
  const twin = structuredClone(game);
  const hidden = (card: Card) => card !== game.up;
  const piles: Card[][] = ALL_SEATS.filter((seat) => seat !== reader).map((seat) => twin.hands[seat]);
  if (reader === null || reader !== game.farmer) piles.push(twin.kitty);
  const buried = twin.buried === null ? [] : [twin.buried];
  if (reader !== game.dealer) piles.push(buried);
  const deck = shuffle(piles.flat().filter(hidden), rng);
  for (const pile of piles) for (const [i, card] of pile.entries()) if (hidden(card)) pile[i] = deck.pop()!;
  if (buried.length) twin.buried = buried[0];
  return twin;
}

describe("random positions", () => {
  it("show each phone and the TV exactly the cards they have seen", { timeout: 60_000 }, () => {
    const phases = new Set<string>();
    let looks = 0;
    for (let seed = 0; seed < 250; seed++) {
      walk(seed, (game, secrets) => {
        phases.add(game.phase);
        for (const reader of READERS) {
          const view = viewFor(game, reader);
          const known = knownTo(reader, game, secrets).join(" ");
          const shown = cardsIn(withoutCut(view)).join(" ");
          if (shown !== known) throw new Error(`${place(reader, game)}: the view shows ${shown}\nbut the reader knows ${known}`);
          if (view.cut !== game.cut) expect(view.cut).toEqual(game.cut);
          looks++;
        }
      });
    }
    expect([...phases].sort()).toEqual(["cut", "deal", "defend", "discard", "name", "order", "over", "play", "result", "thrown", "trick"]);
    expect(looks).toBeGreaterThan(50_000);
  });

  it("look the same when only hidden cards differ", { timeout: 60_000 }, () => {
    let different = 0;
    for (let seed = 0; seed < 400; seed++) {
      walk(5000 + seed, (game, _, rng) => {
        if (game.phase === "cut" || finished(game) || randInt(rng, 4) !== 0) return;
        const reader = pickOne(READERS, rng);
        const twin = mixedUp(game, reader, rng);
        if (JSON.stringify(twin) !== JSON.stringify(game)) different++;
        const [mine, theirs] = [viewFor(game, reader), viewFor(twin, reader)].map((view) => JSON.stringify(view));
        if (mine !== theirs) throw new Error(`${place(reader, game)}: the view gives something away.\n${mine}\n${theirs}`);
      });
    }
    expect(different).toBeGreaterThan(5000);
  });

  it("only tell a phone what it can do itself, and the TV nothing about hands", { timeout: 60_000 }, () => {
    for (let seed = 0; seed < 60; seed++) {
      walk(9000 + seed, (game, secrets) => {
        const waiting = awaiting(game);
        for (const reader of READERS) {
          const view = viewFor(game, reader);
          expect(view.turn).toBe(waiting);
          expect(view.counts).toEqual(game.hands.map((hand) => hand.length));
          if (reader === null) {
            expect(view.me).toBeNull();
            continue;
          }
          expect(view.me!.seat).toBe(reader);
          expect(sorted(view.me!.hand)).toEqual(sorted(game.hands[reader]));
          expect(view.me!.can !== null).toBe(reader === waiting);
          expect(view.me!.buried).toBe(reader === game.dealer ? (secrets.buried[0] ?? null) : null);
          expect(sorted(view.me!.swapped ?? [])).toEqual(reader === secrets.farmer ? sorted(secrets.given) : []);
        }
      });
    }
  });
});

/* ------------------------------------------------------------------ */
/* One secret at a time                                                */
/* ------------------------------------------------------------------ */

type Hands = readonly [string, string, string, string];

/** A game with seat 3 dealing these hands, seat 0 first. The three cards nobody has are the kitty. */
function dealt(hands: Hands, up: string, rules: Partial<HouseRules> = {}): Game {
  const game = newGame({ ...DEFAULT_RULES, ...rules }, seededRng(1));
  game.dealer = 3;
  const seen = [...hands.flatMap(cards), up as Card];
  if (new Set(seen).size !== 21) throw new Error("These hands can't come from one deck.");
  dealCards(game, [...seen, ...other(DECK, seen)]);
  advance(game, seededRng(2));
  return game;
}

function bid(game: Game, ...moves: Move[]): void {
  for (const move of moves) apply(game, awaiting(game)!, move);
}

/** Plays cards in the order they fall, clearing each finished trick. */
function playCards(game: Game, text: string): void {
  for (const card of cards(text)) {
    apply(game, game.turn, { t: "play", card });
    if (game.phase === "trick") advance(game, seededRng(3));
  }
}

/** Seat 0 can take all five tricks in spades. The kitty is TS JH AD. */
const FIVE: Hands = ["JS JC AS KS QS", "9H TH QH KH AH", "9D TD JD QD KD", "9C TC QC KC AC"];
const KITTY = cards("AD JH TS");
const pass: Move = { t: "pass" };

describe("what stays secret", () => {
  it("hides every hand from the TV while the cards are being dealt and the bidding goes round", () => {
    const game = dealt(FIVE, "9S");
    for (let i = 0; i < 4; i++) {
      const view = withoutCut(viewFor(game, null));
      expect(cardsIn(view)).toEqual(["9S"]);
      bid(game, pass);
    }
  });

  it("doesn't show the turned card before the first hand", () => {
    for (const reader of READERS) {
      const view = viewFor(newGame(DEFAULT_RULES, seededRng(4)), reader);
      expect(view.up).toBeNull();
      expect(view.cut.length).toBeGreaterThan(0);
      expect(view.me?.hand ?? []).toEqual([]);
    }
  });

  it("tells only the dealer what was buried, until the hand is over", () => {
    const game = dealt(FIVE, "9S");
    bid(game, { t: "order" }, { t: "discard", card: "TC" });
    const readers = (view: (reader: Seat | null) => TableView) => READERS.filter((reader) => cardsIn(withoutCut(view(reader))).includes("TC"));
    expect(readers((reader) => viewFor(game, reader))).toEqual([3]);
    expect(viewFor(game, 3).me!.buried).toBe("TC");
    playCards(game, "JS 9H 9D 9S JC TH TD 9C AS QH JD QC KS KH QD KC QS AH KD");
    expect(readers((reader) => viewFor(game, reader))).toEqual([3]);
    // The last card of the last trick.
    apply(game, 3, { t: "play", card: "AC" });
    expect(game.phase).toBe("trick");
    expect(readers((reader) => viewFor(game, reader))).toEqual([3]);
    for (const reader of READERS) expect(viewFor(game, reader).shown).toBeNull();
    advance(game, seededRng(1));
    expect(game.phase).toBe("result");
    expect(readers((reader) => viewFor(game, reader))).toEqual([0, 1, 2, 3, null]);
    for (const reader of READERS) {
      const { shown } = viewFor(game, reader);
      expect(shown).toMatchObject({ buried: "TC", satOut: [] });
      expect(sorted(shown!.kitty)).toEqual(KITTY);
    }
  });

  it("doesn't say whether the dealer kept the turned card or buried it", () => {
    const [kept, gone] = (["TC", "9S"] as const).map((card) => {
      const game = dealt(FIVE, "9S");
      bid(game, { t: "order" }, { t: "discard", card });
      return game;
    });
    for (const reader of [0, 1, 2, null] as const) {
      const [one, two] = [viewFor(kept, reader), viewFor(gone, reader)];
      expect(one).toEqual(two);
      expect(one.up).toBe("9S");
    }
    expect(viewFor(kept, 3)).not.toEqual(viewFor(gone, 3));
  });

  it("keeps a sat-out hand to its owner until the hand is over", () => {
    const game = dealt(FIVE, "9S");
    bid(game, { t: "order", alone: true }, { t: "discard", card: "9C" });
    const down = cards(FIVE[2]);
    for (const reader of READERS) {
      const seen = cardsIn(withoutCut(viewFor(game, reader))).filter((card) => down.includes(card));
      expect(seen).toEqual(reader === 2 ? sorted(down) : []);
    }
    playCards(game, "JS 9H 9S JC TH TC AS QH QC KS KH KC QS AH AC");
    expect(game.phase).toBe("result");
    for (const reader of READERS) {
      const { satOut } = viewFor(game, reader).shown!;
      expect(satOut.map(({ seat, cards: hand }) => [seat, sorted(hand)])).toEqual([[2, sorted(down)]]);
    }
  });

  it("shows both sat-out hands after a lone defence", () => {
    const game = dealt(FIVE, "9S", { defendAlone: true });
    bid(game, { t: "order", alone: true }, { t: "discard", card: "9C" }, { t: "defend", alone: true });
    playCards(game, "JS 9H JC TH AS QH KS KH QS AH");
    expect(viewFor(game, null).shown!.satOut.map(({ seat }) => seat)).toEqual([2, 3]);
    expect(cardsIn(withoutCut(viewFor(game, null)))).toEqual(sorted(DECK));
  });

  it("shows a farmer's swap to the farmer alone, and tells the rest only who did it", () => {
    const game = dealt(["9C TC 9D AS KS", "9H 9S TS TD AC", "JC JS QS QD KC", "JH QH KH AD KD"], "AH", { farmers: true });
    expect(viewFor(game, 1).me!.can).toBeNull();
    for (const reader of [1, 2, 3, null] as const) expect(JSON.stringify(viewFor(game, reader).me?.can ?? null)).toBe("null");
    bid(game, { t: "farmer" });
    expect(sorted(viewFor(game, 0).me!.swapped!)).toEqual(sorted(cards("9C TC 9D")));
    for (const reader of [1, 2, 3, null] as const) {
      const view = withoutCut(viewFor(game, reader));
      expect(view.farmer).toBe(0);
      expect(view.me?.swapped ?? null).toBeNull();
      expect(cardsIn(view)).toEqual(sorted([...(reader === null ? [] : game.hands[reader]), "AH"]));
    }
  });

  it("doesn't turn anything over when a hand is thrown in", () => {
    const game = dealt(FIVE, "9S", { stick: false });
    bid(game, pass, pass, pass, pass, pass, pass, pass, pass);
    expect(game.phase).toBe("thrown");
    for (const reader of READERS) {
      const view = withoutCut(viewFor(game, reader));
      expect(view.shown).toBeNull();
      expect(cardsIn(view)).toEqual(sorted([...(reader === null ? [] : cards(FIVE[reader])), "9S"]));
    }
  });

  it("forgets the last hand once the next one is dealt", () => {
    const game = dealt(FIVE, "9S");
    bid(game, { t: "order" }, { t: "discard", card: "9C" });
    playCards(game, "JS 9H 9D 9S JC TH TD TC AS QH JD QC KS KH QD KC QS AH KD AC");
    advance(game, seededRng(8));
    expect(game.phase).toBe("deal");
    for (const reader of READERS) {
      const view = withoutCut(viewFor(game, reader));
      expect(view.shown).toBeNull();
      expect(cardsIn(view)).toEqual(sorted([...(reader === null ? [] : game.hands[reader]), game.up]));
    }
  });

  it("gives a player the same bidding to look at, whatever the others hold", () => {
    const rules: Partial<HouseRules> = { farmers: true, mustHold: true };
    // Seat 0 has the same hand twice. In the first deal seat 1 has a farmer's hand and seat 2 no spade at all.
    const one = dealt(["JC AS AH KD 9C", "9H TH TD QS KC", "QH KH JD QD AD", "TC QC AC TS KS"], "9S", rules);
    const two = dealt(["JC AS AH KD 9C", "JD QS KC QH AC", "KS TS QC 9D TC", "AD QD KH JH JS"], "9S", rules);
    const moves: Move[] = [pass, pass, pass, pass, pass, { t: "name", suit: "C" }];
    for (const move of moves) {
      expect(viewFor(one, 0)).toEqual(viewFor(two, 0));
      expect(viewFor(one, null)).toEqual(viewFor(two, null));
      bid(one, move);
      bid(two, move);
    }
    expect(one).toMatchObject({ phase: "play", turn: 0, maker: 1, trump: "C" });
    expect(viewFor(one, 0)).toEqual(viewFor(two, 0));
    expect(viewFor(one, null)).toEqual(viewFor(two, null));
  });
});

describe("reading a view", () => {
  it("doesn't change the game", () => {
    walk(12_345, (game) => {
      const before = JSON.stringify(game);
      for (const reader of READERS) viewFor(game, reader);
      expect(JSON.stringify(game)).toBe(before);
    });
  });
});
