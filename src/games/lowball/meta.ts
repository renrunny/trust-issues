import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "lowball",
  title: "Lowball",
  tagline: "Pick the lowest number nobody else picks.",
  kind: "party",
  players: { min: 2, max: 10, best: 5, fillTo: 3 },
  minutes: 4,
  ages: 7,
  options: [
    {
      type: "choice",
      key: "rounds",
      label: "Rounds",
      choices: [
        { value: 5, label: "5" },
        { value: 8, label: "8" },
      ],
      default: 5,
    },
  ],
  howto: [
    "Everyone secretly picks a number.",
    "If somebody else picked it too, it's worth nothing.",
    "The lowest number left wins, and pays what it says.",
  ],
  // Eight faces fit side by side on a phone, ten don't.
  pocket: { players: { max: 8 } },
  // The worked example for docs/HUB.md. A draft, so it stays off the live shelf.
  status: "draft",
  color: "#62d2ff",
};

export default meta;
