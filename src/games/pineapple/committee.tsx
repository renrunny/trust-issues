"use client";

/** The committee on the wall, in the order in which it sits: whoever has answered looks at you, and whoever is thinking looks at the ceiling. */

import type { Mood } from "@/hub/kit";
import type { PlayerId, TableView } from "@/hub/contract";
import { shortName } from "@/party/rules";
import { Portrait } from "./members";
import { u, whim } from "./scene";
import type { RowPlan } from "./stage";
import { Spot } from "./world";

/** Everybody by the name that fits under a portrait. */
export function namesOf(table: Pick<TableView, "seats" | "who">, ids: readonly PlayerId[], me: PlayerId): string[] {
  const all = table.seats.map((s) => s.name);
  return ids.map((id) => (id === me ? "You" : ids.length > 4 ? shortName(table.who(id).name, all) : table.who(id).name));
}

export function Committee({ table, ids, plan, mood, away }: { table: Pick<TableView, "who">; ids: readonly PlayerId[]; plan: RowPlan; mood: (id: PlayerId) => Mood; away: readonly PlayerId[] }) {
  return (
    <>
      {ids.map((id, i) => {
        const s = table.who(id);
        const how = mood(id);
        return (
          <div key={id} role="img" aria-label={s.name}>
            <Spot x={plan.x[i]} y={plan.y}>
              <div style={{ transform: `rotate(${((whim(id) - 0.5) * 7).toFixed(1)}deg)` }}>
                <Portrait index={s.avatar} hat={s.index} mood={how} w={plan.w} h={plan.h} away={away.includes(id)} flip={(how === "sly" && i % 2 === 1) || (how === "think" && i % 2 === 0)} />
              </div>
            </Spot>
            {plan.names[i] && (
              <span className="pineapple-name" style={{ left: u(plan.names[i].x), top: u(plan.names[i].y), fontSize: u(plan.names[i].size) }}>
                {plan.names[i].text}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}
