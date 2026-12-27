"use client";

/** Before the race: tap a racer and stand beside it. Then everybody else turns up, on all phones at once, and the ribbon falls. */

import { useCallback, useMemo, useRef } from "react";
import type { PlayerId } from "@/hub/contract";
import { Character, cx, ems, type Mood } from "@/hub/kit";
import { fx, easeInOut, lerp, PocketScene, ramp, useBeats, useWish } from "@/party";
import type { Props } from "./Pocket";
import type { RunnerId } from "./engine";
import { cells, columnsFor, W, type Cell } from "./pocket-stage";
import { Heading, ownedBy, people, sizeFor, Wood } from "./pocket-words";
import { PhoneDirt, PhoneSky } from "./pocket-world";
import { Rosette } from "./props";
import { Prop } from "./race";
import { Racer, type Pose } from "./racer";
import type { RunnerView } from "./rules";
import { move, put, ticking, useDrawing } from "./scene";

/** The heading ends here, and the racers begin. */
const TOP = 84;
/** The ribbon comes down at this moment, and hits somebody. */
const RIBBON = 2.5;
const LANDS = RIBBON + 0.36;

interface Owner {
  id: PlayerId;
  runner: RunnerId;
  x: number;
  y: number;
  size: number;
  z: number;
  /** Comes in from the left. */
  left: boolean;
  /** When they have arrived. */
  at: number;
}

/** Warming up, badly. */
const WARM: readonly { pose: Pose; mood: Mood }[] = [
  { pose: "salute", mood: "wave" },
  { pose: "run", mood: "sly" },
  { pose: "sit", mood: "think" },
  { pose: "cheer", mood: "deadpan" },
  { pose: "run", mood: "asleep" },
  { pose: "run", mood: "happy" },
];

export function PocketPaddock(props: Props) {
  return <PocketScene className="fix-p-scene">{(h) => <Picture h={h} {...props} />}</PocketScene>;
}

