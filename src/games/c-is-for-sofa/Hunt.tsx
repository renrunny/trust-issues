"use client";

/**
 * The wall between two readings: teams find each other in front of it, run off
 * and come back with covered frames, and then the lights go out while the last
 * photos develop. While people are out hunting, one of every team keeps an eye
 * on the nails, steps aside for whoever comes in to hang something up, and then
 * swaps with them.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Glove } from "@/components/cast/Character";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cue, cx, ems, listNames, memberOf } from "@/hub/kit";
import { easeInOut, easeOut, fx, lerp, place, Puppet, ramp, useBeats, useFrames, useT } from "@/party";
import { LINES } from "./lines";
import { Guest, Holder, Walker } from "./people";
import type { View } from "./rules";
import { admirer, besides, carrying, FLOOR, huntersAt, outside, PLAQUE, plaqueHigh, stretches, tall, type Place, type Stretch } from "./stage";
import { Headline, linesOf } from "./words";
import { Bare, Cloth, Frame } from "./world";

/** A photo that has come in and isn't on its nail yet. */
interface Errand {
  key: string;
  team: number;
  slot: number;
}

/** Seconds: in, up it goes, a look at it from further away, straighten it, over to one's own place. */
const IN = 0.9;
const UP = 1.3;
const BACK = 1.75;
const STRAIGHT = 2.25;
const DONE = 2.95;
/** Whoever has no partner has to go and get it first. */
const FETCH = 0.8;

/** The headline of the partner step tells two things, one after the other. */
const NEXT_LINE = 5;
const BARE_LINE = 4;

