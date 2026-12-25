/**
 * The luggage crossing: true numbers from people's own lives. Everybody types
 * theirs, that is what their suitcase weighs, and somebody else carries it.
 *
 * Every one can be answered from the couch, without looking anything up and
 * without being embarrassed. Nothing about age, bodies, money or exes, and
 * nothing that is the same for everybody who lives in the same house.
 */

import { MOST_LUGGAGE } from "./engine";

export interface Question {
  id: string;
  ask: string;
  /** What the scale counts: "1 pair of shoes", "12 pairs of shoes". */
  unit: readonly [one: string, many: string];
  /** Most people are somewhere in here. Computer players make up a number from it. */
  usual: readonly [low: number, high: number];
  /** Where the scale stops, if twice the usual top would be silly. */
  most?: number;
}

const q = (id: string, ask: string, one: string, many: string, low: number, high: number, most?: number): Question => ({ id: `q-${id}`, ask, unit: [one, many], usual: [low, high], ...(most ? { most } : {}) });

export const QUESTIONS: readonly Question[] = [
  // What you own
  q("shoes", "How many pairs of shoes do you own?", "pair of shoes", "pairs of shoes", 3, 40),
  q("keys", "How many keys are on your key ring right now?", "key", "keys", 1, 15),
  q("coats", "How many coats and jackets do you own?", "coat", "coats", 2, 20),
  q("hats", "How many hats do you own?", "hat", "hats", 1, 25),
  q("socks", "How many pairs of socks do you own?", "pair of socks", "pairs of socks", 6, 50),
  q("odd-socks", "How many of your socks have lost their partner?", "lonely sock", "lonely socks", 0, 20),
  q("t-shirts", "How many T-shirts do you own?", "T-shirt", "T-shirts", 6, 60),
  q("mugs", "How many mugs do you think of as yours?", "mug", "mugs", 1, 12),
  q("nightstand", "How many books are on your nightstand?", "book", "books", 0, 12),
  q("stuffed", "How many stuffed animals do you own?", "stuffed animal", "stuffed animals", 0, 40),
  q("chargers", "How many phone chargers do you own?", "charger", "chargers", 1, 12),
  q("water-bottles", "How many reusable water bottles do you own?", "water bottle", "water bottles", 1, 12),
  q("screwdrivers", "How many screwdrivers do you own?", "screwdriver", "screwdrivers", 0, 20),
  q("candles", "How many candles do you own?", "candle", "candles", 0, 25),

  // Where you've been
  q("states", "How many states have you been to?", "state", "states", 3, 35, 50),
  q("airports", "How many different airports have you been in?", "airport", "airports", 0, 30),
  q("homes", "How many different homes have you lived in?", "home", "homes", 1, 14),
  q("concerts", "How many concerts have you been to?", "concert", "concerts", 0, 50),
  q("theater", "How many movies did you see in a theater in the last year?", "movie", "movies", 0, 15),
  q("weddings", "How many weddings have you been to?", "wedding", "weddings", 1, 35),
  q("coasters", "How many different roller coasters have you been on?", "roller coaster", "roller coasters", 0, 40),
  q("jobs", "How many jobs have you had? Babysitting counts.", "job", "jobs", 0, 15),
  q("teams", "How many sports teams have you ever been on?", "team", "teams", 0, 12),

  // What you know
  q("phone-numbers", "How many phone numbers do you know by heart?", "phone number", "phone numbers", 1, 12),
  q("birthdays", "How many birthdays do you know by heart?", "birthday", "birthdays", 2, 25),
  q("songs", "How many songs can you sing from start to finish?", "song", "songs", 2, 80),
  q("hello", "How many languages can you say hello in?", "language", "languages", 1, 10),
  q("card-games", "How many card games do you know how to play?", "card game", "card games", 2, 20),
  q("recipes", "How many dinners can you cook without a recipe?", "dinner", "dinners", 0, 30),
  q("neighbors", "How many of your neighbors do you know by name?", "neighbor", "neighbors", 0, 20),
  q("passwords", "How many different passwords do you really use?", "password", "passwords", 1, 20),

  // Your people, and other animals
  q("pets", "How many pets have you had in your life? Fish count.", "pet", "pets", 0, 25),
  q("dogs", "How many different dogs did you pet this month?", "dog", "dogs", 0, 15),
  q("group-chats", "How many group chats are you in?", "group chat", "group chats", 1, 20),
  q("nicknames", "How many nicknames have you had?", "nickname", "nicknames", 0, 9),

  // Confessions
  q("dishes", "How many times did you do the dishes last week?", "sink of dishes", "sinks of dishes", 0, 14),
  q("trash", "How many times did you take out the trash last month?", "trash bag", "trash bags", 0, 15),
  q("plants", "How many houseplants have you killed?", "dead plant", "dead plants", 0, 30),
  q("snooze", "How many times did you hit snooze this week?", "snooze", "snoozes", 0, 20),
  q("naps", "How many naps did you take this month?", "nap", "naps", 0, 20),
  q("late", "How many times did you show up late this month?", "late arrival", "late arrivals", 0, 15),
  q("fridge", "How many times did you open the refrigerator today?", "fridge visit", "fridge visits", 1, 20),
  q("lost-phone", "How many times did you look for your phone this week?", "phone hunt", "phone hunts", 0, 25),
  q("umbrellas", "How many umbrellas have you lost in your life?", "lost umbrella", "lost umbrellas", 0, 20),
  q("sunglasses", "How many pairs of sunglasses have you lost or sat on?", "pair of sunglasses", "pairs of sunglasses", 0, 20),
  q("coffee", "How many cups of coffee did you drink this week?", "cup of coffee", "cups of coffee", 0, 28),
  q("shows", "How many TV shows did you start and never finish?", "unfinished show", "unfinished shows", 1, 40),
  q("movie", "How many times have you seen your favorite movie?", "viewing", "viewings", 2, 50),
  q("sorry", "How many times did you say sorry today?", "sorry", "sorries", 0, 15),
  q("kitchen", "How many times did you dance in a kitchen this month?", "kitchen dance", "kitchen dances", 0, 20),
  q("monopoly", "How many games of Monopoly have you really finished?", "game of Monopoly", "games of Monopoly", 0, 20),

  // Big ones. A guess is fine: nobody is going to count.
  q("photos", "How many photos are on your phone? A guess is fine.", "photo", "photos", 200, 20_000),
  q("contacts", "How many contacts are in your phone? A guess is fine.", "contact", "contacts", 20, 700),
];

/** The scale stops here, so that one silly number can't spoil the crossing for everybody. */
export const mostOf = (x: Question): number => Math.min(MOST_LUGGAGE, x.most ?? 2 * x.usual[1]);

/** Above this it asks again: 122 pairs of shoes is usually 12 and a thumb. */
export const sureAbove = (x: Question): number => Math.min(mostOf(x), Math.round(1.5 * x.usual[1]));

const byId = new Map(QUESTIONS.map((x) => [x.id, x]));

export function question(id: string): Question {
  const x = byId.get(id);
  if (!x) throw new Error(`There is no question called ${id}.`);
  return x;
}
