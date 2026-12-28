import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "president",
  title: "President",
  tagline: "Get rid of your cards first and boss the table around.",
  kind: "cards",
  players: { min: 1, max: 8, best: 5, fillTo: 4 },
  minutes: 20,
  ages: 8,
  options: [
    {
      type: "choice",
      key: "hands",
      label: "Hands",
      choices: [
        { value: 2, label: "2" },
        { value: 4, label: "4" },
        { value: 7, label: "7" },
      ],
      default: 4,
    },
    CLOCK,
  ],
  howto: [
    "Beat the cards on the table with higher ones, the same number of them.",
    "Threes are lowest, twos are highest and sweep the pile.",
    "A pass is only for now. If everybody passes, whoever played last starts a new pile.",
    "First out is President. Last out is Sweeper, and gives them their two best cards.",
    "One point for every player you beat in each hand.",
  ],
  pocket: {
    players: { fillTo: 3 },
    howto: [
      "Beat the cards on the table with higher ones, the same number of them.",
      "Threes are lowest, twos are highest and sweep the pile.",
      "A pass is only for now. If everybody passes, whoever played last starts a new pile.",
      // With three at the table, which is common without a TV, it is only one card.
      "First out is President. Last out is Sweeper, and has to give them their best cards.",
      "One point for every player you beat in each hand.",
    ],
  },
  status: "ready",
  order: 23,
  color: "#ff7ac6",
  seating: "own",
};

export default meta;
