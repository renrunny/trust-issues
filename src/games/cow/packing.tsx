"use client";

/**
 * Typing the number for your own suitcase: what the keys do, whatever they
 * look like. Phone.tsx and PocketPack.tsx both use it.
 */

import { useState, type ReactNode } from "react";
import type { PhoneProps } from "@/hub/contract";
import { tapSound, useBeats, useWish } from "@/party";
import type { Move, View } from "./rules";

export const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
/** The second half of a double tap on "Fix it" or "Change it" comes down on whatever key has just turned up there. It isn't meant. */
const DOUBLE_TAP_MS = 400;

/**
 * Counts when the finger lands: of two quick thumbs the second is down before the first has left, and sometimes leaves before it.
 * It listens to touches and not to pointers, like the hub: once a thumb that rests on the glass has rolled a little, no finger makes pointer events any more.
 */
export function Key({ id, label, onPress, children }: { id: string; label?: string; onPress: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      data-testid={`key-${id}`}
      onTouchStart={onPress}
      onPointerDown={(e) => e.pointerType === "mouse" && e.button === 0 && onPress()}
      // Without either: a keyboard, or a screen reader.
      onClick={(e) => e.detail === 0 && onPress()}
    >
      {children}
    </button>
  );
}

export function DeleteSign() {
  return (
    <svg viewBox="0 0 32 24" className="mx-auto w-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d="M10 3H29V21H10L2 12zM15 8.5l7 7M22 8.5l-7 7" />
    </svg>
  );
}

export function usePacking({ view, table, send }: Pick<PhoneProps<View, Move>, "view" | "table" | "send">) {
  const [bag, pack] = useWish<number | null | undefined>(table, view.bag, (n) => send({ type: "pack", n: n ?? null, ...(n !== null && n !== undefined && n > view.question!.sureAbove ? { sure: true } : {}) }));
  const [typed, setTyped] = useState("");
  const [full, setFull] = useState(false);
  /** A number that sounds like a slip of the thumb. */
  const [asked, setAsked] = useState<number | null>(null);
  const [again, setAgain] = useState(false);
  /** The keypad has only just come back. */
  const [deaf, setDeaf] = useState(false);
  const { question } = view;
  const n = typed === "" ? null : Number(typed);

  // The clock runs out on whoever is slow. A number that is on the screen by then counts, "That's it" or not,
  // also in place of the one they want to change: it goes off just before the suitcases shut, and again while they do,
  // in case that was too late.
  const shutting = view.phase === "lock";
  const draft = asked ?? n;
  const rescue = () => {
    if (draft !== null && (bag === undefined || (again && draft !== bag))) pack(draft);
  };
  useBeats(table, shutting ? [0, 0.35, 0.7] : table.clock ? [table.clock.total / 1000 - 0.15] : [], rescue, `${table.step}:${view.phase}`);

  const back = () => {
    setDeaf(true);
    setTimeout(() => setDeaf(false), DOUBLE_TAP_MS);
  };
  const shut = (to: number | null) => {
    tapSound();
    setAsked(null);
    setAgain(false);
    pack(to);
  };
  return {
    question,
    shutting,
    /** What the game has: null is "rather not say", undefined nothing yet. */
    bag,
    typed,
    n,
    full,
    asked,
    /** There is a number already, and they want another one. */
    again,
    press(key: string) {
      if (deaf || !question) return;
      tapSound();
      const next = Number(typed + key);
      setFull(next > question.most);
      setTyped(String(Math.min(question.most, next)));
    },
    wipe() {
      if (deaf) return;
      tapSound();
      setFull(false);
      setTyped(typed.slice(0, -1));
    },
    /** "That's it." */
    done() {
      if (n === null || deaf || !question) return;
      if (n > question.sureAbove) setAsked(n);
      else shut(n);
    },
    shut,
    fix() {
      back();
      setAsked(null);
    },
    change() {
      back();
      setTyped("");
      setFull(false);
      setAgain(true);
    },
  };
}
