"use client";

/**
 * Don't Poke My Toast. The phones lie flat on the bar, side by side, and all
 * hands are on all of them. So this isn't a screen with buttons but one piece
 * of a long breakfast counter: Counter.tsx, and between the rounds the racks
 * that slide over it (Racks.tsx).
 */

import { useEffect, useState } from "react";
import { Character } from "@/components/cast/Character";
import type { PocketProps, SeatView } from "@/hub/contract";
import { canSound, PocketPlace, PocketScene, usePhoneSound, usePlayhead } from "@/party";
import { Counter, type Mode } from "./Counter";
import { ROUNDS, RUN_SECONDS } from "./engine";
import { Opening, Overhead } from "./Opening";
import { usePokes } from "./pokes";
import { Racks } from "./Racks";
import type { Move, View } from "./rules";
import { planOf, WIDE } from "./stage";
import { SAY, waitingFor } from "./told";
import "./toast.css";
import { at, PANEL, u } from "./world";

/** So long the picture before stays under or over the new one. */
const CHANGE = 1000;

/** Only where somebody has turned the sound on: it would stop the music that this phone is playing. */
function Speaker() {
  usePhoneSound();
  return null;
}

type Kind = "counter" | "racks";
const isLive = (v: View) => v.phase === "run" || v.phase === "lock";
const kindOf = (v: View): Kind => (isLive(v) || !v.tally ? "counter" : "racks");

/** The last view of the other kind, for a moment after the change. */
function useGone(view: View): View | null {
  const [now, setNow] = useState(view);
  const [gone, setGone] = useState<View | null>(null);
  if (now !== view) {
    if (kindOf(now) !== kindOf(view)) setGone(now);
    setNow(view);
  }
  useEffect(() => {
    if (!gone) return;
    const timer = setTimeout(() => setGone(null), CHANGE);
    return () => clearTimeout(timer);
  }, [gone]);
  return gone && kindOf(gone) !== kindOf(view) ? gone : null;
}

export function Pocket({ view, table, me, send }: PocketProps<View, Move>) {
  const playhead = usePlayhead(table);
  const { pokes, add } = usePokes({ view, table, me: me.id, send, second: () => (view.phase === "run" ? playhead() : RUN_SECONDS) });
  const gone = useGone(view);
  const kind = kindOf(view);

  /** I have said that my phone is down, whether the others have heard it yet or not. */
  const [said, setSaid] = useState(0);
  const waiting = view.phase === "ready";
  const down = waiting && (said === view.round || view.ready.includes(me.id));
  const lieDown = () => {
    const { round } = view;
    setSaid(round);
    void send({ type: "ready" }).then((res) => {
      if (!res.ok) setSaid((n) => (n === round ? 0 : n));
    });
  };

  const counter = kind === "counter" ? view : gone;
  const racks = kind === "racks" ? view : gone;
  const first = waiting && !view.tally;
  const mode: Mode = kind === "racks" ? "under" : first ? (down ? "practice" : "cold") : isLive(view) && view.mine?.in ? "round" : "cold";
  const out = kind === "counter" && !first && !view.mine?.in;
  return (
    <section className="toast-p" data-testid="pocket" data-phase={view.phase}>
      {canSound() && <Speaker />}
      <PocketPlace colour={PANEL} />
      <PocketScene>
        {(h) => (
          <>
            {counter && <Counter key={`counter:${counter.round}`} view={counter} table={table} me={me} h={h} mode={mode} pokes={pokes} add={add} />}
            {first && down && <Overhead h={h} most={view.lonely ? SAY.lonely : SAY.practice} less={view.lonely ? undefined : waitingFor(table, view.ready)} />}
            {first && <Opening h={h} me={me} table={table} away={down} onDown={lieDown} />}
            {out && <Asleep h={h} me={me} words={view.phase === "over" ? (table.results?.headline ?? "") : view.round < ROUNDS ? SAY.out : SAY.outLast} calm={table.calm} />}
            {racks?.tally && <Racks key={`racks:${racks.tally.round}`} view={racks} table={table} me={me} h={h} away={kind !== "racks"} down={down} onDown={lieDown} />}
          </>
        )}
      </PocketScene>
    </section>
  );
}

/** Too late for this round, or nobody to play with. */
function Asleep({ h, me, words, calm }: { h: number; me: SeatView; words: string; calm: boolean }) {
  const plan = planOf(h);
  const size = plan.zone * 0.94;
  return (
    <>
      {words && <Overhead h={h} most={words} />}
      <div className="toast-asleep" style={{ transform: at(WIDE / 2 - size * 0.5, plan.rows[1] - size), fontSize: u(size / 1.24) }}>
        <Character index={me.avatar} mood="asleep" still={calm} />
      </div>
    </>
  );
}
