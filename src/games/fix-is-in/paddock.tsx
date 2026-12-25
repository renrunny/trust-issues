"use client";

/** Before the race: the racers warm up, their owners turn up, and three pieces of scenery take their places. */

import { useCallback, useEffect, useMemo, useRef } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { Character, cue, ems, type Mood } from "@/hub/kit";
import { easeInOut, fx, lerp, ramp, useBeats, usePlayhead } from "@/party";
import { owned, type Hideout, type RunnerId } from "./engine";
import { Cover, Rosette, type TrapParts } from "./props";
import { Commentator, Prop } from "./race";
import { Racer, type Pose } from "./racer";
import type { RunnerView, View } from "./rules";
import { move, put, ticking, useDrawing } from "./scene";
import { FAR } from "./track";
import { Bleachers, Dirt, Puddles } from "./world";
import { Plank, useNames, Words } from "./words";

/* ------------------------------------------------------------------ */
/* Who stands where                                                    */
/* ------------------------------------------------------------------ */

/** Racers' feet while they are being looked at, and once their owners stand in front. */
const SHOWN = 404;
const BACK = 366;
const FRONT = 466;
/** The ribbon comes down at this moment. */
const RIBBON = 2.4;
const LANDS = RIBBON + 0.36;

/** Whoever has no racer, up on the planks. */
const IDLE = 116;

const sizeOf = (n: number): number => (n <= 4 ? 196 : n === 5 ? 172 : 150);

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

interface Crew {
  owners: Owner[];
  lean: Record<RunnerId, number>;
  /** Everybody without a racer watches from behind the rail, well away from everybody else's. */
  idle: { ids: PlayerId[]; x: number; gap: number };
}

/** Owners stand on both sides of their racer, so that its face and its ribbon stay in sight. Whoever has left the room isn't in the picture either. */
function crew(view: View, table: TableView): Crew {
  const n = view.field.length;
  const wide = 1216 / n;
  const body = sizeOf(n) * 0.62;
  const owners: Owner[] = [];
  const lean: Record<RunnerId, number> = {};
  const here = table.seats.filter((s) => !s.gone).map((s) => s.id);
  view.field.forEach((r, i) => {
    const ids = (view.backers?.[r.id] ?? []).filter((id) => here.includes(id));
    const k = ids.length;
    const size = Math.max(74, Math.min(174, wide * 0.57, (1.16 * wide - body) / (Math.max(1, k) * 0.58)));
    const step = size * 0.56;
    // One owner: the pair of them stands in the middle.
    lean[r.id] = k === 1 ? -wide * 0.17 : 0;
    ids.forEach((id, j) => {
      const side = j % 2 ? -1 : 1;
      const out = Math.floor(j / 2);
      const x = wide * (i + 0.5) + lean[r.id] + side * (body / 2 + size * 0.27 + out * step);
      owners.push({ id, runner: r.id, x, y: FRONT - out * 16, size, z: 30 - out, left: x < 608, at: 0 });
    });
  });
  owners.sort((a, b) => Math.abs(b.x - 608) - Math.abs(a.x - 608));
  owners.forEach((o, i) => (o.at = 1.15 + (1.05 * (i + 1)) / owners.length));
  const ids = here.filter((id) => !owners.some((o) => o.id === id));
  // Between the commentator and the prizes, and with one or two of them between two racers.
  return { owners, lean, idle: { ids, x: ids.length < 3 && n === 4 ? wide : 608, gap: Math.min(IDLE * 0.72, 720 / ids.length) } };
}

/* ------------------------------------------------------------------ */
/* What they do while they wait                                        */
/* ------------------------------------------------------------------ */

/** Warming up, badly. */
const WARM: readonly { pose: Pose; mood: Mood }[] = [
  { pose: "salute", mood: "wave" },
  { pose: "run", mood: "sly" },
  { pose: "sit", mood: "think" },
  { pose: "cheer", mood: "deadpan" },
  { pose: "run", mood: "asleep" },
  { pose: "run", mood: "happy" },
];

