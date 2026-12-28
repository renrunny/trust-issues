"use client";

/**
 * Everybody in the lobby. It lies on the bar for a quarter of an hour, so
 * nothing in here runs by itself: whoever should move is given a new place,
 * and a slow clock tells the eyes and the pendulum when it is their turn.
 */

import { useCallback, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { shortName } from "@/party/rules";
import { NEWS, toss } from "./engine";
import { at, u } from "./move";
import { Heap } from "./papers";
import { Chair, ChairArms, FRAME, GAZE, HeldPaper, LOOKS, Sitter, type LookName, type PaperAt } from "./people";
import { WIDE, type Plan, type Spot } from "./stage";
import { BellInTheLight, NIGHT, Room } from "./world";

export interface Guest {
  id: PlayerId;
  paper: PaperAt;
  look: LookName;
  pile: number;
  /** I am paid for them, and the row is so long that it has to be said. */
  mine?: boolean;
  /** Everything else is dark. */
  star?: boolean;
  /** It is about to come out, and they know: for so many seconds already. */
  tremble?: number;
}

/* ------------------------------------------------------------------ */
/* A slow clock                                                        */
/* ------------------------------------------------------------------ */

/** The pendulum swings over once in so many ms, on all phones together. */
const TICK = 1500;

/** Turns the eyes: from -1 to the left to 1. */
function turn(el: Element | null | undefined, gaze: number, y = 0, size = GAZE): void {
  if (el instanceof SVGElement) el.style.transform = `translate(${(gaze * size).toFixed(2)}px, ${y}px)`;
}

/** Calls `beat` with a number that goes up by one every TICK of the server's clock. A timer, so between two beats the phone can sleep. */
function useSlowClock(table: Pick<TableView, "serverNow" | "paused">, on: boolean, beat: (n: number) => void): void {
  const { serverNow, paused } = table;
  const call = useRef(beat);
  useEffect(() => {
    call.current = beat;
  });
  useEffect(() => {
    if (!on || paused) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      const now = serverNow();
      timer = setTimeout(next, TICK - (now % TICK) + 5);
      call.current(Math.floor(now / TICK));
    };
    next();
    return () => clearTimeout(timer);
  }, [on, paused, serverNow]);
}

/* ------------------------------------------------------------------ */
/* One of them                                                         */
/* ------------------------------------------------------------------ */

/** What the slow clock can get hold of in every chair. */
interface Strings {
  pupils?: Element | null;
  lids?: Element | null;
  paper?: Element | null;
}
type Tie = (id: PlayerId, what: keyof Strings, el: Element | null) => void;

const BOX: CSSProperties = { left: `${FRAME.x / 16}em`, top: `${FRAME.y / 16}em`, width: `${FRAME.w / 16}em`, height: `${FRAME.h / 16}em` };
function Layer({ z, className, style, children, ref }: { z: number; className?: string; style?: CSSProperties; children: ReactNode; ref?: (el: HTMLDivElement | null) => void }) {
  return (
    <div ref={ref} className={cx("just-do-layer", className)} style={{ ...BOX, ...style, zIndex: z }}>
      <svg viewBox={`${FRAME.x} ${FRAME.y} ${FRAME.w} ${FRAME.h}`} aria-hidden>
        {children}
      </svg>
    </div>
  );
}

/** What a newspaper does until it takes off. `since`: seconds since they were found out. They have to be right, or it wouldn't end when the spinning begins. */
export const trembling = (since: number): CSSProperties => ({ animation: `just-do-tremble ${NEWS.spinAfter}s linear ${(-since).toFixed(2)}s both` });

/** A little table with a pile on it, in front of a chair. */
export function SideTable({ n }: { n: number }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M-5 -24L-8 -4Q-22 -2 -24 3H24Q22 -2 8 -4L5 -24z" fill={NIGHT.brassDark} stroke={INK} strokeWidth="4.5" />
      <path d="M-56 -32Q0 -44 56 -32V-25Q0 -13 -56 -25z" fill={NIGHT.woodDark} stroke={INK} strokeWidth="4.5" />
      <ellipse cy="-32" rx="56" ry="9" fill={NIGHT.woodLight} stroke={INK} strokeWidth="4.5" />
      <g transform="translate(0 -31)">
        <Heap n={n} />
      </g>
    </g>
  );
}

