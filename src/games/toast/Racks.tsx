"use client";

/**
 * What a round came to. Everybody has a toast rack, in the order they sit, and
 * all of them fill at the same time, one slice a beat, so that it is a race.
 * After the last round it is played out in full, and then whoever has won sits
 * down on their rack and eats.
 */

import { memo, useMemo, useRef, useState } from "react";
import { memberOf } from "@/components/cast/Character";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { bounce, easeOut, ramp, useBeats, useFrames, Words } from "@/party";
import { shortName } from "@/party/rules";
import { Ending } from "./Ending";
import { BOTTOM, leaders, RACKS_UP, showTimes, type Paid, type ShowTimes } from "./engine";
import { Peeker, type Look } from "./folk";
import { Press } from "./Opening";
import type { Told, View } from "./rules";
import { put, show, useProps, type Props } from "./scene";
import * as sound from "./sounds";
import { endOf, fitOf, planOf, racksOf, WIDE, type RackPlan } from "./stage";
import { BEFORE, SAY, waitingFor } from "./told";
import { Art, Crown, Crumbs, highOf, Notice, RackBack, RackFront, Shelf, Slice, StillLife, Wall, u } from "./world";

/** One slice, or what is left of it. */
interface Piece extends Paid {
  id: PlayerId;
  /** Its name on the page. */
  key: string;
  /** When it lands. */
  at: number;
  x: number;
  w: number;
  h: number;
  step: number;
}

/** The racks are on their way in for this long. */
const SLIDE = 0.3;
/** They fall for this long. */
const DROP = 0.16;
/** The crown is in the air for this long before it lands. */
const FALL = 0.42;
/** After the last round: so long before the sentence does the winner get up on their rack. */
const SEATED = 0.25;
/** Long after everything. */
const DONE = 99;
const FACES: readonly Look[] = ["easy", "wide", "laugh", "sore"];

/** All pieces of all racks, from left to right. */
function piecesOf(tally: Told, times: ShowTimes, plan: RackPlan): Piece[] {
  const twins = times.last.length;
  const columns = times.slices.length;
  const cell = (plan.w - 18) / (columns + 1.6 * twins);
  return tally.row.flatMap((id) => {
    const rack = tally.racks[id] ?? [];
    const early = rack.filter((p) => !p.last);
    const late = rack.filter((p) => p.last);
    const piece = (p: Paid, k: number, last: boolean): Piece => {
      const step = (p.lost ? p.shown : p.paid) / p.times - BOTTOM;
      const w = last ? Math.min(52, cell * 1.6 * 0.88) : Math.min(38, cell * 1.2);
      return {
        ...p,
        id,
        key: `${id}:${last ? "last" : "slice"}:${k}`,
        at: (last ? times.last[k] : times.slices[k]) ?? times.hush,
        x: 9 + (last ? (columns + 1.6 * (k + 0.5)) * cell : (k + 0.5) * cell),
        w,
        h: Math.max(w * 0.62, Math.min(plan.slice * (last ? 1 : 0.94), w * 3) * highOf(step)),
        step,
      };
    };
    return [...early.slice(0, columns).map((p, k) => piece(p, k, false)), ...late.slice(0, twins).map((p, k) => piece(p, k, true))];
  });
}

/** The clock of the show. Between the rounds the rules may start another one, because somebody dawdles or nobody is there, and the show goes on by the first. */
function useShowClock(view: View, table: TableView): TableView {
  const { clock } = table;
  // Somebody has pressed the button already, so it is over.
  const [kept, setKept] = useState(() => (view.phase === "ready" && (view.lonely || view.ready.length > 0) ? null : clock));
  if (kept && clock && (clock.deadline !== kept.deadline || clock.total !== kept.total)) {
    const moved = clock.deadline - clock.total - (kept.deadline - kept.total);
    if (!view.lonely && (Math.abs(moved) < 700 || clock.total === kept.total)) setKept(clock);
  }
  return useMemo(() => ({ ...table, clock: kept }), [table, kept]);
}

