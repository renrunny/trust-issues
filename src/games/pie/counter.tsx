"use client";

/**
 * The near side of the picture: a red counter with a slate, a gold sign to
 * hold, and three hatches with the answers in them. THROW opens it up: my two
 * pies, and faces to throw them at.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { Pad } from "@/party";
import { shortName } from "@/party/rules";
import { DODGE, HIT, KINDS, SNACK, type Act, type Kind } from "./engine";
import { Crouch, Person, tallOf } from "./people";
import { CREAM, ink, Peanuts, Pie, TinEmpty } from "./props";
import type { Mine, View } from "./rules";
import { WIDE, type Plan } from "./stage";
import { comingLine, duckNote, HANDS_OFF, HOLD, KEEP, lookLine, pieNote, snackNote, throwAsk, THROWN, thrownLook, throwNote, WELCOME } from "./told";
import { u } from "./world";

const RED = "#b5344b";
const RED_DARK = "#96263d";
const HATCH = "#4b1628";
const SLATE = "#2c2338";

/** Taps that come so soon after THROW has opened or closed were meant for what was there before, in ms. A quick double tap is one. */
const SETTLE_MS = 400;

/** The largest type, up to `most`, in which a text fits a width in one line, or else in two, broken where that leaves the shorter lines. */
function fit(text: string, wide: number, most: number, two = most * 0.8): number {
  const size = (line: string) => wide / (ems(line) * 1.03);
  if (size(text) >= two) return Math.min(most, size(text));
  const words = text.split(" ");
  return Math.min(two, Math.max(...words.map((_, i) => Math.min(size(words.slice(0, i).join(" ")), size(words.slice(i).join(" "))))));
}

export function Counter({ view, mine, table, me, plan, act, up, known, onUp, onKnown, onAct }: { view: View; mine: Mine; table: TableView; me: SeatView; plan: Plan; /** What was tapped last. */ act: Act | null; up: boolean; /** This phone has looked up before. */ known: boolean; onUp: (on: boolean) => void; onKnown: () => void; onAct: (act: Act) => void }) {
  const { counter } = plan;
  const { top, line, hold, things } = counter;
  const high = plan.h - top;
  const locked = view.phase === "lock";
  /** The step in which THROW was opened: it closes by itself when that is over. */
  const [opened, setOpened] = useState<string | null>(null);
  const open = opened === table.step && !locked;
  const turned = useRef(-SETTLE_MS);
  const turn = (step: string | null) => {
    turned.current = performance.now();
    setOpened(step);
  };
  const settled = () => performance.now() - turned.current > SETTLE_MS;
  const name = (id: PlayerId) => table.who(id).name;
  const { can } = mine;

  const words = locked ? HANDS_OFF : up ? lookLine(view.look ?? {}, view.knees, name) : view.away.includes(me.id) ? WELCOME : comingLine(mine.coming, view.round);
  const thrown = up ? thrownLook(act, name) : null;
  const width = WIDE - 44;
  const size = up ? fit(words, width, 20, 17) : fit(words, width, 25, plan.small ? 20 : 21);

  return (
    <>
      <svg className="pie-front" viewBox={`0 0 ${WIDE} ${high}`} style={{ height: u(high) }} aria-hidden>
        <rect x="-4" y="6" width="398" height={high + 60} fill={RED} />
        <g stroke={RED_DARK} strokeWidth="3">
          {[8, 70, 134, 196, 256, 320, 382].map((x, i) => (
            <path key={x} d={`M${x} 8Q${x + (i % 2 ? 2 : -2)} ${high / 2} ${x} ${high + 60}`} fill="none" />
          ))}
        </g>
        <path d={`M12 17Q100 14.5 195 16T378 17Q380.5 ${15 + line / 2} 378 ${11 + line}Q290 ${13.5 + line} 195 ${12 + line}T12 ${11 + line}Q9.5 ${15 + line / 2} 12 17z`} fill={SLATE} {...ink} />
        <path d="M-4 1.5Q90 -1 195 1T394 0V11Q300 13 195 11.5T-4 12z" fill="#e8c48d" {...ink} strokeWidth={3} />
        <path d="M14 5.4q40 -2 74 0M212 5q60 2 130 0" fill="none" stroke="#c99a5c" strokeWidth="1.8" strokeLinecap="round" />
      </svg>

      <div className="pie-slate" style={{ top: u(16), height: u(line - 5) }} role="status">
        <p style={{ fontSize: `${(size / 16).toFixed(3)}rem` }}>{words}</p>
        {thrown && <p className="pie-thrown">{thrown}</p>}
      </div>

      <Hold top={13 + line} high={hold} locked={locked || open} view={view} known={known} onUp={onUp} onKnown={onKnown} />

      <div className="pie-hatches" style={{ top: u(16 + line + hold), height: u(things - 6) }}>
        <Hatch label="SNACK" testid="snack" note={snackNote(SNACK * view.times)} on={act?.type === "snack"} pale={locked} disabled={locked} onPick={() => settled() && onAct({ type: "snack" })} high={things - 6}>
          <g transform="translate(60 0) scale(0.92)">
            <Peanuts />
          </g>
        </Hatch>
        <Hatch label="DUCK" testid="duck" note={duckNote(can, DODGE * view.times)} on={act?.type === "duck"} pale={locked || !can.duck} disabled={locked || !can.duck} onPick={() => settled() && onAct({ type: "duck" })} high={things - 6}>
          <g transform="translate(60 2) scale(0.6)">
            <Crouch index={me.avatar} knees={!can.duck} />
          </g>
        </Hatch>
        <Hatch label="THROW" testid="throw" note={act?.type === "throw" ? THROWN : throwNote(can, view.round)} on={act?.type === "throw"} pale={locked || view.last || !can.at.length} disabled={locked || view.last || !can.at.length} onPick={() => settled() && turn(table.step)} high={things - 6}>
          <g transform="translate(60 -5) rotate(-7) scale(0.86)">
            <Pie kind="cream" />
          </g>
        </Hatch>
      </div>

      {open && (
        <Throw
          plan={plan}
          high={high}
          mine={mine}
          round={view.round}
          table={table}
          me={me.id}
          away={view.away}
          settled={settled}
          onClose={() => turn(null)}
          onThrow={(pie, id) => {
            turn(null);
            onAct({ type: "throw", pie, at: id });
          }}
        />
      )}
    </>
  );
}

