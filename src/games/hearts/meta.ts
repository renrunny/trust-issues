import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "hearts",
  title: "Hearts",
  tagline: "Dodge the hearts, dump the queen, or shoot the moon.",
  kind: "cards",
  players: { min: 1, max: 6, best: 4, fillTo: 4 },
  minutes: 30,
  ages: 10,
  options: [
    {
      type: "choice",
      key: "limit",
      label: "Play until someone has",
      hint: "One hand takes about 6 minutes, 100 points more than an hour.",
      choices: [
        { value: 50, label: "50 points" },
        { value: 100, label: "100 points" },
        { value: 1, label: "One hand" },
      ],
      default: 50,
    },
    { type: "toggle", key: "jack", label: "Jack of diamonds takes 10 points off", default: false },
    CLOCK,
  ],
  howto: [
    "Pass three cards you don't want, then play tricks. Follow suit if you can.",
    "Every heart you win costs 1 point. The queen of spades costs 13.",
    "Hearts can't be led until somebody has thrown one away.",
    "Win every heart and the queen of spades, and everybody else gets 26 instead.",
    "Fewest points when someone hits the limit wins.",
  ],
  status: "draft",
  order: 20,
  color: "#ff5470",
  seating: "own",
};

export default meta;
