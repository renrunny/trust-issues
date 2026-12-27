import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "gin",
  title: "Gin Rummy",
  tagline: "Tidy up your hand in secret, and knock before the other one does.",
  kind: "cards",
  players: { min: 1, max: 2, best: 2, fillTo: 2 },
  minutes: 8,
  ages: 9,
  options: [
    {
      type: "choice",
      key: "target",
      label: "Play to",
      hint: "A hand is worth about 18 points, and gin a lot more.",
      choices: [
        { value: 25, label: "25 points" },
        { value: 50, label: "50 points" },
        { value: 100, label: "100 points" },
      ],
      default: 50,
    },
    CLOCK,
  ],
  howto: [
    "Take a card, throw a card. Collect three or four of a kind, and runs in one suit.",
    "What fits nowhere is loose. Loose cards count 10 or less? Then you may knock.",
    "The other one lays loose cards off on your sets and runs. You win the difference.",
    "But if they end up with as few as you or fewer, they win it, and 10 more.",
    "Nothing loose at all is gin: 25 on top, and nobody lays anything off.",
  ],
  pocket: { only: true },
  status: "draft",
  order: 42,
  color: "#58c4a7",
  seating: "own",
};

export default meta;