/** A shorter touch than this was a tap, in ms. */
const TAP_MS = 380;

/** The gold sign. In round two it asks to be held until somebody has: there is something to see now, and nobody should have to be told. */
function Hold({ top, high, locked, view, known, onUp, onKnown }: { top: number; high: number; locked: boolean; view: View; known: boolean; onUp: (on: boolean) => void; onKnown: () => void }) {
  const [tapped, setTapped] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (!tapped) return;
    const timer = setTimeout(() => setTapped(false), 1900);
    return () => clearTimeout(timer);
  }, [tapped]);
  // Whatever takes the sign away takes the thumb off it.
  useEffect(() => () => onUp(false), [onUp]);
  const calls = view.round > 1 && view.phase === "pick" && !known && !tapped;
  const words = tapped ? KEEP : HOLD;
  return (
    <div className={cx("pie-hold", calls && "pie-calls")} style={{ top: u(top), height: u(high) }}>
      <Pad
        testid="look"
        label={HOLD}
        disabled={locked}
        className="pie-pad"
        onDown={() => {
          since.current = performance.now();
          onUp(true);
        }}
        onUp={(taken) => {
          const tap = performance.now() - since.current < TAP_MS;
          setTapped(tap && !taken);
          if (!tap) onKnown();
          onUp(false);
        }}
      >
        <svg viewBox={`0 0 374 ${high}`} style={{ height: u(high) }} aria-hidden>
          <path d={`M7 8Q180 3 367 7Q371 ${high / 2} 367 ${high - 5}Q190 ${high - 1} 7 ${high - 5}Q3 ${high / 2} 7 8z`} fill="#b97c14" {...ink} />
          <g className="pie-key">
            <path d={`M7 4Q180 -0.5 367 3.5Q371 ${high / 2 - 2} 367 ${high - 12}Q190 ${high - 8} 7 ${high - 12}Q3 ${high / 2 - 2} 7 4z`} fill="#ffcc3d" {...ink} />
            <path d="M18 9.6Q80 7.4 150 7.6" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="4" strokeLinecap="round" />
            {/* A pair of eyes that shows how it is done. */}
            <g transform={`translate(46 ${high / 2 - 3})`}>
              {[-14, 14].map((x) => (
                <ellipse key={x} cx={x} rx="12.5" ry="15.5" fill="#fff" {...ink} />
              ))}
              <g className="pie-eyes">
                <circle cx="-14" cy="2" r="6.6" fill="#22143f" />
                <circle cx="14" cy="2" r="6.6" fill="#22143f" />
                <circle cx="-16" cy="-0.6" r="2.2" fill="#fff" />
                <circle cx="12" cy="-0.6" r="2.2" fill="#fff" />
              </g>
            </g>
            <Thumb x={336} y={high / 2 - 3} />
          </g>
        </svg>
        <span className="pie-key pie-says" style={{ fontSize: `${(fit(words, 212, 24, 0) / 16).toFixed(3)}rem` }}>
          {words}
        </span>
      </Pad>
    </div>
  );
}

