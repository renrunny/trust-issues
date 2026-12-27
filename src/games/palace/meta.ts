import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "palace",
  title: "Palace",
  tagline: "Get rid of nine cards. The last three you play blind.",
  kind: "cards",
  players: { min: 1, max: 8, best: 4, fillTo: 2 },
  minutes: 8,
  ages: 7,
  options: [
    {
      type: "choice",
      key: "end",
      label: "Play until",
      hint: "First out wins, whatever you pick. The others are placed by the cards they hold.",
      choices: [
        { value: "first", label: "One is out" },
        { value: "three", label: "Three are out" },
        { value: "last", label: "One is left" },
      ],
      default: "three",
    },
    { type: "toggle", key: "sevens", label: "Low sevens", hint: "On a seven you have to play a seven or lower.", default: false },
    CLOCK,
  ],
  howto: [
    "Three cards face down, three face up on those, three in your hand. First you may swap.",
    "Play cards of one rank, as high as the pile or higher. You draw back up to three.",
    "Can't? Take the whole pile. A two goes on anything, and anything goes on a two.",
    "A ten goes on anything too and burns the pile, like four of a kind. Then you go again.",
    "Hand empty: play the face-up cards, then the last three blind. First out wins.",
  ],
  pocket: { only: true },
  status: "draft",
  order: 47,
  color: "#b79bff",
  seating: "own",
};

export default meta;
