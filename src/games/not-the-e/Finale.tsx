"use client";

/** The end: two clues worth another look, hung up where the wall was. The people and the case are drawn by the Tv as always. */

import type { TableView } from "@/hub/contract";
import { Avatar, cx } from "@/hub/kit";
import type { View } from "./rules";
import { fitted } from "./Wall";

type Keep = NonNullable<NonNullable<View["best"]>["gem"]>;

function Trophy({ table, title, keep, wide, late }: { table: TableView; title: string; keep: Keep; wide: boolean; late: number }) {
  const s = table.who(keep.by);
  const w = wide ? 640 : 515;
  return (
    <div className="relative" style={{ width: `${w / 16}rem`, height: "7.8rem" }}>
      <div className="not-the-e-paper" data-new="" style={{ animationDelay: `${late}s`, gap: "0.15rem" }}>
        <span style={{ fontSize: "1.4rem", opacity: 0.72 }}>{title}</span>
        <span style={{ fontSize: "2.9rem", letterSpacing: "0.02em" }}>{keep.text}</span>
        <span className="flex items-center gap-2" style={{ fontSize: `${fitted(`was ${keep.thing}, by ${s.name}`, w - 90, 1.7)}rem` }}>
          was {keep.thing}, by {s.name}
          <Avatar index={s.avatar} mood="happy" className="text-[1.1rem]" />
        </span>
      </div>
    </div>
  );
}

export function Finale({ view, table }: { view: View; table: TableView }) {
  const { gem, dud } = view.best ?? { gem: null, dud: null };
  const both = !!gem && !!dud;
  return (
    <div className="absolute inset-0">
      <span className="not-the-e-string" style={{ top: "0.55rem" }} />
      <div className={cx("absolute inset-x-0 top-[0.7rem] flex justify-center", both ? "gap-[8.4rem]" : "" /* The lamp hangs between them. */)}>
        {gem && <Trophy table={table} title="Clue of the night" keep={gem} wide={!both} late={0.1} />}
        {dud && <Trophy table={table} title="Nobody got this" keep={dud} wide={!both} late={0.3} />}
      </div>
    </div>
  );
}
