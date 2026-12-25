/**
 * An artist's wooden figure, bent into letters. It stands in when a pair
 * without a camera reaches the round in which people are the letters.
 *
 * Pure numbers, safe in the browser: draw each limb as a thick round line and
 * each head as a circle, in a box 100 wide and 120 high. Which figure is meant
 * as which letter is the server's secret (content/figures.ts), so the ids say
 * nothing.
 */

export interface Pose {
  heads: readonly (readonly [x: number, y: number])[];
  limbs: readonly (readonly (readonly [x: number, y: number])[])[];
}

export const POSE_BOX = { w: 100, h: 120, head: 9, limb: 9 } as const;

export const POSES: Readonly<Record<string, Pose>> = {
  man01: { heads: [[50, 12]], limbs: [[[50, 28], [50, 112]], [[14, 30], [86, 30]]] },
  man02: { heads: [[78, 22]], limbs: [[[70, 30], [50, 20], [32, 34], [26, 62], [34, 90], [54, 104], [78, 94]]] },
  man03: { heads: [[34, 12]], limbs: [[[34, 26], [34, 112]], [[34, 62], [72, 28]], [[34, 66], [76, 110]]] },
  man04: { heads: [[50, 12]], limbs: [[[50, 26], [24, 112]], [[50, 26], [76, 112]], [[36, 76], [64, 76]]] },
  man05: { heads: [[30, 12]], limbs: [[[30, 26], [30, 106], [84, 106]]] },
  man06: { heads: [[26, 12], [74, 12]], limbs: [[[26, 26], [26, 112]], [[74, 26], [74, 112]], [[26, 66], [74, 66]]] },
  man07: { heads: [[50, 42]], limbs: [[[50, 112], [50, 70], [22, 22]], [[50, 70], [78, 22]]] },
  man08: { heads: [[50, 12]], limbs: [[[50, 26], [76, 38], [84, 64], [72, 92], [50, 104], [28, 92], [16, 64], [24, 38], [50, 26]]] },
  man09: { heads: [[34, 12]], limbs: [[[34, 26], [34, 112]], [[34, 28], [80, 28]], [[34, 64], [68, 64]]] },
  man10: { heads: [[50, 12]], limbs: [[[50, 26], [50, 112]]] },
  man11: { heads: [[20, 14], [80, 14]], limbs: [[[18, 112], [20, 28], [50, 78], [80, 28], [82, 112]]] },
  man12: { heads: [[62, 12]], limbs: [[[62, 26], [62, 88], [52, 106], [34, 106], [24, 90]]] },
  man13: { heads: [[34, 12]], limbs: [[[34, 26], [34, 112]], [[34, 28], [62, 28], [76, 46], [64, 64], [34, 68]]] },
  man14: { heads: [[24, 12]], limbs: [[[24, 26], [26, 84], [38, 104], [62, 104], [74, 84], [76, 16]]] },
  man15: { heads: [[28, 14]], limbs: [[[28, 112], [28, 28], [72, 110], [72, 16]]] },
  man16: { heads: [[28, 12]], limbs: [[[28, 26], [28, 108], [58, 98], [76, 66], [60, 36], [28, 28]]] },
  man17: { heads: [[14, 14], [86, 14]], limbs: [[[14, 28], [32, 108], [50, 52], [68, 108], [86, 28]]] },
  man18: { heads: [[20, 12]], limbs: [[[22, 26], [50, 108], [80, 16]]] },
};
