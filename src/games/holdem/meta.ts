import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "holdem",
  title: "Hold'em",
  tagline: "Two cards on your phone, five on the TV, chips in the pot.",
  kind: "cards",
  players: { min: 1, max: 8, best: 4, fillTo: 4 },
  minutes: 12,
  ages: 12,
  options: [
    {
      type: "choice",
      key: "hands",
      label: "Hands",
      hint: "Two players put in the first bets, the blinds. They go up as you play.",
      choices: [
        { value: 6, label: "6" },
        { value: 10, label: "10" },
        { value: 20, label: "20" },
        { value: 0, label: "Till one has it all" },
      ],
      default: 10,
    },
    CLOCK,
  ],
  howto: [
    "You get two secret cards. Five more go face up on the TV, a few at a time.",
    "Best five cards out of your two and the five on the TV win the pot.",
    "Each time: stay in for the price, raise it, or fold.",
    "Out of chips? The Loan Shark lends you 500, twice at most, and wants it back.",
    "Most chips at the end wins. It's only play money.",
  ],
  pocket: {
    players: { fillTo: 3 },
    tagline: "Two secret cards each, five for everybody, and a straight face.",
    howto: [
      "You get two secret cards. Five more go face up in the middle, a few at a time.",
      "Best five cards out of your two and those five win the pot.",
      "Each time: stay in for the price, raise it, or fold.",
      "Out of chips? The Loan Shark lends you 500, twice at most, and wants it back.",
      "Most chips at the end wins. It's only play money.",
    ],
  },
  status: "ready",
  order: 17,
  color: "#37c978",
  seating: "own",
};

export default meta;
