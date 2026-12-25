import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "woodpecker",
  title: "Woodpecker",
  tagline: "Knock a song everybody knows. Watch nobody recognize it.",
  kind: "party",
  players: { min: 2, max: 10, best: 4 },
  minutes: 5,
  ages: 7,
  standIn: false,
  options: [{ type: "toggle", key: "carols", label: "Christmas songs", hint: "Carols in the mix. Switch them off from January.", default: true }],
  howto: [
    "Pick a silly instrument for somebody else, and a famous song for yourself.",
    "On your turn, tap its rhythm on your phone. The others hear only knocking.",
    "They pick it from 12 titles. Then you tap it again, and your phone plays the notes.",
    "Hearing it in the knocks scores 3, in the notes 1. You score along with each of them.",
    "Last round: the phones play by themselves, everybody guesses, and it counts for more.",
  ],
  status: "ready",
  color: "#d9774f",
  // The TV has to know that somebody has tapped before the playback begins (LEAD.replay).
  pollMs: 400,
};

export default meta;
