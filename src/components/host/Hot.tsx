"use client";

/**
 * Hot Goods: a ticking parcel goes round the room, paying whoever holds it.
 * Everybody stands in a row and the parcel really flies from one to the next.
 * It gets hotter with time and the holder sweats more, but both only follow
 * the time that has gone by: nothing here knows, or hints at, how much is left.
 */

import { useEffect, useState } from "react";
import { HOTTEST_AFTER, useBurned } from "@/client/useBurned";
import { HOT } from "@/game/constants";
import { hotPay } from "@/game/scoring";
import { hotFuses } from "@/game/twists";
import type { Beat, HotView, PlayerId, RoundView } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { Carrier, reachOf } from "@/components/carrier";
import { BangArt, ParcelArt } from "@/components/props";
import { Avatar, cx, fmt } from "@/components/ui";
import { after, Name, PhoneCue, sizeFor, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Behind, InFront, plates } from "./layers";
import { Scores } from "./Scores";
import "./hot.css";

type HotRoundView = RoundView & HotView;
type Boom = Extract<Beat, { t: "hotBoom" }>;

/* ------------------------------------------------------------------ */
/* The clockwork                                                       */
/* ------------------------------------------------------------------ */

function useTicking(round: HotRoundView): number {
  const { view, serverNow } = useTv();
  // As often as the clock on other screens. Every new number means drawing the row again.
  return useBurned(round, view.pausedLeft === null, serverNow, 200);
}

const STEPS = 10;

