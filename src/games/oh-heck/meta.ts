import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "oh-heck",
  title: "Oh Heck",
  tagline: "Say exactly how many tricks you'll win. Then do it.",
  kind: "cards",
  players: { min: 1, max: 7, best: 4, fillTo: 4 },
  minutes: 15,
  ages: 9,
  options: [
    {
      type: "choice",
      key: "length",
      label: "Hands",
      hint: "Up and back is thirteen hands, about 25 minutes.",
      choices: [
        { value: "down", label: "7 cards down to 1" },
        { value: "quick", label: "5 cards down to 1" },
        { value: "both", label: "1 up to 7 and back" },
      ],
      default: "down",
    },
    CLOCK,
  ],
  howto: [
    "Hands get smaller: seven cards, then six, down to one.",
    "Look at your cards and say exactly how many tricks you'll win.",
    "The last to bid can't make it add up, so somebody has to be wrong.",
    "Follow suit if you can. The turned-up suit is trumps and beats the others.",
    "Spot on: 10 points plus your tricks. One off, up or down: nothing.",
  ],
  status: "draft",
  order: 22,
  color: "#7ee787",
  seating: "own",
};

export default meta;
