import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "trapdoor",
  title: "Trapdoor",
  tagline: "Lie about your cards. The loser tests a very old floor.",
  kind: "cards",
  players: { min: 1, max: 6, best: 4, fillTo: 4 },
  minutes: 9,
  ages: 8,
  options: [
    {
      type: "choice",
      key: "rounds",
      label: "Rounds",
      choices: [
        { value: 6, label: "6" },
        { value: 10, label: "10" },
        { value: 15, label: "15" },
      ],
      default: 10,
    },
    CLOCK,
  ],
  howto: [
    "The TV names a card. Play one to three face down and say they're all that card.",
    "The next player plays on, or calls you a liar. Jokers pass for anything.",
    "Whoever was right gets 200. The other one steps on the trapdoor.",
    "One of its six boards is rotten, and every step makes it more likely.",
    "Fall and you lose 400. Survive and you're paid for your nerves.",
  ],
  status: "ready",
  order: 12,
  color: "#c77dff",
  seating: "own",
  pocket: {
    players: { max: 8, fillTo: 3 },
    howto: [
      "One card is named. Play one to three face down and say they're all that card.",
      "The next player plays on, or calls you a liar. Jokers pass for anything.",
      "Whoever was right gets 200. The other one steps on the trapdoor.",
      "One of its six boards is rotten, and every step makes it more likely.",
      "Fall and you lose 400. Survive and you're paid for your nerves.",
    ],
  },
};

export default meta;
