"use client";

/**
 * One phone's piece of the night: the place, his piece of him, whoever rides
 * on it and whatever comes. It stays up from the first tap to the last
 * picture, so that he is never drawn anew, only somewhere else. This puts all
 * of it on the page, and draw.ts moves it.
 *
 * Everything is laid out with his head on the left. In every second game he
 * walks to the right, and then all of this is a mirror image, except letters
 * and numbers (.long-dog-flat).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { buzz } from "@/client/sound";
import type { PocketProps, TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { useBeats, useFrames, usePlayhead } from "@/party";
import { homeShow, insideAt, restSpoken, satShow } from "./direct";
import { draw, memory as remember, type Cells, type Memory, type Size } from "./draw";
import { ASLEEP_SHOW, HOMESTRETCH, newsFrom, PAUSE_GRACE, REST_SHOW, SAUSAGE, STRETCHES, type Plan } from "./engine";
import { Flies, Label, riderCells, Riders, Things } from "./parts";
import { Door, FarDoor, ROOF, RoofEdge, WindowFrame } from "./roof";
import type { Move, View } from "./rules";
import { Cell, useParts } from "./scene";
import * as sounds from "./sounds";
import { AIR, GROUND, LOW, PAPER, topOf } from "./stage";
import { smallOf, Strip, type StripHandle } from "./strip";
import { Paw, Pigeon, SausageArt } from "./things";
import { useThumb } from "./thumb";
import { catLine, HOME_LINE, layLine, PADS, PLACES, restLines, ruleLine, satLine, stillLine } from "./told";
import { AskLines, EndLines, RestLines, WalkLine } from "./words";
import { placeOf, World, type PlaceName } from "./world";

/** So often we look whether there is something to tell the server, in milliseconds. */
const LOOKS = 120;

