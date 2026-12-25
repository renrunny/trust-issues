"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { Character } from "@/hub/kit";
import { At, crown, ems, Gain, Line, NameTag, Paint, ramp, Scene, useFrames } from "@/party";
import { Closeup, Counter, Remains } from "./Closeup";
import { Closing } from "./Closing";
import { Dish, Food } from "./dishes";
import "./eleven-pears.css";
import { fansOf, guestOf, planOf, type Mode } from "./engine";
import { put, useMoments } from "./moments";
import { Seated, type Hand, type Pose } from "./people";
import { Lid, Plate, Tray } from "./plates";
import type { PlateView, View } from "./rules";
import { doubled, isLoud, momentsOf } from "./script";
import { clink, playMoment, useRoomSounds } from "./sounds";
import { arrowFor, DOOR, LAMP, SLATE, spotsFor, stoolFor, type Spot } from "./stage";
import { courseCard } from "./words";
import { Arrow, Beams, BigMouth, Count, Crumb, Dusk, Fly, Kitchen, Lamp, Painting, Table, type KitchenAct } from "./world";

export function Tv({ view, table }: TvProps<View>) {
  return view.phase === "over" ? <Closing view={view} table={table} /> : <Room view={view} table={table} />;
}

/* ------------------------------------------------------------------ */
/* Plates on the table                                                 */
/* ------------------------------------------------------------------ */

/** How large the food is allowed to be. A thousand of anything needs no help. */
function growth(plate: PlateView, people: number): number {
  const most = people <= 4 ? 1.6 : people <= 6 ? 1.25 : 1.15;
  const pile = plate.served?.number.pile ?? 0;
  return Math.min(most, pile > 10 ? 1.15 : pile > 4 ? 1.35 : 2);
}

type LidState = "none" | "on" | "click" | "off" | "fly";

/** What stands in front of somebody: an empty plate, a lid, and in the end what was under it. */
function Setting({ spot, lid, grown, z, testid, children }: { spot: Spot; lid: LidState; grown: number; z: number; testid: string; /** What the lid gives away. */ children?: ReactNode }) {
  const { x, y, w, forward } = spot.plate;
  return (
    <At x={x} y={y} z={z}>
      <div className="eleven-pears-plate" data-testid={lid === "none" ? undefined : testid} style={{ transform: grown > 1 ? `translateY(${forward / 16}rem) scale(${grown})` : undefined }}>
        <Tray w={w}>
          <Plate />
          {children}
          {lid !== "none" && (
            <g className="eleven-pears-landing">
              <g className="eleven-pears-lid" data-click={lid === "click" ? "" : undefined} data-off={lid === "off" ? "" : undefined} data-fly={lid === "fly" ? "" : undefined}>
                <Lid />
              </g>
            </g>
          )}
        </Tray>
      </div>
    </At>
  );
}

const Tick = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill="#3ddc97" stroke={INK} strokeWidth="2" />
    <path d="M6.5 12.5l4 4 7.5 -8.5" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Nobody reads anything smaller from the couch. */
const SMALLEST = 1.4;

/** What is on a plate, in words, where its owner's name was. A long one takes two rows, or a figure where there is no room for those. */
function Caption({ plate, width, most, crowd }: { plate: PlateView; width: number; most: number; crowd: boolean }) {
  const { served } = plate;
  const right = plate.match === "both";
  const sizeOf = (rows: readonly string[]) => Math.min(most, width / 16 / (Math.max(...rows.map(ems)) + (right ? 2.5 : 1.2)));
  let rows = [served?.text ?? "nothing"];
  if (served && sizeOf(rows) < SMALLEST) rows = crowd ? [`${served.number.sign} ${served.dish.word}`] : [served.number.word, served.dish.word];
  return (
    <span className="eleven-pears-caption" style={{ fontSize: `${Math.max(SMALLEST, sizeOf(rows))}rem` }}>
      {right && <Tick />}
      <span>
        {rows.map((row) => (
          <span key={row}>{row}</span>
        ))}
      </span>
    </span>
  );
}

