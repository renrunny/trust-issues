"use client";

/**
 * Down in the alley: the count, the breath after it, and the show. One place
 * from the first cat to the last word, so that nobody loses their window.
 *
 * Everything that moves is a function of the shared clock (see useFrames), so
 * all phones along the bar do the same at the same moment, and one that is
 * opened in the middle is where the others are.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { PlayerId, SeatView, SendResult, TableView } from "@/hub/contract";
import { buzz, fmt, type Mood } from "@/hub/kit";
import { useBeats, useFrames, usePlayhead } from "@/party";
import { shortName } from "@/party/rules";
import { Cat } from "./cats";
import { Laundry, NoWay, OnTheFence, Sign, Stamp } from "./climb";
import { rungAt } from "./engine";
import type { Hands } from "./person";
import { FLIGHT, HOME, LAST_ROLL, LAST_UP, playAlley, ROLL, SLAM, THROW } from "./play";
import type { Move, View } from "./rules";
import { move, useParts, type Leaving } from "./scene";
import { alleyPlan, seatOf, type AlleyPlan, type Box } from "./stage";
import * as sound from "./sounds";
import { addedLine, aloneLine, beatenLine, callLine, gainLine, stoppedLine, unitOf, verdictLine, withoutLine } from "./told";
import { HouseWindow, Near, type Act } from "./windows";
import { Words } from "./words";
import { Chimney, Distance, Fence, House, Prop, Shoe, Spot } from "./world";

type Send = (m: Move) => Promise<SendResult>;

/** Who has which window. `ids` is a list with spaces between: the seats themselves are new objects with every message. */
function useWindows(h: number, ids: string): { plan: AlleyPlan; boxes: Record<PlayerId, Box> } {
  return useMemo(() => {
    const all = ids.split(" ");
    const plan = alleyPlan(h, all.length);
    return { plan, boxes: Object.fromEntries(all.map((id, i) => [id, plan.windows[i]])) };
  }, [h, ids]);
}

