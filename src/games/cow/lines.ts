/**
 * Every sentence the TV says, in one place, so that each can be checked to be
 * true: with nobody on the bridge, with one, with ties, with everybody. Pure,
 * and safe in the browser: it only knows what a view knows.
 */

import type { PlayerId } from "@/hub/contract";
import type { View } from "./rules";

/** Somebody's name. In a screen: (id) => table.who(id).name */
export type Who = (id: PlayerId) => string;

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const big = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const list = (all: readonly string[]): string => (all.length < 2 ? (all[0] ?? "Nobody") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`);

/** "1,500 pounds", "34.5 pounds", "20 ounces", "next to nothing". */
export function pounds(n: number): string {
  if (n >= 2) return `${(Math.round(n * 10) / 10).toLocaleString("en-US")} pounds`;
  const oz = Math.round(n * 16);
  return oz < 1 ? "next to nothing" : `${oz} ${oz === 1 ? "ounce" : "ounces"}`;
}

/** "1 pair of shoes", "12 pairs of shoes". */
export const units = (n: number, unit: readonly [one: string, many: string]): string => `${n.toLocaleString("en-US")} ${n === 1 ? unit[0] : unit[1]}`;

/** "a cow" is "the cow" once it has been brought up. "Big Ben" stays Big Ben. */
export const the = (name: string): string => name.replace(/^an? /, "the ");

/** What a thing or a suitcase weighs, in whatever tonight's crossing is counted in. */
export const weigh = (view: View, n: number): string => (view.limit && view.kind === "luggage" ? units(n, view.limit.unit) : pounds(n));

/** "the cow", or "Ella's suitcase". */
export function called(view: View, id: string, who: Who): string {
  const x = view.pile.find((p) => p.id === id);
  if (x?.owner) return `${who(x.owner)}'s suitcase`;
  // On your own phone, your own suitcase isn't in the pile.
  return x ? the(x.name) : `${who(id)}'s suitcase`;
}

/* ------------------------------------------------------------------ */
/* Before anybody steps on the bridge                                  */
/* ------------------------------------------------------------------ */

/** What this crossing is about. */
export function opening(view: View): string {
  const holds = view.limit ? weigh(view, view.limit.n) : "";
  if (view.kind === "luggage") return "Carry somebody else's suitcase. It weighs what they typed.";
  if (view.noBags) return "Those suitcases won't do. Carry one of these instead.";
  if (view.kind === "big") return "The big bridge. Everything counts three times.";
  if (view.kind === "string") return `This bridge is mostly string. It holds ${holds}.`;
  if (view.passenger) return `${view.passenger.many ? "There are" : "There's"} already ${view.passenger.name} on the bridge.`;
  return `Carry one thing across. The bridge holds ${holds}.`;
}

/** Something the shows have already given away about somebody in the room. */
export function gossip(view: View, who: Who): string | null {
  const g = view.gossip;
  if (!g) return null;
  if (g.habit === "lightest") return `${who(g.who)} keeps ending up with the lightest thing.`;
  return `${who(g.who)} has carried the heaviest thing ${g.times === 2 ? "twice" : `${COUNT[g.times]} times`} now.`;
}

/** Something to argue about. */
export function versus(view: View, who: Who): string | null {
  if (!view.versus) return null;
  const [a, b] = view.versus;
  if (view.kind === "luggage") return `Who typed more, ${who(a)} or ${who(b)}?`;
  return `Which is heavier, ${called(view, a, who)} or ${called(view, b, who)}?`;
}

/** How long the room gets to read each of them, in seconds. */
const GOSSIP_FOR = 4;
const OPENING_FOR = 8;
/** From here on it's the last chance. */
const LAST_CHANCE = 4;

/**
 * The one line on the TV before the bridge opens. `gone` is how long people
 * have been talking: view.talked plus what the running clock has done so far.
 * `left` is what it has left.
 */
