import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "euchre",
  title: "Euchre",
  tagline: "Partners, bowers and a five-card hand. Your phone holds the cards.",
  kind: "cards",
  // Always a table of four: the computer takes any chair nobody is sitting in.
  players: { min: 1, max: 4, best: 4, fillTo: 4 },
  minutes: 25,
  ages: 8,
  teams: ["Red fives", "Black fives"],
  // The TV shows the first few without scrolling, so what people argue about most comes first.
  options: [
    {
      type: "choice",
      key: "target",
      label: "Play to",
      choices: [
        { value: 5, label: "5, a quick one" },
        { value: 10, label: "10" },
        { value: 15, label: "15" },
      ],
      default: 10,
    },
    { type: "toggle", key: "stick", label: "Stick the dealer", hint: "All pass twice? The dealer has to call.", default: true },
    {
      type: "choice",
      key: "skill",
      label: "Computer players",
      choices: [
        { value: "easy", label: "Easygoing" },
        { value: "normal", label: "Solid" },
        { value: "sharp", label: "Card shark" },
      ],
      default: "normal",
    },
    {
      type: "choice",
      key: "clock",
      label: "Time to think",
      choices: [
        { value: 20, label: "20 seconds" },
        { value: 45, label: "45 seconds" },
        { value: 0, label: "No limit" },
      ],
      default: 45,
    },
    { type: "toggle", key: "farmers", label: "Farmer's hand", hint: "Three nines or tens? Swap them for the three spare cards.", default: false },
    { type: "toggle", key: "partnerAlone", label: "Order your partner, go alone", hint: "Telling your own partner to pick it up means playing without them.", default: false },
    { type: "toggle", key: "mustHold", label: "No suit, no call", hint: "You need a card of the suit you call.", default: false },
    { type: "toggle", key: "defendAlone", label: "Defend alone", hint: "Take on a loner by yourself. Stopping them is worth 4.", default: false },
  ],
  howto: [
    "Two against two. Your partner sits across the table. Five cards each.",
    "Call a suit as trump, or pass. Whoever calls it has to take three of the five tricks.",
    "The jack of trump is the best card. The other jack of its colour is second best.",
    "Three tricks 1 point, all five 2, all five alone 4. Fall short and they get 2.",
    "Follow the suit that was led if you can. Your phone knows the rest.",
  ],
  pocket: {
    tagline: "Partners, bowers and a five-card hand, right there on your phone.",
    howto: [
      "Two against two. Your partner wears your colour, and isn't the person next to you.",
      "Call a suit as trump, or pass. The side that calls has to take three of the five tricks.",
      "The jack of trump is the best card. The other jack of its colour is second best.",
      "Follow the suit that was led if you can. Trumps beat everything else.",
      "Three tricks 1 point, all five 2, all five alone 4. Fall short and they get 2.",
    ],
  },
  status: "ready",
  seating: "own",
  // A finished trick is only on the table for two seconds, so a screen without live pings has to look often.
  pollMs: 600,
  order: 2,
  color: "#3fc79a",
};

export default meta;
