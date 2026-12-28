import type { GameMeta } from "@/hub/contract";
import { MAX_PLAYERS, MIN_PLAYERS } from "./constants";

const meta: GameMeta = {
  id: "fingers-crossed",
  title: "Fingers Crossed",
  tagline: "Promise it out loud, to somebody's face. Then decide if you meant it.",
  kind: "show",
  players: { min: MIN_PLAYERS, max: MAX_PLAYERS, best: 4 },
  minutes: 28,
  ages: 10,
  lateJoin: true,
  standIn: false,
  options: [
    {
      type: "choice",
      key: "length",
      label: "How long",
      hint: "The short show leaves out the impressions and the stunts.",
      choices: [
        { value: "full", label: "All six games" },
        { value: "short", label: "Four games" },
      ],
      default: "full",
    },
    { type: "toggle", key: "howto", label: "Explain each game", hint: "Turn it off when everybody has played before.", default: true },
    { type: "toggle", key: "calls", label: "Dares with a phone call", hint: "Somebody may have to ring an aunt.", default: true },
  ],
  howto: [
    "Six short games: lying face to face, dares, a red button, impressions, stunts and money.",
    "Your phone asks who you're promising. Look at them and say it out loud.",
    "Then hands out. Keep your word and you both get 100. Fingers crossed means you lied.",
    "Break a promise and they get a Grudge: half of what you win in a game they pick.",
    "At the end Miss Direction reads everybody's palm. Most points wins.",
  ],
  status: "ready",
  order: 2,
  color: "#e0263c",
  seating: "own",
  clock: "own",
  ticking: false,
  pollMs: 700,
};

export default meta;
