import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "toast",
  title: "Don't Poke My Toast",
  tagline: "Your toast is on my phone, getting fatter. I'm not a patient person.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 4,
  ages: 8,
  standIn: false,
  howto: [
    "Phones flat, side by side. One hand on your drink, the other one plays.",
    "Your character runs off and pops up on somebody's phone, worth 2, then 3, 4, 5.",
    "Whoever pokes it, you get the number. So poke yours late, and poke theirs early.",
    "Wait too long and it hops off for nothing.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true, row: true },
  status: "draft",
  color: "#f2a65a",
};

export default meta;
