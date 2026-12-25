/** What a winner can call its object. Shared by the rules and both screens. */

/** Each has its own drawing in the frame. */
export type Kind = "food" | "kitchen" | "toy" | "clothing" | "bathroom" | "gadget" | "decoration" | "secret";

export const KINDS: readonly { id: Kind; /** On the phone's button. */ label: string; /** On the plaque, if no name was typed. */ unnamed: string }[] = [
  { id: "food", label: "Food", unnamed: "Unnamed Food" },
  { id: "kitchen", label: "Kitchen thing", unnamed: "Kitchen Thing" },
  { id: "toy", label: "Toy", unnamed: "Toy" },
  { id: "clothing", label: "Clothing", unnamed: "Item of Clothing" },
  { id: "bathroom", label: "Bathroom thing", unnamed: "Bathroom Thing" },
  { id: "gadget", label: "Gadget", unnamed: "Gadget" },
  { id: "decoration", label: "Decoration", unnamed: "Decoration" },
  { id: "secret", label: "I'd rather not say", unnamed: "Unidentified Object" },
];

export const NAME_MAX = 18;

/** What hangs in the frame. The two the game is named after get their portraits painted properly. */
export type Picture = Kind | "potato" | "remote";

/** Only what the name ends in counts: a sweet potato is one, a potato masher and a remote control car are not. */
export function pictureOf(kind: Kind, name: string): Picture {
  if (/\b(potato(es)?|spuds?|taters?|russets?)[^a-z]*$/i.test(name)) return "potato";
  if (/\b(remotes?|remote control|clicker)[^a-z]*$/i.test(name)) return "remote";
  return kind;
}
