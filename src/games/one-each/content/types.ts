/** What a card in the box looks like. */

export type Topic = "tv" | "film" | "music" | "food" | "games" | "sports" | "world" | "books" | "home";

/**
 * easy: nearly everybody knows it, at ten and at seventy-five.
 * young: a ten-year-old can play it as well as the grown-ups can.
 * grown: from before a ten-year-old's time. Two a game at most, and none when kids are playing.
 * kids: only when kids are playing.
 */
export type Level = "easy" | "young" | "grown" | "kids";

export interface ListCard {
  id: string;
  title: string;
  topic: Topic;
  level: Level;
  /**
   * From the one everybody says to the one everybody forgets. The first one is
   * given away on the TV and pays more, so it has to be a name anybody can say.
   */
  names: string[];
  /** A small line under the title that settles an argument before it starts. Never gives the last name away. */
  note?: string;
  /** Good enough to open an evening: people have feelings about these. */
  opener?: true;
  /** Dry, or only for some people. Stays at the bottom of the box until the rest has been played. */
  later?: true;
  /** Sets that feel the same, such as lists of colors. Never two of a kind in one game if it can be helped. */
  like?: string[];
  /** Only around Christmas. */
  xmas?: true;
}

/** "Bo blamed Dee" for an accusation, "Bo picked Dee" for a compliment. */
export type Verb = "said" | "blamed" | "picked";

export interface FamilyCard {
  id: string;
  /** `{name}` is somebody in the room, a different person each time. */
  title: string;
  /** For a set about the people here. Left out, it is "blamed". */
  verb?: Verb;
  xmas?: true;
}
