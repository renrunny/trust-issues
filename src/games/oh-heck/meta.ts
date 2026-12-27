import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "oh-heck",
  title: "Oh Heck",
  tagline: "Say exactly how many tricks you'll win. Then do it.",
  kind: "cards",
  players: { min: 1, max: 7, best: 4, fillTo: 4 },
  minutes: 14,
  ages: 9,
  options: [
    {
      type: "choice",
      key: "length",
      label: "Hands",
      hint: "Up and back is thirteen hands, about 25 minutes. Eight players start from six cards.",
      choices: [
        { value: "down", label: "7 cards down to 1" },
        { value: "quick", label: "5 cards down to 1" },
        { value: "both", label: "1 up to 7 and back" },
      ],
      default: "down",
    },
    {
      type: "choice",
      key: "bids",
      label: "Saying your number",
      hint: "In turn, the dealer can't make it add up, so somebody has to be wrong.",
      choices: [
        { value: "together", label: "All at once" },
        { value: "turns", label: "In turn, dealer last" },
      ],
      default: "together",
    },
    { type: "toggle", key: "grudge", label: "Grudge bets", hint: "Bet in secret on who will get it wrong.", default: true },
    CLOCK,
  ],
  howto: [
    "Hands get smaller: seven cards, then six, down to one.",
    "Everybody secretly says exactly how many tricks they'll win. Then all numbers are shown.",
    "Follow suit if you can. The turned-up suit is trumps and beats the others.",
    "Spot on: 10 points plus your tricks. One off, up or down: nothing.",
    "Hold a grudge: name a rival who'll miss. 5 points if they do, 5 off if they don't.",
  ],
  pocket: { players: { max: 8, fillTo: 3 } },
  status: "ready",
  order: 22,
  color: "#7ee787",
  seating: "own",
};

export default meta;
