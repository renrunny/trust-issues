import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "cribbage",
  title: "Cribbage",
  tagline: "Fifteens, pairs and runs, and a race once round the board.",
  kind: "cards",
  players: { min: 1, max: 4, best: 2, fillTo: 2 },
  minutes: 8,
  ages: 9,
  options: [
    {
      type: "choice",
      key: "target",
      label: "Play to",
      hint: "61 is once round the board. 121 is the full game, and twice as long.",
      choices: [
        { value: 61, label: "61" },
        { value: 121, label: "121" },
      ],
      default: 61,
    },
    CLOCK,
  ],
  howto: [
    "Put cards away in the dealer's crib. Everybody keeps four.",
    "Then play them one by one. Score for making 15 or 31, and for pairs and runs.",
    "Then every hand is counted for you, with the turned-up card. The dealer gets the crib too.",
    "Any cards that add up to 15 are worth 2, and so is a pair. A run is worth its length.",
    "First to 61 (or 121) wins on the spot, even in the middle of a hand.",
  ],
  pocket: { only: true },
  status: "draft",
  order: 41,
  color: "#e0a458",
  seating: "own",
};

export default meta;
