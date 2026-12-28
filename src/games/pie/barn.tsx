"use client";

/**
 * The barn with everybody in it. One picture for the whole evening: the camera
 * moves (stage.ts), people take their cues (script.ts), and sixty times a
 * second everything that moves is put where the clock says.
 */

import { memo, type CSSProperties, type ReactNode } from "react";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Avatar, ems } from "@/hub/kit";
import { CountUp, easeBack, easeInOut, easeOut, lerp, ramp, useBeats, useFrames } from "@/party";
import { shortName } from "@/party/rules";
import { showTimes } from "./engine";
import { faceOf, Grip, handsOf, JustEyes, peepOf, Person, tallOf, Tins, type Look, type Wear } from "./people";
import { Burst, Covered, Drops, Owl, Patience, Peanuts, Pie, Rosette, Shade, TinBack, TinEmpty } from "./props";
import type { Seen, View } from "./rules";
import { put, show, useProps, useWay, type Mode } from "./scene";
import { endOf, endPart, momentsOf, pickPart, showPart, type Part } from "./script";
import { BEAM, BOARD, BULB, FALL, inBarn, mixShots, near, onPhone, reelOf, SLID, STUCK, WIDE, type Plan, type Shot, type Spot } from "./stage";
import * as sound from "./sounds";
import { ALL_IN, leftLabel, roundLine } from "./told";
import { Art, at, Beam, BULBS, Chalk, chalkAt, Loft, Lump, Mark, marksOf, Stool, Table, Tier, u, Wall } from "./world";

