"use client";

/** What do you carry? The things stand on a rock in front, the others wait at the bridge, and you are in the middle of it. */

import { useEffect, useMemo, useRef, useState } from "react";
import type { PhoneProps, SeatView, TableView } from "@/hub/contract";
import { cx, ems, useClock } from "@/hub/kit";
import { easeInOut, Pad, ramp, tapSound, useFrames, useWish } from "@/party";
import { CrateArt, heightOf, SuitcaseArt } from "./crates";
import { carrying, Figure, headOf } from "./figure";
import { called, pickHint, pickTitle, type Who } from "./lines";
import { Banks, Below, ClothArt, fitted, Hills, labelType, wordType, Layer, Name, seenFrom, Sign, Sky, Still, UNBROKEN } from "./pocketArt";
import { bank, deepest, ledge, lookout, pitch, planksAt, span, WIDE } from "./reel";
import type { Move, PileItem, View } from "./rules";
import { move, put } from "./scene";
import { isCow, LEDGE } from "./stage";
import { Prop, Rock } from "./world";

/** So long the label of what you took stays lit. Then nothing on this screen says what it was, unless a thumb is on it. */
const TOLD_MS = 1300;
/** Where everything stands on the rock: three in a row, or four when there are many suitcases. `me` is the free place in the front row. */
export function shelves(n: number): { columns: number; at: { x: number; row: 0 | 1 }[]; me: number; wide: number } {
  const columns = n > 5 ? 4 : 3;
  const wide = 384 / columns;
  const x = (c: number) => WIDE / 2 + (c - (columns - 1) / 2) * wide;
  const back = Math.min(n, columns);
  const front = n - back;
  /** In the middle of the front row, or just left of it: with four in a row there is no middle. */
  const mine = 1;
  const free = [...Array(columns).keys()].filter((c) => c !== mine);
  const topRow = Array.from({ length: back }, (_, i) => ({ x: back === columns ? x(i) : WIDE / 2 + (i - (back - 1) / 2) * wide, row: 0 as const }));
  return { columns, wide, me: columns === 3 || front ? x(mine) : WIDE / 2, at: [...topRow, ...Array.from({ length: front }, (_, i) => ({ x: x(free[i]), row: 1 as const }))] };
}

