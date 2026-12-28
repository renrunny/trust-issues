"use client";

/**
 * The guest's phone is the menu. It lies flat on the bar between the two of
 * them: closed while the waiter reads, open for as long as somebody has to
 * choose, and closed again when they have.
 *
 * It is made to be read from the side, by the waiter, in the dark: where a
 * finger comes down the whole menu goes dark except for that one dish, and the
 * light that runs through the row is the time they have left to say something.
 */

import { useEffect, useRef } from "react";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { cx, ems, listNames } from "@/hub/kit";
import { Words } from "@/party";
import { INK } from "@/components/cast/ink";
import type { Dish as Position } from "./engine";
import type { Finger } from "./finger";
import { Dish } from "./food";
import { Player } from "./people";
import type { View } from "./rules";
import { u, useFade } from "./scene";
import * as sound from "./sounds";
import { isSmall, menuPlan, WIDE } from "./stage";
import { hasLeft, hintLine, mates } from "./told";
import { NIGHT, PAPER, Paper, Print, WARM } from "./world";

const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** To a guest whose waiter has gone home. */
const PICK = "Just pick one.";

/** The bar itself, from above. */
function Bar({ h }: { h: number }) {
  return (
    <Paper h={h}>
      <rect x="-2" y="-60" width={WIDE + 4} height={h + 70} fill={NIGHT.dark} />
      <path d={[-20, 96, 210, 322, 436, 548].map((y) => `M-4 ${y}C90 ${y - 5} 210 ${y + 6} 396 ${y - 2}`).join("")} fill="none" stroke={NIGHT.deep} strokeWidth="4" />
      <path d="M40 40q60 -8 110 2M250 150q50 6 90 -2M30 262q40 8 100 0M230 376q70 -8 120 4M60 490q50 6 80 0" fill="none" stroke={NIGHT.wall} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
    </Paper>
  );
}

export function Menu({ view, table, me, h, finger }: { view: View; table: TableView; me: SeatView; h: number; finger: Finger }) {
  const { phase, ordered, meal } = view;
  const { calm } = table;
  const { on, looks, sent, hold } = finger;
  const mine = view.mine!;
  const here = view.tables[mine.table!];
  const name = (id: PlayerId) => table.who(id).name;
  const waiter = table.who(here.waiter);
  const left = waiter.gone ? hasLeft([waiter.name]) : null;
  const done = sent || mine.order !== null;
  const open = phase === "sell" && !done;
  const plan = menuPlan(h);

  const was = useRef(open);
  useEffect(() => {
    if (was.current !== open) sound.paper();
    if (was.current && !open && done) sound.orderIn();
    was.current = open;
  }, [open, done]);
  useEffect(() => {
    if (on !== null) sound.touch(on);
  }, [on]);

  /* ---- on the cover ---- */
  const read = view.read.includes(here.waiter);
  const late = ordered.filter((id) => id !== me.id).length > 0 && !done;
  const slow = view.tables.flatMap((t) => t.guests).filter((id) => id !== me.id && !ordered.includes(id) && !table.who(id).gone);
  const alone = table.seats.filter((s) => !s.gone).length === 2;
  const teach = meal <= 2;
  const cover = ((): Cover => {
    if (done) {
      const wait = slow.length > 2 ? `${slow.length} people are` : slow.length ? `${listNames(slow.map(name))} ${slow.length > 1 ? "are" : "is"}` : null;
      return { title: left ? "Ordered." : `Ordered. Look at ${waiter.name}.`, lines: wait ? [`${wait} still choosing.`] : [] };
    }
    if (left) return { title: left, lines: [PICK] };
    const lines = teach ? [`Phone flat on the bar, where ${waiter.name} can see it.`, `One is the old fish. One is the chef's best. ${waiter.name} knows.`] : [];
    if (mine.where[here.waiter] === "far" && !here.again) lines.unshift(`Stay where you are. Walking is ${waiter.name}'s job.`);
    // Another table may be slower than ours, and then there is nothing left to watch but the face.
    lines.push(!read ? `Now watch ${waiter.name} read.` : teach ? "Watch that face." : `${waiter.name} knows. Watch that face.`);
    return { title: `${here.again ? "Swap jobs. " : ""}You're the guest.`, sub: teach || !alone ? mates([here.waiter], mine.where, name) : undefined, lines };
  })();

  const question = left ? PICK : `“${here.ask}”`;
  const next = left && !looks ? "Point at one." : hintLine(looks, on !== null);
  const hint = sent ? "Ordered." : `${late ? "Last orders. " : ""}${next}`;
  return (
    <>
      <Bar h={h} />
      <div ref={hold} className="try-the-fish-page" data-testid="menu" data-down={on === null ? undefined : ""} data-open={open ? "" : undefined} style={{ height: u(h) }}>
        <header style={{ height: u(plan.head) }}>
          <p>{left ?? `Ask ${waiter.name}:`}</p>
          <Words as="h1" w={350} h={plan.head - 38} most={29} least={18}>
            {question}
          </Words>
        </header>
        {here.menu.map((dish, i) => (
          <Row key={dish.id} dish={dish} i={i as Position} plan={plan} finger={finger} small={isSmall(h)} />
        ))}
        <footer style={{ height: u(plan.hint) }} role="status">
          <Words w={352} h={plan.hint - 12} most={24} least={15}>
            {hint}
          </Words>
        </footer>
      </div>
      <Front h={h} open={open} ajar={view.open} calm={calm} cover={cover} avatar={waiter.avatar} reading={!done && !read && !left && phase === "seat"} />
    </>
  );
}

