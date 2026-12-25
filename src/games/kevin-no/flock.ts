/**
 * What a bark does to a flock. Pure: the same field, sheep and dogs always give
 * the same five seconds, on any machine. That is why there is nothing in here
 * but plus, minus, times, divided by and square roots (sines and powers may
 * differ between machines), and why every position is rounded on every tick.
 *
 * The server runs this once when the dogs bark, keeps where everybody ended
 * up, and runs it again whenever the TV asks for the path in between.
 *
 * Lengths are in field units: the field is 1500 wide and 1000 high.
 */

import { bounce, isInPen, onStraw, slot, type Field, type Spot } from "./field";

/* ------------------------------------------------------------------ */
/* The numbers the game lives on. tests/games/kevin-no.test.ts holds   */
/* them to what four dogs should manage.                               */
/* ------------------------------------------------------------------ */

/** How far a bark carries. More dogs, smaller voices, or there would be no quiet corner left. */
export const reach = (pack: number): number => (pack <= 4 ? 400 : pack <= 6 ? 350 : pack <= 8 ? 310 : 280);
/** How far a sheep runs with the dog right behind it, and how much of that is left at the edge of the circle. */
const BOLT = 560;
const EDGE = 0.5;
/** The scare is capped at this, however many dogs there are. The lean towards the gate comes on top. */
const TOP_BOLT = 640;
/** Of a sheep's speed, what is left after a tick. */
const DRAG = 0.963;

/** How far Kevin gets in one bark, and how close he stops. */
export const KEVIN_RUN = 480;
const KEVIN_STOP = 58;
/** He has already said hello to a dog this close. If there is another one further off, he would rather go and see that. */
export const HELLO_ROOM = 150;
/** There is an echo in the pen, and with many dogs about he needs it: a dog in there sounds closer to him than it is. */
export const echo = (pack: number): number => (pack <= 4 ? 1 : pack <= 7 ? 0.7 : 0.5);
/** Up to this many sheep, no further from Kevin than this, go where Kevin goes. */
export const FANS = 3;
const FAN_REACH = 230;

/** The path is 5 s long: 20 ticks a second to work it out, 10 pictures a second to show it. */
export const RUN_SECONDS = 5;
const TICKS = RUN_SECONDS * 20;
const EVERY = 2;
const DT = 1 / 20;

/** Sheep know where the hay is: this much of every run leans towards the gate. */
const HOMING = 0.35;
/** Two dogs this close to the same sheep, and it panics: it no longer runs straight. Two dogs in one bush make a crater. */
const PANIC = 260;
const ZIGZAG = 1.2;

const ELBOW_ROOM = 52;
const DOG_ROOM = 150;
const TOGETHER = 150;
const HUNGRY = 260;

export interface Dog {
  x: number;
  y: number;
}

export interface Bark {
  /** One picture every tenth of a second, the first at the bark: x and y of every sheep in turn, whole numbers. */
  path: number[][];
  end: Spot[];
  /** Who is in the pen now, in the order they went in. */
  penned: number[];
  /** Went in on this bark, with the second at which they passed the gate. */
  inAt: { sheep: number; t: number }[];
  /** Which dog moved each sheep on this bark (its index in `dogs`), or null. If several did, the closest one. */
  by: (number | null)[];
  /** Every dog that moved it: also one that barked nearly as loud (see SHARE). In the order of `dogs`. */
  pushers: number[][];
  /** The dog Kevin ran to, and the sheep that came along. Null if he is in the pen or nobody barked. */
  caller: number | null;
  fans: number[];
  /** Went through the marquee on this bark. */
  dressed: number[];
}

/** Eight directions, for a sheep with a dog exactly on top of it. */
const WAYS: readonly Spot[] = [
  [1, 0],
  [-0.6, 0.8],
  [0, -1],
  [0.8, 0.6],
  [-1, 0],
  [0.6, -0.8],
  [0, 1],
  [-0.8, -0.6],
];

/** A dog heard this much as loud as the loudest one has moved the sheep too. Two dogs side by side did the same work. */
const SHARE = 0.8;

