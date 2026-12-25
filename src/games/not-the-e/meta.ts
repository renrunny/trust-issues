import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "not-the-e",
  title: "Not the E!",
  tagline: "Write a tiny clue. Then the letters you all used most burn off the keyboard.",
  kind: "words",
  players: { min: 2, max: 10, best: 4 },
  minutes: 7,
  ages: 8,
  lateJoin: true,
  standIn: false,
  howto: [
    "You get a secret thing. Write a clue of 3 to 6 letters: a word, a noise or a shape.",
    "Your thing's first letter is locked. Three of its letters in order are too close.",
    "Everyone else guesses. A right guess is a point for them and a point for you.",
    "Then the five letters you all used most burn off every keyboard.",
    "Before the last round you vote one letter back. That round counts triple.",
  ],
  status: "draft",
  color: "#ff8a3d",
};

export default meta;
