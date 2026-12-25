import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "cheat",
  title: "Cheat",
  tagline: "Put cards face down and say what they are. Be believed.",
  kind: "cards",
  players: { min: 1, max: 8, best: 4, fillTo: 4 },
  minutes: 10,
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
    "Think they're lying? Press \"Cheat!\" before anyone else does.",
    "Caught lying, you take the whole pile. Wrong about it, and you take it.",
    "First with no cards left wins.",
  ],
  status: "draft",
  order: 11,
  color: "#ff8a3d",
  seating: "own",
};

export default meta;
