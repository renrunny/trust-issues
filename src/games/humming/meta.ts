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
    "The last one humming gets 3 more per second alone, up to 15. Too late? Nothing at all.",
    "If two others still hum when you let go, tap who blows a fuse. A right call is worth 2.",
    "Twice the counter goes dark. The last question counts triple.",
  ],
  pocket: {
    players: { max: 8 },
    howto: [
      "A number climbs from zero to the answer. Hold your thumb down and your phone lights up.",
      "Let go before it passes the answer. Higher is better, and the highest gets 2 extra.",
      "The last one humming gets 3 more per second alone, up to 15. Too late? Nothing at all.",
      "If two others still hum when you let go, tap who blows a fuse. A right call is worth 2.",
      "Twice the counter goes dark. The last question counts triple.",
    ],
  },
  status: "ready",
  order: 21,
  color: "#ff5d7a",
  pollMs: 500,
};

export default meta;
