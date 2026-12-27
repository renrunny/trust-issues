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
    "Only the waiter knows which dish is the old fish and which is the chef's best.",
    "The guest touches two dishes or more, then holds one to order it. Watch that face.",
    "Old fish: 3 for the waiter. Chef's best: 3 for the guest. Anything else: 1 each.",
    "Then you swap jobs. The last round counts double.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true, row: true },
  status: "draft",
  color: "#5cc8c2",
};

export default meta;
