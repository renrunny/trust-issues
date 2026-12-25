/** Which wooden figure (poses.ts) is meant as which letter, and what else it looks like. Server only. */

export const FIGURES: Readonly<Record<string, { is: string; or: string }>> = {
  man01: { is: "T", or: "Y" },
  man02: { is: "C", or: "O" },
  man03: { is: "K", or: "H" },
  man04: { is: "A", or: "H" },
  man05: { is: "L", or: "I" },
  man06: { is: "H", or: "N" },
  man07: { is: "Y", or: "V" },
  man08: { is: "O", or: "D" },
  man09: { is: "F", or: "P" },
  man10: { is: "I", or: "L" },
  man11: { is: "M", or: "N" },
  man12: { is: "J", or: "L" },
  man13: { is: "P", or: "D" },
  man14: { is: "U", or: "V" },
  man15: { is: "N", or: "M" },
  man16: { is: "D", or: "O" },
  man17: { is: "W", or: "M" },
  man18: { is: "V", or: "U" },
};

/** The figure for a letter, and the one for the letter it is mistaken for. */
export const figureOf = (letter: string): string | undefined => Object.keys(FIGURES).find((id) => FIGURES[id].is === letter);