export function talkLine(view: View, who: Who, gone: number, left: number): string {
  if (view.phase === "lock") return view.from === "pack" ? "The suitcases are shut." : "Here they go.";
  if (view.phase === "pack") return view.in.length ? "Don't say it. Point at whoever has the most." : "Type it on your phone. The TV will show it later.";
  if (left <= LAST_CHANCE) return "Last chance to change it.";
  const news = gossip(view, who);
  if (news && gone < GOSSIP_FOR) return news;
  if (gone < OPENING_FOR + (news ? 2 : 0)) return opening(view);
  return versus(view, who) ?? opening(view);
}

/* ------------------------------------------------------------------ */
/* On the bridge                                                       */
/* ------------------------------------------------------------------ */

type Show = NonNullable<View["show"]>;

/** "The polar bear: 1,000 pounds." */
export const passengerLine = (view: View, show: Show): string => `${big(the(view.passenger?.name ?? "somebody"))}: ${pounds(show.trip.already)}.`;

/** walk[i] is on the bridge. */
export function stepLine(view: View, show: Show, i: number, who: Who): string {
  const w = show.trip.walk[i];
  const again = i > 0 && show.trip.walk[i - 1].what === w.what;
  if (view.kind === "luggage") return `${who(w.id)} has ${called(view, w.what, who)}${again ? ", too." : `: ${weigh(view, w.weight)}.`}`;
  const name = view.pile.find((p) => p.id === w.what)?.name ?? "";
  if (again) return `${who(w.id)}: ${/^(an?|the) /.test(name) ? name.replace(/^(an?|the) /, "another ") : `${name} again`}.`;
  return `${who(w.id)}: ${name}, ${pounds(w.weight)}.`;
}

/** While everything stands still. */
export const hushLine = (show: Show, who: Who): string => `That leaves ${who(show.trip.walk.at(-1)?.id ?? "")}.`;

export function verdictLine(view: View, show: Show): string {
  const { walk, limit, snapped, already } = show.trip;
  if (!walk.length) return "Nobody went. The bridge is fine.";
  const load = walk[walk.length - 1].load;
  if (snapped) {
    if (walk[walk.length - 1].what === "cow") return "Who brought the cow?";
    // To the ounce, or "by 0 pounds" would be a strange way to fall into a river.
    const by = load - limit;
    return by <= 0.05 * limit ? `Snap. By ${weigh(view, view.kind === "luggage" ? by : Math.max(1 / 16, by))}.` : "Snap.";
  }
  if (load > 0.95 * limit) return "It held. Just.";
  return load - already < 0.4 * (limit - already) ? "It held. It hardly noticed." : "It held.";
}

/** A moment after the snap. The same sentence every time, unless they had different suitcases with the same number in them. */
export function blameLine(view: View, show: Show, who: Who): string {
  const { blamed, walk } = show.trip;
  const n = blamed.length;
  const some = n > 3 ? big(n === walk.length ? (COUNT[n] ? `all ${COUNT[n]} of you` : "everybody") : `${COUNT[n] ?? n} people`) : list(blamed.map(who));
  const { what, weight } = walk[walk.length - 1];
  const same = walk.every((w) => w.weight !== weight || w.what === what);
  return `${some} brought ${same ? called(view, what, who) : `${weigh(view, weight)} each`}.`;
}

/** With the points. Null if it held: the numbers say it. */
export function payLine(view: View, show: Show, who: Who): string | null {
  const { saved, tied, walk } = show.trip;
  if (saved) return `${who(saved)} and ${called(view, walk[0].what, who)} made it.`;
  if (!tied.length) return null;
  const geese = tied.length === 2 && walk.slice(0, 2).every((w) => w.what === "goose");
  return `${geese ? "Two geese, one umbrella." : `One umbrella, ${COUNT[tied.length] ?? tied.length} people.`} Nobody gets the ${view.salvage}.`;
}