const SNEAKS: readonly { hideout: Hideout; from: number; to: (n: number) => number; late: number }[] = [
  { hideout: "hedge", from: -150, to: (n) => 1216 / n, late: 0 },
  { hideout: "hay", from: 1366, to: (n) => 1216 - 1216 / n, late: 0.5 },
  { hideout: "tent", from: 1366, to: (n) => (n % 2 ? 1216 * (0.5 + 0.5 / n) : 608), late: 1.4 },
];
/** They go for this long, and then the ribbon catches the light and nobody has moved. */
const GO = 1.7;
const FREEZE = 0.9;
const WAY = 3.4;
/** Everybody has chosen: whoever is still on the way runs. */
const RUN = 0.6;

/** How far they have got (0 to 1), and whether they are on their toes right now. */
function sneak(u: number): { k: number; going: boolean } {
  if (u <= 0) return { k: 0, going: false };
  const whole = Math.floor(u / (GO + FREEZE));
  const rest = Math.min(GO, u - whole * (GO + FREEZE));
  const k = (whole * GO + rest) / WAY;
  return { k: Math.min(1, k), going: k < 1 && rest < GO };
}

/** Seconds since this phase began, that go on when the clock is set to its last two seconds. */
function useSince(table: TableView, key: string): () => number {
  const playhead = usePlayhead(table);
  const from = useRef<{ key: string; at: number; last: number; t: number } | null>(null);
  const { paused, clock } = table;
  const total = (clock?.total ?? 0) / 1000;
  return useCallback(() => {
    const now = ticking();
    // Opened in the last two seconds: everything has long been in its place.
    if (from.current?.key !== key) from.current = { key, at: now, last: now, t: total > 5 ? playhead() : 12 };
    const f = from.current;
    if (!paused) f.t += Math.min(0.2, now - f.last);
    f.last = now;
    return f.t;
  }, [playhead, key, paused, total]);
}

/* ------------------------------------------------------------------ */
/* The picture                                                         */
/* ------------------------------------------------------------------ */

