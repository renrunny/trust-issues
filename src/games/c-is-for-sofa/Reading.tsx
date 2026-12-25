"use client";

/**
 * One team's photos on the wall: covered, unveiled, read by everybody else,
 * and then turned over plate by plate. The show is played from the stored
 * result with the times from showTimes(); a TV that is switched on in the
 * middle starts in the right place.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { Avatar, cue, cx, ems, listNames, type Mood } from "@/hub/kit";
import { easeInOut, easeOut, fx, Gain, marimba, place, pluck, ramp, Say, tone, useBeats, useFrames } from "@/party";
import { arguable, readTimes, type Tally } from "./engine";
import { LINES, readLine } from "./lines";
import { Guest, Hush, Walker } from "./people";
import type { View } from "./rules";
import { admirer, askew, backAt, flicker, FRAME, framesAt, LAND, makersAt, momentsOf, outside, plateAt, readersAt, sideAt, sides, timesOf, type Moment, type Place } from "./stage";
import { Headline } from "./words";
import { Cloth, Frame, Lamp } from "./world";

/** The notes of a row of plates turning over, the last one on top. */
const NOTES = [55, 57, 59, 62];

export function Reading({ view, table }: TvProps<View>) {
  const { phase, show } = view;
  const card = view.card!;
  const { photos } = card;
  const calm = table.calm;
  const warm = card.team < 0;
  const showing = phase === "show" && !!show;
  const n = photos.length;
  const xs = useMemo(() => framesAt(n), [n]);
  const makers = card.who.filter((id) => !table.who(id).gone);
  const readers = table.seats.filter((s) => !s.gone && !card.who.includes(s.id)).map((s) => s.id);

  /* ---- the show, moment by moment ---- */
  const times = useMemo(() => (show ? timesOf(show) : null), [show]);
  const moments = useMemo<Moment[]>(() => (times ? momentsOf(times) : []), [times]);
  const kind = show?.reading.verdict.kind;
  const order = show?.reading.order ?? [];
  const crookedAt = (slot: number) => show!.reading.tallies[slot].some((t) => t.letter !== show!.word[slot]);
  function play(m: Moment) {
    if (!show || !times) return;
    const { reading, word } = show;
    if (m.what === "typed") fx.pop(0, 0.2);
    if (m.what === "turn") {
      fx.tick(0);
      fx.tick(LAND / 3);
      fx.tick((LAND * 2) / 3);
      const slot = reading.order[m.k];
      const note = NOTES[m.k + NOTES.length - n];
      marimba(note, LAND, 0.4);
      if (!Object.keys(reading.words).length) return;
      if (!crookedAt(slot)) marimba(note + 4, LAND + 0.09, 0.28);
      else if (photos[slot]) fx.creak(LAND + 0.05, 0.45);
    }
    if (m.what === "hold") tone({ f: 73, len: 1, type: "sine", gain: 0.12, attack: 0.5 });
    if (m.what === "verdict") {
      if (kind === "same") cue("ouch");
      else if (kind === "split" || kind === "lost") fx.trombone(0, 0.13);
      else if (kind === "clean") fx.fanfare(0, 0.09);
      else if (kind === "silent") cue("crickets");
      else fx.boing(0, 0.2);
    }
    if (m.what === "points" && Object.values(reading.points).some((p) => p > 0) && word) cue("score");
  }

  const beat = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => play(moments[i]),
    `${view.round}:${card.team}:${phase}`,
  );
  const past = moments.slice(0, showing ? beat : 0);
  const did = (what: Moment["what"], k?: number) => past.some((m) => m.what === what && (k === undefined || ("k" in m && m.k === k)));
  const landed = (slot: number) => did("land", order.indexOf(slot));
  const last = n - 1;
  const typed = did("typed");
  const held = did("hold");
  const out = did("land", last);
  const said = did("verdict");
  const asking = did("ask");
  const paid = did("points");
  const argued = !!kind && arguable(kind);
  const pointing = past.filter((m) => m.what === "point").length - 1;

  /* ---- what is heard while people read ---- */
  const inside = view.in.length;
  const heard = useRef(inside);
  useEffect(() => {
    if (inside > heard.current) for (let i = heard.current; i < inside; i++) pluck([57, 60, 62, 64, 67, 69, 72, 74, 76, 79][i] ?? 81, (i - heard.current) * 0.08, 0.26);
    heard.current = inside;
  }, [inside]);
  const unveil = useMemo(() => readTimes(n).map((at) => at - view.ran), [n, view.ran]);
  useBeats(table, phase === "read" ? unveil : [], () => fx.whoosh(0, 0.35, 0.14), `cloth:${view.round}:${card.team}:${phase}`);

  /* ---- frames ---- */
  const [loaded, setLoaded] = useState<readonly number[]>([]);
  const isLoaded = (i: number) => !photos[i]?.clip || loaded.includes(i);
  const wall = useRef<HTMLDivElement>(null);
  const slot = useRef<(HTMLDivElement | null)[]>([]);
  const hung = useRef<(HTMLDivElement | null)[]>([]);
  const cloth = useRef<(HTMLSpanElement | null)[]>([]);
  const plate = useRef<(HTMLDivElement | null)[]>([]);
  const letter = useRef<(HTMLSpanElement | null)[]>([]);
  const flickers = useMemo(() => (show ? photos.map((_, i) => flicker(show.reading, show.word, i)) : []), [show, photos]);

  const draw = useCallback(
    (t: number) => {
      const up = showing ? 99 : view.ran + t;
      if (wall.current) {
        // Closer and closer while people read; and a step back once everybody returns, so that their points have room.
        const back = showing && times && !argued ? 0.3 * easeInOut(ramp(t, times.verdict, times.verdict + 0.6)) : 0;
        wall.current.style.transform = back ? `translateY(${((-PIVOT * back) / 16).toFixed(3)}rem) scale(${(1 - back).toFixed(4)})` : calm ? "" : `scale(${1 + 0.03 * ramp(up, 1, 26)})`;
      }
      photos.forEach((photo, i) => {
        const el = slot.current[i];
        if (!el) return;
        let [x, y, s, o] = [xs[i], FRAME.top as number, 1, 1];
        const verdictSlot = show?.reading.verdict.slot;
        if (showing && times) {
          const ask = times.ask ?? Infinity;
          const near = ramp(t, ask, ask + 0.7);
          if (i === verdictSlot) {
            const lift = argued ? 0.04 * easeOut(ramp(t, times.verdict - HELD, times.verdict - HELD + 0.3)) : 0;
            s = 1 + lift + (argued ? 0.07 * easeOut(near) + 0.04 * ramp(t, ask, times.points) : 0);
            const k = calm ? (near > 0 ? 1 : 0) : easeInOut(near);
            x += (608 - x) * k;
            // It comes closer, but its plate stays above the letters. Then it makes room for the question.
            y += 50 * k - lift * (FRAME.h + 76) * (1 - k);
          } else o = 1 - 0.8 * near;
          const turned = t - times.flips[show!.reading.order.indexOf(i)];
          const p = plateAt(turned, flickers[i], show!.word[i], calm);
          const face = letter.current[i];
          if (face && face.textContent !== p.face) face.textContent = p.face;
          if (plate.current[i]) plate.current[i]!.style.transform = `scaleY(${p.open})`;
          if (hung.current[i] && photo) hung.current[i]!.style.transform = `rotate(${crookedAt(i) ? askew(turned - LAND, i, calm) : 0}deg)`;
        }
        el.style.transform = place(x, y, `scale(${s})`);
        el.style.opacity = String(o);
        const c = cloth.current[i];
        if (c) {
          const k = isLoaded(i) ? ramp(up, readTimes(n)[i], readTimes(n)[i] + (calm ? 0.4 : 0.5)) : 0;
          c.style.opacity = String(calm ? 1 - k : 1 - ramp(k, 0.72, 1));
          c.style.transform = calm ? "" : `translateY(${(k * k * 120).toFixed(1)}%) rotate(${(k * (i % 2 ? -9 : 9)).toFixed(1)}deg)`;
          c.style.visibility = k >= 1 ? "hidden" : "";
        }
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the two helpers only read what is listed here
    [showing, view.ran, calm, photos, xs, show, times, argued, flickers, n, loaded],
  );
  useFrames(table, draw);

  /* ---- people ---- */
  const camps = show && argued ? sides(show.reading, show.word, photos[show.reading.verdict.slot]?.by ?? null, makers) : null;
  const camp = (id: PlayerId): "left" | "right" | null => (camps?.left.includes(id) ? "left" : camps?.right.includes(id) ? "right" : null);
  /** Nobody at the thermostat? Whoever is done first has time to look at it. */
  const idler = makers.length < 2 && !showing && phase !== "lock" ? view.in[0] : undefined;
  const placeOf = (id: PlayerId, making: boolean): Place => {
    const i = (making ? makers : readers).indexOf(id);
    const seat = making ? makersAt(makers.length, n >= 4 || readers.length > 5)[i] : readersAt(readers.length, warm)[i];
    if (!showing) return id === idler ? admirer(seat.size) : seat;
    if (asking && camps) {
      const side = camp(id);
      if (!side) return outside(seat);
      const all = camps[side].filter((x) => !table.who(x).gone);
      return sideAt(all.length, side === "left" ? -1 : 1)[all.indexOf(id)] ?? outside(seat);
    }
    if (making) return seat;
    return said && !argued ? backAt(readers.length)[i] : outside(seat);
  };
  /** Whose turn it is to point at the photo: one from each side, over and over. */
  const pointer = (() => {
    if (!camps || pointing < 0 || paid) return null;
    const side = pointing % 2 ? camps.right : camps.left;
    return side.length ? side[Math.floor(pointing / 2) % side.length] : (camps.left[0] ?? null);
  })();
  const saw = (id: PlayerId): string => {
    if (!show) return "";
    const { slot: s } = show.reading.verdict;
    const word = show.reading.words[id];
    return word === undefined ? show.word[s] : word[s] === "." ? "?" : word[s];
  };
  const owner = show ? (photos[show.reading.verdict.slot]?.by ?? null) : null;
  const points = (id: PlayerId) => show?.reading.points[id] ?? 0;
  const moodOf = (id: PlayerId, making: boolean): Mood => {
    if (!showing) return view.in.includes(id) ? (id === idler ? "think" : "sly") : "think";
    if (paid) return points(id) > 0 ? (points(id) >= 5 * view.times ? "win" : "happy") : kind === "silent" && !making ? "asleep" : "sad";
    if (asking) return pointer === id ? "point" : id === owner ? "shock" : "deadpan";
    if (said) return kind === "clean" ? "win" : kind === "silent" ? (making ? "shock" : "asleep") : making ? (id === owner ? "shock" : "deadpan") : "deadpan";
    return kind === "clean" ? "happy" : "shock";
  };

  const crowd = [...makers.map((id) => ({ id, making: true })), ...readers.map((id) => ({ id, making: false }))];
  const headline = phase === "lock" ? LINES.handsOff : !showing ? (warm ? LINES.warmup : readLine(card.who.length)) : said ? show!.line : typed ? (warm ? null : `${listNames(card.who.map((id) => table.who(id).name))}. ${card.limit.replace(/\.$/, "")}.`) : LINES.handsOff;
  const agreed = !!show && show.reading.asked > 1 && show.reading.tallies.every((t) => t.length === 1 && t[0].letter !== null);

  return (
    <div className="party-scene">
      {headline && (
        <Headline key={headline} calm={calm}>
          {headline}
        </Headline>
      )}

      <div ref={wall} className="c-is-for-sofa-wall">
        {photos.map((photo, i) => {
          const verdictSlot = show?.reading.verdict.slot === i;
          const worth = show ? show.reading.worth[i] * view.times : 0;
          return (
            <div key={i} ref={(el) => void (slot.current[i] = el)} className="c-is-for-sofa-slot" style={{ zIndex: verdictSlot && said ? 20 : 5 }} data-testid={`frame-${i}`}>
              <Lamp w={FRAME.w} spread={(xs[1] - xs[0] - FRAME.w) / 2} />
              <div ref={(el) => void (hung.current[i] = el)} className="c-is-for-sofa-hung" style={{ width: `${FRAME.w / 16}rem`, left: `${-FRAME.w / 32}rem`, transformOrigin: i % 2 ? "94% 3%" : "6% 3%" }}>
                <Frame photo={photo} code={table.code} onLoad={() => setLoaded((was) => (was.includes(i) ? was : [...was, i]))} style={{ fontSize: `${FRAME.w / 16}rem` }}>
                  {photo && <Cloth ref={(el) => void (cloth.current[i] = el)} />}
                </Frame>
              </div>
              {showing && landed(i) && worth > 0 && !asking && !paid && !warm && (
                <span className="absolute whitespace-nowrap" style={{ left: "5.05rem", top: `${(FRAME.h + 25) / 16}rem` }}>
                  <Gain n={worth} size={2.3} />
                </span>
              )}
              {showing && (
                <div className="c-is-for-sofa-platebox" style={{ top: `${(FRAME.h + 12) / 16}rem` }}>
                  <div ref={(el) => void (plate.current[i] = el)} className="c-is-for-sofa-plate" data-testid={`plate-${i}`}>
                    <span ref={(el) => void (letter.current[i] = el)} />
                  </div>
                  {said && kind === "clean" && <span className="c-is-for-sofa-sold animate-pop" />}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!warm && !showing && <Caption names={listNames(card.who.map((id) => table.who(id).name))} limit={card.limit} />}

      {typed && !asking && !(said && !argued) && (
        <>
          {show!.reading.tallies.map((groups, i) => (
            <Letters key={i} table={table} groups={groups} x={xs[i]} width={(xs[1] - xs[0]) / 16 - 2.2} right={landed(i) ? show!.word[i] : null} lean={held && !out && i === order[last]} nod={agreed && !did("turn", 0)} last={i === order[last]} calm={calm} />
          ))}
        </>
      )}

      {crowd.map(({ id, making }, i) => {
        const { avatar } = table.who(id);
        const to = placeOf(id, making);
        const hush = making && !out;
        const side = camp(id);
        /** In a crowd of two rows the points would hide the faces behind. */
        const low = asking && !!side && !!camps && camps[side].length > 4;
        const flip = asking && !paid ? side === "right" : !showing && !making ? i % 2 === 1 && id !== idler : false;
        return (
          <Walker key={id} table={table} to={to} from={!showing && view.ran < 1 ? outside(to) : undefined} z={asking && to.y < 500 ? 28 : 30 + (making ? 6 : 0)}>
            {hush ? (
              <div className={cx(!calm && inside > 0 && !showing && "c-is-for-sofa-shake")} style={{ "--shake": `${Math.min(4, inside) * 0.006}em` } as React.CSSProperties}>
                <Hush index={avatar} wide={held} still={calm} />
              </div>
            ) : (
              <Guest index={avatar} mood={moodOf(id, making)} flip={flip} still={calm} />
            )}
            {pointer === id && (
              <span key={pointing} className="c-is-for-sofa-says">
                <Say size={2.6}>{saw(id)}</Say>
              </span>
            )}
            {paid && show && (
              <span className="c-is-for-sofa-gain" data-low={low ? "" : undefined}>
                {show.reading.first.includes(id) && <b className="animate-pop">First.</b>}
                <Gain n={points(id)} size={points(id) > 0 ? (low ? 2.3 : 3) : 2} />
              </span>
            )}
          </Walker>
        );
      })}

      {asking && !paid && show?.ask && (
        <div className="c-is-for-sofa-ask" data-testid="ask">
          <span className={calm ? "animate-fade" : "animate-pop"}>{show.ask}</span>
        </div>
      )}
    </div>
  );
}

/** From the top of the frames down to the point the wall is scaled around, see .c-is-for-sofa-wall. */
const PIVOT = 528 * 0.38 - FRAME.top;
/** How long before the verdict the last frame begins to come closer. */
const HELD = 1.7;

/** Whose photos these are and what the catch was: small, on the wall under them. */
function Caption({ names, limit }: { names: string; limit: string }) {
  const size = Math.max(1.4, Math.min(1.75, 55 / (ems(`${names}  ${limit}`) * 1.02)));
  return (
    <p className="c-is-for-sofa-caption" style={{ fontSize: `${size}rem` }}>
      <b>{names}</b>
      <span>{limit}</span>
    </p>
  );
}

/** What people read in one frame: a letter and whoever saw it, the largest group on top. */
function Letters({ table, groups, x, width, right, lean, nod, last, calm }: { table: TableView; groups: Tally[]; x: number; /** Room for them, in rem. */ width: number; right: string | null; lean: boolean; nod: boolean; last: boolean; calm: boolean }) {
  const count = groups.length;
  const across = count >= 4 ? 2 : 1;
  const down = Math.ceil(count / across);
  /** Height of one group in rem; there are 7 for all of them. */
  const most = Math.max(1, ...groups.map((g) => g.who.length));
  // A crowd that agrees stands in two rows.
  const rows = most > 4 && across === 1 && down <= 2 ? 2 : 1;
  const high = Math.min(rows > 1 ? 4 : 3.4, 6.9 / Math.max(1, down));
  const face = high * (rows > 1 ? 0.52 : 0.92);
  // The faces overlap as much as they have to.
  const room = width / across - high * 1.05;
  const step = Math.min(face * 0.98, (room - face) / Math.max(1, Math.ceil(most / rows) - 1));
  return (
    <div className="c-is-for-sofa-letters" data-lean={lean ? "" : undefined} style={{ transform: place(x, 424), gridTemplateColumns: `repeat(${across}, auto)` }}>
      {groups.map((g, i) => {
        const good = right !== null && g.letter === right;
        const bad = right !== null && !good;
        return (
          <span key={g.letter ?? "none"} className={cx("c-is-for-sofa-group", nod && !calm && "c-is-for-sofa-nod")} data-good={good ? "" : undefined} data-bad={bad ? "" : undefined} style={{ fontSize: `${high}rem`, "--i": i } as React.CSSProperties}>
            <span className="c-is-for-sofa-letter">{g.letter ?? <i />}</span>
            <span className="grid" style={{ gridTemplateColumns: `repeat(${Math.ceil(g.who.length / rows)}, ${step}rem)`, paddingRight: `${face - step}rem` }}>
              {g.who.map((id) => (
                <Avatar key={id} index={table.who(id).avatar} mood={good ? "happy" : bad ? (last ? "shock" : "sad") : "idle"} className="c-is-for-sofa-face" style={{ fontSize: `${face / 1.8}rem` }} />
              ))}
            </span>
          </span>
        );
      })}
    </div>
  );
}
