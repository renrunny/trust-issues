"use client";

/**
 * Next Hat Pays Nine. A board that hangs there for a quarter of an hour while
 * people talk, on phones that lie on the bar. So the picture at rest is the
 * game: five things that might happen, what each pays, and where my coasters
 * are. Nothing moves unless something changes (clock.ts).
 *
 * From the top: the street door and everybody's face with their points, the
 * board (board.tsx), my side of the bar (side.tsx). Over that come the card that
 * asks whether something has really happened (bill.tsx), the show when it has
 * (hit.tsx), and at the end the tab (tab.tsx).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { canSound, PocketPlace, PocketScene, ramp, usePhoneSound } from "@/party";
import type { PlayerId, PocketProps, SeatView, SendResult, TableView } from "@/hub/contract";
import { buzz } from "@/hub/kit";
import { shortName } from "@/party/rules";
import { Cleaning, Slate, Slot } from "./board";
import { Beermat, Bill, type Asked } from "./bill";
import { move, put, u, useClock, useCues, useMotion, useNow, type Clock } from "./clock";
import { HIT, HIT_LEAD, LAST, LAST_WARNING, LULL, risesOf, shownScores, SPIN } from "./engine";
import { Show } from "./hit";
import { luck } from "./letters";
import { Look } from "./look";
import "./next-hat.css";
import type { HitView, Move, View } from "./rules";
import { ENTER, isOn } from "./shows";
import { MySide } from "./side";
import * as sound from "./sounds";
import { facesOf, planOf, rowTop, slipOf, WIDE, type Plan } from "./stage";
import { Receipt } from "./tab";
import { BUTTONS, CALLED, hitLine, LAST_CALL, missLine, newsLine, OPENING } from "./told";
import { fitType } from "./type";
import { Bell, Drink, Frame, Leaf, LEAF, leafHigh, Mat, Paper, Passer, Slip, Street, Wall, WALL, WOOD } from "./world";

type Send = (m: Move) => Promise<SendResult>;

/** A choice that nobody makes goes away again. */
const CHOICE_MS = 8000;
/** These phones lie there all evening: without a touch they go down to about half. */
const DIM_MS = 20000;
/** The light comes back this long before the bell, in seconds. */
const LIGHT = 0.5;
const MISS_SECONDS = 4;
/** Somebody who wakes up their phone is told what happened last. */
const RECAP_MS = 3600;
const SLEPT_MS = 20000;

/** Only where somebody has turned the sound on: it would stop the music that this phone is playing. */
function Speaker() {
  usePhoneSound();
  return null;
}

export function Pocket({ view, table, me, send }: PocketProps<View, Move>) {
  const [dim, setDim] = useState(false);
  return (
    <>
      {canSound() && <Speaker />}
      <PocketPlace colour={`linear-gradient(${WALL} 50%, ${WOOD.light} 50%)`} />
      <PocketScene className="next-hat">{(h) => <Evening key={table.gameNo} plan={planOf(h)} view={view} table={table} me={me} send={send} onDim={setDim} />}</PocketScene>
      <div className="next-hat-dim" data-on={dim ? "" : undefined} aria-hidden />
    </>
  );
}

