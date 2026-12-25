/**
 * Who stands where on the TV during a bark, and where their names go. Pure
 * arithmetic, worked out once when the dogs pop up. In scene units; a place is
 * where somebody's feet are.
 *
 * Kevin is drawn on top of everybody, so nobody's face or name may be where he
 * is standing.
 */

import type { PlayerId } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { closeTo, sees, type Shot } from "./camera";
import { isInPen, type Field, type Side, type Spot } from "./field";
import { TALL, toView, VIEW, type At } from "./scene";
import { besidePen, penOf } from "./yard";

/** How far down his feet have to be for all of his hat to be in the picture. */
export const HEADROOM = TALL + 6;
/** How high a name on a collar is. */
const TAG = 30;
/** A sheep's place is the middle of its body, not its feet. */
export const FEET = 14;

/** How high a dog is on the TV. */
const dogSize = (seats: number): number => (seats <= 4 ? 106 : seats <= 6 ? 92 : 76);
/** A crowd in the pen is drawn smaller, or their faces would lie on each other. One dog only has to leave room for Kevin. */
const rowSize = (dogs: number, seats: number): number => (dogs === 1 ? Math.min(92, dogSize(seats)) : seats <= 6 ? 78 : 64);

export interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}

/** How much of one lies on the other, in square units. */
const overlap = (a: Box, b: Box): number => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Where the face of a dog is. Whatever goes on, nothing should stand on it. */
export const faceOf = (p: At & { size: number }): Box => ({ l: p.x - p.size * 0.32, r: p.x + p.size * 0.32, t: p.y - p.size * 0.98, b: p.y - p.size * 0.4 });
/** Where the collar is. Somebody else's name there would be theirs. */
const chestOf = (p: At & { size: number }): Box => ({ l: p.x - p.size * 0.36, r: p.x + p.size * 0.36, t: p.y - p.size * 0.4, b: p.y - 4 });
/** All of Kevin. */
export const himAt = (feet: At): Box => ({ l: feet.x - 34, r: feet.x + 34, t: feet.y - TALL, b: feet.y + 8 });
/** The same around nobody in particular, with a little air at his sides. */
const HIS_ROOM: Box = { ...himAt({ x: 0, y: 0 }), l: -40, r: 40 };

/** How wide a name on a collar gets. */
const tagWidth = (text: string): number => (ems(text) * 1.06 + 0.8) * 1.4 * 16;

export interface Tag extends At {
  wide: number;
  /** Over its dog's head: nothing else fits there. */
  above: boolean;
}

export interface DogSpot extends At {
  id: PlayerId;
  size: number;
  /** They look towards the middle of the picture. One alone in the pen looks at the place next to it, which is Kevin's. */
  flip: boolean;
  /** Null for a dog in the crowd, whose name is on the list next to it. And where it would only hide somebody else: the collar has to do. */
  tag: Tag | null;
}

/** A crowd in the pen: their names stand next to it as a list, in the order of the rows from the back to the front. More than six, and nobody would find theirs. The kennels say who barked. */
export interface Crowd extends List {
  ids: PlayerId[];
}

export interface List extends At {
  /** The corner the list begins in, and with how many names it begins another column. */
  x0: "left" | "right";
  y0: "top" | "bottom";
  rows: number;
  wide: number;
}

const LIST_MAX = 6;

export interface Standing {
  dogs: DogSpot[];
  crowd: Crowd | null;
  /** Where Kevin comes to rest. */
  kevin: At | null;
}

/** What Kevin does in this bark, as far as this screen knows. */
export interface Him {
  /** Where he stands when the dogs appear, and where his path ends. */
  from: At;
  to: At;
  /** Where he holds his breath, in the gate. Null if he doesn't, or if nobody is supposed to know it yet. */
  gate: At | null;
  /** In the pen before the bark, or after it. */
  wasIn: boolean;
  isIn: boolean;
  /** The dog he got to. */
  dog: PlayerId | null;
}

interface Dog extends At {
  id: PlayerId;
  size: number;
  /** In a row in the pen. It stays there, whoever else needs room. */
  inRow: boolean;
  /** One of several in there. Their names are on the list, not on their collars. */
  listed: boolean;
}

/** Something that nobody's face should be behind. `way`: the only side it can be passed on. */
interface Obstacle extends Box {
  way?: number;
}

