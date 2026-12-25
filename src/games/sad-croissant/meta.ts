import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "sad-croissant",
  title: "Sad Croissant",
  tagline: "Describe your odd creatures out loud and find the one everybody has.",
  kind: "party",
  players: { min: 2, max: 10, best: 4 },
  minutes: 5,
  ages: 6,
  lateJoin: true,
  standIn: false,
  howto: [
    "You get six odd creatures. Exactly one of them is on everybody's phone.",
    "Phones to your chest. Say what you see, listen, and tap that one.",
    "Everybody right: 100 points each, and up to 30 more for speed.",
    "Whoever names it gets 20 more: the quickest of those with the fewest turns so far.",
    "All but one right: 60. Half the room: 40. One alone: nothing. A change of mind costs 10.",
  ],
  status: "ready",
  color: "#ffb36b",
  seating: "own",
  // In the final a deal lasts a few seconds. Whoever has seen the next six first would shout at people who still look at the last ones.
  pollMs: 500,
};

export default meta;
