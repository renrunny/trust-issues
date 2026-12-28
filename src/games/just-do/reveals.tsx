"use client";

/**
 * What all phones show together: a habit that comes out while people talk, the
 * bell, and "All this time?". Everything is played from what the rules have
 * stored, by the shared clock, so a phone that is opened in the middle joins
 * in at the right word.
 */

import { useRef, type RefObject } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { ramp, useBeats, useFrames } from "@/party";
import { NEWS, showTimes } from "./engine";
import { Confession, crossing, flight, FrontPage, jolt, Theft, useMany } from "./front";
import { Lobby } from "./lobby";
import { box, put, u } from "./move";
import { LAMP } from "./papers";
import { Chair, HeldPaper, LOOKS, Sitter, type LookName } from "./people";
import { pilesOnTable, type Unfolded } from "./playlist";
import type { View } from "./rules";
import * as sound from "./sounds";
import { fullPlan, WIDE, type Plan } from "./stage";
import { paperLine, tell, timesLine, type NameOf } from "./told";
import { SO_LONG } from "./words";
import { NIGHT } from "./world";

/** What jumps when something heavy lands. */
type Room = RefObject<HTMLDivElement | null>;

const shake = (room: Room, since: number) => put(room.current, "transform", since < 0 || since > 0.4 ? "none" : `translateY(${u(jolt(since))})`);

/** The light of the flash, and in it whoever did it. Until then the picture shows only whose habit it was, and everybody at the bar wonders. */
function exposed(doers: SVGGElement | null, flash: HTMLDivElement | null, since: number, calm: boolean): void {
  put(doers, "opacity", since >= 0 ? "1" : "0");
  put(flash, "opacity", since < 0 || calm ? "0" : (1 - ramp(since, 0.05, 0.38)).toFixed(2));
}

/** From where in the lobby a newspaper starts: what somebody is holding. */
const handsOf = (plan: Plan, i: number) => {
  const s = plan.spots[i] ?? { x: WIDE / 2, y: plan.h + 60, k: 0.6 };
  return { x: s.x, y: s.y - 92 * s.k };
};

/* ------------------------------------------------------------------ */
/* Somebody knew, or somebody gave up                                  */
/* ------------------------------------------------------------------ */