const tagBox = ({ x, y, wide }: Tag): Box => ({ l: x - wide / 2, r: x + wide / 2, t: y, b: y + TAG });
/** A lamp that stands at `p`. */
const lampBox = (p: At, k = 1): Box => ({ l: p.x - 18 * k, r: p.x + 18 * k, t: p.y - 50 * k, b: p.y });

/** Everybody's place. `label` is the longest thing that will be written on somebody's collar. On the last bark there is a lamp on the pen, and it has to be seen. */
export function standing(map: Field, dogs: readonly { id: PlayerId; at: Spot }[], seats: number, label: (id: PlayerId) => string, him: Him | null, lamp: At | null = null): Standing {
  const size = dogSize(seats);
  const inPen = dogs.filter((d) => isInPen(map, d.at[0], d.at[1]));
  // Rows as soon as there is no room for him beside whoever is in there. A pen at the side is narrow: behind a single dog he would
  // be looking out over the fence, as if he had climbed it. One along the far edge is low, and a large table needs more room anyway.
  const { side, out } = map.pen;
  const upright = side === "left" || side === "right";
  const rows = inPen.length > (upright ? 0 : side === "top" || seats > 4 ? 1 : 2) ? inRows(map, inPen, rowSize(inPen.length, seats), him) : null;
  const listed = inPen.length > 1;
  const spots: Dog[] = dogs.map(({ id, at }) => {
    const place = rows?.places.get(id);
    if (place) return { id, ...place, size: rowSize(inPen.length, seats), inRow: true, listed };
    const { x, y } = toView(at);
    return keep({ id, x, y: y + size * 0.36, size, inRow: false, listed: false });
  });
  const crowd = rows && listed && inPen.length <= LIST_MAX ? listOf(map, spots.filter((d) => d.listed).sort((a, b) => a.y - b.y || a.x - b.x).map((d) => d.id), label) : null;
  const signs = [...(lamp ? [lampBox(lamp, 1.25)] : []), ...(crowd ? [listBox(crowd)] : [])];
  // Nobody stands where he is, or where he is going to be, or behind the list or the lamp. And the gate is his: whoever is in the way there moves out onto the straw.
  apart(spots, [...(him && !him.wasIn ? [himAt(him.from)] : []), ...(him?.gate ? [{ ...himAt(him.gate), way: upright ? out[0] : undefined }] : []), ...(rows?.kevin ? [himAt(rows.kevin)] : []), ...signs]);

  let kevin: At | null = null;
  if (him) {
    const his = spots.find((d) => d.id === him.dog);
    if (rows) kevin = him.isIn ? rows.kevin : null;
    else if (him.isIn && inPen.length) {
      const near = [...spots.filter((d) => inPen.some((e) => e.id === d.id))].sort((a, b) => Math.hypot(a.x - him.to.x, a.y - him.to.y) - Math.hypot(b.x - him.to.x, b.y - him.to.y))[0];
      kevin = besideInPen(map, inPen.some((d) => d.id === his?.id) ? his! : near, spots);
    }
    if (!kevin && !him.isIn) kevin = his ? besideDog(him.from, his, spots) : freest([0, -30, 30, -60, 60, -90, 90].map((dx) => ({ x: him.to.x + dx, y: him.to.y })), HIS_ROOM, spots.map(faceOf));
    kevin ??= him.to;
  }

  const tags = names(spots, label, kevin && him ? { start: him.wasIn ? null : himAt(him.from), rest: himAt(kevin), dog: him.dog } : null, signs);
  return {
    dogs: spots.map(({ id, x, y, size: high, inRow }) => ({ id, x, y, size: high, flip: x < VIEW.w / 2 !== (inRow && !listed), tag: tags.get(id) ?? null })),
    crowd,
    kevin,
  };
}

/** Kevin in the pen while nobody else needs room. In one at the side he keeps away from the fence behind him, or he would look as if he had climbed it. */
export function homeAt(map: Field, feet: At): At {
  const p = penOf(map);
  return p.upright ? { x: feet.x, y: Math.max(feet.y, p.y + 86) } : feet;
}

/** Inside the picture, with room for a name under the paws. */
function keep<T extends At & { size: number }>(p: T): T {
  const half = p.size * 0.46;
  p.x = clamp(p.x, half + 8, VIEW.w - half - 8);
  p.y = clamp(p.y, p.size + 8, VIEW.h - TAG - 8);
  return p;
}

