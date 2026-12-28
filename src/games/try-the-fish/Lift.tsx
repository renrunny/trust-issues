"use client";

/**
 * A lid lands, trembles and goes up. All phones play it at the same instant,
 * from what the kitchen has written down.
 *
 * The first two and a half seconds belong to the two real faces, so the
 * picture says nothing: whatever is on the plate looks like dinner. Then
 * comes the eye and nothing but the eye, then the faces on the phone, then the
 * rest of him, and only then a word.
 */

import { useMemo, useRef } from "react";
import type { Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Avatar, ems, listNames } from "@/hub/kit";
import { easeBack, easeInOut, easeOut, lerp, ramp, useBeats, useFrames, Words } from "@/party";
import { shortName } from "@/party/rules";
import { LIFT, type Dish as Position, type Kitchen } from "./engine";
import { FishHead, gazeAt, lidAt } from "./fish";
import { Dish, peakOf, Plate as China, poseAt } from "./food";
import { Figure, Player } from "./people";
import type { Plate, View } from "./rules";
import { at, put, u, useFade } from "./scene";
import * as sound from "./sounds";
import { isSmall, MIDDLE, platesPlan, SHOT, tablePlan, TOLD, WIDE, type Place, type Stand } from "./stage";
import { FATE, fingerLine, hasLeft, unreadLine } from "./told";
import { Cloth, Flag, Lid, NIGHT, PAPER, Paper, Print, Room, WARM, type Chef } from "./world";

/** In this order, whatever is on the plates. */
const beats = (old: boolean) => ({
  shake: LIFT.shake,
  shake2: SHOT.shake2,
  lid: LIFT.lid,
  fate: LIFT.fate,
  eye: SHOT.eye,
  ...TOLD[old ? "old" : "other"],
  others: LIFT.others,
  sigh: SHOT.sigh,
  points: LIFT.points,
});
type Beat = keyof ReturnType<typeof beats>;
const ORDER = Object.keys(beats(true)) as Beat[];
const TIMES = { old: Object.values(beats(true)), other: Object.values(beats(false)) } as const;

/** The plates make room for the rest: how far they are on their way, and how much of them shows. In calm mode they go out here and come on again there. */
const moveOver = (t: number, calm: boolean) => (calm ? { k: t < SHOT.aside ? 0 : 1, show: Math.min(1, Math.abs(t - SHOT.aside) / 0.2) } : { k: easeInOut(ramp(t, LIFT.others, SHOT.aside)), show: 1 });

type Kind = View["tables"][number]["menu"][number]["kind"];

/** Somebody's dinner. What it is they find out when it is lifted. */
interface Order {
  guest: PlayerId;
  /** It has left the kitchen. */
  landed: boolean;
  plate: Plate | null;
  kind: Kind | null;
}

