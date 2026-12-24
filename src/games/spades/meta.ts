import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "spades",
  title: "Spades",
  tagline: "Bid your tricks with a partner. Spades beat everything.",
  kind: "cards",
  players: { min: 1, max: 4, best: 4, fillTo: 4 },
  teams: ["Night", "Day"],
  minutes: 25,
  ages: 10,
  options: [
    {
      type: "choice",
      key: "target",
      label: "Play to",
      choices: [
        { value: 250, label: "250 points" },
        { value: 500, label: "500 points" },
        { value: 1, label: "One hand" },
      ],
      default: 250,
    },
    CLOCK,
  ],
  howto: [
    "The player across is your partner. Say how many tricks you'll win, and add them up.",
    "Follow suit if you can. Spades beat every other suit.",
    "Make your bid for 10 points a trick. Miss it and you lose them.",
    "Extra tricks are bags: 1 point each, but ten of them cost 100.",
    "Or bid nil: win no trick at all for 100 points. Win one and you lose 100.",
  ],
  status: "draft",
  order: 21,
  color: "#9d8cff",
  seating: "own",
};

export default meta;