/** The one line of the moment, between the slate and the wall. In two rows its box shrinks with it. `flat` is one row if at all possible: there are points under it. */
function Words({ text, flat }: { text: string; flat: boolean }) {
  const row = 51 / (ems(text) + 1.6);
  const size = flat && row >= 1.6 ? Math.min(2.2, row) : text.length > 52 ? 1.95 : 2.2;
  const long = (ems(text) + 1.6) * size;
  const rows = Math.ceil(long / 56);
  return (
    <At x={608} y={2} z={60} from="top">
      <div style={{ width: rows > 1 ? `${Math.min(56, long / rows + 4)}rem` : "56rem", textAlign: "center" }} data-testid="line">
        <Line size={size}>{text}</Line>
      </div>
    </At>
  );
}

/** What this order brought somebody, right above their head. */
function Points({ n, spot, index, crowd }: { n: number; spot: Spot; index: number; crowd: boolean }) {
  const top = crown(index);
  const unit = spot.size / 200;
  const y = Math.max(112, spot.y - (228 - top.y) * unit + (crowd ? 14 : 4));
  // Neither on top of the slate nor on the lamp.
  const over = spot.x + (top.x - 100) * unit;
  const beside = crowd ? 102 : 124;
  const x = y < 176 ? (Math.abs(over - LAMP.x) < beside - 14 ? LAMP.x + (over < LAMP.x - 4 ? -beside : beside) : Math.max(SLATE.x + SLATE.w + 38, over)) : over;
  // Whoever sits right under the lamp has theirs next to their face: beside the lamp it would look like the neighbor's.
  const under = y < 176 && spot.x === LAMP.x;
  return (
    <At x={under ? LAMP.x + 0.38 * spot.size : x} y={under ? LAMP.y + (crowd ? 62 : 78) : y} z={50}>
      <Gain n={n} size={crowd ? 2.2 : 3} />
    </At>
  );
}

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

const LIPS_HANDS: Record<Mode, { l: Hand; r: Hand }> = {
  whisper: { l: "hang", r: "mouth" },
  shout: { l: "mouth", r: "mouth" },
  opera: { l: "chest", r: "out" },
  lips: { l: "hang", r: "hang" },
};
const LIPS_MOOD = { whisper: "deadpan", shout: "yell", opera: "win", lips: "happy" } as const;

/** The room is four layers: what hangs on the wall, the people, the table, and what stands on it. */
const TABLETOP = 2;

