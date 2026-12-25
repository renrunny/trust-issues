import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "potato",
  title: "Potato Beats Remote",
  tagline: "Fetch things from around the house. Then make them compete on the floor.",
  kind: "party",
  players: { min: 2, max: 10, best: 4 },
  minutes: 8,
  ages: 6,
  lateJoin: true,
  standIn: false,
  options: [
    {
      type: "choice",
      key: "things",
      label: "Things to fetch",
      hint: "Four makes the dash wilder and the end kinder.",
      choices: [
        { value: 3, label: "Three" },
        { value: 4, label: "Four" },
      ],
      default: 3,
    },
  ],
  howto: [
    "You have 45 seconds to fetch things that could win the first four contests on the TV.",
    "Each contest: hide one object behind your back. Three, two, one, everybody shows.",
    "Back a winner on your phone, do the contest for real, then tap who won.",
    "Winning pays 3, backing the winner pays 1. A winning object retires to the museum.",
    "The last contest is double. Raise everything you have left, then keep one.",
  ],
  status: "ready",
  color: "#d9a066",
};

export default meta;