/**
 * Dogs stand where they were put, but nobody quite hides anybody else: three
 * in one bush are the first laugh, and you have to see that it is three. And
 * whoever has put a dog on top of Kevin sees it next to him. `taken` is where
 * he is, and what else has to be seen.
 */
function apart(spots: Dog[], taken: readonly Obstacle[]): void {
  for (let round = 0; round < 40; round++) {
    let calm = true;
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) {
        const [a, b] = [spots[i], spots[j]];
        if (a.inRow && b.inRow) continue;
        const size = (a.size + b.size) / 2;
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        // Side by side they need more room than one behind the other.
        const near = Math.hypot(dx / (size * 0.66), dy / (size * 0.42));
        if (near >= 0.99) continue;
        calm = false;
        const way = dx > 0 || (dx === 0 && i < j) ? 1 : -1;
        const down = dy >= 0 ? 1 : -1;
        const shove = (1 - near) * size * 0.2 + 0.5;
        if (!a.inRow) keep(Object.assign(a, { x: a.x - way * shove, y: a.y - down * shove * 0.25 }));
        if (!b.inRow) keep(Object.assign(b, { x: b.x + way * shove, y: b.y + down * shove * 0.25 }));
      }
    for (const box of taken)
      for (const p of spots) {
        if (p.inRow || overlap(faceOf(p), box) < 40) continue;
        calm = false;
        const mid = (box.l + box.r) / 2;
        const need = p.size * 0.32 + (box.r - box.l) / 2 + 2;
        const edge = p.size * 0.46 + 8;
        const way = box.way ?? (p.x >= mid ? 1 : -1);
        const free = mid + way * need > edge && mid + way * need < VIEW.w - edge;
        p.x += (free ? way : -way) * Math.min(26, need);
        keep(p);
      }
    if (calm) break;
  }
}

/**
 * In the pen: rows, the front one full, every face over the backs of those in
 * front of it. Kevin gets a place in the last row next to the dog that called
 * him, away from the gate. A pen along the far edge has no room for his hat
 * back there, so he stands beside them.
 */
function inRows(map: Field, dogs: readonly { id: PlayerId; at: Spot }[], size: number, him: Him | null): { places: Map<PlayerId, At>; kevin: At | null } {
  const p = penOf(map);
  const far = p.side === "top";
  const joins = !!him?.isIn;
  const n = dogs.length + (joins ? 1 : 0);
  const cols = p.upright ? (n > 6 ? 3 : 2) : far ? (dogs.length < 3 ? 2 : Math.ceil(dogs.length / (dogs.length > 6 ? 3 : 2))) + (joins ? 1 : 0) : clamp(Math.ceil(n / 2), 2, size < 70 ? 4 : 3);
  const wide = clamp((p.w - size * 0.85) / (cols - 1), size * 0.64, size * 0.95);
  const high = size * 0.58;
  const front = p.side === "bottom" ? VIEW.h - 14 : p.y + p.h - 8;
  const mid = p.x + p.w / 2;

  // Front to back, as they were put. Whoever called him is in the last row, and he comes after that.
  const list: { id: PlayerId | null; x: number }[] = [...dogs].sort((a, b) => Number(joins && a.id === him!.dog) - Number(joins && b.id === him!.dog) || b.at[1] - a.at[1]).map((d) => ({ id: d.id, x: d.at[0] }));
  const places = new Map<PlayerId, At>();
  // A dog that is all alone in there leaves room for him, whether he comes or not: if it only did when he does, it would give him away.
  if (!far && (joins || dogs.length === 1)) list.push({ id: null, x: list[list.length - 1].x + (p.side === "left" ? -1 : 1) });
  const across = joins && far ? cols - 1 : cols;
  // With him at the end of the rows, everybody else moves up a little.
  const shift = joins && far ? -wide / 2 : 0;
  let kevin: At | null = joins && far ? { x: mid + ((cols - 1) / 2) * wide + 4, y: front } : null;
  for (let r = 0; r * across < list.length; r++) {
    const row = list.slice(r * across, (r + 1) * across).sort((a, b) => a.x - b.x);
    row.forEach((d, i) => {
      const at = { x: mid + shift + (i - (row.length - 1) / 2) * wide, y: front - r * high };
      if (d.id !== null) places.set(d.id, at);
      // His mouth is lower than theirs. In the second row of a long pen he can step back a little more, and laugh over them.
      else if (joins) kevin = { x: at.x, y: Math.max(HEADROOM, at.y - (p.upright && r === 1 ? 20 : 10)) };
    });
  }
  return { places, kevin };
}

