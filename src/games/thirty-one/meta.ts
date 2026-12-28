import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "thirty-one",
  title: "Thirty-One",
  tagline: "Three cards, one suit, and the nerve to knock first.",
  kind: "cards",
  players: { min: 1, max: 8, best: 4, fillTo: 4 },
  minutes: 8,
  ages: 8,
  options: [
    {
      type: "choice",
      key: "end",
      label: "Play until",
      hint: "Everybody has three lives.",
      choices: [
        { value: "first", label: "Somebody is out" },
        { value: "last", label: "One is left" },
      ],
      default: "first",
    },
    CLOCK,
  ],
  howto: [
    "You hold three cards. Get as close to 31 as you can in one suit.",
    "Ace 11, court cards 10, the rest what they say. Three of a kind counts 30½.",
    "On your turn take a card and throw one away, or knock. 31 wins the hand on the spot.",
    "After a knock everybody else gets one more turn. Lowest hand loses a life.",
    "Knocked and still lowest? That costs two.",
  ],
  pocket: { players: { fillTo: 3 } },
  status: "ready",
  order: 18,
  color: "#b8a1ff",
  seating: "own",
};

export default meta;
