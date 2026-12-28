import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "try-the-fish",
  title: "Try the Fish",
  tagline: "Your friend is the waiter. The kitchen needs the fish gone.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 6,
  ages: 10,
  lateJoin: true,
  standIn: false,
  howto: [
    "Three dishes. One is the old fish, one is the chef's best. Only the waiter knows.",
    "The guest asks, points at two or more, and holds one to order it. Watch that face.",
    "Old fish: 3 for the waiter. Chef's best: 3 for the guest. Just dinner: 1 each.",
    "Then you swap jobs. The last round counts double.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true, row: true },
  status: "ready",
  color: "#5cc8c2",
};

export default meta;
