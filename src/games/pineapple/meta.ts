import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "pineapple",
  title: "Pineapple Stays",
  tagline: "We vote one out each round. One of us is protecting the pineapple.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 5,
  ages: 10,
  standIn: false,
  howto: [
    "Six candidates. Secretly put your coaster under one of them.",
    "Every round everybody votes one out. Talk them into it.",
    "The last one standing pays whoever was protecting it.",
    "Yours is gone? Pick another one, for less.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true },
  status: "draft",
  color: "#ffd23f",
};

export default meta;
