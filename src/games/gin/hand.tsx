"use client";

/** Gin: my own cards on the phone, sorted out, with what holds together held together and what is loose in one number. */

import { useState, type CSSProperties, type ReactNode } from "react";
import { cardName, type Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { Secret } from "@/games/_shared/Pocket";
import { cx } from "@/hub/kit";
import { HAND_WIDE, layHand, RIM, type Clasp } from "./layout";
import type { MyView } from "./rules";

/** Where something lies, in widths of a card. How far the second row is from the first is up to the css. */
export const at = (x: number, row: number): CSSProperties => ({ transform: `translate(${x.toFixed(3)}em, calc(var(--pitch) * ${row}))` });

/** What a set or a run lies on, a little larger than its cards. */
export function Clasps({ clasps, names }: { clasps: readonly Clasp[]; names?: readonly string[] }) {
  return clasps.map((c, i) => <i key={`${c.row}.${i}.${names?.[i] ?? ""}`} className="gin-clasp" style={{ ...at(c.x, c.row), width: `${(c.w + 2 * RIM).toFixed(3)}em`, zIndex: c.row * 20 }} />);
}

/** What is loose, and what it has to come down to. */
function Loose({ points, knockAt }: { points: number; knockAt: number }) {
  return (
    <p className="gin-loose" data-low={points <= knockAt ? "" : undefined}>
      <b key={points}>{points}</b>
      loose
      {points > knockAt && <small>knock at {knockAt}</small>}
    </p>
  );
}

/** How a card gets into the hand is settled when it gets there. If that changed later, the whole hand would come in again. */
function Come({ how, i, children }: { how: "deal" | "new" | undefined; i: number; children: ReactNode }) {
  const [came] = useState({ how, delay: how === "deal" ? `${i * 45}ms` : undefined });
  return (
    <span className="gin-come" data-how={came.how} style={{ animationDelay: came.delay }}>
      {children}
    </span>
  );
}

export interface GinHandProps {
  mine: MyView;
  knockAt: number;
  picked: Card | null;
  dealing: boolean;
  onTap: (card: Card) => void;
  onStuck: () => void;
}

export function GinHand({ mine, knockAt, picked, dealing, onTap, onStuck }: GinHandProps) {
  const { spots, clasps } = layHand(
    mine.melds.map((m) => m.cards),
    mine.loose,
  );
  // Face down it may not show either how well they go together.
  const backs = layHand([], mine.hand).spots;
  const throwing = mine.throws.length > 0;
  const left = mine.throws.find((x) => x.card === picked)?.left ?? mine.deadwood;
  const size = { "--n": HAND_WIDE } as CSSProperties;
  return (
    <Secret
      className="gin-secret"
      covered={
        <span className="gin-hand" style={size}>
          {backs.map((s) => (
            <span key={s.card} className="gin-card" style={{ ...at(s.x, s.row), zIndex: s.row * 20 + 1 }}>
              <CardBack />
            </span>
          ))}
        </span>
      }
    >
      <div className="gin-hand" role="group" aria-label="Your hand" style={size}>
        <Clasps clasps={clasps} names={mine.melds.map((m) => m.name)} />
        {/* Always in the same order in the page, so that a card glides to its new place. */}
        {[...spots]
          .sort((a, b) => (a.card < b.card ? -1 : 1))
          .map((s) => {
            const i = spots.indexOf(s);
            const up = picked === s.card;
            const stuck = mine.stuck === s.card;
            const fresh = mine.drawn === s.card;
            return (
              <button
                key={s.card}
                type="button"
                className={cx("gin-card", throwing && "cursor-pointer")}
                data-card={s.card}
                data-testid={stuck ? "stuck" : throwing ? "card" : undefined}
                aria-pressed={up}
                aria-disabled={!throwing || stuck}
                aria-label={`${cardName(s.card)}${s.meld === null ? ", loose" : `, one of ${mine.melds[s.meld].name}`}`}
                style={{ ...at(s.x, s.row), zIndex: s.row * 20 + i + 1 }}
                onClick={() => throwing && (stuck ? onStuck() : onTap(s.card))}
              >
                <Come how={dealing ? "deal" : fresh ? "new" : undefined} i={i}>
                  <CardFace decorative card={s.card} raised={up} ring={up ? "var(--color-gold)" : undefined} />
                  {fresh && !up && <em className="gin-new">New</em>}
                </Come>
              </button>
            );
          })}
        <Loose points={left} knockAt={knockAt} />
      </div>
    </Secret>
  );
}
