import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "buck-euchre",
  title: "Buck Euchre",
  tagline: "Stay in and win a trick, or drop out while you can.",
  kind: "cards",
  players: { min: 1, max: 8, best: 5, fillTo: 4 },
  minutes: 9,
  ages: 10,
  options: [
    {
      type: "choice",
      key: "start",
      label: "Start from",
      hint: "The usual is 21 with two people, 15 with three, 10 with four or five and 7 with more.",
      choices: [
        { value: "usual", label: "The usual" },
        { value: 10, label: "10" },
        { value: 15, label: "15" },
        { value: 21, label: "21" },
      ],
      default: "usual",
    },
    { type: "toggle", key: "dirty", label: "Dirty clubs", hint: "When a club is turned up, nobody may drop out.", default: true },
    CLOCK,
  ],
  howto: [
    "Five cards each. One more is turned up, and its suit is trumps: it beats the others.",
    "In or out? Everybody decides in secret. In, but no trick: you're bucked, 5 points on top.",
    "Follow suit if you can. A trick takes 1 off. First to 0 wins, or the lowest at the end.",
    "The only one in takes 3 off. If a club is turned up, everybody has to play.",
    "The jack of trumps is the best card. The other jack of its colour comes second.",
  ],
  scoring: "low",
  pocket: { only: true },
  status: "draft",
  order: 46,
  color: "#ff9f5a",
  seating: "own",
};

export default meta;
