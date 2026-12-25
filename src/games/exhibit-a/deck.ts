/** Chooses which six orders share a board. Server only, because it reads the orders. */

import { pickOne, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Order } from "./content/orders";
import { ORDERS } from "./content/orders";
import { PEOPLE } from "./content/people";
import { BOARD_SIZE } from "./engine";

/** What one board needs, before anybody knows who gets which. */
export interface Deal {
  /** Six orders, or three for the last round, where every order comes with two names. */
  orders: string[];
  /** What each of the six can be swapped for, or "" if nothing suitable is left. Same feel, so the board stays balanced. */
  spares: string[];
}

const BY_ID: ReadonlyMap<string, Order> = new Map([...ORDERS, ...PEOPLE].map((o) => [o.id, o]));

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/**
 * A card on the board is an order, and in the last round an order with a
 * person: "p-fire@p2". The game passes cards around, never bare orders.
 */
export const cardFor = (order: string, about: PlayerId): string => `${order}@${about}`;
export const aboutOf = (card: string): PlayerId | null => card.split("@")[1] ?? null;
/** What the house remembers it by. */
export const idOf = (card: string): string => card.split("@")[0];
export const orderOf = (card: string): Order | undefined => BY_ID.get(idOf(card));

/* ------------------------------------------------------------------ */
/* Which orders                                                        */
/* ------------------------------------------------------------------ */

/** Three from each of two headings. */
export const PER_FEEL = BOARD_SIZE / 2;
/** Every order in the last round comes twice, with two names. */
export const PER_PEOPLE = BOARD_SIZE / 2;
/** At most this many orders on a board may say what the thing is. With children it doesn't matter: for them, easy is right. */
export const THINGS = 1;

/** The first `n` from `from` that nobody could mix up with each other or with anything in `beside`, with at most `things` of the easy kind in all. */
function apart(from: readonly Order[], n: number, beside: readonly Order[] = [], things = BOARD_SIZE): Order[] {
  const likes = new Set(beside.map((o) => o.like));
  let left = things - beside.filter((o) => o.thing).length;
  const out: Order[] = [];
  for (const o of from) {
    if (out.length === n) break;
    if (likes.has(o.like) || (o.thing && left <= 0)) continue;
    likes.add(o.like);
    if (o.thing) left--;
    out.push(o);
  }
  return out;
}

/** What the house hasn't seen comes first, then whatever it saw longest ago. */
const freshest = (pool: readonly Order[], seen: Readonly<Record<string, number>>, rng: Rng): Order[] =>
  shuffle(pool, rng).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0));

/** `count` boards of six without a repeat. */
export function drawBoards(pool: readonly Order[], count: number, seen: Readonly<Record<string, number>>, rng: Rng, things = THINGS): Deal[] {
  let left = freshest(pool, seen, rng);
  const boards: Order[][] = [];
  const age = (trio: readonly Order[]) => trio.reduce((sum, o) => sum + (seen[o.id] ?? 0), 0);
  for (let i = 0; i < count; i++) {
    const board: Order[] = [];
    // The heading with the three freshest orders, then the one with the freshest three that fit beside them.
    for (let half = 0; half < BOARD_SIZE / PER_FEEL; half++) {
      let best: Order[] | null = null;
      for (const feel of new Set(left.map((o) => o.feel))) {
        if (board.some((o) => o.feel === feel)) continue;
        const trio = apart(left.filter((o) => o.feel === feel), PER_FEEL, board, things);
        if (trio.length === PER_FEEL && (!best || age(trio) < age(best))) best = trio;
      }
      board.push(...(best ?? []));
    }
    // Never happens with the orders we ship; a thin board is still better than none.
    if (board.length < BOARD_SIZE) board.push(...left.filter((o) => !board.includes(o)).slice(0, BOARD_SIZE - board.length));
    boards.push(board);
    left = left.filter((o) => !board.includes(o));
  }
  return boards.map((board) => {
    const spares: Order[] = [];
    const ids = board.map((o) => {
      const spare = apart(left.filter((x) => x.feel === o.feel), 1, [...board, ...spares], things)[0];
      if (!spare) return "";
      spares.push(spare);
      return spare.id;
    });
    left = left.filter((o) => !spares.includes(o));
    return { orders: board.map((o) => o.id), spares: ids };
  });
}