export function Barn({ view, table, me, plan, mode, children }: { view: View; table: TableView; me: SeatView; plan: Plan; mode: Mode; /** In front of the barn. */ children?: ReactNode }) {
  const { calm } = table;
  const over = view.phase === "over";
  /** The last picture has nothing to do with the last show: whoever was in it may have left. */
  const story = over ? null : (view.show ?? null);
  const reel = story && reelOf(plan, story, showTimes(story, view.last));
  const ids = plan.spots.map((s) => s.id);
  const face = (id: PlayerId) => table.who(id).avatar;

  /* ---- what has happened ---- */
  const moments = reel ? momentsOf(reel) : [];
  const been = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => story && sound.play(moments[i].name, story, me.id),
    table.step + (story ? ":show" : ""),
  );
  const past = (name: string) => moments.findIndex((m) => m.name === name) < been;
  const end = over ? endOf(view, ids) : null;
  /** The last picture is about whoever has won. With two of them the other one's face is half of it. */
  const bow = plan.n > 2 ? near(plan, end?.first ?? [], 1.25) : plan.shots.show;
  /** Nobody is missing from the last picture. */
  const away = (id: PlayerId) => !over && view.away.includes(id) && !story?.landings.some((l) => l.at === id && l.how === "hit");
  const parts: Record<PlayerId, Part> = Object.fromEntries(ids.map((id) => [id, end ? endPart(id, view, end) : story && reel ? showPart(id, { view, show: story, plan, past }) : pickPart(id, view)]));

  /* ---- what the wall and the cards say ---- */
  const missed = story ? story.landings.flatMap((l, i) => (l.how === "ducked" ? l.pies.map((p) => ({ at: l.at, kind: p.kind, i })) : [])) : [];
  const marks = marksOf(plan, [...view.wall, ...missed]);
  const flinches = (id: PlayerId) => story?.flinched.find((f) => f.id === id && past("peek"))?.times || view.flinches[id] || 0;
  const paid = story && past("points") ? story.won : null;

  /** Whose it was, over whoever has it on: at most so many side by side, or two if several people have. */
  const hits = story?.landings.filter((l) => l.how === "hit") ?? [];
  const row = hits.length > 1 ? 2 : 4;
  const [wide, high] = hits.length > 1 ? [48, 44] : [56, 52];
  const faces = hits.flatMap((l, i) => {
    const by = [...new Set(l.pies.map((p) => p.by))];
    return by.map((id, j) => ({
      key: `face:${i}:${j}`,
      id,
      over: l.at,
      /** One after the other, and the best one last. */
      late: i * 0.12 + j * 0.07,
      points: l.pies.reduce((n, p) => n + (p.by === id ? p.points : 0), 0),
      col: j % row,
      line: Math.floor(j / row),
      /** So many are in the same line, and there are so many lines. */
      of: Math.min(row, by.length - Math.floor(j / row) * row),
      lines: Math.ceil(by.length / row),
      tins: l.pies.length > 1 ? Math.min(5, l.pies.length) : 0,
    }));
  });

  /* ---- movement ---- */
  const { on: e, ref } = useProps();
  const way = useWay(mode, calm);
  const draw = (t: number) => {
    const { from, k: gone } = way();

    /* The camera */
    const shot = (m: Mode): Shot => (m === "over" ? bow : m === "show" && reel ? reel.shot(t, calm) : plan.shots[m]);
    const cam = mixShots(shot(from), shot(mode), gone);
    const jolt = reel && !calm ? reel.jolt(t) : 0;
    put(e.world, "transform", at(cam.x, cam.y + jolt, ` scale(${cam.z.toFixed(4)})`));
    const tilt = mode === "look" ? gone : from === "look" ? 1 - gone : 0;
    // In the show it would only be in the way. But in the last one it is still dark.
    const dark = view.last && !!reel && t < reel.light;
    put(e.round, "opacity", (dark ? 1 : mode === "pick" ? gone : from === "pick" ? 1 - gone : 0).toFixed(2));

    /* The lights */
    const out = !view.last || over ? 0 : reel ? (dark ? 1 : 0) : view.closing || view.phase === "lock" ? 1 : ramp(t, 0.3, 1.2);
    for (let i = 0; i < BULBS; i++) put(e[`bulb:${i}`], "opacity", out === 0 ? "1" : out === 1 ? "0" : t < 0.2 + i * 0.12 ? "1" : "0");
    put(e.night, "opacity", (out * 0.9).toFixed(2));

    /* Everybody */
    for (const spot of plan.spots) {
      const { id } = spot;
      const index = face(id);
      const tall = tallOf(index);
      const low = tall * spot.k + 26;
      const peep = Math.max(0, peepOf(index) * spot.k) / low;
      let down = 0;
      let wide = 1;
      let high = 1;
      if (over) down = end?.under === id ? peep + 0.02 : 0;
      else if (story && reel) {
        down = reel.down(id, t, peep);
        if (!calm) {
          // Down a little before they go down, and up a little before they throw.
          const acts = reel.times.acts;
          if (story.did[id] === "throw") high += 0.1 * Math.sin(ramp(t, acts - 0.02, acts + 0.3) * Math.PI);
          if (story.did[id] === "duck") high -= 0.12 * Math.sin(ramp(t, acts - 0.16, acts + 0.04) * Math.PI);
          // They chew until everybody stops at once.
          if (story.did[id] === "snack" && t > acts && t < reel.times.hush) high -= 0.03 * (1 - Math.cos((t - acts) * 17));
          reel.landings.forEach((l, i) => {
            const since = t - reel.times.lands[i];
            if (l.at !== id || l.how !== "hit" || since < 0 || since > 0.5) return;
            const hard = l.pies.length > 1 ? 1.25 : 1;
            high -= 0.3 * hard * Math.exp(-since * 9) * Math.cos(since * 26);
          });
          wide = 1 + (1 - high) * 0.7;
        }
      }
      const y = lerp(spot.y + down * low, plan.look.crown + tall * plan.look.head, tilt);
      const k = lerp(spot.k, plan.look.head, tilt);
      const move = at(spot.x, y, ` scale(${(k * wide).toFixed(4)}, ${(k * high).toFixed(4)})`);
      put(e[`who:${id}`], "transform", move);
      put(e[`dark:${id}`], "transform", move);
      put(e[`dark:${id}`], "opacity", down > 0.3 ? "0" : ramp(out, 0.6, 1).toFixed(2));
      // Their peanuts go to one side, or there would be nothing to see over the edge.
      put(e[`bag:${id}`], "transform", at(spot.x + 60 * spot.k * easeOut(ramp(down, 0, 0.35)), spot.y + (spot.back ? 6 : BOARD - 4), ` scale(${Math.max(0.3, 0.4 * spot.k).toFixed(3)})`));
      show(e[`hands:${id}`], down > 0.25);
      show(e[`hem:${id}`], down > 0.95);
      put(e[`low:${id}`], "opacity", down > 0.95 ? ramp(out, 0.6, 1).toFixed(2) : "0");
      // The stool swings for a while after somebody has left it in a hurry.
      const since = reel && story?.did[id] === "duck" ? t - reel.times.acts : -1;
      const swing = since > 0 && since < 2.4 && !calm ? 13 * Math.exp(-since * 1.6) * Math.sin(since * 11) : 0;
      put(e[`stool:${id}`], "transform", at(spot.x, spot.y, ` rotate(${swing.toFixed(2)}deg) scale(${spot.k.toFixed(3)})`));
    }
    if (story && reel) drawShow(cam, t);
  };

  /** Whatever flies, falls, slides or pops up. */
  const drawShow = (cam: Shot, t: number) => {
    if (!story || !reel) return;
    const { times, landings } = reel;
    for (const id of ids) {
      const plate = e[`plate:${id}`];
      if (!plate) continue;
      const spot = plan.spots.find((s) => s.id === id)!;
      const since = t - times.acts;
      show(plate, since > 0 && since < 0.7);
      put(plate, "transform", at(spot.x + (62 + since * 26) * spot.k, spot.y - 150 * spot.k - 900 * easeOut(Math.max(0, since)) * 0.9 * since, ` rotate(${(since * 60).toFixed(1)}deg) scale(${(spot.k * 0.86).toFixed(3)})`));
    }
    landings.forEach((l, i) => {
      const spot = plan.spots.find((s) => s.id === l.at);
      if (!spot) return;
      const index = face(l.at);
      const f = faceOf(index);
      const since = t - times.lands[i];
      const head = { x: spot.x + (l.how === "stool" ? 0 : f.x * spot.k), y: spot.y + (l.how === "stool" ? -34 : f.y) * spot.k };
      const size = spot.k * (l.how === "stool" ? 0.8 : f.s);

      show(e[`shadow:${i}`], since < 0 && since > -1);
      put(e[`shadow:${i}`], "opacity", (0.5 * ramp(since, -1, -FALL)).toFixed(2));
      put(e[`shadow:${i}`], "transform", at(head.x, spot.y - (tallOf(index) - 16) * spot.k, ` scale(${(spot.k * (0.25 + 0.75 * ramp(since, -1, -FALL))).toFixed(3)})`));

      // Down from the edge of the phone, wherever the camera is.
      const top = inBarn(cam, 0, -70).y;
      const fall = ramp(since, -FALL, 0);
      l.pies.slice(0, 4).forEach((_, j) => {
        const drop = e[`drop:${i}:${j}`];
        const falling = since >= -FALL && since < 0 && !calm;
        const stays = l.how === "stool" && since >= 0;
        show(drop, falling || stays);
        // Several come from both sides at once.
        const side = l.pies.length > 1 ? (j % 2 ? 1 : -1) * (60 + 26 * j) * spot.k : 0;
        const land = l.how === "ducked" ? { y: head.y, k: size * 0.8 } : { y: head.y, k: size * 1.12 };
        const squash = stays ? ` scale(1.08, ${(0.78 + 0.2 * Math.exp(-since * 8) * Math.cos(since * 30)).toFixed(3)})` : "";
        put(drop, "transform", at(head.x + side * (1 - fall) + (stays ? j * 5 : 0), stays ? head.y - 4 - j * 12 : lerp(top, land.y, fall), ` scale(${(stays ? spot.k * 0.86 : land.k).toFixed(3)}) rotate(${(180 + side * 0.4 * (1 - fall)).toFixed(1)}deg)${squash}`));
      });

      // Out in no time, back behind the tin. The drops go on.
      const bursts = l.how !== "ducked" && !calm;
      const out = 0.62 * easeOut(ramp(since, 0, 0.09)) - 0.52 * easeInOut(ramp(since, 0.28, 0.42));
      show(e[`burst:${i}`], bursts && since >= 0 && since < 0.42);
      put(e[`burst:${i}`], "transform", at(head.x, head.y, ` scale(${(size * (0.6 + out)).toFixed(3)})`));
      show(e[`drops:${i}`], bursts && since >= 0 && since < 0.5);
      put(e[`drops:${i}`], "transform", at(head.x, head.y + 420 * since * since * spot.k, ` scale(${(size * (0.8 + 0.9 * easeOut(ramp(since, 0, 0.3)))).toFixed(3)})`));

      if (l.how !== "hit") return;
      // The tin: stuck to the face, then down it, then on the table.
      const tin = e[`tin:${i}`];
      const slide = ramp(since, STUCK, SLID);
      show(tin, since >= 0 && slide < 1 && !calm);
      const shake = since < STUCK ? 5 * Math.exp(-since * 12) * Math.sin(since * 60) : 0;
      put(tin, "transform", at(head.x + shake * spot.k, lerp(head.y, spot.y + 4, slide * slide), ` scale(${(size * (0.98 + 0.26 * (1 - ramp(since, 0, 0.06)))).toFixed(3)}) rotate(${(slide * slide * 16).toFixed(1)}deg) scale(1, ${(1 - slide * slide * 0.6).toFixed(3)})`));
      const rest = e[`rest:${i}`];
      show(rest, since >= (calm ? 0 : SLID) && !spot.back);
      const rattle = calm ? 0 : 9 * Math.exp(-(since - SLID) * 5) * Math.sin((since - SLID) * 34);
      put(rest, "transform", at(head.x - 30 * spot.k, spot.y + BOARD - 2, ` rotate(${rattle.toFixed(1)}deg) scale(${(spot.k * 0.9).toFixed(3)})`));
    });
    missed.forEach(({ i }, j) => {
      const mark = marks[view.wall.length + j];
      const node = e[`mark:${mark?.key}`];
      if (!mark || !node) return;
      const since = t - times.lands[i];
      show(node, since >= 0);
      put(node, "transform", at(mark.x, mark.y, ` scale(${(mark.k * (calm ? 1 : 0.5 + 0.5 * easeBack(ramp(since, 0, 0.16)))).toFixed(3)})`));
    });
    faces.forEach((c) => {
      const node = e[c.key];
      if (!node) return;
      const spot = plan.spots.find((s) => s.id === c.over)!;
      const since = t - reel.times.peek - c.late;
      const head = onPhone(cam, spot.x + faceOf(face(c.over)).x * spot.k, spot.y - tallOf(face(c.over)) * spot.k);
      const half = (c.of * wide) / 2;
      const middle = Math.min(WIDE - 4 - half, Math.max(4 + half, head.x));
      const lift = c.tins ? 16 + c.tins * 13 * spot.k * cam.z : 6;
      const low = Math.max(30 + c.lines * high, head.y - lift);
      // When the points are paid, they take them back to their own card.
      const home = plan.spots.find((s) => s.id === c.id);
      const go = ramp(t, times.points, times.points + 0.42);
      const own = home && plan.cards[plan.spots.indexOf(home)];
      const card = own && onPhone(cam, own.x, own.y + own.high / 2);
      const x = middle - half + (c.col + 0.5) * wide;
      const y = low - (c.line + 0.5) * high;
      const size = (calm ? 1 : easeBack(ramp(since, 0, 0.22))) * (1 - 0.5 * go);
      show(node, since >= 0 && go < 1);
      put(node, "transform", card && !calm ? at(lerp(x, card.x, easeInOut(go)), lerp(y, card.y, go * go), ` scale(${size.toFixed(3)})`) : at(x, y, ` scale(${size.toFixed(3)})`));
    });
  };

  useFrames(table, draw);

  const person = (spot: Spot) => {
    const { id } = spot;
    const part = parts[id];
    const own = { "--pie-late": `${-(((spot.x * 7) % 61) / 10).toFixed(1)}s` } as CSSProperties;
    if (away(id)) return null;
    return (
      <Art key={id} ref={ref(`who:${id}`)} z={spot.back ? 8 : 16} className="pie-moves" style={own}>
        <Somebody index={face(id)} look={part.look} arms={part.arms} cream={part.wear.cream} frozen={part.wear.frozen} shut={part.shut} tins={part.tins} first={end?.first.includes(id)} lively={!calm && mode !== "look"} />
      </Art>
    );
  };

  return (
    <div className="pie-barn">
      <div ref={ref("world")} className="pie-world pie-moves" data-still={mode === "look" || view.phase === "lock" ? "" : undefined}>
        <Wall plan={plan} />
        <Loft plan={plan} />
        <Beam hold={ref} />
        <p ref={ref("round")} className="pie-round" data-last={view.last ? "" : undefined} style={{ height: u(BEAM) }}>
          {over ? null : view.closing && !story ? ALL_IN : roundLine(view.round)}
        </p>
        {[false, true].map((low) => (
          <Art key={String(low)} z={low ? 13 : 2}>
            {marks.slice(0, view.wall.length).map((m) =>
              m.low === low ? (
                <g key={m.key} transform={`translate(${m.x} ${m.y}) scale(${m.k})`}>
                  <Mark kind={m.kind} n={m.n} />
                </g>
              ) : null,
            )}
          </Art>
        ))}
        {marks.slice(view.wall.length).map((m) => (
          <Art key={m.key} ref={ref(`mark:${m.key}`)} z={m.low ? 13 : 2} className="pie-moves">
            <Mark kind={m.kind} n={m.n} />
          </Art>
        ))}
        {plan.spots.map((spot) => {
          const n = flinches(spot.id);
          const { x, y, k } = chalkAt(plan, spot);
          return n > 0 ? (
            <Art key={spot.id} z={4} x={x} y={y}>
              <Chalk n={n} k={k} />
            </Art>
          ) : null;
        })}

        {plan.spots.map((spot) => (
          <Art key={spot.id} ref={ref(`stool:${spot.id}`)} z={spot.back ? 6 : 14} className="pie-moves">
            <Stool />
          </Art>
        ))}
        {plan.spots.filter((s) => s.back).map(person)}
        <Tier plan={plan} />
        {plan.spots.filter((s) => !s.back).map(person)}
        <Table plan={plan} />
        {plan.spots.map((spot) => (
          <Bench key={spot.id} spot={spot} plan={plan} index={face(spot.id)} bag={ref(`bag:${spot.id}`)} hands={ref(`hands:${spot.id}`)} hem={ref(`hem:${spot.id}`)} look={parts[spot.id].look === "brace" ? (past("hush") ? "up" : "wide") : "wide"} />
        ))}
        {/* With so many cards there is no corner left for it: then it is on their peanuts. */}
        {plan.n > 4 &&
          plan.spots.map((s) =>
            view.in.includes(s.id) ? (
              <div key={s.id} className="pie-in" style={{ zIndex: s.back ? 13 : 27, transform: at(s.x - 9, s.y - (s.back ? 9 : 6)) }}>
                <Check />
              </div>
            ) : null,
          )}
        {plan.spots.map((spot, i) => (
          <Card key={spot.id} plan={plan} spot={spot} i={i} table={table} me={me.id} score={view.scores[spot.id] ?? 0} won={paid?.[spot.id] ?? null} there={view.in.includes(spot.id)} away={away(spot.id)} />
        ))}

        {story && (
          <>
            {ids.filter((id) => story.did[id] === "throw").map((id) => (
              <Art key={id} ref={ref(`plate:${id}`)} z={20} className="pie-moves">
                <Covered />
              </Art>
            ))}
            {story.landings.map((l, i) => {
              const frozen = !l.pies.some((p) => p.kind === "cream");
              return (
                <div key={l.at}>
                  {l.how === "hit" && (
                    <Art ref={ref(`shadow:${i}`)} z={18} className="pie-moves">
                      <ellipse rx="54" ry="20" fill="#22143f" />
                    </Art>
                  )}
                  <Art ref={ref(`burst:${i}`)} z={30} className="pie-moves">
                    <Burst frozen={frozen} />
                  </Art>
                  <Art ref={ref(`drops:${i}`)} z={34} className="pie-moves">
                    <Drops frozen={frozen} />
                  </Art>
                  {l.how === "hit" && (
                    <>
                      <Art ref={ref(`tin:${i}`)} z={31} className="pie-moves">
                        <TinBack frozen={frozen} />
                      </Art>
                      <Art ref={ref(`rest:${i}`)} z={32} className="pie-moves">
                        <TinEmpty frozen={frozen} />
                      </Art>
                    </>
                  )}
                  {l.pies.slice(0, 4).map((p, j) => (
                    <Art key={j} ref={ref(`drop:${i}:${j}`)} z={33} className="pie-moves">
                      <g transform="translate(0 24)">
                        <Pie kind={p.kind} />
                      </g>
                    </Art>
                  ))}
                </div>
              );
            })}
          </>
        )}

        <div ref={ref("night")} className="pie-night" style={{ opacity: 0 }} />
        {view.last && !over && plan.spots.filter((s) => !away(s.id)).map(({ id, x, k }) => {
          const look = parts[id].look === "easy" ? "wide" : parts[id].look;
          return (
            <div key={id}>
              <Art ref={ref(`dark:${id}`)} z={41} className="pie-moves" style={{ opacity: 0 }}>
                <g transform={`translate(${faceOf(face(id)).x} ${faceOf(face(id)).y})`}>
                  <JustEyes index={face(id)} look={look} lively={!calm} />
                </g>
              </Art>
              <Art ref={ref(`low:${id}`)} z={41} x={x} y={plan.hem - 6 * k} k={k * 0.72} style={{ opacity: 0 }}>
                <JustEyes index={face(id)} look="wide" lively={false} />
              </Art>
            </div>
          );
        })}
        {mode === "look" && <Above plan={plan} look={view.look ?? {}} me={me.id} dark={view.last} />}
      </div>
      {faces.map((c) => (
        <div key={c.key} ref={ref(c.key)} className="pie-face pie-moves">
          <div>
            <Avatar index={face(c.id)} mood="sly" ring="#fff6e4" style={{ fontSize: `${(wide * 0.74) / 16 / 1.8}rem` }} />
            <b>+{c.points}</b>
          </div>
        </div>
      ))}
      {children}
    </div>
  );
}

