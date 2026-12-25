"use client";

/**
 * Sort Yourself Out: one thing at a time, left or right, as fast as you can.
 * The whole screen is the two piles, and a tap counts the moment a thumb
 * comes down.
 *
 * Taps are kept on the phone and sent a few at a time, so nobody ever waits
 * for the network. Each message carries every answer so far, which makes a
 * lost or repeated one harmless.
 */

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { buzz } from "@/client/sound";
import { SORT_LAP } from "@/game/constants";
import { cx } from "@/components/ui";
import { EyesUp, progressLine, type ScreenProps } from "./parts";
import { pileAt, swappedAfter, tradesAt, type Pile, type Side } from "./sort-piles";
import "./quick.css";

/** From here to the end of the clock every tap is sent at once. */
const LAST_CALL_MS = 1800;
/** How long the two piles take to trade places. Taps don't count until they have. */
const TRADE_MS = 550;
/** A click this soon after a touch is the same touch. */
const SAME_TOUCH_MS = 400;

/** One mark per thing: sorted, right or wrong. */
function Pips({ count, sorted, marks }: { count: number; sorted: number; marks: readonly boolean[] }) {
  const right = marks.filter(Boolean).length;
  return (
    <div className="sort-pips" role="img" aria-label={`${sorted} of ${count} sorted${marks.length ? `, ${right} right and ${marks.length - right} wrong so far` : ""}`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} data-state={i < marks.length ? (marks[i] ? "right" : "wrong") : i < sorted ? "sent" : i === sorted ? "next" : undefined}>
          {i < marks.length ? (marks[i] ? "✓" : "✗") : ""}
        </span>
      ))}
    </div>
  );
}

