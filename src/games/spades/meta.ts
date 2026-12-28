import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "spades",
  title: "Spades",
  tagline: "Bid your tricks with a partner. Spades beat everything.",
  kind: "cards",
  players: { min: 1, max: 4, best: 4, fillTo: 4 },
  teams: ["Night", "Day"],
  minutes: 20,
  ages: 10,
  options: [
    {
      type: "choice",
      key: "target",
      label: "Play to",
      hint: "250 points takes about half an hour, 500 about an hour, one hand six minutes.",
      choices: [
        { value: 150, label: "150 points" },
        { value: 250, label: "250 points" },
        { value: 500, label: "500 points" },
        { value: 1, label: "One hand" },
      ],
      default: 150,
    },
    CLOCK,
  ],
  howto: [
    "The player across is your partner. Say how many tricks you'll win, and add them up.",
    "Follow suit if you can. Spades beat the rest. No leading them until one has been thrown.",
    "Make your bid: 10 points for each trick you said. Miss it and you lose as many.",
    "Extra tricks are bags: 1 point each, but every tenth one costs 100.",
    "Or bid nil: win no trick at all for 100 points. Win one and you lose 100.",
  ],
  pocket: {
    howto: [
      "Your partner wears your colour. Before each hand, say how many tricks you'll win.",
      "Follow suit if you can. Spades beat the rest. No leading them until one has been thrown.",
      "Partners add their bids. Make it: 10 points a trick. Miss it and you lose as many.",
      "Extra tricks are bags: 1 point each, but every tenth one costs 100.",
      "Or bid nil: win no trick at all for 100 points. Win one and you lose 100.",
    ],
  },
  status: "ready",
  order: 21,
  color: "#9d8cff",
  seating: "own",
};

export default meta;
