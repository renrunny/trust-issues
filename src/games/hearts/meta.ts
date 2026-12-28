import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "hearts",
  title: "Hearts",
  tagline: "Dodge the hearts, dump the queen, or shoot the moon.",
  kind: "cards",
  players: { min: 1, max: 6, best: 4, fillTo: 4 },
  minutes: 25,
  ages: 10,
  options: [
    {
      type: "choice",
      key: "limit",
      label: "Length of the match",
      hint: "With points it goes on until someone has that many: half an hour for 50, over an hour for 100.",
      choices: [
        { value: "four", label: "Four hands" },
        { value: 50, label: "50 points" },
        { value: 100, label: "100 points" },
        { value: 1, label: "One hand" },
      ],
      default: "four",
    },
    { type: "toggle", key: "jack", label: "Jack of diamonds takes 10 points off", default: false },
    CLOCK,
  ],
  howto: [
    "Pass three cards you don't want, then play tricks. Follow suit if you can.",
    "Every heart you win costs 1 point. The queen of spades costs 13.",
    "Hearts can't be led until somebody has thrown one away.",
    "Win every heart and the queen of spades, and everybody else gets 26 instead.",
    "Four hands, one of them without passing. Fewest points at the end wins.",
  ],
  pocket: {
    players: { max: 8, fillTo: 3 },
    howto: [
      "Everybody passes on three cards. Then play tricks, and follow suit if you can.",
      "The highest card of the suit that was led takes the trick, and leads the next one.",
      "Every heart you take costs a point. The queen of spades costs 13.",
      "Nobody may lead a heart until somebody has thrown one away.",
      "Take every heart and the queen, and everybody else gets 26 instead!",
    ],
  },
  scoring: "low",
  status: "ready",
  order: 20,
  color: "#ff5470",
  seating: "own",
};

export default meta;
