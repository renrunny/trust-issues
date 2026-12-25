"use client";

/** Sixty seconds of shouting, the bows, and the dictionary that is left at the end of the night. */

import { useEffect, useRef } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx, ems, type Mood } from "@/hub/kit";
import { bell, Board, CountUp, fx, Line, tuba, useFrames, useMusic, useT } from "@/party";
import { present } from "@/party/rules";
import { facing } from "./blobs";
import { FINAL_CALL, FINAL_MATCH, FOUND_SECONDS, HELD_SECONDS, LAST_SPARE, tallyTimes } from "./engine";
import { applause } from "./news";
import { People, type Standing } from "./People";
import type { View } from "./rules";
import { move, put, useMoments, useNews } from "./scene";
import { bow, FEW, floor, line, W } from "./stage";
import { byWhom, finalLine, shouted } from "./told";
import { Beam, Bench, Brass, Creature, Landing, Ledge, Picture, Pool, tall } from "./world";

/** The last seconds, in which everything gets louder. */
const HURRY = 10;
/** The name is up for so long, and then what somebody was holding instead, for the rest of it. */
const APPLAUSE = [FOUND_SECONDS, HELD_SECONDS] as const;
/** Every find rings one step higher. */
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26];

/** Learning the names, and then the minute itself. */
export function Final({ view, table }: { view: View; table: TableView }) {
  const { phase, cast, final } = view;
  const { calm } = table;
  const nameOf = (id: PlayerId) => table.who(id).name;
  const on = phase === "final" && !!final;
  const spent = final?.spent ?? 0;
  const seconds = final?.seconds ?? 60;
  const latest = on ? final.done.at(-1) : undefined;
  const finds = final?.done.filter((d) => d.found).length ?? 0;

  /* ---- what has just happened ---- */
  const news = useNews(on ? final.done.length : 0, APPLAUSE, () => {
    if (!latest) return;
    if (!latest.found) return fx.fall(0, 0.4, 0.12);
    bell(72 + (SCALE[finds - 1] ?? 24), 0, 0.32);
    if (latest.without) tuba(36, 0.35, 0.4);
  });
  const { found, away, caught } = applause(latest, news);
  useMoments(table, phase === "ready" ? BEATS : [], phase, () => fx.drum(0, 0.32));

  const last = final?.last ?? null;
  const trouble = !view.closing && (last?.why === "wrong" || (!last && !!final?.clash));
  useEffect(() => {
    if (trouble) fx.boing(0, 0.13);
  }, [trouble]);
  useEffect(() => {
    if (view.closing) {
      fx.drum(0, 0.6);
      fx.drum(0.22, 0.6);
    }
  }, [view.closing]);

  /* ---- the clock ---- */
  const bar = useRef<HTMLDivElement>(null);
  const digits = useRef<HTMLSpanElement>(null);
  const ring = useRef<SVGSVGElement>(null);
  const theirs = (table.clock?.total ?? 0) / 1000 - LAST_SPARE;
  const closing = view.closing;
  const draw = (t: number) => {
    const left = closing ? 0 : Math.max(0, seconds - spent - t);
    if (bar.current) bar.current.style.transform = `scaleX(${(on ? left / seconds : 1).toFixed(4)})`;
    const text = String(Math.ceil(on ? left : seconds));
    if (digits.current && digits.current.textContent !== text) digits.current.textContent = text;
    // An empty ring would only be a dark dot.
    const share = closing ? 0 : 1 - t / Math.max(0.1, theirs);
    put(ring.current, "visibility", share > 0.03 ? "visible" : "hidden");
    ring.current?.style.setProperty("--left", Math.max(0, share).toFixed(3));
  };
  useFrames(table, draw);
  const elapsed = useT(table, 2, on) + spent;
  const hurry = on && elapsed > seconds - HURRY;
  useMusic(table, on && !closing ? "kitchen" : null, hurry ? "tense" : "easy");

  /* ---- people, along the bottom ---- */
  const ids = present(table.seats);
  const many = ids.length > FEW;
  const places = floor(ids.length);
  const where = (id: PlayerId) => places[ids.indexOf(id)]?.who.x ?? W / 2;
  const chatter = Math.round(useT(table, 0.5, on && !calm) * 0.5);
  const all = ids.map((id, i): Standing => {
    const s = table.who(id);
    const { who, tag } = places[i];
    const towards = last && last.id !== id ? where(last.id) < who.x : false;
    const calling = on && !last && final.caller === id;
    const mood = ((): Mood => {
      if (!s.connected) return "asleep";
      if (!on) return i % 2 ? "think" : "happy";
      if (found) return found.without?.id === id ? "shock" : "win";
      if (caught?.id === id) return "sad";
      if (last) return last.id === id ? "shock" : "point";
      if (calling) return "wave";
      if (view.in.includes(id)) return "happy";
      return (["think", "point", "idle"] as const)[(i + chatter) % 3];
    })();
    const won = final?.won[id] ?? 0;
    return {
      id,
      spot: calling || last?.id === id ? { ...who, k: who.k * (many ? 1.06 : 1.12) } : who,
      z: (last?.id === id || caught?.id === id ? 34 : 30) + (i % 2),
      mood,
      flip: last ? towards : mood === "point" && i >= ids.length / 2,
      tag: many && caught?.id === id ? undefined : tag,
      // What they win in here, and not what they have: nobody's points are gone.
      gain: true,
      score: won > 0 ? <CountUp key={won} from={Math.max(0, won - FINAL_MATCH - (latest?.caller === id ? FINAL_CALL : 0))} to={won} seconds={0.5} calm={calm} /> : undefined,
      scoreWidth: on ? Math.max(3, String(won).length + 1) : 0,
      extra:
        caught?.id === id ? (
          // Whatever they were holding, right next to them. In a crowd that is somebody else's place, so there they hold it in front of them, over their name. The line above says who it is.
          <div className={cx("sad-caught", !calm && "sad-caught-drop")} style={{ transform: many ? `translateY(2.1rem) scale(${0.62 * who.k})` : `translateX(${((who.x > W * 0.6 ? -1 : 1) * who.k * 132) / 16}rem) scale(${0.68 * who.k})` }}>
            <div className="sad-frame">
              <Picture blob={caught.blob} light={many ? "none" : "coral"} bare={!caught.blob} />
            </div>
          </div>
        ) : last?.id === id ? (
          <svg ref={ring} viewBox="0 0 64 64" className="sad-ring" style={{ transform: `translate(${(who.x > W - 160 ? -70 * who.k - (many ? 48 : 64) : 70 * who.k) / 16}rem, ${(-132 * who.k - 32) / 16}rem) scale(${many ? 0.75 : 1})` }} aria-hidden>
            <circle cx="32" cy="32" r="24" fill="#0c0a1dcc" />
            <circle cx="32" cy="32" r="24" fill="none" stroke={last.why === "wrong" ? "var(--color-coral)" : "var(--color-gold)"} strokeWidth="11" pathLength="1" transform="rotate(-90 32 32)" />
          </svg>
        ) : undefined,
    };
  });

  /* ---- the names on the wall ---- */
  const cells = line(cast.length);
  /** Even the tallest one stays below the words. */
  const tallest = Math.max(...cast.map((c) => tall(c.blob, 1, true)));
  const said = on ? finalLine(view, nameOf) : null;
  const words = caught && !found && !last && !view.closing ? { line: `${nameOf(caught.id)} had ${caught.blob ? "this" : "nothing"}.`, bad: true } : away && !last && !view.closing ? { line: "Put away.", bad: false } : said;
  /** What was shouted. Once somebody has left, the others may agree on a lookalike, and those have no name. */
  const shout = found && (cast.find((c) => c.blob === found.blob)?.name ?? "That's the one");
  const spotlight = on ? (last?.id ?? final.caller) : null;

  return (
    <>
      <div className="sad-dim" style={{ zIndex: 5, opacity: on ? 0 : 0.2 }} />
      <div className="party-at" style={{ zIndex: 4 }}>
        <Ledge />
      </div>
      {spotlight && ids.includes(spotlight) && (
        <div className="party-at sad-glide" style={{ zIndex: 8, transform: move(where(spotlight), 592) }}>
          <Pool wide={Math.min(118, W / ids.length / 1.7)} bad={last?.why === "wrong"} />
        </div>
      )}
      <div className="sad-clock" data-hurry={hurry ? "" : undefined} style={{ zIndex: 20, opacity: on ? 1 : 0 }}>
        <div className="sad-clock-track">
          <div ref={bar} className="sad-clock-bar" />
        </div>
        <span ref={digits} className="tabular">
          {seconds}
        </span>
      </div>
      {cast.map((c, i) => {
        const { x, w } = cells[i];
        const hot = found?.blob === c.blob;
        const turned = away?.blob === c.blob;
        const k = Math.min(0.9, (w - 34) / 226);
        return (
          <div key={c.blob} className="party-at" style={{ zIndex: hot ? 26 : 22, transform: move(x, phase === "ready" ? 374 : 266) }}>
            {phase === "ready" ? (
              <div className={calm ? undefined : "sad-march"} style={{ animationDelay: `${-i * 0.5}s` }}>
                <Creature id={c.blob} unit={Math.min(1.75, (w - 30) / 110, 254 / tallest)} legs walking={!calm} />
              </div>
            ) : (
              // The one that was found steps forward, clear of the clock above it.
              <div className={cx("sad-jump", calm && "sad-still")} style={{ transform: hot ? `translateY(1.9rem) scale(${k * 1.12})` : `scale(${k}) ${turned ? "scaleX(0.04)" : ""}` }}>
                <div className="sad-frame">
                  <Picture blob={c.blob} light={hot ? "mint" : "day"} />
                </div>
              </div>
            )}
            <div className="sad-plate" style={{ top: phase === "ready" ? "1.6rem" : "1.5rem", opacity: hot ? 0 : 1 }}>
              <Brass width={w - 10} size={2.3} style={{ minHeight: "3.8rem" }}>
                {c.name}
              </Brass>
            </div>
          </div>
        );
      })}
      <People table={table} all={all} tagSize={many ? 1.4 : 1.7} />
      {shout ? (
        <div className="sad-found" style={{ zIndex: 84 }}>
          <span key={final!.at} className={calm ? undefined : "sad-shout"} style={{ fontSize: `${Math.min(6.4, 66 / shout.length)}rem` }}>
            {shout}
          </span>
        </div>
      ) : (
        words && (
          <div className="sad-call" style={{ zIndex: 82 }}>
            <Line key={words.line} size={2.4} tone={words.bad ? "coral" : undefined}>
              {words.line}
            </Line>
          </div>
        )
      )}
      {phase === "ready" && (
        <div className="sad-line" style={{ zIndex: 82, gap: "0.6rem" }}>
          <Line size={2.4}>Sixty seconds. Tonight&apos;s names only. Shout.</Line>
          <p className="sad-small">Ask before you tap. Once you tap, you&apos;re stuck with it for three seconds.</p>
        </div>
      )}
    </>
  );
}

