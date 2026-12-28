import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "liars-dice",
  title: "Liar's Dice",
  tagline: "Everyone hides their dice. Everyone lies about them.",
  kind: "dice",
  players: { min: 1, max: 8, best: 4, fillTo: 4 },
  minutes: 8,
  ages: 8,
  options: [
    {
      type: "choice",
      key: "dice",
      label: "Dice each",
      choices: [
        { value: 3, label: "3, quick" },
        { value: 5, label: "5, the old way" },
      ],
      default: 3,
    },
    { type: "toggle", key: "wild", label: "Ones are wild", hint: "They count as every number, and nobody can bid on them.", default: true },
    { type: "toggle", key: "ghosts", label: "Ghosts", hint: "Players who are out can guess their way back in.", default: true },
    { type: "toggle", key: "spot", label: "Allow \"Spot on\"", hint: "Say the bid is exactly right to win a die back.", default: false },
    CLOCK,
  ],
  howto: [
    "Look at your own dice. Nobody else can see them.",
    "Bid how many of one number there are under all the cups together.",
    "The next player bids higher, or calls you a liar.",
    "Then all cups are lifted, and whoever was wrong loses a die. Last one with dice wins.",
    "Ones are wild. No dice left? Guess right two or three times as a ghost and you are back.",
  ],
  pocket: {
    players: { fillTo: 3 },
    howto: [
      "Everybody has dice under a cup. Look at your own, and don't let the others see them.",
      "Bid how many of one number there are under all the cups together.",
      "The next one along bids higher, or calls you a liar.",
      "Then all the cups go up, and whoever was wrong loses a die. Last one with dice wins.",
      "Ones are wild. No dice left? You're a ghost: guess right two or three times to come back.",
    ],
  },
  status: "ready",
  order: 9,
  color: "#ef6f6c",
  seating: "own",
};

export default meta;