/** How hot the parcel is, from 0 to 1, in steps: only a new step draws the scene again. */
function useHeat(round: HotRoundView): number {
  const { view, serverNow } = useTv();
  const { burned, since } = round;
  const running = view.pausedLeft === null;
  const [step, setStep] = useState(0);
  useEffect(() => {
    const read = () => setStep(Math.min(STEPS, Math.floor(((burned + (running ? Math.max(0, serverNow() - since) : 0)) / 1000 / HOTTEST_AFTER) * STEPS)));
    const first = setTimeout(read, 0);
    const timer = setInterval(read, 500);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [burned, since, running, serverNow]);
  return step / STEPS;
}

/** What the holder has made from this parcel, by now. */
function Money({ round, holder }: { round: HotRoundView; holder: PlayerId }) {
  const now = useTicking(round);
  return <>{fmt(Math.round((round.earned[holder] ?? 0) + hotPay(round.participants.length, round.burned, now)) * round.mult)}</>;
}

/** What a second is worth right now. */
function Rate({ round }: { round: HotRoundView }) {
  const now = useTicking(round);
  const pay = hotPay(round.participants.length, now, now + 1000) * round.mult;
  return <>{fmt(Math.round(pay / 5) * 5)}</>;
}

/* ------------------------------------------------------------------ */
/* The row                                                             */
/* ------------------------------------------------------------------ */

/** Where the soles are, in rem from the players' strip. Names and money go underneath. */
const FLOOR = 4.7;

function rowOf(n: number): { pitch: number; size: number } {
  const pitch = Math.min(18.5, 37.6 / ((n - 1) / 2 + 0.74));
  return { pitch, size: Math.min(12, pitch * 1.16) };
}

const IDLE: Mood[] = ["sly", "happy", "idle", "deadpan"];

function Hold({ round }: { round: HotRoundView }) {
  const { view, who, calm } = useTv();
  const heat = useHeat(round);
  const { mult, holder, from, participants, earned, banked, passes } = round;
  const n = participants.length;
  const { pitch, size } = rowOf(n);
  const xOf = (i: number) => 38 + (i - (n - 1) / 2) * pitch;
  const at = holder ? participants.indexOf(holder) : -1;
  const names = plates(participants.map((id, i) => [id, { x: xOf(i), y: 0, size, room: pitch }]), (id) => who(id).name);
  const paused = view.pausedLeft !== null;
  const parcel = Math.min(7.8, size * 0.56 + 1.4);
  const name = holder ? who(holder).name : "";
  const x = at >= 0 ? xOf(at) : 38;
  const top = at >= 0 ? FLOOR + reachOf(who(holder!).avatar) * size : 20;
  // The money hangs next to the parcel, on the side where there is room.
  const left = x > 58;

  return (
    <div className="hot">
      <Behind>
        <div className="tv-wash hot-wash" style={{ opacity: heat * 0.75 }} />
      </Behind>

      <div className="flex items-start justify-between gap-6">
        <h1 key={holder} className="font-display animate-drop min-w-0 font-extrabold whitespace-nowrap" style={{ fontSize: `${Math.min(5.4, 38 / ((name.length + 8 + (holder && who(holder).doomed ? 3 : 0)) * 0.55)).toFixed(2)}rem` }}>
          {holder ? (
            <>
              <Name id={holder} /> has it.
            </>
          ) : (
            "Here it comes."
          )}
        </h1>
        <div className="flex shrink-0 items-center gap-5">
          <Parcels lot={round.lot} of={hotFuses(round.twist).length} />
          <PhoneCue size={1.8}>Throw it at somebody!</PhoneCue>
        </div>
      </div>

      <ul className="hot-row" aria-label="Who has it">
        {participants.map((id, i) => {
          const p = who(id);
          const has = id === holder;
          const away = at < 0 || has ? 0 : i - at;
          const near = Math.abs(away);
          // Everybody would like to stand a little further away.
          const lean = away === 0 ? 0 : Math.sign(away) * Math.max(0, 11 - near * 3.5);
          const mood: Mood = id === from ? (heat > 0.5 ? "win" : "sly") : near === 1 ? (heat > 0.45 ? "shock" : "think") : heat > 0.75 ? "think" : IDLE[i % IDLE.length];
          const put = (banked[id] ?? 0) * mult;
          const made = Math.round(earned[id] ?? 0) * mult;
          const plate = names.get(id)!;
          const under = Math.max(pitch - 0.4, plate.width);
          return (
            <li key={id} className="hot-one" style={{ transform: `translateX(${xOf(i)}rem)` }}>
              <span className="hot-body" style={{ fontSize: `${size}rem`, transform: `rotate(${lean}deg)` }}>
                {has ? (
                  <Carrier index={p.avatar} heat={heat} />
                ) : (
                  <Character index={p.avatar} mood={p.connected || mood === "shock" ? mood : "asleep"} flip={away > 0} />
                )}
              </span>
              <span className="hot-name" style={{ width: `${under.toFixed(2)}rem`, fontSize: `${plate.size.toFixed(2)}rem` }}>
                <span className="plate block truncate">{p.name}</span>
                <span className={cx("font-display tabular block text-[1.6rem] leading-tight", has ? "text-gold" : made > 0 ? "text-mint" : "text-mute")}>
                  {has ? <Money round={round} holder={id} /> : fmt(made)}
                  {put !== 0 && n <= 6 && <span className="text-paper text-[1.5rem]"> +{fmt(put)} safe</span>}
                </span>
              </span>
            </li>
          );
        })}
      </ul>

      {at >= 0 && (
        <span className="hot-fly" style={{ transform: `translate(${x}rem, ${-top}rem)` }} aria-hidden>
          <span key={passes} className={cx("hot-arc", passes > 0 && !calm && "is-thrown")}>
            <span className={cx("block", !paused && "prop-tremble")} style={vars({ "--shake": `${(0.05 + heat * 0.2).toFixed(2)}rem` })}>
              <ParcelArt heat={heat} style={{ fontSize: `${parcel}rem` }} />
            </span>
          </span>
          <span key={`m${passes}`} className="hot-money" data-side={left ? "left" : "right"} style={{ [left ? "right" : "left"]: `${parcel * 0.62}rem`, bottom: `${parcel * 0.1}rem` }}>
            <strong>
              <Money round={round} holder={holder!} />
            </strong>
            <small data-testid="hot-rate">
              +<Rate round={round} /> a second
            </small>
          </span>
        </span>
      )}
    </div>
  );
}

/** One little parcel for each that comes round tonight: gone off, going, still to come. */
function Parcels({ lot, of }: { lot: number; of: number }) {
  return (
    <p className="flex items-center gap-2">
      <span className="sr-only">
        Parcel {lot + 1} of {of}
      </span>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} aria-hidden className="hot-pip" data-state={i < lot ? "gone" : i === lot ? "now" : "ahead"}>
          {i < lot ? <BangArt style={{ fontSize: "3rem" }} /> : <ParcelArt style={{ fontSize: "2.6rem" }} />}
        </span>
      ))}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* The bang and the bill                                               */
