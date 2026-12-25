import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "exhibit-a",
  title: "Exhibit A",
  tagline: "Fetch a real thing for a secret order, then explain it to a very tired judge.",
  kind: "party",
  players: { min: 2, max: 10, best: 4 },
  minutes: 5,
  ages: 7,
  standIn: false,
  options: [
    {
      type: "choice",
      key: "rounds",
      label: "Rounds",
      hint: "One trip through the house each",
      choices: [
        { value: 2, label: "Two" },
        { value: 3, label: "Three" },
      ],
      default: 2,
    },
    { type: "toggle", key: "kids", label: "Kids are playing", hint: "Only orders a seven-year-old gets right away", default: false },
  ],
  howto: [
    "Your phone has a secret order, like \"a terrible weapon\". Fetch a real thing for it.",
    "Reaching from your chair counts. Then hold it up and keep still. No words, no acting.",
    "The others pick which of six orders it was for. A right pick is a point for both of you.",
    "Vote for the best one. It becomes Exhibit A and wins a bonus, if its owner voted too.",
    "The last round is about the people in the room, and right picks count double.",
  ],
  status: "ready",
  color: "#a0d468",
};

export default meta;