export function Reveal({ view, table, me, h, sent }: { view: View; table: TableView; me: SeatView; h: number; /** The order was my own doing, and not the clock's. */ sent: boolean }) {
  const { phase, tables, show, ordered, mine } = view;
  const { calm } = table;
  const lifting = phase === "lift";
  const name = (id: PlayerId) => table.who(id).name;

  /* ---- whose plates ---- */
  const own = mine?.table !== null && mine?.table !== undefined ? tables[mine.table] : null;
  const dines = (t: View["tables"][number]) => !lifting || t.guests.some((g) => show?.plates.some((p) => p.guest === g));
  // With nothing at their own table, or no table at all, they watch the other one; and if there are several, all of them.
  const rest = tables.filter((t) => t !== own && dines(t));
  const here = own && dines(own) ? own : rest.length === 1 ? rest[0] : null;
  const watches = here !== own;
  const serves = !watches && mine?.job === "waiter";
  const orders = useMemo((): Order[] => {
    const all = here ? (serves || watches ? here.guests : [me.id]).map((guest) => ({ guest, menu: here.menu })) : tables.flatMap((t) => t.guests.map((guest) => ({ guest, menu: t.menu })));
    return all.flatMap(({ guest, menu }): Order[] => {
      const plate = show?.plates.find((p) => p.guest === guest) ?? null;
      if (lifting && !plate) return [];
      const dish = plate?.dish ?? (guest === me.id ? (mine?.order ?? null) : null);
      return [{ guest, plate, landed: lifting || ordered.includes(guest), kind: dish === null ? null : menu[dish].kind }];
    });
  }, [here, serves, watches, tables, show, lifting, ordered, mine?.order, me.id]);

  /* ---- when ---- */
  const has = (fate: Plate["fate"]) => orders.some((o) => o.plate?.fate === fate);
  const pace = has("old") ? "old" : "other";
  const passed = useBeats(
    table,
    lifting ? TIMES[pace] : [],
    (i) => {
      const beat = ORDER[i];
      if (beat === "shake") sound.rattle(0);
      else if (beat === "shake2") sound.rattle(1);
      else if (beat === "lid") sound.lidUp();
      else if (beat === "fate") {
        if (has("old")) sound.squelch();
        else if (has("best")) sound.delicious();
      } else if (beat === "eye" && has("old")) sound.eye();
      else if (beat === "react") {
        if (has("old")) sound.shutter();
        else if (!has("best")) sound.dinner();
      } else if (beat === "words") sound.stamp();
      else if (beat === "sigh" && has("old")) sound.sigh();
      else if (beat === "others") sound.paper();
      else if (beat === "points") sound.till(orders.length);
    },
    `${phase}:${view.meal}`,
  );
  const past = (beat: Beat) => passed > ORDER.indexOf(beat);

  if (!here) return <Buffet view={view} table={table} h={h} orders={orders} past={past} />;

  const plan = tablePlan(h, orders.length);
  const small = isSmall(h);
  const hatch = { x: MIDDLE, y: plan.edge - (small ? 30 : 34), k: small ? 0.78 : 0.94 };
  const chef: Chef = past("fate") && has("best") ? "best" : !past("react") ? "rest" : has("old") ? "shut" : "shrug";

  /* ---- faces ---- */
  const lazy = lifting && orders.every((o) => o.plate?.unread);
  const waiter: Mood = lazy ? "asleep" : !past("react") ? "deadpan" : past("points") && orders.some((o) => o.plate!.fate === "old" && !o.plate!.unread) ? "win" : has("old") ? "sly" : has("best") ? "sad" : "deadpan";
  const guestMood = (o: Order): Mood => (!past("react") || o.plate?.fate === "fine" ? "deadpan" : o.plate?.fate === "best" ? "win" : past("others") ? "sad" : "shock");

  const others = tables.length > 1;
  return (
    <>
      <Paper h={h}>
        <Room h={h} floor={plan.edge + 6} hatch={hatch} chef={chef} calm={calm} chairs={[{ x: 8, k: 0.8 }, { x: 384, k: 0.78, flip: true }]} />
      </Paper>
      <Dim h={h} table={table} on={lifting} until={TOLD[pace].react} />
      <Figure stand={plan.waiter} testid="waiter">
        <Player index={table.who(here.waiter).avatar} job="waiter" mood={waiter} still={calm} />
      </Figure>
      {orders.map((o, i) => (
        <Figure key={o.guest} stand={plan.guests[i]}>
          <Player index={table.who(o.guest).avatar} job="guest" mood={guestMood(o)} flip={plan.guests[i].x > MIDDLE} still={calm} />
        </Figure>
      ))}
      <Paper h={h} className="try-the-fish-over">
        <Cloth h={h} edge={plan.edge} />
      </Paper>
      <PlaceCard name={here.waiter === me.id ? "You" : name(here.waiter)} x={orders.length < 2 ? 45 : MIDDLE} y={plan.edge + (small ? 20 : 24)} turn={-2} />
      {orders.map((o, i) => (
        <PlaceCard key={o.guest} name={o.guest === me.id ? "You" : name(o.guest)} x={orders.length < 2 ? 345 : plan.guests[i].x} y={plan.edge + (small ? 20 : 24)} turn={i ? 2 : -1.5} />
      ))}
      {orders.map((o, i) => o.plate?.fate === "best" && <Beam key={o.guest} h={h} from={orders.length > 1 ? { ...hatch, y: plan.edge + 10 } : hatch} to={plan.plates[i]} aside={plan.aside[i]} table={table} />)}
      {orders.map((o, i) => (
        <Served key={o.guest} order={o} place={plan.plates[i]} aside={plan.aside[i]} from={hatch} table={table} lifting={lifting} />
      ))}
      {!past("words") ? (
        <Says h={plan.caption}>{watches ? without(view) : captionOf({ guests: orders.map((o) => o.guest), table, serves, dish: orders.length === 1 && orders[0].guest === me.id ? here.menu[orders[0].plate?.dish ?? mine?.order ?? 0].name : null, how: orders[0]?.plate?.how, sent, landed: orders.some((o) => o.landed) })}</Says>
      ) : (
        <Verdicts plates={orders.map((o) => o.plate!)} h={plan.verdict} />
      )}
      <Leftovers show={past("others")} row={others && past("points")} menu={here.menu} kitchen={show?.kitchens[tables.indexOf(here)] ?? null} orders={orders} view={view} table={table} me={me.id} top={plan.low} h={h - plan.low} />
      {orders.map((o, i) => (
        <Tips key={o.guest} plate={o.plate} from={plan.aside[i]} waiter={plan.waiter} guest={plan.guests[i]} edge={plan.edge} i={i} many={orders.length > 1} table={table} />
      ))}
    </>
  );
}

