"use client";

/**
 * The replay, on every phone in the row at the same moment. The race runs
 * backwards; then, one piece of tape after another: the trap, a hush, the hedge
 * falls over, the camera jumps in on whoever stands there, and a sign with
 * their name points to the stool they are sitting on. Then the fall, for fun.
 */

import { useCallback, useMemo, useRef } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { Character, cue, ems, type Mood } from "@/hub/kit";
import { easeBack, easeInOut, easeOut, fx, hiss, limbColour, lerp, PocketScene, pluck, Puppet, ramp, Say, shoulder, useBeats } from "@/party";
import type { Props } from "./Pocket";
import { replayTimes } from "./engine";
import { thud } from "./noise";
import { cells, directPhone, tapeStage, W, type PhoneStage } from "./pocket-stage";
import { PhoneRace } from "./pocket-track";
import { called, Heading, Pointer, sizeFor, Speech, spoken, Wood } from "./pocket-words";
import { PhoneDirt, PhoneSky } from "./pocket-world";
import { Cloud, Cover, Finger, setTrap, TrapArt, type Caught, type TrapParts } from "./props";
import { easeIn, Prop, puffAt } from "./race";
import { Racer } from "./racer";
import { HITS, TapeFrame, WhoMe } from "./replay";
import type { Clip as Tape, View } from "./rules";
import { move, put, ticking, useDrawing } from "./scene";
import { AHEAD, PUNCH, PUNCH_SECONDS, punchAfter, TAPE, tapeAt } from "./track";

/** Tape, going the other way. */
const rewind = () => {
  fx.fall(0, 1.7, 0.07);
  hiss({ len: 1.9, f: 3200, to: 1100, gain: 0.08, attack: 0.2 });
};

export function PocketTape(props: Props) {
  const { run, replay } = props.tv;
  return <PocketScene className="fix-p-scene">{(h) => run && replay && <Picture h={h} run={run} replay={replay} {...props} />}</PocketScene>;
}

