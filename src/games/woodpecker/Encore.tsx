"use client";

/**
 * The last picture. A song or two of the evening once more, at a brisk pace, each
 * on the instrument it had; then everybody with their points, and two plaques.
 */

import { useMemo, useState } from "react";
import type { PlayerId, TvProps } from "@/hub/contract";
import { fx, NameTag, ranked, SCENE, Scene, useBeats } from "@/party";
import { BirdArt } from "./Bird";
import { Title } from "./Board";
import { Figure, Fists, seatFor, type Act } from "./Cast";
import { DeskBack, DeskFront, pop, unfold, type Notes } from "./Desk";
import { bestLine, leastLine } from "./lines";
import { useStagehands, type Goal } from "./motion";
import { DESK } from "./props";
import type { View } from "./rules";
import { bench, current, FIGURE, lineup, SEAT, type Spot } from "./stage";
import { swing } from "./swing";
import { lengths, playVoice, useNotes } from "./voices";
import { HOLE } from "./world";

const unit = (n: number) => `${n / 16}rem`;

/** An encore doesn't drag. */
const SPEED = 1.25;
/** From one song to the next, while the next one walks to the piano. */
const CHANGE = 1.5;

interface Song {
  by: PlayerId;
  title: string;
  /** When they set off for the piano. */
  from: number;
  taps: number[];
  notes: Notes;
}

/** When everything happens, in seconds. */
function programme(encore: NonNullable<View["encore"]>): { songs: Song[]; bows: number; best: number; least: number; alone: number[] } {
  let t = 0;
  const songs = encore.map(({ by, title, taps, tune }) => {
    const from = t;
    const on = (ms: number) => from + 1 + ms / 1000 / SPEED;
    const long = lengths(tune).map((s) => s / SPEED);
    t = on(Math.max(taps.at(-1) ?? 0, tune.at(-1)?.at ?? 0)) + CHANGE - 1;
    return { by, title, from, taps: taps.map(on), notes: { at: tune.map((n) => on(n.at)), long, note: tune.map((n) => n.note) } };
  });
  const bows = t + 0.5;
  // And when everybody has gone back to talking, one of them is still at it.
  return { songs, bows, best: bows + 1.1, least: bows + 3.6, alone: (encore[0]?.taps ?? []).map((ms) => bows + 7.5 + ms / 1000) };
}