/** Before anybody knows. The waiter's phone sends them away: the show is on the guest's face, if there still is one. */
function captionOf({ guests, table, serves, dish, how, sent, landed }: { guests: PlayerId[]; table: TableView; serves: boolean; dish: string | null; how?: Plate["how"]; sent: boolean; landed: boolean }): string {
  if (serves) {
    const still = guests.filter((id) => !table.who(id).gone);
    return still.length ? `Don't look here. Look at ${listNames(still.map((id) => table.who(id).name))}.` : hasLeft(guests.map((id) => table.who(id).name));
  }
  if (how === "kitchen") return "You ordered nothing.";
  if (!landed || !dish) return "Time is up.";
  const end = dish.endsWith(".") ? "" : ".";
  return how === "late" || (!how && !sent) ? `Time was up. You get: ${dish}${end}` : `You ordered: ${dish}${end}`;
}

/** To somebody who gets nothing this time. */
const without = (view: View): string => (view.mine?.job ? "Nothing at your table. Look around." : "You're in from the next meal.");

function Says({ h, children }: { h: number; children: string }) {
  return (
    <div className="try-the-fish-words" style={{ height: u(h), paddingTop: u(2) }} role="status">
      <Words as="h1" key={children} className="animate-fade" w={350} h={h - 10} most={30} least={19} ends=".?!:">
        {children}
      </Words>
    </div>
  );
}

/** What it was, stamped, and the kitchen's one line about it. Two who ordered the same get it once. */
function Verdicts({ plates: all, h }: { plates: Plate[]; h: number }) {
  const plates = all.filter((p, i) => all.findIndex((q) => q.dish === p.dish) === i);
  const wide = (WIDE - 24) / plates.length - 6;
  const alone = plates.length === 1;
  return (
    <div className="try-the-fish-verdicts" style={{ height: u(h) }} role="status">
      {plates.map((p) => {
        const size = Math.min(alone ? 25 : 19, (wide - 30) / ems(FATE[p.fate]));
        return (
          <div key={p.guest} style={{ width: u(wide) }} data-testid="verdict">
            <strong data-fate={p.fate} style={{ fontSize: u(size) }}>
              {FATE[p.fate]}
            </strong>
            <Words w={wide} h={h - size * 1.5 - 11} most={alone ? 21 : 16} least={alone ? 15 : 13}>
              {p.line}
            </Words>
          </div>
        );
      })}
    </div>
  );
}

/** A folded card with a name on it. */
function PlaceCard({ name, x, y, turn }: { name: string; x: number; y: number; turn: number }) {
  const size = Math.min(17, 96 / ems(name));
  const wide = Math.max(78, ems(name) * size + 14);
  return (
    <div className="try-the-fish-place" style={{ transform: at(Math.min(WIDE - wide / 2 - 4, Math.max(wide / 2 + 4, x)), y, ` rotate(${turn}deg)`) }}>
      <span style={{ width: u(wide), marginLeft: u(-wide / 2), fontSize: u(size) }}>{name}</span>
    </div>
  );
}

/** The room goes quiet when the lid does. The same for every dish, because it gives nothing away. */
function Dim({ h, table, on, until }: { h: number; table: TableView; on: boolean; until: number }) {
  const dim = useRef<SVGSVGElement>(null);
  useFrames(table, (t) => put(dim.current, "opacity", on ? (0.5 * (easeInOut(ramp(t, 0.9, SHOT.hush)) - easeInOut(ramp(t, until, until + 0.12)))).toFixed(3) : "0"));
  return (
    <Paper h={h} ref={dim} style={{ opacity: 0, zIndex: 3 }}>
      <rect x="-2" y="-60" width={WIDE + 4} height={h + 60} fill={NIGHT.deep} />
    </Paper>
  );
}

