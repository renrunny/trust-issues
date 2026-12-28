import { Shrikhand } from "next/font/google";

/** The poster face. Only this game wears it, so it is only fetched once the game is on. */
export const face = Shrikhand({ variable: "--fc-face", subsets: ["latin"], weight: "400", display: "swap", preload: false });
