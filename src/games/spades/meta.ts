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
    "You and the player across from you are partners.",
    "Say how many tricks you'll win. Your bid and your partner's are added up.",
    "Follow suit if you can. Spades beat every other suit.",
    "Make your bid for 10 points a trick. Miss it and you lose them.",
    "Extra tricks are bags: 1 point each, but ten of them cost 100.",
  ],
  status: "draft",
  order: 21,
  color: "#9d8cff",
};

export default meta;
