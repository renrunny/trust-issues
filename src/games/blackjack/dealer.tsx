/** The house: whoever deals tonight, dressed for it, behind their half of the table. */

import type { CSSProperties, ReactNode } from "react";
import type { Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { Character, memberOf, type Costume, type Mood } from "@/components/cast/Character";
import { line, type Member } from "@/components/cast/ink";

/** A green eyeshade and a bow tie. Nobody argues with those. */
export function dressed({ face, crown }: Member): Costume {
  // Between the top of the head and the brows, whatever the head looks like.
  const y = Math.max(crown.y + 6, Math.min(face.y - 33 * face.s, crown.y + 34));
  const tie = face.y + 58 * face.s;
  return {
    mask: (
      <g transform={`translate(${face.x} ${tie})`}>
        <path d="M0 0L-19-10Q-23 0-19 10ZM0 0L19-10Q23 0 19 10Z" fill="#e5484d" {...line} strokeWidth={4} />
        <circle r="5.5" fill="#ff8f93" {...line} strokeWidth={4} />
      </g>
    ),
    hat: (
      <g transform={`translate(${face.x} ${y}) scale(${face.s})`}>
        <path d="M-45-2Q0-17 45-2L43-15Q0-30-43-15Z" fill="#fff8ec" {...line} strokeWidth={4.5} />
        <path d="M-45-3Q0-18 45-3Q64 9 60 21Q0-4-60 21Q-64 9-45-3Z" fill="#1fbf7a" fillOpacity="0.9" {...line} strokeWidth={4.5} />
        <path d="M-45 5Q0-9 45 5" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="4" strokeLinecap="round" />
      </g>
    ),
  };
}

export function Dealer({ index, mood, still }: { index: number; mood: Mood; still?: boolean }) {
  return <Character index={index} mood={mood} still={still} costume={dressed} />;
}

/** Printed on every table in the world, and it is most of what there is to know about the house. */
function Print() {
  return (
    <svg viewBox="0 0 360 34" aria-hidden className="bj-print">
      <path id="bj-arc" d="M10 4Q180 46 350 4" fill="none" />
      <text fill="#ffd9a8" fillOpacity="0.8" fontSize="13.5" fontWeight="700" letterSpacing="0.6" fontFamily="var(--ff-display), system-ui, sans-serif">
        <textPath href="#bj-arc" startOffset="50%" textAnchor="middle">
          Dealer draws to 16, stops at 17
        </textPath>
      </text>
    </svg>
  );
}

/** Whoever deals, what they say, and the table in front of them. `children` stand on it, beside the dealer. */
export function Table({ index, mood, says, flat, children }: { index: number; mood: Mood; says?: ReactNode; /** `children` lie on the felt instead of standing on it. */ flat?: boolean; children?: ReactNode }) {
  return (
    <div className="bj-scene" data-flat={flat ? "" : undefined}>
      {/* Everybody's eyes are above the table, also those of the short ones. */}
      <div className="bj-dealer" style={{ marginBottom: `${(((memberOf(index).face.y - 82) / 200) * 1.05).toFixed(3)}em` }}>
        <Dealer index={index} mood={mood} />
      </div>
      {says && (
        <p key={String(says)} className="bj-says">
          {says}
        </p>
      )}
      <div className="bj-felt">
        <Print />
      </div>
      <div className="bj-on">{children}</div>
    </div>
  );
}

/** The dealer's cards. Null is the one lying face down. The newest one has just been dealt. */
export function DealerCards({ cards, turned }: { cards: readonly (Card | null)[]; turned: boolean }) {
  return (
    <span className="bj-row" data-many={cards.length > 2 ? "" : undefined} style={{ "--n": cards.length } as CSSProperties}>
      {cards.map((card, i) => (
        <span key={`${i}${card ?? ""}`} data-new={turned && i === cards.length - 1 ? (i === 1 ? "turn" : "draw") : undefined}>
          {card ? <CardFace card={card} /> : <CardBack />}
        </span>
      ))}
    </span>
  );
}