/** The first of these places where a box this large hides nobody's face and stays in the picture. `costs`: what else speaks against one. */
function freest(tries: readonly At[], box: Box, faces: readonly Box[], costs: (at: At) => number = () => 0): At {
  let best = tries[0];
  let least = Infinity;
  tries.forEach((t, i) => {
    const at = { l: t.x + box.l, r: t.x + box.r, t: t.y + box.t, b: t.y + box.b };
    const lost = (box.r - box.l) * (box.b - box.t) - overlap(at, { l: 6, r: VIEW.w - 6, t: 6, b: VIEW.h - 6 });
    const bad = faces.reduce((n, f) => n + overlap(at, f), 0) + lost * 3 + i * 60 + costs(t);
    if (bad < least) {
      least = bad;
      best = t;
    }
  });
  return best;
}

/** Kevin sits down beside his dog and not on it, and not on anybody else either. `from` is where he started. */
function besideDog(from: At, dog: Dog, dogs: readonly Dog[]): At {
  const way = from.x >= dog.x ? 1 : -1;
  const tries: At[] = [];
  for (const down of [4, 34, -34]) for (const far of [0.62, 0.9, 1.3, 1.8]) for (const side of [way, -way]) tries.push({ x: dog.x + side * far * dog.size, y: Math.max(HEADROOM, dog.y + down) });
  return freest(tries, HIS_ROOM, dogs.map(faceOf));
}

/**
 * A pen with room to spare. When he has come in he stands with the dog that
 * got him there: next to it, or behind it with his head over everybody's.
 * Whoever is further down in the picture is in front, and nobody's face should
 * be behind somebody else.
 */
function besideInPen(map: Field, dog: Dog, dogs: readonly Dog[]): At {
  const p = penOf(map);
  let best: At = dog;
  let least = Infinity;
  let i = 0;
  for (const down of [4, -dog.size * 0.5, -dog.size * 0.72, -dog.size * 0.95, 34, 60])
    for (const side of [0.62, -0.62, 0.35, -0.35, 0, 0.9, -0.9]) {
      const at = { x: clamp(dog.x + side * dog.size, p.x + 30, p.x + p.w - 30), y: clamp(dog.y + down, Math.max(HEADROOM, p.y + 30), p.y + p.h - 4) };
      const him = { ...himAt(at), b: at.y };
      const his = { l: at.x - 25, r: at.x + 25, t: at.y - 68, b: at.y - 24 };
      const hidden = dogs.reduce((n, d) => n + (at.y >= d.y ? overlap(him, faceOf(d)) : overlap(his, { l: d.x - d.size * 0.36, r: d.x + d.size * 0.36, t: d.y - d.size, b: d.y })), 0);
      const bad = hidden + 10 * Math.abs(at.x - (p.x + p.w / 2)) + 12 * i++;
      if (bad < least) {
        least = bad;
        best = at;
      }
    }
  return best;
}

