import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "rummy",
  title: "Rummy",
  tagline: "Collect sets and runs, and get rid of your hand first.",
  kind: "cards",
  players: { min: 1, max: 6, best: 4, fillTo: 3 },
  minutes: 15,
  ages: 8,
  options: [
    {
      type: "choice",
      key: "target",
      label: "Play to",
      choices: [
        { value: 50, label: "50 points" },
        { value: 100, label: "100 points" },
        { value: 200, label: "200 points" },
        { value: 1, label: "One hand" },
      ],
      default: 100,
    },
    CLOCK,
  ],
  howto: [
    "Draw a card, lay down what you've collected, throw one away.",
    "A set is three or four of a kind. A run is three or more in a row of one suit, ace low.",
    "You can also add cards to anything already on the table.",
    "First out wins the points left in everyone else's hand.",
    "Go out all in one turn and it counts double.",
  ],
  pocket: { players: { fillTo: 2 } },
  status: "ready",
  order: 24,
  color: "#62d2ff",
  seating: "own",
};

export default meta;
