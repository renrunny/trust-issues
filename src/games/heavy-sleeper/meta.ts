import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "heavy-sleeper",
  title: "Heavy Sleeper",
  tagline: "There is a sleeping bear in the living room. Everybody lifts at once.",
  kind: "party",
  players: { min: 2, max: 10, best: 4 },
  minutes: 3,
  ages: 6,
  lateJoin: true,
  standIn: false,
  howto: [
    "Carry a sleeping bear to the woods in eight heaves. The last one counts double.",
    "Somebody calls it. Everybody taps LIFT once, together. Heaves 4 and 8 have no caller.",
    "Noise is fine, wobbling is not. If he wakes, nobody scores and you do that stretch again.",
    "A perfect heave pays everybody 3. If not, the middle gets 3, and close to it gets 1.",
    "Extras: 2 for calling a perfect one, 1 for the heavy end (last place), 1 for steady hands.",
  ],
  status: "ready",
  order: 10,
  color: "#8fb7ff",
  pollMs: 500,
};

export default meta;
