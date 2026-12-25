/** What a question is made of. */

/** The kind of knowing it takes. One game hardly ever has two facts of one flavor, so that nobody gets three dates in a row. */
export type Flavor = "legs" | "wheels" | "body" | "animal" | "song" | "screen" | "book" | "sport" | "jersey" | "game" | "cards" | "date" | "time" | "kitchen" | "coins" | "names" | "history" | "thing";

export interface Fact {
  id: string;
  /** Goes up on the TV as it is. The question is always "how many?" or "which number?". */
  text: string;
  n: number;
  /** 1: everybody at the table knows it or can work it out on the spot, a ten-year-old and a grandparent included. 2: somebody at the table ought to. */
  level: 1 | 2;
  flavor: Flavor;
  /** One small line for the moment the number lands. Only where somebody might say "says who?". */
  note?: string;
}

/** A small fact nobody has to think about, for adding to another one. */
export interface Part {
  id: string;
  /** Lower case, so that it can follow "plus". */
  text: string;
  n: number;
  /** Two parts of one family never meet: legs plus legs is homework. */
  family: string;
  /** As for a fact. */
  level: 1 | 2;
}

/** Something the biggest hand has to get up and count once the hands are down. */
export interface RoomThing {
  id: string;
  text: string;
  /** What the counter is told. Settles the usual argument before it starts. */
  rule: string;
  /** Somewhere else in the house, or in this room, where everybody can point. */
  away: boolean;
}
