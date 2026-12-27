import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "ninety-nine",
  title: "Ninety-Nine",
  tagline: "Add your card to the count. Just don't be the one who goes over.",
  kind: "cards",
  players: { min: 1, max: 8, best: 4, fillTo: 3 },
  minutes: 7,
  ages: 7,
  options: [
    {
      type: "choice",
      key: "end",
      label: "Play until",
      hint: "Everybody has three lives. The second way takes half an hour with eight people.",
      choices: [
        { value: "first", label: "Somebody is out" },
        { value: "last", label: "One is left" },
      ],
      default: "first",
    },
    CLOCK,
  ],
  howto: [
    "Three cards each. On your turn add one to the count, and get a new card by itself.",
    "The count may never go over 99. If none of your cards fits, you lose a life.",
    "Two to eight count their number, jack and queen 10, and an ace 1 or 11, as you like.",
    "Four turns the direction round and nine does nothing: both add nothing at all.",
    "Ten takes ten off. A king makes it 99 at once, and then good luck to the next one.",
  ],
  pocket: { only: true },
  status: "draft",
  order: 49,
  color: "#ff7452",
  seating: "own",
};

export default meta;