function Station({ guest, spot, avatar, art, tie, calm }: { guest: Guest; spot: Spot; avatar: number; art: number; tie: Tie; calm: boolean }) {
  const { id, paper, look, pile, mine, star, tremble } = guest;
  const hidden = paper === "up" || paper === "hide";
  return (
    <div className="just-do-station" data-testid={`chair-${id}`} data-paper={paper} data-star={star ? "" : undefined} style={{ transform: at(spot.x, spot.y), fontSize: `${spot.k}rem`, zIndex: 10 + spot.row * 2 + (star ? 20 : 0) }}>
      <Layer z={1}>
        {mine && <path d="M-80 -6L-84 -58C-110 -90 -112 -100 -90 -112C-114 -130 -112 -174 -98 -194C-86 -216 -66 -220 -46 -219C-30 -232 30 -232 46 -219C66 -220 86 -216 98 -194C112 -174 114 -130 90 -112C112 -100 110 -90 84 -58L80 -6" fill="none" stroke="#f7d154" strokeWidth="9" strokeLinejoin="round" />}
        <Chair />
        <Sitter avatar={avatar} look={LOOKS[look]} hidden={hidden} pupils={(el) => tie(id, "pupils", el)} lids={(el) => tie(id, "lids", el)} />
        <ChairArms />
      </Layer>
      {paper !== "none" && (
        <Layer z={2} className="just-do-held" style={tremble === undefined || calm ? undefined : trembling(tremble)} ref={(el) => tie(id, "paper", el)}>
          <HeldPaper avatar={avatar} art={art} />
        </Layer>
      )}
      <Layer z={3}>
        <SideTable n={pile} />
      </Layer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* All of them                                                         */
/* ------------------------------------------------------------------ */

/** A quarter to midnight, five to, and midnight: hours and minutes in degrees. */
const HOUR = { talk: [352, 270], late: [357, 330], over: [360, 360] } as const satisfies Record<string, readonly [number, number]>;

interface LobbyProps {
  table: TableView;
  me?: PlayerId;
  plan: Plan;
  guests: readonly Guest[];
  late?: boolean;
  hour?: keyof typeof HOUR;
  /** Somebody that everybody looks at, or a place on the stage. */
  watch?: PlayerId | { x: number } | null;
  /** Nobody dares to move. */
  frozen?: boolean;
  /** The bell on the desk shines from last call on. "spot": it is all there is to see. */
  lit?: boolean | "spot";
  /** 0 to 1: how far the lamps are down. */
  dark?: number;
}

export function Lobby({ table, me, plan, guests, late = false, hour = "talk", watch = null, frozen = false, lit = false, dark = 0 }: LobbyProps) {
  const { calm } = table;
  const strings = useRef<Record<PlayerId, Strings>>({});
  const tie = useCallback<Tie>((id, what, el) => void ((strings.current[id] ??= {})[what] = el), []);
  const pendulum = useRef<SVGGElement>(null);
  const founder = useRef<SVGGElement>(null);

  const target = typeof watch === "string" ? (plan.spots[guests.findIndex((g) => g.id === watch)]?.x ?? null) : watch ? watch.x : null;
  const still = frozen || calm;

  /* Everybody turns to whoever has just been noticed, and nobody looks anywhere else for as long as that lasts. */
  useEffect(() => {
    guests.forEach((g, i) => {
      const spot = plan.spots[i];
      if (!spot || (target === null && !still)) return;
      const far = target === null || g.id === watch ? 0 : Math.max(-1, Math.min(1, (target - spot.x) / 50));
      turn(strings.current[g.id]?.pupils, far);
    });
    if (target !== null && plan.portrait) turn(founder.current, Math.sign(target - plan.portrait.x), 0, 2.2);
  }, [target, watch, still, guests, plan]);

  useSlowClock(table, !still, (n) => {
    if (pendulum.current) pendulum.current.style.transform = `rotate(${n % 2 ? 9 : -9}deg)`;
    if (target !== null) return;
    guests.forEach((g, i) => {
      const it = strings.current[g.id] ?? {};
      const what = toss(`${g.id}:${n}`);
      // The same toss on every phone, so a glance to the left is one on all of them. Mostly they look at the paper. Now and then to one side, and then nobody else does.
      if (what < 0.16) turn(it.pupils, what < 0.08 ? -1 : 1);
      else if (what < 0.5) turn(it.pupils, 0, 1.5);
      if (what > 0.9) it.lids?.animate?.([{ transform: "scaleY(1)" }, { transform: "scaleY(0.08)", offset: 0.45 }, { transform: "scaleY(1)" }], { duration: 190 });
      // Somebody turns a page.
      if (g.paper === "up" && i === Math.floor(toss(`page:${Math.floor(n / 12)}`) * guests.length) && n % 12 === 5) it.paper?.firstElementChild?.animate?.([{ transform: "none" }, { transform: "rotate(-2.5deg) scaleX(0.86)", offset: 0.35 }, { transform: "rotate(1.5deg) scaleX(1.02)", offset: 0.75 }, { transform: "none" }], { duration: 620, easing: "ease-in-out" });
    });
    const f = toss(`founder:${n}`);
    if (f < 0.2) turn(founder.current, f < 0.1 ? -1 : 1, 0, 2.2);
    else if (f < 0.4) turn(founder.current, 0);
  });

  // The whole name if it fits at a size that can be read, otherwise the word that says who it is. All of them the same size, or one would look more important.
  const names = table.seats.map((s) => s.name);
  const labels = guests.map((g, i) => {
    const room = (plan.spots[i]?.room ?? WIDE) - 6;
    const fits = (name: string) => room / (ems(`${name} ${g.pile}`) * 1.06 + 0.1);
    const own = g.id === me ? "You" : table.who(g.id).name;
    const name = fits(own) >= 13 ? own : shortName(own, names);
    return { name, size: fits(name) };
  });
  const size = Math.max(13, Math.min(17, ...labels.map((x) => x.size)));
  return (
    <div className="just-do-lobby">
      <Room plan={plan} late={late} lit={!!lit} hands={[...HOUR[hour]]} pendulum={pendulum} founder={founder} />
      {guests.map((g, i) => {
        const spot = plan.spots[i];
        if (!spot) return null;
        const seat = table.who(g.id);
        return (
          <div key={g.id}>
            <Station guest={g} spot={spot} avatar={seat.avatar} art={seat.index} tie={tie} calm={calm} />
            <p className="just-do-label" data-star={g.star ? "" : undefined} style={{ transform: at(Math.min(WIDE - spot.room / 2, Math.max(spot.room / 2, spot.x)) - spot.room / 2, spot.y + 1), width: u(spot.room), fontSize: u(size) }}>
              <span>{labels[i].name}</span> <b>{g.pile}</b>
            </p>
          </div>
        );
      })}
      <div className="just-do-veil" style={{ opacity: lit === "spot" ? 0.62 : dark }} />
      {lit === "spot" && <BellInTheLight plan={plan} calm={calm} />}
    </div>
  );
}
