"use client";

/** After a race: who won it, and who has what. After the last one: once around the track, with everybody behind the wagon. */

import { useRef } from "react";
import type { PlayerId } from "@/hub/contract";
import { Avatar, Character, cue, ems, fmt, type Mood } from "@/hub/kit";
import { CountUp, PocketScene, ramp, ranked, useBeats } from "@/party";
import type { Props } from "./Pocket";
import { W } from "./pocket-stage";
import { called, Heading, people, sizeFor, spoken, Wood } from "./pocket-words";
import { PhoneDirt, PhoneSky, PhoneTrack, REPEAT } from "./pocket-world";
import { Cover, Haystraw, Wagon, type TrapParts } from "./props";
import { Prop } from "./race";
import { Racer } from "./racer";
import { move, put, ticking, useDrawing } from "./scene";

export function PocketBoard(props: Props) {
  const { phase, off } = props.view;
  return <PocketScene className="fix-p-scene">{(h) => (phase === "over" ? <Parade h={h} {...props} /> : off ? <Nothing h={h} {...props} /> : <Points h={h} {...props} />)}</PocketScene>;
}

/* ------------------------------------------------------------------ */
/* Points                                                              */
/* ------------------------------------------------------------------ */

function Points({ h, view, table, me }: Props & { h: number }) {
  const { calm } = table;
  const rows = ranked(table, view.scores);
  const n = rows.length;
  const hero = view.field.find((r) => r.id === view.run?.order[0]);
  const lean = useRef<HTMLDivElement>(null);
  useBeats(table, [0.5], () => cue("score"), table.step);
  useDrawing(table, (t) => put(lean.current, "transform", calm ? "none" : `translateY(${(-Math.abs(Math.sin(Math.max(0, t - 0.4) * 3.4)) * 0.6 * (1 - ramp(t, 2.6, 3.4))).toFixed(3)}rem)`));

  const head = 102;
  const room = h - head - 40;
  const row = Math.max(32, Math.min(62, room / n));
  const top = Math.max(head, Math.min(170, h - 24 - n * row - 40));
  const size = Math.min(190, top * 1.1);
  const title = `${hero ? spoken(table, me.id, hero.name, view.backers![hero.id]) : "Nobody"} won.`;
  const note = view.race === view.races - 1 ? "The last race pays triple." : view.race < view.races ? `${view.races - view.race} races to go.` : undefined;
  const type = Math.min(1.45, row / 30);
  return (
    <>
      <PhoneSky course={view.course} h={h} far={top + 44} />
      <PhoneDirt course={view.course} far={top + 44} near={h - 20} h={h} size={1.2} />
      <div className="fix-p-won" style={{ height: `${(top - 4) / 16}rem` }}>
        <h1 style={{ fontSize: `${sizeFor(title, 212, 2, 1.05, 1.7).toFixed(2)}rem` }}>{title}</h1>
        {note && <p>{note}</p>}
      </div>
      {hero && (
        <div className="party-at" style={{ zIndex: 5, fontSize: `${size / 16}rem`, transform: move(W - 78, top + size * 0.42) }}>
          <div className="fix-body">
            <div ref={lean}>
              <Racer cast={hero.cast} champion pose="cheer" mood="win" lively={!calm} />
            </div>
          </div>
        </div>
      )}
      <ol className="fix-p-board" style={{ top: `${top / 16}rem`, fontSize: `${type.toFixed(2)}rem` }}>
        {rows.map((s) => {
          const won = view.gained?.[s.id] ?? 0;
          const { name } = called(table, me.id, s.id);
          return (
            <li key={s.id} data-me={s.id === me.id ? "" : undefined} data-gone={s.gone ? "" : undefined} style={{ height: `${row / 16}rem` }}>
              <i>{s.place}</i>
              <Avatar index={s.avatar} mood={s.gone ? "asleep" : won > 0 ? "win" : "idle"} style={{ fontSize: `${((row - 5) / 16 / 1.8).toFixed(2)}rem` }} />
              <b style={{ fontSize: `${Math.max(0.82, Math.min(type, 134 / 16 / (ems(name) * 1.03))).toFixed(2)}rem` }}>{name}</b>
              <em>{won > 0 && `+${fmt(won)}`}</em>
              <strong>
                <CountUp from={s.points - won} to={s.points} after={0.5} calm={calm} />
              </strong>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** The only thing on the track that is in a hurry. */
function Nothing({ h, view, table }: Props & { h: number }) {
  const { calm } = table;
  const hay = useRef<HTMLDivElement>(null);
  const far = Math.round(h * 0.46);
  useDrawing(table, (t) => {
    const k = calm ? 0.5 : ramp(t, 0.1, 4.2);
    const hop = Math.abs(Math.sin(k * 13));
    put(hay.current, "display", "block");
    put(hay.current, "transform", move(-90 + 560 * k, h * 0.76 - (calm ? 0 : hop * 74 * (1 - k * 0.5)), ` rotate(${calm ? 0 : Math.round(k * 1100)}deg) scale(1.3)`));
  });
  return (
    <>
      <PhoneSky course={view.course} h={h} far={far} />
      <PhoneDirt course={view.course} far={far} near={h - 30} h={h} />
      <Heading note={view.race < view.races ? "Next one in a moment." : undefined}>Nobody picked a racer. No race.</Heading>
      <Prop z={10} ref={hay}>
        <Haystraw />
      </Prop>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** The winner on the wagon, whoever won the last race in front of it, and everybody else on foot. The hedge comes too. */
function Parade({ h, view, table, me }: Props & { h: number }) {
  const { calm } = table;
  const best = Math.max(0, ...Object.values(view.scores));
  const won = (id: PlayerId) => best > 0 && view.scores[id] === best;
  const winners = table.seats.filter((s) => won(s.id));
  const horse = view.run && view.field.find((r) => r.id === view.run!.order[0]);
  const riding = winners.slice(0, horse ? 3 : Math.min(3, table.seats.length - 1));
  const walking = table.seats.filter((s) => !riding.some((w) => w.id === s.id)).sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0));
  /** Nobody has a single point, so the hedge gets the wagon. */
  const thief = riding.length === 0;
  const puller = horse ? null : (walking.find((s) => !s.gone) ?? walking[0]);
  const feet = walking.filter((s) => s !== puller);

  const track = useRef<SVGSVGElement>(null);
  const pull = useRef<HTMLDivElement>(null);
  const cart = useRef<HTMLDivElement>(null);
  const hedge = useRef<HTMLDivElement>(null);
  const wheels = useRef<(SVGGElement | null)[]>([]);
  const legs = useRef<Record<string, HTMLDivElement | null>>({});
  const parts = useRef<TrapParts>({});
  const start = useRef<number | null>(null);

  // Those on foot are closer to us than the wagon: one row of them, or two.
  const rows = feet.length > 4 ? 2 : feet.length ? 1 : 0;
  const per = Math.ceil(feet.length / Math.max(1, rows));
  const size = rows === 2 ? 100 : feet.length > 3 ? 104 : 122;
  const road = h - 26;
  const wagon = Math.round(road - (rows === 2 ? 178 : rows ? 142 : 60));
  const far = wagon - 74;
  const gap = Math.min(size * 0.92, (W - 70) / Math.max(1, per - 0.3));
  const spots = feet.map((s, i) => {
    const line = Math.floor(i / per);
    const here = Math.min(per, feet.length - line * per);
    return { s, x: W / 2 + 14 + ((here - 1) / 2 - (i % per)) * gap - (rows === 2 ? (line ? -14 : 18) : 0), y: rows === 2 ? road - 74 + line * 78 : road + 2, z: 50 + line * 10 };
  });

  const title = thief ? "Nobody scored. The hedge wins." : `${people(table, me.id, winners.map((s) => s.id), winners.length > 1)} ${winners.length > 1 || won(me.id) ? "win" : "wins"} the day.`;
  const least = 1.4;
  const type = sizeFor(title, 366, 1, least, 1.85);
  // The crown stays below the words, also if they need two rows.
  const words = type <= least ? 104 : 78;
  const rider = Math.min(riding.length > 1 ? 132 : 208, (wagon - 60 - words) / 1.2);

  useDrawing(table, () => {
    const now = ticking();
    start.current ??= now;
    const t = calm ? 0 : now - start.current;
    const x = t * 62;
    put(track.current, "transform", move(-(x % REPEAT), 0));
    const hop = Math.abs(Math.sin(t * 4));
    put(pull.current, "transform", `translateY(${(-hop * 0.8).toFixed(3)}rem) rotate(${(Math.sin(t * 8) * 3 + 4).toFixed(2)}deg)`);
    put(cart.current, "transform", `scale(0.86) rotate(${(Math.sin(t * 5.3) * 0.7).toFixed(2)}deg) translateY(${(-Math.abs(Math.sin(t * 5.3)) * 0.14).toFixed(3)}rem)`);
    wheels.current.forEach((el) => put(el, "at", `rotate(${calm ? 12 : Math.round(x * 1.7) % 360})`));
    spots.forEach(({ s }, i) => {
      const step = t * 4.6 + i * 1.3;
      put(legs.current[s.id], "transform", calm ? "none" : `translateY(${(-Math.abs(Math.sin(step)) * 0.4).toFixed(3)}rem) rotate(${(Math.sin(step) * 3).toFixed(2)}deg)`);
    });
    // A few steps, and then it stands there like a hedge.
    const u = t % 5;
    const going = !calm && u < 3;
    const k = u < 3 ? u / 3 : 1 - (u - 3) / 2;
    put(hedge.current, "transform", move(26 + 16 * k, far + 26 - (going ? Math.abs(Math.sin(u * 9)) * 6 : 0), ` rotate(${going ? (Math.sin(u * 9) * 5).toFixed(2) : 0}deg)`));
    put(parts.current.lids, "display", going ? "none" : "block");
    put(parts.current.lids, "at", `scale(1 ${calm ? 1 : (1 - Math.sin(ramp(u, 3.9, 4.1) * Math.PI)).toFixed(2)})`);
  });

  const mood = (id: PlayerId, i: number): Mood => (won(id) ? "win" : i % 3 === 0 ? "happy" : i % 3 === 1 ? "deadpan" : "sly");
  return (
    <>
      <PhoneSky course={view.course} h={h} far={far} />
      <PhoneTrack ref={track} course={view.course} far={far} near={h - 12} h={h} lanes={[]} />
      <Heading size={type} note={best > 0 ? `${fmt(best)} points${winners.length > 1 ? " each" : ""}, and nobody asks how.` : undefined}>{title}</Heading>
      {!thief && (
        <div ref={hedge} className="party-at" style={{ zIndex: 8, fontSize: "5.6rem" }}>
          <div className="fix-body">
            <Cover feet hideout="hedge" parts={(part, el) => void (parts.current[part] = el)} />
          </div>
        </div>
      )}
      <div className="party-at" style={{ zIndex: 41, fontSize: "8.4rem", transform: move(328, wagon - 2) }}>
        {horse ? (
          <>
            <div className="fix-shade" />
            <div ref={pull} className="fix-body">
              <Racer cast={horse.cast} mood="point" />
            </div>
          </>
        ) : (
          puller && (
            <div className="fix-watcher">
              <Character index={puller.avatar} mood="deadpan" crowned={won(puller.id)} still={calm} />
            </div>
          )
        )}
      </div>
      <div className="party-at" style={{ zIndex: 38, transform: move(142, wagon + 4) }}>
        <div ref={cart} style={{ position: "absolute" }}>
          {thief && (
            <div className="party-at" style={{ transform: move(0, -52), fontSize: "10rem", zIndex: 1 }}>
              <div className="fix-body">
                <Cover hideout="hedge" parts={(part, el) => void (parts.current[part] = el)} />
              </div>
            </div>
          )}
          {riding.map((s, i) => (
            <div key={s.id} className="party-at" style={{ transform: move((i - (riding.length - 1) / 2) * 78, -56), fontSize: `${(rider / 0.86 / 16).toFixed(2)}rem`, zIndex: 1 }}>
              <div className="fix-watcher">
                <Character index={s.avatar} mood="win" crowned still={calm} />
              </div>
            </div>
          ))}
          <svg viewBox="0 0 16 16" className="fix-prop" style={{ zIndex: 2 }} aria-hidden>
            <Wagon wheels={(i, el) => void (wheels.current[i] = el)} />
          </svg>
        </div>
      </div>
      {!thief && (
        <div className="party-at" style={{ zIndex: 45, transform: move(142, wagon - 26) }}>
          <div className="fix-over">
            <Wood name={people(table, me.id, winners.map((s) => s.id))} width={196} size={1.35} gold />
          </div>
        </div>
      )}
      {spots.map(({ s, x, y, z }, i) => (
        <div key={s.id} className="party-at" style={{ zIndex: z, fontSize: `${size / 16}rem`, transform: move(x, y) }}>
          <div className="fix-watcher">
            <div ref={(el) => void (legs.current[s.id] = el)} style={{ transformOrigin: "50% 100%" }}>
              <Character index={s.avatar} mood={s.gone ? "asleep" : mood(s.id, i)} crowned={won(s.id)} still style={{ display: "block" }} />
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
