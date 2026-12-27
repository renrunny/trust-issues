import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "golf",
  title: "Golf",
  tagline: "Six cards you can't see, and the lowest score wins.",
  kind: "cards",
  players: { min: 1, max: 8, best: 4, fillTo: 2 },
  minutes: 9,
  ages: 8,
  options: [
    {
      type: "choice",
      key: "holes",
      label: "Holes",
      hint: "The usual is four with up to four people, three with five or six, and two with more.",
      choices: [
        { value: "usual", label: "The usual" },
        { value: 1, label: "One" },
        { value: 4, label: "Four" },
        { value: 9, label: "Nine" },
      ],
      default: "usual",
    },
    CLOCK,
  ],
  howto: [
    "Six cards face down in front of you. Turn up two. You want as few points as you can.",
    "Take the open card or one from the stock, and swap it for one of yours, seen or unseen.",
    "Don't want the one from the stock? Throw it away and turn up one of yours instead.",
    "King 0, ace 1, two is minus 2, jack and queen 10. Two the same in a column count nothing.",
    "Once somebody has all six open, everybody else gets one more turn.",
  ],
  scoring: "low",
  pocket: { only: true },
  status: "draft",
  order: 48,
  color: "#5fd38d",
  seating: "own",
};

export default meta;
