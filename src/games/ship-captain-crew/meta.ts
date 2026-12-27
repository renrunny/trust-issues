import { CLOCK } from "@/games/_shared/play";
import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "ship-captain-crew",
  title: "Ship, Captain, Crew",
  tagline: "Find a six, a five and a four. What's left is your cargo.",
  kind: "dice",
  // Somebody on their own gets a computer to beat.
  players: { min: 1, max: 8, best: 4, fillTo: 2 },
  minutes: 6,
  ages: 6,
  options: [
    {
      type: "choice",
      key: "rounds",
      label: "Rounds",
      hint: "The last one always pays double.",
      choices: [
        { value: 15, label: "15 rounds" },
        { value: 7, label: "7, a quick one" },
        { value: 25, label: "25, a long night" },
      ],
      default: 15,
    },
    CLOCK,
  ],
  howto: [
    "Five dice, three rolls, everybody at the same time on their own phone.",
    "Find a six (the ship), then a five (the captain), then a four (the crew).",
    "The other two dice are your cargo. It only counts with all three aboard.",
    "Crew complete and rolls left? Roll the cargo again, if you dare.",
    "Best cargo takes the pot, a tie leaves it lying. Most coins after the last round wins.",
  ],
  pocket: { only: true },
  status: "draft",
  order: 44,
  color: "#3d8bfd",
  seating: "own",
};

export default meta;
