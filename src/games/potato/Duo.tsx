"use client";

/** Potato and Remote on their plinth: takes an act, a function from time to poses, and moves the two and their props through it. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { lerp, ramp, useFrames } from "@/party";
import { move, put, rem } from "./bits";
import type { PotatoAct, PropKind, RemoteAct, Shown } from "./demos";
import { Potato, Remote } from "./guides";
import { DUO, PLINTH } from "./stage";
import { Hammer, Megaphone, Shoe } from "./world";

const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Seconds from one act to the next. */
const BLEND = 0.4;

const PROPS: Record<PropKind, ReactNode> = {
  batteries: (
    <g>
      {[-13, 13].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M-9 0V-32H9V0z" fill="#ffcc3d" {...ink} />
          <path d="M-9 0V-13H9V0z" fill="#3a4057" {...ink} />
          <path d="M-4 -32v-5H4v5" fill="#dfe5ec" {...ink} />
        </g>
      ))}
    </g>
  ),
  noise: <path d="M-72 -8q-14 -16 0 -32M-90 2q-24 -26 0 -52M72 -8q14 -16 0 -32M90 2q24 -26 0 -52" fill="none" stroke="#fff6dd" strokeWidth="6" strokeLinecap="round" />,
  glass: (
    <g>
      <path d="M-19 19L-46 44" stroke={INK} strokeWidth="15" strokeLinecap="round" />
      <path d="M-22 22L-46 44" stroke="#8a5a34" strokeWidth="7" strokeLinecap="round" />
      <circle r="27" fill="#cfeef5" fillOpacity=".55" stroke={INK} strokeWidth="13" />
      <circle r="27" fill="none" stroke="#e8b84a" strokeWidth="5" />
    </g>
  ),
  ball: (
    <g>
      <circle r="20" fill="#e9eef2" {...ink} />
      <path d="M-17 -8q17 8 33 -2M-10 -17q4 20 -4 34M7 -18q8 18 2 36" fill="none" stroke="#b7c0ca" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  ),
  flag: (
    <g>
      <path d="M0 0V-150" stroke={INK} strokeWidth="10" strokeLinecap="round" />
      <path d="M0 -2V-148" stroke="#c9b48c" strokeWidth="3" />
      <path d="M-3 -148H-54V-108H-3z" fill="#fff6dd" {...ink} />
      <path d="M-54 -148h17v13h-17zM-20 -148h17v13h-17zM-37 -135h17v14h-17zM-54 -121h17v13h-17zM-20 -121h17v13h-17z" fill={INK} />
    </g>
  ),
  plank: (
    <g>
      <path d="M0 -14H196V0H0z" fill="#a9743f" {...ink} />
      <path d="M12 -7H70M96 -7H180" stroke="#7a5230" strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  wind: <path d="M-90 -40H40q22 0 20 -17t-22 -8M-120 -8H76q22 0 22 16t-22 10M-70 26H16" fill="none" stroke="#e9f4f2" strokeWidth="6" strokeLinecap="round" opacity=".85" />,
  shoe: <Shoe />,
  shade: (
    <g>
      <path d="M-24 -46H24L46 4H-46z" fill="#f0a35e" {...ink} />
      <path d="M-24 -46H24L28 -37H-28zM-42 -6H42L46 4H-46z" fill="#fff6dd" {...ink} strokeWidth="3.5" />
    </g>
  ),
  megaphone: <Megaphone />,
  sign: (
    <g>
      <path d="M0 0V-70" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <path d="M0 -2V-66" stroke="#c9b48c" strokeWidth="4" />
      <path d="M0 -146L46 -66H-46z" fill="#ff5470" {...ink} strokeWidth="6" />
      <path d="M0 -122V-96" stroke="#fff6dd" strokeWidth="9" strokeLinecap="round" />
      <circle cy="-80" r="5" fill="#fff6dd" />
    </g>
  ),
  hammer: <Hammer />,
  tape: (
    <g>
      <path d="M-7 0V-184H7V0z" fill="#ffcc3d" {...ink} strokeWidth="4" />
      <path d="M-7 -20H0M-7 -40H3M-7 -60H0M-7 -80H3M-7 -100H0M-7 -120H3M-7 -140H0M-7 -160H3" stroke={INK} strokeWidth="3" />
    </g>
  ),
};

const lookOf = ({ p, r, props }: Shown) => ({
  p: { face: p.face, back: p.back },
  r: { face: r.face, l: r.l, r: r.r, fold: r.fold, lit: r.lit, back: r.back },
  props: props.map((x) => ({ kind: x.kind, behind: x.behind })),
});