export function Night({ view, table, me, send, size }: PocketProps<View, Move> & { size: Size }) {
  const { phase, legs, mine, dir, end, tale } = view;
  const { calm, step } = table;
  // Every message brings the same plan again, and after the walk none. What lies on the ground stays there.
  const [kept, setKept] = useState<{ key: string; plan: Plan } | null>(null);
  const planKey = view.plan ? `${step}:${view.plan.end}` : null;
  if (planKey && view.plan && kept?.key !== planKey) setKept({ key: planKey, plan: view.plan });
  const plan = planKey && kept?.key === planKey ? kept.plan : view.plan;
  const place = mine?.place ?? null;
  const n = legs.length;
  const mirrored = dir === "right";
  const name = useMemo(() => (id: string) => table.who(id).name, [table]);
  const playhead = usePlayhead(table);
  const parts = useParts();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strip = useRef<StripHandle>(null);
  const [cells] = useState((): Cells => ({ line: new Cell<string | null>(null), near: new Cell<Cells["near"]["now"]>({ plan: null, all: [] }), cat: new Cell<Cells["cat"]["now"]>("asleep"), tiny: new Cell<Cells["tiny"]["now"]>([]), bag: new Cell(view.bag), flies: new Cell<Cells["flies"]["now"]>([]), riders: new Map() }));

  /* ---- Which scene, and how far it is ---- */
  // She has been woken by the last who could do that, or for his last treats. Nobody else has seen it yet, so it comes before anything else.
  const late = end?.how === "sat" ? end.last?.what === "cat" : !!tale?.woke && tale.woke === tale.legs[tale.legs.length - 1];
  const lines = useMemo(() => (phase === "rest" && tale ? restLines(tale, name) : []), [phase, tale, name]);
  const spoken = useBeats(table, phase === "rest" ? restSpoken(lines.length, late) : [], (i) => i < lines.length && sounds.page(), step);
  const [finished, setFinished] = useState("");
  // Everybody has tapped, so the clock has started again: what has been said stays said.
  if (view.going && finished !== step) setFinished(step);
  const asks = phase === "lay" || (phase === "rest" && (finished === step || spoken > lines.length));
  const [wished, setWished] = useState("");
  const ready = !!mine?.ready || (wished === step && (phase === "lay" || phase === "rest"));
  // First what hangs from above comes to rest, and then there are words on it.
  const line = end?.how === "home" ? homeShow(late).line : end?.how === "sat" ? satShow(late).line : ASLEEP_SHOW.line;
  const landed = useBeats(table, phase === "end" ? [end?.how === "home" ? insideAt(late) : line - 0.5, line] : [], undefined, step);
  const settled = phase === "over" || landed > 0;
  const says = phase === "over" || landed > 1;
  const lies = useBeats(table, phase === "rest" ? [1.75 + (late ? REST_SHOW.fright : 0)] : [], undefined, `${step}:lies`) > 0;
  const walks = phase === "walk" || phase === "lock";
  // Whoever has only just opened this sees no roof come down, and no place change into the next.
  const [fresh, setFresh] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setFresh(false), 400);
    return () => clearTimeout(timer);
  }, []);

  /* ---- Where we are ---- */
  const last: PlaceName = phase === "rest" ? placeOf(view.stretch - 1) : phase === "end" || phase === "over" ? placeOf(end?.how === "asleep" ? (tale?.stretch ?? 1) : STRETCHES) : placeOf(view.stretch);
  const next: PlaceName | null = phase === "rest" ? placeOf(view.stretch) : (phase === "end" || phase === "over") && end?.how === "home" ? "home" : null;
  const there = phase === "rest" ? asks : next === "home" && settled;
  const now: PlaceName = next && there ? next : last;
  const bare = (phase === "rest" || phase === "lay") && !ready;
  // He gets up, so there must be room for whoever sits on him.
  const rises = view.going && (phase === "lay" || phase === "rest");
  const stands = walks || rises || place === null || (phase === "rest" && !asks && !lies) || (phase === "end" && !settled);
  const top = topOf(size.h, n, stands ? "walks" : bare ? "bare" : "lies");
  const tight = size.h < LOW;
  // At the very end there is a button below, and on a small phone too little room for them all to sit up.
  const drop = phase === "over" ? Math.max(0, Math.min(50, 500 - size.h)) : 0;
  const small = useMemo(() => smallOf(size.w, top.strip, n), [size.w, top.strip, n]);

  /* ---- The walk ---- */
  const memory = useRef<Memory>(remember());
  const presses = useThumb(box, playhead, phase === "walk" && place !== null && !table.paused, step, () => {
    buzz(8);
    sounds.hop();
  });
  useEffect(() => {
    if (!table.paused) return;
    const t = playhead();
    memory.current.walk?.look.free.push([t, t + PAUSE_GRACE]);
  }, [table.paused, playhead]);

  // What has become of my legs, for the server.
  useEffect(() => {
    if (!plan || place === null) return;
    const timer = setInterval(() => {
      const w = memory.current.walk;
      if (!w || w.step !== step || w.sending || table.paused) return;
      const now = playhead();
      const t = phase === "lock" ? plan.end + HOMESTRETCH : now - w.t < 1 ? w.sure : now;
      const it = newsFrom(plan, place, presses.current, t, w.look, w.told);
      if (!it) return;
      w.sending = true;
      void send({ type: "legs", ...it }).then((r) => {
        w.sending = false;
        if (r.ok) w.told = it;
      });
    }, LOOKS);
    return () => clearInterval(timer);
  }, [plan, place, phase, step, playhead, presses, send, table.paused]);

  const glass = { view, table, me: me.id, place, size, parts, canvas, strip, small, cells, name, presses, memory, box, asks, ready, late, plan };
  useFrames(table, (t) => draw(glass, t));
  useScore(table, view, place, step, late);

  const tap = () => {
    // Two quick taps are one.
    if (ready || !asks || (phase === "lay" && playhead() < 0.4 && !view.going)) return;
    memory.current.tapped = { step, at: performance.now() };
    setWished(step);
    buzz(12);
    sounds.ready();
    void send({ type: "ready" }).then((r) => {
      if (!r.ok) setWished("");
    });
  };

  const others = legs.filter((id) => !view.ready.includes(id) && id !== me.id && table.seats.some((s) => s.id === id && s.connected));
  const sub = rises ? null : ready ? stillLine(others, name) : phase === "lay" ? PADS.lay : PADS.rest;
  const room = { w: size.w, words: top.words, rem: size.rem };
  const left = walks ? plan : kept && ((phase === "rest" && !asks) || ((phase === "end" || phase === "over") && end?.how !== "asleep")) ? kept.plan : null;
  const onBoard = place === null ? [] : phase === "end" && end?.how === "home" ? legs.map((_, q) => q).filter((q) => q >= place) : [place];

  return (
    <div ref={box} className="long-dog-night" data-calm={calm ? "" : undefined} data-fresh={fresh ? "" : undefined} data-paused={table.paused ? "" : undefined} style={{ background: now === "home" ? "#120a20" : undefined }}>
      <div className="long-dog-all" data-mirrored={mirrored ? "" : undefined} style={drop ? { ["--long-dog-drop" as string]: `${drop}px` } : undefined}>
        <div className="long-dog-place" key={last}>
          <World name={last} hold={parts.hold} />
        </div>
        {next && (
          <div className="long-dog-place" key={next} ref={parts.hold("next")} data-fades={next === "home" ? undefined : ""} style={next === "home" ? { visibility: "hidden" } : { opacity: asks ? 1 : 0 }}>
            <World name={next} hold={parts.hold} />
          </div>
        )}
        {(last === "yard" || next === "yard") && (
          <div className="long-dog-dark" ref={parts.hold("dark")} data-fades={next === "yard" ? "" : undefined} style={{ opacity: next === "yard" && !asks ? 0 : undefined }}>
            <i />
          </div>
        )}
        {/* From here on zero is the lower left corner of the glass, and up is up. */}
        <div className="long-dog-floor">
          {place === 0 && last === "yard" && (
            <>
              <div ref={parts.hold("far-door")} className="long-dog-at">
                <FarDoor />
              </div>
              <div ref={parts.hold("door")} className="long-dog-at">
                <Door leaf={parts.hold("leaf")} glow={parts.hold("glow")} />
              </div>
            </>
          )}
          {left && <Things plan={left} place={place} cells={cells} hold={parts.hold} layer="low" />}
          {onBoard.map((q) => (
            <Riders key={legs[q]} q={q} index={table.who(legs[q]).avatar} cells={riderCells(cells.riders, q)} hold={parts.hold} layer="body" />
          ))}
          <canvas ref={canvas} className="long-dog-canvas" style={{ width: `${size.w}px`, height: `${PAPER}px` }} aria-hidden />
          {plan && plan.sausages.length > 0 && (
            <>
              <div ref={parts.hold("worth")} className="long-dog-at">
                <Label x={0} y={0} tone="gold">
                  +{SAUSAGE}
                </Label>
              </div>
              <div ref={parts.hold("sausage")} className="long-dog-at">
                <SausageArt />
              </div>
            </>
          )}
          {onBoard.map((q) => (
            <Riders key={legs[q]} q={q} index={table.who(legs[q]).avatar} cells={riderCells(cells.riders, q)} hold={parts.hold} layer="limbs" />
          ))}
          {plan && plan.sausages.length > 0 && (
            <div ref={parts.hold("thief")} className="long-dog-at">
              {plan.dark ? <Paw /> : <Pigeon />}
            </div>
          )}
          {last === "yard" && <div ref={parts.hold("shade")} className="long-dog-shade" style={{ width: `${size.w}px`, height: `${size.h}px` }} />}
          {left && <Things plan={left} place={place} cells={cells} hold={parts.hold} layer="high" />}
        </div>
        {last === "street" && !calm && walks && <div className="long-dog-rain" aria-hidden />}
        {next === "home" && (
          <div ref={parts.hold("frame")} className="long-dog-place" style={{ visibility: "hidden" }}>
            <WindowFrame />
          </div>
        )}
        {/* From the yard into the house there is a moment without any light, and in that it changes at once. */}
        <div className="long-dog-roof" data-still={phase === "over" || (next === "home" && settled) ? "" : undefined} style={{ transform: `translateY(${top.high}px)`, backgroundColor: ROOF[now] }}>
          <div style={{ opacity: now === last ? 1 : 0 }}>
            <RoofEdge name={last} tight={tight} />
          </div>
          {next && (
            <div style={{ opacity: now === next ? 1 : 0 }}>
              <RoofEdge name={next} tight={tight} />
            </div>
          )}
        </div>
        {next === "home" && <div ref={parts.hold("blink")} className="long-dog-blink" style={{ opacity: 0 }} />}
        <div className={place === null ? "long-dog-watched" : "long-dog-watch"} style={place === null ? { bottom: `${GROUND - 5}px` } : { top: `${AIR}px` }}>
          <Strip ref={strip} legs={legs} who={table.who} me={me.id} size={small} tiny={cells.tiny} bag={cells.bag} fills={phase === "rest" && !asks && !!tale && tale.after > tale.left && spoken === lines.length} />
        </div>
        <Flies flies={cells.flies} />
      </div>

      {/* Its lower edge goes along with the roof's. */}
      <div className={cx("long-dog-words", phase === "rest" && !asks && "long-dog-rest", end && says && "long-dog-end")} data-still={phase === "over" ? "" : undefined} style={{ top: `${top.words.y}px`, height: `${top.words.h}px` }} aria-live="polite">
        {(walks || (phase === "rest" && !asks && spoken === 0) || (phase === "end" && !says)) && <WalkLine line={cells.line} room={room} />}
        {phase === "lay" && <AskLines main={ready ? ruleLine(1, legs, me.id, name) : layLine(mirrored ? legs.slice().reverse() : legs, me.id, name)} sub={sub} calls={!ready} room={room} />}
        {phase === "rest" && !asks && <RestLines lines={lines} n={spoken} room={room} />}
        {phase === "rest" && asks && <AskLines title={rises ? undefined : PLACES[view.stretch - 1]} main={ruleLine(view.stretch, legs, me.id, name)} sub={sub} calls={!ready} room={room} />}
        {end && says && <EndLines main={end.how === "home" ? HOME_LINE : satLine(end)} sub={end.how === "home" && tale ? catLine(tale, name) : null} room={room} />}
      </div>

      {walks && place !== null && <div className="long-dog-pad" role="button" tabIndex={0} aria-label="Your legs. Tap to hop, hold to lie flat." data-testid="legs" />}
      {(phase === "lay" || phase === "rest") && place !== null && asks && !ready && <button type="button" className="long-dog-pad" data-testid="ready" aria-label={phase === "lay" ? PADS.lay : PADS.rest} onClick={tap} />}
    </div>
  );
}