/** The dog he ran to has its name under its paws, and so has whoever stands in front. The others find another place for theirs. */
function names(spots: readonly Dog[], label: (id: PlayerId) => string, him: { start: Box | null; rest: Box; dog: PlayerId | null } | null, others: readonly Box[]): Map<PlayerId, Tag> {
  const faces = [...spots.map(faceOf), ...others];
  const boxes: Box[] = [];
  const out = new Map<PlayerId, Tag>();
  for (const p of [...spots].sort((a, b) => Number(b.id === him?.dog) - Number(a.id === him?.dog) || b.y - a.y || a.x - b.x)) {
    if (p.listed) continue;
    const { size } = p;
    const wide = tagWidth(label(p.id));
    const beside = size * 0.36 + wide / 2;
    const tries: [x: number, y: number, bad: number][] = [[0, 3, 0], [0, -size - TAG, 260]];
    for (const side of [-1, 1]) tries.push([side * size * 0.3, 3, 60], [side * size * 0.6, 3, 110], [side * size * 0.85, 3, 150], [side * beside, -size * 0.2, 170], [side * beside, -size * 0.45, 200], [side * size * 0.45, -size - TAG + 6, 330], [side * wide * 0.42, -size - TAG, 300], [side * size * 0.3, 3 + TAG, 420]);
    tries.push([0, 3 + TAG, 380]);
    // The dog he ran to has its name on the side he isn't on.
    const away = him?.dog === p.id ? Math.sign(p.x - (him.rest.l + him.rest.r) / 2) : 0;
    let tag: Tag = { x: p.x, y: p.y + 3, wide, above: false };
    let least = Infinity;
    for (const [dx, dy, cost] of tries) {
      const x = clamp(p.x + dx, wide / 2 + 4, VIEW.w - wide / 2 - 4);
      const y = clamp(p.y + dy, 4, VIEW.h - TAG);
      const box = { l: x - wide / 2 - 3, r: x + wide / 2 + 3, t: y, b: y + TAG };
      // Closer to somebody else it would be their name.
      const far = (o: At & { size: number }) => Math.hypot(Math.max(0, Math.abs(o.x - x) - wide / 2), Math.max(0, o.y - o.size - TAG - y, y - o.y - 3)) + Math.abs(o.x - x) * 0.3;
      const wrong = spots.some((o) => o !== p && far(o) + 6 < far(p)) ? 1 : 0;
      const hisWay = him ? overlap(box, him.rest) * 3 + (him.start ? overlap(box, him.start) : 0) + (away * dx < 0 ? 140 : 0) : 0;
      const onOthers = spots.reduce((n, o) => (o === p ? n : n + overlap(box, chestOf(o)) * 0.5), 0);
      const bad = boxes.reduce((n, o) => n + overlap(box, o) * 4, 0) + onOthers + faces.reduce((n, f) => n + overlap(box, f), 0) + hisWay + wrong * 900 + cost;
      if (bad < least) {
        least = bad;
        tag = { x, y, wide, above: dy < -size };
      }
    }
    if (spots.length > 6 && least >= wide * TAG * 0.45) continue;
    boxes.push(tagBox(tag));
    out.set(p.id, tag);
  }
  return out;
}

/** The names of a crowded pen, on the bare ground next to it. */
function listOf(map: Field, ids: PlayerId[], label: (id: PlayerId) => string): Crowd {
  const g = besidePen(map);
  // Above a pen it has to leave room for Kevin's hat.
  const hat = penOf(map).upright && g.y0 === "bottom" ? 22 : 0;
  // Along the edge at the top or the bottom the list may go on over the hedge. There is nobody.
  const rows = Math.min(ids.length, g.w > 200 ? LIST_MAX : Math.max(3, Math.floor((g.h - hat + 8) / (TAG + 2))));
  let wide = 0;
  for (let i = 0; i < ids.length; i += rows) wide += Math.max(...ids.slice(i, i + rows).map((id) => tagWidth(label(id)))) + 5;
  return { ids, x: g.x0 === "left" ? Math.min(g.x, VIEW.w - wide) : Math.max(g.x + g.w, wide), y: g.y0 === "top" ? g.y : g.y + g.h - hat, x0: g.x0, y0: g.y0, rows, wide };
}

/** The same list when the camera is close: on the bare ground next to the crowd. The camera moves over a little to make room for it. Null if there is none, or if the crowd isn't in the picture. */
export function listIn(shot: Shot, { dogs, crowd, kevin }: Standing, pen: Side): { shot: Shot; list: List } | null {
  if (!crowd || !kevin || shot.k === 1) return null;
  const back = shot.k ** -0.55;
  const [w, h] = [VIEW.w / 2 / shot.k, VIEW.h / 2 / shot.k];
  const crew = dogs.filter((d) => crowd.ids.includes(d.id));
  const them = [himAt(kevin), ...crew.map((d) => ({ l: d.x - d.size * 0.42, r: d.x + d.size * 0.42 }))];
  const [l, r] = [Math.min(...them.map((b) => b.l)), Math.max(...them.map((b) => b.r))];
  const wide = (crowd.wide / Math.ceil(crowd.ids.length / crowd.rows)) * back;
  // On the side it has been on before.
  const right = pen === "right" || (pen !== "left" && crowd.x0 === "left");
  const all = r - l + 16 + wide;
  if (all > 2 * w - 16) return null;
  const near = closeTo({ x: right ? l + all / 2 : r - all / 2, y: shot.y }, shot.k, pen);
  // No names without their dogs: he may have stopped somewhere else altogether.
  if (!crew.every((d) => sees(near, { l: d.x, r: d.x, t: d.y - d.size * 0.9, b: d.y - d.size * 0.5 }))) return null;
  const high = crowd.ids.length * (TAG + 2) * back;
  const y = clamp(kevin.y - 34 - high / 2, near.y - h + 10, near.y + h - 10 - high);
  // In the middle of what is free, so that it belongs to the picture and not to its frame.
  const gap = ((right ? near.x + w - r : l - near.x + w) - wide) / 2;
  return { shot: near, list: { x: right ? r + gap : l - gap, y, x0: right ? "left" : "right", y0: "top", rows: crowd.ids.length, wide } };
}