function Picture({ h, run, replay, view, table, me }: Props & { h: number; run: NonNullable<View["run"]>; replay: NonNullable<View["replay"]> }) {
  const { calm } = table;
  const { field, course } = view;
  const stage = useMemo(() => directPhone(field.map((r) => r.id), run, course, h), [field, run, course, h]);
  const { clips } = replay;
  const times = useMemo(() => replayTimes(clips.length), [clips.length]);
  const time = useCallback((t: number) => tapeAt(stage.times, clips, t, calm), [stage, clips, calm]);
  const cut = useBeats(table, useMemo(() => [...times.clips, times.coda], [times]), undefined, table.step);
  useBeats(table, calm ? [] : [0.15], rewind, `${table.step}:rewind`);
  return (
    <>
      {cut === 0 ? (
        <>
          <PhoneRace stage={stage} h={h} view={view} run={run} table={table} me={me.id} time={time} line={replay.opening} rewinding />
          <Speech tail text={replay.opening} />
        </>
      ) : cut <= clips.length ? (
        <Clip key={cut} i={cut - 1} clip={clips[cut - 1]} clips={clips} view={view} stage={stage} table={table} me={me.id} h={h} />
      ) : (
        <Coda replay={replay} view={view} table={table} me={me.id} h={h} from={times.coda} />
      )}
      <TapeFrame rewinding={cut === 0} calm={calm} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* One piece of tape                                                   */
/* ------------------------------------------------------------------ */

/** Calm mode: half the time one still picture takes to make room for the next. */
const DIP = 0.2;
/** So long it takes the camera to be there, and back. */
const PUSH = 0.24;
const BACK = 0.5;
/** More scenery than fits on the phone, for when the camera steps back. */
const BLEED = 260;

function Clip({ clip, clips, i, view, stage, table, me, h }: { clip: Tape; clips: readonly Tape[]; i: number; view: View; stage: PhoneStage; table: TableView; me: PlayerId; h: number }) {
  const { calm } = table;
  const { clips: starts, names: reveals, signs, lines } = replayTimes(clips.length);
  const named = reveals[i];
  const wait = signs[i] - named;
  const owners = view.backers![clip.runner];
  const racer = view.field.find((r) => r.id === clip.runner)!;
  const lane = stage.lanes[clip.runner];
  const set = useMemo(() => tapeStage(clip, owners, h), [clip, owners, h]);
  const { size, floor, far, victim: stands, hide, close, rest } = set;
  const several = clip.culprits.length > 1;
  const face = (id: PlayerId) => table.who(id).avatar;
  const after = punchAfter(clips.length);
  /** From here on the camera is on its way back, for the fall. */
  const out = after === null ? Infinity : after - (calm ? 0 : 0.32);

  // 0 behind the hedge, 1 caught, 2 heads have met, 3 with a name, 4 with something said about it.
  const n = useBeats(
    table,
    [named, named + 0.2, signs[i], lines[i]],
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
  useBeats(table, [starts[i] + 0.02, starts[i] + 0.38], (beat) => pluck(beat ? 43 : 40, 0, 0.2), `${table.step}:${i}:toes`);
  const hits = HITS[clip.trick];
  const hit = useBeats(
    table,
    after === null ? [] : calm ? [named + after + DIP] : hits.map((x) => named + after + (PUNCH_SECONDS * (x.at - TAPE.to)) / (PUNCH[clip.trick] - TAPE.to)),
    (beat) => {
      if (!calm) hits[beat].play();
    },
    `${table.step}:${i}:hit`,
  );
  const fell = stage.times.at(clip.at);
  const look = stage.look(clip.runner, !hit ? fell - 0.3 : fell + 0.001 + (calm ? PUNCH[clip.trick] : hits[hit - 1].at));

  const world = useRef<HTMLDivElement>(null);
  const crowd = useRef<HTMLDivElement>(null);
  const victim = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const spin = useRef<HTMLDivElement>(null);
  const trapped = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const boards = useRef<HTMLDivElement>(null);
  const told = useRef<HTMLDivElement>(null);
  const dust = useRef<(HTMLDivElement | null)[]>([]);
  const who = useRef<Record<string, HTMLDivElement | null>>({});
  const parts = useRef<TrapParts>({});
  const landed = useRef(-9);

  /** The first one's shoulder, seen from the hideout. */
  const arm = useMemo((): Caught => {
    const c = set.culprits[0];
    const s = shoulder(face(c.id), "l");
    const k = c.size / size;
    return { x: 100 + ((c.x - hide) * 200) / size + (s.x - 100) * k, y: 222 - (222 - s.y) * k, limb: limbColour(face(c.id)) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set]);

  const trap = stage.traps.find((t) => t.plot?.runner === clip.runner)!;
  const spot = trap.x - AHEAD * lane.size;
  /** How much smaller everything is here than on the TV. */
  const tv = size / 236;
  const draw = useCallback(
    (t: number) => {
      const u = t - named;
      const at = tapeAt(stage.times, clips, calm ? (after !== null && u > after + DIP ? named + after + PUNCH_SECONDS : Math.min(t, named)) : t);
      /** Seconds after the fall, on the tape. */
      const f = at - fell;
      const p = stage.place(clip.runner, clip.trick === "wrong" ? Math.min(at, fell + 0.5) : at, calm);
      const k = size / lane.size;
      const hops = stage.landings(clip.runner, at);
      if (!calm && hops === landed.current + 1) thud(0.24);
      landed.current = hops;

      // From everything to nothing but a face, and back to see how it ended.
      const near = calm ? (u >= 0 ? 1 : 0) : easeOut(ramp(u, 0.03, 0.03 + PUSH));
      const back = calm ? (u >= out + DIP ? 1 : 0) : easeInOut(ramp(u, out, out + BACK));
      const frame = (from: number, there: number, end: number) => lerp(lerp(from, there, near), end, back);
      const slid = calm ? 1 : easeInOut(ramp(u, -TAPE.hush, -TAPE.hush + 0.4));
      // Until the trap is set the camera is a little closer, and goes along with whoever is coming.
      const early = 0.12 * (1 - slid);
      put(world.current, "transform", `${move(frame(-170 * early, close.x, rest.x), frame(-floor * early, close.y, rest.y))} scale(${frame(1 + early, close.k, rest.k).toFixed(3)})`);
      if (calm) put(world.current, "opacity", Math.min(1, u < 0 ? Math.min(1, -u / DIP) : ramp(u, 0, 0.4), after === null ? 1 : Math.abs(u - after - DIP) / DIP).toFixed(2));

      const short = clip.trick === "nap" ? 46 * tv * (1 - easeInOut(ramp(f, 0, 0.4))) : 0;
      const off = clip.trick === "wrong" ? ramp(f, 0.55, PUNCH.wrong) : 0;
      const hop = calm ? 0 : (off * 3) % 1;
      put(victim.current, "transform", move(stands - short - (stands + 160) * off + (calm ? (f > 0 ? 0 : -18) : (p.x - spot) * k), floor));
      const lift = p.lift * k + Math.sin(hop * Math.PI) * size * 0.2;
      put(body.current, "transform", `translateY(${(-(lift + p.flat * size) / 16).toFixed(3)}rem) rotate(${(p.turn - (off > 0 && !calm ? 8 : 0)).toFixed(2)}deg) scale(${(p.wide * (off > 0 ? -1 : 1)).toFixed(3)},${p.tall.toFixed(3)})`);
      put(spin.current, "transform", `rotate(${p.spin.toFixed(1)}deg)`);
      setTrap(parts.current, clip.trick, f, calm, u >= 0 ? arm : undefined);
      put(trapped.current, "z-index", clip.trick === "nap" && f < 0.34 ? "32" : "20");
      // Nobody breathes, and whoever is in there looks straight at the phone.
      const guilty = u > -0.45 && u < 0;
      put(parts.current.pupils, "at", guilty ? "translate(4 -1)" : "translate(0 0)");
      if (guilty && !calm) put(parts.current.lids, "at", `scale(1 ${(1 - Math.sin(ramp(u, -0.28, -0.1) * Math.PI)).toFixed(2)})`);

      const over = calm ? (u >= 0 ? 1 : 0) : easeIn(ramp(u, 0, 0.17));
      const shiver = calm || u < -0.34 || u > 0 ? 0 : Math.sin(u * 70) * 1.6;
      put(cover.current, "transform", `rotate(${shiver.toFixed(2)}deg) scale(1,${(1 - 0.97 * over).toFixed(3)})`);
      put(cover.current, "opacity", calm ? (1 - over).toFixed(2) : u > 0.3 ? "0" : "1");
      // The light stays on them, but not on the fall.
      put(light.current, "opacity", (ramp(u, 0, calm ? 0.01 : 0.1) * (1 - ramp(u, out, out + (calm ? 0.01 : BACK)))).toFixed(2));
      dust.current.forEach((el, j) => {
        const d = calm ? 0 : ramp(u, 0.13, 0.7);
        put(el, "display", d > 0 && d < 1 ? "block" : "none");
        if (d > 0 && d < 1) put(el, "transform", move(hide + (j ? 1 : -1) * (70 + 70 * d) * tv, floor + 4, ` scale(${(puffAt(d) * tv).toFixed(2)})`));
      });

      set.culprits.forEach((c, j) => {
        const el = who.current[c.id];
        put(el, "display", u >= 0 ? "block" : "none");
        if (u < 0) return;
        const up = calm ? 1 : 0.62 + 0.38 * easeBack(ramp(u, 0, 0.26));
        // Heads together, with a bang, and apart again.
        const lean = several && !calm ? (j % 2 ? -1 : 1) * (j < 2 ? 13 : 7) * (1 - 0.75 * easeInOut(ramp(u, 0.2, 0.55))) : 0;
        put(el, "transform", `rotate(${lean.toFixed(1)}deg) scale(1,${up.toFixed(3)})`);
      });
      const drop = calm ? 0 : 120 * (1 - easeBack(ramp(u, wait, wait + 0.24)));
      put(boards.current, "display", u >= wait ? "block" : "none");
      put(boards.current, "transform", move(0, -drop));
      if (calm) put(boards.current, "opacity", ramp(u, wait, wait + 0.35).toFixed(2));

      // Whoever watched from in front gets out of the light, and comes back for the fall.
      const down = calm ? (u >= 0 && u < out + DIP ? 1 : 0) : ramp(u, 0, 0.16) * (1 - easeOut(ramp(u, out + 0.1, out + 0.45)));
      put(crowd.current, "transform", move(0, 190 * down));
      for (const a of set.accused) if (a.right) put(who.current[`accused:${a.id}`], "display", u >= 0 ? "none" : "block");

      // A promise only holds until the tape says otherwise.
      const g = Math.max(0, u);
      put(told.current, "transform", calm ? "none" : move(0, 1700 * g * g, ` rotate(${Math.min(22, g * 70).toFixed(1)}deg)`));
      put(told.current, "opacity", (1 - ramp(g, calm ? 0 : 0.6, calm ? 0.2 : 0.7)).toFixed(2));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stage, clip, clips, named, wait, calm, set, arm, spot, trap, lane, several, out],
  );
  useDrawing(table, draw);

  const nodding = clip.blames.filter((b) => clip.culprits.includes(b.who)).map((b) => b.by);
  const blamer = (id: PlayerId) => !clip.promise && clip.blames.some((b) => b.by === id && set.accused.some((a) => a.id === b.who));
  const ownerMood = (id: PlayerId): Mood => (n < 1 ? (blamer(id) ? "point" : clip.promise?.to === id ? "happy" : "think") : nodding.includes(id) ? "sly" : several ? "deadpan" : "shock");
  const question = `Who tripped ${spoken(table, me, racer.name, owners, false)}?`;
  const middle = set.culprits.reduce((sum, c) => sum + c.x, 0) / set.culprits.length;
  const beam = 70 + Math.min(4, set.culprits.length) * 22;

  return (
    <div className="fix-p-layer fix-p-night" data-fades={calm ? "" : undefined}>
      <div ref={world} className="fix-p-layer" style={{ transformOrigin: "0 0", willChange: "transform" }}>
        <PhoneSky course={view.course} h={h} far={far} bleed={BLEED} />
        <PhoneDirt course={view.course} far={far} near={owners.length ? Math.max(floor + 60, h - 96) : h - 46} h={h} size={1.45} bleed={BLEED} />
        <div ref={light} className="fix-p-layer" style={{ zIndex: 3, opacity: 0 }}>
          <svg viewBox={`0 0 ${W} ${h}`} className="fix-p-light" aria-hidden>
            <path fillRule="evenodd" d={`M-300 -300H${W + 300}V${h + 300}H-300zM${middle - 30} -300L${middle - beam} ${floor}a${beam} ${beam * 0.16} 0 0 0 ${beam * 2} 0L${middle + 30} -300z`} fill="#150f33" fillOpacity="0.66" />
          </svg>
        </div>

        <div ref={victim} className="party-at" style={{ zIndex: 30, fontSize: `${size / 16}rem` }}>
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

        {set.culprits.map((c, j) => (
          <div key={c.id} className="party-at" style={{ transform: move(c.x, c.y), zIndex: c.z, fontSize: `${c.size / 16}rem` }}>
            <div ref={(el) => void (who.current[c.id] = el)} className="fix-body" style={{ display: "none" }}>
              <Puppet index={face(c.id)} mood="shock" shadow l="none" r={several && j === 0 ? "none" : j ? "hip" : { x: shoulder(face(c.id), "r").x + 34, y: shoulder(face(c.id), "r").y - 40, bend: 14 }}>
                {several && <Finger cast={face(c.id)} side={j ? "l" : "r"} />}
              </Puppet>
            </div>
          </div>
        ))}
        <div ref={trapped} className="party-at" style={{ transform: move(hide, floor), zIndex: 20, fontSize: `${size / 16}rem` }}>
          <div className="fix-body">
            <TrapArt flat hideout={clip.hideout} trick={clip.trick} parts={(part, el) => void (parts.current[part] = el)} />
          </div>
        </div>
        <div className="party-at" style={{ transform: move(hide, floor), zIndex: 33, fontSize: `${size / 16}rem` }}>
          <div ref={cover} className="fix-body">
            <Cover hideout={clip.hideout} parts={(part, el) => void (parts.current[part] = el)} />
          </div>
        </div>
        {[0, 1].map((j) => (
          <Prop key={j} z={34} ref={(el) => void (dust.current[j] = el)}>
            <Cloud dark={view.course.id === "mud"} />
          </Prop>
        ))}
      </div>

      <div ref={crowd} className="fix-p-layer" style={{ zIndex: 40 }}>
        {set.owners.map((o) => (
          <div key={o.id} className="party-at" style={{ transform: move(o.x, o.y), zIndex: o.z, fontSize: `${o.size / 16}rem` }}>
            <div className="fix-watcher">
              <Character index={face(o.id)} mood={ownerMood(o.id)} flip={!blamer(o.id) || n > 0 ? o.x < W / 2 : false} still={calm} style={{ display: "block" }} />
            </div>
          </div>
        ))}
        {set.accused.map((a) => (
          <div key={a.id} className="party-at" style={{ transform: move(a.x, a.y - a.size * 0.2), zIndex: a.z, fontSize: `${a.size / 16}rem` }}>
            <div ref={(el) => void (who.current[`accused:${a.id}`] = el)} className="fix-body">
              <WhoMe index={face(a.id)} size={a.size} wide={a.size * 0.98} folded={n > 0 && !a.right} still={calm} />
            </div>
          </div>
        ))}
      </div>

      {clip.promise ? (
        <div ref={told} className="fix-p-told">
          <h1>{clip.promise.to === me ? "You were told" : `${table.who(clip.promise.to).name} was told`}</h1>
          <Say size={sizeFor(clip.promise.line, 300, 2, 1.05, 1.4)}>{clip.promise.line}</Say>
        </div>
      ) : (
        n < 1 && (
          <div className="fix-p-asks">
            <Heading size={sizeFor(question, 350, 2, 1.3, 2)}>{question}</Heading>
          </div>
        )
      )}
      <div ref={boards} className="fix-p-boards" data-many={clip.culprits.length > 3 ? "" : undefined} style={{ display: "none" }}>
        <div>
        {/* In the order they sit, so that the arrows go apart. */}
        {table.seats
          .map((s) => s.id)
          .filter((id) => clip.culprits.includes(id))
          .map((id) => {
            const { name, way } = called(table, me, id, clip.culprits.length > 3);
            const label = id === me ? "YOU" : name;
            const many = clip.culprits.length > 3;
            const type = Math.min(clip.culprits.length === 4 ? 1.7 : many ? 1.35 : clip.culprits.length === 3 ? 1.9 : clip.culprits.length === 2 ? 2.2 : 2.9, (clip.culprits.length === 4 ? 134 : many ? 138 : 290) / 16 / (ems(label) * 1.04));
            return (
              <Pointer key={id} way={way} size={type} testid="culprit">
                {label}
              </Pointer>
            );
          })}
        </div>
      </div>
      {n > 3 && <Speech text={clip.line} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Clean hands                                                         */
/* ------------------------------------------------------------------ */

/** A halo that has found nobody goes home after so many seconds. */
const LEAVES = 2.5;
/** What people look like when a halo goes past them. */
const GUILTY: readonly Mood[] = ["sly", "deadpan", "think"];

function Coda({ replay, view, table, me, h, from }: { replay: NonNullable<View["replay"]>; view: View; table: TableView; me: PlayerId; h: number; from: number }) {
  const { clean, clips } = replay;
  const { calm } = table;
  useBeats(table, [from + 0.7], () => fx.ding(0, 0.12), `${table.step}:coda`);
  /** Nobody did anything, and nobody chose not to: nothing left but a hedge. */
  const alone = !clips.length && !clean.length;
  // Whoever has clean hands gets a halo. If nobody has, one halo comes down, has a look at everybody, and goes home.
  const none = !clean.length;
  const shown = alone ? [] : none ? table.seats.filter((s) => !s.gone).map((s) => s.id) : clean;
  const n = shown.length;
  const gone = useBeats(table, none && !alone ? [from + LEAVES] : [], undefined, `${table.step}:home`) > 0;
  const top = none ? 128 : 104;
  // The lower edge belongs to the label of the tape.
  const spots = cells(Math.max(1, n), top, h - 40, n <= 2 ? Math.max(1, n) : n <= 4 ? 2 : n <= 6 ? 3 : 4);
  const { w, h: tall } = spots[0];
  const size = Math.min(w * (n > 6 ? 1.02 : 0.9), (tall - 34) * 0.78, 210);
  const feet = (i: number) => (n <= 2 ? h - 76 : spots[i].y + tall / 2 - 32);
  const strings = useRef<(HTMLDivElement | null)[]>([]);
  const parts = useRef<TrapParts>({});
  useDrawing(table, (t) => {
    const u = t - from;
    strings.current.forEach((el, i) => {
      const down = calm ? 1 : easeBack(ramp(u, 0.25 + i * 0.09, 0.95 + i * 0.09)) - (none ? easeIn(ramp(u, LEAVES, LEAVES + 0.45)) : 0);
      const swing = calm ? 0 : Math.sin(u * 2.4 + i) * (none ? 4 : 1.2) * ramp(u, 0.3, 0.9);
      // From one end of the row to the other, and nobody is good enough.
      const x = none ? W / 2 + (calm ? 0 : (W / 2 - 70) * Math.sin(ramp(u, 0.7, LEAVES) * Math.PI * 2)) : spots[i].x;
      put(el, "transform", move(x, -5 + (down - 1) * (h * 0.8), ` rotate(${swing.toFixed(2)}deg)`));
    });
    // It has nothing to hide, and hides anyway.
    const beat = Math.sin(ticking() * 1.1);
    const open = calm ? 1 : Math.max(0, beat) ** 0.2 * (beat > 0 ? 1 : 0);
    put(parts.current.lids, "display", open > 0.02 ? "block" : "none");
    put(parts.current.lids, "at", `scale(1 ${open.toFixed(2)})`);
  });
  const far = Math.round(n <= 2 ? h - 170 : feet(0) - size * 0.5);
  return (
    <div className="fix-p-layer" data-fades={calm ? "" : undefined}>
      <PhoneSky course={view.course} h={h} far={far} />
      <PhoneDirt course={view.course} far={far} near={h - 16} h={h} size={1.2} />
      <Speech text={replay.coda} />
      {!clips.length && (
        <div className="party-at" style={{ transform: move(alone ? W / 2 : W - 62, alone ? h - 74 : far + 24), fontSize: `${(alone ? 240 : 104) / 16}rem`, zIndex: 3 }}>
          <div className="fix-body">
            <Cover hideout="hedge" parts={(part, el) => void (parts.current[part] = el)} />
          </div>
        </div>
      )}
      {shown.map((id, i) => {
        const { avatar } = table.who(id);
        const [l, r] = [shoulder(avatar, "l"), shoulder(avatar, "r")];
        return (
          <div key={id} className="contents">
            <div className="party-at" style={{ transform: move(spots[i].x, feet(i)), fontSize: `${size / 16}rem`, zIndex: 10 + Math.round(feet(i) / 10) }}>
              {none ? (
                <div className="fix-watcher">
                  <Character index={avatar} mood={gone ? GUILTY[(i + 1) % 3] : GUILTY[i % 3]} flip={i % 2 === 1} still={calm} />
                </div>
              ) : (
                <div className="fix-body">
                  <Puppet index={avatar} mood={i % 2 ? "sly" : "happy"} shadow still={calm} l={{ x: l.x - 24, y: l.y - 34, bend: -20 }} r={{ x: r.x + 24, y: r.y - 34, bend: 20 }}>
                    {/* You could eat off them. */}
                    <path d={`M${l.x - 52} ${l.y - 62}l-9 -9M${l.x - 26} ${l.y - 74}v-13M${l.x - 58} ${l.y - 38}h-13M${r.x + 52} ${r.y - 62}l9 -9M${r.x + 26} ${r.y - 74}v-13M${r.x + 58} ${r.y - 38}h13`} stroke="#fff6dd" strokeWidth="6" strokeLinecap="round" />
                  </Puppet>
                </div>
              )}
            </div>
            <div className="party-at" style={{ transform: move(spots[i].x, feet(i) + (n <= 2 ? 44 : 30)), zIndex: 70 }}>
              <div className="fix-over">
                <Wood name={called(table, me, id, n > 4).name} width={Math.min(w - 6, 180)} size={n <= 2 ? 1.4 : 1.1} gold={id === me} />
              </div>
            </div>
          </div>
        );
      })}
      {(none ? [0] : spots).slice(0, alone ? 0 : undefined).map((_, i) => {
        const k = none ? 1.15 : size / 200;
        const y = none ? 116 : feet(i) - size * 1.2;
        return (
          <div key={i} ref={(el) => void (strings.current[i] = el)} className="party-at" style={{ zIndex: none ? 60 : 9 + Math.round(feet(i) / 10) }}>
            <svg viewBox="0 0 16 16" className="fix-prop" aria-hidden>
              <path d={`M0 -700V${y - 14 * k}`} stroke={INK} strokeWidth="3" />
              <g transform={`translate(0 ${y}) scale(${k})`}>
                <path d="M-48 0a48 17 0 1 0 96 0a48 17 0 1 0 -96 0zM-29 0a29 7.5 0 1 1 58 0a29 7.5 0 1 1 -58 0z" fillRule="evenodd" fill="#f2d14b" stroke={INK} strokeWidth="5.5" strokeLinejoin="round" />
              </g>
            </svg>
          </div>
        );
      })}
    </div>
  );
}