export function PocketPick({ view, tv, table, me, send, h }: { view: View; tv: View; table: TableView; me: SeatView; send: PhoneProps<View, Move>["send"]; h: number }) {
  const { calm } = table;
  const [mine, take] = useWish<string | undefined>(table, view.mine, (what) => send({ type: "take", what: what! }));
  const [told, setTold] = useState<string | null>(null);
  const [peek, setPeek] = useState(false);
  const locked = view.phase === "lock";
  const who: Who = (id) => table.who(id).name;
  // The tall ones at the back, whatever they weigh.
  const things = useMemo(() => [...view.pile].sort((a, b) => Number(heightOf(b.id, b.look) > 180) - Number(heightOf(a.id, a.look) > 180)), [view.pile]);
  const shelf = shelves(things.length);
  const P = pitch(h);
  const top = ledge(h);
  const shot = lookout(h);
  const sp = span(4, view.kind);
  const box = shelf.columns === 4 ? 0.52 : 0.66;
  const others = table.seats.filter((s) => s.id !== me.id && !s.gone);
  const spots = bank(others.length, h);
  // My crown stays clear of the labels above me.
  const mySize = Math.min(shelf.columns === 4 ? 82 : 96, (P - 26) / headOf(me.avatar));
  /** For the label of a thing, or of whoever's suitcase it is. */
  const typeOf = (name: string) => (view.kind === "luggage" && !name.includes(" ") ? wordType(name, shelf.wide - 3) : labelType(name, shelf.wide - 6));
  const item = things.find((x) => x.id === mine);

  useEffect(() => {
    if (!told) return;
    const timer = setTimeout(() => setTold(null), TOLD_MS);
    return () => clearTimeout(timer);
  }, [told]);
  const choose = (x: PileItem) => {
    if (locked) return;
    tapSound();
    setTold(x.id);
    take(x.id);
  };

  /* ---- movement: they come in, and in the last second they run off to get their things ---- */
  const rock = useRef<HTMLDivElement>(null);
  const people = useRef<Record<string, HTMLDivElement | null>>({});
  const veil = useRef<HTMLDivElement>(null);
  const started = useRef<number | null>(null);
  const left = useRef<number | null>(null);
  useFrames(table, () => {
    const now = performance.now() / 1000;
    started.current ??= now;
    if (locked) left.current ??= now;
    const since = now - started.current;
    const out = left.current === null ? 0 : now - left.current;
    const rise = calm ? 1 : easeInOut(ramp(since, 0, 0.55));
    const sink = calm ? 0 : easeInOut(ramp(out, 0.25, 0.95));
    put(rock.current, "transform", move(0, (1 - rise) * 120 + sink * 320));
    put(veil.current, "opacity", (calm ? Math.max(1 - ramp(since, 0, 0.3), ramp(out, 0.6, 0.95)) : 0).toFixed(2));
    others.forEach((s, i) => {
      const spot = spots.at[i];
      const run = calm ? 0 : easeInOut(ramp(out, 0.05 * i, 0.75 + 0.05 * i));
      const el = people.current[s.id];
      put(el, "transform", move(spot.x - run * 330, spot.y - (run > 0 && run < 1 ? Math.abs(Math.sin(now * 13 + i)) * 4 : 0)));
      put(el, "data-walk", run > 0 && run < 1 ? "yes" : "no");
    });
  });

  const guest = view.passenger;
  const guestAt = { x: 112, k: 0.66 };
  const sag = deepest(sp.long) * 0.16;
  return (
    <>
      <Layer>
        <Sky h={h} />
      </Layer>
      <Layer style={{ transform: move(16, 0.47 * h + (shot.land - 0.5 * h) * 0.4) }}>
        <Hills />
      </Layer>
      <div className="cow-p-world" style={{ transform: seenFrom(shot) }}>
        <Prop z={1}>
          <Banks long={sp.long} rise={156} />
        </Prop>
        <Still kind={view.kind} sp={sp} sag={sag} x3={view.times > 1} />
        {guest && (
          <div className="party-at" style={{ zIndex: 7, transform: move(guestAt.x, planksAt(guestAt.x, sp.long, sag) + 2) }}>
            <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
              <g transform={`scale(${isCow(guest.id) ? -guestAt.k : guestAt.k} ${guestAt.k})`}>
                <CrateArt id={guest.id} look={guest.look} passenger many={guest.many} still={calm} />
              </g>
            </svg>
          </div>
        )}
      </div>
      <Layer style={{ transform: move(0, top + 20) }}>
        <Below />
      </Layer>
      {others.map((s, i) => {
        const ready = tv.in.includes(s.id);
        const { back } = spots.at[i];
        return (
          <Figure
            key={s.id}
            ref={(el) => void (people.current[s.id] = el)}
            avatar={s.avatar}
            size={spots.size}
            z={back ? 3 : 5}
            calm={calm}
            hop={ready}
            mood={ready ? "sly" : "think"}
            {...(ready ? carrying(s.avatar, false) : { l: "hang", r: "hang" })}
            hat={
              ready ? (
                <g transform="translate(0 4) scale(0.84)">
                  <ClothArt />
                </g>
              ) : undefined
            }
          />
        );
      })}

      <div ref={rock} className="cow-p-rock">
        <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
          <g transform={`translate(0 ${top - LEDGE})`}>
            <Rock />
          </g>
        </svg>
        {things.map((x, i) => {
          const { x: cx0, row } = shelf.at[i];
          const lit = told === x.id;
          const name = x.owner ? who(x.owner) : x.name;
          const feet = P - 31;
          return (
            <button
              key={x.id}
              type="button"
              data-testid={`take-${x.id}`}
              aria-pressed={mine === x.id}
              aria-label={x.owner ? called(view, x.id, who) : x.name}
              className="cow-p-thing"
              data-lit={lit ? "" : undefined}
              style={{ left: `${(cx0 - shelf.wide / 2) / 16}rem`, top: `${(top + 4 + row * P) / 16}rem`, width: `${shelf.wide / 16}rem`, height: `${P / 16}rem` }}
              onClick={() => choose(x)}
            >
              <span className="cow-p-crate" style={{ top: `${feet / 16}rem` }}>
                <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                  <g transform={`scale(${box})`}>{x.owner ? <SuitcaseArt avatar={table.who(x.owner).avatar} id={`pick-${x.id}`} /> : <CrateArt id={x.id} look={x.look} still={calm} />}</g>
                </svg>
              </span>
              <span className="cow-p-label" style={{ top: `${(feet - 6) / 16}rem`, maxWidth: `${(shelf.wide - 3) / 16}rem`, fontSize: `${typeOf(name)}rem` }} data-one={x.owner && !name.includes(" ") ? "" : undefined}>
                {name.replaceAll("-", UNBROKEN)}
              </span>
            </button>
          );
        })}

        <div className="cow-p-me" style={{ left: `${(shelf.me - shelf.wide / 2) / 16}rem`, top: `${(top + 4 + P) / 16}rem`, width: `${shelf.wide / 16}rem`, height: `${P / 16}rem` }}>
          <div className="cow-p-crate" style={{ top: `${(P - 28) / 16}rem` }}>
            <Figure avatar={me.avatar} size={mySize} z={1} calm={calm} mood={peek ? "happy" : item ? "sly" : "think"} l={item ? { x: 34, y: 166, bend: -18 } : "hip"} r={item ? { x: 166, y: 166, bend: 18 } : "hip"} />
          </div>
          {item && (
            <Pad testid="peek" label="Hold to look" className="cow-p-hold" onDown={() => setPeek(true)} onUp={() => setPeek(false)}>
              <span className={cx("cow-p-crate", !calm && "cow-p-arrive")} key={item.id} style={{ top: `${(P - 22) / 16}rem`, zIndex: 2 }}>
                <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                  <g transform={`scale(${mySize / 200 * 0.78})`}>{!peek ? <ClothArt /> : item.owner ? <SuitcaseArt avatar={table.who(item.owner).avatar} id="mine" /> : <CrateArt id={item.id} look={item.look} still />}</g>
                </svg>
              </span>
              {peek ? (
                <span className="cow-p-label cow-p-seen" style={{ top: `${(P - 38) / 16}rem`, maxWidth: `${(shelf.wide - 3) / 16}rem`, fontSize: `${typeOf(item.owner ? who(item.owner) : item.name)}rem` }}>
                  {(item.owner ? who(item.owner) : item.name).replaceAll("-", UNBROKEN)}
                </span>
              ) : (
                <span className="cow-p-under" style={{ top: `${(P - 21) / 16}rem` }}>
                  Hold to look
                </span>
              )}
            </Pad>
          )}
          {!item && (
            <span className="cow-p-under" style={{ top: `${(P - 21) / 16}rem` }}>
              <Name table={table} id={me.id} me={me.id} room={shelf.wide} most={0.95} />
            </span>
          )}
        </div>
      </div>
      <div ref={veil} className="cow-p-veil" style={{ display: calm ? "block" : "none" }} />
      <Header view={{ ...view, mine }} tv={tv} table={table} me={me} who={who} />
    </>
  );
}

/** The sign, the question, and one line under it. It looks at the clock, so that nothing else has to. */
function Header({ view, tv, table, me, who }: { view: View; tv: View; table: TableView; me: SeatView; who: Who }) {
  const { seconds } = useClock(table);
  const left = seconds ?? 30;
  const gone = tv.talked + Math.max(0, (table.clock?.total ?? 0) / 1000 - left);
  const late = table.seats.filter((s) => !s.gone && s.id !== me.id && !tv.in.includes(s.id)).map((s) => s.id);
  const title = pickTitle(view, late, left, who);
  const hint = view.phase === "lock" ? null : pickHint(view, tv, who, gone);
  return (
    <>
      {view.limit && <Sign limit={view.limit} />}
      <div className="cow-p-ask">
        <h1 style={{ fontSize: `${fitted(title, 362, 1.62, 1.1)}rem` }}>{title}</h1>
        {hint && <p style={{ fontSize: `${Math.min(1.06, Math.max(0.88, 41 / ems(hint)))}rem` }}>{hint.replaceAll("-", UNBROKEN)}</p>}
      </div>
    </>
  );
}
