/** The company: twelve hands, and the glove who runs the place. */

export type Kind =
  | "thumbs"
  | "sequin"
  | "bone"
  | "nails"
  | "count"
  | "rubber"
  | "robot"
  | "kid"
  | "rings"
  | "knight"
  | "stitch"
  | "garden"
  | "host";

export interface Member {
  name: string;
  skin: string;
  shade: string;
  cuff: string;
  trim: string;
  /** What they stand in front of on a badge. */
  back: string;
  kind: Kind;
}

/** In the order they are given out. HAND_COUNT in game/constants.ts says how many there are. */
export const CAST: readonly Member[] = [
  { name: "Gloria Glove", skin: "#ffd23f", shade: "#e9a800", cuff: "#ffd23f", trim: "#e9a800", back: "#e0263c", kind: "rubber" },
  { name: "Digit Al", skin: "#8fb9d9", shade: "#5e8db3", cuff: "#3d5a80", trim: "#98c1d9", back: "#ffc531", kind: "robot" },
  { name: "Frank N. Stitch", skin: "#8ccf6b", shade: "#5fa644", cuff: "#5b3a29", trim: "#a47148", back: "#7b4bd6", kind: "stitch" },
  { name: "Manny Cure", skin: "#a9683f", shade: "#874c2a", cuff: "#ff6fa3", trim: "#ffd1e1", back: "#7fd6cf", kind: "nails" },
  { name: "Jazz Hans", skin: "#7b4bd6", shade: "#5a2fb0", cuff: "#f5b700", trim: "#fff1b8", back: "#ffb3cb", kind: "sequin" },
  { name: "Phil Anges", skin: "#fff6e0", shade: "#dccfae", cuff: "#2b2140", trim: "#fff6e0", back: "#e8744f", kind: "bone" },
  { name: "Al Thumbs", skin: "#f3ae86", shade: "#d58659", cuff: "#20467a", trim: "#ffffff", back: "#9fdc8c", kind: "thumbs" },
  { name: "Count Fingers", skin: "#d3c8ee", shade: "#a99bd0", cuff: "#241a38", trim: "#e0263c", back: "#0f8b8d", kind: "count" },
  { name: "Kid Gloves", skin: "#4fb8e8", shade: "#2b8dbd", cuff: "#e0263c", trim: "#fff1d0", back: "#ffe08a", kind: "kid" },
  { name: "Ring Leader", skin: "#7c4a2d", shade: "#5c331c", cuff: "#c01a30", trim: "#ffc531", back: "#f2b8a0", kind: "rings" },
  { name: "Sir Knuckles", skin: "#ccd3de", shade: "#97a1b3", cuff: "#8590a5", trim: "#e0263c", back: "#5b7fd1", kind: "knight" },
  { name: "Fern Thumb", skin: "#ecd6a4", shade: "#c9ab6c", cuff: "#3f8f4a", trim: "#ffc531", back: "#f59fb8", kind: "garden" },
];

export const HOST: Member = { name: "Miss Direction", skin: "#ffffff", shade: "#d9d3ea", cuff: "#e0263c", trim: "#ffffff", back: "#0f8b8d", kind: "host" };

export function memberOf(index: number): Member {
  return CAST[((index % CAST.length) + CAST.length) % CAST.length];
}
