"use client";

/**
 * Our own keyboard, because the system's knows autocorrect and forgives
 * everything. Burnt keys stay where they were, as holes, so that thumbs learn
 * them. The whole surface belongs to some key: there are no gaps to miss into.
 */

import { useState } from "react";
import { useAwake } from "./awake";
import { Padlock } from "./world";

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"] as const;

export function Keyboard({ alive, locked, dead, onKey, onErase, onStump }: { alive: string; /** The one key that is locked for this thing. */ locked: string; dead: boolean; onKey: (letter: string) => void; onErase: () => void; /** A key that does nothing: burnt or locked. */ onStump: (letter: string) => void }) {
  const [puff, setPuff] = useState({ letter: "", n: 0 });
  // It appears right under a thumb that has tapped "Change it", perhaps twice.
  const awake = useAwake(350);
  const press = (letter: string) => {
    if (dead || !awake.current) return;
    if (alive.includes(letter) && letter !== locked) return onKey(letter);
    setPuff({ letter, n: puff.n + 1 });
    onStump(letter);
  };
  const erase = () => {
    if (!dead && awake.current) onErase();
  };
  return (
    <div className="not-the-e-keys" data-dead={dead ? "" : undefined}>
      {ROWS.map((row, r) => (
        <div key={row}>
          {[...row].map((letter) => {
            const burnt = !alive.includes(letter);
            const shut = letter === locked && !burnt;
            return (
              <button
                key={letter}
                type="button"
                data-testid={`key-${letter}`}
                aria-label={burnt ? `${letter}, burnt` : shut ? `${letter}, locked` : letter}
                data-state={burnt ? "burnt" : shut ? "locked" : undefined}
                className="not-the-e-key"
                // On the way down, not on the way up: that is how keyboards feel.
                onPointerDown={(e) => {
                  e.preventDefault();
                  press(letter);
                }}
                onClick={(e) => e.detail === 0 && press(letter)}
              >
                <span>
                  {burnt ? "" : letter}
                  {shut && <Padlock className="not-the-e-lock" />}
                  {puff.letter === letter && burnt && <i key={puff.n} className="not-the-e-puff" />}
                </span>
              </button>
            );
          })}
          {r === 2 && (
            <button
              type="button"
              data-testid="key-erase"
              aria-label="Delete the last letter"
              className="not-the-e-key not-the-e-erase"
              onPointerDown={(e) => {
                e.preventDefault();
                erase();
              }}
              onClick={(e) => e.detail === 0 && erase()}
            >
              <span>
                <svg viewBox="0 0 34 24" className="w-8" aria-hidden>
                  <path d="M11 2H32V22H11L2 12z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
                  <path d="M16 8l8 8m0-8l-8 8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** The same keyboard to look at: what is gone, and what has gone just now. */
export function SmallKeyboard({ alive, fresh }: { alive: string; fresh: readonly string[] }) {
  return (
    <div className="not-the-e-keys not-the-e-keys-small" role="img" aria-label={`Gone now: ${fresh.join(", ")}`}>
      {ROWS.map((row) => (
        <div key={row}>
          {[...row].map((letter) => (
            <span key={letter} className="not-the-e-key" data-state={alive.includes(letter) ? undefined : fresh.includes(letter) ? "fresh" : "burnt"}>
              <span>{alive.includes(letter) || fresh.includes(letter) ? letter : ""}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
