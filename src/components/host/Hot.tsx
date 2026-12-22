"use client";

/**
 * Hot Goods: a ticking parcel goes round the room, paying whoever holds it.
 * The whole room stands in an arc so that a throw is something you can see.
 */

import { HOTTEST_AFTER, useBurned } from "@/client/useBurned";
import { HOT } from "@/game/constants";
import { hotPay } from "@/game/scoring";
import type { Beat, HotView, PlayerId, RoundView } from "@/game/types";
import { BangArt, ParcelArt } from "@/components/props";
import { cx, fmt } from "@/components/ui";
import { Actor, after, Name, PhoneCue, Stamp, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "./hooks";
import { Scores } from "./Scores";

type HotRoundView = RoundView & HotView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

/** How deep the arc is, in percent of the floor. Any deeper and a parcel at either end covers the text above. */
const ARC = 8;

/** Where everybody stands: evenly along a shallow arc, in percent of the floor. */
function places(n: number): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const spread = n <= 4 ? 56 : n <= 6 ? 72 : 86;
    return { x: 50 - spread / 2 + t * spread, y: ARC * (1 - (2 * t - 1) ** 2) };
  });
}

function Hold({ round }: { round: HotRoundView }) {
  const { view, serverNow } = useTv();
  const paused = view.pausedLeft !== null;
  const burned = useBurned(round, !paused, serverNow);
  const { mult, holder, participants, earned, banked } = round;
  const n = participants.length;
  const spots = places(n);
  const at = holder ? participants.indexOf(holder) : -1;
  const heat = burned / 1000 / HOTTEST_AFTER;
  const size = Math.min(6.6, 60 / n);
  const rate = Math.round(((hotPay(n, burned, burned + 1000) * mult) / 5)) * 5;
  const made = (id: PlayerId) => Math.round((earned[id] ?? 0) + (id === holder ? hotPay(n, round.burned, burned) : 0)) * mult;
  const last = round.lot === HOT.fuses.length - 1;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="tv-eyebrow">
            Parcel {round.lot + 1} of {HOT.fuses.length}
          </p>
          <h1 className="font-display animate-drop mt-1 text-[4.6rem] font-extrabold">{last ? "The last one. Still ticking." : "Hold it. Not too long."}</h1>
          <p className="mt-1 text-[1.8rem] leading-snug font-bold">
            It pays more every second. <strong className="text-coral">Nobody knows when it goes off.</strong>
          </p>
        </div>
        <div className="card flex shrink-0 flex-col items-center px-7 py-3" style={{ borderColor: "var(--color-gold)" }}>
          <p className="text-mute text-[1.3rem] font-bold">Paying</p>
          <p className="font-display text-gold tabular text-[3.6rem] leading-none font-extrabold" data-testid="hot-rate">
            {rate}
          </p>
          <p className="text-mute text-[1.3rem] font-bold">a second</p>
        </div>
      </div>

      <div className="relative min-h-[19rem] flex-1">
        <ul aria-label="Who has it">
          {participants.map((id, i) => {
            const has = id === holder;
            const put = (banked[id] ?? 0) * mult;
            return (
              <li key={id} className="absolute -translate-x-1/2" style={{ left: `${spots[i].x}%`, bottom: `${ARC - spots[i].y}%` }}>
                <Actor
                  id={id}
                  size={size}
                  nameSize={n > 7 ? 1.25 : 1.5}
                  mood={has ? "shock" : id === round.from ? "win" : "think"}
                  note={
                    <span className={cx("font-display tabular text-[1.5rem] leading-none font-extrabold", has ? "text-gold" : made(id) > 0 ? "text-mint" : "text-mute")}>
                      {fmt(made(id))}
                      {put !== 0 && <span className="text-mute text-[1.2rem]"> · {fmt(put)} safe</span>}
                    </span>
                  }
                />
              </li>
            );
          })}
        </ul>
        {at >= 0 && (
          // One parcel that slides from holder to holder, with a hop so that it reads as a throw.
          <span className="hot-parcel" style={{ left: `${spots[at].x}%`, bottom: `calc(${ARC - spots[at].y}% + ${size * 1.27 + 2}rem)` }} aria-hidden>
            <span key={round.passes} className={cx("block", round.passes > 0 && "hot-hop")}>
              <span className={cx("block", !paused && "prop-tremble")} style={vars({ "--shake": `${(0.05 + Math.min(1, heat) * 0.2).toFixed(2)}rem` })}>
                <ParcelArt heat={heat} style={{ fontSize: `${Math.min(5.4, size + 1)}rem` }} />
              </span>
            </span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-5">
        <PhoneCue size={1.9} className="shrink-0">Got it? Pick someone and throw.</PhoneCue>
        <p className="text-mute text-[1.4rem] font-bold">If it goes off, you lose what it paid you and {fmt(HOT.blast * mult)} more.</p>
      </div>
    </div>
  );
}

function BoomBeat({ round, beat }: { round: HotRoundView; beat: BeatOf<"hotBoom"> }) {
  const T = BEAT_TIMING;
  const settled = useLater(T.boomBill);
  const { mult } = round;
  const rest = round.participants.filter((id) => id !== beat.victim).sort((a, b) => (beat.bags[b] ?? 0) - (beat.bags[a] ?? 0));
  const size = Math.min(6.6, 40 / Math.max(3, rest.length));
  return (
    <div className="relative flex flex-1 items-center gap-8">
      <div className="hot-flash" aria-hidden />
      <div className="relative flex w-[33rem] shrink-0 flex-col items-center">
        <span className="animate-pop absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[62%]" aria-hidden>
          <BangArt className="hot-bang" style={{ fontSize: "31rem" }} />
        </span>
        <span className="animate-shake relative">
          <Actor id={beat.victim} size={14} nameSize={3} mood={settled ? "sad" : "shock"} />
        </span>
        <Stamp tone="coral" at={T.boomStamp} size={3.6} className="relative mt-1">
          Boom
        </Stamp>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <div className="animate-rise" style={after(T.boomBill)}>
          <h1 className="font-display text-[3.6rem] font-extrabold text-balance">
            It went off on <Name id={beat.victim} className="text-coral" />.
          </h1>
          <p className="mt-2 text-[1.8rem] leading-snug font-bold">
            {beat.lost > 0 ? (
              <>
                Gone: the <span className="text-gold">{fmt(beat.lost * mult)}</span> it had paid them, and {fmt(HOT.blast * mult)} for the carpet.
              </>
            ) : (
              <>It hadn&apos;t even paid them yet. And that&apos;s {fmt(HOT.blast * mult)} for the carpet.</>
            )}
          </p>
        </div>
        <ul className="flex items-end" aria-label="Put away so far">
          {rest.map((id, i) => (
            <li key={id} className="animate-rise min-w-0" style={after(T.boomBill + 0.5 + i * 0.08)}>
              <Actor
                id={id}
                size={size}
                nameSize={rest.length > 6 ? 1.25 : 1.4}
                mood={i === 0 && (beat.bags[id] ?? 0) > 0 ? "win" : "happy"}
                note={<span className="font-display text-mint tabular text-[1.5rem] leading-none font-extrabold">{fmt((beat.bags[id] ?? 0) * mult)}</span>}
              />
            </li>
          ))}
        </ul>
        <p className="animate-fade text-mute text-[1.5rem] font-bold" style={after(T.boomBill + 1.4)}>
          {beat.passes === 0 ? "Nobody else ever touched it." : beat.passes === 1 ? "One throw." : `${beat.passes} throws.`} {beat.over ? "That was the last of them." : "Oh good. There's another one."}
        </p>
      </div>
    </div>
  );
}

export function HotRound({ round }: { round: HotRoundView }) {
  const { view } = useTv();
  if (round.step === "hold") return <Hold key={round.lot} round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "hotBoom") return <BoomBeat key={view.seq} round={round} beat={beat} />;
  return null;
}