function Evening({ plan, view, table, me, send, onDim }: { plan: Plan; view: View; table: TableView; me: SeatView; send: Send; onDim: (on: boolean) => void }) {
  const { phase } = view;
  const up = phase !== "look";
  const done = phase === "tab" || phase === "over";
  // On the tab there is another clock: the board stands as it was when everything had been wiped and written.
  const clock = useClock(table, up ? (done ? Math.max(view.base, ...view.hits.map((h) => h.show + HIT.end)) : view.base) : 0, done);
  const [board, faces, mine] = [useRef<HTMLDivElement>(null), useRef<HTMLOListElement>(null), useRef<HTMLDivElement>(null)];
  const names = table.seats.map((s) => s.name).join("\n");
  const name = useCallback((id: PlayerId) => shortName(table.who(id).name, names.split("\n")), [table, names]);
  const here = table.seats.filter((s) => !s.gone);

  /* ---- what time is it? ---- */
  const { hits, last } = view;
  // Whatever is still being shown when the bell rings comes first.
  const called = Math.max(last, ...hits.map((h) => (h.show - HIT_LEAD < last + CALLED ? h.show + HIT.end : 0)));
  const t = useNow(clock, up ? [last - LIGHT, last, called, called + CALLED, view.end, ...hits.flatMap((h) => [h.show - HIT_LEAD, h.show - 0.2, h.show + ENTER, h.show + HIT.land, h.show + HIT.wipe, h.show + HIT.end]), ...view.rows.flatMap((r) => (r.claim ? [r.claim.until] : []))] : []);
  const shows = up && !done ? hits.filter((h) => isOn(h, t)) : [];
  const busyRow = shows.find((h) => t >= h.show - 0.2 && t < h.show + HIT.wipe)?.row ?? null;
  // The coasters hop once more, and then the bar belongs to whoever gets something.
  const cleared = shows.some((h) => t >= h.show + ENTER && t < h.show + HIT.wipe);
  const late = up && t >= last;
  const calling = phase === "play" && t >= called && t < called + CALLED;
  const closed = phase === "close" && (view.ended !== "hit" || t >= hits[hits.length - 1].show + HIT.wipe);

  /* ---- what I am doing ---- */
  const [picked, setPicked] = useState<{ no: number; at: number } | null>(null);
  const [saying, setSaying] = useState<number | null>(null);
  const [answered, setAnswered] = useState<string[]>([]);
  const row = phase === "play" && picked ? (view.rows.find((r) => r.no === picked.no) ?? null) : null;
  const pick = useCallback((no: number | null) => setPicked((was) => (no === null || was?.no === no ? null : { no, at: Date.now() })), []);
  useEffect(() => {
    if (!picked) return;
    const timer = setTimeout(() => setPicked(null), CHOICE_MS);
    return () => clearTimeout(timer);
  }, [picked]);

  const asked = view.rows.filter((r): r is Asked => !!r.claim && t < r.claim.until && r.claim.by !== me.id);
  const ask = asked.filter((r) => !r.claim.nope.includes(me.id) && !answered.includes(`${r.no}:${r.claim.at}`)).sort((a, b) => a.claim.at - b.claim.at)[0] ?? null;
  const waiting = saying !== null || view.rows.some((r) => r.claim?.by === me.id && t < r.claim.until);
  const denied = asked.filter((r) => r !== ask && (r.claim.nope.includes(me.id) || answered.includes(`${r.no}:${r.claim.at}`)));
  const answer = async (no: number, saw: boolean) => {
    const claim = view.rows.find((r) => r.no === no)?.claim;
    const key = `${no}:${claim?.at}`;
    setAnswered((all) => [...all.slice(-9), key]);
    const res = await send({ type: "answer", no, saw });
    if (!res.ok) setAnswered((all) => all.filter((k) => k !== key));
  };
  const happened = async (no: number) => {
    if (saying !== null) return;
    setSaying(no);
    setPicked(null);
    sound.down();
    await send({ type: "happened", no });
    setSaying(null);
  };

  /* ---- light ---- */
  useDim(`${view.rows.map((r) => r.claim?.at ?? "").join()}:${hits.length}:${t >= last - LIGHT}:${phase}`, up && !done, onDim);
  const recap = useRecap(clock, hits);

  useCues(clock, up ? [[last, () => (sound.ring(), buzz([120, 80, 120]))], [last + 0.75, sound.ring], ...view.rows.flatMap((r) => r.on.map((c) => [c.at + SPIN, sound.clack] as const))] : [], `last${last}:${view.rows.flatMap((r) => r.on.map((c) => c.at)).join()}`);

  return (
    <div className="next-hat-room" data-late={late && !closed && !done ? "" : undefined} data-up={closed || done ? "" : undefined} data-testid="pocket" data-phase={phase}>
      <Street plan={plan} />
      <div className="next-hat-walls">
        <Wall plan={plan} />
      </div>
      <Door clock={clock} plan={plan} crowd={here.length > 6} last={last} on={up && !done} open={shows.some((h) => h.kind === "room" && h.on.length > 0 && t >= h.show - HIT_LEAD)} calm={table.calm} />
      <div className="next-hat-amber" aria-hidden />
      <div ref={board} className="next-hat-board" style={{ transformOrigin: `50% ${u(plan.top - 60)}` }}>
        <Paper h={plan.h} z={0}>
          <Frame plan={plan} />
        </Paper>
        {up ? <Things clock={clock} plan={plan} view={view} me={me} picked={row?.no ?? null} onPick={pick} busyRow={busyRow} quiet={phase !== "play"} faded={done} /> : <Slate plan={plan} wiped={["", "", "", "", ""]} clean />}
        {!up && <Look clock={clock} plan={plan} view={view} table={table} send={send} />}
        {!up && <Cleaning clock={clock} plan={plan} />}
      </div>
      {!done && <Faces clock={clock} plan={plan} view={view} table={table} me={me} listRef={faces} />}
      {up && <Drink plan={plan} />}
      {(phase === "play" || phase === "close") && !cleared && <MySide still={busyRow !== null || phase === "close"} clock={clock} plan={plan} view={view} me={me} name={name} picked={row} onPick={pick} onHappened={(no) => void happened(no)} saying={saying} send={send} boxRef={mine} />}
      {denied.map((r) => (
        <div key={r.no} className="next-hat-later" style={{ top: u(rowTop(plan, view.rows.indexOf(r)) + (plan.row - 46) / 2) }}>
          <Beermat testid={`yep-${r.no}`} tone="amber" onClick={() => void answer(r.no, true)}>
            {BUTTONS.yep}
          </Beermat>
        </div>
      ))}
      {up && !done && (!shows.length || closed) && !calling && !(phase === "play" && (row || waiting)) && <News clock={clock} view={view} name={name} plan={plan} recap={recap} />}
      {shows.map((h) => (
        <Show key={h.n} clock={clock} plan={plan} hit={h} me={me} board={board} faces={faces} mine={mine} name={name} />
      ))}
      {up && !done && <LastCall clock={clock} at={last} calm={table.calm} />}
      {calling && (
        <div className="next-hat-told" style={{ bottom: u(plan.h - plan.bar) }} data-testid="last-call">
          <Slip whole tone="#ffd34d">
            {LAST_CALL}
          </Slip>
        </div>
      )}
      {(phase === "play" || phase === "close") && <Bill clock={clock} plan={plan} ask={ask} people={here.length} name={name} onAnswer={(no, saw) => void answer(no, saw)} />}
      {done && view.tab && <Receipt plan={plan} view={view} table={table} />}
    </div>
  );
}