/** Where a list is in the picture. `back` is how much smaller it is drawn because the camera is close. */
function listBox({ x, y, x0, y0, rows, wide }: List, back = 1): Box {
  const high = rows * (TAG + 2) * back;
  const across = wide * back;
  return { l: x0 === "left" ? x : x - across, r: x0 === "left" ? x + across : x, t: y0 === "top" ? y : y - high, b: y0 === "top" ? y + high : y };
}

/** Everything that is written about dogs, and what has to be in the picture for it to make sense: the text itself, and the faces it is about. */
export function labelsOf({ dogs, crowd }: Standing): { id: PlayerId | "crowd"; boxes: (back: number) => Box[] }[] {
  const out: { id: PlayerId | "crowd"; boxes: (back: number) => Box[] }[] = dogs.flatMap((d) => {
    const { tag } = d;
    return tag ? [{ id: d.id, boxes: (back: number) => [faceOf(d), { l: tag.x - (tag.wide / 2) * back, r: tag.x + (tag.wide / 2) * back, t: tag.y, b: tag.y + TAG * back }] }] : [];
  });
  if (!crowd) return out;
  return [...out, { id: "crowd", boxes: (back) => [...dogs.filter((d) => crowd.ids.includes(d.id)).map(faceOf), listBox(crowd, back)] }];
}

/**
 * The light every dog gets when he has been there: over its head, on the grass
 * nearby, or in a crowd on its shoulder. In the order he meets them, and none
 * in front of another. `his` is wherever he stops, and `goal` the lamp on the pen.
 */
export function lampSpots(met: readonly PlayerId[], dogs: readonly DogSpot[], his: readonly At[], goal: At): Map<PlayerId, At> {
  const taken = [...his.map(himAt), lampBox(goal, 1.25), ...dogs.map(faceOf), ...dogs.flatMap(({ tag }) => (tag ? [tagBox(tag)] : []))];
  const out = new Map<PlayerId, At>();
  for (const id of met) {
    const dog = dogs.find((d) => d.id === id);
    if (!dog) continue;
    const { x, y, size } = dog;
    const over = y - size - 6 - (dog.tag?.above ? TAG : 0);
    const tries = [{ x, y: over }, { x: x - size * 0.4, y: over + 8 }, { x: x + size * 0.4, y: over + 8 }, { x: x - size * 0.62, y: y + 2 }, { x: x + size * 0.72, y: y + 2 }, { x: x - size * 0.45, y }, { x: x + size * 0.45, y }, { x, y: y + TAG + 56 }, { x, y: over - 46 }];
    // Closer to somebody else's face it would be their number.
    const far = (o: At & { size: number }, at: At) => Math.hypot(o.x - at.x, o.y - o.size * 0.7 - (at.y - 24));
    const at = freest(tries, lampBox({ x: 0, y: 0 }), taken, (p) => (dogs.some((o) => o !== dog && far(o, p) < far(dog, p)) ? 900 : 0));
    // Rather over somebody's ear than in front of another number.
    taken.push(lampBox(at, 1.5));
    out.set(id, at);
  }
  return out;
}

