/** What a player has caught in this hand, pinned to the edge of their plate. */

import { CardFace } from "@/components/cards/CardFace";
import type { SeatInfo, View } from "./rules";
import { CrownSign, MoonSign } from "./art";
import { cost, JACK, points, QUEEN } from "./words";

export function Caught({ p, view, below }: { p: SeatInfo; view: View; /** For the plate at the top, where there is no room above it. */ below: boolean }) {
  const cards = [view.queenWith === p.id && QUEEN, view.jackWith === p.id && JACK].filter((c) => c !== false);
  return (
    <span className="hrt-caught" data-below={below ? "" : undefined}>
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
