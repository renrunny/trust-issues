import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "hang-on",
  title: "Hang On To Me",
  tagline: "Grab the boat, or grab somebody who might have grabbed the boat.",
  kind: "party",
  players: { min: 2, max: 10, best: 4, fillTo: 4 },
  minutes: 4,
  ages: 6,
  standIn: false,
  howto: [
    "A speedboat is leaving. Secretly grab its rope, or grab a person.",
    "The further back you hang, the more you score. Each person hanging on you is 1 more.",
    "If your chain isn't tied to the boat, you stay in the lake.",
    "Never the same person twice in a row, and never the boat alone twice in a row.",
  ],
  pocket: { players: { max: 8 }, minutes: 5 },
  status: "ready",
  order: 20,
  color: "#38c6d9",
};

export default meta;
