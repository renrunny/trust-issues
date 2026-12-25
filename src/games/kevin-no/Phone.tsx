"use client";

/** The phone: where does your dog go, and what came of it. Every sentence is in words.ts. */

import { memo, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { PhoneProps, SeatView } from "@/hub/contract";
import { buzz } from "@/hub/kit";
import { LookUp, usePhoneSound, useBeats, useWish, wakePhoneSound, Won } from "@/party";
import { DogArt, KevinArt, SheepArt } from "./animals";
import { COLLARS, VOICES } from "./dogs";
import { showTimes } from "./engine";
import { FIELD, type Field, type Spot } from "./field";
import { Finger } from "./finger";
import { arrows, reach } from "./flock";
import "./kevin-no.css";
import type { Move, View } from "./rules";
import { K, toView, VIEW, type At } from "./scene";
import { outOfTent } from "./stage";
import { barkLike } from "./voices";
import { afterBark, ask, split, underMap } from "./words";
import { FenceBack, FenceFront, Ground, Lamp, Marquee, PAINTS, Thing, ThingShade, Wall, WayOut } from "./world";

/* ------------------------------------------------------------------ */
/* The map                                                             */
/* ------------------------------------------------------------------ */

/** The same picture as on the TV, with thicker fences. While the dogs are placed the gate is open. */
const Paper = memo(function Paper({ map }: { map: Field }) {
  const { tent } = map;
  return (
    <>
      <Ground map={map} bold={1.4} />
      <FenceBack map={map} bold={1.5} />
      {map.walls.map((w, i) => (
        <Wall key={i} wall={w} scene={map.scene} />
      ))}
      {[...map.things]
        .sort((a, b) => a.y - b.y)
        .map((o) => {
          const { x, y } = toView([o.x, o.y]);
          return (
            <g key={o.kind} transform={`translate(${x} ${y})`}>
              <ThingShade kind={o.kind} scene={map.scene} />
              <Thing kind={o.kind} scene={map.scene} />
            </g>
          );
        })}
      {tent && (
        <g transform={`translate(${tent.x * K} ${tent.y * K})`}>
          <Marquee w={tent.w * K} h={tent.h * K} />
        </g>
      )}
    </>
  );
});

const Flock = memo(function Flock({ view: v }: { view: Pick<View, "sheep" | "kevin" | "penned" | "dressed" | "last" | "field"> }) {
  const order = v.sheep.map((_, i) => i).sort((a, b) => v.sheep[a][1] - v.sheep[b][1]);
  return (
    <g style={{ "--wool": PAINTS[v.field.scene].wool } as React.CSSProperties}>
      {order.map((i) => {
        const { x, y } = seenAt(v.field.map, v.sheep[i], i === v.kevin);
        if (i === v.kevin)
          return (
            <g key={i} transform={`translate(${x} ${feet(y, 18, 122)}) scale(0.94)`} data-legs="0">
              <KevinArt veil={v.dressed.includes(i)} />
            </g>
          );
        return (
          <g key={i} transform={`translate(${x} ${y + 15}) scale(${i % 3 ? -0.64 : 0.64} 0.64)`} data-legs="0" data-head={v.last ? "asleep" : "graze"} opacity={v.last ? 0.75 : 1}>
            <SheepArt wears={v.dressed.includes(i) ? i % 3 : null} />
          </g>
        );
      })}
    </g>
  );
});

/** Near the far edge whoever is large comes a little closer: the hat is the whole point. */
const feet = (y: number, down: number, high: number): number => Math.min(VIEW.h - 6, Math.max(high, y + down));

/** Where a sheep is in the picture: nobody stands on the tent. */
function seenAt(map: Field, spot: Spot, his: boolean): At {
  const at = toView(spot);
  return { x: at.x, y: at.y + outOfTent(map, at, his) };
}

/** Short and thick: from just outside the wool, as far as this one would get. */
function Arrow({ from, to, his, dog }: { from: At; to: At; his: boolean; dog: At }) {
  // His starts and ends where he is drawn.
  const drawn = (p: At): At => (his ? { x: p.x, y: feet(p.y, 18, 122) - 34 } : p);
  const [a, b] = [drawn(from), drawn(to)];
  const long = Math.hypot(b.x - a.x, b.y - a.y);
  if (long < 26) return null;
  const [ux, uy] = [(b.x - a.x) / long, (b.y - a.y) / long];
  const start = Math.min(his ? 44 : 27, long * 0.35);
  // His points at the dog he is running to, and doesn't hide behind it.
  const short = his ? Math.max(0, 46 - Math.hypot(b.x - dog.x, b.y - dog.y)) : 0;
  const end = Math.max(start + 22, his ? long - short : Math.min(long, 128));
  const at = (d: number, side = 0) => `${(a.x + ux * d - uy * side).toFixed(1)} ${(a.y + uy * d + ux * side).toFixed(1)}`;
  const w = his ? 9 : 5.5;
  const head = his ? 30 : 21;
  const d = `M${at(start, w)}L${at(end - head, w)}L${at(end - head, w * 2.5)}L${at(end)}L${at(end - head, -w * 2.5)}L${at(end - head, -w)}L${at(start, -w)}z`;
  return <path d={d} fill={his ? "#ff5d4e" : "#fff"} stroke={INK} strokeWidth="5" strokeLinejoin="round" />;
}

/** The dog's middle is on its spot, not its feet. */
const DOG = { scale: 0.5, down: 46 };

function MapOf({ view, dog, seat, off, held, children, ...events }: { view: View; dog: Spot | null; seat: SeatView; off: boolean; held: boolean; children?: ReactNode } & Record<"onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onLostPointerCapture", (e: PointerEvent<HTMLDivElement>) => void>) {
  const { field, sheep, penned, kevin, pack, last } = view;
  const { map } = field;
  const goes = useMemo(() => (dog && !off ? arrows({ map, sheep, penned, kevin, pack, last }, dog) : []), [map, sheep, penned, kevin, pack, last, dog, off]);
  const at = dog ? toView(dog) : null;
  const kevinAt = kevin === null ? null : toView(sheep[kevin]);
  const r = reach(pack) * K;
  const collar = COLLARS[seat.index % COLLARS.length];
  return (
    <div className="kevin-no-map" role="application" aria-label="The field. Tap where your dog goes." data-testid="map" data-x={dog?.[0]} data-y={dog?.[1]} data-off={off ? "" : undefined} data-held={held ? "" : undefined} {...events}>
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden>
        <Paper map={map} />
        {last && <rect width={VIEW.w} height={VIEW.h} fill="#11173f" opacity="0.5" />}
        {last && kevinAt && <circle cx={kevinAt.x} cy={kevinAt.y} r={r} fill="#ffe9a8" fillOpacity="0.14" stroke="#ffe9a8" strokeWidth="8" strokeDasharray="6 20" strokeLinecap="round" />}
        {view.gotOut && kevinAt && <WayOut map={map} to={kevinAt} />}
        {last && (
          <g transform={`translate(${(map.pen.x + map.pen.w / 2) * K} ${(map.pen.y + map.pen.h / 2) * K + 26}) scale(1.7)`}>
            <Lamp lit />
          </g>
        )}
        <Flock view={view} />
        <FenceFront map={map} bold={1.5} />
        {at && !off && <circle cx={at.x} cy={at.y} r={r} fill="#fff" fillOpacity="0.13" stroke="#fff" strokeWidth="6" strokeDasharray="16 14" />}
        {at &&
          goes.map(({ sheep: i, to }) => <Arrow key={i} from={seenAt(map, sheep[i], i === kevin)} to={toView(to)} his={i === kevin} dog={{ x: at.x, y: feet(at.y, DOG.down, 122) - 60 }} />)}
        {at && (
          <g transform={`translate(${at.x} ${feet(at.y, DOG.down, 122)}) scale(${at.x < VIEW.w / 2 ? -DOG.scale : DOG.scale} ${DOG.scale})`}>
            <DogArt avatar={seat.avatar} collar={collar} mood={off ? "deadpan" : "happy"} />
          </g>
        )}
      </svg>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* A finger on it                                                      */
/* ------------------------------------------------------------------ */

/** While it is dragged, the dog runs ahead of the thumb. */
const LIFT = 28;
/** A thumb rolls a little when it taps. Up to this far it is still a tap, as on the hub's buttons. */
const ROLLS = 15;
/** Whoever wants the dog that another finger has gets that far in this many milliseconds. A thumb that only lies there creeps. */
const SETS_OUT = 400;

/** Where a finger came down and when, and where it was when it was last seen moving. */
interface Grip {
  x: number;
  y: number;
  at: number;
  dragged: boolean;
  still: [x: number, y: number];
}
const gripOf = ({ clientX: x, clientY: y, timeStamp: at }: PointerEvent): Grip => ({ x, y, at, dragged: false, still: [x, y] });

/** What a finger does is in finger.ts. This tells it where it is on the map, and when to let go. */
function useFinger({ open, paused, deadline, serverNow, mine, put }: { open: boolean; paused: boolean; deadline: number | null; serverNow: () => number; mine: Spot | null; put: (at: Spot) => void }) {
  const [held, setHeld] = useState<Spot | null>(null);
  const [finger] = useState(() => new Finger(put, setHeld));
  useEffect(() => finger.sendsTo(put));
  /** Whoever gets the dog is alone in here: the others have to set out again if they want it back. */
  const grips = useRef(new Map<number, Grip>());
  /** The last one that dragged him. If a palm or a pause has taken him from it and it goes on, it has him again. */
  const drags = useRef<number | null>(null);

  useEffect(() => finger.pause(paused, mine), [finger, paused, mine]);
  // Time is up, by the clock or because the game says so.
  useEffect(() => {
    if (open && (paused || deadline === null)) return;
    const end = setTimeout(() => finger.lift(), open ? Math.max(0, deadline! - serverNow()) : 0);
    return () => clearTimeout(end);
  }, [finger, open, paused, deadline, serverNow]);
  // A phone that is put away or gets a call never says that the finger has gone.
  useEffect(() => {
    const go = () => finger.lift();
    const hidden = () => document.hidden && go();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("blur", go);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("blur", go);
      finger.stop();
    };
  }, [finger]);

  const spotOf = (e: PointerEvent<HTMLDivElement>, lift: number): Spot => {
    const box = e.currentTarget.getBoundingClientRect();
    const fit = (n: number, of: number) => Math.round(Math.min(of, Math.max(0, n * of)));
    return [fit((e.clientX - box.left) / box.width, FIELD.w), fit((e.clientY - lift - box.top) / box.height, FIELD.h)];
  };
  const gone = (e: PointerEvent<HTMLDivElement>) => finger.lift(e.pointerId);
  const events = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (!open || paused || e.button > 0) return;
      // The thumb that holds the phone often lies on the map as well. It keeps the dog only while it is dragging him.
      if (!e.isPrimary && finger.moving) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      grips.current = new Map([[e.pointerId, gripOf(e)]]);
      finger.press(e.pointerId, spotOf(e, 0));
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const has = finger.holds(e.pointerId);
      if (!finger.busy && !(open && !paused && e.buttons && drags.current === e.pointerId)) return;
      let f = grips.current.get(e.pointerId);
      if (!f || (!has && e.timeStamp - f.at > SETS_OUT)) grips.current.set(e.pointerId, (f = gripOf(e)));
      if (!f.dragged && Math.hypot(e.clientX - f.x, e.clientY - f.y) < ROLLS) return;
      const spot = spotOf(e, e.pointerType === "mouse" ? 0 : LIFT);
      if (!has) {
        // Another one has come down since, or this one was too late. The dog goes to whoever drags.
        if (finger.moving) return;
        grips.current = new Map([[e.pointerId, f]]);
        finger.press(e.pointerId, spot);
      }
      f.dragged = true;
      drags.current = e.pointerId;
      const far = Math.hypot(e.clientX - f.still[0], e.clientY - f.still[1]) > 4;
      if (far) f.still = [e.clientX, e.clientY];
      finger.drag(e.pointerId, spot, far);
    },
    onPointerUp: gone,
    onPointerCancel: gone,
    onLostPointerCapture: gone,
  };
  return { held, events };
}

