"use client";

/** The end of the night: Miss Direction reads every palm, from last place up, and then everybody can see the lot. */

import type { Beat, Palm } from "../types";
import { HandArt } from "../cast/Hand";
import { memberOf } from "../cast/cast";
import { Avatar, cx, fmt, ordinal } from "../ui";
import { Actor, aliasOf, Kicker, useCountUp, useLater, useTv } from "./bits";
import { BEAT_TIMING } from "./hooks";

const LINES = [
  { key: "heart", label: "Heart line", colour: "#e0263c", d: "M-54 -20 C-32 -42 8 -42 46 -26" },
  { key: "head", label: "Head line", colour: "#0f8b8d", d: "M-54 8 C-24 -4 14 6 42 30" },
  { key: "life", label: "Life line", colour: "#7b4bd6", d: "M-36 -26 C-56 4 -44 42 -22 60" },
] as const;

/** A palm, face down for once, with its lines drawn on. */
function PalmArt({ hand }: { hand: number }) {
  return (
    <svg viewBox="-135 -178 270 300" className="h-[31rem] w-[28rem] shrink-0 overflow-visible" aria-hidden>
      <HandArt who={memberOf(hand)} pose="open" mood={null} cuff={44} />
      {LINES.map((line, i) => (
        <path key={line.key} className="fc-palm-line" pathLength={1} d={line.d} fill="none" stroke={line.colour} strokeWidth={8} strokeLinecap="round" style={{ animationDelay: `${0.8 + i * 1.2}s` }} />
      ))}
    </svg>
  );
}

function PalmBeat({ palm }: { palm: Palm }) {
  const { who } = useTv();
  const p = who(palm.id);
  return (
    <div className="flex flex-1 items-center gap-6">
      <div className="flex shrink-0 flex-col items-center">
        <PalmArt hand={p.hand} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <Kicker>
          {ordinal(palm.place)} place · {fmt(palm.score)} points
        </Kicker>
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h1 className="fc-font-display animate-drop text-[4.6rem] leading-none">{p.name}</h1>
          <p className="text-[1.4rem] font-bold opacity-80">played by {aliasOf(p)}</p>
        </div>
        <p className="fc-font-display text-gold animate-rise text-[2.4rem] leading-tight" style={{ animationDelay: "0.4s" }}>
          &ldquo;{palm.title}&rdquo;
        </p>
        <ul className="flex flex-col gap-2">
          {LINES.map((line, i) => (
            <li key={line.key} className="fc-card animate-rise flex items-center gap-4 px-4 py-2 text-[1.35rem] leading-snug" style={{ animationDelay: `${1.2 + i * 1.2}s` }}>
              <span className="size-[1.1rem] shrink-0 rounded-full" style={{ background: line.colour }} />
              <strong className="w-[7.4rem] shrink-0 font-black">{line.label}</strong>
              <span className="font-medium">{palm[line.key]}</span>
            </li>
          ))}
        </ul>
        <p className="animate-rise text-[1.5rem] leading-snug font-bold italic" style={{ animationDelay: "5s" }}>
          Your fortune: {palm.fortune}
        </p>
      </div>
    </div>
  );
}

const BITS = ["#e0263c", "#ffc531", "#0f8b8d", "#7b4bd6", "#fff1d0"];