export function Hunt({ view, table }: TvProps<View>) {
  const { phase, teams } = view;
  const calm = table.calm;
  const dark = phase === "develop";
  const letters = teams.map((t) => t.filled.length).join("");
  const wall = useMemo(() => stretches([...letters].map(Number)), [letters]);
  const most = Math.max(...teams.map((t) => t.who.length));

  /* ---- whoever comes in to hang something ---- */
  const [errands, setErrands] = useState<readonly Errand[]>([]);
  /** Per team: who stands on the floor, as a place in the team. Whoever has hung something stays, the other one goes. */
  const [floor, setFloor] = useState<Readonly<Record<number, number>>>({});
  /** The frame is on its nail, so the one who stood there may leave. */
  const [hung, setHung] = useState<readonly string[]>([]);
  /** How often somebody has come in with a frame: afterwards they stand where they walked to. */
  const [came, setCame] = useState<Readonly<Record<PlayerId, number>>>({});
  const filled = teams.map((t) => t.filled.map((f) => (f ? "1" : "0")).join("")).join(" ");
  const seen = useRef(filled);
  useEffect(() => {
    const before = seen.current.split(" ");
    seen.current = filled;
    const fresh = filled.split(" ").flatMap((row, team) => [...row].flatMap((f, slot): Errand[] => (f === "1" && before[team]?.[slot] !== "1" ? [{ key: `${team}:${slot}`, team, slot }] : [])));
    if (fresh.length) setErrands((was) => [...was, ...fresh]);
  }, [filled]);
  const onHung = useCallback((key: string) => setHung((was) => [...was, key]), []);
  const finish = useCallback((errand: Errand, who: PlayerId, k: number) => {
    setErrands((was) => was.filter((e) => e.key !== errand.key));
    setFloor((was) => ({ ...was, [errand.team]: k }));
    setCame((was) => ({ ...was, [who]: (was[who] ?? 0) + 1 }));
  }, []);

  /** One thing at a time: a team that sends two photos at once walks twice. */
  const job = (team: number) => errands.find((e) => e.team === team);
  const pending = (team: number, slot: number) => errands.some((e) => e.team === team && e.slot === slot);
  const back = (team: number) => teams[team].filled.every(Boolean) && !job(team);
  /** Who stands on the floor, and who has the next frame: the next one of the team, or the same person if there is nobody else. */
  const watch = (team: number): { stands: number; brings: number } => {
    const { who } = teams[team];
    const here = who.map((_, k) => k).filter((k) => !table.who(who[k]).gone);
    const stands = here.includes(floor[team] ?? 0) ? (floor[team] ?? 0) : (here[0] ?? 0);
    return { stands, brings: here[(here.indexOf(stands) + 1) % Math.max(1, here.length)] ?? stands };
  };

  /* ---- the clock ---- */
  const total = table.clock ? table.clock.total / 1000 : 0;
  const hunting = phase === "hunt";
  const last = hunting && !view.settling && total > 20;
  const beat = useBeats(table, last ? [10, ...Array.from({ length: 10 }, (_, i) => total - 10 + i)] : [], (i) => i > 0 && i < 6 && cue("tick"), `${view.round}:${phase}:${view.settling}`);
  const ending = beat > 1;
  const from = view.bare ? BARE_LINE : 0;
  const reached = useBeats(table, phase === "pairs" ? [from, from + NEXT_LINE] : [], undefined, `${view.round}:${phase}`);
  /** How far the headline has got. A new clock starts when the last one has tapped, and that must not send it back. */
  const [told, setTold] = useState(0);
  if (reached > told) setTold(reached);
  useEffect(() => {
    if (dark) cue("timeup");
  }, [dark]);
  useBeats(table, dark ? [1.1, 2.3, 3.5] : [], () => fx.pop(0, 0.12), phase);

  const bodies = view.kind === "bodies";
  const line = ((): string => {
    if (phase === "pairs") return view.bare && !told ? LINES.bare : told > 1 ? LINES.sign : bodies ? LINES.bodies : LINES.pairs;
    if (dark) return LINES.developing;
    if (view.settling) return LINES.settled;
    if (ending) return LINES.lastTen;
    return bodies ? LINES.bodies : beat ? LINES.noWriting : LINES.things;
  })();
  const triple = view.times > 1;
  const extra = phase === "pairs" ? (triple ? `Round ${view.round}, triple points` : `Round ${view.round} of ${view.rounds}`) : hunting && triple && line === LINES.bodies ? "Triple points" : null;

  /** Teams that are done come back and look innocent. Somebody who isn't on a team has always loved that thermostat. */
  const spare = table.seats.find((s) => !s.gone && !teams.some((t) => t.who.includes(s.id)))?.id;
  const idle = spare ?? (hunting ? teams.find((t, i) => back(i) && t.who.length > 1)?.who[1] : undefined);

  const lit = (
    <>
      {teams.map((team, i) => (
        <section key={i} data-testid={`team-${i}`}>
          <Plaque names={listNames(team.who.map((id) => whole(table.who(id).name)))} limit={team.limit} stretch={wall[i]} teams={teams.length} />
          {wall[i].spots.map((spot, slot) => (
            <Spot key={slot} at={spot} frame={wall[i].frame} testid={`frame-${i}-${slot}`}>
              <Bare />
              {team.filled[slot] && !pending(i, slot) && (
                <span className={cx("c-is-for-sofa-kept", calm && "animate-fade")}>
                  <Covered />
                </span>
              )}
            </Spot>
          ))}
        </section>
      ))}

      {teams.map((team, i) => {
        const spots = huntersAt(wall[i], team.who.length, most);
        const { stands, brings } = watch(i);
        const errand = hunting ? job(i) : undefined;
        const alone = stands === brings;
        /** Stays, because with this frame the team is complete and everybody comes back anyway. */
        const complete = team.filled.every(Boolean) && errands.filter((e) => e.team === i).length <= 1;
        const single = team.who.filter((id) => !table.who(id).gone).length < 2;
        return (
          <div key={i}>
            {phase === "pairs" && !bodies && !single && (
              <Walker table={table} z={32} to={between(spots)} from={outside(between(spots))}>
                <span className="c-is-for-sofa-held" style={{ fontSize: "0.5em" }}>
                  <Frame photo={null} code={table.code} className="c-is-for-sofa-hollow" />
                </span>
              </Walker>
            )}
            {errand && <Hanger key={errand.key} table={table} errand={errand} who={team.who[brings]} home={spots[brings]} stretch={wall[i]} wait={alone ? FETCH : 0} hurry={errands.filter((e) => e.team === i).length > 1} onHung={onHung} onDone={() => finish(errand, team.who[brings], brings)} />}
            {team.who.map((id, k) => {
              const { avatar, gone } = table.who(id);
              if (gone || (errand && k === brings && !alone && !calm)) return null;
              const found = view.found.includes(id);
              const home = id === idle ? admirer(teams.length > 2 ? 98 : spots[k].size) : spots[k];
              const leaves = !!errand && !calm && (alone || (hung.includes(errand.key) && !complete));
              const stays = phase === "pairs" || back(i) || (k === stands && !leaves);
              // Out of the way of whoever comes in: over to the half of the wall where nothing is being hung.
              const post = errand && !calm && !alone ? besides(home, wall[i], errand.slot) : home;
              return (
                <Walker key={`${id}:${calm ? 0 : (came[id] ?? 0)}`} table={table} z={30 + k} to={stays ? post : outside(home)} from={phase === "pairs" ? outside(home) : came[id] ? spots[k] : undefined}>
                  {phase !== "pairs" ? (
                    back(i) ? (
                      <Guest index={avatar} mood={id === idle ? "think" : k ? "deadpan" : "sly"} still={calm} />
                    ) : (
                      <Lookout index={avatar} table={table} nervous={ending} offset={i * 2 + k} />
                    )
                  ) : bodies ? (
                    <Poser index={avatar} k={k} found={found} table={table} alone={team.who.length === 1} />
                  ) : single || k === 2 ? (
                    <Guest index={avatar} mood={found ? "happy" : single ? "deadpan" : "idle"} flip={k === 2} still={calm} />
                  ) : (
                    <Holder index={avatar} side={k ? "r" : "l"} mood={found ? "happy" : "idle"} still={calm} />
                  )}
                </Walker>
              );
            })}
          </div>
        );
      })}
      {spare && (
        <Walker table={table} to={admirer(120)}>
          <Guest index={table.who(spare).avatar} mood="think" still={calm} />
        </Walker>
      )}
    </>
  );

  return (
    <div className="party-scene">
      <Headline key={line} calm={calm} tone={ending && hunting && !view.settling ? "gold" : undefined} extra={extra && <span className="c-is-for-sofa-round">{extra}</span>}>
        {line}
      </Headline>
      {/* A light switch is a cut. In calm mode the two pictures fade into each other. */}
      {calm ? (
        <>
          <div className="c-is-for-sofa-layer" data-off={dark ? "" : undefined}>
            {lit}
          </div>
          <div className="c-is-for-sofa-layer" data-off={dark ? undefined : ""}>
            <Darkroom view={view} table={table} wall={wall} most={most} />
          </div>
        </>
      ) : dark ? (
        <Darkroom view={view} table={table} wall={wall} most={most} />
      ) : (
        lit
      )}
    </div>
  );
}

