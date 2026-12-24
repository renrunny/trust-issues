import type { GameMeta } from "@/hub/contract";

/** The original show. It runs itself inside the hub: see src/hub/show.ts. */
const meta: GameMeta = {
  id: "trust-issues",
  title: "Trust Issues",
  tagline: "A game show about lying to people you love.",
  kind: "show",
  players: { min: 3, max: 10, best: 4 },
  minutes: 22,
  ages: 5,
  lateJoin: true,
  howto: [
    "Eleven quick games, one leaderboard.",
    "Write lies, spot lies, and decide who to trust.",
    "The TV runs the show. Your phone is your secret.",
    "Later rounds are worth more, so nobody is ever out of it.",
  ],
  status: "ready",
  order: 1,
  color: "#ff5470",
};

export default meta;