const fine = (n: number) => Math.round(n * 64) / 64;
const far = (ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

/** How far one dog sends a sheep that is `d` away. */
export const bolt = (d: number, pack: number): number => (d >= reach(pack) ? 0 : BOLT * (1 - ((1 - EDGE) * d) / reach(pack)));

/** Where sheep number i would like to be in five seconds, how close the nearest dog is and which one it blames. Null if it heard nothing. */
function fright(field: Field, i: number, x: number, y: number, dogs: readonly Dog[], pack: number): { dx: number; dy: number; near: number; by: number } | null {
  let dx = 0;
  let dy = 0;
  let most = 0;
  let by = -1;
  let near = Infinity;
  let panic = 0;
  dogs.forEach((dog, k) => {
    const d = far(x, y, dog.x, dog.y);
    const push = bolt(d, pack);
    if (!push) return;
    const [ux, uy] = d < 1 ? WAYS[i % WAYS.length] : [(x - dog.x) / d, (y - dog.y) / d];
    dx += ux * push;
    dy += uy * push;
    if (push > most) {
      most = push;
      by = k;
    }
    if (d < PANIC) panic += 1 - (0.5 * d) / PANIC;
    near = Math.min(near, d);
  });
  if (by < 0) return null;
  const size = Math.sqrt(dx * dx + dy * dy);
  if (panic > 1 && size > 1) {
    // More than one dog on its heels: off to one side, every other sheep to the other.
    const aside = (i % 2 ? 1 : -1) * ZIGZAG * Math.min(1, panic - 1);
    const [ux, uy] = [dx / size - (dy / size) * aside, dy / size + (dx / size) * aside];
    const k = size / Math.sqrt(ux * ux + uy * uy);
    dx = ux * k;
    dy = uy * k;
  }
  const [gx, gy] = field.pen.gate;
  const home = Math.max(1, far(x, y, gx, gy));
  dx += ((gx - x) / home) * size * HOMING;
  dy += ((gy - y) / home) * size * HOMING;
  const cap = size > TOP_BOLT ? TOP_BOLT / size : 1;
  return { dx: dx * cap, dy: dy * cap, near, by };
}

/** Where a sheep would run if this were the only dog, which is a promise the other dogs won't keep. Null if it can't hear it. */
export function flight(field: Field, at: Spot, dog: Dog, pack: number): Spot | null {
  const f = fright(field, 0, at[0], at[1], [dog], pack);
  return f && [Math.round(at[0] + f.dx), Math.round(at[1] + f.dy)];
}

/** What a phone knows about the field. The View has all of this. */
export interface Lookout {
  map: Field;
  sheep: readonly Spot[];
  penned: readonly number[];
  /** Null while this phone's owner isn't supposed to know which one he is. */
  kevin: number | null;
  pack: number;
  last: boolean;
}

/** Kevin has nothing to walk to: the dog is right beside him. */
const met = (map: Field, kevin: Spot, dog: Spot) => far(kevin[0], kevin[1], dog[0], dog[1]) < HELLO_ROOM && !isInPen(map, dog[0], dog[1]);

/** This dog is so close to Kevin that he would rather go and see another one. For a word on the phone. */
export const tooClose = (s: Lookout, dog: Spot): boolean =>
  !s.last && s.pack > 1 && s.kevin !== null && !s.penned.includes(s.kevin) && met(s.map, s.sheep[s.kevin], dog);

/**
 * The arrows on the phone: what this dog alone would do. Sheep in earshot run
 * away, Kevin comes. The three around him get none, because they do whatever
 * he does. In the evening nobody knows who he is, so he gets a sheep's arrow.
 * On the last bark the others sleep, and Kevin only hears a dog in earshot.
 * No arrow for him if the dog is right beside him: see HELLO_ROOM.
 */
export function arrows(s: Lookout, dog: Spot): { sheep: number; to: Spot }[] {
  const at = { x: dog[0], y: dog[1] };
  const kevinAt = s.kevin === null || s.penned.includes(s.kevin) ? null : s.sheep[s.kevin];
  const out: { sheep: number; to: Spot }[] = [];
  if (kevinAt) {
    const d = far(kevinAt[0], kevinAt[1], at.x, at.y);
    const go = Math.min(1, s.last ? 1 : KEVIN_RUN / Math.max(1, d));
    if (d > KEVIN_STOP && (s.last ? d < reach(s.pack) : !tooClose(s, dog))) out.push({ sheep: s.kevin!, to: [Math.round(kevinAt[0] + (at.x - kevinAt[0]) * go), Math.round(kevinAt[1] + (at.y - kevinAt[1]) * go)] });
  }
  if (s.last) return out;
  const friends = kevinAt ? fansOf(s.sheep, s.kevin!, (i) => s.penned.includes(i)) : [];
  s.sheep.forEach((from, i) => {
    if (i === s.kevin || s.penned.includes(i) || friends.includes(i)) return;
    const to = flight(s.map, from, at, s.pack);
    if (to) out.push({ sheep: i, to });
  });
  return out;
}

/** The sheep that go where Kevin goes. */
function fansOf(sheep: readonly Spot[], kevin: number, isIn: (i: number) => boolean): number[] {
  const [kx, ky] = sheep[kevin];
  return sheep
    .map((s, i) => ({ i, d: far(s[0], s[1], kx, ky) }))
    .filter(({ i, d }) => i !== kevin && !isIn(i) && d <= FAN_REACH)
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .slice(0, FANS)
    .map(({ i }) => i);
}

/**
 * The dog Kevin will run to: the nearest, but not one he is standing next to
 * if there is another. A dog in the pen always counts, however close, and with
 * many dogs about it sounds closer than it is. -1 without dogs.
 */
export function nearestDog(field: Field, at: Spot, dogs: readonly Dog[], pack: number): number {
  const spots = dogs.map((dog): Spot => [dog.x, dog.y]);
  const known = spots.map((dog) => met(field, at, dog));
  const all = known.every(Boolean);
  let best = -1;
  let near = Infinity;
  spots.forEach((dog, i) => {
    if (known[i] && !all) return;
    const d = far(at[0], at[1], dog[0], dog[1]) * (isInPen(field, dog[0], dog[1]) ? echo(pack) : 1);
    if (d < near) {
      near = d;
      best = i;
    }
  });
  return best;
}

export function bark(field: Field, sheep: readonly Spot[], before: readonly number[], kevin: number, dogs: readonly Dog[], pack: number): Bark {
  const n = sheep.length;
  const x = sheep.map((s) => s[0]);
  const y = sheep.map((s) => s[1]);
  const vx = new Array<number>(n).fill(0);
  const vy = new Array<number>(n).fill(0);
  /** Seconds until a sheep has heard it. Those further away start later, so the flock moves like a wave. */
  const wakes = new Array<number>(n).fill(0);
  const by = new Array<number | null>(n).fill(null);
  const pushers: number[][] = sheep.map(() => []);
  const penned = [...before];
  const isIn = sheep.map((_, i) => before.includes(i));
  const hungry = new Array<boolean>(n).fill(false);
  const inAt: Bark["inAt"] = [];
  const dressed: number[] = [];
  const [gx, gy] = field.pen.gate;
  const [ox, oy] = field.pen.out;

  /* Kevin, and whoever goes with him. */
  const caller = isIn[kevin] || !dogs.length ? null : nearestDog(field, sheep[kevin], dogs, pack);
  const fans: number[] = [];
  if (caller !== null) {
    by[kevin] = caller;
    pushers[kevin] = [caller];
    for (const i of fansOf(sheep, kevin, (k) => isIn[k])) {
      fans.push(i);
      by[i] = caller;
      pushers[i] = [caller];
    }
  }
  const led = (i: number) => i === kevin || fans.includes(i);
  const calledIn = caller !== null && isInPen(field, dogs[caller].x, dogs[caller].y);

  /* Everybody else runs away. */
  for (let i = 0; i < n; i++) {
    if (isIn[i] || led(i)) continue;
    const f = fright(field, i, x[i], y[i], dogs, pack);
    if (!f) continue;
    by[i] = f.by;
    const loud = dogs.map((dog) => bolt(far(x[i], y[i], dog.x, dog.y), pack));
    pushers[i] = loud.flatMap((p, k) => (p > 0 && p >= SHARE * loud[f.by] ? [k] : []));
    // A run that dies away by DRAG every tick covers 1 / (1 - DRAG) ticks' worth of its first speed.
    vx[i] = (f.dx * (1 - DRAG)) / DT;
    vy[i] = (f.dy * (1 - DRAG)) / DT;
    wakes[i] = f.near / 1100 + (i % 4) * 0.03;
  }

  const path: number[][] = [];
  const picture = () => {
    const frame: number[] = [];
    for (let i = 0; i < n; i++) frame.push(Math.round(x[i]), Math.round(y[i]));
    path.push(frame);
  };
  picture();

  const goIn = (i: number, t: number) => {
    isIn[i] = true;
    penned.push(i);
    inAt.push({ sheep: i, t: Math.round(t * 10) / 10 });
  };
  /** Walks sheep i towards a point at `pace` units a second. */
  const walk = (i: number, tx: number, ty: number, pace: number) => {
    const d = far(x[i], y[i], tx, ty);
    const go = Math.min(d, pace * DT);
    if (d > 0.5) {
      vx[i] = (((tx - x[i]) / d) * go) / DT;
      vy[i] = (((ty - y[i]) / d) * go) / DT;
    } else {
      vx[i] = 0;
      vy[i] = 0;
    }
  };

  let kevinLeft = KEVIN_RUN;
  let kevinStopped = false;
  /** Got shoved a moment ago. Sheep that stand still among sheep that stand still are left in peace. */
  const shoved = new Array<boolean>(n).fill(false);
  for (let tick = 1; tick <= TICKS; tick++) {
    const t = tick * DT;
    /** Nobody who smells hay is still on the way when the show is over. */
    const hurry = Math.max(0, t - 2.8) * 220;

    /* 1. Where does everybody want to go? */
    for (let i = 0; i < n; i++) {
      if (isIn[i]) {
        const [sx, sy] = slot(field, penned.indexOf(i));
        walk(i, sx, sy, HUNGRY + hurry);
        continue;
      }
      if (i === kevin) {
        if (caller === null || t < 0.35) continue;
        const dog = dogs[caller];
        const inside = isInPen(field, dog.x, dog.y);
        const d = far(x[i], y[i], dog.x, dog.y);
        if ((d <= KEVIN_STOP && !inside) || kevinLeft <= 0) {
          kevinStopped = true;
          vx[i] = 0;
          vy[i] = 0;
          continue;
        }
        const [tx, ty] = waypoint(field, x[i], y[i], inside ? gx - ox * 20 : dog.x, inside ? gy - oy * 20 : dog.y, inside);
        const pace = Math.min(185, 90 + (t - 0.35) * 200);
        walk(i, tx, ty, pace);
        kevinLeft -= pace * DT;
        continue;
      }
      // His friends go with him, until he stops and they notice the hay.
      if (fans.includes(i) && !(kevinStopped && onStraw(field, x[i], y[i])) && !hungry[i]) {
        // Fans trot after Kevin, a little behind and beside him.
        if (caller === null || t < 0.6) continue;
        const place = fans.indexOf(i);
        if (isIn[kevin]) {
          walk(i, gx - ox * 20, gy - oy * 20, 190);
          continue;
        }
        const d = far(x[i], y[i], x[kevin], y[kevin]);
        if (d > 70 + place * 26) walk(i, x[kevin], y[kevin], 198 - place * 12);
        else {
          vx[i] *= 0.8;
          vy[i] *= 0.8;
        }
        continue;
      }
      // Smells hay. Not on its way out of there with a dog behind it: it has to come back first.
      if (onStraw(field, x[i], y[i]) && (by[i] === null || (x[i] - gx) * vx[i] + (y[i] - gy) * vy[i] <= 0 || vx[i] * vx[i] + vy[i] * vy[i] < 3600)) hungry[i] = true;
      if (hungry[i]) {
        walk(i, gx - ox * 24, gy - oy * 24, HUNGRY + hurry);
        continue;
      }
      if (t <= wakes[i]) continue;
      const speed = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
      if (speed < 24) {
        vx[i] = 0;
        vy[i] = 0;
        continue;
      }
      // Swerve round dogs on the way, and lean the way the neighbours are running. That turns a sheep, it never makes it faster.
      let ax = 0;
      let ay = 0;
      for (const dog of dogs) {
        const d = far(x[i], y[i], dog.x, dog.y);
        if (d >= DOG_ROOM || d < 1) continue;
        const hard = ((DOG_ROOM - d) / DOG_ROOM) * speed * 0.3;
        ax += ((x[i] - dog.x) / d) * hard;
        ay += ((y[i] - dog.y) / d) * hard;
      }
      let count = 0;
      let mx = 0;
      let my = 0;
      for (let j = 0; j < n; j++) {
        if (j === i || isIn[j] || led(j) || hungry[j]) continue;
        const dx = x[j] - x[i];
        const dy = y[j] - y[i];
        if (dx * dx + dy * dy > TOGETHER * TOGETHER || vx[j] * vx[j] + vy[j] * vy[j] < 400) continue;
        count++;
        mx += vx[j];
        my += vy[j];
      }
      if (count) {
        ax += (mx / count - vx[i]) * 0.05;
        ay += (my / count - vy[i]) * 0.05;
      }
      const turned = Math.sqrt((vx[i] + ax) * (vx[i] + ax) + (vy[i] + ay) * (vy[i] + ay));
      const keep = (turned > speed ? speed / turned : 1) * DRAG;
      vx[i] = (vx[i] + ax) * keep;
      vy[i] = (vy[i] + ay) * keep;
    }

    /* 2. Elbow room. */
    const busy = x.map((_, i) => !isIn[i] && (shoved[i] || vx[i] !== 0 || vy[i] !== 0));
    shoved.fill(false);
    if (!busy.includes(true) && t > 1 && isIn.every((here, i) => !here || (vx[i] === 0 && vy[i] === 0))) {
      // Everybody has come to rest: the rest of the path is this picture.
      while (path.length <= TICKS / EVERY) picture();
      break;
    }
    for (let i = 0; i < n; i++) {
      if (isIn[i]) continue;
      for (let j = i + 1; j < n; j++) {
        if (isIn[j] || (!busy[i] && !busy[j])) continue;
        const room = hungry[i] || hungry[j] ? ELBOW_ROOM * 0.6 : ELBOW_ROOM;
        const dx = x[j] - x[i];
        const dy = y[j] - y[i];
        const d2 = dx * dx + dy * dy;
        if (d2 >= room * room) continue;
        const d = Math.sqrt(d2);
        const [ux, uy] = d < 0.5 ? WAYS[(i + j) % WAYS.length] : [dx / d, dy / d];
        const shove = (room - d) * 0.25;
        x[i] -= ux * shove;
        y[i] -= uy * shove;
        x[j] += ux * shove;
        y[j] += uy * shove;
        if (shove > 0.5) {
          shoved[i] = true;
          shoved[j] = true;
        }
      }
    }

    /* 3. Off they go, round whatever is in the way. */
    for (let i = 0; i < n; i++) {
      if (!shoved[i] && vx[i] === 0 && vy[i] === 0) continue;
      const wasX = x[i];
      const wasY = y[i];
      if (isIn[i]) {
        x[i] = fine(x[i] + vx[i] * DT);
        y[i] = fine(y[i] + vy[i] * DT);
        continue;
      }
      const moving = i === kevin || led(i) || hungry[i] || t > wakes[i];
      const next = bounce(field, x[i] + (moving ? vx[i] * DT : 0), y[i] + (moving ? vy[i] * DT : 0), vx[i], vy[i], hungry[i] || (led(i) && calledIn));
      x[i] = fine(next.x);
      y[i] = fine(next.y);
      vx[i] = fine(next.vx);
      vy[i] = fine(next.vy);
      if (isInPen(field, x[i], y[i])) goIn(i, t);
      const tent = field.tent;
      if (tent && !dressed.includes(i) && (x[i] !== wasX || y[i] !== wasY) && x[i] > tent.x && x[i] < tent.x + tent.w && y[i] > tent.y && y[i] < tent.y + tent.h) dressed.push(i);
    }
    if (tick % EVERY === 0) picture();
  }

  const end = x.map((_, i): Spot => (isIn[i] ? slot(field, penned.indexOf(i)) : [Math.round(x[i]), Math.round(y[i])]));
  return { path, end, penned, inAt, by, pushers, caller, fans, dressed };
}

/* ------------------------------------------------------------------ */
/* The last bark                                                       */
/* ------------------------------------------------------------------ */

/** Kevin's walk home takes no longer than this, however many dogs he visits. If it would, he hurries. */
export const WALK_SECONDS = 8;
const WALK_PACE = 250;
/** What he needs to say hello to a dog. */
const HELLO = 0.35;

export interface Walk {
  /** As in Bark: x and y of every sheep, ten pictures a second. Only Kevin moves. */
  path: number[][];
  end: Spot[];
  /** The dogs he got to (index in `dogs`), in that order, with the second at which he did. */
  visits: { dog: number; t: number }[];
  /** The second at which he passed the gate, or null. */
  home: number | null;
}

/**
 * The other sheep are asleep. Kevin runs to the nearest dog he can hear, from
 * there to the nearest one he hasn't met, and so on, until he is in the pen or
 * hears nobody new. A bark carries as far for him as it does for all sheep.
 */
export function walkHome(field: Field, sheep: readonly Spot[], kevin: number, dogs: readonly Dog[], pack: number): Walk {
  const hears = reach(pack);
  let [x, y] = sheep[kevin];
  const [gx, gy] = field.pen.gate;
  const [ox, oy] = field.pen.out;
  const visits: Walk["visits"] = [];
  const steps: Spot[] = [[x, y]];
  let home: number | null = null;
  /** He listens from where the dog is that he has just met, so a row of dogs works if every circle reaches the next dog. */
  let from: Spot = [x, y];
  const next = () => {
    let best = -1;
    let near = hears;
    dogs.forEach((dog, i) => {
      const d = far(from[0], from[1], dog.x, dog.y);
      if (d >= near || visits.some((v) => v.dog === i)) return;
      near = d;
      best = i;
    });
    return best;
  };
  const wait = (seconds: number) => {
    for (let k = 0; k < Math.round(seconds / DT); k++) steps.push([Math.round(x), Math.round(y)]);
  };
  wait(0.4);
  for (let to = next(); to >= 0 && home === null; to = next()) {
    const dog = dogs[to];
    const inside = isInPen(field, dog.x, dog.y);
    let stuck = 0;
    for (let k = 0; k < 240; k++) {
      const d = far(x, y, dog.x, dog.y);
      if (!inside && (d <= KEVIN_STOP || stuck >= 8)) break;
      const [tx, ty] = waypoint(field, x, y, inside ? gx - ox * 20 : dog.x, inside ? gy - oy * 20 : dog.y, inside);
      const left = far(x, y, tx, ty);
      if (left > 0.5) {
        const go = Math.min(left, WALK_PACE * DT) / left;
        const p = bounce(field, x + (tx - x) * go, y + (ty - y) * go, 0, 0, inside);
        const moved = far(x, y, p.x, p.y);
        [x, y] = [fine(p.x), fine(p.y)];
        // The dog is in the pond, or up the tree: this is as near as he gets.
        stuck = moved < 2 ? stuck + 1 : 0;
      } else stuck++;
      steps.push([Math.round(x), Math.round(y)]);
      if (isInPen(field, x, y)) {
        home = (steps.length - 1) * DT;
        break;
      }
    }
    visits.push({ dog: to, t: (steps.length - 1) * DT });
    from = [dog.x, dog.y];
    if (home === null) wait(HELLO);
  }
  // Nobody he can hear: he listens for a while longer.
  if (!visits.length) wait(2);
  if (home !== null) {
    // In the front row, where everybody can see him.
    const place: Spot = [Math.round(gx - ox * 48), Math.round(gy - oy * 48)];
    while (far(x, y, place[0], place[1]) > 2) {
      const left = far(x, y, place[0], place[1]);
      const go = Math.min(1, (WALK_PACE * DT) / left);
      [x, y] = [x + (place[0] - x) * go, y + (place[1] - y) * go];
      steps.push([Math.round(x), Math.round(y)]);
    }
    steps.push(place);
  }
  // Ten pictures a second, and no more than WALK_SECONDS of them.
  const long = (steps.length - 1) * DT;
  const hurry = Math.max(1, long / WALK_SECONDS);
  const stay = sheep.map(([sx, sy]) => [sx, sy]);
  const path: number[][] = [];
  const pictures = Math.ceil((long / hurry) * 10);
  for (let k = 0; k <= pictures; k++) {
    const at = steps[Math.min(steps.length - 1, Math.round((k * hurry) / (10 * DT)))];
    path.push(stay.flatMap((s, i) => (i === kevin ? at : s)));
  }
  const sec = (t: number) => Math.round((t / hurry) * 10) / 10;
  const last = steps[steps.length - 1];
  return { path, end: sheep.map((s, i): Spot => (i === kevin ? last : s)), visits: visits.map((v) => ({ dog: v.dog, t: sec(v.t) })), home: home === null ? null : sec(home) };
}

/** Kevin is in love, not stupid: he goes round a pond, round the end of a wall, and through the gate. */
function waypoint(field: Field, x: number, y: number, tx: number, ty: number, inside: boolean): Spot {
  const [gx, gy] = field.pen.gate;
  const [ox, oy] = field.pen.out;
  let to: Spot = [tx, ty];
  if (inside) {
    // Line up in front of the gate first.
    const ahead = (x - gx) * ox + (y - gy) * oy;
    const aside = Math.abs((x - gx) * oy) + Math.abs((y - gy) * ox);
    if (aside > 45 || ahead < 0) to = [gx + ox * 90, gy + oy * 90];
  }
  for (const o of field.things) {
    // Round the pond, not into it. Unless the dog is in the pond.
    const need = o.r + 34;
    if (far(to[0], to[1], o.x, o.y) < need || far(x, y, to[0], to[1]) < 1) continue;
    const len = far(x, y, to[0], to[1]);
    const ux = (to[0] - x) / len;
    const uy = (to[1] - y) / len;
    const along = (o.x - x) * ux + (o.y - y) * uy;
    if (along <= 0 || along >= len) continue;
    const aside = (o.x - x) * -uy + (o.y - y) * ux;
    if (Math.abs(aside) >= need) continue;
    const way = aside > 0 ? -1 : 1;
    to = [o.x - uy * way * (need + 12), o.y + ux * way * (need + 12)];
  }
  for (const w of field.walls) {
    if (!crosses(x, y, to[0], to[1], w.x1, w.y1, w.x2, w.y2)) continue;
    const len = far(w.x1, w.y1, w.x2, w.y2);
    const ux = (w.x2 - w.x1) / len;
    const uy = (w.y2 - w.y1) / len;
    const ends: Spot[] = [
      [w.x1 - ux * 75, w.y1 - uy * 75],
      [w.x2 + ux * 75, w.y2 + uy * 75],
    ];
    const cost = (e: Spot) => far(x, y, e[0], e[1]) + far(e[0], e[1], to[0], to[1]);
    to = cost(ends[0]) <= cost(ends[1]) ? ends[0] : ends[1];
  }
  return to;
}

function crosses(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): boolean {
  const side = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const a = side(ax, ay, bx, by, cx, cy);
  const b = side(ax, ay, bx, by, dx, dy);
  const c = side(cx, cy, dx, dy, ax, ay);
  const d = side(cx, cy, dx, dy, bx, by);
  return a > 0 !== b > 0 && c > 0 !== d > 0;
}
