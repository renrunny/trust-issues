import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "nine-cats",
  title: "Nine Cats Between Us",
  tagline: "How many between all of us? The number climbs until somebody says no way.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 10,
  ages: 12,
  lateJoin: true,
  standIn: false,
  howto: [
    "Everybody secretly enters one true number. Cats you've had, say.",
    "Then a number for all of us together climbs by itself. Too high? Hit NO WAY.",
    "The first one counts. Right, and you get 3. Wrong, and everybody else gets 1.",
    "Whoever has the most has some explaining to do.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true },
  status: "ready",
  color: "#c79bff",
  // While live messages are blocked: somebody's NO WAY should stop the count on the other phones, too.
  pollMs: 600,
};

export default meta;
