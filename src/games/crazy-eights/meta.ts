import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "crazy-eights",
  title: "Crazy Eights",
  tagline: "Match the suit or the number. Every winner adds a new rule.",
  kind: "cards",
  players: { min: 1, max: 7, best: 4, fillTo: 2 },
  minutes: 16,
  ages: 6,
  options: [
    {
      type: "choice",
      key: "house",
      label: "House rules",
      hint: "They grow: whoever wins a hand adds a rule to the game.",
      choices: [
        { value: "grow", label: "They grow" },
        { value: "classic", label: "The usual ones" },
        { value: "plain", label: "None" },
      ],
      default: "grow",
    },
    {
      type: "choice",
      key: "hands",
      label: "Hands",
      choices: [
        { value: 1, label: "1" },
        { value: 3, label: "3" },
        { value: 4, label: "4" },
        { value: 5, label: "5" },
      ],
      default: 4,
    },
    { type: "toggle", key: "shout", label: "Catch people who forget \"Last card!\"", default: true },
    CLOCK,
  ],
  howto: [
    "Play a card with the same suit or number as the one on the table. Can't? Draw one.",
    "An eight goes on anything, and you choose the next suit.",
    "Whoever wins a hand adds a rule, like \"sevens swap hands\". The game keeps track of them.",
    "Down to one card? Press \"Last card!\" before somebody catches you.",
    "First to run out wins the points left in everyone else's hand.",
  ],
  pocket: { players: { max: 8 } },
  status: "ready",
  order: 10,
  color: "#ffcc3d",
  seating: "own",
};

export default meta;
