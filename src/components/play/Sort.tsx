"use client";

/**
 * Sort Yourself Out: one thing at a time, left or right, as fast as you can.
 *
 * Taps are kept on the phone and sent a few at a time, so nobody ever waits
 * for the network. Each message carries every answer so far, which makes a
 * lost or repeated one harmless.
 */

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { SORT_LAP } from "@/game/constants";
import { EyesUp, progressLine, type ScreenProps } from "./parts";

/** From here to the end of the clock every tap is sent at once. */
const LAST_CALL_MS = 1800;

export function SortScreen({ room, view, me }: ScreenProps) {
  const r = view.round;
  const round = r?.kind === "sort" ? r : null;
  const items = round?.my?.items ?? [];
  const count = round?.count ?? 0;
  const [answers, setAnswers] = useState<number[]>(() => round?.my?.answers ?? []);
  const sent = useRef(answers.length);
  const lastCall = useRef(false);
  const { send, serverNow } = room;

  const flush = useCallback(
    (all: number[]) => {
      if (all.length <= sent.current) return;
      const before = sent.current;
      sent.current = all.length;
      void send({ type: "sort", answers: all }).then((res) => {
        // Refused for good: let the next message carry these again.
        if (!res.ok && res.code !== "stale") sent.current = Math.min(sent.current, before);
      });
    },
    [send],
  );

  const choose = (side: 0 | 1) => {
    if (answers.length >= count || view.pausedLeft !== null) return;
    const next = [...answers, side];
    setAnswers(next);
    if (next.length === count || next.length - sent.current >= SORT_LAP || lastCall.current) flush(next);
  };

  // Just before the clock runs out, hand in whatever has been sorted.
  const deadline = view.deadline;
  const handIn = useEffectEvent(() => {
    lastCall.current = true;
    flush(answers);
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
    if (e.key === "ArrowLeft") choose(0);
    else if (e.key === "ArrowRight") choose(1);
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
        <p className="text-mute max-w-xs text-lg text-balance" data-testid="locked">
          {progressLine(view) ?? "Look at the TV."} Now look smug.
        </p>
      </EyesUp>
    );
  }

  const last = answers.at(-1);
  return (
    <section className="flex flex-1 flex-col gap-3" aria-label={round.title}>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-gold text-sm font-extrabold tracking-[0.14em] uppercase">{round.title}</h1>
        <span className="text-mute tabular text-base font-bold">
          {at + 1}/{count}
        </span>
      </div>
      <div className="relative flex min-h-36 flex-1 items-center justify-center">
        {view.pausedLeft !== null ? (
          <p className="font-display text-3xl font-extrabold">Paused</p>
        ) : (
          <>
            {/* The card that was just sorted flies off to its pile. */}
            {at > 0 && (
              <p key={`gone-${at}`} aria-hidden className="card sort-card sort-gone" data-side={last}>
                {items[at - 1]}
              </p>
            )}
            <p key={at} className="card sort-card sort-next" data-testid="sort-item" role="status">
              {items[at]}
            </p>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {([round.left, round.right] as const).map((pile, side) => (
          <button key={side} type="button" data-testid={`sort-${side}`} className="btn sort-pile" data-side={side} onClick={() => choose(side as 0 | 1)}>
            <span aria-hidden className="text-5xl leading-none">
              {pile.emoji}
            </span>
            {pile.label}
          </button>
        ))}
      </div>
    </section>
  );
}
