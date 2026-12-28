/**
 * Names under the faces in the rail, where eight people get 40 pixels each.
 * They are cut by how wide they are and not by how many letters they have, and
 * so that two people can still be told apart: "G. Jo" and "G. Bill" instead of
 * twice "Grand". Everywhere else people keep their whole name.
 */

/** Room under a face, in ems of the smallest letters, by the number of people. On the narrowest phones we draw for. */
const ROOM: Readonly<Record<number, number>> = { 4: 7.3, 5: 5.75, 6: 4.6, 7: 4.05, 8: 3.45 };
const MOST_ROOM = 7.6;

/** About how wide a letter is in our bold face, in ems. */
function widthOf(letter: string): number {
  if (/[mwMW@]/.test(letter)) return 0.92;
  if (/[iljI.,'’ ]/.test(letter)) return 0.27;
  if (/[tfr]/.test(letter)) return 0.4;
  return /[A-Z]/.test(letter) ? 0.68 : 0.6;
}
export const wide = (name: string): number => [...name].reduce((sum, x) => sum + widthOf(x), 0);

/** As many letters as fit. */
function cut(name: string, room: number): string {
  const letters = [...name];
  while (letters.length > 1 && wide(letters.join("")) > room) letters.pop();
  // Christopher and Christina are short for somebody else after six letters.
  return letters.join("").trim().replace(/^Christ$/, "Chris");
}

/** `name` in at most `room` ems, and not one of those in `taken`. */
export function shorten(name: string, room: number, taken: readonly string[] = []): string {
  const words = name.trim().split(/\s+/);
  const [first] = words;
  const last = words.at(-1)!;
  const ideas = words.length > 1 ? [name, `${first} ${last[0]}.`, first, `${first[0]}. ${last}`, `${first[0]}. ${cut(last, room - wide(`${first[0]}. `))}`] : [name];
  return ideas.find((x) => wide(x) <= room && !taken.includes(x)) ?? cut(name, room);
}

/** What stands under each face, in the order of the seats: the same on every phone. */
export function railNames(names: readonly string[]): string[] {
  const room = ROOM[names.length] ?? (names.length > 8 ? ROOM[8] : MOST_ROOM);
  const taken: string[] = [];
  for (const name of names) taken.push(shorten(name, room, taken));
  return taken;
}