export function Paddock({ view, table }: { view: View; table: TableView }) {
  const { calm } = table;
  const { phase, field, favorite, race } = view;
  const n = field.length;
  const wide = 1216 / n;
  const size = sizeOf(n);
  const met = view.backers !== undefined;
  const dealing = phase === "deal";
  const scheming = met && !dealing;
  const locked = phase === "lock";
  const { owners, lean, idle } = useMemo(() => crew(view, table), [view, table]);
  const known = useNames(view, table);

  const beat = useBeats(
    table,
    dealing ? [...owners.map((o) => o.at), LANDS, LANDS + 2.6, 6.4] : [],
    undefined,
    table.step,
  );
  // From when the ribbon lands: owners are there before it is.
  const step = dealing ? beat - owners.length : 9;
  useBeats(table, dealing ? [0.3, 0.62, 0.94, 1.26, 1.58, 1.9] : [], (i) => fx.thud(0, 0.1 + (i % 2) * 0.05), `${table.step}:feet`);
  const signs = useMemo(() => Object.fromEntries(field.map((r) => [r.id, ownersOn(r.name, (view.backers?.[r.id] ?? []).map((id) => table.who(id).name), wide)])), [field, view.backers, table, wide]);
  // A knock for every name that is nailed on.
  useBeats(table, dealing ? owners.map((o) => o.at) : [], () => fx.knock(0, 0.22), `${table.step}:signs`);
  useBeats(table, dealing ? [RIBBON, LANDS] : [], (i) => (i ? fx.boing(0, 0.32) : fx.fall(0, 0.34, 0.1)), `${table.step}:ribbon`);
  const worn = !!favorite && step >= 1;

  const racer = useRef<Record<string, HTMLDivElement | null>>({});
  const body = useRef<Record<string, HTMLDivElement | null>>({});
  const person = useRef<Record<string, HTMLDivElement | null>>({});
  const drop = useRef<HTMLDivElement>(null);
  const glint = useRef<HTMLDivElement>(null);
  const sneaks = useRef<(HTMLDivElement | null)[]>([]);
  const lids = useRef<TrapParts[]>([{}, {}, {}]);
  const since = useSince(table, `${scheming ? "fix" : phase}:${race}`);
  const all = table.seats.every((s) => s.gone || view.in.includes(s.id));
  /** When the last one had chosen, on that clock. */
  const rush = useRef<number | null>(null);

  // One click for every answer that comes in, and none for those that were there before this TV was.
  const heard = useRef({ step: table.step, n: view.in.length });
  useEffect(() => {
    const was = heard.current;
    heard.current = { step: table.step, n: view.in.length };
    if (was.step === table.step && view.in.length > was.n) cue("lock");
  }, [table.step, view.in.length]);

  const colOf = useCallback((id: RunnerId) => wide * (field.findIndex((r) => r.id === id) + 0.5), [field, wide]);
  const draw = useCallback(
    (t: number) => {
      const now = ticking();
      const back = !met ? 0 : dealing && !calm ? easeInOut(ramp(t, 0.1, 0.9)) : 1;
      field.forEach((r, i) => {
        put(racer.current[r.id], "transform", move(wide * (i + 0.5) + lean[r.id] * back, lerp(SHOWN, BACK, back)));
        // A hop now and then, never two of them at once.
        const u = (now + i * 0.9) % (0.9 * n + 1.4);
        const hop = calm || scheming || (met && t > RIBBON) ? 0 : Math.sin(ramp(u, 0, 0.42) * Math.PI);
        const land = calm || scheming ? 0 : Math.sin(ramp(u, 0.42, 0.66) * Math.PI);
        put(body.current[r.id], "transform", `translateY(${(-hop * 1.5).toFixed(3)}rem) scale(${(1 + 0.05 * land).toFixed(3)},${(1 - 0.08 * land).toFixed(3)})`);
      });
      for (const o of owners) {
        const el = person.current[o.id];
        if (!dealing || calm) {
          put(el, "transform", move(o.x, o.y));
          put(el, "opacity", dealing ? ramp(t, 0.2, 0.7).toFixed(2) : "1");
          continue;
        }
        const from = o.left ? -90 : 1306;
        const long = Math.min(o.at, 0.5 + Math.abs(o.x - from) / 560);
        const k = ramp(t, o.at - long, o.at);
        const walks = k > 0 && k < 1;
        const step = ((t - o.at) * 3.1) % 1;
        // Coming to a stop leaves everybody swaying, and whoever stands next to them too.
        const sway = owners.filter((x) => x.runner === o.runner).reduce((sum, x) => sum + (t > x.at ? Math.sin((t - x.at) * 13) * Math.exp(-(t - x.at) * 5) : 0), 0);
        put(el, "opacity", "1");
        put(el, "transform", move(lerp(from, o.x, k), o.y - (walks ? Math.abs(Math.sin(step * Math.PI)) * 9 : 0), ` rotate(${(walks ? Math.sin(step * 2 * Math.PI) * 4 : sway * 4).toFixed(2)}deg)`));
      }
      if (favorite) {
        const x = colOf(favorite) + lean[favorite];
        const y = BACK - (38 * size) / 200;
        const down = ramp(t, RIBBON, LANDS);
        put(drop.current, "display", dealing && !calm && down > 0 && down < 1 ? "block" : "none");
        put(drop.current, "transform", move(x, lerp(-60, y, down * down), ` scale(${lerp(2.6, size / 200, down).toFixed(3)}) rotate(${(-50 * (1 - down)).toFixed(1)}deg)`));
        const u = scheming ? since() : 0;
        const wink = calm || !scheming || locked ? 0 : ramp(u % (GO + FREEZE), GO - 0.12, GO) * (1 - ramp(u % (GO + FREEZE), GO + 0.3, GO + 0.55));
        put(glint.current, "display", wink > 0 ? "block" : "none");
        put(glint.current, "transform", move(x + 13, y - 17, ` scale(${(wink * 1.15).toFixed(3)}) rotate(${(u * 60) % 90 | 0}deg)`));
      }
      if (!scheming || !all) rush.current = null;
      else rush.current ??= since();
      SNEAKS.forEach((s, i) => {
        const el = sneaks.current[i];
        if (!el) return;
        const u = since() - s.late;
        let { k, going } = calm ? { k: 1, going: false } : sneak(u);
        if (rush.current !== null && !calm) {
          k = lerp(sneak(rush.current - s.late).k, 1, ramp(since(), rush.current, rush.current + RUN));
          going = k < 1;
        }
        if (locked) going = false;
        const x = lerp(s.from, s.to(n), k);
        const toe = going ? Math.abs(Math.sin(u * 9)) : 0;
        put(el, "transform", move(x, 292 - toe * 7, ` rotate(${(going ? Math.sin(u * 9) * 5 : 0).toFixed(2)}deg)`));
        const open = going || u < 0 ? 0 : calm ? 1 : 1 - Math.sin(ramp((now + i * 1.1) % 3.1, 0, 0.18) * Math.PI);
        put(lids.current[i].lids, "display", open > 0.05 ? "block" : "none");
        put(lids.current[i].lids, "at", `scale(1 ${open.toFixed(2)})`);
      });
    },
    [field, wide, met, dealing, scheming, locked, calm, lean, owners, favorite, size, n, colOf, since, all],
  );
  useDrawing(table, draw);

  const nameOf = (id: PlayerId) => table.who(id).name;
  const ownersOf = (r: RunnerView) => (view.backers?.[r.id] ?? []).map(nameOf);
  const star = favorite && field.find((r) => r.id === favorite);

  const line = ((): string => {
    if (!met) return locked ? "Hands off." : race === 1 ? "Pick a racer." : race < view.races ? "It rained. Pick a racer." : "Last race. It pays triple. Pick a racer.";
    if (dealing) {
      if (step < 1 || !star) return "Look who picked whom.";
      const who = owned(star.name, ownersOf(star));
      if (race > 1) return `${who} is the favorite. Make your deals.`;
      return step < 3 ? `${who} is the favorite, so a little faster.` : "Make your deals. Or your threats.";
    }
    if (locked) return "Hands off.";
    if (all) return "Everybody look innocent.";
    return race === 1 ? "Trip somebody else's racer. Or nobody's." : "Accidents happen. Choose one.";
  })();

  const racerLook = (r: RunnerView, i: number): { pose: Pose; mood: Mood } => {
    if (!met) return r.champion ? { pose: "cheer", mood: "win" } : WARM[(i + race) % WARM.length];
    if (scheming) return { pose: "run", mood: "deadpan" };
    const alone = !view.backers![r.id].length;
    if (alone) return { pose: "run", mood: step >= 0 ? "sad" : "think" };
    if (step >= 1 && r.id === favorite) return { pose: "cheer", mood: step < 2 ? "shock" : "win" };
    return { pose: "run", mood: step >= 1 ? "think" : "happy" };
  };
  const ownerLook = (o: Owner): { mood: Mood; flip: boolean } => {
    if (scheming) return { mood: view.in.includes(o.id) || locked ? "deadpan" : "think", flip: false };
    if (step < 1 || !favorite) return { mood: "happy", flip: !o.left };
    if (o.runner === favorite) return { mood: step < 2 ? "shock" : "think", flip: false };
    return { mood: "sly", flip: colOf(favorite) < o.x };
  };

  return (
    <>
      {met && idle.ids.length > 0 && (
        <div className="party-at" style={{ zIndex: 0, transform: move(idle.x, FAR) }}>
          <svg viewBox="0 0 16 16" className="fix-prop" aria-hidden>
            <Bleachers w={(idle.ids.length * idle.gap) / 2 + 30} />
          </svg>
          {idle.ids.map((id, j) => (
            <div key={id} className="party-at" style={{ fontSize: `${IDLE / 16}rem`, transform: move((j - (idle.ids.length - 1) / 2) * idle.gap, 0) }}>
              <div className="fix-watcher">
                <Character index={table.who(id).avatar} mood={scheming && !locked && !view.in.includes(id) ? "think" : "deadpan"} still={calm || scheming} />
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="fix-layer" style={{ zIndex: 1 }}>
        <Dirt course={view.course} lanes={0} />
        {view.course.id === "mud" && <Puddles />}
      </div>
      <div className="fix-layer" style={{ zIndex: 2 }}>
        <Commentator cast={view.voice} line={line} />
        <Prizes view={view} />
      </div>
      <div className="fix-dusk" data-on={scheming ? "" : undefined} />

      {scheming &&
        SNEAKS.map((s, i) => (
          <div key={s.hideout} ref={(el) => void (sneaks.current[i] = el)} className="party-at" style={{ zIndex: 6, fontSize: `${(n <= 4 ? 150 : 128) / 16}rem`, transform: move(s.from, 292) }}>
            <div className="fix-body">
              <Cover feet hideout={s.hideout} parts={(part, el) => void (lids.current[i][part] = el)} />
            </div>
          </div>
        ))}

      {field.map((r, i) => {
        const look = racerLook(r, i);
        return (
          <div key={r.id} ref={(el) => void (racer.current[r.id] = el)} className="party-at" style={{ zIndex: 12, fontSize: `${size / 16}rem`, transform: move(wide * (i + 0.5), SHOWN) }}>
            <div className="fix-shade" />
            <div ref={(el) => void (body.current[r.id] = el)} className="fix-body">
              <Racer cast={r.cast} mood={look.mood} pose={look.pose} champion={r.champion} favorite={worn && r.id === favorite} lively={!calm} />
            </div>
          </div>
        );
      })}

      {met &&
        owners.map((o) => {
          const look = ownerLook(o);
          return (
            <div key={o.id} ref={(el) => void (person.current[o.id] = el)} className="party-at" style={{ zIndex: o.z, fontSize: `${(o.size / 16).toFixed(2)}rem`, transform: move(dealing ? -200 : o.x, o.y) }}>
              <div className="fix-watcher">
                <Character index={table.who(o.id).avatar} mood={look.mood} flip={look.flip} still={calm || scheming} />
              </div>
            </div>
          );
        })}

      {met ? (
        field.map((r, i) => {
          // The racer's name is on it from the start. Whose racer it is, everybody sees when they get there.
          const on = owners.filter((o, j) => o.runner === r.id && (!dealing || beat > j)).map((o) => o.id);
          const late = owners.filter((o) => o.runner === r.id && !on.includes(o.id)).map((o) => o.id);
          const { room, size: type } = signs[r.id];
          const names = room ? view.backers![r.id].filter((id) => !late.includes(id)).map(nameOf) : [];
          return (
            <div key={r.id} className="party-at" style={{ zIndex: 40, transform: move(wide * (i + 0.5), 522) }}>
              <div className="fix-over">
                <div key={on.length} className={dealing && on.length && !calm ? "fix-bump" : undefined}>
                  <Plank rows={signOf(r.name, names)} size={type} width={(wide - 12) / 16} className="fix-tall" />
                </div>
              </div>
            </div>
          );
        })
      ) : (
        <div className="fix-signs" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
          {field.map((r) => (
            <Plank key={r.id} rows={[r.name]} size={1.9} width={(wide - 12) / 16} note={r.bio} />
          ))}
        </div>
      )}

      <Prop z={60} ref={drop}>
        <Rosette />
      </Prop>
      <Prop z={61} ref={glint}>
        <path d="M0 -26L5 -5L26 0L5 5L0 26L-5 5L-26 0L-5 -5z" fill="#fff" />
      </Prop>
      <Words text={line} known={known} />
    </>
  );
}

/** "Gran's" and "Lefty", one below the other. */
function signOf(name: string, owners: readonly string[]): string[] {
  const long = owned(name, owners);
  if (long === name) return [name];
  const short = name.replace(/^The /, "");
  return [long.slice(0, -short.length - 1), short];
}

/** Whether there is room for the owners on the sign, once they are all there, and how large the type is with them or without. Their faces are next to it anyway. */
function ownersOn(name: string, owners: readonly string[], wide: number): { room: boolean; size: number } {
  const type = (rows: string[]) => ((wide - 12) / 16 - 1.4) / Math.max(...rows.map(ems));
  const long = type(signOf(name, owners));
  const room = signOf(name, owners).length > 1 && long >= 1.4;
  return { room, size: Math.min(1.6, room ? Math.min(long, type([name])) : 1.6) };
}

/** What there is to win, in chalk. */
function Prizes({ view }: { view: View }) {
  const { first, second, clean } = view.prize;
  return (
    <div className="party-at" style={{ transform: move(1112, 116) }}>
      <svg viewBox="0 0 16 16" className="fix-prop" aria-hidden>
        <path d="M-62 -40L-76 112M62 -40L76 112" stroke="#22143f" strokeWidth="15" strokeLinecap="round" />
        <path d="M-62 -40L-76 112M62 -40L76 112" stroke="#b5743c" strokeWidth="6" strokeLinecap="round" />
      </svg>
      <div className="fix-over">
        <dl className="fix-chalk" data-triple={view.times > 1 ? "" : undefined}>
          <dt>1st</dt>
          <dd>{first}</dd>
          <dt>2nd</dt>
          <dd>{second}</dd>
          <dt>Clean win</dt>
          <dd>{clean} extra</dd>
        </dl>
      </div>
    </div>
  );
}
