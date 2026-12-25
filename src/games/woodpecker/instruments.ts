/** Tonight's instruments. Names and one line each; how they sound is in voices.ts. Safe on every screen. */

export const VOICE_IDS = ["couch", "goose", "kazoo", "balloon", "ghost", "tuba", "bee", "door", "cat", "teapot"] as const;
export type VoiceId = (typeof VOICE_IDS)[number];

export interface Instrument {
  /** On the button, and in sentences: "Dad is on goose." */
  name: string;
  /** Under the name, small. */
  about: string;
}

export const INSTRUMENTS: Readonly<Record<VoiceId, Instrument>> = {
  couch: { name: "Couch groan", about: "Somebody getting up off a low one" },
  goose: { name: "Goose", about: "Has an opinion" },
  kazoo: { name: "Kazoo", about: "Nobody asked for one" },
  balloon: { name: "Wet balloon", about: "Let go of slowly" },
  ghost: { name: "Opera ghost", about: "Still taking lessons" },
  tuba: { name: "Tired tuba", about: "Had a long day" },
  bee: { name: "Bee", about: "Closer than you'd like" },
  door: { name: "Creaky door", about: "Needs oil, won't get any" },
  cat: { name: "Cat at 5 a.m.", about: "Can see the bottom of the bowl" },
  teapot: { name: "Teapot", about: "Any second now" },
};