/** `act(t, now, since)`: seconds on the playhead, seconds of a clock that never stops, and seconds since this act came on. `name` changes with every new act; the two hop from one into the next. */
export function Duo({ table, name, act, away }: { table: TableView; name: string; act: (t: number, now: number, since: number) => Shown; /** Somebody else has the stage. */ away?: boolean }) {
  const { calm } = table;
  const box = useRef<HTMLDivElement>(null);
  const potato = useRef<HTMLDivElement>(null);
  const remote = useRef<HTMLDivElement>(null);
  const things = useRef<(HTMLDivElement | null)[]>([]);
  const [look, setLook] = useState(() => lookOf(act(0, 0, 0)));
  const drawn = useRef("");
  const last = useRef<{ p: PotatoAct; r: RemoteAct } | null>(null);
  const from = useRef<{ p: PotatoAct; r: RemoteAct; at: number } | null>(null);
  const began = useRef<number | null>(null);

  useEffect(() => {
    began.current = performance.now() / 1000;
    if (last.current) from.current = { ...last.current, at: performance.now() / 1000 };
    if (calm) box.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 350 });
  }, [name, calm]);

  useFrames(table, (t) => {
    const now = performance.now() / 1000;
    const shown = act(t, calm ? 0 : now, now - (began.current ?? now));
    const key = JSON.stringify(lookOf(shown));
    if (key !== drawn.current) {
      // In calm mode a new picture fades in.
      if (calm && drawn.current) box.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 350 });
      drawn.current = key;
      setLook(lookOf(shown));
    }
    const k = from.current && !calm ? ramp(now, from.current.at, from.current.at + BLEND) : 1;
    const blend = <A extends PotatoAct | RemoteAct>(a: A, b: A | undefined): A =>
      k >= 1 || !b ? a : { ...a, x: lerp(b.x, a.x, k), y: lerp(b.y, a.y, k) - 22 * Math.sin(k * Math.PI), turn: lerp(b.turn % 360, a.turn % 360, k), sx: lerp(Math.abs(b.sx), a.sx, k), sy: lerp(b.sy, a.sy, k) };
    const p = blend(shown.p, from.current?.p);
    const r = blend(shown.r, from.current?.r);
    last.current = { p, r };
    const at = (x: number, y: number) => move(PLINTH.x + x, PLINTH.top - 3 + y);
    put(potato.current, "display", p.hide ? "none" : "block");
    // Potato turns around its middle. It has no other way.
    put(potato.current, "transform", `${at(p.x, p.y)} translateY(-3rem) rotate(${p.turn.toFixed(1)}deg) translateY(3rem) scale(${p.sx.toFixed(3)},${p.sy.toFixed(3)})`);
    put(remote.current, "display", r.hide ? "none" : "block");
    put(remote.current, "transform", `${at(r.x, r.y)} rotate(${r.turn.toFixed(1)}deg) scale(${r.sx.toFixed(3)},${r.sy.toFixed(3)})`);
    shown.props.forEach((x, i) => {
      put(things.current[i], "display", x.hide ? "none" : "block");
      put(things.current[i], "transform", `${at(x.x, x.y)} rotate(${x.turn.toFixed(1)}deg) scale(${x.sx.toFixed(3)},${x.sy.toFixed(3)})`);
    });
  });

  return (
    <div className="potato-fades absolute inset-0" data-away={away ? "" : undefined} style={{ zIndex: 5 }}>
      <div ref={box} className="absolute inset-0" style={{ transform: `scale(${DUO})`, transformOrigin: `${rem(PLINTH.x)} ${rem(PLINTH.top)}` }}>
        {look.props.map((x, i) => (
          <div key={`${i}:${x.kind}`} ref={(el) => void (things.current[i] = el)} className="party-at" style={{ zIndex: x.behind ? 1 : 4, display: "none" }}>
            <svg viewBox="0 0 16 16" className="potato-prop" aria-hidden>
              {PROPS[x.kind]}
            </svg>
          </div>
        ))}
        <div ref={potato} className="party-at" style={{ zIndex: 2 }}>
          <svg viewBox="0 0 16 16" className="potato-prop" aria-hidden>
            <Potato {...look.p} />
          </svg>
        </div>
        <div ref={remote} className="party-at" style={{ zIndex: 3 }}>
          <svg viewBox="0 0 16 16" className="potato-prop" aria-hidden>
            <Remote {...look.r} />
          </svg>
        </div>
      </div>
    </div>
  );
}