/** Where to put it. */
function Thumb({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke="#9a6207" strokeWidth="3" strokeLinecap="round">
      <path d="M-13 9C-17 -9 -9 -18 0 -18S17 -9 13 9" />
      <path d="M-7.5 13C-11 -3 -7 -11 0 -11S11 -3 7.5 13" />
      <path d="M-2 16C-5 2 -3 -4 0 -4S5 2 2 16" />
    </g>
  );
}

/** One answer: a thing in an open hatch, lit when it is chosen. */
function Hatch({ label, note, on, pale, disabled, onPick, high, testid, children }: { label: string; note: string; on: boolean; pale: boolean; disabled: boolean; onPick: () => void; high: number; testid: string; children: ReactNode }) {
  const shelf = high - 63;
  return (
    <button type="button" className="pie-hatch" data-testid={testid} aria-pressed={on} disabled={disabled} data-pale={pale && !on ? "" : undefined} onClick={onPick}>
      <svg viewBox={`0 0 120 ${high}`} aria-hidden>
        <path d={`M5 6Q60 2.5 115 5Q117 ${shelf / 2} 115 ${shelf + 2}H5Q3 ${shelf / 2} 5 6z`} fill={on ? "#ffc65c" : HATCH} {...ink} />
        {on ? <path d={`M60 ${shelf + 1}L8 8H112z`} fill="#ffe3a1" /> : <path d={`M7 7.500Q60 4.5 113 7V17Q60 13 7 17z`} fill="#331020" />}
        <g className="pie-thing" transform={`translate(0 ${shelf})`}>
          <g transform={`translate(${60 - 60 * Math.min(1.16, (shelf - 6) / 78)} 0) scale(${Math.min(1.16, (shelf - 6) / 78)})`}>{children}</g>
        </g>
        <path d={`M2 ${shelf}Q60 ${shelf - 2.5} 118 ${shelf}V${shelf + 26}Q60 ${shelf + 28.5} 2 ${shelf + 26}z`} fill={on ? "#34e8ad" : "#ffe7c2"} {...ink} />
      </svg>
      <b style={{ top: u(shelf), height: u(26) }}>{label}</b>
      <span style={{ top: u(shelf + 28) }}>{note}</span>
    </button>
  );
}

