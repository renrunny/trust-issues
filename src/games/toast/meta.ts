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
    "Your character pops up on somebody's phone, worth 2, then 3, 4, 5. Then it walks off.",
    "Whoever pokes it, you get the number. So poke yours late, and poke theirs early.",
    "One of yours at a time in round one, then two. You still have one hand.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true, row: true },
  // The racks fill at the same second on all phones, about one after the round is over. Without live pings half of them would miss it.
  pollMs: 500,
  status: "ready",
  color: "#f2a65a",
};

export default meta;