export function Racks({ view, table, me, h, away, down, onDown }: { view: View; table: TableView; me: SeatView; h: number; /** The next round has begun, and the racks go. */ away: boolean; /** I have said that I'm ready. */ down: boolean; onDown: () => void }) {
  const tally = view.tally!;
  const { calm } = table;
  const last = view.phase === "final" || view.phase === "over";
  const watch = useShowClock(view, table);
  const over = away || view.phase === "over" || !watch.clock;

  const times = useMemo(() => showTimes(tally.round), [tally.round]);
  const all = table.seats.map((s) => s.name);
  const longest = Math.max(...tally.row.map((id) => ems(shortName(table.who(id).name, all))));
  const plan = useMemo(() => racksOf(h, tally.row.length, longest, last), [h, tally.row.length, longest, last]);
  const pieces = useMemo(() => piecesOf(tally, times, plan), [tally, times, plan]);
  const crowned = useMemo(() => {
    if (!last) return leaders(tally.after, tally.row);
    const best = Math.max(...Object.values(tally.after));
    return best > 0 ? tally.row.filter((id) => tally.after[id] === best) : [];
  }, [tally, last]);
  const digits = String(Math.max(...tally.row.map((id) => tally.after[id] ?? 0))).length;
  const props = useProps();

  /* ---- moments ---- */
  const seated = times.line - SEATED;
  const moments = useMemo<readonly (readonly [number, string])[]>(
    () => [
      ...times.slices.map((s) => [s, "slice"] as const),
      ...times.last.map((s) => [s, "last"] as const),
      [times.total, "total"],
      ...(last ? ([[seated, "seated"]] as const) : []),
      [times.line, "line"],
      [times.button, "button"],
    ],
    [times, last, seated],
  );
  const been = useBeats(
    watch,
    moments.map((m) => m[0]),
    (i) => {
      const what = moments[i][1];
      if (what === "slice") sound.slice(i % 4);
      else if (what === "last") (last ? sound.thud : () => sound.slice(5, 0.34))();
      else if (what === "total" && crowned.length) (last ? sound.crown : sound.ding)();
    },
    `${table.gameNo}:${tally.round}:${view.phase}`,
  );
  const past = (what: string) => over || been > moments.findIndex((m) => m[1] === what);

  /* ---- movement ---- */
  const slid = useRef<number | null>(null);
  const draw = (clock: number) => {
    const t = over ? DONE : clock;
    const e = props.on;
    // On all phones at once, or as soon as this one has heard of it. If it was only opened later, they are just there.
    slid.current ??= t > RACKS_UP + 2 ? 0 : Math.max(RACKS_UP - SLIDE, t);
    const up = easeOut(ramp(t, slid.current, slid.current + SLIDE));
    if (calm) put(e.all, "opacity", up.toFixed(2));
    else put(e.all, "transform", up < 1 ? `translateY(${((1 - up) * 101).toFixed(1)}%)` : "none");
    const won: Record<PlayerId, number> = {};
    for (const p of pieces) {
      const el = e[p.key];
      const since = t - p.at;
      const fall = calm ? 0 : p.last && last ? DROP * 1.5 : DROP;
      show(el, since >= -fall);
      if (since < -fall) continue;
      if (since >= 0) won[p.id] = (won[p.id] ?? 0) + p.paid;
      const k = ramp(since, -fall, 0);
      const squash = since > 0 && since < 0.4 && !calm ? 0.2 * Math.exp(-since * 14) * Math.cos(since * 34) : 0;
      put(el, "at", `translate(${p.x.toFixed(1)} ${(-(1 - k * k) * 46).toFixed(1)}) scale(${(1 + squash * 0.7).toFixed(3)} ${(1 - squash).toFixed(3)})`);
    }
    const thud = last && !calm ? Math.max(0, ...times.last.map((s) => (t >= s && t < s + 0.6 ? Math.exp(-(t - s) * 6) * Math.abs(Math.cos((t - s) * 13)) * (1 - ramp(t - s, 0.4, 0.6)) * ramp(t - s, 0, 0.03) : 0))) : 0;
    const quiet = t >= times.hush && t < times.last[0];
    const settled = t >= times.last[times.last.length - 1] + 0.05;
    tally.row.forEach((id, i) => {
      const points = (tally.before[id] ?? 0) + (settled ? (tally.won[id] ?? 0) : (won[id] ?? 0));
      put(e[`total:${id}`], "text", String(points));
      // Every rack hops a little differently, like things on a table that somebody hit.
      put(e[`rack:${id}`], "at", `translate(0 ${(-thud * (13 + (i % 3) * 5)).toFixed(1)}) rotate(${(thud * (i % 2 ? 1.6 : -1.6)).toFixed(2)})`);
      const mine = pieces.filter((p) => p.id === id && t >= p.at && t < p.at + 1.2 && (p.last || !p.paid));
      const latest = mine[mine.length - 1];
      const top = crowned.includes(id);
      const look: Look = t >= times.total ? (top ? "laugh" : last || !crowned.length ? "sore" : "easy") : quiet || (t > times.last[0] && !latest) ? "wide" : latest ? (latest.paid ? "laugh" : "sore") : "easy";
      for (const l of FACES) show(e[`${l}:${id}`], l === look);
      if (!top) return;
      const c = calm ? (t >= times.total ? 1 : 0) : ramp(t, times.total - FALL, times.total + 0.16);
      show(e[`crown:${id}`], c > 0);
      put(e[`crown:${id}`], "at", `translate(0 ${(-(1 - (calm ? 1 : bounce(c))) * 150).toFixed(1)})`);
    });
  };
  useFrames(watch, draw);

  /* ---- the picture ---- */
  const line = past("line");
  const end = last && past("seated");
  const words = tally.lines[me.id];
  return (
    <div ref={props.ref("all")} className={cx("toast-racks", away && (calm ? "toast-fades" : "toast-sinks"))} data-testid="racks">
      <Wall h={h} to={end ? endOf(h, 1).shelf + 7 : last ? h : plan.next.y - 4} />
      {last && end ? (
        <Ending h={h} table={table} me={me} tally={tally} calm={calm} still={over} />
      ) : (
        tally.row.map((id, i) => <Row key={id} id={id} i={i} plan={plan} index={table.who(id).avatar} name={shortName(table.who(id).name, all)} me={id === me.id} pieces={pieces} crowned={crowned.includes(id)} props={props} last={last} most={digits} />)
      )}
      {!last && (
        <Art x={WIDE / 2} y={plan.next.y + plan.next.h * 0.42} z={2} style={{ opacity: past("button") ? 0 : 1, transition: "opacity 0.25s" }}>
          <StillLife />
        </Art>
      )}
      {line && (
        <Notice y={plan.line.y} h={plan.line.h} z={20} className={over ? undefined : "animate-rise"}>
          <Words as="h2" w={WIDE - 58} h={plan.line.h - 10} most={27}>
            {tally.line}
          </Words>
        </Notice>
      )}
      {!last && line && words && (
        <div className={cx("toast-mine", !over && "animate-rise")} style={{ top: u(plan.mine.y), height: u(plan.mine.h), background: memberOf(me.avatar).limb }}>
          <Words w={WIDE - 28} h={plan.mine.h - 6} most={21}>
            {words}
          </Words>
        </div>
      )}
      {!last && past("button") && <Next plan={plan} small={planOf(h).small} view={view} table={table} down={down || away} onDown={onDown} />}
    </div>
  );
}

