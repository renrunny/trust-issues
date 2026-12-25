import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "one-each",
  title: "One Each",
  tagline: "Four Beatles, four people, one shout. Try not to all say Ringo.",
  kind: "party",
  players: { min: 2, max: 10, best: 4 },
  minutes: 4,
  ages: 8,
  standIn: false,
  options: [{ type: "toggle", key: "kids", label: "Kids are playing", hint: "Leaves out the sets from before their time.", default: false }],
  howto: [
    "The TV names a set and gives one name away. Keep quiet and look at each other.",
    "Drum, drum, drum, then everybody shouts one name at once. Tap what you shouted.",
    "Alone on your name is 2 points, 3 for the name the TV gives away. Doubles get 0.",
    "If everybody is alone, every chair is taken and everybody gets 3 more.",
    "A late shout is a noise. Heard a fib? Say so on your phone. The last set is triple.",
  ],
  status: "ready",
  color: "#f7c548",
};

export default meta;
