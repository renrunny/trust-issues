/** Nothing left to do: whoever keeps us waiting stands where the buttons were, large enough to point at. */

import type { CSSProperties } from "react";
import type { TableView } from "@/hub/contract";
import { Character } from "@/hub/kit";
import { shorten } from "./names";

/** Lies over its parent, so that the place of the buttons stays as large as it is. `--late` is how tall one may be. */
export function Late({ table, me }: { table: Pick<TableView, "seats" | "calm">; me: string }) {
  const late = table.seats.filter((s) => s.waiting && s.id !== me);
  const n = late.length;
  if (!n) return null;
  const small = n > 4;
  // In ems of the letters below, on the narrowest phones we draw for.
  const room = Math.min(112, 343 / n) / (small ? 11.8 : 14.1);
  const names: string[] = [];
  for (const s of late) names.push(shorten(s.name, room, names));
  return (
    <ul className="absolute inset-0 flex items-end justify-center" style={{ "--n": n, fontSize: "min(var(--late, 4.9rem), calc((min(100vw, 28rem) - 2rem) / var(--n) * 0.78))" } as CSSProperties} aria-hidden>
      {late.map((s, i) => (
        <li key={s.id} className="flex min-w-0 flex-col items-center leading-[0]" style={{ width: "min(7rem, calc(100% / var(--n)))" }}>
          <Character index={s.avatar} mood="think" still={table.calm || n > 3} />
          <b className="text-mute mt-1 max-w-full overflow-hidden leading-[1.2] font-bold whitespace-nowrap" style={small ? { fontSize: "0.74rem", letterSpacing: "-0.02em" } : { fontSize: "0.88rem" }}>{names[i]}</b>
        </li>
      ))}
    </ul>
  );
}