/** Which pie, and at whom. It is there for two seconds, in a hand. */
function Throw({ plan, high, mine, round, table, me, away, settled, onClose, onThrow }: { plan: Plan; high: number; mine: Mine; round: number; table: TableView; me: PlayerId; away: readonly PlayerId[]; /** Whoever taps has had time to see what is here. */ settled: () => boolean; onClose: () => void; onThrow: (pie: Kind, at: PlayerId) => void }) {
  const [held, setHeld] = useState<Kind | null>(null);
  const { can } = mine;
  const others = plan.spots.map((s) => s.id).filter((id) => id !== me);
  const alone = others.length === 1;
  const none = !KINDS.some((k) => can.pies[k] === "yes");
  const rows = alone || none ? 0 : others.length > 4 ? 2 : 1;
  const head = 52;
  const tile = rows === 2 ? (plan.small ? 56 : 64) : plan.small ? 82 : 96;
  const card = rows === 2 ? 22 : 26;
  const room = high - 14 - head - rows * (tile + 5) - 6;
  const pies = rows ? Math.min(room, 170) : room;
  /** No room for words under the pies. */
  const tight = pies < 96;
  const columns = rows === 2 ? Math.ceil(others.length / 2) : others.length;
  const wide = Math.min(116, (WIDE - 24 - (columns - 1) * 5) / columns);
  const names = table.seats.map((s) => s.name);
  const shelf = 16 + head + pies;
  return (
    <div className="pie-sheet" style={{ height: u(high) }} data-testid="throwing">
      <svg viewBox={`0 0 ${WIDE} ${high}`} aria-hidden>
        <rect x="-4" y="6" width="398" height={high + 60} fill={HATCH} />
        <path d="M-4 1.5Q90 -1 195 1T394 0V11Q300 13 195 11.5T-4 12z" fill="#e8c48d" {...ink} strokeWidth={3} />
        {Array.from({ length: rows }, (_, i) => (
          <path key={i} d={`M-4 ${shelf + i * (tile + 5) + tile - card - 3}h398v11h-398z`} fill="#8c5a3a" {...ink} strokeWidth={3} />
        ))}
      </svg>
      <header style={{ top: u(12), height: u(head) }}>
        <h2>{throwAsk(can, held)}</h2>
        <button type="button" data-testid="never-mind" onClick={onClose}>
          Never mind
        </button>
      </header>
      <div className="pie-mine" data-tight={tight ? "" : undefined} style={{ top: u(12 + head), height: u(pies) }}>
        {KINDS.map((kind) => {
          const state = can.pies[kind];
          const lifted = held === kind;
          const art = tight ? Math.min(50, pies - 10) : Math.min(124, pies - 46);
          return (
            <button key={kind} type="button" data-testid={`pie-${kind}`} aria-pressed={lifted} aria-label={`${kind} pie`} disabled={state !== "yes"} data-late={state === "late" ? "" : undefined} data-dim={held && !lifted ? "" : undefined} onClick={() => settled() && (alone ? onThrow(kind, others[0]) : setHeld(kind))}>
              <svg viewBox="-92 -86 184 100" style={{ height: u(art) }} aria-hidden>
                <path d="M-86 2Q0 -2 86 2V11Q0 14 -86 11z" fill="#8c5a3a" {...ink} />
                <g className="pie-lift">
                  {/* With nobody to choose from they are all there is. */}
                  <g transform={`translate(0 1) scale(${alone ? 1.45 : 1.14})`}>{state === "up" ? <TinEmpty frozen={kind === "frozen"} /> : <Pie kind={kind} />}</g>
                </g>
              </svg>
              <b>{state === "up" ? " " : `${HIT[kind]} points`}</b>
              <span>{pieNote(kind, state, round)}</span>
            </button>
          );
        })}
      </div>
      {rows > 0 && (
        <div className="pie-faces" data-awake={held ? "" : undefined} style={{ top: u(shelf), gridTemplateColumns: `repeat(${columns}, ${u(wide)})`, gridAutoRows: u(tile) }}>
          {others.map((id) => {
            const s = table.who(id);
            const gone = away.includes(id) || !can.at.includes(id);
            const text = others.length > 4 ? shortName(s.name, names) : s.name;
            return (
              <button key={id} type="button" data-testid={`at-${id}`} disabled={!held || gone} data-gone={gone ? "" : undefined} onClick={() => held && onThrow(held, id)}>
                <svg viewBox="-70 -140 140 140" style={{ height: u(tile - card) }} aria-hidden>
                  <g transform={`scale(${Math.min(1.25, 136 / tallOf(s.avatar)).toFixed(3)})`}>
                    <Person index={s.avatar} look="easy" arms="none" wear={{}} lively={false} />
                  </g>
                </svg>
                <span style={{ height: u(card), fontSize: `${(Math.max(13, Math.min(16, (wide - 12) / ems(gone ? "Away" : text))) / 16).toFixed(3)}rem` }}>{gone ? "Away" : text}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The words of the show, on the slate again, at the bottom of the phone. */
export function Sign({ plan, main, aside, up, calm }: { plan: Plan; main: string; aside: string | null; up: boolean; calm: boolean }) {
  const high = plan.small ? 98 : 114;
  const wide = WIDE - 48;
  return (
    <div className="pie-sign" data-up={up ? "" : undefined} data-calm={calm ? "" : undefined} style={{ height: u(high), top: u(plan.h - high - 6) }} role="status">
      <svg viewBox={`0 0 ${WIDE} ${high}`} aria-hidden>
        <path d={`M12 5Q100 2.5 195 4T378 5Q380.5 ${high / 2} 378 ${high - 5}Q290 ${high - 2.5} 195 ${high - 4}T12 ${high - 5}Q9.5 ${high / 2} 12 5z`} fill={SLATE} stroke={CREAM} strokeWidth="9" strokeLinejoin="round" />
        <path d={`M12 5Q100 2.5 195 4T378 5Q380.5 ${high / 2} 378 ${high - 5}Q290 ${high - 2.5} 195 ${high - 4}T12 ${high - 5}Q9.5 ${high / 2} 12 5z`} fill={SLATE} {...ink} />
      </svg>
      {up && (
        <div>
          <p style={{ fontSize: `${(fit(main, wide, 28, aside ? 21 : 25) / 16).toFixed(3)}rem` }}>{main}</p>
          {aside && <p className="pie-aside" style={{ fontSize: `${(fit(aside, wide, 16, 13.5) / 16).toFixed(3)}rem` }}>{aside}</p>}
        </div>
      )}
    </div>
  );
}

