/** What tells the dogs apart: a collar and a voice. Pure, and shared by both screens. */

/**
 * A dog's collar, by its seat at the table. Sheep take this color for a moment
 * after the bark that moved them. The first four are for the usual family and
 * differ in brightness as well as in hue; a name always goes with the color.
 */
export const COLLARS: readonly string[] = ["#2f7de1", "#f28a2e", "#8a4fd3", "#e2477e", "#12a5a5", "#e8d03a", "#8a5a3c", "#1f3a8a", "#8b93a5", "#f7b79b"];

/* The phone plays its own bark, the TV writes it over the dog. */

export interface Voice {
  id: string;
  /** "Your dog barks like {like}." */
  like: string;
  /** What is written over the dog on the TV when it barks. */
  says: string;
}

export const VOICES: readonly Voice[] = [
  { id: "teacup", like: "a very small dog", says: "yip" },
  { id: "baritone", like: "an opera singer", says: "WOOOF" },
  { id: "goose", like: "a goose. Nobody has told it", says: "HONK" },
  { id: "hinge", like: "a door that needs oil", says: "eeerk" },
  { id: "toy", like: "a chew toy", says: "squeak" },
  { id: "library", like: "a dog in a library", says: "(woof)" },
  { id: "mower", like: "a mower that won't start", says: "rrf rrf rrf" },
  { id: "wolf", like: "a wolf, in its own opinion", says: "awoo" },
  { id: "unsure", like: "a dog that isn't sure", says: "woof?" },
  { id: "large", like: "a very large dog", says: "BOOF" },
  { id: "polite", like: "a dog clearing its throat", says: "ahem" },
  { id: "backwards", like: "a dog in reverse", says: "foow" },
];
