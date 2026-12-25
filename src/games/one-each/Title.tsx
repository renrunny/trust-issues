"use client";

/** The words on the wall: what to shout one of, and later, smaller, what that was. */

import type { RefObject } from "react";
import { ems } from "@/hub/kit";
import type { View } from "./rules";
import { Card } from "./world";

type TitleCard = NonNullable<View["card"]>;

/** Only these sets say in words what the gold sign means. After that the number in its corner is enough. */
const EXPLAINED = 2;
/** Between the two curtains, in rem: at the height of the title, and further down. */
const WALL = 58;
const LOWER = 62;
/** What the stamp needs of that on either side of the title. */
const STAMP = 3;

/** One line if it can be read from the couch, two if not. With a sign below it there is only room for one. */
export function fitTitle({ title, given, encore }: TitleCard): { size: number; lines: 1 | 2 } {
  const one = Math.min(4.9, (WALL - (encore ? 2 * STAMP : 0)) / ems(title));
  if (given || one >= 3.6) return { size: one, lines: 1 };
  const words = title.split(" ");
  const half = Math.min(...words.slice(1).map((_, i) => Math.max(ems(words.slice(0, i + 1).join(" ")), ems(words.slice(i + 1).join(" ")))));
  return { size: Math.min(4, WALL / half), lines: 2 };
}

/**
 * The title card: what to shout one of, how many there are, and one of them for
 * free. `big` is the gold sign, which the scene lets down on two strings.
 */
export function Title({ card, view, drums, hint, read, stamped, big }: { card: TitleCard; view: View; drums: number; /** In a crowd there is no room for it at the edge of the stage. */ hint: string | null; /** The gold sign has come down. */ read: boolean; stamped: boolean; big: RefObject<HTMLDivElement | null> }) {
  const { size, lines } = fitTitle(card);
  const given = view.n <= EXPLAINED && !card.encore ? card.given?.line : undefined;
  // On the drums it makes room for the sign, and the sign for the count.
  const small = hint ?? (view.line || drums || card.encore ? null : card.note);
  /** How far down the sign hangs, in rem: below however many lines of text there are. */
  const down = hint ? 13.6 : small ? 12.4 : card.encore ? 10.9 : 10.6;
  return (
    <>
      <div className="one-title">
        <p className="one-count">
          {view.n === view.of ? "Last set" : `Set ${view.n} of ${view.of}`}
          {view.times > 1 && <b>Everything counts triple</b>}
        </p>
        <h2 data-testid="title" data-lines={lines} style={{ fontSize: `${size}rem`, transform: `scale(${1 + drums * 0.03})` }}>
          {card.title}
          {stamped && <span className="one-again">Again</span>}
        </h2>
        {/* The encore has been played before: what happened then is worth more than the rule. */}
        {card.recap ? (
          <p className="one-recap" style={{ fontSize: `${Math.max(1.4, Math.min(1.65, 47 / ems(card.recap)))}rem` }}>
            {card.recap}
          </p>
        ) : (
          // On the drums a set about somebody has them, the title and the count, and that is enough.
          <p className="one-rule" data-gone={card.kind === "open" && drums ? "" : undefined} style={{ fontSize: `${Math.max(1.4, Math.min(1.8, LOWER / ems(card.rule + (given ?? ""))))}rem` }}>
            <span>{card.rule}</span>
            {given && (
              <span className="one-under" data-gone={read ? undefined : ""}>
                {given}
              </span>
            )}
          </p>
        )}
        {small && (
          <p className="one-note" data-hint={hint ? "" : undefined}>
            {small}
          </p>
        )}
      </div>
      {card.given && (
        <div className="one-drop">
          <div ref={big} className="one-big">
            <div data-testid="given" style={{ transform: `translate(-50%, ${down}rem)` }}>
              <Card gold label={card.given.name} room={520} most={3.5} strings={230} corner={card.given.pays} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Small, above the line: which set this is. */
export function Where({ view, card }: { view: View; card: TitleCard }) {
  return (
    <p className="one-where">
      <span>{view.n === view.of ? "Last set" : `Set ${view.n} of ${view.of}`}</span>
      <b data-testid="title">{card.title}</b>
      {view.times > 1 && <span className="text-gold">Triple</span>}
    </p>
  );
}
