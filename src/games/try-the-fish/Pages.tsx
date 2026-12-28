"use client";

/** The pictures between and after the meals, with little to do in them. */

import { useMemo } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, SeatView, SendResult, TableView } from "@/hub/contract";
import { cx, ems, listNames } from "@/hub/kit";
import { PocketBoard, StoolRow, Words } from "@/party";
import { shortName } from "@/party/rules";
import { Bones, FishWhole } from "./fish";
import { Plate } from "./food";
import { Figure, Player } from "./people";
import type { Move, View } from "./rules";
import { u } from "./scene";
import { isSmall, MIDDLE, WIDE, type Stand } from "./stage";
import { billLines } from "./told";
import { Cloth, Lid, Paper, PAPER, Room, WARM } from "./world";

const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

interface Page {
  view: View;
  table: TableView;
  me: SeatView;
  h: number;
}

function Title({ h, children, sub }: { h: number; children: string; sub?: string }) {
  return (
    <div className="try-the-fish-words" style={{ height: u(h), paddingTop: u(6) }}>
      <Words as="h1" w={350} h={h - (sub ? 34 : 14)} most={33} least={15}>
        {children}
      </Words>
      {sub && <p>{sub}</p>}
    </div>
  );
}

/** Him, on his plate, on his side. It is his table too. */
function Lying({ x, y, k }: { x: number; y: number; k: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <g transform="scale(1.5 1.2)">
        <Plate w={3.6} />
      </g>
      <g transform="translate(-6 -26) rotate(-9)">
        <FishWhole open={0.12} w={5} />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Before the last round                                               */
/* ------------------------------------------------------------------ */

export function Board({ view, table, me, h }: Page) {
  const seats = table.seats.filter((s) => !s.gone).length;
  const small = isSmall(h);
  const top = small && seats > 6 ? 62 : 84;
  // Few people, large letters.
  const k = Math.min(seats > 5 ? 1 : seats > 4 ? 1.1 : 1.22, (h - top - 4) / (seats * 47.2));
  const list = seats * 47.2 * k + (seats === 4 ? 52 : 0);
  const room = h - top - list;
  return (
    <>
      <Paper h={h}>
        <Room h={h} floor={room > 130 ? h - 110 : h + 40} calm={table.calm} />
        {room > 130 && <Cloth h={h} edge={h - 118} />}
        {room > 130 && <Lying x={MIDDLE - 4} y={h - 52} k={Math.min(0.78, room / 210)} />}
      </Paper>
      <Title h={top}>Last round. Everything counts double.</Title>
      <div className="try-the-fish-board" style={{ top: u(top) }}>
        <div style={{ width: u(358 / k), height: u(seats * 47.2 * k), transform: `scale(${k})`, transformOrigin: "0 0" }}>
          <PocketBoard table={table} me={me.id} scores={view.scores} />
        </div>
        {seats === 4 && <p>Back to your own stools, if anybody walked.</p>}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Somebody isn't there                                                */
/* ------------------------------------------------------------------ */

/** A phone that slept through a meal or two, and everybody who waits for it. */
export function Away({ view, table, me, h, send }: Page & { send: (m: Move) => Promise<SendResult> }) {
  const mine = view.away.includes(me.id);
  const holding = view.phase === "hold";
  const names = view.away.map((id) => table.who(id).name);
  const small = isSmall(h);
  const edge = small ? 268 : 326;
  const person: Stand = { x: 82, y: edge + 60, k: small ? 1 : 1.16 };
  return (
    <>
      <Paper h={h}>
        <Room h={h} floor={edge + 4} hatch={{ x: 246, y: edge - (small ? 44 : 60), k: small ? 1 : 1.16 }} calm={table.calm} chairs={[{ x: 6, k: 0.7 }]} />
      </Paper>
      <Title h={small ? 86 : 104}>{mine ? "There you are." : `${listNames(names)} ${names.length > 1 ? "are" : "is"} away. The kitchen keeps it warm.`}</Title>
      <Figure stand={person}>
        <Player index={me.avatar} job="guest" mood={mine ? "wave" : "deadpan"} still={table.calm} />
      </Figure>
      <Paper h={h} className="try-the-fish-over">
        <Cloth h={h} edge={edge} />
        <g transform={`translate(${small ? 262 : 258} ${edge + (small ? 76 : 88)}) scale(${small ? 0.86 : 1})`}>
          <Plate />
          <Lid />
        </g>
      </Paper>
      {mine && (
        <button type="button" className="try-the-fish-button" data-testid="back" onClick={() => void send({ type: "back" })} style={{ top: u(edge + (small ? 128 : 152)) }}>
          I&apos;m back
        </button>
      )}
      {mine && !holding && <p className="try-the-fish-foot">You&apos;re in from the next meal.</p>}
    </>
  );
}

/** No table this time. Everybody else has one. */
export function Next({ view, table, me, h }: Page) {
  const small = isSmall(h);
  const edge = small ? 292 : 352;
  const job = useMemo(() => {
    const jobs: Record<PlayerId, string> = {};
    for (const t of view.tables) {
      jobs[t.waiter] = "serves";
      for (const g of t.guests) jobs[g] = view.ordered.includes(g) ? "ordered" : "eats";
    }
    return jobs;
  }, [view.tables, view.ordered]);
  return (
    <>
      <Paper h={h}>
        <Room h={h} floor={edge + 4} hatch={{ x: 254, y: edge - 60, k: small ? 1 : 1.14 }} calm={table.calm} chairs={[{ x: 8, k: 0.72 }]} />
      </Paper>
      <Title h={small ? 86 : 104}>You&apos;re in from the next meal.</Title>
      <Figure stand={{ x: 88, y: edge + 52, k: small ? 1.06 : 1.24 }}>
        <Player index={me.avatar} job="guest" still={table.calm} />
      </Figure>
      <Paper h={h} className="try-the-fish-over">
        <Cloth h={h} edge={edge} />
      </Paper>
      <div className="try-the-fish-stools" style={{ top: u(edge + 34) }}>
        <p>Watch the row until then.</p>
        <StoolRow table={table} me={me.id} note={(id) => job[id] ?? ""} />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The bill                                                            */
/* ------------------------------------------------------------------ */

const ZIG = 17;

export function Bill({ view, table, me, h }: Page) {
  const bill = view.bill!;
  const seats = table.seats.filter((s) => !s.gone || (bill.tally[s.id]?.ate ?? 0) > 0);
  const all = seats.map((s) => s.name);
  const lines = billLines(bill, table.seats.map((s) => s.id), (id) => table.who(id).name);
  const small = isSmall(h);
  const top = small ? 66 : 84;
  const foot = small ? 104 : 142;
  const row = Math.min(120, (h - top - foot - 14) / seats.length);
  const [l, r, end] = [26, 364, Math.min(h - 10, top + row * seats.length + foot)];
  const teeth = Array.from({ length: ZIG }, (_, i) => `L${(r - ((r - l) / ZIG) * (i + 0.5)).toFixed(1)} ${end + (i % 2 ? -2 : 9)}`).join("");
  return (
    <>
      <Paper h={h}>
        <Room h={h} floor={h - 40} hatch={{ x: MIDDLE, y: small ? 70 : 92, k: 1.5 }} calm={table.calm} />
      </Paper>
      <div className={cx("try-the-fish-bill", !table.calm && "try-the-fish-prints")}>
        <Paper h={h}>
          <path d={`M${l} -40H${r}V${end}${teeth}L${l} ${end}z`} fill={PAPER.base} {...ink} strokeWidth={5} />
          <path d={`M${l + 18} ${top - 5}H${r - 18}M${l + 18} ${top + row * seats.length + 8}H${r - 18}`} stroke={PAPER.line} strokeWidth="3" strokeDasharray="1 9" strokeLinecap="round" />
        </Paper>
        <h1 style={{ height: u(top - 8), fontSize: u(small ? 27 : 32) }}>The bill</h1>
        <ol style={{ top: u(top) }}>
          {seats.map((s, i) => {
            const { ate = 0 } = bill.tally[s.id] ?? {};
            const name = s.id === me.id ? "You" : ems(s.name) > 8 ? shortName(s.name, all) : s.name;
            return (
              <li key={s.id} style={{ height: u(row), animationDelay: `${0.35 + i * 0.16}s` }}>
                <b style={{ fontSize: u(Math.min(30, row * 0.62, 118 / ems(name))) }}>{name}</b>
                <span style={{ fontSize: u(Math.min(76, row * 1.15, 190 / Math.max(1, ate))) }}>{ate ? Array.from({ length: ate }, (_, j) => <Bones key={j} />) : <i>no fish</i>}</span>
              </li>
            );
          })}
        </ol>
        <div className="try-the-fish-sum" style={{ top: u(top + row * seats.length + 14), height: u(foot - 22) }}>
          {lines.map((line, i) => (
            <Words key={i} w={296} h={(foot - 28) / 2} most={24} least={14} style={{ animationDelay: `${0.5 + (seats.length + i * 2) * 0.16}s` }}>
              {line}
            </Words>
          ))}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Whoever has the most points, and of those whoever sold more fish. As in the rules. */
function winnersOf(view: View, table: TableView): PlayerId[] {
  const best = Math.max(0, ...table.seats.map((s) => view.scores[s.id] ?? 0));
  if (!best) return [];
  const level = table.seats.map((s) => s.id).filter((id) => (view.scores[id] ?? 0) === best);
  const sold = (id: PlayerId) => view.bill?.tally[id]?.sold ?? 0;
  const most = Math.max(...level.map(sold));
  return level.filter((id) => sold(id) === most);
}

export function Trophy({ view, table, h }: Page) {
  const { calm } = table;
  const won = winnersOf(view, table);
  const small = isSmall(h);
  const rest = table.seats.filter((s) => !s.gone && !won.includes(s.id));
  const top = 66;
  const edge = h - (small ? 118 : 142);
  const sill = edge - (small ? 80 : 96);
  const many = won.length;
  const who = many > 3 ? `${many} people` : listNames(won.map((id) => table.who(id).name));
  // The fish is held up high, and above him there is still something to read.
  const k = Math.min(many > 4 ? 0.62 : many > 2 ? 0.8 : small ? 1.1 : 1.34, (edge - top - 90) / 180);
  const gap = Math.min(170, 330 / Math.max(1, many));
  const feet = edge + 30 * k;
  const head = feet - 210 * k;
  const slot = Math.min(118, (WIDE - 10) / Math.max(1, rest.length));
  return (
    <>
      <Paper h={h}>
        <Room h={h} floor={edge + 4} hatch={{ x: MIDDLE, y: sill, k: Math.min(small ? 1.7 : 2, (sill - top) / 143) }} chef={won.length ? "best" : "shrug"} calm={calm} chairs={[{ x: 4, k: 0.7 }, { x: 388, k: 0.7, flip: true }]} />
        <path d={`M${MIDDLE - 150} ${edge - 88}H${MIDDLE + 150}L${WIDE + 20} ${edge + 4}H-20z`} fill={WARM.light} opacity="0.22" />
      </Paper>
      <Title h={top} sub={many ? "The fish has no comment." : "The fish stays where he is."}>
        {many ? `${who} ${many > 1 ? "win" : "wins"}.` : "Nobody wins."}
      </Title>
      {won.map((id, i) => (
        <Figure key={id} stand={{ x: MIDDLE + (i - (many - 1) / 2) * gap, y: feet, k }}>
          <Player index={table.who(id).avatar} job="guest" mood="win" still />
        </Figure>
      ))}
      <Paper h={h} className="try-the-fish-front-paper">
        {won.length > 0 && (
          <g transform={`translate(${MIDDLE - 16} ${head + (many > 2 || small ? -6 : 6)})`}>
            <g className={calm ? undefined : "try-the-fish-held"}>
              <g transform={`scale(${small ? 0.82 : 1.06})`}>
                <FishWhole open={0.55} gaze={[0.5, 0.7]} w={4.6} />
              </g>
            </g>
          </g>
        )}
        <Cloth h={h} edge={edge} />
        {!won.length && <Lying x={MIDDLE} y={edge + 30} k={1} />}
      </Paper>
      <ol className="try-the-fish-crowd" style={{ top: u(edge - 8), height: u(h - edge + 8) }}>
        {rest.map((s, i) => (
          <li key={s.id} style={{ width: u(slot) }}>
            <span style={{ fontSize: u(Math.min(small ? 104 : 124, slot * 1.16)) }}>
              <Player index={s.avatar} job="waiter" mood={(["happy", "sad", "sly", "idle"] as const)[i % 4]} bare still={calm} />
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
