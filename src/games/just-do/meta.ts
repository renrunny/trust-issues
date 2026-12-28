import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "just-do",
  title: "What Did I Just Do?",
  tagline: "You did it again. I got paid. I'm not telling you what it was.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 15,
  ages: 12,
  lateJoin: true,
  standIn: false,
  options: [
    {
      type: "choice",
      key: "minutes",
      label: "How long",
      hint: "It runs while you talk. Phones stay face up on the bar.",
      choices: [
        { value: 10, label: "10 minutes" },
        { value: 15, label: "15 minutes" },
        { value: 20, label: "20 minutes" },
      ],
      default: 15,
    },
  ],
  howto: [
    "You get one secret habit, like somebody touching their own face.",
    "When somebody does it, tap them on your phone. You get paid, and everybody sees that.",
    "Think you know somebody's habit? Say it to their face.",
    "Right: half their pile is yours. Wrong: they get 3 of your peanuts.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true, row: true },
  status: "ready",
  color: "#f7d154",
};

export default meta;
