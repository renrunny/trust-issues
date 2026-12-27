"use client";

/**
 * The same hedge, the same glove, and this time it has an arm, a face and a
 * name. One piece of tape after another, and then whoever has clean hands.
 */

import { useCallback, useMemo, useRef, type CSSProperties } from "react";
import { Glove } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { Character, cue, ems, type Mood } from "@/hub/kit";
import { easeBack, easeInOut, easeOut, fx, limbColour, lerp, pluck, Puppet, ramp, Say, shoulder, useBeats } from "@/party";
import { names } from "@/party/rules";
import { replayTimes, type Trick } from "./engine";
import { bubbleOver, EDGE, FLOOR, HIDE, lineup, paperOf, PROMISE, SIZE, VICTIM } from "./lineup";
import { thud } from "./noise";
import { Cloud, Cover, Finger, Reach, setTrap, TrapArt, type Caught, type TrapParts } from "./props";
import { easeIn, Prop, puffAt } from "./race";
import { Racer } from "./racer";
import type { Clip as Tape, View } from "./rules";
import { move, put, ticking, useDrawing } from "./scene";
import { AHEAD, PUNCH, PUNCH_SECONDS, punchAfter, TAPE, tapeAt, type Stage } from "./track";
import { CloseUp } from "./world";

/* ------------------------------------------------------------------ */
/* One piece of tape                                                   */
/* ------------------------------------------------------------------ */

/** When the rest of the fall looks different, in seconds after it began, and what it sounds like. */
export const HITS: Record<Trick, readonly { at: number; play(): void }[]> = {
  banana: [
    { at: 0, play: () => fx.boing(0, 0.22) },
    { at: 0.78, play: () => fx.slap(0, 0.5) },
  ],
  nap: [
    { at: 0, play: () => fx.whoosh(0, 0.5, 0.12) },
    // Out like a light: a new face, and not a sound.
    { at: 0.4, play: () => {} },
    { at: 0.85, play: () => fx.thud(0, 0.3) },
  ],
  wrong: [
    { at: 0, play: () => fx.creak(0, 0.3, 0.12) },
    { at: 0.55, play: () => fx.whoosh(0, 0.4, 0.2) },
  ],
};
/** Calm mode: half the time one still picture takes to make room for the next. */
const DIP = 0.2;

