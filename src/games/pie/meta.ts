import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "pie",
  title: "There's a Pie Coming",
  tagline: "Everybody can see the pie over your head. Except you.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 3,
  ages: 10,
  standIn: false,
  howto: [
    "Everybody at once: eat a snack for 3 points, duck, or throw a pie at somebody.",
    "Cream lands next round and pays 4. Frozen takes two to four rounds and pays 7.",
    "Everybody can look up and see when a pie lands, except the head it is over.",
    "Duck as it lands and it misses you. But no knees can duck twice in a row.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true },
  status: "draft",
  color: "#ff9fb2",
};

export default meta;
