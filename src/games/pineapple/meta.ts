import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "pineapple",
  title: "Pineapple Stays",
  tagline: "We vote one out each round. One of us is protecting the pineapple.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 5,
  ages: 10,
  lateJoin: true,
  standIn: false,
  options: [
    {
      type: "choice",
      key: "topics",
      label: "Rulings",
      hint: "How many things get settled tonight",
      choices: [
        { value: 3, label: "Three" },
        { value: 5, label: "Five" },
      ],
      default: 3,
    },
  ],
  howto: [
    "Secretly put your coaster under the one you want to win. Too many there and it tips over.",
    "Every round, everybody votes one out. Most votes goes. A tie takes two.",
    "Yours got thrown out? Your coaster slides under another one, for fewer points.",
    "Two left: stay, or go over for 4. More coasters wins, and you're paid if yours is there.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true },
  status: "draft",
  color: "#ffd23f",
};

export default meta;