/** Everything up to the last lid: the same people around the same table all evening. */
function Room({ view, table }: { view: View; table: TableView }) {
  const { phase, mode, n, ring, turns, helping, show, locked } = view;
  const { calm, paused } = table;
  const course = phase === "course";
  const call = phase === "call";
  const showing = phase === "show" && !!show;

  const moments = useMemo(() => momentsOf(view), [view]);
  const { past, line } = useMoments(table, moments, table.step, (what) => playMoment(what, view));
  useRoomSounds(view, table, past);

  /* ---- who sits where ---- */
  // While a card is up nobody has been dealt a neighbor yet: they stay where they are.
  const here = table.seats.filter((s) => !s.gone).map((s) => s.id);
  const [seated, setSeated] = useState<readonly PlayerId[]>(ring);
  if (ring.length && ring.join() !== seated.join()) setSeated(ring);
  const keep = seated.length === here.length && here.every((id) => seated.includes(id));
  const order = ring.length ? ring : keep ? seated : here;
  const spots = useMemo(() => spotsFor(order.length), [order.length]);
  const arrow = useMemo(() => arrowFor(spots), [spots]);
  const spotOf = (id: PlayerId) => spots[order.indexOf(id)];
  const face = (id: PlayerId) => table.who(id).avatar;
  const gone = (id: PlayerId) => table.who(id).gone;
  const crowd = order.length > 6;
  /** In the first lines somebody brings somebody else the wrong thing. */
  const middle = Math.floor((order.length - 1) / 2);
  const doorward = (i: number) => (spots[i].x < DOOR.window.x ? 1 : -1);
  /** With their seats, but always one after the other in the same order: an element that moves in the page can't glide. */
  const everybody = [...order].sort().map((id) => [id, order.indexOf(id)] as const);

  /* ---- a call ---- */
  const drums = [0, 1, 2].filter((i) => call && past(`drum:${i}`)).length;
  const over = call && past(`hush:${turns.length - 1}`);
  /** Which turn has the floor. It changes on the drum, a beat before the words. */
  const turn = call && drums ? turns.reduce((now, _, k) => (k === 0 || past(`drum:${k + 2}`) ? k : now), 0) : null;
  const saying = turn !== null && past(`say:${turn}`) && !past(`hush:${turn}`);
  const solo = turns.length < 2;
  const lit = call && !solo && turn !== null && !over ? turns[turn].filter((id) => !gone(id)) : null;
  const fans = call ? fansOf(ring, turns) : [];

  /* ---- a show ---- */
  const beats = show?.beats ?? [];
  const beatOf = (i: number) => beats.findIndex((b) => b.plates.includes(i));
  const paid = showing && past("points");
  const close = showing && !paid ? beats.findLastIndex((b, i) => b.kind === "wrong" && past(`beat:${i}`)) : -1;
  const mistakes = beats.some((b) => b.kind === "wrong");
  /** With the last mistake still on the table there is no room for anything else. */
  const cleared = paid && mistakes;
  const last = beats.at(-1);

  /* ---- the kitchen ---- */
  const hung = !course || past("hung");
  /** Until a hand has hung up the new one it is the last course's. */
  const sign = hung ? view.card.sign : n > 1 ? courseCard(planOf(n - 1).mode, view.quiet).sign : "";
  const acting = course && past("act") && !past("acted");
  const everything = beats[0]?.kind === "full" && showing && past("lid:0");
  const act: KitchenAct = acting ? ({ whisper: "hush", shout: "pans", opera: null, lips: "ice" } as const)[mode] : everything ? "faint" : over && isLoud(view) ? "plates" : null;
  const open = (course && past("card") && !past("shut")) || (acting && mode === "lips") || (everything && !paid);
  const singer = acting && mode === "opera" ? order[middle] : null;

  /* ---- lids that were put down since the last look ---- */
  const covered = view.in.length;
  const count = useRef(covered);
  useEffect(() => {
    if (phase === "pick" && covered > count.current) clink();
    count.current = covered;
  }, [phase, covered]);
  useEffect(() => {
    if (locked) clink();
  }, [locked]);

  const poseOf = (id: PlayerId, i: number): Pose => {
    if (course) {
      if (past("card")) {
        if (id === singer) return { mood: "win", lips: "opera", talk: true, l: "chest", r: "out", stand: true };
        if (acting && mode === "whisper") return { mood: "sly", turned: 0.5 };
        if (acting && mode === "opera") return { mood: "happy", look: i < middle ? 1 : -1, turned: 1 };
        if (acting && mode === "lips") return { mood: "deadpan", look: doorward(i), turned: 1 };
        // Nobody jumps before the pans have landed.
        if (acting && past("heard")) return { mood: "shock", l: "mouth", r: "mouth" };
        return { mood: past("acted") ? "happy" : "idle", look: doorward(i), turned: past("hand") ? 0.8 : 0 };
      }
      if (past("line:2")) {
        if (i === middle) return past("proud") ? { mood: "happy", l: "hip", r: "up" } : past("serve") ? { mood: "sly", l: "hip", r: "hip" } : { mood: "think", look: -1, turned: 0.8, l: "ear" };
        if (i !== (middle || order.length) - 1) return { mood: past("goat") ? "deadpan" : "idle", look: i < middle ? 1 : -1, turned: 0.7 };
        return past("goat") ? { mood: "shock", l: "mouth", r: "mouth" } : past("serve") ? { mood: "happy", turned: 0.8, l: "chest", r: "chest" } : { mood: "deadpan", lips: "whisper", talk: true, ...LIPS_HANDS.whisper, turned: 0.7, lean: 3 };
      }
      if (past("line:1")) {
        if (past("shout") && !past("calm")) return { mood: LIPS_MOOD.shout, lips: "shout", talk: true, l: "mouth", r: "mouth", stand: "tall", turned: 0.7 };
        return past("calm") ? { mood: "happy" } : { mood: i % 2 ? "think" : "sly", menu: true, lean: [3, 2, 1].filter((k) => past(`show:${k}`)).length };
      }
      return past("line:0") && i === middle ? { mood: "sly", phone: true } : { mood: i % 2 ? "think" : "sly", menu: true, look: i < middle ? 1 : -1, turned: 0.6 };
    }

    if (call) {
      const speaks = turns.findIndex((t) => t.includes(id));
      if (fans.includes(id)) {
        if (mode === "lips") return { mood: "shock", l: "up", r: "out", look: i % 2 ? -1 : 1 };
        return { mood: "deadpan", lips: "puff", busy: over ? undefined : "blow", l: "hip", r: "hip", look: i < order.length / 2 ? 1 : -1 };
      }
      if (over) return { mood: "deadpan", l: "hang", r: "hang" };
      if (speaks >= 0 && speaks === turn && saying) return { mood: LIPS_MOOD[mode], lips: mode, talk: true, ...LIPS_HANDS[mode], stand: mode === "shout" ? "tall" : mode === "opera", lean: mode === "lips" ? 0 : 3, turned: 0.7 };
      // Whoever only has to listen has no order to read, whether they asked for it or simply had no plate.
      if ((view.asked.includes(id) || speaks < 0) && !drums) return { mood: "think", l: "hip", r: "chest", busy: "pat" };
      // Everybody else in turns: whoever they order from is somebody they can look at, whoever orders from them is somebody to hear.
      const guest = guestOf(ring, id);
      const ear = turn !== null && !solo && turns[turn].includes(guest);
      if (ear || (speaks < 0 && drums)) {
        // For the first in the row that is somebody at the far end of the table, not a neighbor.
        const look = spotOf(guest).x > spots[i].x ? 1 : -1;
        if (mode === "lips") return { mood: "sly", look, turned: 1, l: "hang", r: "hang" };
        return { mood: "think", look, turned: 0.8, l: look < 0 ? "ear" : "hang", r: look > 0 ? "ear" : "hang" };
      }
      if (past(`hush:${speaks}`)) return { mood: "deadpan" };
      return { mood: i % 2 ? "think" : "sly", menu: true, special: view.special, turned: 0.7, lean: speaks === turn ? (turn === 0 ? drums : 2) : 0 };
    }

    if (phase === "pick") {
      const done = view.in.includes(id);
      if (locked) return { mood: done ? "sly" : "shock", l: "hip", r: "hip" };
      return done ? { mood: "sly", turned: 0.5, look: spots[i].look === 1 ? -1 : 1, l: "hip", r: "hip" } : { mood: i % 2 ? "think" : "idle", look: i % 2 ? 1 : -1, turned: 1, busy: "hum", l: "hip", r: "hang" };
    }

    if (!show) return { mood: "idle" };
    const mine = show.plates.findIndex((p) => p.waiter === id);
    const got = show.plates.findIndex((p) => p.guest === id);
    if (paid) {
      if (show.silent.includes(id)) return { mood: "asleep" };
      const points = show.points[id] ?? 0;
      // Whoever got the last wrong plate isn't done looking at its waiter, whatever they have earned.
      if (cleared && last && show.plates[last.plates[0]].guest === id) return { mood: "glare", turned: 1, l: "hip", r: "hip" };
      if (everything) return { mood: "win", l: "up", r: "up", busy: "cheer" };
      if (points > 0) return { mood: "happy", ...(points >= 4 * view.times ? { l: "up", r: "up" } : { l: "hip", r: "hip" }) };
      // Nothing at all? Then it was whoever they ordered from.
      return { mood: "glare", turned: 1, l: "hip", r: "hip" };
    }
    if (everything) return { mood: "win", l: "up", r: "up", busy: "cheer" };
    const seen = (i: number) => i >= 0 && beatOf(i) >= 0 && beats[beatOf(i)].kind !== "wrong" && past(`lid:${beatOf(i)}`);
    const kind = (i: number) => beats[beatOf(i)]?.kind;
    if (seen(mine) && show.silent.includes(id)) return { mood: "asleep" };
    // Whoever gets nothing looks at the crumb, whatever else is going on.
    if (seen(got) && kind(got) === "empty") return { mood: "deadpan", turned: 1, l: "hip", r: "hip" };
    if (seen(mine) && kind(mine) === "right") return { mood: "happy", l: "hip", r: "hip" };
    if (seen(mine) && kind(mine) === "empty") return { mood: "shock" };
    if (seen(got) && kind(got) === "right") return { mood: "happy", turned: 0.6 };
    if (seen(got) && kind(got) === "small") return { mood: "shock" };
    return { mood: i % 2 ? "sly" : "idle", l: "hip", r: "hip" };
  };

  const settingOf = (id: PlayerId, i: number): { lid: LidState; plate: PlateView | null } => {
    if (course) return { lid: i !== middle || !past("serve") || past("card") ? "none" : past("proud") ? "off" : "on", plate: null };
    if (!showing) return { lid: view.in.includes(id) ? (locked ? "click" : "on") : "none", plate: null };
    const mine = show.plates.findIndex((p) => p.waiter === id);
    const b = beatOf(mine);
    if (b < 0) return { lid: "none", plate: null };
    const { kind } = beats[b];
    if (kind === "wrong" || !past(`lid:${b}`)) return { lid: "on", plate: null };
    return { lid: kind === "full" ? "fly" : "off", plate: show.plates[mine] };
  };

  /** From the first drum to the last word there is one thing to look at. Phones say who is who. */
  const speaking = call && drums > 0 && !over;
  /** The plates that are open have words under them, and at a bigger table those need the room. */
  const captions = order.length > 4 && order.some((id, i) => settingOf(id, i).plate);
  const goat = course && past("proud") && !past("card");
  const text = course ? line : showing ? (close >= 0 || cleared || past("leave") ? null : line) : call && drums && (over || helping === 1) ? null : view.line;

  // The room makes way for a close-up by the clock, as the close-up itself does. With a transition, a slow laptop showed both at once.
  // At the very end everything goes but the table: the last picture has the same one.
  const shots = useRef<(HTMLDivElement | null)[]>([]);
  const when = (name: string) => moments.find((m) => m.name === name)?.at ?? Infinity;
  const [closing, points, leave] = [when(`beat:${beats.findIndex((b) => b.kind === "wrong")}`), when("points"), when("leave")];
  useFrames(table, (t) => {
    const there = close >= 0 ? 1 - ramp(t, closing, closing + 0.12) : cleared ? ramp(t, points, points + 0.12) : 1;
    const going = paid ? ramp(t, leave, leave + 0.2) : 0;
    for (const [k, shot] of shots.current.entries()) put(shot, "opacity", (k === TABLETOP ? there : there * (1 - going)).toFixed(2));
  });

  return (
    <Scene className={paused ? "eleven-pears-paused" : undefined}>
      <div ref={(el) => void (shots.current[0] = el)} className="eleven-pears-layer">
        <Kitchen open={open} act={act} sign={sign} hanging={course && past("hand") && !past("back")} note={`Order ${view.n} of ${view.of}`} times={!hung ? 1 : call && doubled(view) && !past("chalk") ? view.times - 1 : view.times} />
        <Paint>
          <Painting />
        </Paint>
      </div>
      <Lamp swing={!calm && ((saying && isLoud(view)) || (acting && mode === "shout"))} dark={!!lit || !!singer} />

      <div ref={(el) => void (shots.current[1] = el)} className="eleven-pears-layer">
        {everybody.map(([id, i]) => {
          const front = lit?.includes(id) || id === singer;
          return <Seated key={id} index={face(id)} spot={spots[i]} pose={gone(id) ? null : poseOf(id, i)} z={(front ? 22 : 10) + (spots[i].back ? 0 : 2)} glide={0.8} calm={calm} />;
        })}
        <div className="eleven-pears-layer" style={{ zIndex: 18 }}>
          <Dusk on={!!lit || !!singer} />
        </div>
        {(lit || singer) && (
          <div className="eleven-pears-layer" style={{ zIndex: 20 }}>
            <Beams key={turn ?? "aria"} to={(lit ?? [singer!]).map((id) => ({ x: spotOf(id).x, y: spotOf(id).y - spotOf(id).size * 0.72, r: spotOf(id).size * 0.42 }))} />
          </div>
        )}
        {fans.length > 0 && mode === "lips" && !calm && drums > 0 && <Fly />}
      </div>

      <div ref={(el) => void (shots.current[TABLETOP] = el)} className="eleven-pears-layer" style={{ zIndex: 30 }}>
        <Table lifted={!calm && ((saying && mode === "shout") || (course && past("shout") && !past("calm")))}>{(call || phase === "pick") && ring.length > 1 && <Arrow d={arrow.d} heads={arrow.heads} drawing={call && helping === 1} off={speaking} />}</Table>
      </div>

      <div ref={(el) => void (shots.current[3] = el)} className="eleven-pears-layer" style={{ zIndex: 35 }}>
        {!cleared &&
          order.map((id, i) => {
            const { lid, plate } = settingOf(id, i);
            const brought = goat && i === middle;
            return (
              <Setting key={id} spot={spots[i]} lid={lid} grown={plate ? growth(plate, order.length) : brought ? (crowd ? 1.4 : 1.8) : 1} z={plate ? 37 : 35} testid={`lid-${id}`}>
                {plate ? plate.served ? <Food food={plate.served} /> : <Crumb /> : brought && <Dish id="goats" />}
              </Setting>
            );
          })}
        {!cleared && !(course && past("card")) &&
          everybody.map(([id, i]) => {
            const { tag, caption } = spots[i];
            const { plate } = settingOf(id, i);
            const at = plate || (goat && i === middle) ? caption : tag;
            return (
              <At key={id} x={at.x} y={at.y} z={plate ? 41 : 38} from="top" glide={calm || plate ? undefined : 0.8}>
                {plate ? (
                  <Caption plate={plate} width={at.room} most={crowd ? SMALLEST : 1.7} crowd={order.length > 4} />
                ) : (
                  <div className="eleven-pears-name" data-off={speaking || captions ? "" : undefined}>
                    <NameTag table={table} id={id} width={at.room} size={crowd ? 1.4 : 1.5} className="eleven-pears-card" />
                  </div>
                )}
              </At>
            );
          })}

        {paid && order.map((id, i) => !gone(id) && <Points key={id} n={show.points[id] ?? 0} spot={spots[i]} index={face(id)} crowd={crowd} />)}

        {call && (solo || turn === 0) && drums > 0 && !past("say:0") && <Count n={4 - drums} small={order.length > 4} />}
        {saying && <BigMouth mode={mode} small={order.length > 4} />}
        {course && past("show:3") && !past("shout") && <Count n={past("show:1") ? 1 : past("show:2") ? 2 : 3} small={order.length > 4} />}
        {course && past("card") && (
          <At x={608} y={508} z={46}>
            <div className="eleven-pears-menucard">
              <h2>{view.card.title}</h2>
              <p>{view.card.line}</p>
            </div>
          </At>
        )}

        {cleared && last && <Remains plate={show.plates[last.plates[0]]} note={last.note} small={crowd} />}

        {view.out.map((id, i) => {
          const { x, y, size, room } = stoolFor(i, view.out.length);
          return (
            <At key={id} x={x} y={y} z={42}>
              <Character index={face(id)} mood="asleep" style={{ fontSize: `${size / 16}rem`, marginBottom: room ? "-0.6rem" : 0 }} />
              {room > 0 && <NameTag table={table} id={id} width={room} size={1.4} className="eleven-pears-card" />}
            </At>
          );
        })}
      </div>

      {close >= 0 && (
        <>
          <div className="eleven-pears-layer" style={{ zIndex: 4 }}>
            <Counter />
          </div>
          <Closeup key={close} view={view} table={table} i={close} past={past} />
        </>
      )}

      {text && <Words text={text} flat={showing} />}
    </Scene>
  );
}