export function Alley({ h, view, table, me, name, send, leaving }: { h: number; view: View; table: TableView; me: PlayerId; name: (id: PlayerId) => string; send: Send; leaving: Leaving }) {
  const { phase, subject, climb, stopped, mine, show, out } = view;
  const { calm } = table;
  const counting = phase === "climb";
  const locked = phase === "lock";
  const showing = phase === "show" && show !== null;
  const claims = climb?.claims ?? [];
  const parts = useParts();
  const playhead = usePlayhead(table);

  /* ---- who lives here ---- */
  const seats = table.seats.filter((s) => !s.gone || view.in.includes(s.id));
  const ids = seats.map((s) => s.id).join(" ");
  const { plan, boxes } = useWindows(h, ids);

  /* ---- the count ---- */
  const passed = useBeats(table, counting && climb ? climb.ticks : [], (i) => sound.paw(i), `${table.step}:${phase}`);
  // The clock starts again when somebody has stopped it, so where it was has to be remembered.
  const [held, setHeld] = useState(0);
  if (counting && passed !== held && passed > 0) setHeld(passed);
  /** NO WAY, on this phone, before the others know. */
  const [said, setSaid] = useState<string | null>(null);
  const called = mine?.called ?? null;
  const hit = said === `${view.n}` || called !== null;
  const press = () => {
    if (hit) return;
    const at = playhead();
    setSaid(`${view.n}`);
    buzz(60);
    void send({ type: "noway", at }).then((res) => {
      if (!res.ok && res.code !== "stale") setSaid(null);
    });
  };
  /** How many numbers there have been. A phone that wakes up after the count doesn't know, and the mark hides it. */
  const rungs = show ? claims.indexOf(show.claim) + 1 : counting ? Math.max(passed, 0) : locked && !stopped ? claims.length : held || (called !== null && climb ? rungAt(climb, called) + 1 : Math.min(5, claims.length));
  const n = rungs > 0 ? claims[rungs - 1] : null;
  const marked = (locked && stopped) || (counting && hit);

  /* ---- the mark of the shoe ---- */
  /** When the shoe was thrown on this phone, by its own clock. */
  const thrown = useRef<number | null>(null);
  useEffect(() => {
    if (!marked) {
      if (counting) thrown.current = null;
      return;
    }
    const late = locked && playhead() > 0.9 && thrown.current === null;
    thrown.current ??= performance.now() / 1000 - (late ? 9 : 0);
    if (late) return;
    sound.throwIt();
    const timer = setTimeout(() => {
      sound.bump();
      buzz(40);
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the mark comes
  }, [marked]);

  /* ---- the show ---- */
  const T = show?.times;
  const rows = useMemo(() => show?.rows.filter((r) => boxes[r.id]) ?? [], [show, boxes]);
  const last = rows.length - 1;
  const star = rows[last]?.id ?? null;
  const callers = useMemo(() => show?.callers.filter((id) => boxes[id]) ?? [], [show, boxes]);
  const below = !!show && last > 0 && show.sums[last - 1] < show.claim;
  const early = !!show && show.crossed !== null && show.crossed < last;
  const crossedAt = show && T && show.crossed !== null ? T.turns[show.crossed] + (show.crossed === last ? LAST_UP + LAST_ROLL * 0.8 : ROLL) : null;
  const moments = useMemo<[string, number][]>(() => {
    if (!show || !T) return [];
    const list: [string, number][] = [
      ["caller", T.caller],
      ["hit", T.caller + THROW + FLIGHT],
      ["said", T.caller + 0.3],
      ["home", T.caller + HOME],
      ...T.turns.flatMap((t, i): [string, number][] => [
        [`turn:${i}`, t],
        [`calm:${i}`, t + 0.62],
      ]),
      ["hush", T.hush],
      ["land", T.turns[T.turns.length - 1] + LAST_ROLL],
      ["verdict", T.verdict],
      ["slam", T.verdict + SLAM],
      ["points", T.points],
    ];
    if (crossedAt !== null) list.push(["crossed", crossedAt]);
    return list.sort((a, b) => a[1] - b[1]);
  }, [show, T, crossedAt]);
  const been = useBeats(
    table,
    moments.map((m) => m[1]),
    (i) => {
      const [what, of] = moments[i][0].split(":");
      if (what === "caller" && callers.length) sound.throwIt();
      else if (what === "hit" && callers.length) sound.bump();
      else if (what === "turn" && !(Number(of) === last && last > 0)) sound.blind();
      else if (what === "verdict") {
        if (show?.verdict === "wrong") sound.chord();
        else if (show?.verdict === "right") sound.mew();
      } else if (what === "slam" && show?.verdict === "wrong") sound.slam();
      else if (what === "points" && Object.values(show?.gained ?? {}).some((x) => x > 0)) sound.points();
      if (what === "turn" && rows[Number(of)]?.id === me) buzz(30);
    },
    `${table.step}:${phase}`,
  );
  const past = (what: string) => {
    const i = moments.findIndex((m) => m[0] === what);
    return i >= 0 && i < been;
  };

  /* ---- everything that moves ---- */
  useFrames(table, (t) => playAlley(t, { parts, plan, h, me, calm, leaving: leaving !== null, phase, climb, show, stopped, rungs, thrown: thrown.current, ids, boxes, rows, callers, below, early, crossedAt }));

  /* ---- what is said, and by whom ---- */
  const words: { text: string; more?: string | null } | null = !showing || !show ? null : past("points") ? { text: gainLine(show, name, me, out.length > 0), more: beatenLine(show, name, me) } : past("verdict") ? { text: verdictLine(show, name, me) } : past("hush") && last > 0 ? null : past("said") ? { text: callLine(show, name, me) } : null;

  const actOf = (s: SeatView): { act: Act; out: Act | null; n: number | null; gain: number | null; closed: boolean } => {
    const i = rows.findIndex((r) => r.id === s.id);
    if (!show || i < 0) return { act: { mood: "deadpan", hands: "sill" }, out: null, n: null, gain: null, closed: false };
    const n = rows[i].n;
    const won = show.gained[s.id] ?? 0;
    const paid = past("points");
    const calls = callers.includes(s.id);
    const wrong = show.verdict === "wrong";
    const closed = calls && wrong && past("verdict");
    const shrugs = n === 0 && past(`turn:${i}`) && !past(`calm:${i}`);
    const act: Act = closed ? { mood: "shock", hands: "eyes" } : paid && won > 0 ? { mood: "happy", hands: "sill" } : { mood: n === 0 || i === last || past("hush") ? "deadpan" : "idle", hands: shrugs ? "shrug" : "sill" };
    let lean: Act | null = null;
    if (calls) {
      let [mood, hands]: [Mood, Hands] = ["idle", "sill"];
      if (!past("said")) [mood, hands] = ["point", "up"];
      else if (early && past("crossed")) [mood, hands] = ["deadpan", "eyes"];
      else if (below && past("hush")) [mood, hands] = [wrong && past("land") ? "shock" : "win", "up"];
      else if (shrugs) [mood, hands] = ["deadpan", "shrug"];
      if (past("verdict")) [mood, hands] = wrong ? ["shock", early ? "eyes" : "sill"] : ["win", "up"];
      lean = { mood, hands };
    }
    return { act, out: lean, n, gain: paid ? won : null, closed };
  };

  const all = table.seats.map((s) => s.name);
  const crowd = seats.length > 3;
  const asleep = counting && passed === 0;
  const alone = !!mine && !mine.in;
  const line = locked ? stoppedLine({ stopped, people: view.in.length, called: hit }) : null;
  const first = view.n === 1;
  const mySeat = table.who(me);
  const myRow = rows.find((r) => r.id === me);
  const shout = callers.includes(me) && !past("home");

  return (
    <div className="nine-cats-place" data-leaving={leaving ?? undefined}>
      <Distance />
      <div className="nine-cats-layer" style={{ transform: move(0, plan.roof) }}>
        <House>
          <Chimney />
        </House>
      </div>
      <Spot ref={parts.hold("windows")} z={5}>
        {seats.map((s) => (
          <HouseWindow key={s.id} seat={s} label={s.id === me ? "You" : crowd ? shortName(s.name, all) : s.name} box={boxes[s.id]} sill={plan.sill} small={plan.small} parts={parts} away={showing ? !rows.some((r) => r.id === s.id) : false} wide={!!show?.wild && s.id === star} {...actOf(s)} />
        ))}
      </Spot>
      <Laundry plan={plan} parts={parts} claim={subject} n={n} without={withoutLine(out, name, me)} rules={first && counting && !alone ? [addedLine(view.in, out, name, me), "Too high? Hit NO WAY. First one counts."] : []} />
      <Stamp plan={plan} parts={parts} />

      <div ref={parts.hold("fence")} className="nine-cats-layer" style={{ zIndex: 18, transform: move(0, showing ? plan.low : plan.high) }}>
        <Fence parts={parts} />
        <Spot y={-plan.low}>
          <Sign name="claim" box={plan.claim} label={["At", "least"]} parts={parts} digits={showing && show ? fmt(show.claim) : ""} />
          <Sign name="total" box={plan.total} label={past("land") ? ["All", "of us"] : ["So", "far"]} parts={parts} />
        </Spot>
      </div>
      {claims.map((_, i) => (
        <Cat key={i} i={i} parts={parts} z={20 + seatOf(i).z} />
      ))}

      {counting && !alone && !leaving && (
        <>
          <OnTheFence y={plan.button.y - 27} h={24}>
            {view.times > 1 ? "This one counts triple." : "Look at them, not at this."}
          </OnTheFence>
          <NoWay plan={plan} asleep={asleep} said={hit} onDown={press} />
        </>
      )}
      {counting && alone && (
        <OnTheFence y={plan.button.y} h={plan.button.h} big>
          {aloneLine(view)}
        </OnTheFence>
      )}
      {line && (
        <OnTheFence y={plan.button.y} h={plan.button.h - 14} big>
          {line}
        </OnTheFence>
      )}

      {words && <Words {...words} box={plan.words} />}
      {callers.map((id) => (
        <Spot key={id} ref={parts.hold(`shoe:${id}`)} z={40} style={{ visibility: "hidden" }}>
          <Prop>
            <Shoe />
          </Prop>
        </Spot>
      ))}
      <Spot ref={parts.hold("shoe:me")} z={41} style={{ visibility: "hidden" }}>
        <Prop>
          <Shoe />
        </Prop>
      </Spot>
      <Near h={h} parts={parts} seat={mySeat} shouts={shout} number={myRow ? String(myRow.n) : null} unit={unitOf(subject.unit, myRow?.n ?? 0)} />
    </div>
  );
}