/** Painted again only when something about them has changed: with eight at the table it is a lot to paint in the middle of a show. */
const Somebody = memo(function Somebody({ index, look, arms, cream, frozen, shut, tins, first, lively }: Omit<Part, "wear"> & Wear & { index: number; first?: boolean; lively: boolean }) {
  return <Person index={index} look={look} arms={arms} wear={{ cream, frozen }} shut={shut} lively={lively} hat={tins ? <Tins n={tins} /> : undefined} badge={first ? <Rosette /> : undefined} />;
});

/** What is in front of somebody on the table, and the little that is left of them when they are under it. */
const Bench = memo(function Bench({ spot, plan, index, bag, hands, hem, look }: { spot: Spot; plan: Plan; index: number; bag: (el: SVGElement | null) => void; hands: (el: SVGElement | null) => void; hem: (el: SVGElement | null) => void; look: Look }) {
  const grip = handsOf(index);
  const k = spot.k;
  return (
    <>
      <Art ref={bag} z={spot.back ? 13 : 27} className="pie-moves">
        <Peanuts />
      </Art>
      <Art ref={hands} z={spot.back ? 13 : 26} x={spot.x} y={spot.y} k={k} style={{ visibility: "hidden" }}>
        <g transform={`translate(${grip.l * 0.8} 2)`}>
          <Grip side={-1} />
        </g>
        <g transform={`translate(${grip.r * 0.8} 2)`}>
          <Grip side={1} />
        </g>
      </Art>
      <Art ref={hem} z={25} x={spot.x} y={plan.hem} k={k} style={{ visibility: "hidden" }}>
        <Lump high={Math.min(130, (plan.hem - plan.table - 44) / k)}>
          <g transform="scale(0.72)">
            <JustEyes index={index} look={look} lively={false} />
          </g>
        </Lump>
      </Art>
    </>
  );
});