/** Nobody has touched it for a while, and nothing has happened. */
function useDim(news: string, on: boolean, onDim: (dim: boolean) => void): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => {
      clearTimeout(timer);
      onDim(false);
      if (on) timer = setTimeout(() => onDim(true), DIM_MS);
    };
    // Also when somebody picks the phone up again after another app was in front of it.
    const back = () => document.hidden || wake();
    wake();
    window.addEventListener("pointerdown", wake, { passive: true });
    window.addEventListener("touchstart", wake, { passive: true });
    document.addEventListener("visibilitychange", back);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("touchstart", wake);
      document.removeEventListener("visibilitychange", back);
    };
  }, [news, on, onDim]);
}

/* ------------------------------------------------------------------ */
/* The board                                                           */
/* ------------------------------------------------------------------ */

function Things({ clock, plan, view, me, picked, onPick, busyRow, quiet, faded }: { clock: Clock; plan: Plan; view: View; me: SeatView; picked: number | null; onPick: (no: number) => void; busyRow: number | null; quiet: boolean; faded: boolean }) {
  const { hits, rows } = view;
  const t = useNow(clock, hits.map((h) => h.show + HIT.wipe + 0.4));
  // What was wiped off each row last stays there as a ghost.
  const wiped = rows.map((_, i) => hits.filter((h) => h.row === i && !h.closes && t >= h.show + HIT.wipe + 0.4).at(-1)?.text ?? "");
  return (
    <>
      <Slate plan={plan} wiped={wiped} />
      {rows.map((r, i) => (
        <Slot key={i} i={i} plan={plan} clock={clock} view={view} me={me} picked={picked === r.no} onPick={onPick} faded={faded || (busyRow !== null && busyRow !== i)} quiet={quiet} />
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

function Faces({ clock, plan, view, table, me, listRef }: { clock: Clock; plan: Plan; view: View; table: TableView; me: SeatView; listRef: React.RefObject<HTMLOListElement | null> }) {
  const t = useNow(clock, view.hits.flatMap((h) => [h.show + HIT.land]));
  const seats = table.seats.filter((s) => !s.gone);
  const spots = facesOf(plan, seats.length);
  const up = view.phase !== "look";
  const scores = shownScores(view.scores, view.hits, t);
  return (
    <ol ref={listRef} className="next-hat-faces">
      {seats.map((s, i) => {
        const { x, y, d } = spots[i];
        const points = scores[s.id] ?? 0;
        return (
          <li key={s.id} style={{ left: u(x), top: u(y) }} aria-label={up ? `${s.name}: ${points}` : s.name} data-me={s.id === me.id ? "" : undefined}>
            <Mat avatar={s.avatar} d={d} mine={s.id === me.id} faded={!s.connected} />
            {up ? (
              <b key={points} className={points ? "next-hat-points next-hat-pop" : "next-hat-points"} style={{ top: u(d / 2 + 1) }}>
                {points}
              </b>
            ) : (
              view.in.includes(s.id) && (
                <svg className="next-hat-tick next-hat-pop" viewBox="0 0 24 20" style={{ top: u(d / 2 - 3) }} aria-hidden>
                  <path d="M4 11q4 3 6 6Q13 7 21 3" fill="none" stroke="#123a33" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4 11q4 3 6 6Q13 7 21 3" fill="none" stroke="#f6f1e4" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* What the bar says                                                   */
/* ------------------------------------------------------------------ */

/** A slip of paper on the bar, next to my coasters. Usually there is none. */
function News({ clock, view, name, plan, recap }: { clock: Clock; view: View; name: (id: PlayerId) => string; plan: Plan; /** What this phone has slept through. */ recap: HitView | null }) {
  const { last, hits, miss, rows, ended } = view;
  const quietSince = hits.at(-1)?.at ?? 0;
  const lulls = Array.from({ length: 24 }, (_, i) => quietSince + LULL + i * 60);
  const rises = rows.flatMap((r) => risesOf(r, view.end)).filter((m) => m > quietSince + LULL);
  const t = useNow(clock, [OPENING, last - LAST_WARNING, last, ...lulls, ...rises, ...(miss ? [miss.at + MISS_SECONDS] : [])]);
  const missed = miss && t < miss.at + MISS_SECONDS ? missLine(miss, name) : null;
  const text = missed ?? (recap ? hitLine(recap, name) : newsLine({ t, last, ended, rows, hits }));
  if (!text) return null;
  const { x, y, wide, high } = slipOf(plan);
  const { size } = fitType(text, wide, high, { max: 20, min: 13.5, lead: 1.14, pad: [0.75, 0.95] });
  const loud = t >= last && !missed && !ended;
  return (
    <div key={text} className="next-hat-news" data-testid="news" style={{ left: u(x), top: u(y), maxWidth: u(wide), fontSize: u(size) }}>
      <Slip tone={loud ? "#ffd34d" : undefined}>{text}</Slip>
    </div>
  );
}

/** The last thing that happened, for a phone that has slept through it. */
function useRecap(clock: Clock, hits: readonly HitView[]): HitView | null {
  const [show, setShow] = useState<number | null>(null);
  const latest = useRef(hits);
  useEffect(() => {
    latest.current = hits;
  });
  const { read } = clock;
  useEffect(() => {
    let slept: { at: number; bar: number } | null = document.hidden ? { at: Date.now(), bar: read() } : null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      if (document.hidden) {
        slept = { at: Date.now(), bar: read() };
        return;
      }
      const from = slept;
      slept = null;
      if (!from || Date.now() - from.at < SLEPT_MS) return;
      // The news of what has happened in the meantime comes a moment after the light.
      timer = setTimeout(() => {
        const hit = latest.current.at(-1);
        if (!hit || hit.show + HIT.end < from.bar || read() < hit.show + HIT.end) return;
        setShow(hit.n);
        timer = setTimeout(() => setShow(null), RECAP_MS);
      }, 1200);
    };
    document.addEventListener("visibilitychange", look);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [read]);
  return hits.find((h) => h.n === show) ?? null;
}

/** Last call: the bell comes down in the corner, twice, and everything turns amber. */
function LastCall({ clock, at, calm }: { clock: Clock; at: number; calm: boolean }) {
  const [bell, clapper] = [useRef<HTMLDivElement>(null), useRef<SVGGElement>(null)];
  const on = useMotion(clock, at - 0.35, at + 3.1, (t) => {
    const s = t - at;
    const down = ramp(s, -0.35, -0.05);
    const away = ramp(s, 2.6, 3.05);
    const rung = (from: number) => (s < from ? 0 : Math.exp(-(s - from) * 2.3) * Math.sin((s - from) * 13));
    const turn = calm ? 0 : 34 * (rung(0) + rung(0.75));
    put(bell.current, "transform", move(WIDE - 74, -170 * (1 - down) - 180 * away ** 2, `rotate(${turn.toFixed(1)}deg)`));
    put(bell.current, "opacity", s <= -0.35 || s >= 3.05 ? "0" : calm ? Math.min(down, 1 - away).toFixed(2) : "1");
    put(clapper.current, "transform", `rotate(${(-turn * 0.7).toFixed(1)}deg)`);
  });
  return (
    <div ref={bell} className="next-hat-prop" data-on={on ? "" : undefined} style={{ zIndex: 34, opacity: 0 }}>
      <svg className="next-hat-on-point" viewBox="-60 -30 120 190" style={{ width: u(150), height: u(237.5), left: u(-75), top: u(-37.5) }}>
        <path d="M0 -30V0" stroke="#22143f" strokeWidth="7" />
        <Bell clapper={clapper} />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The street door                                                     */
/* ------------------------------------------------------------------ */

/** Somebody walks past every so often. */
const STROLL = 13;

/** The door in the corner, with the evening going by behind the glass. While it flies open the show has its own (hit.tsx). */
function Door({ clock, plan, crowd, last, on, open, calm }: { clock: Clock; plan: Plan; /** So many that their faces hang in front of it. */ crowd: boolean; last: number; on: boolean; open: boolean; calm: boolean }) {
  const t = useNow(clock, on ? Array.from({ length: Math.ceil((last + LAST) / STROLL) }, (_, i) => (i + 1) * STROLL) : []);
  const minutes = useNow(clock, on ? Array.from({ length: 40 }, (_, i) => last - i * 60) : []);
  const k = Math.floor(t / STROLL);
  const { goes, kind, back, late } = useMemo(() => {
    const rng = luck(`street${k}`);
    return { goes: rng() < 0.72, kind: Math.floor(rng() * 6), back: rng() < 0.5, late: rng() * 4000 };
  }, [k]);
  const passer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!goes || calm || open) return;
    const [a, b] = back ? [66, -46] : [-46, 66];
    const walk = passer.current?.animate?.(
      Array.from({ length: 9 }, (_, i) => ({ transform: move(a + ((b - a) * i) / 8, i % 2 ? 2 : 0) })),
      { duration: 4600, delay: late, fill: "both" },
    );
    return () => walk?.cancel();
  }, [k, goes, back, late, calm, open]);
  const left = Math.ceil((last - Math.max(0, Math.min(minutes, last))) / 60);
  if (open) return null;
  const { pane } = LEAF;
  return (
    <div className="next-hat-door" style={{ left: u(LEAF.x), top: u(LEAF.y), width: u(LEAF.wide), height: u(leafHigh(plan)) }}>
      <div className="next-hat-pane" style={{ left: u(pane.x), top: u(pane.y), width: u(pane.wide), height: u(pane.high) }}>
        <div ref={passer} className="next-hat-passer" style={calm ? { transform: move(10, 0), opacity: goes ? 1 : 0 } : undefined}>
          <Passer kind={kind} />
        </div>
        {on && left > 0 && !crowd && <span className="next-hat-minutes">{left} min</span>}
      </div>
      <Leaf plan={plan} time={crowd && on && left > 0 ? `${left} min` : undefined} />
    </div>
  );
}