function Picture({ h, view, table, me, send }: Props & { h: number }) {
  const { calm } = table;
  const { field, favorite, race, phase, prize } = view;
  const n = field.length;
  const dealing = phase === "deal";
  const shut = phase === "lock";
  const [pick, choose] = useWish<string | null>(table, view.mine?.pick ?? null, (racer) => send({ type: "pick", racer: racer! }));

  // On a tall phone six racers stand in three rows of two, on a small one in two rows of three.
  const columns = n <= 4 ? 2 : columnsFor(n, h - 14 - TOP, 60);
  const spots = useMemo(() => cells(n, TOP, h - 14, columns), [n, h, columns]);
  const { w, h: tall } = spots[0];
  // Four racers have room for a word about themselves.
  const bios = n <= 4;
  const size = Math.min(w * (columns === 2 ? 0.74 : 1.06), (tall - (bios ? 66 : 48)) / 1.02);
  const feet = (c: Cell) => c.y - tall / 2 + size * 1.08 + 4;
  const far = Math.round(feet(spots[0]) - size * 0.42);

  /** Everybody next to their racer. Until the others turn up, that is only me. */
  const { owners, lean } = useMemo(() => {
    const out: Owner[] = [];
    const lean: Record<RunnerId, number> = {};
    const here = table.seats.filter((s) => !s.gone).map((s) => s.id);
    field.forEach((r, i) => {
      const c = spots[i];
      const ids = (dealing ? (view.backers?.[r.id] ?? []) : pick === r.id ? [me.id] : []).filter((id) => here.includes(id));
      const k = ids.length;
      lean[r.id] = k === 1 ? -c.w * 0.15 : 0;
      const each = k <= 1 ? size * 0.72 : k === 2 ? size * 0.6 : Math.min(size * 0.56, (c.w * 0.98) / ((k - 1) * 0.56 + 1));
      ids.forEach((id, j) => {
        const x = k === 1 ? c.x + c.w * 0.24 : k === 2 ? c.x + (j ? -1 : 1) * c.w * 0.31 : c.x + (j - (k - 1) / 2) * each * 0.56;
        out.push({ id, runner: r.id, x, y: feet(c) + 6, size: each, z: 14 + j, left: x < W / 2, at: 0 });
      });
    });
    // From the outside to the middle, but I was here first.
    const late = out.filter((o) => o.id !== me.id).sort((a, b) => Math.abs(b.x - W / 2) - Math.abs(a.x - W / 2));
    late.forEach((o, i) => (o.at = 1 + (1.1 * (i + 1)) / late.length));
    return { owners: [...out.filter((o) => o.id === me.id), ...late], lean };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field, spots, size, dealing, view.backers, pick, me.id, table.seats]);

  const beat = useBeats(table, dealing ? [...owners.map((o) => o.at), LANDS, LANDS + 1.2] : [], (i) => i < owners.length && fx.knock(0, 0.22), table.step);
  // From when the ribbon lands: owners are there before it is.
  const step = dealing ? beat - owners.length : 9;
  useBeats(table, dealing ? [RIBBON, LANDS] : [], (i) => (i ? fx.boing(0, 0.32) : fx.fall(0, 0.34, 0.1)), `${table.step}:ribbon`);
  const worn = dealing && !!favorite && step >= 1;

  const racer = useRef<Record<string, HTMLDivElement | null>>({});
  const body = useRef<Record<string, HTMLDivElement | null>>({});
  const person = useRef<Record<string, HTMLDivElement | null>>({});
  const drop = useRef<HTMLDivElement>(null);
  const draw = useCallback(
    (t: number) => {
      const now = ticking();
      field.forEach((r, i) => {
        const c = spots[i];
        put(racer.current[r.id], "transform", move(c.x + lean[r.id] * (dealing && !calm && r.id !== pick ? easeInOut(ramp(t, 0.1, 0.9)) : 1), feet(c)));
        // A hop now and then, never two of them at once. Whoever has been picked can hardly wait.
        const mine = !dealing && r.id === pick;
        const u = mine ? now % 0.95 : (now + i * 0.9) % (0.9 * n + 1.4);
        const still = calm || (dealing && t > RIBBON - 0.2);
        const hop = still ? 0 : Math.sin(ramp(u, 0, 0.42) * Math.PI);
        const land = still ? 0 : Math.sin(ramp(u, 0.42, 0.66) * Math.PI);
        put(body.current[r.id], "transform", `translateY(${((-hop * size * 0.13) / 16).toFixed(3)}rem) scale(${(1 + 0.05 * land).toFixed(3)},${(1 - 0.08 * land).toFixed(3)})`);
      });
      for (const o of owners) {
        const el = person.current[o.id];
        if (!dealing || calm || o.id === me.id) {
          put(el, "transform", move(o.x, o.y));
          put(el, "opacity", dealing && o.id !== me.id ? ramp(t, 0.2, 0.7).toFixed(2) : "1");
          continue;
        }
        const from = o.left ? -60 : W + 60;
        const k = ramp(t, o.at - 0.62, o.at);
        const walks = k > 0 && k < 1;
        const pace = ((t - o.at) * 3.1) % 1;
        // Coming to a stop leaves everybody swaying.
        const sway = t > o.at ? Math.sin((t - o.at) * 13) * Math.exp(-(t - o.at) * 5) : 0;
        put(el, "opacity", "1");
        put(el, "transform", move(lerp(from, o.x, k), o.y - (walks ? Math.abs(Math.sin(pace * Math.PI)) * 8 : 0), ` rotate(${(walks ? Math.sin(pace * 2 * Math.PI) * 5 : sway * 5).toFixed(2)}deg)`));
      }
      if (!favorite) return;
      const c = spots[field.findIndex((r) => r.id === favorite)];
      const down = ramp(t, RIBBON, LANDS);
      put(drop.current, "display", dealing && !calm && down > 0 && down < 1 ? "block" : "none");
      put(drop.current, "transform", move(c.x + lean[favorite], lerp(-60, feet(c) - (38 * size) / 200, down * down), ` scale(${lerp(3, size / 200, down).toFixed(3)}) rotate(${(-50 * (1 - down)).toFixed(1)}deg)`));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [field, spots, lean, size, dealing, calm, owners, favorite, pick, n, me.id],
  );
  useDrawing(table, draw);

  const mine = field.find((r) => r.id === pick);
  const star = favorite && field.find((r) => r.id === favorite);
  const waiting = table.seats.filter((s) => s.waiting && !s.gone && s.id !== me.id).map((s) => s.id);
  const title = ((): string => {
    if (dealing) {
      if (step < 1 || !star) return "Look who picked whom.";
      return `${star.name} is the favorite.`;
    }
    if (shut) return pick ? "The gate is shut." : "Too late this time.";
    return race === 1 ? "Pick your racer." : race < view.races ? "It rained. Pick your racer." : "Last race. It pays triple.";
  })();
  const note = ((): string | undefined => {
    if (dealing) return step < 1 ? undefined : "A little faster than the rest.";
    if (shut) return pick ? "Hands off." : "You get no racer in this one.";
    if (!mine) return `First pays ${prize.first}, second pays ${prize.second}.`;
    if (!bios) return mine.bio;
    if (waiting.length) return `${waiting.length > 1 ? `${waiting.length} more to go` : `Waiting for ${people(table, me.id, waiting, true)}`}. You can still switch.`;
    return "Everybody has picked. Last chance to switch.";
  })();

  const look = (r: RunnerView, i: number): { pose: Pose; mood: Mood } => {
    if (!dealing) return r.id === pick ? { pose: "cheer", mood: "win" } : r.champion && !pick ? { pose: "cheer", mood: "happy" } : WARM[(i + race) % WARM.length];
    if (!view.backers![r.id].length) return { pose: "run", mood: step >= 0 ? "sad" : "think" };
    if (step >= 1 && r.id === favorite) return { pose: "cheer", mood: step < 2 ? "shock" : "win" };
    return { pose: "run", mood: step >= 1 ? "think" : "happy" };
  };
  const standing = (o: Owner): Mood => {
    if (!dealing || step < 1 || !favorite) return "happy";
    return o.runner === favorite ? (step < 2 ? "shock" : "win") : "sly";
  };

  return (
    <>
      <PhoneSky course={view.course} h={h} far={far} />
      <PhoneDirt course={view.course} far={far} near={h - 22} h={h} size={size > 120 ? 1.15 : 1} />
      <Heading note={note} size={dealing && step >= 1 ? sizeFor(title, 366, 1, 1.5, 1.85) : undefined}>{title}</Heading>

      {field.map((r, i) => {
        const c = spots[i];
        const { pose, mood } = look(r, i);
        // Whose it is, everybody sees when they get there.
        const there = dealing ? view.backers![r.id].filter((id) => beat > owners.findIndex((o) => o.id === id)) : [];
        // On a narrow sign mine is simply mine: whoever I share it with stands right there.
        const narrow = columns > 2;
        // Two owners and a long name are too much wood for one racer. They stand there too.
        const crowded = narrow && there.length === 2 && !there.includes(me.id) && ems(r.name) * 0.86 * 16 * 1.08 > c.w - 26;
        const sign = dealing && !crowded && there.length === view.backers![r.id].length ? ownedBy(table, me.id, r.name, narrow && there.includes(me.id) ? [me.id] : there, narrow) : { name: r.name };
        return (
          <div key={r.id} className="contents">
            <div ref={(el) => void (racer.current[r.id] = el)} className="party-at" style={{ zIndex: 12, fontSize: `${size / 16}rem`, transform: move(c.x, feet(c)) }}>
              <div className="fix-shade" />
              <div ref={(el) => void (body.current[r.id] = el)} className="fix-body">
                <Racer cast={r.cast} mood={mood} pose={pose} champion={r.champion} favorite={worn && r.id === favorite} lively={!calm} />
              </div>
            </div>
            <button
              type="button"
              className="fix-p-spot"
              data-testid={`racer-${r.id}`}
              aria-pressed={pick === r.id}
              aria-label={r.name}
              disabled={shut || dealing}
              onClick={() => choose(r.id)}
              style={{ left: `${(c.x - c.w / 2) / 16}rem`, top: `${(c.y - c.h / 2) / 16}rem`, width: `${c.w / 16}rem`, height: `${c.h / 16}rem` }}
            >
              <span style={{ top: `${(size * 1.08 - 2) / 16}rem` }}>
                <Wood name={sign.name} over={"over" in sign ? sign.over : undefined} width={c.w - 8} size={bios ? 1.3 : 1.12} gold={!dealing && pick === r.id}>
                  {bios && !dealing && <small>{r.bio}</small>}
                </Wood>
              </span>
            </button>
          </div>
        );
      })}

      {owners.map((o) => (
        <div key={o.id} ref={(el) => void (person.current[o.id] = el)} className="party-at" style={{ zIndex: o.z, fontSize: `${(o.size / 16).toFixed(2)}rem`, transform: move(-200, o.y) }}>
          <div className={cx("fix-watcher", !dealing && !calm && "fix-p-pop")}>
            <Character index={table.who(o.id).avatar} mood={standing(o)} flip={o.x < W / 2 && dealing} still={calm} />
          </div>
        </div>
      ))}
      <Prop z={60} ref={drop}>
        <Rosette />
      </Prop>
    </>
  );
}

