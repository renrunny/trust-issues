"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { Avatar, cue, ems, memberOf, useClock, type Mood } from "@/hub/kit";
import { At, bell, brass, fx, Gain, hiss, Line, marimba, Puppet, ranked, Rounds, SCENE, Scene, tone, useFrames, useMusic, usePlayhead, type Arm, type Song } from "@/party";
import { shortName } from "@/party/rules";
import { Board, flick, whole } from "./Board";
import { Actor, useTrips, WALK, type Look } from "./Cast";
import { judgeFor, SAFETY, SECONDS, verdictTimes, type Verdict } from "./engine";
import "./exhibit-a.css";
import { cutOf, Judge, LastWords, Says, SWING, type Strike } from "./Judge";
import type { View } from "./rules";
import { move, put, useFadeIn, useGray, useLast, useLater, useNews, useRefs, useShow, type Refs } from "./scene";
import { StampShow, VerdictStamp } from "./Stamp";
import { backSpots, BENCH, caseNow, CLOCK, desks, docketBeats, DOOR, finalSpots, isBare, lineSpots, linesOf, momentOf, OFF_DUTY, seatAt, stampBeats, stampFalls, standSpots, tokenAt, tokenLine, typeFor, verdictBeats, wayIn, type Beat, type Desk, type Spot } from "./stage";
import { BenchFront, ClockFace, ClockHand, Coat, Door, EvidenceTable, Gate, GlassCase, LetterCard, Lump, Wig } from "./world";

const SONG: Song = "tiptoe";
const layer = { className: "party-paint", viewBox: `0 0 ${SCENE.w} ${SCENE.h}`, "aria-hidden": true } as const;

/* ------------------------------------------------------------------ */
/* The run                                                             */
/* ------------------------------------------------------------------ */

