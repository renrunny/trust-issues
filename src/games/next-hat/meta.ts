import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "next-hat",
  title: "Next Hat Pays Nine",
  tagline: "Put your coasters on something that hasn't happened yet.",
  kind: "party",
  players: { min: 2, max: 8, best: 4 },
  minutes: 15,
  ages: 10,
  lateJoin: true,
  standIn: false,
  options: [
    {
      type: "choice",
      key: "where",
      label: "Where are you?",
      choices: [
        { value: "bar", label: "A bar" },
        { value: "restaurant", label: "A restaurant" },
        { value: "home", label: "Somebody's home" },
      ],
      default: "bar",
    },
    {
      type: "choice",
      key: "minutes",
      label: "How long?",
      hint: "It runs beside your conversation. Give or take a few minutes.",
      choices: [
        { value: 10, label: "10 minutes" },
        { value: 15, label: "15 minutes" },
        { value: 25, label: "25 minutes" },
      ],
      default: 15,
    },
  ],
  howto: [
    "Put two coasters on things that might happen. The longer it takes, the more it pays.",
    "It happened? Tap it. Somebody else has to say so too.",
    "You can't do it yourself. You can get a friend to do it.",
    "Then leave the phones on the bar and talk. That's when things happen.",
  ],
  // One phone each and no TV: it is played sitting side by side.
  pocket: { only: true },
  status: "draft",
  color: "#58c79b",
};

export default meta;
