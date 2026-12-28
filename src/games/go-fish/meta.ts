import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "go-fish",
  title: "Go Fish",
  tagline: "Got any sevens? Ask, collect fours, and fish for luck.",
  kind: "cards",
  players: { min: 1, max: 6, best: 4, fillTo: 3 },
  minutes: 12,
  ages: 5,
  options: [CLOCK],
  howto: [
    "Pick a card you have, and somebody to ask for more like it.",
    "If they have any, they must hand them all over, and you go again.",
    "If not: go fish! Take a card from the pond. Fish up what you asked for: go again.",
    "Four of a kind make a book. Most books wins.",
    "Out of cards? You get a new one, for as long as the pond has any.",
  ],
  status: "ready",
  order: 13,
  color: "#4cc9f0",
  seating: "own",
  pocket: { players: { fillTo: 2 } },
};

export default meta;
