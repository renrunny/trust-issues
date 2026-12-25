import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "eleven-pears",
  title: "Eleven Pears",
  tagline: "Order seven bears, get eleven pears. Everybody at the table orders at once.",
  kind: "words",
  players: { min: 3, max: 10, best: 4 },
  minutes: 6,
  ages: 8,
  lateJoin: true,
  standIn: false,
  options: [
    {
      type: "toggle",
      key: "quiet",
      label: "Quiet house",
      hint: "The shouting and the singing are done in a whisper.",
      default: false,
    },
  ],
  howto: [
    "Your phone has an order for one person. On the fourth beat, everybody says theirs.",
    "At that moment somebody orders from you. Tap what you heard, or ask to hear it again.",
    "A perfect plate is 3 points for each of you, half right is 1. If you asked, 2 at best.",
    "Say only the words on your phone, from your seat. No showing, no pointing, no spelling.",
    "Dessert is lips only, in turns. It counts double, and the very last order triple.",
  ],
  status: "draft",
  color: "#c5dc5b",
};

export default meta;
