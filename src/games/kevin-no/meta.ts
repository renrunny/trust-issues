import type { GameMeta } from "@/hub/contract";

const meta: GameMeta = {
  id: "kevin-no",
  title: "Kevin, No",
  tagline: "Sheep run away from a barking dog. Kevin runs to it. Get him in the pen.",
  kind: "party",
  players: { min: 2, max: 10, best: 4 },
  minutes: 5,
  ages: 6,
  lateJoin: true,
  standIn: false,
  howto: [
    "Put your dog in the field. Nobody sees where, so say it out loud. Then every dog barks.",
    "Kevin runs to the nearest dog. He only goes in if that dog is inside the pen.",
    "The other sheep run away. If they reach the straw, they walk in by themselves.",
    "Every sheep that goes in is a point for all who barked. Kevin is ten. Helpers get more.",
    "The third field counts double. The last bark is just Kevin. He runs from dog to dog.",
  ],
  status: "ready",
  color: "#7bd66f",
  seating: "own",
  // The ears are up for one second, and in that time a phone whose dog is on a finger has to hear of it.
  pollMs: 400,
};

export default meta;