function Row({ dish, i, plan, finger, small }: { dish: View["tables"][number]["menu"][number]; i: Position; plan: ReturnType<typeof menuPlan>; finger: Finger; small: boolean }) {
  const lit = finger.on === i;
  const mark = finger.marks[i];
  const longest = Math.max(...dish.name.split(" ").map(ems));
  return (
    <div ref={(el) => finger.row(i, el)} className="try-the-fish-row" data-testid={`dish-${i}`} data-lit={lit ? "" : undefined} style={{ height: u(plan.row) }}>
      <span ref={(el) => finger.fill(i, el)} className="try-the-fish-fill" aria-hidden>
        {/* Its front, by hand */}
        <svg viewBox="0 0 24 160" preserveAspectRatio="none">
          <path d="M-2 -4H12C20 10 6 24 14 40C22 56 6 68 12 84C20 100 8 112 14 128C20 142 8 150 14 164H-2z" fill={WARM.hatch} />
          <path d="M12 -4C20 10 6 24 14 40C22 56 6 68 12 84C20 100 8 112 14 128C20 142 8 150 14 164" fill="none" stroke="#fff6df" strokeWidth="6" />
        </svg>
      </span>
      <svg viewBox="-124 -128 248 168" className="try-the-fish-plate" style={{ width: u(small ? 148 : 164) }} aria-hidden>
        <Dish kind={dish.kind} w={6} />
      </svg>
      {mark !== undefined && !lit && (
        <span className="try-the-fish-mark" style={{ left: `${mark * 100}%` }}>
          <Print />
        </span>
      )}
      <Words as="h2" w={190} h={plan.row - 24} most={Math.min(27, 190 / longest)} least={17} ends=",:">
        {dish.name}
      </Words>
    </div>
  );
}

interface Cover {
  title: string;
  sub?: string;
  lines: string[];
}

/** The front of the menu, hinged on the left. Who serves you is on it, as large as life. */
function Front({ h, open, ajar, calm, cover, avatar, reading }: { h: number; open: boolean; /** In a moment. */ ajar: boolean; calm: boolean; cover: Cover; avatar: number; reading: boolean }) {
  const faded = useFade<HTMLDivElement>(calm && open ? 0 : 1, 0.25);
  const small = isSmall(h);
  return (
    <div ref={faded} className="try-the-fish-hinge" data-open={open && !calm ? "" : undefined} data-ajar={ajar && !calm ? "" : undefined} style={{ height: u(h), visibility: calm && open ? "hidden" : undefined }} aria-hidden={open}>
      <div className="try-the-fish-cover">
        <Paper h={h}>
          <path d={`M7 12C7 7 11 5 16 5L372 7C379 7 384 11 384 18L382 ${h - 18}C382 ${h - 10} 378 ${h - 6} 370 ${h - 6}L18 ${h - 5}C11 ${h - 5} 7 ${h - 9} 7 ${h - 16}z`} fill="#e07b34" {...ink} strokeWidth={5} />
          <path d={`M7 12C7 7 11 5 16 5H34V${h - 5}H18C11 ${h - 5} 7 ${h - 9} 7 ${h - 16}z`} fill="#b9551f" />
          <path d={`M34 6V${h - 5}`} {...ink} strokeWidth={3.5} />
          <path d={`M50 24H366V${h - 24}H50z`} fill="none" stroke="#f6b06c" strokeWidth="3" strokeLinejoin="round" />
          <path d={`M50 44V24H70M346 24H366V44M366 ${h - 44}V${h - 24}H346M70 ${h - 24}H50V${h - 44}`} fill="none" {...ink} strokeWidth={4} />
        </Paper>
        <div className="try-the-fish-front" style={{ height: u(h - 56) }}>
          <Words as="h1" w={286} h={small ? 66 : 76} most={33} least={22}>
            {cover.title}
          </Words>
          {cover.sub && <p className="try-the-fish-sub">{cover.sub}</p>}
          <div className="try-the-fish-frame">
            <svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
              <rect width="300" height="200" fill={NIGHT.wall} />
              <path d={[40, 80, 120, 160].map((y, i) => `M0 ${y}H300${[0, 1, 2, 3, 4].map((x) => `M${x * 70 + (i % 2) * 35} ${y}v-40`).join("")}`).join("")} stroke={NIGHT.grout} strokeWidth="3" opacity="0.6" fill="none" />
            </svg>
            <span>
              <Player index={avatar} job="waiter" still={calm} />
              {reading && (
                <svg viewBox="-60 -44 120 88" className={cx("try-the-fish-reads", !calm && "try-the-fish-sway")} aria-hidden>
                  <path d="M-50 -34L2 -40L48 -32L50 34L0 40L-48 32z" fill={PAPER.base} {...ink} />
                  <path d="M1 -40V40" stroke={PAPER.line} strokeWidth="3.5" />
                  <path d="M-50 10C-58 6 -58 26 -48 26M50 10C58 6 58 26 48 26" fill="#fff" {...ink} strokeWidth={4} />
                </svg>
              )}
            </span>
          </div>
          {cover.lines.map((line, i) => (
            <p key={line} data-last={i === cover.lines.length - 1 ? "" : undefined}>
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
