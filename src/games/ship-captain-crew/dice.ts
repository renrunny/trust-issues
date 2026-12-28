/** Ship, Captain, Crew: what five dice are worth. */

export const DICE = 5;
export const ROLLS = 3;
/** Two sixes. Nothing beats it. */
export const FULL_CARGO = 12;

/** Who has to come aboard, in this order, and the number that brings them. */
export const ABOARD = ["ship", "captain", "crew"] as const;
export type Role = (typeof ABOARD)[number];
export const FACE: Record<Role, number> = { ship: 6, captain: 5, crew: 4 };

/** One roll: how all five dice lie afterwards. */
export interface Throw {
  /** 1 to 6. Every die stays in its own place all round. */
  dice: number[];
  /** For each die: it was set aside or kept, and not rolled this time. */
  kept: boolean[];
  /** For each die: who it is, or null for one that is only cargo, or nothing yet. */
  roles: (Role | null)[];
}

/** Who comes aboard with these dice. Whoever is there already stays. All three can come at once, but only in their order. */
export function boarding(dice: readonly number[], before: readonly (Role | null)[]): (Role | null)[] {
  const roles = [...before];
  for (const role of ABOARD) {
    if (roles.includes(role)) continue;
    const at = dice.findIndex((face, i) => face === FACE[role] && !roles[i]);
    if (at < 0) break;
    roles[at] = role;
  }
  return roles;
}

/** The first one who is still missing, or null if all three are aboard. */
export const missing = (roles: readonly (Role | null)[]): Role | null => ABOARD.find((role) => !roles.includes(role)) ?? null;

/** Where the two cargo dice lie. Only means something with all three aboard. */
export const cargoAt = (roles: readonly (Role | null)[]): number[] => roles.flatMap((role, i) => (role ? [] : [i]));

/** The two other dice together, or null as long as somebody is missing: without a crew the cargo stays on the quay. */
export function cargoOf(last: Throw | undefined): number | null {
  if (!last || missing(last.roles)) return null;
  return cargoAt(last.roles).reduce((sum, i) => sum + last.dice[i], 0);
}
