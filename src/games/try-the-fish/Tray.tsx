"use client";

/**
 * The waiter's phone is a tray, and on it lies the kitchen's note, folded. It
 * looks the same whatever the note says. Only for as long as a thumb is on it
 * the note stands open above the thumb: the guest's menu in small, with the
 * Fish on one of the dishes.
 */

import { useEffect, useRef, useState } from "react";
import { Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, SeatView, SendResult, TableView } from "@/hub/contract";
import { ems, listNames } from "@/hub/kit";
import { Pad, Words } from "@/party";
import { PAY, type Kitchen } from "./engine";
import { Dish, peakOf } from "./food";
import { Figure, Player } from "./people";
import type { Move, View } from "./rules";
import { at, u } from "./scene";
import * as sound from "./sounds";
import { isSmall, MIDDLE, WIDE, type Stand } from "./stage";
import { hasLeft, mates, walkLine } from "./told";
import { Flag, Paper, PAPER, Room, Tray as TrayArt } from "./world";

const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** A look shorter than this was a slip of the thumb, in ms. */
const LOOKED = 500;
/** Whoever is still reading after this has read it. */
const STUDIED = 3000;

export function Waiter({ view, table, me, h, send }: { view: View; table: TableView; me: SeatView; h: number; send: (m: Move) => Promise<SendResult> }) {
  const { calm } = table;
  const { phase, meal, ordered } = view;
  const mine = view.mine!;
  const here = view.tables[mine.table!];
  const name = (id: PlayerId) => table.who(id).name;
  const small = isSmall(h);

  /* ---- the note ---- */
  const [open, setOpen] = useState(false);
  const since = useRef(0);
  const told = useRef(false);
  const read = view.read.includes(me.id);
  const tell = () => {
    if (told.current || read) return;
    told.current = true;
    void send({ type: "read" }).then((res) => {
      if (!res.ok) told.current = false;
    });
  };
  const latest = useRef(tell);
  useEffect(() => {
    latest.current = tell;
  });
  useEffect(() => {
    if (!open) return;
    sound.paper();
    const timer = setTimeout(() => latest.current(), STUDIED);
    return () => clearTimeout(timer);
  }, [open]);
  const down = () => {
    since.current = performance.now();
    setOpen(true);
  };
  const up = () => {
    setOpen(false);
    if (performance.now() - since.current >= LOOKED) tell();
  };

  /* ---- words ---- */
  const alone = table.seats.filter((s) => !s.gone).length === 2;
  const guests = here.guests.filter((id) => !table.who(id).gone);
  const had = guests.filter((id) => ordered.includes(id));
  const seated = phase === "seat";
  const title = !guests.length
    ? hasLeft(here.guests.map(name))
    : seated
      ? read
        ? "Now look innocent."
        : `${here.again ? "Swap jobs. " : ""}You're the waiter.`
      : had.length
        ? `${listNames(had.map(name))} ${had.length > 1 ? "have" : "has"} ordered. Keep that face.`
        : !read
          ? "Read the note, or you earn nothing."
          : "Watch the finger.";
  const sub = !guests.length ? (here.guests.some((id) => ordered.includes(id)) ? "The order stands." : "Nothing to sell.") : had.length || (meal > 2 && alone) ? "" : mates(guests, mine.where, name);
  const walk = walkLine(guests, mine.where, name, here.again);
  const below = [seated && walk, meal <= 2 && guests.length > 0 && !had.length && `Sell the old one. Don't let ${guests.length > 1 ? "them" : name(guests[0])} see this.`].filter((x): x is string => !!x);

  /* ---- where ---- */
  const top = small ? 84 : 104;
  // Where it says less, everything is larger. The same for the whole meal, because there is a thumb on it.
  const room = meal <= 2 || walk ? 0 : small ? 34 : 46;
  const tray = { x: MIDDLE, y: (small ? 338 : 402) + room, k: 1 };
  const person: Stand = { x: MIDDLE, y: tray.y + (small ? 26 : 22), k: (small ? 1.08 : 1.24) + room / 260 };
  const pad = { w: 216, h: small ? 92 : 104 };
  return (
    <>
      <Paper h={h}>
        <Room h={h} floor={tray.y - 10} hatch={{ x: MIDDLE, y: tray.y - (small ? 100 : 122) - room / 3, k: (small ? 1.06 : 1.18) + room / 300 }} calm={calm} chairs={[{ x: 22, k: 0.9 }, { x: 372, k: 0.86, flip: true }]} />
      </Paper>
      <div className="try-the-fish-words" style={{ height: u(top), paddingTop: u(4) }}>
        <Words as="h1" key={title} className={calm ? "animate-fade" : "animate-rise"} w={352} h={top - (sub ? (ems(sub) * 19 > 345 ? 54 : 30) : 14)} most={32} least={20}>
          {title}
        </Words>
        {sub && <p>{sub}</p>}
      </div>
      <Holding person={person} index={me.avatar} tray={tray} still={calm} />
      <Pad testid="note" label={read ? "Hold to read the note again" : "Hold to read the note"} onDown={down} onUp={up} className="try-the-fish-note" style={{ width: u(pad.w), height: u(pad.h), transform: at(tray.x - pad.w / 2, tray.y - pad.h / 2 - 6) }}>
        <Folded open={open} />
        <span className="try-the-fish-note-words">{read ? "Hold to read again." : "Hold to read."}</span>
      </Pad>
      <div className="try-the-fish-words try-the-fish-below" style={{ top: u(tray.y + 66), height: u(h - tray.y - 74) }}>
        {below.map((line) => (
          <Words key={line} w={340} h={(h - tray.y - 84) / below.length} most={22} least={15}>
            {line}
          </Words>
        ))}
      </div>
      {open && mine.note && <Slip kitchen={mine.note} menu={here.menu} times={view.times} winner={here.guests.length > 1 ? "whoever gets it" : name(here.guests[0])} h={tray.y - pad.h / 2 + 8} />}
    </>
  );
}