/** From the hatch to the chef's best, or as much of it as gets past the waiter. */
function Beam({ h, from, to, aside, table }: { h: number; from: Stand; to: Place; aside: Stand; table: TableView }) {
  const beam = useRef<SVGSVGElement>(null);
  const { calm } = table;
  useFrames(table, (t) => {
    const k = ramp(t, SHOT.beam, SHOT.beamed);
    const over = moveOver(t, calm);
    put(beam.current, "opacity", (k * over.show).toFixed(3));
    // It stays on the plate when that moves over.
    put(beam.current, "transform", `scale(${lerp(1, aside.k / to.k, over.k).toFixed(3)}, ${lerp(1, (aside.y - from.y) / (to.y - from.y), over.k).toFixed(3)}) rotate(${calm ? 0 : ((1 - easeBack(k)) * -34).toFixed(2)}deg)`);
  });
  const half = 74 * from.k;
  const wide = 124 * to.k;
  return (
    <Paper h={h} ref={beam} className="try-the-fish-moves" style={{ opacity: 0, zIndex: 5, transformOrigin: `${u(from.x)} ${u(from.y)}` }}>
      <path d={`M${from.x - half} ${from.y - 8}H${from.x + half}L${to.x + wide} ${to.y + 4}C${to.x + wide} ${to.y + 40 * to.k} ${to.x - wide} ${to.y + 40 * to.k} ${to.x - wide} ${to.y + 4}z`} fill={WARM.light} opacity="0.62" />
    </Paper>
  );
}

const PUFFS = [
  { x: -58, y: -26, k: 1, d: 0, away: -26 },
  { x: 54, y: -20, k: 1.1, d: 0.06, away: 30 },
  { x: -4, y: -56, k: 1.35, d: 0.03, away: 4 },
] as const;

/** Where a lid is out of the picture. */
const LID_GONE = -60;