/* ------------------------------------------------------------------ */

function BoomBeat({ round, beat }: { round: HotRoundView; beat: Boom }) {
  const { who, calm } = useTv();
  const settled = useLater(BEAT_TIMING.boomBill);
  const { mult } = round;
  const victim = who(beat.victim);
  const rest = round.participants.filter((id) => id !== beat.victim).sort((a, b) => (beat.bags[b] ?? 0) - (beat.bags[a] ?? 0));
  const n = rest.length;
  const pitch = Math.min(12, 40 / Math.max(1, n + 0.3));
  const size = Math.min(6.7, pitch * 1.22);
  const names = plates(rest.map((id, i) => [id, { x: i * pitch, y: 0, size, room: pitch }]), (id) => who(id).name);
  const bill = BEAT_TIMING.boomBill;
  return (
    <div className="hot">
      <Behind>
        <div className="tv-wash hot-after" />
        <span className="hot-bang">
          <BangArt style={{ fontSize: "33rem" }} />
        </span>
      </Behind>
      {!calm && (
        <InFront>
          <div className="hot-flash" />
        </InFront>
      )}

      <p className="tv-shout animate-stamp hot-boom">Boom!</p>

      <div className="hot-victim">
        <span className="block animate-shake">
          <span className="hot-sooty">
            <Character index={victim.avatar} mood={settled ? "deadpan" : "shock"} style={{ fontSize: "14rem" }} />
          </span>
          <svg viewBox="0 0 100 100" className="hot-smoke" aria-hidden>
            {[0, 1, 2].map((i) => (
              <circle key={i} cx={34 + i * 17} cy="80" r={13 - i * 1.5} style={{ animationDelay: `${i * 0.7}s` }} />
            ))}
          </svg>
        </span>
        <p className="font-display truncate font-extrabold" style={{ fontSize: sizeFor(victim.name.length + (victim.doomed ? 3 : 0), [[9, 3.8], [13, 3]], 2.5) }}>
          <Name id={beat.victim} />
        </p>
      </div>

      <section className="hot-bill animate-drop" style={after(bill)} aria-label={`${victim.name}'s bill`}>
        <h1 className="font-display text-[2.6rem] font-extrabold">The bill</h1>
        <p>
          <span>{beat.lost > 0 ? "Everything it paid" : "It hadn't paid yet"}</span>
          <strong>{beat.lost > 0 ? <s>{fmt(beat.lost * mult)}</s> : "0"}</strong>
        </p>
        <p>
          <span>One ruined carpet</span>
          <strong className="text-[#c2183c]">−{fmt(HOT.blast * mult)}</strong>
        </p>
        <p className="hot-by">
          {beat.by ? (
            <>
              <Avatar index={who(beat.by).avatar} className="text-[2.1rem]" />
              <span className="min-w-0">Delivered by {who(beat.by).name.replace(/\.$/, "")}.</span>
            </>
          ) : beat.passes === 0 ? (
            <span>Nobody else ever touched it.</span>
          ) : (
            <span>{beat.passes} throws, and it still found them.</span>
          )}
        </p>
      </section>

      <ul className="hot-rest" aria-label="Put away so far">
        {rest.map((id, i) => {
          const p = who(id);
          return (
            <li key={id} className="animate-rise" style={{ width: `${pitch}rem`, ...after(bill + 0.4 + i * 0.07) }}>
              <Character index={p.avatar} mood={i === 0 && (beat.bags[id] ?? 0) > 0 ? "win" : id === beat.by ? "sly" : "happy"} style={{ fontSize: `${size}rem` }} />
              {n <= 6 && (
                <span className="plate block shrink-0 truncate font-extrabold" style={{ width: `${names.get(id)!.width.toFixed(2)}rem`, fontSize: `${names.get(id)!.size.toFixed(2)}rem` }}>
                  {p.name}
                </span>
              )}
              <span className={cx("font-display text-mint tabular leading-tight font-extrabold", n <= 6 ? "text-[1.7rem]" : "text-[1.5rem]")}>{fmt((beat.bags[id] ?? 0) * mult)}</span>
            </li>
          );
        })}
      </ul>
      <p className="hot-next animate-fade" style={after(bill + 1.3)}>
        {beat.over ? "That was the last of them." : "Oh good. Here's another one."}
      </p>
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
