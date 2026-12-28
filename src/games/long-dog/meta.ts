import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "long-dog",
  title: "One Long Dog",
  tagline: "One dachshund, all our phones. Everybody is a pair of legs.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 3,
  ages: 6,
  lateJoin: true,
  standIn: false,
  options: [{ type: "toggle", key: "patient", label: "A patient dog", hint: "Twice as many treats in the bag. For a first walk, or a late one.", default: false }],
  howto: [
    "Lay the phones side by side. One dog lies across all of them, and you are a pair of legs.",
    "Something at your feet: tap, and he hops. Something overhead: hold, and he lies flat.",
    "Every trip costs a treat. When the bag is empty, he sits down and stays there.",
    "Get him home together. And don't wake the cat.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true, row: true },
  status: "ready",
  color: "#d98a4b",
  // News of a trip should cross the bar in under a second, also while live pings are down.
  pollMs: 600,
};

export default meta;
