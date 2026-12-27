import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "your-problem",
  title: "Your Problem Now",
  tagline: "Drop a piano on the wobbly tower. Then slide it to your neighbor.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 2,
  ages: 8,
  standIn: false,
  howto: [
    "Drop one of your two things on the tower. Heavy scores more and leans more.",
    "Then every tower slides one seat to the right, and leans further on the way.",
    "If it falls on you, whoever sent it gets a point for every thing in it.",
    "Save one that was coming down, and you take 3 points from whoever sent it.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true, row: true },
  // When live pings are down: the creaking lasts a good second, and then all phones should know how it ends.
  pollMs: 500,
  status: "draft",
  color: "#7fb3ff",
};

export default meta;