export function SortScreen({ room, view, me }: ScreenProps) {
  const r = view.round;
  const round = r?.kind === "sort" ? r : null;
  const items = round?.my?.items ?? [];
  const count = items.length || (round?.count ?? 0);
  const swap = round?.twist === "swap";
  const marks = round?.my?.marks ?? [];
  const [answers, setAnswers] = useState<number[]>(() => round?.my?.answers ?? []);
  // Two thumbs can come down between two renders, so what counts is kept here and only shown from the state.
  const all = useRef(answers);
  const [trading, setTrading] = useState(false);
  const tradingNow = useRef(false);
  const sent = useRef(answers.length);
  const lastCall = useRef(false);
  // A phone may only buzz once somebody has touched it.
  const tapped = useRef(false);
  const touched = useRef<Record<Side, number>>({ 0: -1e9, 1: -1e9 });
  const { send, serverNow } = room;
  const paused = view.pausedLeft !== null;

  const flush = useCallback(
    (list: number[]) => {
      if (list.length <= sent.current) return;
      const before = sent.current;
      sent.current = list.length;
      void send({ type: "sort", answers: list }).then((res) => {
        // Refused for good: let the next message carry these again.
        if (!res.ok && res.code !== "stale") sent.current = Math.min(sent.current, before);
      });
    },
    [send],
  );

  const tap = (side: Side) => {
    if (paused || tradingNow.current || all.current.length >= count) return;
    const next = [...all.current, pileAt(side, all.current.length, count, swap)];
    all.current = next;
    tapped.current = true;
    setAnswers(next);
    if (next.length === count || next.length - sent.current >= SORT_LAP || lastCall.current) flush(next);
    if (tradesAt(next.length, count, swap)) {
      tradingNow.current = true;
      // The pile under this thumb is about to be another one.
      touched.current = { 0: performance.now(), 1: performance.now() };
      setTrading(true);
      buzz([60, 60, 60]);
    }
  };

  useEffect(() => {
    if (!trading) return;
    const timer = setTimeout(() => {
      tradingNow.current = false;
      setTrading(false);
    }, TRADE_MS);
    return () => clearTimeout(timer);
  }, [trading]);

  // The marks come back a lap at a time.
  const wrong = marks.filter((m) => !m).length;
  const wrongBefore = useRef(wrong);
  useEffect(() => {
    if (wrong > wrongBefore.current && tapped.current) buzz(40);
    wrongBefore.current = wrong;
  }, [wrong]);

  // Just before the clock runs out, hand in whatever has been sorted.
  const deadline = view.deadline;
  const handIn = useEffectEvent(() => {
    lastCall.current = true;
    flush(all.current);
  });
  useEffect(() => {
    if (deadline === null) return;
    const timer = setTimeout(() => handIn(), Math.max(0, deadline - serverNow() - LAST_CALL_MS));
    return () => {
      clearTimeout(timer);
      lastCall.current = false;
    };
  }, [deadline, serverNow]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.repeat) return;
    if (e.key === "ArrowLeft") tap(0);
    else if (e.key === "ArrowRight") tap(1);
  });
  useEffect(() => {
    const handle = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);

  if (!round) return null;
  const at = answers.length;

  if (at >= count) {
    return (
      <EyesUp title="All sorted" player={me} mood="win">
        <Pips count={count} sorted={at} marks={marks} />
        <p className="text-mute max-w-xs text-lg text-balance" data-testid="locked">
          {progressLine(view) ?? "Look at the TV."} Now look smug.
        </p>
      </EyesUp>
    );
  }

  const piles = [round.left, round.right] as const;
  const swapped = swappedAfter(at, count, swap);
  // Where the last one went: the piles may have moved since.
  const last = answers.at(-1);
  const lastSide = last === undefined ? undefined : pileAt(last as Side, at - 1, count, swap);
  return (
    <section className="sort-screen" aria-label={round.title} data-trading={trading || undefined}>
      <header className="sort-head">
        <h1 className="font-display text-center leading-tight font-extrabold text-balance" style={{ fontSize: round.title.length > 28 ? "1.25rem" : "1.45rem" }}>
          {round.title}
        </h1>
        <Pips count={count} sorted={at} marks={marks} />
      </header>
      <div className="sort-halves">
        {([0, 1] as const).map((side) => {
          const pile: Pile = pileAt(side, at, count, swap);
          return (
            <button
              // A pile that moves is a new button, so that it can slide in from where it was.
              key={`${side}-${pile}`}
              type="button"
              data-testid={`sort-${pile}`}
              data-pile={pile}
              data-side={side}
              data-moved={swapped && trading ? true : undefined}
              className="sort-half"
              disabled={paused || trading}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                touched.current[side] = Infinity;
                tap(side);
              }}
              onPointerUp={() => (touched.current[side] = performance.now())}
              onPointerCancel={() => (touched.current[side] = performance.now())}
              // Keyboards and screen readers click without ever touching.
              onClick={() => {
                const seen = touched.current[side];
                if (seen === Infinity || performance.now() - seen < SAME_TOUCH_MS) return;
                tap(side);
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              {lastSide === side && !tradesAt(at, count, swap) && <span key={at} className="sort-hit" aria-hidden />}
              <span aria-hidden className="text-[4rem] leading-none">
                {piles[pile].emoji}
              </span>
              <span className="font-display sort-half-label">{piles[pile].label}</span>
            </button>
          );
        })}
        <div className="sort-middle">
          {/* The one that was just sorted is on its way to its pile. */}
          {at > 0 && !paused && (
            <p key={`gone-${at}`} aria-hidden className="sort-thing sort-off font-display" data-side={lastSide}>
              {items[at - 1]}
            </p>
          )}
          {trading ? (
            <p className="sort-trade font-display animate-stamp" role="status">
              Switcheroo!
              <span>Your piles just swapped.</span>
            </p>
          ) : paused ? (
            <p className="sort-thing font-display">Paused</p>
          ) : (
            <p key={at} className={cx("sort-thing sort-on font-display", items[at].length > 16 && "text-[1.6rem]!")} data-testid="sort-item" role="status">
              {items[at]}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