/** Behind the tray, with both hands on it. */
function Holding({ person, index, tray, still }: { person: Stand; index: number; tray: Stand; still: boolean }) {
  const m = memberOf(index);
  const from = (x: number) => ({ x: person.x + (x - 100) * person.k, y: person.y + (m.arms.y - 222) * person.k });
  const [l, r] = [from(m.arms.l + 4), from(m.arms.r - 4)];
  const [a, b] = [tray.x - 158, tray.x + 158];
  return (
    <>
      <Figure stand={person}>
        <Player index={index} job="waiter" bare still={still} />
      </Figure>
      <Paper h={600} className="try-the-fish-front-paper">
        <g>
          <Hose colour={m.limb} d={`M${l.x} ${l.y}Q${a - 26} ${(l.y + tray.y) / 2 - 10} ${a} ${tray.y - 8}`} />
          <Hose colour={m.limb} d={`M${r.x} ${r.y}Q${b + 26} ${(r.y + tray.y) / 2 - 10} ${b} ${tray.y - 8}`} />
          <g transform={`translate(${tray.x} ${tray.y})`}>
            <TrayArt />
          </g>
          <g transform={`translate(${a} ${tray.y - 2}) scale(1.35)`}>
            <Glove x={0} y={0} turn={104} flip />
          </g>
          <g transform={`translate(${b} ${tray.y - 2}) scale(1.35)`}>
            <Glove x={0} y={0} turn={-104} />
          </g>
        </g>
      </Paper>
    </>
  );
}

/** Nothing to see here. */
function Folded({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 216 104" preserveAspectRatio="none" aria-hidden>
      <path d="M14 96L204 98L212 104H8z" fill="#5d7985" opacity="0.7" />
      <path d="M22 10L194 7L210 92L8 95z" fill={PAPER.shade} {...ink} />
      <path d={open ? "M22 10L194 7L196 16L20 20z" : "M22 10L194 7L206 70C150 88 66 90 11 74z"} fill={PAPER.base} {...ink} />
    </svg>
  );
}

/** Unfolded: the menu in small, and what is what. To be read in one second. */
function Slip({ kitchen, menu, times, winner, h }: { kitchen: Kitchen; menu: View["tables"][number]["menu"]; times: number; winner: string; h: number }) {
  const row = (h - 44) / 3;
  const art = ((row - 6) * 248) / 222;
  return (
    <div className="try-the-fish-slip" data-testid="slip" style={{ height: u(h) }}>
      <Paper h={h}>
        <path d={`M24 6L364 9L372 ${h - 2}H18z`} fill={PAPER.base} {...ink} strokeWidth={5} />
        <path d={`M30 ${34 + row}L364 ${33 + row}M26 ${34 + row * 2}L366 ${35 + row * 2}`} stroke={PAPER.line} strokeWidth="3" strokeDasharray="1 9" strokeLinecap="round" />
      </Paper>
      {menu.map((dish, i) => {
        const old = kitchen.old === i;
        const best = kitchen.best === i;
        const peak = peakOf(dish.kind);
        return (
          <div key={dish.id} data-old={old ? "" : undefined} data-best={best ? "" : undefined} style={{ height: u(row), top: u(33 + row * i) }}>
            <svg viewBox="-124 -180 248 222" style={{ height: u(row - 6), width: u(art) }} aria-hidden>
              <Dish kind={dish.kind} w={6} k={old ? 2 : 0} />
              {best && (
                <g transform={`translate(${peak.x} ${peak.y})`}>
                  <Flag w={6} />
                </g>
              )}
            </svg>
            <p>
              {(old || best) && <strong>{old ? "OLD FISH" : "CHEF'S BEST"}</strong>}
              {(old || best) && <b style={{ fontSize: u(Math.min(20, (WIDE - 88 - art) / ems(old ? "" : `${PAY.best.guest * times} for ${winner}`))) }}>{old ? `${PAY.old.waiter * times} for you` : `${PAY.best.guest * times} for ${winner}`}</b>}
              <span>{dish.name}</span>
            </p>
          </div>
        );
      })}
    </div>
  );
}
