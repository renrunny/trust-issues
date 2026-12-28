"use client";

/**
 * My own table, in the lower half of the phone: the photographs of whoever I
 * am paid for, my newspaper, and now and then a key. The photographs are the
 * button of the game. Everything secret is there only as long as a thumb is
 * down on it.
 */

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { Glove, memberOf } from "@/components/cast/Character";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { Pad } from "@/party";
import { trembling } from "./lobby";
import { at, box, u } from "./move";
import { Folded, Heap, Nut } from "./papers";
import { Body, LOOKS } from "./people";
import type { Mine, Offered } from "./rules";
import { WIDE, type Lower } from "./stage";
import { backLine, DID, fitBox, fitLine, HOLD, MASTHEAD, paysLine, SWAP, TAKE } from "./words";

/** An iPhone shows a magnifying glass over a thumb that stays put, unless the touch is taken away from it. */
function noLoupe(el: HTMLElement | null) {
  const mine = (e: TouchEvent) => e.cancelable && e.preventDefault();
  el?.addEventListener("touchstart", mine, { passive: false });
  return () => el?.removeEventListener("touchstart", mine);
}

/* ------------------------------------------------------------------ */
/* The line of the moment                                              */
/* ------------------------------------------------------------------ */

/** One thing to read, and at most one below it. Keeps its place. */
export function Words({ at: lower, big, small, calm, loud, counts }: { at: Pick<Lower, "line" | "lineHigh">; big: string; small?: string; calm: boolean; /** It is for everybody, and nobody expected it. */ loud?: boolean; /** It is a clock: the same line, with another number in it every second. */ counts?: boolean }) {
  const { line, lineHigh } = lower;
  const wide = WIDE - 28;
  return (
    <div className="just-do-words" data-counts={counts ? "" : undefined} style={box(14, line, wide, lineHigh)} role={counts ? undefined : "status"}>
      <p key={counts ? "clock" : big} className={cx(small && "just-do-loud", calm ? "animate-fade" : "just-do-in")} style={{ fontSize: u(small ? fitLine(big, wide, loud ? 31 : 25) : fitBox(big, wide, lineHigh - 2, 21, 15, 1.14)) }}>
        {big}
      </p>
      {small && (
        <p key={small} className="just-do-small" style={{ fontSize: u(fitLine(small, wide, 16.5)) }}>
          {small}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Who did it                                                          */
/* ------------------------------------------------------------------ */

function Portrait({ avatar }: { avatar: number }) {
  const { crop } = memberOf(avatar);
  const w = crop.w * 0.98;
  return (
    <svg viewBox={`${crop.x - w / 2} ${crop.y - w / 2} ${w} ${w}`} preserveAspectRatio="xMidYMid meet" aria-hidden>
      <Body avatar={avatar} look={LOOKS.calm} legs={false} />
    </svg>
  );
}

const TILT = [-1.4, 1.1, -0.8, 1.5];

/**
 * The faces. One is as wide as the table, so that it can be hit without
 * looking, and says itself what it is for. `wait` are the seconds until my
 * phone has rested, `sent` is the one whose tap is on its way. They never move
 * and never go.
 */
export function Suspects({ table, lower, ids, wait, sent, off, onTap }: { table: TableView; lower: Lower; ids: readonly PlayerId[]; wait: number; sent: PlayerId | null; /** Not yet, or not any more. */ off: boolean; onTap: (id: PlayerId) => void }) {
  const { who, whoHigh } = lower;
  const n = ids.length;
  const resting = wait > 0;
  const cols = n === 4 ? 2 : Math.max(1, n);
  const rows = n === 4 ? 2 : 1;
  const gap = 8;
  const w = (WIDE - 20 - (cols - 1) * gap) / cols;
  const h = (whoHigh - (rows - 1) * gap) / rows;
  const flat = n === 1 || n === 4;
  /** How wide the picture is where the name stands beside it. */
  const shot = h * (n === 1 ? 1.18 : 0.96);
  const names = ids.map((id) => table.who(id).name);
  const size = flat ? 0 : Math.min(18, ...names.map((name) => fitLine(name, w - 24, 18)));
  return (
    <>
      {ids.map((id, i) => {
        const s = table.who(id);
        const words = w - shot - 24;
        return (
          <button
            key={id}
            type="button"
            data-testid={`saw-${id}`}
            aria-label={`${s.name} just did it`}
            className="just-do-photo"
            data-flat={flat ? "" : undefined}
            data-rest={resting || off ? "" : undefined}
            data-sent={sent === id ? "" : undefined}
            disabled={resting || off || sent !== null}
            onClick={() => onTap(id)}
            style={{ ...box(10 + (i % cols) * (w + gap), who + Math.floor(i / cols) * (h + gap), w, h), "--tilt": `${n === 1 ? -0.7 : n === 4 ? TILT[i] * 0.6 : TILT[i]}deg` } as CSSProperties}
          >
            <span className="just-do-print">
              <span className="just-do-shot" style={flat ? { width: u(shot) } : undefined}>
                <Portrait avatar={s.avatar} />
              </span>
              {n === 1 ? (
                <span className="just-do-says">
                  <span style={{ fontSize: u(fitLine(s.name, words, 24, 15)) }}>{s.name}</span>
                  <b style={{ fontSize: u(resting ? 25 : 41) }}>{resting ? backLine(wait) : DID}</b>
                </span>
              ) : (
                <span className="just-do-name" style={{ fontSize: u(n === 4 ? fitBox(s.name, words, h - 10, 20, 13) : size) }}>
                  {s.name}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* My newspaper                                                        */
/* ------------------------------------------------------------------ */

/** A folded newspaper to lay a thumb on. Tells whether one is there. */
export function FoldedPaper({ style, testid, label, onHold, lifted, dim, children }: { style: CSSProperties; testid: string; label: string; onHold: (down: boolean) => void; lifted?: boolean; dim?: boolean; children: ReactNode }) {
  const [down, setDown] = useState(false);
  const hold = (on: boolean) => {
    setDown(on);
    onHold(on);
  };
  return (
    <div ref={noLoupe} style={style}>
      <Pad testid={testid} label={label} onDown={() => hold(true)} onUp={() => hold(false)} className="just-do-pad">
        <span className="just-do-folded" data-lifted={lifted ? "" : undefined} data-pressed={down ? "" : undefined} data-dim={dim ? "" : undefined}>
          <svg viewBox="-84 -54 168 110" preserveAspectRatio="none" aria-hidden>
            <Folded />
          </svg>
          {children}
        </span>
      </Pad>
    </div>
  );
}

/** What stands in it, above the thumb. `y` is where the thumb begins. */
export function OpenPaper({ habit, y, foot, calm, nib }: { habit: Offered; y: number; foot?: string; calm: boolean; /** Where on the phone the thumb is, across. */ nib: number }) {
  const w = WIDE - 16;
  const text = fitBox(habit.text, w - 52, 104, 37, 22);
  return (
    <div className={cx("just-do-open", calm && "animate-fade")} data-testid="open-paper" style={{ ...box(8, 0, w, y), "--nib": u(nib - 8) } as CSSProperties}>
      <div className={calm ? undefined : "just-do-unfold"}>
        <p className="just-do-mast">{MASTHEAD}</p>
        <h2 style={{ fontSize: u(text) }}>{habit.text}</h2>
        {habit.note && <p className="just-do-note" style={{ fontSize: u(fitBox(habit.note, w - 56, 46, 18, 15, 1.2)) }}>{habit.note}</p>}
        <p className="just-do-foot">
          <span className="just-do-pays">
            <Nuts n={habit.pays} />
            {paysLine(habit.pays)}
          </span>
          {foot && <span style={{ fontSize: u(fitBox(foot, w - 170, 38, 16, 13, 1.15)) }}>{foot}</span>}
        </p>
      </div>
    </div>
  );
}

function Nuts({ n }: { n: number }) {
  return (
    <svg className="just-do-nuts" viewBox={`-18 -10 ${n * 22 + 14} 20`} style={{ width: `${(n * 22 + 14) / 20}em` }} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${i * 22} 0) rotate(${[-14, 12, -6, 18, -10, 8][i % 6]})`}>
          <Nut />
        </g>
      ))}
    </svg>
  );
}

/** For so many seconds after the thumb has gone I may give up a habit that doesn't pay. */
const SWAP_MS = 6000;

/** Where my newspaper lies. */
const mineAt = ({ mine, mineHigh }: Lower) => box(8, mine, 142, mineHigh);

/** What it says on it. On everybody's the same. */
const COVER = (
  <>
    <span className="just-do-mast">{MASTHEAD}</span>
    <b style={{ fontSize: u(19) }}>{HOLD}</b>
  </>
);

/** Somebody has just said it to my face. My newspaper is the only thing that is still in the light, and it knows what is coming. */
export function Trembling({ lower, calm, since }: { lower: Lower; calm: boolean; since: number }) {
  return (
    <div className="just-do-mine" style={mineAt(lower)} aria-hidden>
      <span className="just-do-folded" style={calm ? undefined : trembling(since)}>
        <svg viewBox="-84 -54 168 110" preserveAspectRatio="none">
          <Folded />
        </svg>
        {COVER}
      </span>
    </div>
  );
}

/** My habit, folded, and my peanuts beside it. */
export function MyPaper({ habit, foot, lower, pile, canSwap, busy, onSwap, onHold, calm }: { habit: Mine["habit"]; foot: string; lower: Lower; pile: number; canSwap: boolean; busy: boolean; onSwap: () => void; onHold: (down: boolean) => void; calm: boolean }) {
  const { mine, mineHigh } = lower;
  const [down, setDown] = useState(false);
  const [offer, setOffer] = useState(false);
  useEffect(() => {
    if (!offer) return;
    const timer = setTimeout(() => setOffer(false), SWAP_MS);
    return () => clearTimeout(timer);
  }, [offer]);
  const hold = (on: boolean) => {
    setDown(on);
    onHold(on);
    setOffer(!on && canSwap);
  };
  return (
    <>
      {habit && (
        <FoldedPaper testid="my-paper" label="Hold to read your habit" style={mineAt(lower)} onHold={hold}>
          {COVER}
        </FoldedPaper>
      )}
      {!(offer && canSwap) && (
        <>
          <svg style={box(158, mine - 4, 88, mineHigh - 16)} viewBox="-60 -62 120 74" aria-hidden>
            <Heap n={pile} />
          </svg>
          <p className="just-do-label" style={{ ...box(158, 0, 88, 20), transform: at(158, mine + mineHigh - 21), fontSize: u(16) }}>
            You <b>{pile}</b>
          </p>
        </>
      )}
      {offer && canSwap && habit && (
        <button type="button" data-testid="swap" className={cx("just-do-swap", !calm && "just-do-in")} style={box(158, mine + 4, 88, mineHigh - 8)} disabled={busy} onClick={onSwap}>
          {SWAP}
        </button>
      )}
      {down && habit && <OpenPaper habit={habit} foot={foot} y={mine - 6} calm={calm} nib={78} />}
    </>
  );
}

/** "I know Dana's": the key to somebody's room. It isn't there as long as it opens nothing. */
export function Key({ text, lower, onTap, calm }: { text: string; lower: Lower; onTap: () => void; calm: boolean }) {
  const { mine, mineHigh } = lower;
  const w = 146;
  /** The words end well before the hole. */
  const words = w - 53;
  const size = Math.min(18, ...text.split(" ").map((x) => words / (ems(x) + 0.1)), fitBox(text, words, mineHigh - 12, 18, 13));
  return (
    <button type="button" data-testid="know" className="just-do-key" style={box(WIDE - w - 6, mine, w, mineHigh)} onClick={onTap}>
      <span className={calm ? undefined : "just-do-slide"}>
        <svg viewBox="0 0 146 64" preserveAspectRatio="none" aria-hidden>
          <path d="M8 14Q8 5 17 5H124Q140 14 142 32Q140 50 124 59H17Q8 59 8 50z" fill="#27161f" opacity=".6" transform="translate(1 3)" />
          <path d="M6 12Q6 3 15 3H122Q138 12 141 30Q138 48 122 57H15Q6 57 6 48z" fill="#c8963e" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="126" cy="30" r="6" fill="#27161f" stroke={INK} strokeWidth="2.5" />
        </svg>
        <b style={{ fontSize: u(size) }}>{text}</b>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Three habits to choose from                                         */
/* ------------------------------------------------------------------ */

/** A hand that shows how it's done: it comes down on a newspaper, stays, and the paper gives. Until somebody has understood. */
function Hint({ x, y }: { x: number; y: number }) {
  return (
    <div className="just-do-shows" style={box(x, y, 60, 60)} aria-hidden>
      <span>
        <svg viewBox="-30 -30 60 60">
          <g transform="rotate(-72) scale(1.35)">
            <path d="M-46 3H-14" stroke={INK} strokeWidth="17" />
            <path d="M-46 3H-14" stroke="#7b2f41" strokeWidth="9" />
            <Glove x={0} y={0} finger />
          </g>
        </svg>
      </span>
    </div>
  );
}

export function Pick({ offer, lower, h, busy, onTake, onHold, calm }: { offer: readonly Offered[]; lower: Lower; h: number; busy: boolean; onTake: (n: number) => void; onHold: (down: boolean) => void; calm: boolean }) {
  const [down, setDown] = useState<number | null>(null);
  const [read, setRead] = useState<number | null>(null);
  const top = lower.who + 2;
  const button = 54;
  const high = h - top - button - 16;
  const w = (WIDE - 16 - 2 * 6) / 3;
  const x = (i: number) => 8 + i * (w + 6);
  const wide = 176;
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  return (
    <>
      {offer.map((o, i) => (
        <FoldedPaper
          key={i}
          testid={`offer-${i}`}
          label={`Hold to read a habit that pays ${o.pays}`}
          style={box(x(i), top, w, high)}
          lifted={read === i}
          dim={read !== null && read !== i && down === null}
          onHold={(on) => {
            onHold(on);
            if (on) {
              setDown(i);
              setRead(i);
            } else setDown((d) => (d === i ? null : d));
          }}
        >
          {high > 150 && (
            <span className="just-do-mast just-do-top" style={{ paddingTop: u(high * 0.085) }}>
              {MASTHEAD}
            </span>
          )}
          <b className="just-do-hold" style={{ fontSize: u(27), paddingTop: u(high > 150 ? 2 : high * 0.08) }}>
            Hold
            <br />
            to read
          </b>
          <span className="just-do-pays just-do-price" style={{ fontSize: u(16), marginBottom: u(high * 0.16) }}>
            <Nuts n={o.pays} />
            {paysLine(o.pays)}
          </span>
        </FoldedPaper>
      ))}
      {read === null && !calm && <Hint x={x(1) + w / 2 + 14} y={top + high - 14} />}
      {read !== null && (
        <button
          key={read}
          type="button"
          data-testid="take"
          data-go
          className={cx("just-do-take", !calm && "just-do-in")}
          disabled={busy || down !== null}
          style={{ ...box(Math.min(WIDE - wide - 8, Math.max(8, x(read) + w / 2 - wide / 2)), top + high + 8, wide, button), "--nib": u(x(read) + w / 2 - Math.min(WIDE - wide - 8, Math.max(8, x(read) + w / 2 - wide / 2))) } as CSSProperties}
          onClick={() => onTake(read)}
        >
          {TAKE}
        </button>
      )}
      {down !== null && <OpenPaper habit={offer[down]} y={top - 4} calm={calm} nib={x(down) + w / 2} />}
    </>
  );
}
