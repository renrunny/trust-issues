import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "dominoes",
  title: "Dominoes",
  tagline: "Match the ends, block your family, count the dots.",
  kind: "tiles",
  players: { min: 1, max: 4, best: 4, fillTo: 2 },
  minutes: 15,
  ages: 6,
  options: [
    {
      type: "choice",
      key: "target",
      label: "Play to",
      hint: "200 points takes about half an hour with four, less with more. One hand takes about two minutes.",
      choices: [
        { value: 100, label: "100 points" },
        { value: 200, label: "200 points" },
        { value: 1, label: "One hand" },
      ],
      default: 100,
    },
    {
      type: "choice",
      key: "draw",
      label: "When you can't play",
      choices: [
        { value: "draw", label: "Draw until you can" },
        { value: "block", label: "Just pass" },
      ],
      default: "draw",
    },
    { type: "toggle", key: "fives", label: "All fives", hint: "Score whenever the open ends add up to a multiple of five.", default: false },
    CLOCK,
  ],
  howto: [
    "Put a tile down so that it matches one of the two ends.",
    "Can't? Draw until you can.",
    "First to run out scores the dots in everyone else's hand.",
    "If nobody can move, the lightest hand wins.",
    "First to the target wins the match.",
  ],
  status: "ready",
  order: 16,
  color: "#a8c5ff",
  seating: "own",
  // With five and more they play with the double-nine set.
  pocket: { players: { max: 8, best: 4, fillTo: 2 }, minutes: 10 },
};

export default meta;
