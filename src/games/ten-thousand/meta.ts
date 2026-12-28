import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "ten-thousand",
  title: "Ten Thousand",
  tagline: "Roll, keep what scores, and stop before you lose it all.",
  kind: "dice",
  players: { min: 1, max: 8, best: 4, fillTo: 2 },
  minutes: 13,
  ages: 7,
  options: [
    {
      type: "choice",
      key: "target",
      label: "Play to",
      choices: [
        { value: 3000, label: "3,000" },
        { value: 5000, label: "5,000" },
        { value: 10000, label: "10,000" },
      ],
      default: 5000,
    },
    { type: "toggle", key: "leftovers", label: "Leftovers", hint: "The next player may play on with the dice and points you left.", default: false },
    CLOCK,
  ],
  howto: [
    "Roll six dice and set aside something that scores.",
    "Ones are 100, fives are 50. Three of a kind, three pairs and a straight pay more.",
    "Bank your points, or roll the dice that are left for more.",
    "Nothing scores? Everything from this turn is gone.",
    "Reach the target, and everybody else gets one last turn. Highest score wins.",
  ],
  pocket: {
    howto: [
      "Roll six dice and keep what scores. Ones are 100, fives are 50.",
      "Three of a kind, three pairs and a straight pay more. Tap ? for the whole list.",
      "Bank your points, or roll the rest for more. If nothing scores, they are all gone.",
      "Watching? Shout \u201cRoll!\u201d or \u201cBank!\u201d at whoever has the dice.",
      "Reach the target, and everybody else gets one last turn. Highest score wins.",
    ],
  },
  status: "ready",
  order: 14,
  color: "#ffb020",
  seating: "own",
};

export default meta;