const between = (spots: readonly Place[]): Place => ({ x: spots.length === 1 ? spots[0].x : (spots[0].x + spots[1].x) / 2, y: FLOOR + 2, size: spots[0].size });

/** A place on the wall for one frame. 1em is its width. */
function Spot({ at, frame, testid, children }: { at: { x: number; y: number }; frame: number; testid?: string; children: React.ReactNode }) {
  return (
    <div className="c-is-for-sofa-slot" style={{ transform: place(at.x, at.y), zIndex: 4 }} data-testid={testid}>
      <span className="absolute" style={{ fontSize: `${frame / 16}rem`, left: "-0.5em" }}>
        {children}
      </span>
    </div>
  );
}

function Covered() {
  return (
    <Frame photo={{ by: null }} code="">
      <Cloth />
    </Frame>
  );
}

/** "Grandma Jo" stays on one line. */
const whole = (name: string) => name.replace(/ /g, "\u00a0");

/** Names and the catch, in the largest type that fits the team's stretch of wall. */
function Plaque({ names, limit, stretch, teams }: { names: string; limit: string; stretch: Stretch; teams: number }) {
  // Border and padding, and a little for what an estimate gets wrong.
  const inner = (stretch.w / 16 - 1.8) * 0.96;
  const high = plaqueHigh(teams) / 16;
  const room = high - 1.1;
  // The names stay small, the catch gets whatever room is left.
  const small = Math.max(1.4, Math.min(1.6, (inner * 0.97) / ems(names)));
  const left = room - linesOf(names, small, inner) * small * 1.1;
  let large = teams <= 2 ? 2.15 : 1.8;
  while (large > 1.4 && linesOf(limit, large * 1.04, inner) * large * 1.08 > left) large -= 0.05;
  return (
    <div className="c-is-for-sofa-plaque" style={{ transform: place(stretch.x - stretch.w / 2, PLAQUE.top), width: `${stretch.w / 16}rem`, height: `${high}rem` }}>
      <b style={{ fontSize: `${small}rem` }}>{names}</b>
      <span style={{ fontSize: `${large}rem` }}>{limit}</span>
    </div>
  );
}