/** Learning the names has a drum, once a second. */
const BEATS = Array.from({ length: 7 }, (_, i) => ({ at: i, name: `beat:${i}` }));

/** Where the cast stands for that. */
const BOARDS = 302;

/** The cast takes its bow, one after the other. Then what the minute was worth. */
export function Curtain({ view, table }: { view: View; table: TableView }) {
  const { cast } = view;
  const { calm } = table;
  const times = tallyTimes(cast.length);
  const past = useMoments(
    table,
    [...times.bows.map((at, i) => ({ at, name: `bow:${i}` })), { at: times.points, name: "points" }],
    table.step,
    (what) => {
      if (what === "points") fx.fanfare(0, 0.18);
      else fx.pop(0.05, 0.28);
    },
  );
  useMusic(table, null);
  const bodies = useRef<Record<string, HTMLDivElement | null>>({});
  useFrames(table, (t) => {
    cast.forEach(({ blob }, i) => put(bodies.current[blob], "transform", calm ? "none" : `rotate(${(facing(blob) * bow(t - times.bows[i], 30)).toFixed(2)}deg)`));
  });
  const paid = past("points");
  const ids = present(table.seats);
  const cells = line(cast.length);
  const tallest = Math.max(...cast.map((c) => tall(c.blob, 1, true)));
  /** With few people there is room for the whole company above the points. */
  const both = ids.length <= 4;
  const places = floor(ids.length);
  const all = ids.map((id, i): Standing => ({ id, spot: places[i].who, z: 30 + (i % 2), mood: table.who(id).connected ? (i % 2 ? "happy" : "win") : "asleep", tag: places[i].tag }));
  return (
    <>
      <div className="party-at" style={{ zIndex: 4 }}>
        <Ledge />
      </div>
      <div className="sad-dim" style={{ zIndex: 5, opacity: 0.35 }} />
      {/* They leave while the points come in, so that the wall is never empty. */}
      <div className="sad-leave" data-gone={paid && !both ? "" : undefined} style={{ zIndex: 10 }}>
        <div className="party-at">
          <Landing y={BOARDS} />
        </div>
        {cast.map((c, i) => (
          <div key={c.blob} className="party-at" style={{ zIndex: 20 + i, transform: move(cells[i].x, BOARDS) }}>
            {past(`bow:${i}`) && (
              <div style={{ transform: move(0, -BOARDS) }}>
                <Beam x={0} to={BOARDS} wide={Math.min(126, cells[i].w / 2 - 4)} warm />
              </div>
            )}
            <div ref={(el) => void (bodies.current[c.blob] = el)} className="sad-origin">
              <Creature id={c.blob} unit={Math.min(1.9, (cells[i].w - 20) / 110, 282 / tallest)} legs />
            </div>
          </div>
        ))}
      </div>
      <div className="sad-leave" data-gone={paid ? "" : undefined} style={{ zIndex: 30 }}>
        <People table={table} all={all} tagSize={ids.length > FEW ? 1.4 : 1.7} />
      </div>
      {paid && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ zIndex: 60, top: both ? "19rem" : 0, transform: both ? "scale(0.92)" : undefined }}>
          <Board table={table} scores={view.scores} gained={view.final?.won} />
        </div>
      )}
    </>
  );
}

