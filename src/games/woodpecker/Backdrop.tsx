"use client";

import type { TvProps } from "@/hub/contract";
import { Paint, Place } from "@/party";
import type { View } from "./rules";
import { isDark, places, SEAT } from "./stage";
import { Beam, Cloud, FarPines, NearPines, NIGHT, Sky, Stump, Trunk } from "./world";
import "./woodpecker.css";

/** The clearing behind the whole TV. The hub's title and players sit on top, so the top and the bottom stay dark. */
export function Clearing({ view, table }: TvProps<View>) {
  const { shot } = places(view, table.seats.map((s) => s.id));
  const dark = isDark(view);
  const dim = view.phase === "tail" && shot === "turn";
  return (
    <Place sky={NIGHT.top} ground={NIGHT.ground}>
      <Paint>
        <Sky />
      </Paint>
      <svg className="party-paint woodpecker-cloud" data-calm={table.calm ? "" : undefined} data-moves="" viewBox="0 0 1216 528" aria-hidden>
        <Cloud />
      </svg>
      <Paint>
        <FarPines />
        <NearPines />
        <Trunk />
        <Stump />
      </Paint>
      <div className="woodpecker-fades absolute" data-on={dark || dim ? "" : undefined} style={{ inset: "-12.5rem -44rem -24rem", background: "#07161a", opacity: dark ? 0.62 : dim ? 0.4 : 0 }} />
      <svg className="party-paint woodpecker-fades" data-on={dark ? "" : undefined} style={{ opacity: dark ? 1 : 0 }} viewBox="0 0 1216 528" aria-hidden>
        <g transform={`translate(${SEAT.x + 80} 0)`}>
          <Beam />
        </g>
      </svg>
    </Place>
  );
}
