"use client";

/** Big Red Regret on the TV: the promises, the pot, a fuse with no clock on it, and the bang. */

import type { Beat, ButtonView } from "../types";
import { cx, fmt } from "../ui";
import { Actor, Clock, Kicker, PhoneCue, useTv } from "./bits";
import { HandsBeat, VowsBeat } from "./Promises";
import { Scores } from "./Scores";

const INK = "#1d1530";

function Vowing({ round }: { round: ButtonView }) {
  const n = round.participants.length;
  const size = n <= 4 ? 11 : n <= 6 ? 8.4 : 6.4;
  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Kicker>Big Red Regret · {fmt(round.pot)} points in the pot</Kicker>
          <h1 className="fc-font-display animate-drop text-[4.6rem] leading-none text-balance">Promise somebody you won&apos;t press it.</h1>
        </div>
        <Clock size={8.5} />
      </div>
      <ul className={cx("flex items-end justify-center", n > 8 ? "gap-2" : n > 6 ? "gap-4" : "gap-8")}>
        {round.participants.map((id) => {
          const done = round.done.includes(id);
          return (
            <li key={id}>
              <Actor
                id={id}
                size={size}
                cuff={50}
                pose={done ? "fist" : "open"}
                mood={done ? "sly" : "flat"}
                idle
                // Who promised whom is said out loud, all together, in a moment.
                note={<span className={cx("mt-2 block font-bold whitespace-nowrap", n > 8 ? "text-[1.15rem]" : "text-[1.3rem]")}>{done ? "has decided" : "thinking"}</span>}
              />
            </li>
          );
        })}
      </ul>
      <div className="flex justify-center">
        <PhoneCue>Pick who you&apos;re promising. A promise kept is 100 for each of you.</PhoneCue>
      </div>
    </div>
  );
}

function BigButton() {
  return (
    <svg viewBox="0 0 420 330" className="w-[27rem]" aria-hidden>
      <g stroke={INK} strokeWidth={10} strokeLinejoin="round">
        <path d="M20 230l46-44h288l46 44v76H20z" fill="#cbd2dc" />
        <path d="M20 230h380" />
        <g className="fc-red-throb" style={{ transformOrigin: "210px 206px" }}>
          <path d="M92 198v-72C92 66 148 34 210 34s118 32 118 92v72c-34 34-202 34-236 0z" fill="#e0263c" />
          <path d="M92 128c34 34 202 34 236 0" fill="none" />
          <path d="M136 84c18-16 42-22 66-22" fill="none" stroke="#fff" strokeLinecap="round" />
        </g>
      </g>
      <text x="210" y="284" textAnchor="middle" fontSize="38" fontWeight="900" fill={INK}>
        DO NOT PRESS
      </text>
    </svg>
  );
}

function Fuse() {
  return (
    <svg viewBox="0 0 360 120" className="w-[24rem]" aria-hidden>
      <path className="fc-fuse-cord" d="M10 96c60 10 74-60 128-60s54 62 108 52 40-52 74-58" stroke={INK} style={{ strokeWidth: 19, stroke: INK }} />
      <path className="fc-fuse-cord" d="M10 96c60 10 74-60 128-60s54 62 108 52 40-52 74-58" />
      <path className="fc-fuse-spark" d="M326 2l7 18 20-4-12 17 14 15-20-1-7 19-8-18-20 4 13-16-14-16 20 1z" fill="#ffc531" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    </svg>
  );
}

function Burning({ round }: { round: ButtonView }) {
  const report = round.report;
  return (
    <div className="flex flex-1 items-center gap-8">
      <div className="flex shrink-0 flex-col items-center gap-3">
        <Fuse />
        <BigButton />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <div>
          <Kicker>The fuse is burning</Kicker>
          <h1 className="fc-font-display text-[6.2rem] leading-none">{fmt(round.pot)}</h1>
          <p className="text-[1.8rem] font-bold">points in the pot. Nobody knows when it blows.</p>
        </div>
        <ul className="grid gap-2 text-[1.5rem] font-bold">
          <li>
            <strong className="text-gold">Nobody</strong> on the button: 300 each.
          </li>
          <li>
            <strong className="text-gold">One</strong> on the button: 1,000 for them. Nothing for you.
          </li>
          <li>
            <strong className="text-gold">Two or more:</strong> they lose 300 each. Everyone else gets 400.
          </li>
        </ul>
        <div className="min-h-[5rem]" role="status">
          {report ? (
            <p key={report.no} className="fc-ribbon animate-stamp text-[2rem]" style={report.thumb ? { background: "var(--color-red)", color: "#fff", "--stamp-tilt": "-1.5deg" } as React.CSSProperties : ({ "--stamp-tilt": "-1.5deg" } as React.CSSProperties)}>
              {report.thumb ? "There was a thumb on a button just now." : "No thumbs on any buttons just now."}
            </p>
          ) : (
            <p className="text-[1.6rem] font-bold">Only what your thumb is doing at the bang counts.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Bang({ beat }: { beat: Extract<Beat, { t: "bang" }> }) {
  const line =
    beat.count === 0
      ? "Nobody was pressing. Nobody!"
      : beat.count === 1
        ? "Exactly one thumb was on a button."
        : `${beat.count} thumbs were on buttons. ${beat.count === 2 ? "Both" : "All"} of them regret it.`;
  return (
    <div className="fc-quake flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <span className="fc-font-display fc-outlined animate-pop text-[15rem] leading-none" style={{ color: "var(--color-gold)" }}>
        BANG!
      </span>
      <p className="fc-ribbon animate-rise text-[2.4rem]" style={{ animationDelay: "1.3s" }}>
        {line}
      </p>
    </div>
  );
}

export function ButtonRound({ round }: { round: ButtonView }) {
  const { view } = useTv();
  const beat = round.beats.at(-1);
  if (round.step === "vow") return <Vowing round={round} />;
  if (round.step === "hold") return <Burning round={round} />;
  switch (beat?.t) {
    case "vows":
      return <VowsBeat key={view.seq} beat={beat} />;
    case "bang":
      return <Bang key={view.seq} beat={beat} />;
    case "hands":
      return <HandsBeat key={view.seq} beat={beat} />;
    case "scores":
      return <Scores deltas={beat.deltas} grudges={beat.grudges} />;
    default:
      return null;
  }
}
