import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "blackjack",
  title: "Blackjack",
  tagline: "Everybody against the house, and against each other.",
  kind: "cards",
  // One person against the house is a game already, so nobody needs computers.
  players: { min: 1, max: 8, best: 4, fillTo: 1 },
  minutes: 6,
  ages: 8,
  options: [
    {
      type: "choice",
      key: "rounds",
      label: "Rounds",
      choices: [
        { value: 10, label: "10 rounds" },
        { value: 5, label: "5, a quick one" },
        { value: 20, label: "20, a long night" },
      ],
      default: 10,
    },
    CLOCK,
  ],
  howto: [
    "Bet, then get closer to 21 than the dealer. Over 21 and your bet is gone.",
    "Court cards are 10, an ace 1 or 11. Ace and ten at once: blackjack, pays 3 to 2.",
    "Hit takes a card, stand stops. Double: twice the bet, one last card. Pairs can be split.",
    "The dealer draws up to 16 and stops at 17. Most chips after the last round wins.",
    "Broke? The house lends you 50, twice at most, and wants it back at the end.",
  ],
  pocket: { only: true },
  status: "ready",
  order: 43,
  color: "#e5484d",
  seating: "own",
};

export default meta;