/** One plate, from the kitchen to the end. */
function Served({ order, place, aside = place, from, table, lifting }: { order: Order; place: Place; aside?: Stand; from: Stand | null; table: TableView; lifting: boolean }) {
  const { calm } = table;
  const { plate, kind, landed } = order;
  const fate = plate?.fate;
  const old = fate === "old";
  const pushed = plate?.how === "kitchen";
  const all = useRef<HTMLDivElement>(null);
  const china = useRef<SVGSVGElement>(null);
  const lid = useRef<SVGSVGElement>(null);
  const food = useRef<SVGSVGElement>(null);
  const flag = useRef<SVGSVGElement>(null);
  const puffs = useRef<(SVGSVGElement | null)[]>([]);
  const fish = { top: useRef<SVGGElement>(null), fish: useRef<SVGGElement>(null), lid: useRef<SVGGElement>(null), look: useRef<SVGGElement>(null), dark: useRef<SVGPathElement>(null) };
  /** When it left the kitchen, on the clock of "lock". */
  const left = useRef<number | null>(null);
  const clang = useRef(false);

  useFrames(table, (t) => {
    /* ---- it arrives ---- */
    if (!lifting) {
      if (landed && left.current === null) left.current = t;
      const since = left.current === null ? 0 : t - left.current;
      put(all.current, "transform", at(place.x, place.y));
      if (calm) {
        for (const el of [china.current, lid.current]) put(el, "opacity", ramp(since, 0, 0.3).toFixed(2));
        return;
      }
      const fall = ramp(since, 0.02, 0.24);
      const ring = fall < 1 ? 0 : Math.max(0, 1 - (since - 0.24) / 0.34);
      const y = u(lerp(LID_GONE - place.y, 0, fall * fall));
      for (const el of [china.current, lid.current]) put(el, "opacity", landed && since > 0 ? "1" : "0");
      put(china.current, "transform", `translateY(${y})`);
      put(lid.current, "transform", `translateY(${y}) rotate(${(Math.sin(since * 46) * 3 * ring * ring).toFixed(2)}deg)`);
      if (fall >= 1 && !clang.current) {
        clang.current = true;
        sound.lidDown();
      }
      return;
    }
    /* ---- or the kitchen has decided for somebody ---- */
    const push = pushed && from ? (calm ? 1 : easeInOut(ramp(t, SHOT.push, SHOT.pushed))) : 1;
    const over = moveOver(t, calm);
    const [a, b, k] = push < 1 && from ? [from, place, push] : [place, aside, over.k];
    const size = push < 1 ? lerp(0.42, 1, push) : lerp(1, aside.k / place.k, over.k);
    put(all.current, "transform", `${at(lerp(a.x, b.x, k), lerp(a.y, b.y, k))} scale(${size.toFixed(3)})`);
    put(all.current, "opacity", ((pushed && calm ? ramp(t, SHOT.push, SHOT.push + 0.4) : 1) * over.show).toFixed(2));

    /* ---- the lid ---- */
    put(china.current, "opacity", "1");
    put(china.current, "transform", "none");
    const up = ramp(t, LIFT.lid, LIFT.lid + 0.4);
    if (calm) put(lid.current, "opacity", (1 - ramp(t, LIFT.lid, LIFT.lid + 0.4)).toFixed(2));
    else {
      const tremble = [LIFT.shake, SHOT.shake2].reduce((sum, start, i) => sum + (t < start || t > start + 0.42 ? 0 : Math.sin((t - start) * 62) * Math.sin(((t - start) / 0.42) * Math.PI) * (1.6 + i * 1.4)), 0);
      const hush = ramp(t, SHOT.hush, LIFT.lid - 0.04) * (1 - ramp(t, LIFT.lid, LIFT.lid + 0.05));
      put(lid.current, "opacity", up < 1 ? "1" : "0");
      put(lid.current, "transform", `translateY(${u(lerp(0, LID_GONE - place.y, up * up * (1.4 - 0.4 * up)) - Math.abs(tremble) * 1.6)}) rotate(${(tremble + up * 5).toFixed(2)}deg) scale(1, ${(1 - hush * 0.05).toFixed(3)})`);
    }
    puffs.current.forEach((el, i) => {
      const p = PUFFS[i];
      const k = ramp(t, LIFT.lid + 0.02 + p.d, LIFT.fate - 0.1 + p.d);
      put(el, "opacity", t < LIFT.lid ? "0" : ((1 - k) ** 1.3).toFixed(3));
      if (!calm) put(el, "transform", `translate(${u(p.away * place.k * easeOut(k))}, ${u(-84 * place.k * easeOut(k))}) scale(${(0.8 + 0.7 * easeOut(k)).toFixed(3)})`);
    });

    /* ---- and what was under it ---- */
    put(food.current, "visibility", t >= LIFT.lid + 0.07 ? "visible" : "hidden");
    if (fate === "best") {
      const k = ramp(t, SHOT.flag, SHOT.flag + 0.26);
      put(flag.current, "opacity", calm ? k.toFixed(2) : k > 0 ? "1" : "0");
      if (!calm) put(flag.current, "transform", `scale(${Math.max(0.01, easeBack(k)).toFixed(3)}) rotate(${(Math.sin(t * 5) * 3 * k).toFixed(2)}deg)`);
    }
    if (!old || !kind) return;
    const stir = calm || t < LIFT.fate || t > SHOT.gap + 0.1 ? 0 : Math.sin((t - LIFT.fate) * 70) * 1.5;
    if (!calm) put(food.current, "transform", `rotate(${stir.toFixed(2)}deg)`);
    const gap = calm ? (t >= LIFT.fate ? 1 : 0) : easeBack(ramp(t, SHOT.gap, SHOT.gapped));
    const rise = calm ? (t >= SHOT.rise ? 1 : 0) : easeBack(ramp(t, SHOT.rise, SHOT.risen));
    const breath = calm ? 0 : Math.sin(ramp(t, SHOT.sigh, SHOT.sighed) * Math.PI);
    const pose = poseAt(kind, gap + rise, breath);
    put(fish.top.current, "at", pose.top);
    put(fish.fish.current, "at", pose.fish);
    put(fish.fish.current, "visibility", gap > 0 ? "visible" : "hidden");
    put(fish.dark.current, "opacity", pose.shade);
    // It takes him two goes to get it open, because the first one doesn't hold.
    const eye = calm ? 1 : 0.42 * easeOut(ramp(t, SHOT.eye, SHOT.eye + 0.1)) - 0.24 * easeInOut(ramp(t, SHOT.eye + 0.12, SHOT.eye + 0.2)) + 0.82 * easeInOut(ramp(t, SHOT.eye + 0.22, SHOT.open));
    const blink = calm ? 0 : Math.sin(ramp(t, SHOT.blink, SHOT.blinked) * Math.PI);
    put(fish.lid.current, "at", lidAt(Math.max(0, eye - Math.min(1, blink * 1.35) - breath * 0.35)));
    const look = calm ? 1 : easeInOut(ramp(t, SHOT.look, SHOT.looked));
    put(fish.look.current, "at", gazeAt(lerp(-0.4, 0.95, look), lerp(0.7, -0.35, look) + breath * 0.8));
  });

  const { k } = place;
  const w = 4.5 / k;
  const box = { width: u(260 * k), height: u(280 * k), left: u(-130 * k), top: u(-230 * k) };
  const peak = kind ? peakOf(kind) : null;
  return (
    <div ref={all} className="try-the-fish-served" data-testid="plate">
      <svg ref={china} viewBox="-130 -230 260 280" className="try-the-fish-thing" style={{ ...box, opacity: lifting ? 1 : 0 }} aria-hidden>
        <China w={w} />
      </svg>
      {kind && lifting && (
        <svg ref={food} viewBox="-130 -230 260 280" className="try-the-fish-thing" style={{ ...box, visibility: "hidden", transformOrigin: "50% 84%" }} aria-hidden>
          <Dish kind={kind} w={w} left={place.left} refs={old ? fish : undefined} plate={false} />
        </svg>
      )}
      {fate === "best" && peak && lifting && (
        <svg ref={flag} viewBox="-130 -230 260 280" className="try-the-fish-thing try-the-fish-moves" style={{ ...box, opacity: 0, transformOrigin: `${50 + (peak.x / 260) * 100}% ${((230 + peak.y) / 280) * 100}%` }} aria-hidden>
          {/* It flies towards the middle, where no name is. */}
          <g transform={`translate(${peak.x} ${peak.y}) scale(${place.x > MIDDLE ? -1 : 1} 1)`}>
            <Flag w={w} />
          </g>
        </svg>
      )}
      {lifting &&
        PUFFS.map((p, i) => (
          <svg
            key={p.x}
            ref={(el) => {
              puffs.current[i] = el;
            }}
            viewBox="-60 -50 120 100"
            className="try-the-fish-thing try-the-fish-moves"
            style={{ width: u(120 * p.k * k), height: u(100 * p.k * k), left: u((p.x - 60 * p.k) * k), top: u((p.y - 50 * p.k) * k), opacity: 0 }}
            aria-hidden
          >
            <path d="M-34 34C-58 34 -62 4 -40 0C-46 -26 -16 -38 -4 -22C8 -44 42 -32 36 -8C60 -6 58 32 34 34z" fill="#fffaf0" />
          </svg>
        ))}
      <svg ref={lid} viewBox="-130 -230 260 280" className="try-the-fish-thing try-the-fish-moves" style={{ ...box, opacity: lifting ? 1 : 0, transformOrigin: "50% 85%" }} aria-hidden>
        <Lid w={w} />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Afterwards                                                          */
/* ------------------------------------------------------------------ */

/** The points on their way to their owners. */
function Tips({ plate, from, waiter, guest, edge, i, many, table }: { plate: Plate | null; from: Stand; waiter: Stand; guest: Stand; edge: number; i: number; many: boolean; table: TableView }) {
  const { calm } = table;
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const tips = plate ? ([{ n: plate.pays.guest, to: guest, dx: many ? 0 : 24 }, { n: plate.pays.waiter, to: waiter, dx: many ? (i ? 26 : -26) : -28 }] as const) : [];
  useFrames(
    table,
    (t) =>
      tips.forEach(({ to, dx }, j) => {
        const k = ramp(t, LIFT.points + j * 0.08, LIFT.points + 0.42 + j * 0.08);
        const end = { x: to.x + dx, y: many ? edge - 14 : edge + 62 };
        const go = calm ? 1 : easeOut(k);
        put(refs.current[j], "opacity", calm ? k.toFixed(2) : k > 0 ? "1" : "0");
        put(refs.current[j], "transform", `${at(lerp(from.x, end.x, go), lerp(from.y - 70 * from.k, end.y, go) - Math.sin(go * Math.PI) * 60)} scale(${calm ? 1 : lerp(0.5, 1, easeBack(k)).toFixed(3)})`);
      }),
    !!plate,
  );
  return tips.map(({ n }, j) =>
    n ? (
      <div
        key={j}
        ref={(el) => {
          refs.current[j] = el;
        }}
        className="try-the-fish-tip"
        style={{ opacity: 0 }}
      >
        <svg viewBox="-34 -34 68 68" style={{ width: u(many ? 46 : 58) }}>
          <path d="M2 -29C20 -29 30 -16 29 2C28 20 15 30 -2 29C-20 28 -30 16 -29 -2C-28 -19 -15 -29 2 -29z" fill={WARM.light} stroke={INK} strokeWidth="5" />
          <text y="11" textAnchor="middle" fontSize="31">
            +{n}
          </text>
        </svg>
      </div>
    ) : null,
  );
}

/** Below the plate: what the others were and where the finger had been, and then how it went for the rest of the row. */
function Leftovers({ show, row, menu, kitchen, orders, view, table, me, top, h }: { show: boolean; row: boolean; menu: View["tables"][number]["menu"]; kitchen: Kitchen | null; orders: Order[]; view: View; table: TableView; me: PlayerId; top: number; h: number }) {
  const { calm } = table;
  const all = useFade<HTMLDivElement>(show ? 1 : 0, 0.25, 0);
  const card = useFade<HTMLDivElement>(row ? 0 : 1, 0.2);
  const line = (p: Plate) => (p.unread ? unreadLine(p.waiter === me ? "You" : table.who(p.waiter).name) : fingerLine(p.guest === me ? "You" : table.who(p.guest).name, p.how, p.fate, p.trail));
  const plates = orders.flatMap((o) => (o.plate ? [o.plate] : []));
  // A waiter with two guests has watched both fingers, and each of the two has a line of their own on their own phone.
  const alone = plates.length === 1 ? plates[0] : null;
  const text = !alone ? 0 : isSmall(top + h) ? 42 : 46;
  const strip = h - text - 6;
  const says = (p: Plate, high: number) => (
    <Words w={WIDE - 32} h={high - 2} most={21} least={15} style={{ height: u(high) }}>
      {line(p)}
    </Words>
  );
  return (
    <div ref={all} className="try-the-fish-left" style={{ top: u(top), height: u(h), opacity: 0 }}>
      {show && kitchen && (
        <>
          {alone && says(alone, text)}
          <div ref={card} className={calm ? "try-the-fish-cards" : "try-the-fish-card"}>
            {!alone && plates[0]?.unread ? says(plates[0], strip) : <Mini menu={menu} kitchen={kitchen} plate={alone} y={text} h={strip} />}
          </div>
          {row && <Row view={view} table={table} me={me} y={text} h={strip} />}
        </>
      )}
    </div>
  );
}

/** The menu once more, small, with everything on it that nobody was allowed to say. */
function Mini({ menu, kitchen, plate, y, h }: { menu: View["tables"][number]["menu"]; kitchen: Kitchen; plate: Plate | null; y: number; h: number }) {
  const most = plate ? Math.max(1, ...plate.trail.ms) : 1;
  const wide = WIDE / 3;
  return (
    <svg className="try-the-fish-strip" viewBox={`0 0 ${WIDE} ${h}`} style={{ top: u(y), height: u(h) }} aria-hidden>
      <path d={`M9 6L380 3L384 ${h + 12}H5z`} fill={PAPER.base} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
      <path d={`M${wide + 1} 16V${h - 8}M${wide * 2 - 1} 14V${h - 8}`} stroke={PAPER.line} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 9" />
      {menu.map((dish, i) => {
        const old = kitchen.old === i;
        const peak = peakOf(dish.kind);
        const size = plate && plate.trail.ms[i as Position] ? 0.16 + 0.2 * Math.sqrt(plate.trail.ms[i as Position] / most) : 0;
        const k = (h - 22) / 244;
        const x = wide * (i + 0.5) - (size ? 14 : 0);
        return (
          <g key={dish.id}>
            <g transform={`translate(${x} ${h - 16}) scale(${k})`}>
              <Dish kind={dish.kind} w={8} k={old ? 2 : 0} />
              {kitchen.best === i && (
                <g transform={`translate(${peak.x} ${peak.y})`}>
                  <Flag w={8} />
                </g>
              )}
            </g>
            {size > 0 && (
              <g transform={`translate(${x + 114 * k + 13} ${h - 30}) scale(${size}) rotate(${i * 9 - 8})`} color={WARM.deep}>
                <svg x="-60" y="-76" width="120" height="152" overflow="visible">
                  <Print />
                </svg>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** How all of them did, in the order they sit. This is when people shout across. */
function Row({ view, table, me, y, h }: { view: View; table: TableView; me: PlayerId; y: number; h: number }) {
  const plates = view.show?.plates ?? [];
  const seats = table.seats.filter((s) => !s.gone);
  const all = seats.map((s) => s.name);
  const wide = Math.min(92, (WIDE - 8) / seats.length);
  const label = (name: string) => (seats.length > 4 ? shortName(name, all) : name);
  // Names cost the faces a third of their size, and half a name is worse than none: they are sitting right there, in this order.
  const named = h > 90 && all.every((name) => ems(label(name)) * 14 <= wide - 4);
  const face = Math.min(50, wide - 6, h - (named ? 50 : 32));
  return (
    <ol className="try-the-fish-row-of" style={{ top: u(y), height: u(h) }}>
      {seats.map((s) => {
        const mine = plates.find((p) => p.guest === s.id);
        const sold = plates.filter((p) => p.waiter === s.id);
        const points = (mine?.pays.guest ?? 0) + sold.reduce((n, p) => n + p.pays.waiter, 0);
        const mood: Mood = mine ? (mine.fate === "old" ? "shock" : mine.fate === "best" ? "happy" : "idle") : sold.some((p) => p.fate === "old" && !p.unread) ? "sly" : "idle";
        return (
          <li key={s.id} style={{ width: u(wide) }} data-me={s.id === me ? "" : undefined}>
            <Avatar index={s.avatar} mood={mood} style={{ fontSize: u(face / 1.8) }} />
            <span className="try-the-fish-tiny">{mine && <Tiny fate={mine.fate} />}</span>
            {named && <b style={{ fontSize: u(14) }}>{s.id === me ? "You" : label(s.name)}</b>}
            {points > 0 && <i>+{points}</i>}
          </li>
        );
      })}
    </ol>
  );
}

/** A plate from far away: him, a flag, or nothing worth mentioning. */
function Tiny({ fate }: { fate: Plate["fate"] }) {
  return (
    <svg viewBox="-70 -62 140 82" aria-hidden>
      <ellipse cy="4" rx="62" ry="14" fill="#fffaf0" stroke={INK} strokeWidth="6" />
      {fate === "old" && (
        <g transform="translate(-4 -30) scale(0.6)">
          <FishHead w={9} />
        </g>
      )}
      {fate === "old" && <path d="M-62 4C-60 24 60 24 62 4C40 14 -40 14 -62 4z" fill="#fffaf0" stroke={INK} strokeWidth="6" strokeLinejoin="round" />}
      {fate === "best" && (
        <g transform="translate(-22 0) scale(0.8)">
          <Flag w={8} />
        </g>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Two tables or more, and none of them theirs                         */
/* ------------------------------------------------------------------ */

/** Everybody's dinner at once, large, for somebody who has none. */
function Buffet({ view, table, h, orders, past }: { view: View; table: TableView; h: number; orders: Order[]; past: (beat: Beat) => boolean }) {
  const plan = platesPlan(h, Math.max(1, orders.length));
  return (
    <>
      <Paper h={h}>
        <Room h={h} floor={plan.caption + 26} />
        <Cloth h={h} edge={plan.caption + 14} />
      </Paper>
      <Says h={plan.caption}>{without(view)}</Says>
      {orders.map((o, i) => {
        const place = plan.plates[i];
        const name = table.who(o.guest).name;
        const wide = orders.length < 3 ? WIDE / orders.length : WIDE / 2;
        return (
          <div key={o.guest}>
            <Served order={o} place={place} from={null} table={table} lifting={view.phase === "lift"} />
            <p className="try-the-fish-whose" style={{ transform: at(place.x, place.y + 38 * place.k), width: u(wide - 10) }}>
              <b style={{ fontSize: u(Math.min(19, (wide - 14) / ems(name))) }}>{name}</b>
              <span style={{ opacity: past("words") ? 1 : 0 }}>{o.plate ? FATE[o.plate.fate] : " "}</span>
            </p>
          </div>
        );
      })}
    </>
  );
}
