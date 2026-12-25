"use client";

/**
 * One team's photos on the wall: covered, unveiled, read by everybody else,
 * and then turned over plate by plate. The show is played from the stored
 * result with the times from showTimes(); a TV that is switched on in the
 * middle starts in the right place.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { Avatar, cue, cx, listNames, type Mood } from "@/hub/kit";
import { easeInOut, easeOut, fx, Gain, lerp, marimba, place, pluck, ramp, Say, tone, useBeats, useFrames } from "@/party";
import { arguable, readTimes, type Tally } from "./engine";
import { LINES, ON_THREE, readLine, ruleLine, wasLine } from "./lines";
import { Guest, Hush, Stare, Walker } from "./people";
import type { View } from "./rules";
import { admirer, askew, backAt, DROP, flicker, FORWARD, FRAME, framesAt, LAND, lastPlate, makersAt, momentsOf, outside, plateAt, readersAt, readingAt, sideAt, sides, timesOf, type Moment, type Place } from "./stage";
import { Headline } from "./words";
import { Cloth, Frame, Lamp } from "./world";

/** The notes of a row of plates turning over, the last one on top. */
const NOTES = [55, 57, 59, 62];
/** Seconds from the start of a reading until the photographers have their hands up, and until the headline names their rule. */
const HUSH_AT = 0.8;
const RULE_AT = 5;