/** What is left of the evening: a dictionary of words that mean something to nobody else on earth. */
export function Dictionary({ view, table }: { view: View; table: TableView }) {
  const { cast, scores } = view;
  const nameOf = (id: PlayerId) => table.who(id).name;
  const done = view.final?.done ?? [];
  const times = cast.map((c) => done.filter((d) => d.found && d.blob === c.blob).length);
  const most = Math.max(0, ...times);
  const favourite = most > 0 && times.filter((n) => n === most).length === 1 ? times.indexOf(most) : -1;
  const best = Math.max(0, ...Object.values(scores));
  // Whoever won gets the bench, also if they have gone to bed since: the hub's bar below has their name in it.
  const winners = best > 0 ? table.seats.filter((s) => scores[s.id] === best).map((s) => s.id) : [];
  const others = present(table.seats).filter((id) => !winners.includes(id));
  const half = Math.ceil(others.length / 2);
  // The whole stage is smaller here, because the hub has something to say below it, so it may be wider.
  const wide = W + 190;
  /** Everybody who shares the win gets a seat and a hat. They move up until the others can be read as well. */
  const seat = Math.min(178, (wide - 60 - others.length * 130) / Math.max(1, winners.length));
  const middle = Math.max(150, winners.length * seat + 40);
  const room = (wide - middle) / 2 - 10;
  /** The others all have the same room. If one side needs more than its half, the bench makes way. */
  const cell = Math.min(196, (2 * room) / Math.max(1, others.length));
  const centre = W / 2 + Math.max(0, half * cell - room);
  const side = (list: PlayerId[], left: boolean) =>
    list.map((id, i): Standing => {
      const x = left ? centre - middle / 2 - 6 - (list.length - i - 0.5) * cell : centre + middle / 2 + 6 + (i + 0.5) * cell;
      const k = Math.min(0.8, (cell - 4) / (168 * 1.06));
      return { id, spot: { x, y: 596, k }, z: 30 + i, mood: "happy", flip: !left, tag: { x, y: 598, w: cell - 4 } };
    });
  const all: Standing[] = [
    ...side(others.slice(0, half), true),
    ...winners.map((id, i): Standing => {
      const x = centre + (i - (winners.length - 1) / 2) * seat;
      return { id, spot: { x, y: 588, k: (0.9 * seat) / 178 }, z: 44, mood: "win", pose: "bench", tag: { x, y: 598, w: seat - 2 } };
    }),
    ...side(others.slice(half), false),
  ];
  const cells = line(cast.length, W + 40, 344);
  return (
    <>
      <div className="sad-dim" style={{ zIndex: 5, opacity: 0.18 }} />
      {cast.map((c, i) => {
        const { x, w } = cells[i];
        const by = byWhom(c, nameOf);
        const count = shouted(c.blob, done);
        const k = Math.min(0.98, (w - 30) / 226);
        return (
          <div key={c.blob} className="sad-shaft" style={{ zIndex: 20 }}>
            <div className="party-at" style={{ transform: move(x, 34 + 226 * k, ` scale(${k})`) }}>
              <div className="sad-frame">
                <Picture blob={c.blob} light={favourite < 0 || favourite === i ? "warm" : "day"} cord />
              </div>
            </div>
            <div className="party-at" style={{ transform: move(x, 34 + 226 * k) }}>
              <div className="sad-entry" style={{ width: `${(w - 8) / 16}rem` }}>
                <Brass width={w - 8} size={2.2}>
                  {c.name}
                </Brass>
                <p style={{ fontSize: `${Math.min(1.8, (w - 6) / 16 / (ems(by) * 1.06)).toFixed(2)}rem` }}>{by}</p>
                {count && <p style={{ fontSize: "1.8rem" }}>{count}</p>}
              </div>
            </div>
          </div>
        );
      })}
      {winners.length > 0 && (
        <div className="party-at" style={{ zIndex: 40, transform: move(centre, 560) }}>
          <Bench width={middle} />
        </div>
      )}
      <People table={table} all={all} tagSize={1.8} />
    </>
  );
}
