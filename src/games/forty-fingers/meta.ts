import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "forty-fingers",
  title: "Forty Fingers",
  tagline: "One of us has to move, and nobody may say who.",
  kind: "party",
  // No computer players: they have no hands to hold up.
  players: { min: 2, max: 10, best: 4 },
  minutes: 7,
  ages: 7,
  lateJoin: true,
  standIn: false,
  options: [
    { type: "toggle", key: "rules", label: "House rules", hint: "Glued hands, eyes shut and so on. Off for younger players.", default: true },
    { type: "toggle", key: "hard", label: "Harder questions", hint: "Two of the eight. Not everybody will know the answer.", default: false },
  ],
  howto: [
    "The TV asks for a number. At HANDS UP, everybody holds up fingers. No talking.",
    "All your fingers added up should be the answer.",
    "Then silence. Look around. Each of you may change once. Who moves?",
    "Every finger off breaks a plate. From question 3 on, somebody secretly can't change.",
    "Six or more: two teams. The closer one also takes a plate from the other.",
  ],
  status: "ready",
  order: 34,
  color: "#ff9d7a",
  // Everybody sits at the table with a place card, so the hub's row of players would say it twice.
  seating: "own",
  // Nobody may know that the last gong can come from now on.
  ticking: false,
};

export default meta;