/** `since`: seconds since it began to spin. `seat`: which chair of the plan it comes out of, or -1 for my own. */
export function Unmasked({ table, h, view, me, news, since, beatsFrom, plan, seat, room, name }: { table: TableView; h: number; view: View; me: PlayerId; news: Unfolded; since: () => number; /** The second on the playhead at which it begins to spin. */ beatsFrom: number; plan: Plan; seat: number; room: Room; name: NameOf }) {
  const { calm } = table;
  const page = useRef<HTMLDivElement>(null);
  const counts = useRef<HTMLParagraphElement>(null);
  const small = useRef<HTMLParagraphElement>(null);
  const doers = useRef<SVGGElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const [nuts, setNut] = useMany<SVGGElement>();
  const size = useRef({ w: 0, h: 0 });
  const told = tell(news, me, name);
  const caught = news.type === "caught" ? news : null;
  const end = caught ? NEWS.paper : NEWS.swapped;
  const crossed = useBeats(
    table,
    [0, NEWS.land, NEWS.counts, NEWS.nuts, NEWS.nuts + 0.7].map((t) => beatsFrom + t),
    (i) => [sound.spin, sound.slam, () => !caught && sound.flash(), () => caught?.took && sound.nutsRoll(caught.took), () => caught?.took && sound.nutsLand(caught.took)][i](),
    `paper:${news.n}`,
  );
  const from = seat < 0 ? { x: 78, y: h - 34 } : handsOf(plan, seat);
  useFrames(table, () => {
    const t = since();
    if (calm) {
      put(page.current, "visibility", t >= 0 ? "visible" : "hidden");
      put(page.current, "opacity", String(Math.min(ramp(t, 0.1, 0.5), 1 - ramp(t, end - 0.35, end))));
    } else {
      const at = flight(t, { ...from, land: NEWS.land, end, tilt: -1.3, h });
      put(page.current, "transform", at.transform);
      put(page.current, "visibility", at.visible ? "visible" : "hidden");
      shake(room, t - NEWS.land);
    }
    put(counts.current, "opacity", t >= NEWS.counts ? "1" : "0");
    if (!caught) exposed(doers.current, flash.current, t - NEWS.counts, calm);
    put(small.current, "opacity", t >= NEWS.nuts ? "1" : "0");
    if (caught?.took) nuts.current.forEach((el, i) => {
      const it = calm ? { transform: "none", opacity: "0" } : crossing(i, t - NEWS.nuts, size.current.w, size.current.h);
      put(el, "opacity", it.opacity);
      put(el, "transform", it.transform);
    });
  });
  // The piles in the picture are the ones from before, until the peanuts have crossed. Later news may have changed them again, so they are worked out backwards.
  const piles = pilesOnTable(view, view.news.filter((x) => x.n > news.n));
  const over = crossed >= 5;
  return (
    <FrontPage
      h={h}
      title={told.big}
      counts={timesLine(news.times, view.row, news.who, name)}
      small={told.small}
      refs={{ page, counts, small, flash: caught ? undefined : flash }}
      picture={(w, high) => {
        size.current = { w, h: high };
        if (!caught) return <Confession table={table} w={w} h={high} who={news.who} pile={piles[news.who]} times={news.times} look="glum" doers={doers} />;
        const back = over ? 0 : caught.took;
        return <Theft table={table} w={w} h={high} who={caught.who} by={caught.by} others={view.row.filter((id) => id !== caught.who && id !== caught.by)} piles={[piles[caught.who] + back, piles[caught.by] - back]} took={caught.took} setNut={setNut} />;
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* The bell                                                            */
/* ------------------------------------------------------------------ */

/** Ding. It is all over the counter, and everybody looks at it over the edge of their paper. */
export function Ding({ table, h, ids }: { table: TableView; h: number; ids: readonly PlayerId[] }) {
  const { calm } = table;
  const bell = useRef<SVGGElement>(null);
  const word = useRef<HTMLHeadingElement>(null);
  const rays = useRef<SVGGElement>(null);
  useBeats(table, [0.05], sound.theBell, "ding");
  useFrames(table, (t) => {
    if (calm) return;
    const k = Math.min(1, t / 0.42);
    const up = Math.abs(Math.sin(k * Math.PI)) * 58 * (t < 0.42 ? 1 : 0) + (t > 0.42 ? Math.abs(Math.sin(((t - 0.42) / 0.24) * Math.PI)) * 14 * (t < 0.66 ? 1 : 0) : 0);
    put(bell.current, "transform", `translateY(${-up.toFixed(1)}px) rotate(${(Math.sin(t * 38) * 9 * Math.exp(-t * 2.4)).toFixed(2)}deg)`);
    put(word.current, "transform", `scale(${(1 + 0.22 * Math.exp(-t * 9)).toFixed(3)}) rotate(${(-3 + Math.sin(t * 46) * 2.4 * Math.exp(-t * 3)).toFixed(2)}deg)`);
    put(rays.current, "opacity", (1 - ramp(t, 0.15, 0.7)).toFixed(2));
    put(rays.current, "transform", `scale(${(0.8 + 0.5 * ramp(t, 0, 0.6)).toFixed(3)})`);
  });
  const counter = h - 74;
  // They look over the bell, so the lowest edge of a newspaper is where the bell ends, and the highest head is where the word ends.
  const n = ids.length;
  const rows = n <= 3 ? 1 : n <= 6 ? 2 : 3;
  const per = Math.ceil(n / rows);
  const low = rows === 1 ? Math.min(h * 0.54, counter - 158) : counter - 150;
  const wide = (WIDE - 6) / per;
  const size = Math.min(1.15, wide / 206, rows > 1 ? (low - 146) / (95 + (rows - 1) * 118) : 2);
  const apart = rows > 1 ? Math.min(size * 160, (low - 146 - size * 95) / (rows - 1)) : 0;
  return (
    <div className="just-do-ding" data-testid="ding" role="status">
      <svg className="just-do-paint" viewBox={`0 0 ${WIDE} ${h}`} aria-hidden>
        <rect width={WIDE} height={h} fill={NIGHT.wallDark} />
        <path d={`M195 -30L${WIDE + 80} ${h}H-80z`} fill={LAMP} opacity=".1" />
        {ids.map((id, i) => {
          const row = Math.floor(i / per);
          const inRow = Math.min(per, n - row * per);
          const x = WIDE / 2 + ((i % per) - (inRow - 1) / 2) * wide;
          const { avatar, index } = table.who(id);
          return (
            <g key={id} transform={`translate(${x} ${low - (rows - 1 - row) * apart + 134 * size}) scale(${size})`}>
              <g opacity=".62">
                <Chair />
              </g>
              <Sitter avatar={avatar} look={LOOKS.wide} hidden gaze={Math.max(-1, Math.min(1, (WIDE / 2 - x) / 60))} />
              <HeldPaper avatar={avatar} art={index} />
            </g>
          );
        })}
        <path d={`M-10 ${counter - 170}H${WIDE + 10}V${h}H-10z`} fill="url(#just-do-front)" />
        <defs>
          <linearGradient id="just-do-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#040a10" stopOpacity="0" />
            <stop offset="1" stopColor="#040a10" stopOpacity=".85" />
          </linearGradient>
        </defs>
        <path d={`M-10 ${counter}H${WIDE + 10}V${h + 60}H-10z`} fill={NIGHT.wood} stroke={INK} strokeWidth="4" />
        <path d={`M-10 ${counter}H${WIDE + 10}V${counter + 22}H-10z`} fill={NIGHT.woodLight} stroke={INK} strokeWidth="4" />
        <ellipse cx="195" cy={counter + 14} rx="170" ry="11" fill={LAMP} opacity=".35" />
        <g transform={`translate(195 ${counter + 12}) scale(1.22)`}>
          <g ref={rays} className="just-do-rays" opacity="0" stroke={LAMP} strokeWidth="9" strokeLinecap="round">
            <path d="M-128 -58l-34 -8M-112 -104l-30 -20M-70 -142l-17 -31M128 -58l34 -8M112 -104l30 -20M70 -142l17 -31M0 -156v-34" />
          </g>
          <g ref={bell} className="just-do-jumps">
            <path d="M-96 2H96V-16Q0 -28 -96 -16z" fill={NIGHT.brassDark} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
            <path d="M-82 -20C-82 -78 -46 -104 0 -104S82 -78 82 -20Q0 -34 -82 -20z" fill={LAMP} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
            <path d="M-60 -34q2 -34 28 -48" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="9" strokeLinecap="round" />
            <path d="M34 -28q32 -8 38 0q-2 -30 -18 -50" fill="#d9a92c" />
            <path d="M-13 -104h26v-8q-13 -9 -26 0z" fill={NIGHT.brass} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          </g>
        </g>
      </svg>
      <h1 ref={word} style={{ ...box(0, 0, WIDE, 0), top: u(4), transform: "rotate(-3deg)" }}>
        DING
      </h1>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* All this time?                                                      */
/* ------------------------------------------------------------------ */

/** The lobby once more, with me in it. Then one newspaper after the other flies out of its owner's hands, the poorest first. */
export function AllThisTime({ table, h, view, me, name }: { table: TableView; h: number; view: View; me: PlayerId; name: NameOf }) {
  const { calm } = table;
  const { row, people, papers } = view;
  const room = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const counts = useRef<HTMLParagraphElement>(null);
  const doers = useRef<SVGGElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const times = showTimes(papers.length);
  const moments = [times.title, ...papers.flatMap((_, i) => [times.spin[i], times.land[i], times.counts[i]])];
  const beat = useBeats(table, moments, (i) => i > 0 && [sound.flash, sound.spin, sound.slam][i % 3](), table.step);
  /** So many have left their owner's hands. */
  const out = Math.floor((beat + 1) / 3);
  const n = Math.max(0, out - 1);
  const paper = papers[n];
  const best = Math.max(0, ...row.map((id) => people[id].pile));
  const plan = fullPlan(h, row.length);
  const spin = times.spin[n] ?? 0;
  const land = (times.land[n] ?? 0) - spin;
  // It stays until the next one is about to fly. The last one stays until the page takes over.
  const end = (n === papers.length - 1 ? times.end + 1 : times.spin[n + 1] - 0.12) - spin;
  const from = handsOf(plan, paper ? row.indexOf(paper.who) : -1);
  useFrames(table, (now) => {
    const t = now - spin;
    if (calm) {
      put(page.current, "visibility", t >= 0 ? "visible" : "hidden");
      put(page.current, "opacity", String(Math.min(ramp(t, 0.1, 0.5), 1 - ramp(t, end - 0.35, end))));
    } else {
      const at = flight(t, { ...from, land, end, tilt: n % 2 ? 1.2 : -1.3, h });
      put(page.current, "transform", at.transform);
      put(page.current, "visibility", at.visible ? "visible" : "hidden");
      shake(room, t - land);
    }
    put(counts.current, "opacity", now >= (times.counts[n] ?? 0) ? "1" : "0");
    exposed(doers.current, flash.current, now - (times.counts[n] ?? 0), calm);
  });
  const lookOf = (id: PlayerId): LookName => {
    const i = papers.findIndex((x) => x.who === id);
    if (i < 0) return "thinking";
    if (i >= out) return "calm";
    return !papers[i].times.length ? "glum" : people[id].pile === best && best > 0 ? "win" : "proud";
  };
  // The next one feels it coming.
  const next = papers[out];
  return (
    <>
      <div ref={room} className="just-do-room">
        <Lobby table={table} me={me} plan={plan} late lit hour="over" guests={row.map((id) => ({ id, pile: people[id].pile, paper: papers.findIndex((x) => x.who === id) >= out ? "up" : "none", look: lookOf(id) }))} watch={beat > 0 && next ? next.who : null} />
        {beat > 0 && (
          <h1 className={calm ? "just-do-title animate-fade" : "just-do-title just-do-in"} style={{ ...box(10, 14, WIDE - 20, 54), fontSize: u(44) }}>
            {SO_LONG}
          </h1>
        )}
      </div>
      {paper && (
        <FrontPage
          key={n}
          h={h}
          title={paper.habit.text}
          counts={paperLine(paper, row, name)}
          refs={{ page, counts, flash }}
          picture={(w, high) => <Confession table={table} w={w} h={high} who={paper.who} pile={people[paper.who].pile} times={paper.times} look={!paper.times.length ? "glum" : n === papers.length - 1 && people[paper.who].pile === best ? "win" : "proud"} doers={doers} />}
        />
      )}
    </>
  );
}
