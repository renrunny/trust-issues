"use client";

/**
 * Your Problem Now, on one phone: my tower in the dining car, my two things
 * under my thumb, and at the top where all of it goes next. The whole picture
 * above my two things is the button that lets go.
 */

import { useCallback, useMemo, useRef, useState } from "react";
import type { PocketProps, TableView } from "@/hub/contract";
import { canSound, Pad, PocketPlace, PocketScene, useBeats, useFrames, usePhoneSound, usePlayhead } from "@/party";
import { pay, shortName } from "@/party/rules";
import { ramp } from "@/party/time";
import { Car, type Thumb } from "./car";
import { FINALE, letGo } from "./engine";
import { Hand } from "./hand";
import { Next } from "./next";
import { Platform, Steam } from "./platform";
import type { Move, View } from "./rules";
import { at, put, u } from "./scene";
import { useSounds } from "./sounds";
import { planOf, type Put } from "./stage";
import { ask, told, toldLast } from "./told";
import { Ask, Bill, BILLS, Track } from "./words";
import { CEILING } from "./world";
import "./your-problem.css";

/** Only where somebody has turned the sound on: it would stop the music that this phone is playing. */
function Speaker() {
  usePhoneSound();
  return null;
}

export function Pocket(props: PocketProps<View, Move>) {
  return (
    <section className="your-problem" data-testid="pocket" data-phase={props.view.phase}>
      {canSound() && <Speaker />}
      <PocketPlace colour={CEILING} />
      <PocketScene>{(h) => <Trip {...props} h={h} />}</PocketScene>
    </section>
  );
}

/** So high is the strip with the hub's button. */
const BUTTON = 86;

/** Points as they are once the show has paid out. */
function paid(view: View) {
  const scores = { ...view.scores };
  return view.phase === "show" && view.show ? pay(scores, view.show.gained) : scores;
}

function Trip({ view, table, me, send, h }: PocketProps<View, Move> & { h: number }) {
  const plan = useMemo(() => planOf(h), [h]);
  const { phase, round, show, mine } = view;
  const name = useCallback((id: string) => shortName(table.who(id).name, table.seats.map((s) => s.name)), [table]);
  const playhead = usePlayhead(table);
  const hang = useRef<Put | null>(null);
  const onHang = useCallback((where: Put | null) => void (hang.current = where), []);

  const [picked, setPicked] = useState<{ round: number; i: 0 | 1 } | null>(null);
  const [thumb, setThumb] = useState<Thumb | null>(null);
  const [nudge, setNudge] = useState({ round: 0, n: 0 });
  const own = thumb?.round === round ? thumb : null;
  const pick = picked?.round === round ? picked.i : null;
  const dropped = own?.i ?? mine?.drop?.i ?? null;
  const asked = phase === "drop" && !!mine && dropped === null;
  const held = asked && pick !== null ? mine.hand[pick] : null;

  /** They tapped where nothing happens: the line says what to do, and hops. */
  const sayAgain = () => setNudge({ round, n: nudge.round === round ? nudge.n + 1 : 1 });
  const letIt = async () => {
    if (pick === null || !hang.current) return sayAgain();
    const second = playhead();
    const stamp = performance.now();
    setThumb({ round, i: pick, x: letGo(view.swing, round, second), from: hang.current, stamp });
    const sent = await send({ type: "drop", i: pick, at: second });
    // The game had been paused, and this phone hadn't heard of it yet: back on the hook. A drop that is refused for any other reason stays dropped, and the bill says that it got lost.
    if (!sent.ok && sent.code === "not_now") setThumb((now) => (now?.stamp === stamp ? null : now));
  };

  const last = phase === "show" && !!show?.finale;
  const lost = own !== null && show?.outcomes[me.id]?.how === "waiter";
  const bill = useMemo(() => (phase === "show" && show ? told({ round }, show, me.id, name, lost) : null), [phase, show, round, me.id, name, lost]);
  const lastBill = useMemo(() => (phase === "show" && show ? toldLast(show, me.id, name) : null), [phase, show, me.id, name]);
  const out = useBeats(table, last ? [FINALE.bow] : [], undefined, `${table.step}:bow`) > 0;
  useSounds(view, table, me.id, own);

  // What the rules say as soon as they know it, and what this phone knows before that.
  const line = ask(own && mine && !mine.drop ? { ...view, mine: { ...mine, drop: { i: own.i, x: own.x, missed: false, lean: 0 } }, done: [...view.done, me.id] } : view, me.id, held, name);

  // The hub's button gets a strip of its own at the bottom once it is over. Until then this keeps the room for it, and nobody jumps.
  const [ground, setGround] = useState(0);
  const low = h - (phase === "over" ? 6 : BUTTON);
  if (ground === 0 || (phase === "over" ? low < ground - 1 : low !== ground)) setGround(low);

  if (phase === "over") return <Platform table={table} scores={view.scores} h={h} ground={ground || low} over />;
  return (
    <>
      {out ? (
        <Platform table={table} scores={paid(view)} h={h} ground={ground || low} />
      ) : (
        <>
          <Car view={view} table={table} me={me.id} plan={plan} pick={pick} thumb={thumb} onHang={onHang} />
          <Next view={view} table={table} name={name} />
          <Track view={view} table={table} />
          <Ask text={line} nudge={nudge.round === round ? nudge.n : 0} view={view} table={table} />
          <Pad testid="stage" label="Let go" className="your-problem-pad" style={{ height: u(h - plan.cards) }} disabled={!asked || table.paused} onDown={() => void letIt()} />
          {mine && <Hand key={round} hand={mine.hand} times={view.times} pick={pick} dropped={dropped} nudge={nudge.round === round ? nudge.n : 0} onPick={(i) => (i === pick ? sayAgain() : setPicked({ round, i }))} table={table} plan={plan} up={phase !== "show"} late={phase !== "drop"} />}
          {bill && <Bill told={bill} {...BILLS.first} table={table} plan={plan} />}
          {lastBill && <Bill told={lastBill} {...BILLS.last} table={table} plan={plan} />}
        </>
      )}
      {last && <Curtain table={table} h={h} />}
    </>
  );
}

/** Goes up over the whole phone and on, and behind it the car has turned into a station. */
function Curtain({ table, h }: { table: TableView; h: number }) {
  const steam = useRef<SVGSVGElement>(null);
  useFrames(table, (t) => {
    const k = ramp(t, FINALE.bow - 0.45, FINALE.bow + 0.05) + ramp(t, FINALE.bow + 0.1, FINALE.bow + 0.7);
    put(steam.current, "opacity", k > 0 && k < 2 ? (table.calm ? (1 - Math.abs(k - 1)).toFixed(3) : "1") : "0");
    put(steam.current, "transform", table.calm ? at(0, -30) : at(0, k <= 1 ? (h + 60) * (1 - k) ** 2 - 30 : -30 - (h + 380) * (k - 1) ** 2));
  });
  return <Steam h={h} ref={steam} />;
}