export function Reading({ view, table }: TvProps<View>) {
  const { phase, show } = view;
  const card = view.card!;
  const { photos } = card;
  const calm = table.calm;
  const warm = card.team < 0;
  const showing = phase === "show" && !!show;
  const n = photos.length;
  const last = n - 1;
  const makers = card.who.filter((id) => !table.who(id).gone);
  const readers = table.seats.filter((s) => !s.gone && !card.who.includes(s.id)).map((s) => s.id);
  const step = `${view.round}:${card.team}:${phase}`;

  /* ---- the show, moment by moment ---- */
  const times = useMemo(() => (show ? timesOf(show) : null), [show]);
  const counts = show?.ask === LINES.onThree;
  const moments = useMemo<Moment[]>(() => (times ? momentsOf(times, counts) : []), [times, counts]);
  const kind = show?.reading.verdict.kind;
  const argued = !!kind && arguable(kind);
  const order = show?.reading.order ?? [];
  const crookedAt = (slot: number) => show!.reading.tallies[slot].some((t) => t.letter !== show!.word[slot]);
  function play(m: Moment) {
    if (!show) return;
    const { reading } = show;
    const typedAny = Object.keys(reading.words).length > 0;
    if (m.what === "typed") fx.pop(0, 0.2);
    if (m.what === "turn") {
      fx.tick(0);
      fx.tick(LAND / 3);
      fx.tick((LAND * 2) / 3);
      const slot = reading.order[m.k];
      const note = NOTES[m.k + NOTES.length - n];
      marimba(note, LAND, 0.4);
      if (!typedAny) return;
      if (!crookedAt(slot)) marimba(note + 4, LAND + 0.09, 0.28);
      else if (photos[slot] && m.k < last) fx.creak(LAND + DROP, 0.45);
    }
    if (m.what === "hold") tone({ f: 146, to: 155, len: 1.4, type: "triangle", gain: 0.16, attack: 0.4 });
    if (m.what === "drop" && typedAny && crookedAt(reading.order[last]) && photos[reading.order[last]]) fx.creak(0, 0.5, 0.2);
    if (m.what === "verdict") {
      if (kind === "same") cue("ouch");
      else if (kind === "split" || kind === "lost") fx.trombone(0, 0.13);
      else if (kind === "clean") fx.fanfare(0, 0.09);
      else if (kind === "silent") cue("crickets");
      else fx.boing(0, 0.2);
    }
    if (m.what === "count") pluck([57, 60, 64][m.k], 0, 0.34);
    if (m.what === "points" && Object.values(reading.points).some((p) => p > 0)) cue("score");
  }

  const beat = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => play(moments[i]),
    step,
  );
  const past = moments.slice(0, showing ? beat : 0);
  const did = (what: Moment["what"], k?: number) => past.some((m) => m.what === what && (k === undefined || ("k" in m && m.k === k)));
  const typed = did("typed");
  const held = did("hold");
  const out = did("land", last);
  const down = did("hands");
  const said = did("verdict");
  const asking = did("ask");
  const paid = did("points");
  const pointing = past.filter((m) => m.what === "point").length - 1;
  const counted = past.filter((m) => m.what === "count").length;
  /** On three, both camps at once. */
  const chorus = counted === ON_THREE.length && !paid;
  /** The letters under a frame get their colors with its plate. Under the last one only when it gives way. */
  const settled = (slot: number) => (order.indexOf(slot) === last ? did("drop") : did("land", order.indexOf(slot)));

  /* ---- what is heard while people read ---- */
  const inside = view.in.length;
  const heard = useRef(inside);
  useEffect(() => {
    if (inside > heard.current) for (let i = heard.current; i < inside; i++) pluck([57, 60, 62, 64, 67, 69, 72, 74, 76, 79][i] ?? 81, (i - heard.current) * 0.08, 0.26);
    heard.current = inside;
  }, [inside]);
  const reading = phase === "read";
  const unveil = useMemo(() => readTimes(n, warm).map((at) => at - view.ran), [n, warm, view.ran]);
  useBeats(table, reading ? unveil : [], () => fx.whoosh(0, 0.35, 0.14), `cloth:${step}`);
  const opening = useBeats(table, reading ? [HUSH_AT - view.ran, RULE_AT - view.ran] : [], undefined, `opening:${step}`);

  /* ---- frames ---- */
  const [loaded, setLoaded] = useState<readonly number[]>([]);
  const isLoaded = (i: number) => !photos[i]?.clip || loaded.includes(i);
  const xs = useMemo(() => framesAt(n), [n]);
  const wide = useMemo(() => readingAt(n, warm), [n, warm]);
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
      const ask = times?.ask ?? Infinity;
      const returns = times && !argued ? times.verdict : Infinity;
      /** In calm mode nothing travels: the wall fades out, everything is somewhere else, and it fades in again. */
      const move = (from: number, seconds: number, ease = easeInOut) => (calm ? (t >= from + CUT ? 1 : 0) : ease(ramp(t, from, from + seconds)));
      /** From the large photos people read to the ones that leave room for plates and letters. */
      const small = showing ? move(0, 0.5) : 0;
      const near = showing ? move(ask, 0.7) : 0;
      if (wall.current) {
        // A little closer all the time while people read; and a step back once everybody returns, so that their points have room.
        const back = showing ? 0.3 * move(returns, 0.6) : 0;
        wall.current.style.transform = back ? `translateY(${((-PIVOT * back) / 16).toFixed(3)}rem) scale(${(1 - back).toFixed(4)})` : calm || showing ? "" : `scale(${1 + 0.015 * ramp(up, 1, 26)})`;
        if (calm) wall.current.style.opacity = String(showing ? Math.min(...[0, ask, returns].map((at) => ramp(Math.abs(t - at - CUT), 0, CUT))) : 1);
      }
      const around = times && lastPlate(times);
      const breath = around ? ramp(t, around.hold, around.hold + 0.3) : 0;
      const lit = around && !argued ? ramp(t, around.hands, around.hands + 0.4) : 0;
      photos.forEach((photo, i) => {
        const el = slot.current[i];
        if (!el) return;
        let [x, y, s, o] = [lerp(wide.xs[i], xs[i], small), lerp(wide.top, FRAME.top, small), lerp(wide.k, 1, small), 1];
        if (showing && times && around) {
          if (i === show!.reading.verdict.slot) {
            // Before its plate turns it comes a little closer. Its plate stays above the letters.
            const lift = calm ? 0 : 0.04 * easeOut(breath) * (1 - lit);
            s = lerp(s + lift, FORWARD.k, near) + (calm || !argued ? 0 : FORWARD.creep * ramp(t, ask + 0.7, times.points));
            x = lerp(x, FORWARD.x, near);
            y = lerp(y - lift * (FRAME.h + 76), FORWARD.y, near);
          } else o = (1 - 0.65 * breath * (1 - lit)) * (1 - near);
          const k = show!.reading.order.indexOf(i);
          const turned = t - times.flips[k];
          const p = plateAt(turned, flickers[i], show!.word[i], calm);
          const face = letter.current[i];
          if (face && face.textContent !== p.face) face.textContent = p.face;
          if (plate.current[i]) plate.current[i]!.style.transform = `scaleY(${p.open})`;
          const dropped = k === last ? t - around.drop : turned - LAND - DROP;
          if (hung.current[i] && photo) hung.current[i]!.style.transform = `rotate(${crookedAt(i) ? askew(dropped, i, calm) : 0}deg)`;
        }
        el.style.transform = place(x, y, `scale(${s.toFixed(4)})`);
        el.style.opacity = o.toFixed(3);
        const c = cloth.current[i];
        if (c) {
          const at = readTimes(n, warm)[i];
          const k = isLoaded(i) ? ramp(up, at, at + (calm ? 0.4 : 0.5)) : 0;
          c.style.opacity = String(calm ? 1 - k : 1 - ramp(k, 0.72, 1));
          c.style.transform = calm ? "" : `translateY(${(k * k * 120).toFixed(1)}%) rotate(${(k * (i % 2 ? -9 : 9)).toFixed(1)}deg)`;
          c.style.visibility = k >= 1 ? "hidden" : "";
        }
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the two helpers only read what is listed here
    [showing, view.ran, calm, photos, xs, wide, warm, show, times, argued, flickers, n, loaded],
  );
  useFrames(table, draw);

  /* ---- people ---- */
  const star = show?.reading.verdict.slot ?? 0;
  const owner = show ? (photos[star]?.by ?? null) : null;
  const camps = show && argued ? sides(show.reading, show.word, owner, makers) : null;
  const camp = (id: PlayerId): "left" | "right" | null => (camps?.left.includes(id) ? "left" : camps?.right.includes(id) ? "right" : null);
  /** Nobody at the thermostat? Whoever is done first has time to look at it. */
  const idler = makers.length < 2 && !showing && phase !== "lock" ? view.in[0] : undefined;
  const seatOf = (id: PlayerId, making: boolean): Place => (making ? makersAt(makers.length, n)[makers.indexOf(id)] : readersAt(readers.length, n, warm)[readers.indexOf(id)]);
  const placeOf = (id: PlayerId, making: boolean): { to: Place; /** Is suddenly over there, instead of walking through the picture. */ fade?: boolean } => {
    const seat = seatOf(id, making);
    if (!showing) return { to: id === idler ? admirer(seat.size) : seat };
    const side = camp(id);
    const across = !!side && (side === "left") !== seat.x < 608;
    if (asking && camps) {
      const all = side ? camps[side].filter((x) => !table.who(x).gone) : [];
      return { to: sideAt(all.length, side === "left" ? -1 : 1)[all.indexOf(id)] ?? outside(seat), fade: making && across };
    }
    if (making) return { to: seat };
    if (said && !argued) return { to: backAt(readers.length)[readers.indexOf(id)] };
    // While nobody can see them, the readers change sides behind the wall. Before the last letter that would give something away.
    return out && across ? { to: outside({ ...seat, x: 1216 - seat.x }), fade: true } : { to: outside(seat) };
  };
  /** Whose turn it is to point at the photo: one from each side, over and over. */
  const pointer = (() => {
    if (!camps || pointing < 0 || paid) return null;
    const side = pointing % 2 ? camps.right : camps.left;
    return side.length ? side[Math.floor(pointing / 2) % side.length] : (camps.left[0] ?? null);
  })();
  const saw = (id: PlayerId): string => {
    if (!show) return "";
    const word = show.reading.words[id];
    return word === undefined ? show.word[star] : word[star] === "." ? "?" : word[star];
  };
  const points = (id: PlayerId) => show?.reading.points[id] ?? 0;
  const best = Math.max(1, ...Object.values(show?.reading.points ?? {}));
  /** Has nothing to celebrate, whatever they earned: hung the photo that nobody read, or fell for it. */
  const stung = (id: PlayerId) => argued && (id === owner ? show!.reading.worth[star] === 0 : show!.reading.words[id] !== undefined && saw(id) !== show!.word[star]);
  const moodOf = (id: PlayerId, making: boolean): Mood => {
    if (!showing) return view.in.includes(id) && id !== idler ? "sly" : "think";
    // Not a face before the last letter is there. The room reads those too.
    if (!out) return "think";
    if (paid) return stung(id) ? "deadpan" : points(id) === best ? "win" : points(id) > 0 ? (argued ? "idle" : "happy") : kind === "silent" && !making ? "asleep" : "sad";
    if (asking) return pointer === id || (chorus && camp(id)) ? "point" : id === owner ? "shock" : "deadpan";
    if (said) return kind === "clean" ? "win" : kind === "silent" ? (making ? "shock" : "asleep") : making && id === owner ? "shock" : "deadpan";
    return kind === "clean" ? "happy" : "shock";
  };
  /** The moment the game is for: their partner's couch was a C, and they turn round to them, slowly. */
  const stares = (id: PlayerId) => down && !asking && argued && owner !== null && id !== owner && makers.includes(owner);

  const crowd = [...makers.map((id) => ({ id, making: true })), ...readers.map((id) => ({ id, making: false }))];
  const agreed = !!show && show.reading.asked > 1 && show.reading.tallies.every((t) => t.length === 1 && t[0].letter !== null);

  /* ---- one line at a time ---- */
  const rule = warm ? null : ruleLine(listNames(card.who.map((id) => table.who(id).name)), card.limit);
  const question = asking && !paid ? (ON_THREE[counted - 1] ?? show!.ask) : null;
  const headline = (): string | null => {
    if (phase === "lock") return LINES.handsOff;
    if (!showing) return warm ? LINES.warmup : opening > 1 ? rule : readLine(Math.max(1, makers.length));
    if (paid && !show!.line.includes(show!.word)) return wasLine(show!.word);
    if (said) return question ?? show!.line;
    return held ? null : typed ? (rule ?? LINES.typed) : LINES.handsOff;
  };
  const line = headline();

  return (
    <div className="party-scene">
      {line && (
        <Headline key={line} calm={calm} loud={!!question}>
          {line}
        </Headline>
      )}

      <div ref={wall} className="c-is-for-sofa-wall">
        {photos.map((photo, i) => (
          <div key={i} ref={(el) => void (slot.current[i] = el)} className="c-is-for-sofa-slot" style={{ zIndex: star === i && held ? 20 : 5 }} data-testid={`frame-${i}`}>
            <Lamp w={FRAME.w} spread={(xs[1] - xs[0] - FRAME.w) / 2} />
            <div ref={(el) => void (hung.current[i] = el)} className="c-is-for-sofa-hung" style={{ width: `${FRAME.w / 16}rem`, left: `${-FRAME.w / 32}rem`, transformOrigin: i % 2 ? "94% 3%" : "6% 3%" }}>
              <Frame photo={photo} code={table.code} onLoad={() => setLoaded((was) => (was.includes(i) ? was : [...was, i]))} style={{ fontSize: `${FRAME.w / 16}rem` }}>
                {photo && <Cloth ref={(el) => void (cloth.current[i] = el)} />}
              </Frame>
            </div>
            {showing && (
              <div className={cx("c-is-for-sofa-platebox", !typed && "opacity-0")} style={{ top: `${(FRAME.h + 12) / 16}rem` }}>
                <div ref={(el) => void (plate.current[i] = el)} className="c-is-for-sofa-plate" data-testid={`plate-${i}`}>
                  <span ref={(el) => void (letter.current[i] = el)} />
                </div>
                {said && kind === "clean" && <span className="c-is-for-sofa-sold animate-pop" />}
              </div>
            )}
          </div>
        ))}
      </div>

      {typed && !asking && !(said && !argued) && (
        <>
          {show!.reading.tallies.map((groups, i) => (
            <Letters key={i} table={table} groups={groups} x={xs[i]} width={(xs[1] - xs[0]) / 16 - 2.2} right={settled(i) ? show!.word[i] : null} lean={held && !out && i === star} dim={held && i !== star && !(down && !argued)} nod={agreed && !did("turn", 0)} last={i === star} calm={calm} />
          ))}
        </>
      )}

      {crowd.map(({ id, making }, i) => {
        const { avatar } = table.who(id);
        const { to, fade } = placeOf(id, making);
        const hush = making && !down && (opening > 0 || !reading);
        const side = camp(id);
        const beside = side ? camps![side].length : 0;
        /** More than four stand in two rows. Points above the heads in front would hide the faces behind. */
        const crowded = asking && beside > 4;
        const behind = asking && to.y < 500;
        const flip = asking && !paid ? side === "right" : !showing && !making ? i % 2 === 1 && id !== idler : false;
        return (
          <Walker key={id} table={table} to={to} fade={fade} from={!showing && view.ran < 1 ? outside(to) : undefined} z={behind ? 28 : 30 + (making ? 6 : 0)}>
            {hush ? (
              <div className={cx(!calm && inside > 0 && !showing && "c-is-for-sofa-shake")} style={{ "--shake": `${Math.min(4, inside) * 0.006}em` } as CSSProperties}>
                <Hush index={avatar} wide={held} still={calm} />
              </div>
            ) : making && stares(id) ? (
              <Stare index={avatar} side={seatOf(owner!, true).x < to.x ? "l" : "r"} calm={calm} />
            ) : (
              <Guest index={avatar} mood={making && !showing ? "deadpan" : moodOf(id, making)} flip={flip} still={calm} />
            )}
            {(pointer === id || (chorus && side)) && (
              <span key={pointing} className="c-is-for-sofa-says">
                {/* When they all speak at once, there has to be room for every bubble. */}
                <Say size={!chorus || beside < 4 ? 2.6 : beside < 5 ? 2.2 : 1.7}>{saw(id)}</Say>
              </span>
            )}
            {paid && show && (
              <span className="c-is-for-sofa-gain" data-low={crowded && !behind ? "" : undefined}>
                {show.reading.first.includes(id) && <b className="animate-pop">First.</b>}
                <Gain n={points(id)} size={points(id) > 0 ? (crowded ? 2.3 : 3) : 2} />
              </span>
            )}
          </Walker>
        );
      })}
    </div>
  );
}

