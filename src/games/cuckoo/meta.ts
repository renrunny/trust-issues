import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "cuckoo",
  title: "Cuckoo",
  tagline: "One card. If it's bad, make it your neighbor's problem.",
  kind: "cards",
  players: { min: 1, max: 8, best: 5, fillTo: 4 },
  minutes: 6,
  ages: 6,
  options: [
    {
      type: "choice",
      key: "end",
      label: "Play until",
      hint: "Everybody starts with three lives, or a few more at a small table.",
      choices: [
        { value: "first", label: "Somebody is out" },
        { value: "last", label: "One is left" },
      ],
      default: "first",
    },
    CLOCK,
  ],
  howto: [
    "Everybody gets one card, ace low, king high. The lowest in the end loses a life.",
    "On your turn keep it, or swap with the person next to you. They can't refuse.",
    "Unless they have a king. Then they say \"Cuckoo!\" and you get nothing.",
    "The dealer goes last, and swaps with the pack.",
    "When somebody has no lives left it is over, and whoever has the most wins.",
  ],
  pocket: { only: true },
  status: "draft",
  order: 45,
  color: "#f59e0b",
  seating: "own",
};

export default meta;
