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
    "Enter your own true number, in secret. Cats you've had, say.",
    "Then the number between all of us climbs by itself. Hit NO WAY when it's too high.",
    "Right gets you 3, or 5 if you were right on time. Wrong gets everybody else 2.",
    "Whoever has the most has some explaining to do. The last one counts triple.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true },
  status: "draft",
  color: "#c79bff",
  // While live messages are blocked: somebody's NO WAY should stop the count on the other phones, too.
  pollMs: 600,
};

export default meta;