/* ------------------------------------------------------------------ */
/* The screens                                                         */
/* ------------------------------------------------------------------ */

export function Phone({ view, table, me, send }: PhoneProps<View, Move>) {
  usePhoneSound();
  const { phase } = view;
  const times = showTimes(view.runs);
  const voice = view.voices[me.id] ?? 0;
  const mine = view.mine;
  // My dog barks on my phone at the moment all of them bark on the TV.
  const beats = useBeats(
    table,
    phase === "bark" ? [times.woof, times.line] : [],
    (i) => {
      if (i || !mine) return;
      barkLike(voice);
      buzz(60);
    },
    `${table.step}:${phase}`,
  );

  if (phase === "place" || phase === "lock") return <Place key={table.step} view={view} table={table} me={me} send={send} />;
  if (phase === "bark") {
    if (beats < 2) return <LookUp me={me} mood={mine ? "sly" : "asleep"} title={mine ? "Eyes on the TV" : "Your dog is asleep."} />;
    const { deed } = view;
    const title = afterBark(view, (id) => table.who(id).name);
    // Only this one knows which sheep he is.
    const secret = view.field.scene === "evening" && !view.last && !!deed?.called && !deed.kevin;
    // No points yet, but nothing to cry about either.
    const soon = !!deed && deed.points === 0 && deed.closer > deed.wrong;
    return (
      <Won me={me} n={deed?.points ?? 0} title={title} mood={secret ? "sly" : !deed ? "asleep" : soon ? "idle" : undefined}>
        {deed && split(deed)}
      </Won>
    );
  }
  const counting = phase === "tally" && view.field.no === view.field.of;
  const n = view.scores[me.id] ?? 0;
  return (
    <LookUp me={me} title={phase === "over" ? "Goodnight, Kevin." : counting ? "One more bark. Look up." : "Kevin has thoughts. Look up."} mood="deadpan">
      <p className="font-display text-gold mt-1 text-6xl font-extrabold">{n}</p>
      <p>
        {n === 1 ? "point" : "points"}
        {phase === "tally" && " so far"}
      </p>
    </LookUp>
  );
}

