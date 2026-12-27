"use client";

/** The race on one phone: the track above, and at the bottom edge me, my racer's place, and the question who did that. */

import { useCallback, useMemo, useRef, useState } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar, Character, cx, type Mood } from "@/hub/kit";
import { PocketScene, ramp, useBeats, useFrames, useWish } from "@/party";
import type { Props } from "./Pocket";
import { raceTimes } from "./engine";
import { raceNoises } from "./noise";
import { directPhone, W, type PhoneStage } from "./pocket-stage";
import { PhoneRace } from "./pocket-track";
import { called, sizeFor, Speech, Wood } from "./pocket-words";
import { HedgeWall } from "./pocket-world";
import { easeIn } from "./race";
import { edgeOf, Racer } from "./racer";
import type { RunView, View } from "./rules";
import { move, put, useDrawing } from "./scene";
import { WEATHER } from "./world";

export function PocketRace(props: Props) {
  const { run } = props.tv;
  return <PocketScene className="fix-p-scene">{(h) => run && <Picture h={h} run={run} {...props} />}</PocketScene>;
}

function Picture({ h, run, ...props }: Props & { h: number; run: RunView }) {
  const { view, table, me } = props;
  const { calm } = table;
  const { field, course, backers } = view;
  const stage = useMemo(() => directPhone(field.map((r) => r.id), run, course, h), [field, run, course, h]);
  const T = useMemo(() => raceTimes(run), [run]);
  const same = useCallback((t: number) => t, []);

  const said = useBeats(table, run.said.map((s) => s.at), undefined, table.step);
  const photo = useBeats(table, run.photo ? [T.second + 0.05, T.called, T.called + 1.3] : [], undefined, table.step);
  const noises = useMemo(() => raceNoises(run, T, (backers?.[run.order[0]] ?? []).length > 0, calm), [run, T, backers, calm]);
  useBeats(table, noises.map((x) => x.at), (i) => noises[i].play(), `${table.step}:noise`);

  return (
    <>
      <PhoneRace stage={stage} h={h} view={view} run={run} table={table} me={me.id} time={same} line={said ? run.said[said - 1].text : null} />
      {(photo === 1 || photo === 2) && <Print h={h} view={view} run={run} called={photo > 1} calm={calm} />}
      <Speech tail text={said ? run.said[said - 1].text : null} />
      <Corner {...props} h={h} run={run} stage={stage} />
      <Falling h={h} table={table} />
    </>
  );
}