/** From the top of the frames down to the point the wall is scaled around, see .c-is-for-sofa-wall. */
const PIVOT = 528 * 0.38 - FRAME.top;
/** Calm mode: half of the time it takes from one still picture to the next. */
const CUT = 0.22;

/** What people read in one frame: a letter and whoever saw it, the largest group on top. */
function Letters({ table, groups, x, width, right, lean, dim, nod, last, calm }: { table: TableView; groups: Tally[]; x: number; /** Room for them, in rem. */ width: number; right: string | null; lean: boolean; /** Not about this one. */ dim: boolean; nod: boolean; last: boolean; calm: boolean }) {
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
    <div className="c-is-for-sofa-letters" data-lean={lean ? "" : undefined} data-dim={dim ? "" : undefined} style={{ transform: place(x, 424), gridTemplateColumns: `repeat(${across}, auto)` }}>
      {groups.map((g, i) => {
        const good = right !== null && g.letter === right;
        const bad = right !== null && !good;
        return (
          <span key={g.letter ?? "none"} className={cx("c-is-for-sofa-group", nod && !calm && "c-is-for-sofa-nod")} data-good={good ? "" : undefined} data-bad={bad ? "" : undefined} style={{ fontSize: `${high}rem`, "--i": i } as CSSProperties}>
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