/** The middle of what is written at the gate when somebody goes in: Kevin's ten, and what all the others add up to. Never on a face, and never on a name. */
export function atGate(map: Field, { dogs, crowd, kevin }: Standing, isIn: boolean): { his: At; others: At } {
  const p = penOf(map);
  const [ox, oy] = map.pen.out;
  /** So far along the hedge, and so far out onto the straw. */
  const at = (along: number, out: number): At => ({ x: p.gx + ox * out + (p.upright ? 0 : along), y: p.gy + oy * out + (p.upright ? along : 0) });
  const taken = [...dogs.map(faceOf), ...dogs.flatMap(({ tag }) => (tag ? [tagBox(tag)] : [])), ...(crowd ? [listBox(crowd)] : []), ...(kevin && isIn ? [himAt(kevin)] : [])];
  // All of it has to be in the closeup of the gate, and that is not as high as it is wide.
  const far = p.upright ? 62 : 150;
  const tries = (out: number) => [at(0, out), ...[0, 40].flatMap((more) => [at(-far * 0.6, out + more), at(far * 0.6, out + more), at(0, out + 40), at(-far, out + more), at(far, out + more)]), at(0, -34), at(-far, -20), at(far, -20)];
  const his = freest(tries(p.upright ? 72 : p.side === "top" ? 74 : 88), { l: -56, r: 56, t: -30, b: 30 }, taken);
  if (isIn) taken.push({ l: his.x - 56, r: his.x + 56, t: his.y - 30, b: his.y + 30 });
  return { his, others: freest(tries(p.upright ? 40 : 34), { l: -40, r: 40, t: -22, b: 22 }, taken) };
}

/* What they bark. Everybody has to be able to read everybody's, also when three stand in one bush. */

export interface Shout {
  id: PlayerId;
  text: string;
  /** Type size in rem. */
  size: number;
  /** Middle of the bubble. */
  x: number;
  y: number;
  /** Where the mouth is, seen from there. */
  to: At;
}

/** How large a bubble gets around its word, in scene units. */
const bubble = (text: string, size: number): { w: number; h: number } => ({ w: (ems(text) * 1.08 + 1.5) * size * 16, h: size * 16 * 1.75 });

export function shouts(dogs: readonly DogSpot[], says: (id: PlayerId) => { text: string; size: number }, kevin: At | null): Shout[] {
  // This is when Kevin hears it, and that has to be seen.
  const him = kevin && { l: kevin.x - 44, r: kevin.x + 44, t: kevin.y - 124, b: kevin.y - 4 };
  const heads = dogs.map((d) => ({ l: d.x - d.size * 0.34, r: d.x + d.size * 0.34, t: d.y - d.size * 0.95, b: d.y - d.size * 0.25 }));
  const taken: Box[] = [];
  // The largest voice gets the best place.
  return [...dogs]
    .sort((a, b) => says(b.id).size - says(a.id).size || a.y - b.y)
    .map((d) => {
      const say = says(d.id);
      const { w, h } = bubble(say.text, say.size);
      const mouth = { x: d.x, y: d.y - d.size * 0.62 };
      const inward = d.x < VIEW.w / 2 ? 1 : -1;
      const tries: At[] = [];
      for (const up of [0, 1, 2, 3]) for (const side of [0, inward * 0.35, -inward * 0.35, inward * 0.8]) tries.push({ x: d.x + side * w, y: d.y - d.size - 6 - h / 2 - up * 34 });
      for (const side of [inward, -inward]) for (const y of [-0.6, -0.2, 0.2]) tries.push({ x: d.x + side * (d.size * 0.5 + w / 2), y: d.y + y * d.size });
      let best: Shout | null = null;
      let least = Infinity;
      tries.forEach((t, i) => {
        const x = clamp(t.x, w / 2 + 8, VIEW.w - w / 2 - 8);
        const y = clamp(t.y, h / 2 + 8, VIEW.h - h / 2 - 8);
        const box = { l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 };
        const over = (o: Box) => overlap(box, o);
        const inside = (o: Box, k: number) => x + (mouth.x - x) * k > o.l && x + (mouth.x - x) * k < o.r && y + (mouth.y - y) * k > o.t && y + (mouth.y - y) * k < o.b;
        const crossed = taken.filter((o) => [0.4, 0.55, 0.7, 0.85].some((k) => inside(o, k))).length + dogs.filter((o, k) => o !== d && [0.45, 0.6, 0.75].some((f) => inside(heads[k], f))).length;
        const bad = taken.reduce((n, o) => n + over(o) * 4, 0) + heads.reduce((n, o) => n + over(o), 0) + (him ? over(him) * 3 : 0) + crossed * 1500 + i * 12;
        if (bad < least) {
          least = bad;
          best = { id: d.id, ...say, x, y, to: { x: mouth.x - x, y: mouth.y - y } };
        }
      });
      const { x, y } = best!;
      taken.push({ l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 });
      return best!;
    });
}
