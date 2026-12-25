/** What a player has caught in this hand, pinned to the edge of their plate. */

import { CardFace } from "@/components/cards/CardFace";
import type { SeatInfo, View } from "./rules";
import { CrownSign, MoonSign } from "./art";
import { cost, JACK, points, QUEEN } from "./words";

export function Caught({ p, view, at }: { p: SeatInfo; view: View; /** Where their plate is (see seatSpot). */ at: { x: number; y: number } }) {
  const cards = [view.queenWith === p.id && QUEEN, view.jackWith === p.id && JACK].filter((c) => c !== false);
  return (
    // Under the plates at the top, and beside the middle, where their own card of the trick lies.
    <span className="hrt-caught" data-below={at.y < 30 ? "" : undefined} data-aside={Math.abs(at.x - 50) < 1 ? "" : undefined}>
      {cards.map((c) => (
        <CardFace key={c} card={c} className="hrt-pinned" />
      ))}
      <b key={p.points} className="hrt-cost" data-good={p.points <= 0 ? "" : undefined}>
        {cost(p.points)}
      </b>
      {view.chasing === p.id && <MoonSign className="hrt-pinned text-[2.3rem]" />}
    </span>
  );
}

/** The match so far: fewest points is best, and that is worth a crown. */
export function Total({ p, view }: { p: SeatInfo; view: View }) {
  if (view.hand === 1 || p.place > 1) return <>{points(p.total)}</>;
  return (
    <span className="text-gold">
      {points(p.total)} <CrownSign />
    </span>
  );
}
