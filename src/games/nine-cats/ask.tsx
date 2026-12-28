"use client";

/**
 * In front of my own window. Its panes are the keys; when the number is in, the
 * blind comes down over it, and a thumb on the blind lifts it for as long as it
 * stays. Whoever sits beside me can look at this all they like: no key says that
 * it was touched, only the whole window blinks.
 */

import { useRef, useState } from "react";
import type { PlayerId, SendResult, TableView } from "@/hub/contract";
import { Portrait, useClock } from "@/hub/kit";
import { easeInOut, easeOut, Pad, useBeats, useFrames, useWish } from "@/party";
import { Cat, poseCat } from "./cats";
import type { Move, View } from "./rules";
import { boxed, move, put, see, u, useParts, type Leaving, type Parts } from "./scene";
import { askPlan, fitIn, sizeFor, WIDE } from "./stage";
import { countingLine, enterLabel, noteLine, patienceLine } from "./told";
import { Blind, Distance, House, ink, LIGHT, opening, Prop, Room, Spot, Stones } from "./world";
import * as sound from "./sounds";
import { Said, said } from "./words";

type Send = (m: Move) => Promise<SendResult>;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "back", "0", "cat"] as const;
/** The blind falls in this many ms, and goes up a little faster. */
const FALL = 260;
const LIFT = 150;
/** A thumb pulls it down a little, to look over it. */
const PULL = 110;
/** Sending and fixing are the same place on the sill. A second tap of the same thumb, within so many ms, means nothing. */
const TWICE = 700;
/** While this much is left of the clock, a number that was typed and not sent makes its button swell. */
const LATE = 5;

/** How far the blind is down, how far a thumb has pulled it, both from 0 to 1, and when that was. */
interface BlindNow {
  k: number;
  peek: number;
  at: number;
}

/** The blind goes where it should be, and the cat of the long wait goes on washing. */
function playWindow(parts: Parts, blind: BlindNow, { down, held, top, high, sill, wash, calm }: { down: boolean; held: boolean; /** The pane with the number. */ top: number; high: number; sill: number; wash: boolean; calm: boolean }): void {
  const now = performance.now();
  const dt = Math.min(60, now - blind.at);
  blind.at = now;
  blind.k = Math.min(1, Math.max(0, blind.k + (down ? dt / FALL : -dt / LIFT)));
  blind.peek = Math.min(1, Math.max(0, calm ? Number(held) : blind.peek + (held ? dt : -dt) / PULL));
  const k = down ? easeOut(blind.k) : easeInOut(blind.k);
  put(parts.at("blind"), "transform", move(0, (calm ? 0 : -(high - 9) * (1 - k)) + top * easeOut(blind.peek)));
  put(parts.at("blind"), "opacity", see(calm ? k : 1));
  const t = now / 1000;
  const lick = wash && !calm ? Math.sin(t * 7) : 0;
  const pause = !wash || t % 6 > 4.2;
  poseCat(parts, "washer", 0, { x: WIDE - 62, y: sill, k: 1.5, as: wash ? "sit" : "none", look: pause ? [0, 0] : [-0.8, 0.9 + lick * 0.35], shut: pause ? 0 : 1, sing: pause ? 0 : 0.32, tail: calm ? 0 : Math.sin(t * 1.3) * 9, low: 0.1 });
}