const Row = memo(function Row({ id, i, plan, index, name, me, pieces, crowned, props, last, most }: { id: PlayerId; i: number; plan: RackPlan; index: number; name: string; me: boolean; pieces: readonly Piece[]; crowned: boolean; props: Props; last: boolean; /** Digits of the highest number. */ most: number }) {
  const { h, row, base, label, slice, face, head } = plan;
  const floor = plan.top + (i + 1) * row - base;
  const fit = fitOf(index, 4, head, face * 0.98);
  return (
    <>
      <Art y={floor + base + 2} z={1}>
        <Shelf y={0} />
      </Art>
      <Peeker x={8 + face / 2} y={floor + base - 5} z={2} w={face + 24} h={h} index={index} looks={FACES} fit={fit} on={(what) => props.ref(`${what}:${id}`)}>
        {crowned && (
          <g transform={`translate(${fit.crown.x} ${fit.crown.y + face * 0.06}) scale(${face / 175})`}>
            <g ref={props.ref(`crown:${id}`)} style={{ visibility: "hidden" }}>
              <Crown />
            </g>
          </g>
        )}
      </Peeker>
      <Art x={plan.x} y={floor} z={3}>
        <g ref={props.ref(`rack:${id}`)}>
          <RackBack w={plan.w} tall={slice} />
          {pieces.map(
            (p) =>
              p.id === id && (
                <g key={p.key} ref={props.ref(p.key)} style={{ visibility: "hidden" }}>
                  {p.paid || p.lost ? <Slice w={p.w} h={p.h} step={p.step} lost={p.lost} words={p.last ? (p.lost ? "?" : String(p.paid)) : undefined} /> : <Crumbs w={Math.max(12, p.w * 0.8)} />}
                </g>
              ),
          )}
          <RackFront w={plan.w} tall={slice} base={base} label={label} name={name} me={me} colour={memberOf(index).limb} />
        </g>
        <text ref={props.ref(`total:${id}`)} className="toast-type toast-total" x={plan.w + (label ? 28 : 33)} y={label ? 1 : 6} fontSize={Math.min(last ? 42 : 36, row * 0.66, 92 / most)} textAnchor="middle" />
      </Art>
    </>
  );
});

/** What is new in the round that comes, and the button for it. */
function Next({ plan, small, view, table, down, onDown }: { plan: RackPlan; small: boolean; view: View; table: TableView; down: boolean; onDown: () => void }) {
  const [first, second] = BEFORE[view.round - 1] ?? [];
  const key = small ? 54 : 62;
  const top = plan.next.y;
  const high = plan.next.h - key - 8;
  const waits = view.lonely ? SAY.lonely : waitingFor(table, view.ready);
  return (
    <div className="toast-next animate-rise">
      <div style={{ top: u(top), height: u(high) }}>
        {first && (
          <Words w={WIDE - 32} h={high * 0.62} most={25}>
            {first}
          </Words>
        )}
        {second && (
          <Words w={WIDE - 32} h={high * 0.36} most={16}>
            {second}
          </Words>
        )}
      </div>
      {down ? (
        <div className="toast-waits" style={{ top: u(top + high), height: u(key) }}>
          {waits && (
            <Words w={WIDE - 40} h={key - 6} most={24}>
              {waits}
            </Words>
          )}
        </div>
      ) : (
        <Press y={top + high} h={key} words={`Ready for round ${view.round}`} onPress={onDown} />
      )}
    </div>
  );
}