/** True while the running clock has less than this many seconds left. */
function useUnder(table: TableView, seconds: number): boolean {
  const { clock, serverNow, paused } = table;
  const end = clock && !clock.steady ? clock.deadline : null;
  const [under, setUnder] = useState(false);
  useEffect(() => {
    if (end === null || paused) return;
    const look = () => setUnder(end - serverNow() <= seconds * 1000);
    const first = setTimeout(look, 0);
    const timer = setInterval(look, 200);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [end, serverNow, paused, seconds]);
  return end !== null && under;
}

/** One second of the kitchen clock. It has to be heard in the kitchen. */
function tock(seconds: number): void {
  const high = seconds % 2 === 1;
  tone({ f: high ? 1180 : 880, len: 0.07, type: "sine", gain: 0.55, to: high ? 900 : 660, attack: 0.001 });
  hiss({ len: 0.03, f: high ? 2200 : 1600, gain: 0.3, q: 2 });
  if (seconds === 30 || seconds === 20) bell(seconds === 30 ? 76 : 79, 0.02, 0.55);
  if (seconds > 10 || seconds < 1) return;
  const beat = (at: number) => {
    fx.drum(at, 0.6);
    tone({ f: 200 + (10 - seconds) * 38, at, len: 0.16, type: "triangle", gain: 0.3 });
  };
  beat(0);
  if (seconds <= 3) beat(0.5);
}

/** Somebody at home has hit the gavel, and maybe that took a second off the clock. */
interface Bang {
  n: number;
  who: PlayerId;
  took: boolean;
}

/** The clock over the door. For a run it comes down into the middle of the room. */
function Clock({ table, running, done, gone, bangs, jerk, calm }: { table: TableView; running: boolean; /** Everybody is back: it stops where it was. */ done: boolean; /** There is no room for it on the wall. */ gone: boolean; bangs: readonly Bang[]; /** How many seconds have been knocked off it. */ jerk: number; calm: boolean }) {
  const { seconds, paused } = useClock(table);
  const steady = !!table.clock?.steady;
  // Hands off: the last second is over.
  const kept = useLast(steady ? 0 : seconds, running && !done);
  const shown = running ? kept : null;
  const stopped = useRef(0);
  const face = useFadeIn<HTMLDivElement>(calm, running);
  const hand = useRef<SVGSVGElement>(null);
  const digits = useRef<HTMLDivElement>(null);
  const playhead = usePlayhead(table);
  const total = (table.clock?.total ?? 0) / 1000;

  useFrames(table, () => {
    if (running && !done) stopped.current = steady ? 0 : Math.max(0, total - playhead());
    const left = running ? stopped.current : calm ? 50 : Math.floor(performance.now() / 1000) % 60;
    put(hand.current, "transform", `rotate(${(left * 6).toFixed(1)}deg)`);
  });
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (shown === null || paused || done) return;
    if (last.current !== null && last.current !== shown && shown > 0) tock(shown);
    last.current = shown;
  }, [shown, paused, done]);
  useEffect(() => {
    if (!jerk || calm) return;
    digits.current?.animate?.([{ transform: "none" }, { transform: "translateY(0.9rem) rotate(-3deg) scale(0.92)" }, { transform: "translateY(-0.25rem) rotate(1deg)" }, { transform: "none" }], { duration: 260, delay: SWING * 1000 });
  }, [jerk, calm]);

  const { wall } = CLOCK;
  return (
    <>
      <div ref={face} className="party-at exhibit-a-clock" data-gone={gone ? "" : undefined} style={{ zIndex: running ? 3 : 1, transform: running ? move(CLOCK.x, CLOCK.y) : move(wall.x, wall.y, ` scale(${wall.r / 118})`) }}>
        <svg viewBox="-128 -128 256 256">
          <ClockFace left={shown ?? 0} />
        </svg>
        <svg ref={hand} viewBox="-128 -128 256 256" style={{ willChange: "transform" }}>
          <ClockHand />
        </svg>
      </div>
      {running && (
        // In front of whoever is just coming in: it is what people read from the kitchen door.
        <div className="party-at" style={{ zIndex: 31, transform: move(CLOCK.x, CLOCK.y + CLOCK.r + 6) }}>
          <div ref={digits} className="exhibit-a-digits" data-testid="seconds">
            {shown ?? ""}
          </div>
        </div>
      )}
      {running &&
        bangs.map(({ n, who, took }) => (
          <div key={n} className="party-at" style={{ zIndex: 40, transform: move(CLOCK.x - 118, CLOCK.y + CLOCK.r + 34 + (n % 3) * 56) }}>
            <span className="exhibit-a-bang-by">
              <Avatar index={table.who(who).avatar} mood="win" ring="#22143f" />
              {took && <b>−1</b>}
            </span>
          </div>
        ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The stand                                                           */
/* ------------------------------------------------------------------ */

function StandFront({ view, table }: { view: View; table: TableView }) {
  const { stand, exhibits, phase, speaker } = view;
  const spots = standSpots(stand.length);
  const all = useFadeIn<HTMLDivElement>(table.calm);
  return (
    <div ref={all} className="exhibit-a-fill" style={{ zIndex: 22 }}>
      {stand.map((id, i) => {
        const x = exhibits.find((e) => e.id === id);
        const pair = stand.length > 1;
        const w = pair ? 106 : 214;
        return (
          <div key={id} className="party-at" style={{ transform: move(spots[i].x, 520) }}>
            <svg viewBox="0 0 16 16" className="exhibit-a-prop" aria-hidden>
              <Gate w={w} />
              <EvidenceTable w={pair ? 92 : 148} />
              {x && (
                <g transform={`translate(0 -58) scale(${pair ? 0.8 : 1})`}>
                  <g key={x.letter} className="exhibit-a-unfold">
                    <LetterCard letter={x.letter} late={x.late} big />
                  </g>
                </g>
              )}
              {pair && <Name text={table.who(id).name} all={table.seats.map((s) => s.name)} />}
            </svg>
            {phase === "defend" && speaker === id && <Fuse table={table} w={pair ? 88 : 132} low={pair} base={pair ? SECONDS.defendPair : SECONDS.defend} />}
          </div>
        );
      })}
    </div>
  );
}

/** Whose table it is, when there are two: on the cloth, squeezed a little if it is long, and in one word if that isn't enough. */
function Name({ text, all }: { text: string; all: readonly string[] }) {
  const [size, room] = [23, 88];
  const wide = (name: string) => ems(name) * size * 1.06;
  const name = wide(text) * 0.75 > room ? shortName(text, all) : text;
  return (
    <text y="-22" className="exhibit-a-print" fontSize={size} {...(wide(name) > room && { textLength: room, lengthAdjust: "spacingAndGlyphs" })}>
      {name}
    </text>
  );
}

/** How long they may go on: a thin line on the table cloth. It grows again when somebody has a question. */
function Fuse({ table, w, low, base }: { table: TableView; w: number; /** Under a name. */ low: boolean; base: number }) {
  const bar = useRef<HTMLSpanElement>(null);
  const total = (table.clock?.total ?? 0) / 1000;
  const [long, setLong] = useState(Math.max(base, total));
  if (total > long) setLong(total);
  useFrames(table, (t) => put(bar.current, "transform", `scaleX(${Math.min(1, Math.max(0, (total - t) / long)).toFixed(3)})`));
  return (
    <span className="exhibit-a-fuse" data-low={low ? "" : undefined} style={{ width: `${w / 16}rem` }}>
      <span ref={bar} />
    </span>
  );
}

/** What somebody does with their arms while they explain. */
const GESTURES: { l: Arm; r: Arm }[] = [
  { l: "hip", r: { x: 188, y: 118, bend: 14 } },
  { l: { x: 14, y: 112, bend: -14 }, r: { x: 186, y: 112, bend: 14 } },
  { l: { x: 12, y: 120, bend: -14 }, r: "hip" },
  { l: "hip", r: "up" },
  { l: { x: 78, y: 168, bend: -34 }, r: { x: 122, y: 168, bend: 34 } },
];

/** Shocked for half a second, then talking. */
function useExplaining(on: boolean, calm: boolean): { stunned: boolean; pose: { l: Arm; r: Arm } } {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    let i = 0;
    const next = () => {
      i++;
      setN(i);
      if (!calm || i < 1) timer = setTimeout(next, 700 + ((i * 370) % 600));
    };
    let timer = setTimeout(next, 550);
    return () => {
      clearTimeout(timer);
      setN(0);
    };
  }, [on, calm]);
  return { stunned: on && n === 0, pose: GESTURES[Math.max(0, n - 1) % GESTURES.length] };
}

/** Heads over the rail of the jury box. The one with a question stays up. */
function Hecklers({ view, table, loud }: { view: View; table: TableView; loud: readonly PlayerId[] }) {
  const { objections } = view;
  const up = objections.filter((o) => o.sustained || loud.includes(o.by));
  return (
    <>
      {/* Three at most. The first one has a question to ask and stays. */}
      {up.filter((o, i) => o.sustained || i > up.length - 3).map((o) => {
        const s = table.who(o.by);
        const { x } = seatAt(s.index, table.seats.length);
        const shout = loud.includes(o.by);
        return (
          <div key={o.by} className="party-at" style={{ zIndex: shout ? 51 : 50, transform: move(Math.min(1104, Math.max(112, x)), SCENE.h - 4) }}>
            <div className="exhibit-a-heckler">
              <div>
                <div data-low={shout ? undefined : ""}>
                  <Puppet index={s.avatar} mood={shout ? "shock" : "think"} l="hang" r="up" legs={false} still={table.calm} />
                </div>
              </div>
            </div>
            {shout && (
              <span className="exhibit-a-objection animate-pop">
                Objection
                <svg viewBox="0 0 40 28" aria-hidden>
                  <path d="M4 0L19 23L35 0z" fill="#fff" />
                  <path d="M2.4 0L19 23.5L36.6 0" fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
                </svg>
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The vote                                                            */
/* ------------------------------------------------------------------ */

/** The sheet in front of an exhibit: its letter, whose it is, and at last what it was for. */
function Sheet({ desk, letter, name, order, late, won, out, calm }: { desk: Desk; letter: string; name: string; order: string; late?: boolean; won: boolean; /** Not this one. */ out: boolean; calm: boolean }) {
  const bare = isBare(desk);
  // Beside the letter there is room for the name, squeezed if it is long, and on small sheets for the LATE if any is left.
  const room = desk.w - (desk.small ? 48 : 70);
  const wide = ems(name) * 1.06 * 1.4 * 16;
  const beside = !!late && desk.small && room - 58 > wide * 0.8;
  const squeeze = Math.min(1, (room - (beside ? 58 : 0)) / wide);
  const words = late && !desk.small ? `${order} LATE` : order;
  // Ten people and a long order: a narrower type keeps it above the votes.
  const narrow = desk.small && bare && linesOf(`om ${order}`, desk.w - 16, 1.4) > 4 ? 0.82 : 1;
  const ref = useFadeIn<HTMLDivElement>(calm);
  useGray(ref, calm, out);
  return (
    <div ref={ref} className="exhibit-a-sheet" data-small={desk.small ? "" : undefined} data-bare={bare ? "" : undefined} data-won={won ? "" : undefined} data-out={out ? "" : undefined} style={{ left: `${(desk.x - desk.w / 2) / 16}rem`, top: `${desk.top / 16}rem`, width: `${desk.w / 16}rem`, height: `${desk.h / 16}rem` }}>
      {!bare && (
        <p className="exhibit-a-letter">
          <b>{letter}</b>
          <span style={squeeze < 1 ? { transform: `scaleX(${squeeze.toFixed(3)})` } : undefined}>{name}</span>
          {beside && <i>LATE</i>}
        </p>
      )}
      <p style={{ fontSize: `${desk.small || bare ? 1.4 : typeFor(words, desk.w - 34, 118, [1.7, 1.55, 1.4])}rem`, ...(narrow < 1 && { width: `${100 / narrow}%`, transform: `scaleX(${narrow})`, transformOrigin: "0 0" }) }}>
        {bare && <b>{letter}</b>}
        {whole(order, 10)}
        {late && !desk.small && <i> LATE</i>}
      </p>
    </div>
  );
}

/** One wooden token a vote, dropped in front of whoever it is for. */
function Tokens({ verdict, table, desk, past }: { verdict: Verdict; table: TableView; desk: Readonly<Record<PlayerId, Desk>>; past: (name: string) => boolean }) {
  const el: Refs<HTMLDivElement> = useRefs<HTMLDivElement>();
  const { calm } = table;
  const times = useMemo(() => verdictTimes(verdict.votes.length), [verdict.votes.length]);
  const nth: Record<PlayerId, number> = {};
  const all = verdict.votes.map((v, i) => {
    const k = (nth[v.for] = (nth[v.for] ?? -1) + 1);
    const d = desk[v.for];
    return { ...v, at: times.votes[i], x: d ? tokenAt(d, k, verdict.counts[v.for]) : 0, y: d ? tokenLine(d) : 0 };
  });
  useFrames(table, (t) => {
    for (const v of all) {
      const k = (t - v.at + 0.26) / 0.26;
      const node = el.current[v.by];
      put(node, "display", k <= 0 || (calm && t < v.at) ? "none" : "block");
      const after = Math.min(1, Math.max(0, (t - v.at) / 0.24));
      const y = calm || k >= 1 ? v.y - (calm ? 0 : 9 * Math.sin(Math.PI * after)) : v.y - 260 * (1 - k * k);
      put(node, "transform", move(v.x, y));
    }
  });
  return (
    <div className="exhibit-a-fill" style={{ zIndex: 34 }}>
      {all.map((v) => (
        <div key={v.by} ref={(node) => void (el.current[v.by] = node)} className="party-at" style={{ display: "none" }}>
          <span className="exhibit-a-token" data-small={desk[v.for]?.small ? "" : undefined} data-void={past("winner") && verdict.silent.includes(v.for) ? "" : undefined}>
            <Avatar index={table.who(v.by).avatar} />
          </span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Everything that was ever Exhibit A, in this room, tonight. */
function Shelf({ view, table }: { view: View; table: TableView }) {
  const { kept } = view;
  const ref = useFadeIn<HTMLDivElement>(table.calm);
  const x = { from: 440, to: 1010, y: 150 };
  const slot = Math.min(270, (x.to - x.from) / Math.max(1, kept.length));
  const at = (i: number) => (x.from + x.to) / 2 + (i - (kept.length - 1) / 2) * slot;
  // Three lines beside the face. A fourth would hang behind the heads of the people in front, so then it's only faces.
  const words = kept.length <= 3 && kept.every((k) => linesOf(`om ${k.text}`, slot - 8, 1.4) <= 3);
  return (
    <div ref={ref} className="exhibit-a-fill" style={{ zIndex: 2 }}>
      <svg {...layer}>
        <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
          <path d={`M${x.from + 50} ${x.y + 10}v34l-20 -34zM${x.to - 50} ${x.y + 10}v34l20 -34z`} fill="#5e3a24" />
          <rect x={x.from - 14} y={x.y} width={x.to - x.from + 28} height="15" rx="4" fill="#8a5a35" />
        </g>
        {kept.map((k, i) => {
          const s = table.who(k.id);
          return (
            <g key={`${k.round}:${k.id}`} transform={`translate(${at(i)} ${x.y - 10}) scale(${Math.min(1, slot / 152)})`}>
              <g transform="translate(0 -8) scale(0.84)">
                <Lump of={s.index} />
              </g>
              <GlassCase />
            </g>
          );
        })}
      </svg>
      {kept.length === 0 && (
        <span className="exhibit-a-plate" style={{ left: `${(x.from + x.to) / 32}rem`, top: `${(x.y - 22) / 16}rem` }}>
          Reserved
        </span>
      )}
      {kept.map((k, i) => (
        <div key={`${k.round}:${k.id}`} className="exhibit-a-kept" style={{ left: `${at(i) / 16}rem`, top: `${(x.y + 22) / 16}rem`, width: `${(slot - 8) / 16}rem` }}>
          <span className="exhibit-a-plate">{kept.length > 4 ? "A" : "Exhibit A"}</span>
          <p data-faces={words ? undefined : ""}>
            <Avatar index={table.who(k.id).avatar} /> {words && whole(k.text)}
          </p>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The TV                                                              */
/* ------------------------------------------------------------------ */

export function Tv({ view, table }: TvProps<View>) {
  const { phase, round, rounds, says, exhibits, stand, stamp, verdict, lineup, speaker, out } = view;
  const { calm, seats } = table;
  const at = momentOf(view);
  const locked = phase === "lock";
  const people = seats.length;
  const later = useLater();

  /* ---- what is heard, and what hits ---- */
  const cast = useRef<HTMLDivElement>(null);
  const [strike, setStrike] = useState<Strike>({ n: 0, who: null });
  const [bangs, setBangs] = useState<readonly Bang[]>([]);
  const [jerk, setJerk] = useState(0);
  const nth = useRef(0);
  /** Lets the gavel down. `who` is the player who did it, and that is loud. */
  const bang = useCallback(
    (who: PlayerId | null = null, wait = 0, took = false) =>
      later(wait, () => {
        const n = ++nth.current;
        setStrike({ n, who });
        fx.knock(SWING, who ? 1 : 0.5);
        fx.thud(SWING, who ? 0.85 : 0.3);
        if (!who) return;
        setBangs((all) => [...all.slice(-2), { n, who, took }]);
        later(0.85, () => setBangs((all) => all.filter((b) => b.n !== n)));
        if (took) setJerk((j) => j + 1);
      }),
    [later],
  );
  useEffect(() => {
    if (!strike.who) return;
    const timer = setTimeout(() => setStrike((s) => (s.n === strike.n ? { ...s, who: null } : s)), 520);
    return () => clearTimeout(timer);
  }, [strike]);

  const beats = useMemo<Beat[]>(() => {
    if (phase === "docket") return docketBeats(exhibits.filter((x) => !x.late).length, exhibits.length > 0);
    if (phase === "stamp" && stamp) return stampBeats(stamp, stampFalls(stamp.cases, view.board.map((o) => o.id), view.board.some((o) => o.about)));
    if (phase === "verdict" && verdict) return verdictBeats(verdict);
    return [];
    // What a show is about doesn't change while it is on, apart from late evidence, and that has a show of its own.
    // If it is the first evidence of all, the court sits down again, and that is another step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, table.step]);
  const past = useShow(table, beats, `${table.step}:${phase}`, (what) => {
    const [name, of] = what.split(":");
    const c = stamp?.cases[Number(of)];
    if (name === "gavel") bang();
    else if (name === "crickets") cue("crickets");
    else if (name === "letter") fx.pop(0, 0.2);
    else if (name === "leave") fx.whoosh(0, 0.4, 0.14);
    else if (name === "row") [0, 0.09].forEach(flick);
    else if (name === "hop") fx.pop(0, 0.26);
    else if (name === "aim") fx.drumroll(0, 0.85, 0.15);
    else if (name === "fall" && !calm) fx.whoosh(0, 0.2, 0.3);
    else if (name === "stamp") {
      fx.boom(0, 0.95);
      fx.slap(0, 0.6);
      if (!calm) cast.current?.animate?.([{ transform: "none" }, { transform: "translateY(0.375rem)" }, { transform: "translateY(-0.14rem)" }, { transform: "none" }], { duration: 300, easing: "ease-out" });
    } else if (name === "points" && c) {
      if (!c.right.length) {
        if (stamp!.cases.length === 1) cue("crickets");
      } else if (c.right.length === c.of) [72, 76, 79, 84].forEach((n, i) => marimba(n, i * 0.09, 0.32));
      else fx.ding(0, 0.26);
    } else if (name === "after" && stamp!.cases.every((x) => !x.right.length)) fx.trombone(0, 0.1);
    else if (name === "vote") fx.knock(0, 0.6);
    else if (name === "hush") fx.drumroll(0, 0.88, 0.15);
    else if (name === "winner" && !verdict!.winners.length) fx.trombone(0, 0.18);
    else if (name === "lift" && verdict!.winners.length) fx.fanfare(0, 0.22);
    else if (name === "points" && verdict?.winners.length) fx.coins(0, 4, 0.18);
  });

  const taken = useRef({ round, n: view.taken });
  useNews(
    phase === "fetch" ? Object.entries(view.knocks).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => `${id}:${i}`)) : [],
    (fresh) => {
      const took = view.taken - (taken.current.round === round ? taken.current.n : 0);
      taken.current = { round, n: view.taken };
      fresh.forEach((x, i) => bang(x.split(":")[0], i * 0.12, i < took));
    },
  );
  const [ajar, setAjar] = useState(0);
  const comeIn = useCallback(() => {
    setAjar((n) => n + 1);
    later(WALK + 0.1, () => setAjar((n) => n - 1));
    fx.creak(0, 0.35, 0.12);
    fx.thud(WALK + 0.1, 0.55);
  }, [later]);
  useNews(at === "fetch" ? view.in : [], (fresh) => fresh.forEach(comeIn));
  /** Nobody is out there any more, whatever the clock says. */
  const allBack = phase === "fetch" && !seats.some((s) => s.waiting);
  useEffect(() => {
    if (allBack) for (const wait of [0.1, 0.42]) bang(null, wait);
  }, [allBack, bang]);
  const [latecomers, setLatecomers] = useState<PlayerId[]>([]);
  useNews(
    exhibits.filter((x) => x.late).map((x) => x.id),
    (fresh) => {
      fresh.forEach(comeIn);
      setLatecomers((l) => [...l, ...fresh]);
      later(1.9, () => setLatecomers((l) => l.filter((id) => !fresh.includes(id))));
    },
  );
  const [loud, setLoud] = useState<PlayerId[]>([]);
  /** Whose objection the judge is answering, and until when nobody else gets a word: a question is more useful than a "No." */
  const [answer, setAnswer] = useState<PlayerId | null>(null);
  const floor = useRef(0);
  useNews(
    phase === "defend" ? view.objections.map((o) => o.by) : [],
    (fresh) => {
      setLoud((l) => [...l, ...fresh]);
      later(1.4, () => setLoud((l) => l.filter((id) => !fresh.includes(id))));
      [58, 65].forEach((n) => brass(n, 0, 0.24));
      const first = view.objections.find((o) => o.sustained && fresh.includes(o.by));
      const by = first?.by ?? fresh[fresh.length - 1];
      later(0.5, () => {
        bang();
        if (first) {
          bang(null, 0.22);
          floor.current = performance.now() + 2500;
        } else if (performance.now() < floor.current) return;
        setAnswer(by);
        later(1.6, () => setAnswer((a) => (a === by ? null : a)));
      });
    },
  );
  const turn = `${round}:${stand.join(" ")}`;
  useEffect(() => {
    if (locked && (view.from === "look" || view.from === "vote")) bang();
    else if (phase === "vote") bang(null, 0.2);
    else if (phase === "look" && !calm) fx.thud(0.62, 0.3);
  }, [locked, phase, turn, view.from, calm, bang]);
  const { called } = view;
  const calling = phase === "vote" && called.length > 0;
  useEffect(() => {
    if (calling) for (const wait of [0, 0.28]) bang(null, wait);
  }, [calling, bang]);

  const settling = (phase === "docket" && exhibits.length > 0) || (at === "vote" && !locked);
  useMusic(table, settling || at === "look" || (at === "vote" && locked) || at === "over" ? SONG : null, locked ? "tense" : at === "look" ? "soft" : "easy");

  /* ---- who is where ---- */
  const results = table.results;
  const winners = useMemo(() => {
    if (at !== "over") return [];
    const first = results?.places.filter((p) => p.place === 1).map((p) => p.id) ?? [];
    return first.length <= 3 && first.some((id) => (view.scores[id] ?? 0) > 0) ? first : [];
  }, [at, results, view.scores]);
  const boardUp = (at === "docket" && past("leave") && view.board.length > 0) || at === "look" || at === "stamp" || at === "defend";
  /** The line-up: whoever was on time, and a gap for everybody else. Late evidence comes in by the door and never joins it. */
  const onTime = useMemo(() => exhibits.filter((x) => !x.late), [exhibits]);
  const absent = seats.map((s) => s.id).filter((id) => out.includes(id) || exhibits.some((x) => x.late && x.id === id));
  const places = onTime.length + absent.length;
  const line = useMemo(() => lineSpots(places), [places]);
  /** Which of two on the stand this is about right now. */
  const which = caseNow(view, past);
  const judged = which < 0 ? null : which;
  const spots = useMemo(() => {
    const where: Record<PlayerId, Spot> = {};
    if (at === "fetch") {
      const all = backSpots(people);
      for (const id of view.in) where[id] = all[table.who(id).index];
    } else if (at === "docket" && !boardUp) onTime.forEach((x, i) => (where[x.id] = line[i]));
    else if (at === "look" || at === "stamp" || at === "defend") {
      const all = standSpots(stand.length, judged);
      stand.forEach((id, i) => (where[id] = all[i]));
    } else if (at === "vote" || at === "verdict") {
      const all = desks(exhibits.length);
      exhibits.forEach((x, i) => (where[x.id] = all[i].spot));
    } else if (at === "over") {
      const rest = ranked(table, view.scores).map((s) => s.id).filter((id) => !winners.includes(id) && !table.who(id).gone);
      const { chair, floor } = finalSpots(winners.map((id) => cutOf(table.who(id).avatar)), rest.length);
      winners.forEach((id, i) => (where[id] = chair[i]));
      rest.forEach((id, i) => (where[id] = floor[i]));
    }
    return where;
  }, [at, boardUp, people, view.in, exhibits, onTime, line, stand, judged, winners, table, view.scores]);
  const { figure, body } = useTrips(table, spots, at === "fetch" ? "door" : "seat");

  /* ---- faces ---- */
  const hurry = useUnder(table, 10) && phase === "fetch" && !allBack;
  const sleepy = !useUnder(table, (round === 1 ? SECONDS.fetchFirst : SECONDS.fetch) - 5);
  const dozing = useUnder(table, 10) && phase === "look";
  const explaining = useExplaining(phase === "defend", calm);
  /** The shadow is about, or has just gone up to the ceiling to fetch the stamp. */
  const tense = phase === "stamp" ? !!stamp?.cases.some((_, i) => past(`aim:${i}`) && !past(`stamp:${i}`)) : phase === "verdict" && past("hush") && !past("winner");
  const looks = useMemo<Record<PlayerId, Look>>(() => {
    const list: Record<PlayerId, Look> = {};
    const letterOf = (id: PlayerId) => exhibits.find((x) => x.id === id);
    for (const s of seats) {
      const x = letterOf(s.id);
      const own = { lump: s.index, letter: x?.letter, late: x?.late };
      if (at === "fetch") list[s.id] = { mood: hurry ? "point" : "sly", lump: s.index };
      else if (at === "docket") {
        const n = onTime.findIndex((e) => e.id === s.id);
        list[s.id] = { ...own, mood: "idle", letter: n >= 0 && past(`letter:${n}`) ? x?.letter : undefined };
      } else if (at === "look") list[s.id] = { mood: "deadpan", sweat: Math.min(3, round), l: "hang", r: "hang" };
      else if (at === "stamp") {
        const i = stamp?.cases.findIndex((c) => c.id === s.id) ?? -1;
        const c = stamp?.cases[i];
        const told = i >= 0 && past(`react:${i}`);
        const all = !!c && c.right.length === c.of;
        const { x: chin, y } = memberOf(s.avatar).face;
        const fists = { l: { x: chin - 13, y: y + 46, bend: -26 }, r: { x: chin + 13, y: y + 46, bend: 26 } };
        list[s.id] = !c || !told ? (i === which && past(`aim:${i}`) && !past(`stamp:${i}`) ? { mood: "shock", ...fists } : { mood: "deadpan", sweat: Math.min(3, round) }) : c.right.length === 0 ? { mood: "sad", l: "hang", r: "hang" } : all ? { mood: "win", l: "up", r: "up", jumping: true } : { mood: "happy", l: "hip", r: "hip" };
      } else if (at === "defend") {
        list[s.id] =
          s.id !== speaker
            ? { mood: "happy", l: "hang", r: { x: 128, y: 62, bend: 40 } }
            : explaining.stunned
              ? { mood: "shock", l: "hang", r: "hang" }
              : { mood: "idle", talking: true, ...explaining.pose };
      } else if (at === "vote") list[s.id] = { ...own, letter: undefined, mood: "idle" };
      else if (at === "verdict") {
        const done = past("winner");
        const won = !!verdict?.winners.includes(s.id);
        const silent = !!verdict?.silent.includes(s.id);
        const small = exhibits.length > 5;
        list[s.id] = { ...own, letter: undefined, mood: !done ? (tense && (verdict?.counts[s.id] ?? 0) > 0 ? "shock" : "idle") : won ? (past("lift") ? "win" : "shock") : silent ? "shock" : (verdict?.counts[s.id] ?? 0) > 0 ? "sad" : "deadpan", won: won && past("lift") ? (small ? "low" : "high") : undefined, jumping: won && past("lift") };
      } else {
        const chair = winners.includes(s.id);
        list[s.id] = chair ? { mood: "win", l: "up", r: "up", hat: <Wig /> } : { mood: s.index % 3 === 1 ? "idle" : "happy", l: "hang", r: "hang" };
      }
    }
    return list;
  }, [at, seats, exhibits, onTime, round, hurry, stamp, which, past, speaker, explaining, verdict, tense, winners]);

  const last = round === rounds;
  const oneCase = stamp?.cases.length === 1 ? stamp.cases[0] : undefined;
  const settled = phase === "stamp" && past("says");
  const lost = settled && oneCase?.right.length === 0;
  const moved = settled && !!oneCase && oneCase.right.length === oneCase.of;
  const hit = phase === "stamp" && !!stamp?.cases.some((_, i) => past(`stamp:${i}`));
  const jolted = phase === "stamp" && !!stamp?.cases.some((_, i) => past(`stamp:${i}`) && !past(`points:${i}`));
  const sustained = phase === "defend" ? view.objections.find((o) => o.sustained) : undefined;
  const judgeMood: Mood =
    phase === "fetch"
      ? strike.who
        ? "shock"
        : sleepy || allBack
          ? "deadpan"
          : "asleep"
      : phase === "docket"
        ? exhibits.length || !past("crickets")
          ? "deadpan"
          : "asleep"
        : phase === "look"
          ? dozing
            ? "asleep"
            : "deadpan"
          : jolted
            ? "shock"
            : tense || phase === "defend"
              ? "think"
              : moved || (verdict && past(verdict.winners.length ? "lift" : "winner") && verdict.winners.length !== 1)
                ? "sad"
                : "deadpan";
  const tilt = hit || phase === "defend" ? 17 : round === 1 ? 0 : 13;

  /* ---- the one line ---- */
  /** The next line gives the result away, so the old one stays until the points are up. */
  const waits = phase === "stamp" && !past("says");
  const old = useLast(says, !waits);
  /** From the last vote until the winner lifts the glass case. */
  const counting = at === "vote" ? locked && view.in.length > 0 : phase === "verdict" && !past(verdict?.winners.length ? "lift" : "winner");

  const avatars = seats.map((s) => s.avatar);
  const judge = judgeFor(avatars);
  const order = [...seats].sort((a, b) => (spots[a.id]?.y ?? 0) - (spots[b.id]?.y ?? 0));
  const rows = at === "vote" || at === "verdict" ? desks(exhibits.length) : [];
  /** What the judge says to whoever objected goes before anything else. */
  const answering = phase !== "defend" ? undefined : answer ? view.objections.find((o) => o.by === answer) : sustained && !loud.includes(sustained.by) ? sustained : undefined;
  const words = answering ? answering.reply : counting ? "The votes are in." : waits ? old : says;

  return (
    <Scene>
      <div ref={cast} className="exhibit-a-fill">
        <svg {...layer} style={{ zIndex: 1 }}>
          <Door open={ajar > 0 || hurry || out.length > 0 || (locked && at === "fetch")} />
        </svg>
        <Clock table={table} running={at === "fetch"} done={allBack} gone={rows.length > 5} bangs={bangs} jerk={jerk} calm={calm} />
        {at === "fetch" && round === 1 && <p className="exhibit-a-safety">{SAFETY}</p>}
        {at === "over" ? (
          <OldJudge index={judge} calm={calm} />
        ) : (
          <Judge table={table} index={judge} mood={judgeMood} askew={tilt} ice={last} sunk={lost} lean={phase === "defend" || calling} strike={strike} called={calling ? called : []} />
        )}
        {at === "over" && (
          <>
            <Shelf view={view} table={table} />
            <OwnBench empty={!winners.length} />
          </>
        )}

        {out.length > 0 && at !== "docket" && <Missing ids={out} table={table} />}
        {at === "docket" && !boardUp && exhibits.length > 0 && out.map((id) => <Gap key={id} spot={line[onTime.length + absent.indexOf(id)]} name={table.who(id).name} />)}
        {at === "docket" && !exhibits.length && <NoEvidence />}

        <Board view={view} table={table} up={boardUp} past={past} />
        {(phase === "stamp" || phase === "defend") && <StampShow view={view} table={table} past={past} />}
        {stand.length > 0 && <StandFront key={turn} view={view} table={table} />}
        {at === "look" && <Question view={view} table={table} />}

        {order.map((s) => {
          const seated = at === "over" && winners.includes(s.id);
          return (
            <div key={s.id} ref={(el) => void (figure.current[s.id] = el)} className="party-at exhibit-a-actor" style={{ display: "none", zIndex: seated ? 4 : at === "fetch" ? 30 : 20 }}>
              <div ref={(el) => void (body.current[s.id] = el)}>
                <Actor index={s.avatar} look={looks[s.id]} still={calm} />
              </div>
            </div>
          );
        })}

        {lineup &&
          rows.map((desk, i) => {
            const x = lineup[i];
            return x && <Sheet key={x.id} desk={desk} letter={x.letter} name={table.who(x.id).name} order={x.text} late={x.late} won={!!verdict?.winners.includes(x.id) && past(`stamp:${calm ? 0 : verdict.winners.indexOf(x.id)}`)} out={!!verdict?.winners.length && !verdict.winners.includes(x.id) && past("winner")} calm={calm} />;
          })}
        {verdict && <Tokens verdict={verdict} table={table} desk={Object.fromEntries(exhibits.map((x, i) => [x.id, rows[i]]))} past={past} />}
        {verdict && <VerdictStamp verdict={verdict} table={table} desk={Object.fromEntries(exhibits.map((x, i) => [x.id, rows[i]]))} past={past} />}
        {verdict && past("winner") && verdict.silent.map((id) => <Mute key={id} desk={rows[exhibits.findIndex((x) => x.id === id)]} />)}
        {verdict &&
          past("points") &&
          verdict.winners.map((id) => {
            const d = rows[exhibits.findIndex((x) => x.id === id)];
            return (
              <At key={id} x={d.small ? d.x + d.w / 2 - 30 : d.x + 74} y={d.small ? d.top + d.h - 6 : d.top - 70} z={55}>
                <Gain n={verdict.points[id] ?? 0} size={d.small ? 2.5 : 3.4} />
              </At>
            );
          })}

        {phase === "stamp" &&
          stamp?.cases.map((c, i) => {
            // Beside one head, over one of two. Nowhere if they have just left.
            const owner = spots[c.id];
            const pair = stamp.cases.length > 1;
            return owner && past(`points:${i}`) ? (
              <At key={c.id} x={owner.x + (pair ? 0 : 76)} y={pair ? owner.y - owner.size * 1.08 : 236} z={55} glide={0.5}>
                <span className="exhibit-a-gain">
                  <Gain n={c.right.length * view.times - c.fee} size={pair ? 2.8 : 3.8} />
                  {c.fee > 0 && <small>late, −{c.fee}</small>}
                </span>
              </At>
            ) : null;
          })}

        {phase === "defend" && <Hecklers view={view} table={table} loud={loud} />}
        {latecomers.map((id, i) => (
          <Late key={id} index={table.who(id).avatar} seat={table.who(id).index} people={people} letter={exhibits.find((x) => x.id === id)?.letter ?? ""} nth={i} calm={calm} />
        ))}
      </div>

      <div className="exhibit-a-fill" style={{ zIndex: 65, pointerEvents: "none" }}>
        {words && at === "over" && <LastWords text={words} />}
        {words && at !== "over" && <Says text={words} {...(at === "fetch" ? { w: 446, h: 122 } : at === "vote" && !counting && exhibits.length <= 5 ? { w: 440, h: 110 } : rows.length ? { w: 330, h: 128 } : { w: 540 })} />}
        {at === "fetch" && <div className="exhibit-a-round">{last ? <Line size={1.5}>Last round. Right picks count double.</Line> : <Rounds n={round} of={rounds} />}</div>}
        {at === "vote" && (
          <div className="exhibit-a-prize" style={{ left: `${BENCH.x / 16}rem`, top: `${(BENCH.top + (view.called.length ? 188 : 113)) / 16}rem` }}>
            <span className="exhibit-a-plate">Exhibit A wins {view.prize} points</span>
          </div>
        )}
      </div>
    </Scene>
  );
}

/* ------------------------------------------------------------------ */
/* Small parts                                                         */
/* ------------------------------------------------------------------ */

/** What everybody who isn't on the stand is supposed to argue about. */
function Question({ view, table }: { view: View; table: TableView }) {
  const { stand, phase } = view;
  const talkers = table.seats.filter((s) => !s.gone && !stand.includes(s.id)).length;
  const ask = stand.length > 1 ? "Who had which order?" : `What was ${table.who(stand[0]).name} asked for?`;
  // One line under the board, whatever they are called.
  const text = phase === "lock" ? "Hands off." : talkers > 1 ? `${ask} Talk it over.` : ask;
  const size = [1.7, 1.6, 1.5, 1.4].find((s) => (ems(text) * 0.95 + 1.5) * s < 38.6);
  return (
    <div className="exhibit-a-question">
      <Line size={size ?? 1.4}>{text}</Line>
    </div>
  );
}

/** Whoever is still running around, on a sign at the door. */
function Missing({ ids, table }: { ids: readonly PlayerId[]; table: TableView }) {
  return (
    <div className="exhibit-a-missing" style={{ left: `${DOOR.x / 16}rem`, top: `${(DOOR.y - DOOR.h * 0.62) / 16}rem` }}>
      {ids.slice(0, 3).map((id) => (
        <Avatar key={id} index={table.who(id).avatar} mood="shock" />
      ))}
    </div>
  );
}

/** Their place in the line, for when they come. */
function Gap({ spot, name }: { spot: Spot; name: string }) {
  return (
    <At x={spot.x} y={spot.y} z={19}>
      <span className="exhibit-a-gap">{name}</span>
    </At>
  );
}

function NoEvidence() {
  return (
    <svg {...layer} style={{ zIndex: 22 }}>
      <g transform="translate(782 516) scale(1.7)">
        <EvidenceTable w={210} />
      </g>
    </svg>
  );
}

/** Votes that don't count. */
function Mute({ desk }: { desk: Desk | undefined }) {
  if (!desk) return null;
  return (
    <At x={desk.x} y={desk.small ? desk.top + desk.h - 14 : desk.top - 44} z={56}>
      <span className="exhibit-a-mute animate-pop">didn&apos;t vote</span>
    </At>
  );
}

/** Late evidence: along the front, a letter, and down. */
function Late({ index, seat, people, letter, nth, calm }: { index: number; seat: number; people: number; letter: string; nth: number; calm: boolean }) {
  const el = useFadeIn<HTMLDivElement>(calm);
  const [labelled, setLabelled] = useState(calm);
  const goal = seatAt(seat, people);
  const x = 380 + nth * 90;
  useEffect(() => {
    if (calm) return;
    const timer = setTimeout(() => setLabelled(true), 1000);
    const stop = { x, y: SCENE.h - 6 };
    const frames = Array.from({ length: 21 }, (_, i) => {
      const k = i / 20;
      const at = wayIn(stop, k);
      const hop = Math.abs(Math.sin(k * Math.PI * 5)) * 12;
      return { transform: `${move(at.x, at.y - hop)} rotate(${(Math.sin(k * Math.PI * 5) * 5).toFixed(1)}deg)`, offset: k * 0.55 };
    });
    const run = el.current?.animate?.([...frames, { transform: move(stop.x, stop.y), offset: 0.82, easing: "ease-in" }, { transform: move(goal.x, goal.y + 30, " scale(0.3)"), offset: 1 }], { duration: 1850, fill: "both" });
    return () => {
      clearTimeout(timer);
      run?.cancel();
    };
  }, [calm, goal.x, goal.y, x, el]);
  return (
    <div ref={el} className="party-at exhibit-a-actor exhibit-a-late" style={{ zIndex: 48, transform: move(x, SCENE.h - 6) }}>
      <div>
        <Actor index={index} still={calm} look={{ mood: "shock", lump: seat, letter: labelled ? letter : undefined, late: labelled }} />
      </div>
    </div>
  );
}

/** Off duty. */
function OldJudge({ index, calm }: { index: number; calm: boolean }) {
  /** Waves twice, and that is that. */
  const [wave, setWave] = useState(false);
  const ref = useFadeIn<HTMLDivElement>(calm);
  useEffect(() => {
    if (calm) return;
    const timers = [1.6, 1.85, 2.1, 2.35].map((at, i) => setTimeout(() => setWave(i % 2 === 0), at * 1000));
    return () => timers.forEach(clearTimeout);
  }, [calm]);
  return (
    <div ref={ref} className="party-at exhibit-a-actor exhibit-a-off" style={{ zIndex: 24, transform: move(OFF_DUTY.x, OFF_DUTY.y) }}>
      <div>
        <div>
          <Puppet index={index} mood="deadpan" shadow still={calm} l={{ x: 34, y: 158, bend: -18 }} r={wave ? { x: 192, y: 62, bend: 16 } : "up"} armsBehind>
            <g transform="translate(36 158) rotate(6)">
              <Coat />
            </g>
          </Puppet>
        </div>
      </div>
    </div>
  );
}

/** The bench, with somebody else behind it. With nobody, there is just the wig. */
function OwnBench({ empty }: { empty: boolean }) {
  return (
    <svg {...layer} style={{ zIndex: 5 }}>
      <g transform={`translate(${BENCH.x} ${BENCH.top})`}>
        <BenchFront />
        {empty && (
          <g transform="translate(26 -28)">
            <Wig />
          </g>
        )}
      </g>
    </svg>
  );
}
