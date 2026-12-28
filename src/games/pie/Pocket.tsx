"use client";

/**
 * There's a Pie Coming, on one phone. While somebody chooses: the barn, and
 * the counter in front of it. In between: only the barn, the same on all
 * phones at the same instant.
 *
 * What a neighbour must not read is only here while a thumb is down, and what
 * its own owner must not know is not here at all (rules.ts never sends it).
 */

import { useMemo, useRef, useState } from "react";
import type { PocketProps } from "@/hub/contract";
import { PocketPlace, PocketScene, useBeats, useFrames, useWish } from "@/party";
import { Barn } from "./barn";
import { Counter, Sign } from "./counter";
import { showTimes, type Act } from "./engine";
import "./pie.css";
import type { Move, View } from "./rules";
import { put, useWay } from "./scene";
import { planOf } from "./stage";
import { showLines } from "./told";
import { at, LOFT } from "./world";

/** So much of the picture goes to the hub's button when the game is over. */
const BUTTON = 82;

export function Pocket(props: PocketProps<View, Move>) {
  return (
    <section className="pie-p" data-testid="pocket" data-phase={props.view.phase}>
      <PocketPlace colour={LOFT} />
      <PocketScene>{(h) => <Evening {...props} h={h} />}</PocketScene>
    </section>
  );
}

function Evening({ view, table, me, send, h }: PocketProps<View, Move> & { h: number }) {
  const { calm } = table;
  const { phase, mine } = view;
  // Whoever leaves in the middle of a show finishes the picture.
  const row = table.seats
    .filter((s) => (phase === "show" && view.show ? s.id in view.show.did : !s.gone))
    .map((s) => s.id)
    .join(" ");
  const plan = useMemo(() => planOf(h, row ? row.split(" ") : [], phase === "over" ? BUTTON : 0), [h, row, phase]);

  const [act, wish] = useWish<Act | null>(table, mine?.act ?? null, (what) => (what ? send(what) : Promise.resolve({ ok: true as const })));
  const [thumb, setThumb] = useState(false);
  const [known, setKnown] = useState(false);
  const up = thumb && phase === "pick";

  const mode = phase === "show" || phase === "over" ? phase : up ? "look" : "pick";
  const way = useWay(mode, calm);
  const front = useRef<HTMLDivElement>(null);
  useFrames(table, () => {
    const { from, k } = way();
    const gone = mode === "over" ? 1 : mode === "show" ? k : from === "show" ? 1 - k : 0;
    put(front.current, "transform", at(0, plan.counter.top + gone * (h - plan.counter.top + 24)));
    put(front.current, "visibility", gone >= 1 ? "hidden" : "visible");
  });

  const told = useMemo(() => (view.show && phase === "show" ? { at: showTimes(view.show, view.last).line, ...showLines(view.show, view.round, (id) => table.who(id).name) } : null), [view.show, phase, view.last, view.round, table]);
  const read = useBeats(table, told ? [told.at] : [], undefined, `${table.step}:words`) > 0;

  return (
    <Barn view={view} table={table} me={me} plan={plan} mode={mode}>
      {phase === "show" && told && <Sign plan={plan} main={told.main} aside={told.aside} up={read} calm={calm} />}
      <div ref={front} className="pie-counter">
        {mine && <Counter view={view} mine={mine} table={table} me={me} plan={plan} act={act} up={up} known={known} onUp={setThumb} onKnown={() => setKnown(true)} onAct={wish} />}
      </div>
    </Barn>
  );
}
