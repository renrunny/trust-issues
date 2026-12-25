"use client";

/** The phone of somebody who reads: letter boxes, an alphabet, one button. No pictures: eyes up. */

import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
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

/** Types when a thumb lands. A click comes only once it has left again, and never while the other thumb is down. */
function Key({ onType, ...props }: { onType: () => void } & Omit<ComponentProps<"button">, "type" | "onPointerDown" | "onClick">) {
  const landed = useRef(false);
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        if (e.button > 0) return;
        landed.current = true;
        onType();
      }}
      onClick={() => {
        // From a keyboard or a screen reader.
        if (!landed.current) onType();
        landed.current = false;
      }}
      {...props}
    />
  );
}

/** Their word is in. The same picture from that tap until the points come: only the sentence changes. */
export const Sealed = ({ word, children }: { word: string; children: string }) => (
  <section className="c-is-for-sofa-sealed" role="status">
    <Boxes boxes={[...word].map((c) => (c === "." ? "" : c))} tone="locked" />
    <h1 className="font-display">{children}</h1>
  </section>
);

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
  const { serverNow, paused } = table;
  const latest = useRef({ send, ran: view.ran, open, paused });
  useEffect(() => {
    latest.current = { send, ran: view.ran, open, paused };
    now.current.done = done;
  });

  /** Keeps what is in the boxes so far, in case the clock runs out. */
  const keep = useCallback(async () => {
    const { word, at: when, done: over } = now.current;
    if (over || latest.current.paused || word === sent.current || !/[A-Z]/.test(word)) return;
    sent.current = word;
    const res = await latest.current.send({ type: "read", word, at: when, done: false });
    // Turned away, for example because the game was paused just now: then nobody has it yet.
    if (!res.ok && sent.current === word) sent.current = "";
  }, []);
  // After a pause, whatever didn't get through.
  useEffect(() => {
    if (!paused) void keep();
  }, [paused, keep]);

  const pause = useRef(0);
  useEffect(() => () => clearTimeout(pause.current), []);

  // Half a second before the end, and at the very end: by the time this phone hears that it's over, it is too late.
  const deadline = view.phase === "read" ? (table.clock?.deadline ?? null) : null;
  const end = useRef<number | null>(null);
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
        void keep();
      }
      if (left <= 30 && !zero) {
        zero = true;
        void keep();
      }
    }, 60);
    return () => clearInterval(timer);
  }, [paused, serverNow, keep]);

  /** The same as `boxes` and `at`, but right away: two thumbs can type before React has drawn the first letter. */
  const desk = useRef({ boxes, at });
  const change = (next: readonly string[], cursor: number | null) => {
    desk.current = { boxes: next, at: cursor };
    setBoxes(next);
    setAt(cursor);
    now.current = { ...now.current, word: written(next), at: latest.current.ran + playhead() };
    clearTimeout(pause.current);
    pause.current = window.setTimeout(() => void keep(), PAUSE_MS);
  };
  const choose = (i: number) => {
    desk.current.at = i;
    setAt(i);
  };
  const type = (letter: string) => {
    const { boxes: was, at: here } = desk.current;
    if (here === null || !latest.current.open) return;
    const next = was.map((b, i) => (i === here ? letter : b));
    const after = next.findIndex((b, i) => i > here && !b);
    const empty = after >= 0 ? after : next.findIndex((b) => !b);
    change(next, empty < 0 ? null : empty);
  };
  const rub = () => {
    const { boxes: was, at: here } = desk.current;
    if (!latest.current.open) return;
    // The box you are in, or else the last letter before it.
    const i = here === null ? n - 1 : was[here] ? here : Math.max(0, here - 1);
    change(was.map((b, k) => (k === i ? "" : b)), i);
  };
  const lock = async () => {
    const word = written(desk.current.boxes);
    if (word.includes(".")) return;
    clearTimeout(pause.current);
    setLocking(true);
    sent.current = word;
    const res = await latest.current.send({ type: "read", word, at: now.current.at || latest.current.ran + playhead(), done: true });
    if (res.ok) return;
    sent.current = "";
    setLocking(false);
  };

  if (done) return <Sealed word={view.guess?.done ? view.guess.word : written(boxes)}>Locked in. Eyes on the TV.</Sealed>;
  return (
    <section className="c-is-for-sofa-reader">
      <h1 className="font-display">{view.kind === "drawn" ? LINES.warmupShort : "What does it spell?"}</h1>
      <Boxes boxes={boxes} at={open ? at : null} onPick={open ? choose : undefined} />
      <div className="c-is-for-sofa-keys" data-off={open ? undefined : ""}>
        {KEYS.map((k) => (
          <Key key={k} data-testid={`key-${k}`} disabled={!open} aria-disabled={at === null} onType={() => type(k)}>
            {k}
          </Key>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_2.4fr] gap-2">
        <Key className="btn" data-testid="key-back" aria-label="Delete a letter" disabled={!open || !boxes.some(Boolean)} onType={rub}>
          <svg viewBox="0 0 32 24" className="h-6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
            <path d="M11 3H29V21H11L3 12zM16 8.500l7 7M23 8.500l-7 7" />
          </svg>
        </Key>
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