export function Confetti() {
  return (
    <div className="fc-cover z-20 overflow-hidden" aria-hidden>
      {Array.from({ length: 56 }, (_, i) => (
        <span
          key={i}
          className="fc-confetti"
          style={
            {
              left: `${(i * 37) % 100}%`,
              background: BITS[i % BITS.length],
              animationDelay: `${1 + ((i * 13) % 30) / 12}s`,
              "--drift": `${((i * 29) % 12) - 6}rem`,
              "--spin": `${360 + ((i * 71) % 720)}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

function Total({ to }: { to: number }) {
  const { calm } = useTv();
  return <>{fmt(useCountUp(0, to, { calm, delay: BEAT_TIMING.drumRoll * 1000, duration: 1200 }))}</>;
}

function WinnerBeat({ beat }: { beat: Extract<Beat, { t: "winner" }> }) {
  const { who } = useTv();
  const open = useLater(BEAT_TIMING.drumRoll);
  const winners = beat.palms.filter((p) => p.place === 1);
  const palm = winners[0];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <Kicker>{winners.length > 1 ? "It's a tie" : "And the last hand standing"}</Kicker>
      {open ? (
        <>
          <h1 className="fc-font-display fc-outlined animate-pop text-[7.4rem] leading-none" style={{ color: "var(--color-gold)" }}>
            {winners.map((w) => who(w.id).name).join(" & ")}
          </h1>
          <div className="flex items-end gap-8">
            {winners.map((w) => (
              <Actor key={w.id} id={w.id} size={winners.length > 1 ? 10 : 12.5} cuff={50} pose="jazz" mood="laugh" handClass="fc-hand-up" idle />
            ))}
            {winners.length === 1 && (
              <div className="fc-card animate-rise mb-4 flex max-w-[34rem] flex-col gap-2 px-6 py-4 text-left text-[1.35rem] leading-snug" style={{ animationDelay: "0.8s" }}>
                <p className="fc-font-display fc-text-red text-[1.9rem]">&ldquo;{palm.title}&rdquo;</p>
                {LINES.map((line) => (
                  <p key={line.key} className="flex items-baseline gap-3">
                    <span className="size-[0.9rem] shrink-0 rounded-full" style={{ background: line.colour }} />
                    <span>{palm[line.key]}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
          <p className="tabular text-[2.6rem] font-black">
            <Total to={palm.score} /> points
          </p>
        </>
      ) : (
        <h1 className="fc-font-display animate-pulse-soft text-[6rem] leading-none">is...</h1>
      )}
    </div>
  );
}

export function Finale() {
  const { view } = useTv();
  const beat = view.beats.at(-1);
  if (beat?.t === "palm") return <PalmBeat key={view.seq} palm={beat.palm} />;
  if (beat?.t === "winner") return <WinnerBeat key={view.seq} beat={beat} />;
  return null;
}

/** What stays up afterwards, for as long as people want to read it to each other. */
export function Palms({ palms }: { palms: Palm[] }) {
  const { who } = useTv();
  const n = palms.length;
  const cols = n <= 4 ? n : Math.ceil(n / 2);
  const small = n > 4;
  return (
    <div className="flex flex-1 flex-col justify-center gap-5">
      <h1 className="fc-font-display text-[3.4rem] leading-none">Tonight&apos;s palms</h1>
      <ul className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(1, cols)}, minmax(0, 1fr))` }}>
        {palms.map((palm) => {
          const p = who(palm.id);
          return (
            <li key={palm.id} className={cx("fc-card animate-rise flex flex-col gap-2 p-4 leading-snug", small ? "text-[1.3rem]" : "text-[1.4rem]")} style={palm.place === 1 ? { background: "#ffe9a8" } : undefined}>
              <span className="flex items-center gap-3">
                <Avatar index={p.hand} mood={palm.place === 1 ? "laugh" : "grin"} style={{ fontSize: small ? "1.8rem" : "2.6rem" }} />
                <span className="min-w-0">
                  <span className={cx("block truncate font-black", small ? "text-[1.5rem]" : "text-[2rem]")}>{p.name}</span>
                  <span className="tabular block font-bold">
                    {ordinal(palm.place)} · {fmt(palm.score)}
                  </span>
                </span>
              </span>
              <strong className="fc-font-display fc-text-red text-[1.2em] leading-tight font-normal">&ldquo;{palm.title}&rdquo;</strong>
              {/* On a full table the whole palm would be too small to read from the sofa: the first line has the promises. */}
              {(small ? LINES.slice(0, 1) : LINES).map((line) => (
                <span key={line.key} className="flex items-baseline gap-2">
                  <span className="size-[0.7rem] shrink-0 rounded-full" style={{ background: line.colour }} />
                  <span>{palm[line.key]}</span>
                </span>
              ))}
              {!small && <em className="mt-auto pt-1 font-bold">{palm.fortune}</em>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
