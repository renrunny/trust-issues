import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "c-is-for-sofa",
  title: "C Is for Sofa",
  tagline: "Spell a secret word with photos of your own house. Hope they can read.",
  kind: "words",
  // No computer players: they can't fetch an onion. And no two people: whatever
  // one of them lost, the other would win, so the best reader would be a bad one.
  players: { min: 3, max: 10, best: 4 },
  minutes: 7,
  ages: 8,
  lateJoin: true,
  standIn: false,
  options: [{ type: "toggle", key: "short", label: "Short words", hint: "Three letters all evening. Good with kids.", default: false }],
  howto: [
    "Two of you get a secret word. Take one photo per letter: C could be a couch.",
    "Everybody else types what your photos spell. You two keep both hands over your mouths.",
    "Each letter read right: 1 for the reader, up to 2 for each photographer.",
    "Whole word right: 1 more, or 2 if you had it first.",
    "New partner every round. In the last one your bodies are the letters. Triple points.",
  ],
  status: "ready",
  order: 36,
  color: "#5aa9e6",
};

export default meta;
