import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "humming",
  title: "Last One Humming",
  tagline: "Hum longer than the others. Just not past the answer.",
  kind: "party",
  players: { min: 2, max: 10, best: 4 },
  minutes: 5,
  ages: 8,
  lateJoin: true,
  standIn: false,
  options: [{ type: "toggle", key: "easy", label: "Easy questions", hint: "Only things most people simply know. Good with kids.", default: false }],
  howto: [
    "A number climbs from zero to the answer. Hold your thumb down and your phone hums.",
    "Let go before it passes the answer. Higher is better, and the highest gets 2 extra.",
    "The last one still humming gets 3 more for every second alone. Too late? Nothing at all.",
    "Once you have let go, tap who will blow a fuse. A right call is worth 2.",
    "Twice the counter goes dark. The last question counts triple.",
  ],
  status: "draft",
  order: 21,
  color: "#ff5d7a",
  pollMs: 500,
};

export default meta;
