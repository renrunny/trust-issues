import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "shushing",
  title: "Shushing Counts",
  tagline: "Laughing wakes the librarian. So does shushing. Now say your line out loud.",
  kind: "party",
  players: { min: 3, max: 10, best: 4 },
  minutes: 4,
  ages: 8,
  lateJoin: true,
  standIn: false,
  options: [
    {
      type: "toggle",
      key: "listen",
      label: "A phone listens",
      hint: "One phone on the table hears the room. Off: you tell on each other with a button.",
      // Off until somebody has tried it with a real phone on a real table. mic.ts says how, and what to tune.
      default: false,
    },
  ],
  howto: [
    "Your phone gives you a line. Hold the button and say it out loud before closing time.",
    "Every sound wakes the librarian a little. Laughing counts. Shushing counts.",
    "The nearer she is to waking, the more a line pays: 1, 2 or 3. The last night is double.",
    "If she wakes, nothing counts. Point at whoever did it. Most fingers pays a fine.",
    "Night 1: first to speak gets 1 more. Every line out and she sleeps on: 1 more each.",
  ],
  status: "ready",
  color: "#d98cb3",
  // If live pings are down, a second and a half is a long time for a giggle.
  pollMs: 600,
};

export default meta;