/** Stands under the nails and looks from one to the next. Close to the end that gets harder. */
function Lookout({ index, table, nervous, offset }: { index: number; table: TableView; nervous: boolean; offset: number }) {
  const t = useT(table, 0.25, !table.calm);
  const part = table.calm ? 0 : Math.round(t / 4) + offset;
  return <Guest index={index} mood={nervous ? "shock" : part % 4 === 3 ? "idle" : "think"} flip={part % 2 === 1} still={table.calm} />;
}

/** Before the round of the bodies: a stretch, a doubt, and the arms come down again. */
function Poser({ index, k, found, table, alone }: { index: number; k: number; found: boolean; table: TableView; alone: boolean }) {
  const t = useT(table, 2, !table.calm);
  const part = table.calm ? 0 : Math.floor(t / 1.5 + k * 1.5) % 4;
  const arms = (["out", "up", "hang", "hang"] as const)[part];
  if (k % 2 && !alone) return <Guest index={index} mood={part < 2 ? "think" : found ? "happy" : "idle"} flip still={table.calm} />;
  return <Puppet index={index} l={arms} r={part === 1 ? "out" : arms} mood={part < 2 ? "deadpan" : part === 2 ? "think" : found ? "happy" : "idle"} still={table.calm} shadow className="c-is-for-sofa-puppet" />;
}