export function Encore({ view, table }: TvProps<View>) {
  const { calm, serverNow, paused } = table;
  // Nothing is left to wait for, so there is no clock. This show brings its own.
  const [start] = useState(() => table.serverNow());
  const own = useMemo(() => ({ clock: { deadline: start + 600_000, total: 600_000 }, serverNow, paused, calm }), [start, serverNow, paused, calm]);
  const { encore, awards, voices } = view;
  const { songs, bows, best, least, alone } = useMemo(() => programme(encore ?? []), [encore]);

  const sounds = useMemo(() => songs.flatMap((s) => s.notes.at.map((at, i) => ({ at, note: s.notes.note[i], long: s.notes.long[i], by: s.by }))), [songs]);
  useNotes(
    own,
    sounds.map((s) => s.at),
    (i, at) => playVoice(voices[sounds[i].by], sounds[i].note, at, sounds[i].long),
    "encore",
  );
  useNotes(own, alone, (_, at) => fx.knock(at, 0.16), "alone");
  const marks = [...songs.map((s) => s.from), bows, best, least];
  const n = useBeats(
    own,
    marks,
    (i) => {
      if (marks[i] === bows) fx.coins(0.2, 3);
      if (marks[i] === best || (marks[i] === least && awards?.least)) fx.thud(0.25, 0.4);
    },
    "marks",
  );
  const over = n > songs.length;
  const now = songs[Math.min(songs.length, Math.max(1, n)) - 1];
  const pianist = over ? null : (now?.by ?? null);

  const order = ranked(table, view.scores);
  const first = new Set(order.filter((s) => s.place === 1 && s.points > 0).map((s) => s.id));
  const seat = pianist ? table.who(pianist) : null;

  /* ---- where everybody is ---- */
  const at: Record<PlayerId, Spot> = {};
  if (over) lineup(order.length, false).forEach((s, i) => (at[order[i].id] = first.has(order[i].id) && order.length <= 6 ? { ...s, size: s.size * 1.1 } : s));
  else {
    const others = order.filter((s) => s.id !== pianist);
    const spots = bench(others.length, false);
    // The front row belongs to the winners.
    const front = [...spots].sort((a, b) => Number(!!a.back) - Number(!!b.back));
    others.forEach((s, i) => (at[s.id] = first.has(s.id) ? { ...front[i], size: front[i].size * 1.14 } : front[i]));
    if (seat) at[seat.id] = { x: SEAT.x, y: seatFor(seat.avatar, SEAT.size, DESK.top), size: SEAT.size, room: 300 };
  }
  const goals: Record<string, Goal | null> = {
    "desk:back": { x: over ? -820 : 0, y: 0, pull: 3, enter: { x: -760 } },
    "desk:front": { x: over ? -820 : 0, y: 0, pull: 3, enter: { x: -760 } },
    bird: { x: HOLE.x - 4, y: HOLE.y + 72 },
    best: { x: SCENE.w / 2 + 20, y: 56, pull: 7, damp: 0.8, enter: { x: HOLE.x + 40, y: HOLE.y, k: 0.1 } },
    least: { x: SCENE.w / 2 + 20, y: 138, pull: 7, damp: 0.8, enter: { x: HOLE.x + 40, y: HOLE.y, k: 0.1 } },
  };
  if (now) goals[`title:${now.title}`] = { x: 850, y: 78, o: over ? 0 : 1, pull: 9, damp: 0.75, enter: { k: 0.4 } };
  for (const { id } of order) {
    const s = at[id];
    goals[`who:${id}`] = { x: s.x, y: s.y, k: s.size / FIGURE, pull: 5.5, walks: true };
    goals[`tag:${id}`] = id === pianist ? { x: SEAT.x, y: 492, pull: 5.5 } : { x: s.x, y: s.y + (order.length > 6 ? -14 : 4), pull: 5.5 };
  }
  const act = (id: PlayerId, points: number): Act => {
    if (table.who(id).gone) return { mood: "asleep" };
    const won = first.has(id);
    if (over) return { mood: won ? "win" : awards?.least?.by === id && n > songs.length + 2 ? "deadpan" : "happy", hands: "sign", sign: { text: `${points}`, paint: won ? "gold" : "cream" } };
    return id === pianist ? { mood: "asleep", hands: "table" } : { mood: won ? "win" : "happy" };
  };
  const hands = now ? { l: now.taps.filter((_, i) => i % 2 === 0), r: now.taps.filter((_, i) => i % 2 === 1) } : null;

  const root = useStagehands(
    own,
    goals,
    (what, t) => {
      const [kind, id] = what.split(":");
      if (calm || kind !== "who") return null;
      if (id === pianist) return { turn: Math.sin(t * 2.6) * 4 };
      return over ? null : { turn: Math.sin(t * 3.4 + order.findIndex((s) => s.id === id)) * 5 };
    },
    (t, el) => {
      unfold(el, 1, calm);
      pop(el, now?.notes ?? null, t, now ? 99 : -1, calm);
      for (const side of ["l", "r"] as const) {
        const arm = el(`fist:${side}`);
        if (arm && hands) arm.style.transform = `rotate(${((side === "l" ? 1 : -1) * swing(hands[side], t, (gap) => Math.min(1, 0.22 + gap * 0.75), 0.35) * 138).toFixed(1)}deg)`;
      }
      const who = pianist && el(`who:${pianist}`);
      const arms = el("arms");
      if (who && arms) arms.style.transform = who.style.transform;
      const beak = el("bird")?.querySelector<SVGGElement>(".woodpecker-beak");
      const hit = alone[current(alone, t)];
      if (beak) beak.style.transform = hit === undefined || calm ? "" : `rotate(${(14 * Math.max(0, 1 - (t - hit) / 0.18)).toFixed(1)}deg)`;
    },
  );

  return (
    <Scene className="woodpecker">
      <div ref={root} className="absolute inset-0" data-calm={calm ? "" : undefined}>
        <div className="woodpecker-hole" style={{ left: unit(HOLE.x - 118), top: unit(HOLE.y - 200), width: unit(376), height: unit(256), zIndex: 5 }}>
          <div style={{ position: "absolute", left: unit(118 - HOLE.x), top: unit(200 - HOLE.y) }}>
            <div data-m="bird" className="woodpecker-moves">
              <svg viewBox="-70 -150 160 160" className="woodpecker-bird" style={{ left: unit(-70), top: unit(-150), width: unit(160), height: unit(160) }} aria-hidden>
                <BirdArt pose={over && n <= songs.length + 3 && n > songs.length + 1 ? "hand" : "rest"} />
              </svg>
            </div>
          </div>
        </div>

        <div data-m="desk:back" className="party-at" style={{ zIndex: 40 }}>
          <DeskBack />
        </div>
        <div data-m="desk:front" className="party-at" style={{ zIndex: 42 }}>
          <DeskFront voice={now ? voices[now.by] : null} crate={false} />
        </div>
        {seat && (
          <div data-m="arms" className="party-at" style={{ zIndex: 45 }}>
            <Fists index={seat.avatar} />
          </div>
        )}

        {order.map(({ id, points, avatar }, i) => (
          <div key={id} data-m={`who:${id}`} className="party-at" style={{ zIndex: id === pianist ? 41 : at[id].back ? 10 + i : 22 + i }}>
            <Figure index={avatar} act={act(id, points)} still={calm} size={at[id].size} crowned={first.has(id)} />
          </div>
        ))}
        {order.map(({ id }) => (
          <div key={id} data-m={`tag:${id}`} className="party-at" style={{ zIndex: id === pianist ? 48 : 36 }}>
            <span className="absolute -translate-x-1/2">
              <NameTag table={table} id={id} width={Math.max(96, Math.min(230, at[id].room - 8))} size={1.4} />
            </span>
          </div>
        ))}

        {now && (
          <div key={now.title} data-m={`title:${now.title}`} className="party-at" style={{ zIndex: 60 }}>
            <div className="absolute -translate-x-1/2 -translate-y-1/2">
              <Title title={now.title} turns />
            </div>
          </div>
        )}
        {awards && n > songs.length + 1 && (
          <div data-m="best" className="party-at" style={{ zIndex: 61 }}>
            <span className="woodpecker-plaque">{bestLine(awards.best.by && table.who(awards.best.by).name, awards.best.inTime)}</span>
          </div>
        )}
        {awards?.least && n > songs.length + 2 && (
          <div data-m="least" className="party-at" style={{ zIndex: 62 }}>
            <span className="woodpecker-plaque">{leastLine(table.who(awards.least.by).name, awards.least.heard, awards.least.of, awards.least.by === awards.best.by)}</span>
          </div>
        )}
      </div>
    </Scene>
  );
}
