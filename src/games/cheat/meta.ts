import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "cheat",
  title: "Cheat",
  tagline: "Put cards face down and say what they are. Be believed.",
  kind: "cards",
  players: { min: 1, max: 8, best: 4, fillTo: 4 },
  minutes: 8,
  ages: 7,
  options: [
    {
      type: "choice",
      key: "hands",
      label: "Hands",
      hint: "Over three hands, you get a point for every player you beat.",
      choices: [
        { value: 1, label: "1" },
        { value: 3, label: "3" },
      ],
      default: 1,
    },
    CLOCK,
  ],
  howto: [
    "Aces first, then twos, then threes, going round the table.",
    "Put down one to four cards face down and say they are that number.",
    "The others say in secret \"I believe it\" or \"Cheat!\". Being quick doesn't help.",
    "Caught lying, you take the whole pile. If it was true, all who called share it.",
    "First with no cards left wins. If it drags on, the fewest cards wins.",
  ],
  pocket: { players: { fillTo: 3 } },
  status: "ready",
  order: 11,
  color: "#ff8a3d",
  seating: "own",
};

export default meta;
