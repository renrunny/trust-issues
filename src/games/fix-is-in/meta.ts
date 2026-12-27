import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "fix-is-in",
  title: "The Fix Is In",
  tagline: "Pick a racer, secretly trip somebody else's, and let the replay name names.",
  kind: "party",
  players: { min: 2, max: 10, best: 4, fillTo: 3 },
  minutes: 5,
  ages: 5,
  standIn: false,
  howto: [
    "Pick a racer. First pays 5 points, second pays 2. The third race pays triple.",
    "Then secretly trip somebody else's racer. Never your own.",
    "Or trip nobody: win with clean hands and you get 2 extra.",
    "The ribbon marks the favorite, a little quicker than the rest.",
    "After every race the replay shows who did it.",
  ],
  // The present words never speak of a TV. Its signs point at people, though, so it has to know who sits where.
  pocket: { players: { max: 8 }, row: true },
  status: "ready",
  order: 30,
  color: "#f2d14b",
};

export default meta;
