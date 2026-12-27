import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "cow",
  title: "Who Brought the Cow?",
  tagline: "Everybody carries one thing over a rope bridge. Together it can't be too heavy.",
  kind: "party",
  players: { min: 2, max: 10, best: 4, fillTo: 4 },
  minutes: 5,
  ages: 8,
  standIn: false,
  options: [
    {
      type: "toggle",
      key: "luggage",
      label: "Personal luggage",
      hint: "On crossing 4, everybody types a true number from their own life. Then we all get to see it.",
      default: true,
    },
  ],
  pocket: { players: { max: 8 } },
  howto: [
    "Secretly pick one thing to carry over the rope bridge. Heavier scores more.",
    "Too heavy together? It snaps. Then only the lightest thing scores: 50.",
    "Two people tied for lightest? Nobody gets the 50.",
    "Six crossings. The last one counts three times.",
  ],
  status: "ready",
  color: "#c98bff",
};

export default meta;