export function Clip({ clip, i, view, stage, table }: { clip: Tape; i: number; view: View; stage: Stage; table: TableView }) {
  const { calm } = table;
  const clips = view.replay!.clips;
  const { clips: starts, names: reveals, signs } = replayTimes(clips.length);
  const named = reveals[i];
  /** The sign with the name comes this long after the face. */
  const wait = signs[i] - named;
  const owners = view.backers![clip.runner];
  const racer = view.field.find((r) => r.id === clip.runner)!;
  const lane = stage.lanes[clip.runner];
  const cast = useMemo(() => lineup(clip, owners), [clip, owners]);
  const several = clip.culprits.length > 1;
  const face = (id: PlayerId) => table.who(id).avatar;

  // 0 behind the hedge, 1 caught, 2 heads have met, 3 with a name, 4 once everybody has understood.
  const n = useBeats(
    table,
    [named, named + 0.2, signs[i], named + 1.1],
    (beat) => {
      if (beat === 0) {
        fx.pop();
        cue("reveal");
        fx.whoosh(0, 0.25, 0.18);
      }
      if (beat === 1 && several) fx.knock(0, 0.6);
      if (beat === 2) fx.thud(0, 0.4);
    },
    `${table.step}:${i}`,
  );
  const caught = n > 0;
  // On tiptoe out of the hedge, exactly as in the race and an octave lower: the ear knows it first.
  useBeats(table, [starts[i] + 0.02, starts[i] + 0.38], (beat) => pluck(beat ? 43 : 40, 0, 0.2), `${table.step}:${i}:toes`);

  // And then the tape goes on to the end of the fall. In calm mode that is one picture more.
  const after = punchAfter(clips.length);
  const hits = HITS[clip.trick];
  const hit = useBeats(
    table,
    after === null ? [] : calm ? [named + after + DIP] : hits.map((h) => named + after + (PUNCH_SECONDS * (h.at - TAPE.to)) / (PUNCH[clip.trick] - TAPE.to)),
    (beat) => {
      if (!calm) hits[beat].play();
    },
    `${table.step}:${i}:hit`,
  );
  const fell = stage.times.at(clip.at);
  const look = stage.look(clip.runner, !hit ? fell - 0.3 : fell + 0.001 + (calm ? PUNCH[clip.trick] : hits[hit - 1].at));

  const all = useRef<HTMLDivElement>(null);
  const victim = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const spin = useRef<HTMLDivElement>(null);
  const trapped = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const sign = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const dust = useRef<(HTMLDivElement | null)[]>([]);
  const who = useRef<Record<string, HTMLDivElement | null>>({});
  const parts = useRef<TrapParts>({});
  const landed = useRef(-9);

  /** The first one's shoulder, seen from the hideout. */
  const arm = useMemo((): Caught => {
    const c = cast.culprits[0];
    const s = shoulder(face(c.id), "l");
    const k = c.size / SIZE;
    return { x: 100 + ((c.x - HIDE) * 200) / SIZE + (s.x - 100) * k, y: 222 - (222 - s.y) * k, limb: limbColour(face(c.id)) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cast]);

  const trap = stage.traps.find((t) => t.plot?.runner === clip.runner)!;
  const spot = trap.x - AHEAD * lane.size;
  const draw = useCallback(
    (t: number) => {
      const u = t - named;
      const at = tapeAt(stage.times, clips, calm ? (after !== null && u > after + DIP ? named + after + PUNCH_SECONDS : Math.min(t, named)) : t);
      /** Seconds after the fall, on the tape. */
      const f = at - fell;
      const p = stage.place(clip.runner, clip.trick === "wrong" ? Math.min(at, fell + 0.5) : at, calm);
      const k = SIZE / lane.size;
      const hops = stage.landings(clip.runner, at);
      if (!calm && hops === landed.current + 1) thud(0.24);
      landed.current = hops;
      const slid = calm ? 1 : easeInOut(ramp(u, -TAPE.hush, -TAPE.hush + 0.4));
      put(all.current, "transform", move(-44 * (1 - slid), 0));
      // The pillow has to be seen, so whoever is about to get it stops a little earlier, and has to take one more step to lie down.
      const short = clip.trick === "nap" ? 46 * (1 - easeInOut(ramp(f, 0, 0.4))) : 0;
      // The sign says that way, so that way it is, in three hops.
      const off = clip.trick === "wrong" ? ramp(f, 0.55, PUNCH.wrong) : 0;
      const hop = calm ? 0 : (off * 3) % 1;
      put(victim.current, "transform", move(VICTIM - short - 460 * off + (calm ? (f > 0 ? 0 : -30) : (p.x - spot) * k), FLOOR));
      if (calm && after !== null) put(victim.current, "opacity", Math.min(1, Math.abs(u - after - DIP) / DIP).toFixed(2));
      const lift = p.lift * k + Math.sin(hop * Math.PI) * SIZE * 0.2;
      put(body.current, "transform", `translateY(${(-(lift + p.flat * SIZE) / 16).toFixed(3)}rem) rotate(${(p.turn - (off > 0 && !calm ? 8 : 0)).toFixed(2)}deg) scale(${(p.wide * (off > 0 ? -1 : 1)).toFixed(3)},${p.tall.toFixed(3)})`);
      put(spin.current, "transform", `rotate(${p.spin.toFixed(1)}deg)`);
      setTrap(parts.current, clip.trick, f, calm, u >= 0 ? arm : undefined);
      put(trapped.current, "z-index", clip.trick === "nap" && f < 0.34 ? "32" : "20");
      // Nobody breathes, and whoever is in there looks straight at the room.
      const guilty = u > -0.45 && u < 0;
      put(parts.current.pupils, "at", guilty ? "translate(4 -1)" : "translate(0 0)");
      if (guilty && !calm) put(parts.current.lids, "at", `scale(1 ${(1 - Math.sin(ramp(u, -0.28, -0.1) * Math.PI)).toFixed(2)})`);

      // It gives a shiver, and over it goes, like the scenery it is.
      const over = calm ? (u >= 0 ? 1 : 0) : easeIn(ramp(u, 0, 0.17));
      const shiver = calm || u < -0.34 || u > 0 ? 0 : Math.sin(u * 70) * 1.6;
      put(cover.current, "transform", `rotate(${shiver.toFixed(2)}deg) scale(1,${(1 - 0.97 * over).toFixed(3)})`);
      put(cover.current, "opacity", calm ? (1 - over).toFixed(2) : u > 0.3 ? "0" : "1");
      put(light.current, "opacity", ramp(u, 0, calm ? 0.4 : 0.1).toFixed(2));
      dust.current.forEach((el, j) => {
        const d = calm ? 0 : ramp(u, 0.13, 0.7);
        put(el, "display", d > 0 && d < 1 ? "block" : "none");
        if (d > 0 && d < 1) {
          put(el, "transform", move(HIDE + (j ? 1 : -1) * (70 + 70 * d), FLOOR + 6, ` scale(${puffAt(d).toFixed(2)})`));
        }
      });

      cast.culprits.forEach((c, j) => {
        const el = who.current[c.id];
        put(el, "display", u >= 0 ? "block" : "none");
        if (u < 0) return;
        const up = calm ? 1 : 0.62 + 0.38 * easeBack(ramp(u, 0, 0.26));
        // Heads together, with a bang, and apart again.
        const lean = several && !calm ? (j % 2 ? -1 : 1) * (j < 2 ? 13 : 7) * (1 - 0.75 * easeInOut(ramp(u, 0.2, 0.55))) : 0;
        put(el, "transform", `rotate(${lean.toFixed(1)}deg) scale(1,${up.toFixed(3)})`);
        if (calm) put(el, "opacity", ramp(u, 0, 0.4).toFixed(2));
      });
      put(sign.current, "display", u >= wait ? "block" : "none");
      put(sign.current, "transform", move(signX, SIGN_Y - (calm ? 0 : 34 * (1 - easeBack(ramp(u, wait, wait + 0.3))))));
      if (calm) put(sign.current, "opacity", ramp(u, wait, wait + 0.4).toFixed(2));

      // A promise only holds until the tape says otherwise.
      if (bubble.current && promised && says) {
        const g = Math.max(0, u - 0.25);
        const top = FLOOR - promised.size * 1.16;
        const y = calm ? top : Math.min(FLOOR + 6, top + 1500 * g * g);
        put(bubble.current, "transform", move(says.x, y, ` rotate(${calm ? 0 : Math.min(16, g * 60).toFixed(1)}deg)`));
        put(bubble.current, "opacity", (1 - ramp(g, calm ? 0 : 0.9, calm ? 0.3 : 1.3)).toFixed(2));
      }
      for (const a of cast.accused) {
        if (!a.right) continue;
        // Gone from there, caught over here. The sign needs a moment to notice.
        put(who.current[`accused:${a.id}`], "display", u >= 0 ? "none" : "block");
        const el = who.current[`paper:${a.id}`];
        put(el, "display", u >= 0 ? "block" : "none");
        const up = calm ? 0 : easeOut(ramp(u, 0, 0.12));
        const down = calm ? 1 : easeIn(ramp(u, 0.15, 0.5));
        put(el, "transform", `translateY(${((lerp(-0.16 * up, 0.07, down) * a.size) / 16).toFixed(3)}rem) rotate(${(-8 * down).toFixed(1)}deg)`);
      }
      for (const o of cast.owners) {
        const nods = !calm && nodding.includes(o.id) && u > 0.9 && u < 2.1;
        put(who.current[`owner:${o.id}`], "transform", nods ? `rotate(${(-5 * Math.abs(Math.sin((u - 0.9) * 5.2))).toFixed(1)}deg)` : "none");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stage, clip, clips, named, wait, calm, cast, arm, spot, trap, lane, several],
  );
  useDrawing(table, draw);

  const label = names(clip.culprits, table.seats);
  const across = clip.culprits.length === 1 ? 34 : 42;
  const size = Math.max(2, Math.min(4, (across - 2.4) / (ems(label) * 1.02)));
  const middle = cast.culprits.reduce((sum, c) => sum + c.x, 0) / cast.culprits.length;
  const half = (Math.min(across, ems(label) * size * 1.02 + 2.4) * 16) / 2;
  const signX = Math.max(40 + half, Math.min(EDGE - half, middle));
  const promised = clip.promise && cast.owners.find((o) => o.id === clip.promise!.to);
  const says = promised && bubbleOver(clip.promise!.line, promised);
  const nodding = clip.blames.filter((b) => clip.culprits.includes(b.who)).map((b) => b.by);
  const blamer = (id: PlayerId) => !clip.promise && clip.blames.some((b) => b.by === id && cast.accused.some((a) => a.id === b.who));

  const ownerMood = (id: PlayerId): { mood: Mood; left: boolean } => {
    if (n < 1) return blamer(id) ? { mood: "point", left: false } : promised?.id === id ? { mood: "happy", left: true } : { mood: "think", left: true };
    if (nodding.includes(id)) return { mood: "sly", left: true };
    return { mood: n < 4 ? "shock" : several ? "deadpan" : "point", left: true };
  };

  return (
    <div ref={all} className="fix-layer" data-fades={calm ? "" : undefined} style={{ willChange: "transform" }}>
      <CloseUp course={view.course} />
      <div ref={light} className="fix-layer" style={{ zIndex: 2, opacity: 0 }}>
        <svg viewBox="0 0 1216 528" className="party-paint" aria-hidden>
          <path fillRule="evenodd" d={`M-4 -4H1220V528H-4zM${middle - 66} -4L${middle - 215 - cast.culprits.length * 30} ${FLOOR + 2}a${215 + cast.culprits.length * 30} 34 0 0 0 ${430 + cast.culprits.length * 60} 0L${middle + 66} -4z`} fill="#150f33" fillOpacity="0.62" />
        </svg>
      </div>

      <div ref={victim} className="party-at" style={{ zIndex: 30, fontSize: `${SIZE / 16}rem` }}>
        <div className="fix-shade" />
        <div ref={body} className="fix-body">
          <div ref={spin}>
            <Racer cast={racer.cast} mood={look.mood} pose={look.pose} favorite={racer.id === view.favorite} champion={racer.champion} />
          </div>
        </div>
        {look.zzz && (
          <span className="fix-zzz" aria-hidden>
            zzz
          </span>
        )}
      </div>

      {cast.culprits.map((c, j) => (
        <div key={c.id} className="party-at" style={{ transform: move(c.x, FLOOR), zIndex: 12 - j, fontSize: `${c.size / 16}rem` }}>
          <div ref={(el) => void (who.current[c.id] = el)} className="fix-body" style={{ display: "none" }}>
            <Puppet index={face(c.id)} mood="shock" shadow l="none" r={several && j === 0 ? "none" : j ? "hip" : { x: shoulder(face(c.id), "r").x + 34, y: shoulder(face(c.id), "r").y - 40, bend: 14 }}>
              {several && <Finger cast={face(c.id)} side={j ? "l" : "r"} />}
            </Puppet>
          </div>
        </div>
      ))}
      <div ref={trapped} className="party-at" style={{ transform: move(HIDE, FLOOR), zIndex: 20, fontSize: `${SIZE / 16}rem` }}>
        <div className="fix-body">
          <TrapArt flat hideout={clip.hideout} trick={clip.trick} parts={(part, el) => void (parts.current[part] = el)} />
        </div>
      </div>
      <div className="party-at" style={{ transform: move(HIDE, FLOOR), zIndex: 33, fontSize: `${SIZE / 16}rem` }}>
        <div ref={cover} className="fix-body">
          <Cover hideout={clip.hideout} parts={(part, el) => void (parts.current[part] = el)} />
        </div>
      </div>
      {[0, 1].map((j) => (
        <Prop key={j} z={34} ref={(el) => void (dust.current[j] = el)}>
          <Cloud dark={view.course.id === "mud"} />
        </Prop>
      ))}

      {cast.owners.map((o) => {
        const { mood, left } = ownerMood(o.id);
        return (
          <div key={o.id} className="party-at" style={{ transform: move(o.x, FLOOR), zIndex: 16, fontSize: `${o.size / 16}rem` }}>
            <div className="fix-watcher">
              <div ref={(el) => void (who.current[`owner:${o.id}`] = el)} style={{ transformOrigin: "50% 100%" }}>
                <Character index={face(o.id)} mood={mood} flip={left} still={calm} style={{ display: "block" }} />
              </div>
            </div>
          </div>
        );
      })}
      {cast.accused.map((a) => (
        <div key={a.id} className="party-at" style={{ transform: move(a.x, FLOOR), zIndex: 15, fontSize: `${a.size / 16}rem` }}>
          <div ref={(el) => void (who.current[`accused:${a.id}`] = el)} className="fix-body">
            <WhoMe index={face(a.id)} size={a.size} folded={caught && !a.right} still={calm} />
          </div>
          {a.right && (
            <div ref={(el) => void (who.current[`paper:${a.id}`] = el)} className="fix-body" style={{ display: "none" }}>
              <svg viewBox="0 0 200 228" aria-hidden className="block" style={{ width: "1em", height: "1.14em", overflow: "visible" }}>
                <Paper size={a.size} />
              </svg>
            </div>
          )}
        </div>
      ))}
      {says && (
        /* It falls behind them, or nobody sees their faces. */
        <div ref={bubble} className="party-at" style={{ zIndex: caught ? 13 : 40 }}>
          <div className="fix-over" style={{ "--tail": `${says.tail / 16}rem` } as CSSProperties}>
            <Say size={PROMISE}>{clip.promise!.line}</Say>
          </div>
        </div>
      )}
      <div ref={sign} className="party-at" style={{ zIndex: 50, display: "none" }}>
        <div className="fix-name" style={{ maxWidth: `${across}rem`, fontSize: `${size.toFixed(2)}rem` } as CSSProperties} data-testid="culprit">
          {label}
        </div>
      </div>
    </div>
  );
}

const SIGN_Y = 118;

/** What people hold up when they are pointed at. Its type is the same size on screen, whoever holds it, unless a phone wants it `wide`. */
function Paper({ size, wide }: { size: number; wide?: number }) {
  const w = ((wide ?? paperOf(size)) * 100) / size;
  const type = ((wide ? wide * 0.163 : 22.6) * 200) / size;
  return (
    <g>
      <path d={`M${101 - w} 142L${101 + w} 146L${97 + w} 208L${105 - w} 204z`} fill="#fffdf6" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <text x="101" y={171 + type * 0.34} textAnchor="middle" className="fix-print" style={{ fontSize: `${type.toFixed(1)}px` }}>
        WHO, ME?
      </text>
    </g>
  );
}

/** Somebody who was pointed at. */
export function WhoMe({ index, size, wide, folded, still }: { index: number; size: number; /** The sign, if it isn't the TV's. */ wide?: number; /** Cleared, and offended. */ folded: boolean; still: boolean }) {
  const [l, r] = [shoulder(index, "l"), shoulder(index, "r")];
  const w = ((wide ?? paperOf(size)) * 100) / size;
  return (
    <Puppet index={index} mood={folded ? "deadpan" : "shock"} l="none" r="none" shadow still={still} flip={folded}>
      <Reach cast={index} side="l" {...(folded ? { x: 126, y: l.y + 30 } : { x: 122 - w, y: 178, bend: -26 })} />
      <Reach cast={index} side="r" {...(folded ? { x: 74, y: r.y + 24 } : { x: 80 + w, y: 181, bend: 26 })} />
      {/* The arms end behind the paper, and two hands hold it, so that nothing covers what it says. */}
      {!folded && (
        <>
          <Paper size={size} wide={wide} />
          <Glove x={100 - w} y={196} turn={150} />
          <Glove x={102 + w} y={199} turn={-150} flip />
        </>
      )}
    </Puppet>
  );
}

/* ------------------------------------------------------------------ */
/* Clean hands                                                         */
/* ------------------------------------------------------------------ */

export function Coda({ view, table }: { view: View; table: TableView }) {
  const { clean, clips } = view.replay!;
  const { calm } = table;
  const from = replayTimes(clips.length).coda;
  useBeats(table, [from + 0.7], () => fx.ding(0, 0.12), `${table.step}:coda`);
  const n = clean.length || Math.min(4, table.seats.length);
  const alone = !clips.length && !clean.length;
  const size = n <= 2 ? 226 : n <= 4 ? 200 : n <= 6 ? 160 : 112;
  const gap = Math.min(size * 1.18, 1100 / n);
  const strings = useRef<(HTMLDivElement | null)[]>([]);
  const parts = useRef<TrapParts>({});
  useDrawing(table, (t) => {
    const u = t - from;
    strings.current.forEach((el, i) => {
      // With nobody under it, it goes back up where it came from.
      const back = clean.length || calm ? 0 : easeIn(ramp(u, 2.5 + i * 0.1, 2.95 + i * 0.1));
      const down = calm ? 1 : easeBack(ramp(u, 0.25 + i * 0.09, 0.95 + i * 0.09)) - back;
      const swing = calm ? 0 : Math.sin(u * 2.4 + i) * (clean.length ? 2.5 : 7) * ramp(u, 0.3, 0.9);
      put(el, "transform", move((i - (n - 1) / 2) * gap + 608 + size * 0.07, -5, ` translateY(${((down - 1) * 22).toFixed(3)}rem) rotate(${swing.toFixed(2)}deg)`));
    });
    // It has nothing to hide, and hides anyway.
    const open = !clips.length && !calm ? Math.max(0, Math.sin(ticking() * 1.1)) ** 0.2 * (Math.sin(ticking() * 1.1) > 0 ? 1 : 0) : 0;
    put(parts.current.lids, "display", open > 0.02 ? "block" : "none");
    put(parts.current.lids, "at", `scale(1 ${open.toFixed(2)})`);
  });
  return (
    <div className="fix-layer" data-fades={calm ? "" : undefined}>
      <CloseUp course={view.course} />
      {!clips.length && (
        <div className="party-at" style={{ transform: move(alone ? 608 : 1138, alone ? FLOOR : 392), fontSize: `${(alone ? 250 : 160) / 16}rem`, zIndex: 3 }}>
          <div className="fix-body">
            <Cover hideout="hedge" parts={(part, el) => void (parts.current[part] = el)} />
          </div>
        </div>
      )}
      {clean.map((id, i) => {
        const { avatar } = table.who(id);
        const [l, r] = [shoulder(avatar, "l"), shoulder(avatar, "r")];
        return (
          <div key={id} className="party-at" style={{ transform: move((i - (n - 1) / 2) * gap + 608, FLOOR), fontSize: `${size / 16}rem`, zIndex: 10 }}>
            <div className="fix-body">
              <Puppet index={avatar} mood={i % 2 ? "sly" : "happy"} shadow still={calm} l={{ x: l.x - 24, y: l.y - 34, bend: -20 }} r={{ x: r.x + 24, y: r.y - 34, bend: 20 }}>
                {/* You could eat off them. */}
                <path d={`M${l.x - 52} ${l.y - 62}l-9 -9M${l.x - 26} ${l.y - 74}v-13M${l.x - 58} ${l.y - 38}h-13M${r.x + 52} ${r.y - 62}l9 -9M${r.x + 26} ${r.y - 74}v-13M${r.x + 58} ${r.y - 38}h13`} stroke="#fff6dd" strokeWidth="6" strokeLinecap="round" />
              </Puppet>
            </div>
          </div>
        );
      })}
      {/* They come down from the frame, not from the hub's title. */}
      <div className="fix-layer" style={{ zIndex: 14, overflow: "hidden" }}>
        {!alone &&
          Array.from({ length: n }, (_, i) => {
            const top = clean.length ? FLOOR - size * 1.2 : 250;
            const k = size / 200;
            return (
              <div key={i} ref={(el) => void (strings.current[i] = el)} className="party-at">
                <svg viewBox="0 0 16 16" className="fix-prop" aria-hidden>
                  <path d={`M0 -60V${top - 14 * k}`} stroke={INK} strokeWidth="3.5" />
                  <g transform={`translate(0 ${top}) scale(${k})`}>
                    <path d="M-48 0a48 17 0 1 0 96 0a48 17 0 1 0 -96 0zM-29 0a29 7.5 0 1 1 58 0a29 7.5 0 1 1 -58 0z" fillRule="evenodd" fill="#f2d14b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
                  </g>
                </svg>
              </div>
            );
          })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What makes it a tape                                                */
/* ------------------------------------------------------------------ */

/** A cream edge all around, a word in the corner, and stripes while it is rewinding. */
export function TapeFrame({ rewinding, calm }: { rewinding: boolean; calm: boolean }) {
  return (
    <div className="fix-tape">
      {rewinding && !calm && (
        <>
          <i />
          <i />
        </>
      )}
      <b>
        <svg viewBox="0 0 34 20" aria-hidden>
          {rewinding ? <path d="M16 1V19L1 10zM33 1V19L18 10z" fill={INK} /> : <circle cx="17" cy="10" r="8" fill="#e2503f" />}
        </svg>
        REPLAY
      </b>
    </div>
  );
}
