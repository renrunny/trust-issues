import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "yacht",
  title: "Yacht",
  tagline: "Three rolls, twelve boxes, everybody at the same time.",
  kind: "dice",
  // Somebody on their own gets a computer to beat.
  players: { min: 1, max: 8, best: 4, fillTo: 2 },
  minutes: 7,
  ages: 7,
  options: [
    {
      type: "choice",
      key: "rounds",
      label: "Rounds",
      hint: "In the quick one everybody fills any six of the twelve boxes.",
      choices: [
        { value: 12, label: "12, every box" },
        { value: 6, label: "6, a quick one" },
      ],
      default: 12,
    },
  ],
  howto: [
    "Everyone rolls five dice on their own phone at the same time.",
    "Keep the ones you like and roll the rest, twice more if you want.",
    "Then fill one box on your card. Each box can be used once.",
    "A yacht is five of a kind: 50 points.",
    "Highest total wins.",
  ],
  // On your own on a train it is you against the card.
  pocket: { players: { fillTo: 1 } },
  status: "ready",
  order: 15,
  color: "#2dd4bf",
  seating: "own",
};

export default meta;