export function Asking({ h, view, table, me, name, send, leaving }: { h: number; view: View; table: TableView; me: PlayerId; name: (id: PlayerId) => string; send: Send; leaving: Leaving }) {
  const { subject, ready, counting, go, patient, instead, nope, mine } = view;
  const { calm } = table;
  const locked = view.phase === "lock";
  const seats = table.seats.filter((s) => !s.gone);
  const plan = askPlan(h, seats.length);
  const { mine: hole, sill, top } = plan;

  /* ---- my number ---- */
  const [number, wish] = useWish<number | null>(table, mine?.number ?? null, (n) => send({ type: "number", n: n ?? 0 }));
  const [typed, setTyped] = useState("");
  const [fixing, setFixing] = useState(false);
  const [held, setHeld] = useState(false);
  const open = !locked && !leaving && (number === null || fixing);
  /** "There are only 7" needs somebody who tries 12. */
  const longest = Math.min(3, String(subject.most).length + (subject.only ? 1 : 0));
  const parts = useParts();
  const blink = () => {
    // The whole window at once, so that nobody can tell which pane it was.
    if (calm) parts.at("blink")?.animate?.([{ opacity: 0.25 }, { opacity: 0 }], { duration: 260 });
    else parts.at("blink")?.animate?.([{ opacity: 0.6 }, { opacity: 0 }], { duration: 170 });
    sound.click();
  };
  const press = (key: string) => {
    blink();
    setTyped((was) => (key === "back" ? was.slice(0, -1) : was.length >= longest ? was : was === "0" ? key : was + key));
  };
  const turned = useRef(-TWICE);
  const enter = () => {
    if (!typed || performance.now() - turned.current < TWICE) return;
    turned.current = performance.now();
    wish(Number(typed));
    setFixing(false);
  };
  const fix = () => {
    if (performance.now() - turned.current < TWICE) return;
    turned.current = performance.now();
    setTyped(number === null ? "" : String(number));
    setFixing(true);
    setHeld(false);
  };
  const { seconds } = useClock(table);
  const late = open && typed !== "" && !patient && seconds !== null && seconds > 0 && seconds <= LATE;

  /* ---- the blind ---- */
  const blind = useRef<BlindNow>({ k: open ? 0 : 1, peek: 0, at: 0 });
  const wash = patient && !open;
  const peeks = held && !open && !locked && !leaving;
  useFrames(table, () => playWindow(parts, blind.current, { down: !open, held: peeks, top, high: hole.h, sill: sill.y, wash, calm }));

  /* ---- lights ---- */
  /** So many of them have gone out again, on all phones at once. */
  const out = useBeats(table, go ? seats.map((_, i) => ((i + 1) * 1.5) / seats.length) : [], () => sound.click(), `${table.step}:${go}`);

  const waiting = countingLine(counting, name, me);
  const big = locked ? "Time." : go ? "Here we go." : patient ? patienceLine(counting, name, me) : (waiting ?? "One moment.");
  const note = noteLine({ n: view.n, times: view.times, look: subject.look, instead });
  const askSize = fitIn(subject.ask, plan.ask, { most: plan.ask.h > 70 ? 31 : 27, least: 18 });

  return (
    <div className="nine-cats-place" data-leaving={leaving ?? undefined}>
      <Distance />
      <div className="nine-cats-layer" style={{ transform: move(0, plan.roof) }}>
        <House />
      </div>
      <p className="nine-cats-count">
        {view.n} of {view.of}
      </p>
      {!locked && !go && nope.open && !leaving && (
        <button type="button" className="nine-cats-nope" data-testid="nope" disabled={mine?.nope} onClick={() => void send({ type: "nope" })}>
          <span>{mine?.nope ? "Noted. One more and it's gone." : "Not this one"}</span>
        </button>
      )}
      <h1 className="nine-cats-ask" style={{ ...boxed(plan.ask), fontSize: u(askSize) }}>
        <span>{subject.ask}</span>
      </h1>
      {note && (
        <p className="nine-cats-note" style={{ top: u(plan.note), fontSize: u(sizeFor(note, WIDE - 28, { most: 16, least: 13 })) }}>
          {note}
        </p>
      )}

      {/* Everybody's window: the light is on when their number is in. */}
      {seats.map((s, i) => {
        const b = plan.minis[i];
        const lit = ready.includes(s.id) && !locked && i >= out;
        return (
          <div key={s.id} className="nine-cats-mini" data-lit={lit ? "" : undefined} style={boxed(b)} role="img" aria-label={`${s.name}: ${lit ? "ready" : "still counting"}`}>
            <Prop>
              <path d={opening(b.w, b.h)} fill="#2a1f54" />
            </Prop>
            <span className="nine-cats-mini-light">
              <Prop>
                <path d={opening(b.w, b.h)} fill={LIGHT} />
              </Prop>
            </span>
            <span className="nine-cats-mini-face" style={{ width: u(b.w), height: u(b.w) }}>
              <Portrait index={s.avatar} mood="deadpan" />
            </span>
            <Stones w={b.w} h={b.h} sill={8} lip={4} low />
          </div>
        );
      })}

      {/* My window */}
      <div className="nine-cats-hole" style={boxed(hole)}>
        <Room w={hole.w} h={hole.h} plain />
        {open ? (
          <>
            <p className="nine-cats-typed" style={{ height: u(top) }}>
              {typed}
              <i aria-hidden />
            </p>
            <div className="nine-cats-keys" style={{ top: u(top) }}>
              {KEYS.map((key) =>
                key === "cat" ? (
                  <span key={key} aria-hidden>
                    <PeepingCat calm={calm} />
                  </span>
                ) : (
                  <Pad key={key} testid={key === "back" ? "delete" : `key-${key}`} label={key === "back" ? "Delete" : key} onDown={() => press(key)}>
                    {key === "back" ? <BackSign /> : key}
                  </Pad>
                ),
              )}
            </div>
            <Muntins w={hole.w} h={hole.h} top={top} />
            <span ref={parts.hold("blink")} className="nine-cats-blink" />
          </>
        ) : (
          number !== null && (
            <p className="nine-cats-typed" style={{ height: u(top) }}>
              {peeks ? number : ""}
            </p>
          )
        )}
        <div ref={parts.hold("blind")} className="nine-cats-blind">
          <Blind w={hole.w} h={hole.h} step={(hole.h - 8) / 17} />
          {!open && (
            <div className="nine-cats-blind-words" data-over-cat={wash ? "" : undefined}>
              <strong style={{ fontSize: u(fitIn(said(big), { w: hole.w - 40, h: hole.h * (wash ? 0.42 : 0.55) }, { most: wash ? 32 : 40, least: 20 })) }}>
                <Said text={big} />
              </strong>
              {!locked && number !== null && <span>It&apos;s in. Hold to look.</span>}
            </div>
          )}
        </div>
        {!open && !locked && number !== null && !leaving && <Pad testid="look" label="Hold to look at your number" className="nine-cats-look" onDown={() => setHeld(true)} onUp={() => setHeld(false)} />}
      </div>
      <Spot x={hole.x} y={hole.y}>
        <Stones w={hole.w} h={hole.h} sill={0} lip={12} />
      </Spot>

      <div className="nine-cats-sill" style={boxed(sill)}>
        {locked || leaving ? (
          <SillButton w={sill.w} h={sill.h} />
        ) : open ? (
          <button key="enter" type="button" data-testid="enter" data-go data-late={late ? "" : undefined} className="nine-cats-enter" aria-disabled={!typed} onClick={enter}>
            <SillButton w={sill.w} h={sill.h} on={typed !== ""} />
            <span>{enterLabel(typed === "" ? null : Number(typed), subject.wild)}</span>
          </button>
        ) : (
          <button key="fix" type="button" data-testid="fix" className="nine-cats-enter" onClick={fix}>
            <SillButton w={sill.w} h={sill.h} />
            <span>Fix it</span>
          </button>
        )}
      </div>
      <Cat i={0} parts={parts} name="washer" z={6} />
    </div>
  );
}