/** Everything that sounds at a known second. */
function useScore(table: TableView, view: View, place: number | null, step: string, late: boolean): void {
  const { phase, end, going } = view;
  const p = place ?? 0;
  const [home, sat, fright] = [homeShow(late), satShow(late), late ? REST_SHOW.fright : 0];
  const score: [number, () => void][] =
    phase === "end" && end
      ? end.how === "home"
        ? [
            ...(late ? [] : [[0.05, sounds.sigh] as [number, () => void]]),
            [home.in - 0.6, sounds.door],
            [home.windows + 0.12 * p, sounds.light],
            [home.line, sounds.home],
          ]
        : end.how === "sat"
          ? [
              [sat.down - 0.4, sounds.thump],
              [sat.sigh, sounds.sigh],
            ]
          : [[0.3, sounds.sigh]]
      : phase === "rest" && !going
        ? [
            [fright + 0.15, sounds.sigh],
            [fright + 1.3, sounds.thump],
          ]
        : (phase === "lay" || phase === "rest") && going
          ? [[Math.max(0, (table.clock?.total ?? 1500) / 1000 - 1.2), sounds.getsUp]]
          : [];
  useBeats(
    table,
    score.map(([at]) => at),
    (i) => score[i]?.[1](),
    `${step}:${going}`,
  );
}