/** The hedge everybody was hiding in has done its work. Down it goes, and there they are. */
function Falling({ h, table }: { h: number; table: TableView }) {
  const wall = useRef<HTMLDivElement>(null);
  useDrawing(table, (t) => {
    const k = ramp(t, 0.02, table.calm ? 0.3 : 0.42);
    put(wall.current, "display", k < 1 ? "block" : "none");
    if (table.calm) put(wall.current, "opacity", (1 - k).toFixed(2));
    else put(wall.current, "transform", move(0, 64 + easeIn(k) * (h - 20)));
  });
  return (
    <div ref={wall} className="fix-p-layer" style={{ zIndex: 110 }}>
      <HedgeWall h={h - 40} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My corner                                                           */
/* ------------------------------------------------------------------ */

const PLACE = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

function Corner({ h, view, run, table, me, send, stage }: Props & { h: number; run: RunView; stage: PhoneStage }) {
  const { calm } = table;
  const { pick, down, suspects, blame } = view.mine ?? { pick: null, down: [], suspects: [], blame: null };
  const [who, accuse] = useWish<PlayerId | null>(table, blame, (id) => send({ type: "blame", who: id! }));
  const [again, setAgain] = useState(false);
  const trip = down.find((d) => d.kind !== "slip");
  const slip = down.find((d) => d.kind === "slip");
  // Nobody should blame the first face that turns up under their thumb.
  const upset = useBeats(table, trip ? [trip.at + 0.6, trip.at + 1.15] : [], undefined, `${table.step}:trip`);
  const muddy = useBeats(table, slip ? [slip.at + 0.3, slip.at + 3] : [], undefined, `${table.step}:slip`) === 1;
  const over = useBeats(table, [stage.times.called], undefined, `${table.step}:over`) > 0;

  /** Which place my racer is in: looked up twice a second, or it flickers. */
  const [place, setPlace] = useState(-1);
  useFrames(table, (t) => {
    if (!pick) return;
    const at = Math.floor(t * 2) / 2;
    const now = at < 2.6 ? -1 : over ? run.order.indexOf(pick) : view.field.filter((r) => r.id !== pick && stage.along(r.id, at) > stage.along(pick, at)).length;
    if (now !== place) setPlace(now);
  });

  const mine = view.field.find((r) => r.id === pick);
  const asking = upset > 0 && suspects.length > 1;
  const sure = upset > 0 && suspects.length === 1;
  const open = asking && (!who || again);
  const other = open || over ? null : sure ? suspects[0] : asking ? who : null;
  const short = mine?.name.replace(/^The /, "") ?? "";
  const mood: Mood = !mine ? "deadpan" : over ? (place === 0 ? "win" : place === 1 ? "happy" : "sad") : other ? "point" : muddy ? "shock" : trip && upset ? "shock" : place === 0 ? "win" : "happy";

  return (
    <>
      {open ? (
        <Suspects table={table} me={me.id} ids={suspects} chosen={who} ready={upset > 1} calm={calm} onPick={(id) => (accuse(id), setAgain(false))} />
      ) : (
        <div className="fix-p-corner">
          <Bust x={58} h={h} avatar={me.avatar} mood={mood} still={calm} />
          <div className="fix-p-sign" style={{ left: "7.1rem", width: `${other ? 9.9 : 16.4}rem` }}>
            {!mine ? (
              <Wood over="No racer." name="Enjoy the hats." width={250} size={1.3} />
            ) : other ? (
              <button type="button" data-testid="again" disabled={sure} onClick={() => setAgain(true)}>
                {sure ? <Wood over="Obviously" name={`${called(table, me.id, other).name}.`} width={158} size={1.35} /> : <Wood over="You blame" name={`${called(table, me.id, other).name}.`} width={158} size={1.35} />}
              </button>
            ) : muddy ? (
              <Wood over={short} name="That was the mud." width={250} size={1.3} />
            ) : place < 0 ? (
              <Wood over="Your racer" name={short} width={250} size={1.45} gold />
            ) : (
              <Wood over={`Your ${short}`} name={over && place === 0 ? "won." : PLACE[place]} width={250} size={1.45} gold />
            )}
          </div>
          {other && <Bust x={W - 58} h={h} avatar={table.who(other).avatar} mood={over ? "sly" : sure ? "sly" : "shock"} still={calm} flip />}
        </div>
      )}
    </>
  );
}

/** Somebody at the bottom edge, head and shoulders. */
function Bust({ x, h, avatar, mood, still, flip }: { x: number; h: number; avatar: number; mood: Mood; still: boolean; flip?: boolean }) {
  return (
    <div className="party-at" style={{ transform: move(x, h + 34), fontSize: "7.4rem", zIndex: 2 }}>
      <div className="fix-watcher">
        <Character index={avatar} mood={mood} flip={flip} still={still} />
      </div>
    </div>
  );
}

/** Everybody who could have done it, in the order they sit. With many of them every second name is above the face, or the names would touch. */
function Suspects({ table, me, ids, chosen, ready, calm, onPick }: { table: TableView; me: PlayerId; ids: readonly PlayerId[]; chosen: PlayerId | null; ready: boolean; calm: boolean; onPick: (id: PlayerId) => void }) {
  const row = table.seats.filter((s) => ids.includes(s.id)).map((s) => s.id);
  const many = row.length > 4;
  const w = Math.min(96, (W - 10) / row.length);
  const face = Math.min(56, w - 6);
  return (
    <div className={cx("fix-p-who", !calm && "fix-p-rise")} data-testid="who">
      <h2>Who did that?</h2>
      <div data-many={many ? "" : undefined}>
        {row.map((id) => {
          const { name } = called(table, me, id, many);
          return (
            <button key={id} type="button" data-testid={`pick-${id}`} aria-pressed={chosen === id} disabled={!ready} onClick={() => onPick(id)} style={{ width: `${w / 16}rem` }}>
              <Avatar index={table.who(id).avatar} mood="deadpan" style={{ fontSize: `${(face / 16 / 1.8).toFixed(2)}rem` }} />
              <b style={{ fontSize: `${sizeFor(name, many ? w * 1.7 : w - 4, 1, 0.82, many ? 0.95 : 1.05).toFixed(2)}rem` }}>{name}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Too close to call                                                   */
/* ------------------------------------------------------------------ */

/** The print, upright like the phone: how large the picture on it is, and where the dirt begins. */
const PRINT = { w: 326, dirt: 104, line: 268, lean: 0.52 } as const;

/** Both of them at the line, in black and white. Then the color comes back, and somebody turns out to have won. */
function Print({ h, view, run, called, calm }: { h: number; view: View; run: RunView; called: boolean; calm: boolean }) {
  const pair = view.field.filter((r) => run.order.indexOf(r.id) < 2);
  const w = WEATHER[view.course.id];
  const tall = Math.min(400, h - 146);
  const dirt = Math.round(tall * 0.3);
  const sizes = [tall * 0.5, tall * 0.56];
  const rows = [tall * 0.62, tall * 0.96];
  const turns = [8, 10];
  /** Where the line is, this far down. */
  const line = (y: number) => PRINT.line - PRINT.lean * (y - dirt);
  const place = (cast: number, i: number): number => {
    // The front edge of the sack, leaning around the feet. Both exactly as far from the line.
    const k = sizes[i] / 200;
    const a = (turns[i] * Math.PI) / 180;
    const [dx, dy] = [(edgeOf(cast) + 6 - 100) * k, (138 - 222) * k];
    return line(rows[i] + dx * Math.sin(a) + dy * Math.cos(a)) - 6 - (dx * Math.cos(a) - dy * Math.sin(a));
  };
  return (
    <div className="fix-p-layer" style={{ zIndex: 100 }}>
      <div className="fix-p-dark" />
      <div className="fix-p-print" data-called={called ? "" : undefined} data-calm={calm ? "" : undefined} style={{ top: `${(80 + (h - 80 - tall - 52) / 2) / 16}rem` }}>
        <div style={{ width: `${PRINT.w / 16}rem`, height: `${tall / 16}rem` }}>
          <svg viewBox={`0 0 ${PRINT.w} ${tall}`} aria-hidden>
            <rect width={PRINT.w} height={tall} fill={w.dirt} />
            <rect width={PRINT.w} height={dirt} fill={w.hill} />
            <path d={`M-9 ${dirt - 40}H${PRINT.w + 9}V${dirt - 14}H-9z`} fill="#fffaf0" stroke={INK} strokeWidth="5" />
            <g transform={`matrix(1 0 ${-PRINT.lean} 1 ${PRINT.line} ${dirt})`}>
              <rect width="60" height={tall} fill="#fff6dd" />
              {Array.from({ length: Math.ceil(tall / 30) }, (_, i) => (
                <rect key={i} x={i % 2 ? 0 : 30} y={i * 30} width="30" height="30" fill={INK} />
              ))}
              <path d={`M0 0V${tall}M60 0V${tall}`} stroke={INK} strokeWidth="5" />
            </g>
          </svg>
          {pair.map((r, i) => {
            const won = called && r.id === run.order[0];
            const lost = called && !won;
            return (
              <div key={r.id} className="fix-p-runner" data-won={won ? "" : undefined} data-lost={lost ? "" : undefined} style={{ zIndex: i + 1 }}>
                <div className="party-at" style={{ fontSize: `${(sizes[i] / 16).toFixed(2)}rem`, transform: move(place(r.cast, i), rows[i]) }}>
                  <div className="fix-body" style={{ transform: `rotate(${turns[i]}deg)` }}>
                    <Racer cast={r.cast} mood={!called ? "shock" : won ? "win" : "sad"} favorite={r.id === view.favorite} champion={won} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

