import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "blind-bluff",
  title: "Blind Man's Bluff",
  tagline: "You see everybody's card except your own. Now bet on it.",
  kind: "cards",
  players: { min: 1, max: 8, best: 5, fillTo: 4 },
  minutes: 6,
  ages: 10,
  options: [
    {
      type: "choice",
      key: "hands",
      label: "Hands",
      choices: [
        { value: 6, label: "6 hands" },
        { value: 10, label: "10 hands" },
        { value: 15, label: "15 hands" },
      ],
      default: 10,
    },
    CLOCK,
  ],
  howto: [
    "One card each. Everybody sees yours, and you don't. The highest one wins, ace high.",
    "Each hand costs one chip. Then go round once: check or bet 2, call, raise by 2, or fold.",
    "Watch their faces: do they bet because your card is low, or only to scare you off?",
    "Then everybody sees their own card, and the best of those still in takes the pot.",
    "Fold the best card at the table and it costs you 2 more, into the next pot.",
  ],
  pocket: { only: true },
  status: "draft",
  order: 50,
  color: "#e9b44c",
  seating: "own",
};

export default meta;