function Place({ view, table, me, send }: Pick<PhoneProps<View, Move>, "view" | "table" | "me" | "send">) {
  const { phase, field, bark } = view;
  const [mine, want] = useWish<Spot | undefined>(table, view.mine, (at) => send({ type: "dog", x: at![0], y: at![1] }));
  const { held, events } = useFinger({ open: phase === "place", paused: table.paused, deadline: table.clock?.deadline ?? null, serverNow: table.serverNow, mine: view.mine ?? null, put: want });
  const dog = held ?? mine ?? null;
  const words = ask(view);
  const under = underMap(view, dog);
  const lock = phase === "lock";
  const voice = VOICES[(view.voices[me.id] ?? 0) % VOICES.length];
  const first = field.no === 1 && bark === 1;
  return (
    <section className="kevin-no-ask" data-first={first ? "" : undefined}>
      <header>
        {/* The question keeps its room when the ears go up, or the map would jump. */}
        <h1>
          <span data-off={lock ? "" : undefined}>{words.title}</span>
          {lock && <span>Ears up.</span>}
        </h1>
        <p className="kevin-no-hint">{words.hint}</p>
      </header>
      <MapOf view={view} dog={dog} seat={me} off={lock} held={!!held} {...events} />
      <p className="kevin-no-shout" aria-live="polite">
        <strong>{under.say}</strong>
        {under.note && <span>{under.note}</span>}
      </p>
      {first && (
        <div className="kevin-no-voice" data-off={dog && !lock ? undefined : ""}>
          <span>It barks like {voice.like}.</span>
          <button
            type="button"
            className="btn shrink-0"
            data-testid="hear"
            onClick={() => {
              wakePhoneSound();
              // The very first sound has to wait until the phone has switched its speaker on.
              setTimeout(() => barkLike(view.voices[me.id] ?? 0), 120);
            }}
          >
            Hear it
          </button>
        </div>
      )}
    </section>
  );
}