/** Above the fact, small: "A dozen bowling balls: 192 pounds". Just "A cow" if the sentence below says what she weighs. */
export function factTitle(fact: NonNullable<Show["fact"]>): string {
  const weight = pounds(fact.weight);
  const [number] = weight.split(" ");
  const said: (string | undefined)[] = fact.why.toLowerCase().match(/\d[\d.,]*\d|\w+/g) ?? [];
  return said.includes(number) || said.includes(COUNT[Number(number)] ?? "-") ? big(fact.name) : `${big(fact.name)}: ${weight}`;
}

/** On the luggage crossing, once all the suitcases are open. */
export function mostLine(view: View, show: Show, who: Who): string {
  const most = Math.max(...Object.values(show.weights));
  const top = Object.keys(show.weights).filter((id) => show.weights[id] === most);
  return `${top.length > 3 ? big(`${COUNT[top.length] ?? top.length} people`) : list(top.map(who))} typed the most: ${weigh(view, most)}.`;
}

/** What it was all about for one person, on their own phone once the points are up. */
export function phoneLine(show: Show, me: PlayerId): string {
  const { points, saved, tied, snapped } = show.trip;
  if (points[me] === undefined) return "You walked around the long way.";
  if (!snapped) return "You made it across.";
  if (saved === me) return "You got the umbrella.";
  return tied.includes(me) ? "You had to share the umbrella." : "You're in the river.";
}

/* ------------------------------------------------------------------ */
/* On phones alone                                                     */
/* ------------------------------------------------------------------ */

/** What walk[i] turns out to carry. It goes under their name: "a polar bear", "another goose", "Ella's suitcase". */
export function thingLine(view: View, show: Show, i: number, who: Who): string {
  const { walk } = show.trip;
  const again = i > 0 && walk[i - 1].what === walk[i].what;
  if (view.kind === "luggage") return `${called(view, walk[i].what, who)}${again ? ", too" : ""}`;
  const name = view.pile.find((p) => p.id === walk[i].what)?.name ?? "";
  if (!again) return name;
  return /^(an?|the) /.test(name) ? name.replace(/^(an?|the) /, "another ") : `${name} again`;
}

/** With the points, if it held: who took the biggest share. */
export function bestLine(show: Show, who: Who): string {
  const { walk, points } = show.trip;
  const top = Math.max(...walk.map((w) => points[w.id]));
  const best = walk.filter((w) => points[w.id] === top).map((w) => w.id);
  if (walk.length === 1) return `That's ${top} for ${who(best[0])}.`;
  if (best.length === walk.length) return `That's ${top} each.`;
  if (best.length === 1) return `${who(best[0])} gets the most, ${top}.`;
  return `${best.length > 2 ? big(`${COUNT[best.length] ?? best.length} people`) : list(best.map(who))} get the most, ${top} each.`;
}

/** The question while people choose, and what goes on once they have. `late` are the ones we wait for. */
export function pickTitle(view: View, late: readonly PlayerId[], left: number, who: Who): string {
  if (view.phase === "lock") return "Here they go.";
  if (view.mine === undefined) return view.kind === "luggage" ? "Whose suitcase?" : "What are you carrying?";
  if (left <= LAST_CHANCE) return "Last chance to change it.";
  if (!late.length) return "Everybody has something.";
  return late.length > 2 ? `Waiting for ${COUNT[late.length] ?? late.length} people.` : `Waiting for ${list(late.map(who))}.`;
}

/** Under the question: what is special about this bridge, and what everybody gets. Something to argue about as soon as they have chosen. */
export function pickHint(view: View, tv: View, who: Who, gone: number): string {
  if (view.mine !== undefined) {
    const news = gossip(tv, who);
    if (news && gone < OPENING_FOR + 2) return news;
    return versus(tv, who) ?? "Say something misleading.";
  }
  const rescue = `If it snaps, the lightest gets ${view.salvage}.`;
  if (view.kind === "luggage") return `It weighs what they typed. ${rescue}`;
  if (view.noBags) return "Those suitcases won't do. Carry one of these.";
  if (view.times > 1) return `Everything counts three times. ${rescue}`;
  if (view.passenger) return `${opening(view)} ${rescue}`;
  return `Heavier scores more. ${rescue}`;
}