/** One errand: trots in with a covered frame, hangs it, finds it crooked, straightens it, and stays to look at the rest. */
function Hanger({ table, errand, who, home, stretch, wait, hurry, onHung, onDone }: { table: TableView; errand: Errand; who: PlayerId; /** Their place on the floor. */ home: Place; stretch: Stretch; /** Seconds until they set off. */ wait: number; hurry: boolean; onHung: (key: string) => void; onDone: () => void }) {
  const { calm } = table;
  const { avatar } = table.who(who);
  const spot = stretch.spots[errand.slot];
  const { size } = home;
  const load = carrying(stretch.frame, size, memberOf(avatar).face);
  const fromLeft = spot.x < 560;
  const edge = fromLeft ? -160 : 1376;
  const began = useRef(0);
  const person = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState(0);
  const over = useRef(false);
  const [pace] = useState(hurry ? 1.7 : 1);

  useFrames(table, () => {
    began.current ||= performance.now() / 1000 + (calm ? 0 : wait);
    const t = (performance.now() / 1000 - began.current) * pace;
    if (t >= (calm ? 0.1 : DONE)) {
      if (!over.current) {
        over.current = true;
        if (calm) fx.knock(0, 0.4);
        onDone();
      }
      return;
    }
    if (calm) return;
    const next = t < IN ? 0 : t < UP ? 1 : t < BACK ? 2 : t < STRAIGHT ? 3 : 4;
    if (next !== part) {
      setPart(next);
      if (next === 2) {
        fx.knock(0, 0.45);
        onHung(errand.key);
      }
      if (next === 3) fx.creak(0.05, 0.2, 0.07);
    }
    const aside = (home.x < spot.x ? -1 : 1) * 34 * easeInOut(ramp(t, UP + 0.05, BACK)) * (1 - ramp(t, BACK, STRAIGHT));
    const walked = easeInOut(ramp(t, STRAIGHT, DONE));
    const x = lerp(edge + (spot.x - edge) * easeOut(ramp(t, 0, IN)) + aside, home.x, walked);
    // Raised hands are 0.9 em up; a hop does the rest.
    const reach = Math.max(0, FLOOR - size * 0.9 - (spot.y + tall(stretch.frame)));
    const hop = Math.sin(ramp(t, IN, UP + 0.2) * Math.PI) * (reach + 14);
    const again = Math.sin(ramp(t, BACK, STRAIGHT) * Math.PI) * reach;
    const trot = t < IN ? Math.sin(t * 17) : t > STRAIGHT ? Math.sin(walked * Math.PI * 2) : 0;
    if (person.current) person.current.style.transform = place(x, lerp(FLOOR, home.y, walked) - hop - again - Math.abs(trot) * 9, `rotate(${trot * 5}deg)`);
    const lift = easeOut(ramp(t, IN, UP - 0.08));
    const carried = { x, y: FLOOR - Math.abs(trot) * 9 - load.up - (tall(stretch.frame) * load.k) / 2 };
    const tilt = t < UP ? 0 : 8 * (1 - easeInOut(ramp(t, BACK + 0.15, STRAIGHT)));
    if (frame.current) frame.current.style.transform = place(lerp(carried.x, spot.x, lift), lerp(carried.y, spot.y, lift), `rotate(${tilt}deg) scale(${lerp(load.k, 1, lift).toFixed(3)})`);
  });

  if (calm) return null;
  const hands = 222 - (load.up * 200) / size;
  const up = part === 1;
  return (
    <>
      <div ref={person} className="party-at" style={{ zIndex: 40 }}>
        <div className="c-is-for-sofa-walker" style={{ fontSize: `${size / 16}rem` }}>
          {part === 4 ? (
            <Guest index={avatar} mood="think" />
          ) : (
            <Puppet
              index={avatar}
              mood={part < 2 ? "idle" : "think"}
              l={part === 0 ? { x: 100 - load.half, y: hands, bend: -20 } : up ? "up" : "hip"}
              r={part === 0 ? { x: 100 + load.half, y: hands, bend: 20 } : up || part === 3 ? "up" : "hang"}
              shadow
              className="c-is-for-sofa-puppet"
            />
          )}
        </div>
      </div>
      <div ref={frame} className="party-at" style={{ zIndex: part === 0 ? 41 : 6 }}>
        <div className="absolute" style={{ fontSize: `${stretch.frame / 16}rem`, left: "-0.5em", width: "1em" }}>
          <Covered />
          {/* The hands go in front of what they carry. */}
          {part === 0 && (
            <svg viewBox={`${-load.half} ${-load.half * 1.25} ${load.half * 2} ${load.half * 2.5}`} className="c-is-for-sofa-grip" aria-hidden>
              <Glove x={-load.half} y={0} turn={70} />
              <Glove x={load.half} y={0} turn={-70} flip />
            </svg>
          )}
        </div>
      </div>
    </>
  );
}

/** Lights off. The frames are outlines, and everybody is still there. */
function Darkroom({ view, table, wall, most }: Pick<TvProps<View>, "view" | "table"> & { wall: readonly Stretch[]; most: number }) {
  return (
    <>
      {view.teams.flatMap((team, i) => [
        ...wall[i].spots.map((spot, slot) =>
          team.filled[slot] ? (
            <Spot key={`${i}:${slot}`} at={spot} frame={wall[i].frame}>
              <span className="c-is-for-sofa-kept" data-dark="">
                <Covered />
                {i === 0 && slot === team.filled.indexOf(true) && !table.calm && <span className="c-is-for-sofa-drip" />}
              </span>
            </Spot>
          ) : null,
        ),
        ...huntersAt(wall[i], team.who.length, most).map((p, k) =>
          table.who(team.who[k]).gone ? null : (
            <div key={team.who[k]} className="party-at" style={{ transform: place(p.x + (k % 2 ? -12 : 12), p.y - p.size * 0.74), zIndex: 30 }}>
              <span className={cx("c-is-for-sofa-eyes", table.calm && "c-is-for-sofa-still")} style={{ fontSize: `${p.size / 16}rem`, animationDelay: `${-((i * 1.7 + k * 0.9) % 3)}s` }}>
                <i />
                <i />
              </span>
            </div>
          ),
        ),
      ])}
    </>
  );
}
