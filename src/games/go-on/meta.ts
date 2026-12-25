import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "go-on",
  title: "Please, Go On",
  tagline: "Bet how long somebody will talk. Then keep them going, or make them stop.",
  kind: "party",
  players: { min: 2, max: 10, best: 4 },
  minutes: 8,
  ages: 10,
  lateJoin: true,
  standIn: false,
  options: [{ type: "toggle", key: "about", label: "Subjects about each other", hint: "Later in the game, one of the three subjects is about somebody on the couch.", default: true }],
  howto: [
    "One person talks with their back to the TV, thumb held on the phone. Thumb up means done.",
    "Everybody else is the couch. They pick the subject and secretly bet on the seconds.",
    "The couch may only ask questions or pay compliments. No numbers, and nobody says stop.",
    "Within 3 seconds pays 5, within 7 pays 3, else 2 for the closest. Misses pay the talker.",
    "Talking pays 1 per 10 seconds, but after 35 a hook may take that. The last talk is double.",
  ],
  status: "draft",
  color: "#5fd0c5",
};

export default meta;