/** `count` times three orders about people. */
export function drawPeople(pool: readonly Order[], count: number, seen: Readonly<Record<string, number>>, rng: Rng): Deal[] {
  let left = freshest(pool, seen, rng);
  return Array.from({ length: count }, () => {
    const three = apart(left, PER_PEOPLE);
    left = left.filter((o) => !three.includes(o));
    return { orders: three.map((o) => o.id), spares: [] };
  });
}

/**
 * Everything one game may need: a list of boards for every round. The last
 * round is about the people, and leaves out whatever would be an order the
 * family has just seen with a name put in.
 */
export function drawDeck(rounds: number, boards: number, kids: boolean, seen: Readonly<Record<string, number>>, rng: Rng): Deal[][] {
  const fit = (o: Order) => !kids || o.kid;
  const plain = drawBoards(ORDERS.filter(fit), (rounds - 1) * boards, seen, rng, kids ? BOARD_SIZE : THINGS);
  const used = new Set(plain.flatMap((d) => [...d.orders, ...d.spares]).flatMap((id) => [id, BY_ID.get(id)?.like]));
  const people = drawPeople(PEOPLE.filter((o) => fit(o) && !used.has(o.id.slice(2))), boards, seen, rng);
  return [...Array.from({ length: rounds - 1 }, (_, r) => plain.slice(r * boards, (r + 1) * boards)), people];
}

/* ------------------------------------------------------------------ */
/* Whose                                                               */
/* ------------------------------------------------------------------ */

export interface Named {
  /** Six cards: the two names for an order next to each other. */
  board: string[];
  /** Who fetches for which card, ... */
  orders: Record<PlayerId, string>;
  /** ... and what they can swap it for: the same order for somebody else. Not everybody has one in a small room. */
  spares: Record<PlayerId, string>;
}

/** Gives everybody a card that suits them, or null if that can't be done. */
function handOut(who: readonly PlayerId[], cards: readonly string[], suits: (me: PlayerId, card: string) => boolean): Record<PlayerId, string> | null {
  const [me, ...rest] = who;
  if (me === undefined) return {};
  for (const card of cards.filter((c) => suits(me, c))) {
    const others = handOut(rest, cards.filter((c) => c !== card), suits);
    if (others) return { ...others, [me]: card };
  }
  return null;
}

/**
 * Puts two names to each order and deals the six cards to `who`. `room` is
 * everybody a card may be about, `named` counts how often each has been, so
 * that everybody is talked about; it is brought up to date.
 *
 * Nobody fetches for themselves. If it can be helped, their own name isn't on
 * the other card of that order either: everybody knows that nobody gets their
 * own, so there would be nothing left to argue about.
 */
export function nameCards(orders: readonly string[], who: readonly PlayerId[], room: readonly PlayerId[], named: Record<PlayerId, number>, rng: Rng): Named {
  const someone = (not?: PlayerId): PlayerId => {
    const all = room.length > 1 ? room.filter((id) => id !== not) : room;
    const least = Math.min(...all.map((id) => named[id] ?? 0));
    const id = pickOne(all.filter((x) => (named[x] ?? 0) === least), rng);
    named[id] = (named[id] ?? 0) + 1;
    return id;
  };
  const pairs = shuffle(orders, rng).map((order) => {
    const first = someone();
    return shuffle([cardFor(order, first), cardFor(order, someone(first))], rng);
  });
  const board = pairs.flat();
  const other = (card: string) => pairs.find((p) => p.includes(card))!.find((c) => c !== card)!;
  const notMe = (me: PlayerId, card: string) => aboutOf(card) !== me;
  const cards = shuffle(board, rng);
  const dealt =
    // With only two in the room, "nobody gets their own" would give the answer away.
    (room.length > 2 ? (handOut(who, cards, (me, c) => notMe(me, c) && notMe(me, other(c))) ?? handOut(who, cards, notMe)) : null) ?? handOut(who, cards, () => true) ?? {};

  const spares: Record<PlayerId, string> = {};
  const taken = new Set(board);
  const names = shuffle(room, rng);
  const free = (me: PlayerId) => names.map((id) => cardFor(idOf(dealt[me]), id)).filter((c) => notMe(me, c) && !taken.has(c));
  // Whoever has the least choice goes first.
  for (const { me } of who.map((id) => ({ me: id, n: free(id).length })).sort((a, b) => a.n - b.n)) {
    const [spare] = free(me);
    if (!spare) continue;
    spares[me] = spare;
    taken.add(spare);
  }
  return { board, orders: dealt, spares };
}
