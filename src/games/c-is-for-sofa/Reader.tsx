"use client";

/** The phone of somebody who reads: letter boxes, an alphabet, one button. No pictures: eyes up. */

import { useCallback, useEffect, useRef, useState } from "react";
import type { SendResult, TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { usePlayhead } from "@/party";
import { LINES } from "./lines";
import type { Move, View } from "./rules";

/** No word of this game has a Q or a Z. */
const KEYS = [..."ABCDEFGHIJKLMNOPRSTUVWXY"];
/** Unfinished words are sent this long after the last key. */
const PAUSE_MS = 1000;

const written = (boxes: readonly string[]) => boxes.map((b) => b || ".").join("");

/** Boxes with letters in them. */
export function Boxes({ boxes, at, onPick, tone }: { boxes: readonly string[]; at?: number | null; onPick?: (i: number) => void; tone?: "locked" }) {
  return (
    <div className="c-is-for-sofa-boxes" data-tone={tone}>
      {boxes.map((b, i) => (
        <button key={i} type="button" data-testid={`box-${i}`} data-at={at === i ? "" : undefined} aria-label={b ? `Letter ${i + 1}: ${b}` : `Letter ${i + 1}, empty`} disabled={!onPick} onClick={() => onPick?.(i)}>
          {b}
        </button>
      ))}
    </div>
  );
}

/** Mount it with a key that changes with every reading. */
export function Reader({ view, table, send }: { view: View; table: TableView; send: (move: Move) => Promise<SendResult> }) {
  const n = view.card!.photos.length;
  const [boxes, setBoxes] = useState<readonly string[]>(() => Array.from({ length: n }, (_, i) => (view.guess?.word[i] ?? ".").replace(".", "")));
  /** The box that the next letter goes into. Null once they are all full. */
  const [at, setAt] = useState<number | null>(() => {
    const first = Array.from({ length: n }, (_, i) => view.guess?.word[i] ?? ".").indexOf(".");
    return first < 0 ? null : first;
  });
  const [locking, setLocking] = useState(false);
  const done = !!view.guess?.done || locking;
  const open = view.phase === "read" && !done;
  const full = boxes.every(Boolean);
  const hurry = view.in.length > 0;

  /* ---- what the game knows ---- */
  const playhead = usePlayhead(table);
  /** What is in the boxes, and how long the photos had been up at the last key. */
  const now = useRef({ word: written(boxes), at: 0, done });
  const sent = useRef(view.guess?.word ?? "");
  const latest = useRef({ send, ran: view.ran });
  useEffect(() => {
    latest.current = { send, ran: view.ran };
    now.current.done = done;
  });

  /** Keeps what is in the boxes so far, in case the clock runs out. */
  const keep = useCallback(() => {
    const { word, at: when, done: over } = now.current;
    if (over || word === sent.current || !/[A-Z]/.test(word)) return;
    sent.current = word;
    void latest.current.send({ type: "read", word, at: when, done: false });
  }, []);

  const pause = useRef(0);
  useEffect(() => () => clearTimeout(pause.current), []);

  // Half a second before the end, and at the very end: by the time this phone hears that it's over, it is too late.
  const deadline = view.phase === "read" ? (table.clock?.deadline ?? null) : null;
  const end = useRef<number | null>(null);
  const { serverNow, paused } = table;
  useEffect(() => {
    if (deadline !== null) end.current = deadline;
  }, [deadline]);
  useEffect(() => {
    if (paused) return;
    let half = false;
    let zero = false;
    let of: number | null = null;
    const timer = setInterval(() => {
      if (end.current === null) return;
      if (of !== end.current) [of, half, zero] = [end.current, false, false];
      const left = end.current - serverNow();
      if (left <= 500 && !half) {
        half = true;
        keep();
      }
      if (left <= 30 && !zero) {
        zero = true;
        keep();
      }
    }, 60);
    return () => clearInterval(timer);
  }, [paused, serverNow, keep]);

  const change = (next: readonly string[], cursor: number | null) => {
    setBoxes(next);
    setAt(cursor);
    now.current = { ...now.current, word: written(next), at: latest.current.ran + playhead() };
    clearTimeout(pause.current);
    pause.current = window.setTimeout(keep, PAUSE_MS);
  };
  const type = (letter: string) => {
    if (at === null) return;
    const next = boxes.map((b, i) => (i === at ? letter : b));
    const after = next.findIndex((b, i) => i > at && !b);
    const empty = after >= 0 ? after : next.findIndex((b) => !b);
    change(next, empty < 0 ? null : empty);
  };
  const rub = () => {
    // The box you are in, or else the last letter before it.
    const i = at === null ? n - 1 : boxes[at] ? at : Math.max(0, at - 1);
    change(boxes.map((b, k) => (k === i ? "" : b)), i);
  };
  const lock = async () => {
    if (!full) return;
    clearTimeout(pause.current);
    setLocking(true);
    const word = written(boxes);
    sent.current = word;
    const res = await latest.current.send({ type: "read", word, at: now.current.at || latest.current.ran + playhead(), done: true });
    if (!res.ok) setLocking(false);
  };

  if (done) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center" role="status">
        <Boxes boxes={view.guess?.done ? [...view.guess.word] : boxes} tone="locked" />
        <h1 className="font-display text-[1.7rem] font-extrabold text-balance">Locked in. Eyes on the TV.</h1>
      </section>
    );
  }
  return (
    <section className="c-is-for-sofa-reader">
      <h1 className="font-display">{view.kind === "drawn" ? LINES.warmupShort : "What does it spell?"}</h1>
      <Boxes boxes={boxes} at={open ? at : null} onPick={open ? setAt : undefined} />
      <div className="c-is-for-sofa-keys" data-off={open ? undefined : ""}>
        {KEYS.map((k) => (
          <button key={k} type="button" data-testid={`key-${k}`} disabled={!open} aria-disabled={at === null} onPointerDown={(e) => e.preventDefault()} onClick={() => type(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_2.4fr] gap-2">
        <button type="button" className="btn" data-testid="key-back" aria-label="Delete a letter" disabled={!open || !boxes.some(Boolean)} onClick={rub}>
          <svg viewBox="0 0 32 24" className="h-6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
            <path d="M11 3H29V21H11L3 12zM16 8.500l7 7M23 8.500l-7 7" />
          </svg>
        </button>
        {view.phase === "lock" ? (
          <p className="c-is-for-sofa-counts">Whatever is in the boxes counts.</p>
        ) : (
          <button type="button" className={cx("btn btn-gold", full && hurry && !table.calm && "c-is-for-sofa-pulse")} data-testid="lock-in" disabled={!full} onClick={() => void lock()} style={{ fontSize: full && hurry ? "1.02rem" : undefined, paddingInline: "0.4rem" }}>
            {full && hurry ? LINES.lockInNow : LINES.lockIn}
          </button>
        )}
      </div>
    </section>
  );
}
