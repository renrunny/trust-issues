/** Somebody with a card stuck to their forehead, and no idea what it says. */

import type { CSSProperties } from "react";
import { cardName, type Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { Character, memberOf, type Mood } from "@/components/cast/Character";
import { cx } from "@/hub/kit";

/** How far down somebody's eyebrows are, in em: that is where the card ends, and it differs a lot between a banana and a mug. */
export function browOf(avatar: number): number {
  const { face } = memberOf(avatar);
  return (face.y - 27 * face.s + 14) / 200;
}

/** Where the card is stuck on. The drawing is 248 by 254 around (-24, -14), and 200 of that are 1em. */
function spotOf(avatar: number): CSSProperties {
  const { face, crown } = memberOf(avatar);
  return { "--x": `${((face.x * 0.7 + crown.x * 0.3 + 24) / 248) * 100}%`, "--brow": browOf(avatar) } as CSSProperties;
}

export interface ForeheadProps {
  avatar: number;
  mood: Mood;
  /** Null for the back of a card, undefined for somebody without one. */
  card: Card | null | undefined;
  /** My own: the back asks what everybody else knows. */
  mine?: boolean;
  /** It turns over now. */
  turning?: boolean;
  dim?: boolean;
  still?: boolean;
  /** Everybody has it stuck on a little differently. */
  tilt?: number;
  className?: string;
}

const Back = ({ mine, dim }: Pick<ForeheadProps, "mine" | "dim">) => (
  <>
    <CardBack dim={dim} />
    {mine && <b>?</b>}
  </>
);

/** 1em is the size of the character. Its card stands out over its head. */
export function Forehead({ avatar, mood, card, mine, turning, dim, still, tilt = 0, className }: ForeheadProps) {
  return (
    <span className={cx("bb-fig", className)} data-dim={dim ? "" : undefined} style={spotOf(avatar)}>
      <Character index={avatar} mood={mood} still={still} />
      {card !== undefined && (
        <span className="bb-card" role="img" aria-label={card ? cardName(card) : "A card, face down"} style={{ "--tilt": `${tilt}deg` } as CSSProperties}>
          {card && turning ? (
            <span className="bb-turn">
              <span className="bb-front">
                <CardFace card={card} decorative />
              </span>
              <span className="bb-back">
                <Back mine={mine} />
              </span>
            </span>
          ) : card ? (
            <CardFace card={card} dim={dim} decorative />
          ) : (
            <Back mine={mine} dim={dim} />
          )}
        </span>
      )}
    </span>
  );
}