/** Has answered. */
const Check = memo(function Check() {
  return (
    <svg className="pie-check" viewBox="0 0 20 20" aria-label="Has answered">
      <circle cx="10" cy="10" r="8.6" fill="#34e8ad" stroke="#22143f" strokeWidth="2.4" />
      <path d="M5.8 10.4l3 3l5.4 -6.4" fill="none" stroke="#22143f" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
});

/** A folded card: whose place this is, and their points. */
function Card({ plan, spot, i, table, me, score, won, there, away }: { plan: Plan; spot: Spot; i: number; table: TableView; me: PlayerId; score: number; /** This round's points, once they are paid. */ won: number | null; there: boolean; away: boolean }) {
  const crowd = plan.n > 4;
  const { x, y, wide, high } = plan.cards[i];
  const { name } = table.who(spot.id);
  const text = crowd || ems(name) * 13 > wide - 9 ? shortName(name, table.seats.map((s) => s.name)) : name;
  const points = String(score + (won ?? 0));
  const room = wide - 8 - (crowd ? ems(away ? "Away" : points) * 14.5 + 3 : 0);
  return (
    <div className="pie-card" data-me={spot.id === me ? "" : undefined} data-crowd={crowd ? "" : undefined} data-away={away ? "" : undefined} data-paid={won ? "" : undefined} style={{ width: u(wide), height: u(high), transform: at(x - wide / 2, y) }}>
      <span className="pie-card-name" style={{ fontSize: `${Math.max(crowd ? 0.78 : 0.8125, Math.min(crowd ? 0.9 : 0.98, room / ems(text) / 16)).toFixed(3)}rem` }}>
        {text}
      </span>
      <b>{away ? "Away" : won ? <CountUp from={score} to={score + won} seconds={0.7} calm={table.calm} /> : score}</b>
      {there && !crowd && <Check />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Under the thumb                                                      */
/* ------------------------------------------------------------------ */

/** The rafters, with a pie over everybody but me. Nothing moves here except what is about to fall. */
function Above({ plan, look, me, dark }: { plan: Plan; look: Readonly<Record<PlayerId, readonly Seen[]>>; me: PlayerId; dark: boolean }) {
  /** Not over the edge of the phone, wherever the head is that it is for. */
  const inside = (x: number, half: number) => Math.min(WIDE - 4 - half, Math.max(4 + half, x));
  const mine = plan.spots.find((s) => s.id === me);
  const now = Object.values(look).some((pies) => pies.some((p) => p.left === 0));
  const next = plan.spots
    .flatMap((s) => (look[s.id]?.length ? [{ x: s.x, left: look[s.id][0].left }] : []))
    .sort((a, b) => a.left - b.left)[0];
  const w = Math.min(plan.pitch * 0.98, 122);
  const d = Math.min(w * 0.58, 66);
  const hang = BEAM + BULB - 1 - d;
  const owl = Math.min(0.95, Math.max(0.62, w / 100));
  return (
    <>
      {dark && (
        <Art z={42}>
          <path d={`M150 ${plan.look.crown + 60}L-60 ${plan.rafters[3].y - 70}H450L240 ${plan.look.crown + 60}z`} fill="#ffe9a8" opacity="0.2" />
          <path d={`M172 ${plan.look.crown + 60}L30 ${plan.rafters[3].y - 70}H360L218 ${plan.look.crown + 60}z`} fill="#ffe9a8" opacity="0.2" />
        </Art>
      )}
      {plan.spots.map((spot) =>
        plan.rafters.map(({ y, k }, left) => {
          const pies = look[spot.id] ?? [];
          const pile = pies.filter((p) => p.left === left);
          if (!pile.length) return null;
          const drawn = pile.slice(0, 4);
          // Like plates, and as far apart as whatever waits above them allows.
          const above = plan.rafters.find((_, i) => i > left && pies.some((p) => p.left === i))?.y ?? -plan.look.loft + 14;
          const step = Math.min(27 * k, (y - above - 62 * k) / Math.max(1, drawn.length - 1));
          const half = 54 * k;
          const x = inside(spot.x, half);
          /** "yours" goes to the left, unless the phone ends there or the owl sits there. Numbers go to the other side. */
          const side = x < half + 40 || (mine && x > mine.x && x - mine.x < half + 60) ? 1 : -1;
          return (
            <div key={`${spot.id}:${left}`}>
              {drawn.map((p, j) => (
                <Art key={j} z={44 + j} x={x + (j % 2 ? 2.5 : j ? -2.5 : 0) * k} y={y + 1 - j * step} k={k}>
                  <g className="pie-heavy" data-now={left === 0 ? "" : undefined} data-still={now && left > 0 ? "" : undefined} style={{ animationDelay: `${-(spot.x % 7) / 3 - j * 0.12}s` }}>
                    <Pie kind={p.kind} />
                    {j === drawn.length - 1 && <Patience kind={p.kind} awake={left === 0} />}
                  </g>
                </Art>
              ))}
              {pile.some((p) => p.mine) && (
                <span className="pie-yours" style={{ transform: at(x + side * half, y - 30 * k, ` translate(${side < 0 ? "-80%" : "-20%"}, -50%)`) }}>yours</span>
              )}
              <span className="pie-left" data-now={left === 0 ? "" : undefined} style={{ transform: left === 0 ? at(x, y + 11, " translate(-50%, -50%)") : at(x - side * half * 0.7, y - 1, " translate(-50%, -50%)") }}>
                {leftLabel(left)}
              </span>
              {pile.length > drawn.length && (
                <span className="pie-many" style={{ transform: at(x - side * 42 * k, y - 26 * k, " translate(-50%, -50%)") }}>x{pile.length}</span>
              )}
            </div>
          );
        }),
      )}
      {mine && (
        <>
          <Art z={48} x={inside(mine.x, w / 2)} y={hang}>
            <Shade w={w} d={d} />
          </Art>
          <Art z={49} x={inside(mine.x, w / 2)} y={hang + 3} k={owl}>
            <Owl to={next ? Math.max(-1, Math.min(1, (next.x - mine.x) / 130)) || 0.2 : null} />
          </Art>
        </>
      )}
    </>
  );
}