/** The wood between the panes. */
function Muntins({ w, h, top }: { w: number; h: number; top: number }) {
  const row = (h - top) / 4;
  const bar = { stroke: "#cdb9de", strokeWidth: 7 } as const;
  const edge = { stroke: ink.stroke, strokeWidth: 13 } as const;
  const lines = `M0 ${top}H${w}M0 ${top + row}H${w}M0 ${top + 2 * row}H${w}M0 ${top + 3 * row}H${w}M${w / 3} ${top}V${h}M${(2 * w) / 3} ${top}V${h}`;
  return (
    <Prop className="nine-cats-muntins">
      <path d={lines} {...edge} />
      <path d={lines} {...bar} />
    </Prop>
  );
}

const BackSign = () => (
  <svg viewBox="0 0 34 24" aria-hidden className="nine-cats-back">
    <path d="M12 3H31V21H12L3 12z" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round" />
    <path d="M17 8l8 8M25 8l-8 8" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
  </svg>
);

/** In the pane that no key needs. It doesn't say anything either. */
function PeepingCat({ calm }: { calm: boolean }) {
  return (
    <svg viewBox="-54 -46 108 46" aria-hidden className="nine-cats-peep" data-calm={calm ? "" : undefined}>
      <path d="M-26 2C-30 -14 -29 -28 -27 -40L-11 -28Q0 -31 11 -28L27 -40C29 -28 30 -14 26 2z" fill="#1f1440" stroke={ink.stroke} strokeWidth="3" strokeLinejoin="round" />
      <g>
        <ellipse cx="-11" cy="-11" rx="8" ry="8" fill={LIGHT} />
        <ellipse cx="11" cy="-11" rx="8" ry="8" fill={LIGHT} />
        <ellipse cx="-11" cy="-10" rx="2.800" ry="6.500" fill={ink.stroke} />
        <ellipse cx="11" cy="-10" rx="2.800" ry="6.500" fill={ink.stroke} />
        <path d="M-21 -21H-1V-14.500L-21 -15.500zM21 -21H1V-14.500L21 -15.500z" fill="#1f1440" />
      </g>
    </svg>
  );
}

/** The sill is a stone, and a button. */
function SillButton({ w, h, on }: { w: number; h: number; on?: boolean }) {
  return (
    <Prop>
      <path d={`M2 3L${w - 3} 0L${w} ${h - 13}L${w - 13} ${h}H12L0 ${h - 11}z`} fill={on ? "#a87a2c" : "#8a75aa"} {...ink} strokeWidth="4" />
      <path d={`M2 3L${w - 3} 0L${w} ${h - 13}L0 ${h - 11}z`} fill={on ? LIGHT : "#cdb9de"} {...ink} strokeWidth="4" />
    </Prop>
  );
}
