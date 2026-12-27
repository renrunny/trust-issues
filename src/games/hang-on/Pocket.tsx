"use client";

/**
 * Hang On To Me on phones alone. The lake stands upright: the boat is at the
 * top and leaves for the horizon, and whoever hangs on it comes down the phone
 * towards us. The question is asked in the same picture: what you want to grab
 * is what you touch.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlayerId, PocketProps, SeatView, SendResult, TableView } from "@/hub/contract";
import { buzz, cx } from "@/hub/kit";
import { ems, Pad, PocketPlace, PocketScene, useFrames, useWish } from "@/party";
import { clamp, shortName } from "@/party/rules";
import { isBoat, WAVE_HALF, type Hold } from "./engine";
import "./hang-on.css";
import { momentsOf } from "./moments";
import { labelFor, shapeFor } from "./pocket-figure";
import { directPocket, waveY, WIDE } from "./pocket-stage";
import { Evening, SKY, Surge } from "./pocket-world";
import { PocketLake, type Grabbing } from "./PocketLake";
import { PocketLast } from "./PocketLast";
import { PocketRide } from "./PocketRide";
import type { Move, View } from "./rules";
import { FADE_HALF, move, put, useMoments, useScene } from "./scene";
import { mineLine, thinkingLine } from "./told";

/** How long my own arm can be seen after a tap. Then it goes under water, because the neighbours have eyes. */
const SEEN_MS = 1300;
/** How long the reason stays up why something can't be grabbed. */
const REASON_MS = 2600;
/** The sum that is only about me comes so long after the points on the picture, in seconds. */
const MINE_AFTER = 1.1;

export function Pocket(props: PocketProps<View, Move>) {
  const { me, send } = props;
  const now = useScene(props.view, props.table);
  // At the end the hub's own bars change size. Then there is no time for a wave to come: it is there already.
  const ended = props.view.phase === "over";
  const { view, table, scene, changing } = ended ? { view: props.view, table: props.table, scene: props.view.rides + 1, changing: false } : now;
  const next = ended ? props.view.rides + 1 : props.view.ride;
  const [first] = useState(next);
  return (
    <>
      <PocketPlace colour={SKY} />
      <PocketScene className="hang-pocket">
        {(tall) => (
          <>
            {view.phase === "over" ? <Last view={view} table={table} me={me} tall={tall} /> : <Round key={`${scene}:${table.gameNo}`} view={view} table={table} me={me} tall={tall} send={send} live={!changing} early={scene === first && !changing} />}
            {next !== first && !table.calm && <Surge key={next} half={changing ? "in" : "out"} />}
          </>
        )}
      </PocketScene>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* One ride                                                            */
/* ------------------------------------------------------------------ */

function Round({ view, table, me, tall, send, live, early }: { view: View; table: TableView; me: SeatView; tall: number; send: (move: Move) => Promise<SendResult>; /** Not while the next ride's wave is already on its way. */ live: boolean; early: boolean }) {
  const { phase, show, sign, boats } = view;
  const { calm } = table;
  const showing = phase === "show" && !!show;

  /* Who is in the lake: everybody who was there when the ride began, and whoever is held although they have left. */
  const seated = table.seats.filter((s) => !s.gone || s.id === view.mine || show?.holds[s.id] !== undefined || Object.values(show?.holds ?? {}).includes(s.id));
  const [cast, setCast] = useState(() => seated.map((s) => s.id));
  if (seated.some((s) => !cast.includes(s.id))) setCast(table.seats.map((s) => s.id).filter((id) => cast.includes(id) || seated.some((s) => s.id === id)));

  const facts = table.seats.map((s) => `${s.id} ${s.avatar}`).join("|");
  const shapes = useMemo(() => Object.fromEntries(facts.split("|").map((f) => [f.split(" ")[0], shapeFor(Number(f.split(" ")[1]))])), [facts]);
  const names = table.seats.map((s) => s.name).join("\n");
  const nameOf = useMemo(() => {
    const [ids, all] = [facts.split("|").map((f) => f.split(" ")[0]), names.split("\n")];
    return (id: PlayerId) => all[ids.indexOf(id)] ?? "Someone";
  }, [facts, names]);
  const riders = Object.keys(show?.result.depth ?? {}).length;
  const { labels, room } = useMemo(() => {
    const [ids, all] = [facts.split("|").map((f) => f.split(" ")[0]), names.split("\n")];
    const label = (name: string) => labelFor(name, all, riders > 5 ? 92 : 128, 0, riders > 5 ? 14 : 15);
    const you = label("You");
    const list = ids.map((id, i) => [id, label(all[i])] as const);
    // Room for a name and for "You", whoever's phone this is: then the picture is the same on all of them.
    return { labels: Object.fromEntries(list.map(([id, l]) => [id, id === me.id ? you : l])), room: Object.fromEntries(list.map(([id, l]) => [id, Math.max(l.half, you.half)])) };
  }, [facts, names, riders, me.id]);
  const stage = useMemo(
    () => directPocket(cast, boats, show ? { ...show, sign } : null, tall, shapes, room),
    [cast, boats, show, sign, tall, shapes, room],
  );
  const { riding, times } = stage;
  const here = table.seats.filter((s) => !s.gone).map((s) => s.id).join(" ");

  const moments = useMemo(() => {
    if (!showing || !show) return [];
    const list = momentsOf(stage, { holds: show.holds, result: show.result, sign, here: here.split(" "), name: nameOf }, calm);
    return stage.riding.length ? [...list, { at: stage.times!.points + MINE_AFTER, name: "mine" }] : list;
  }, [showing, show, sign, stage, here, nameOf, calm]);

  const whole = useRef<HTMLDivElement>(null);
  const { past, line } = useMoments(table, moments, `${view.ride}:${phase}`, (what) => {
    const [name, of] = what.split(":");
    // A hand on my own head. Phones that can, say so.
    if (name === "slap" && show?.holds[show.result.order[Number(of)]] === me.id) buzz(35);
    if (name === "fade") whole.current?.animate?.([{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], { duration: FADE_HALF * 2000 });
  });
  useEffect(() => {
    if (calm) whole.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_HALF * 1000 });
  }, [calm]);

  /* ---- my hand ---- */
  const asked = live && !table.over && (phase === "grab" || phase === "call");
  const calling = phase === "call";
  // Grabbing what I already have is staying: once the captain has called, that has to be said too.
  const [{ on: mine, sure }, want] = useWish<{ on?: Hold; sure: boolean }>(table, { on: view.mine, sure: !!view.sure }, ({ on }) => send({ type: "grab", on: on! }));
  const settled = mine !== undefined && (!calling || sure);
  /** What there is to see for a moment: the arm that I have just sent out, or the reason why it stays where it is. */
  const [glimpse, setGlimpse] = useState<{ of: "arm" | "reason"; n: number } | null>(null);
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    if (!glimpse) return;
    const timer = setTimeout(() => setGlimpse(null), glimpse.of === "arm" ? SEEN_MS : REASON_MS);
    return () => clearTimeout(timer);
  }, [glimpse]);
  const seen = asked && mine !== undefined && (peek || glimpse?.of === "arm") ? mine : undefined;
  const barred = asked ? (view.barred ?? null) : null;
  const grabbing: Grabbing | null = asked
    ? {
        seen,
        not: barred === null ? null : { on: barred, why: isBoat(barred) ? "Wet hands" : cast.length > 6 ? "Not twice" : "Not twice in a row" },
        pick: (on) => {
          want({ on, sure: true });
          setGlimpse((g) => ({ of: "arm", n: (g?.n ?? 0) + 1 }));
        },
        refuse: () => setGlimpse((g) => ({ of: "reason", n: (g?.n ?? 0) + 1 })),
      }
    : null;

  /* ---- words ---- */
  const nobody = calling && !!view.counted && view.counted.boat + view.counted.boat2 === 0;
  const all = table.seats.map((s) => s.name);
  const short = (id: PlayerId) => (ems(nameOf(id)) > 9 ? shortName(nameOf(id), all) : nameOf(id));
  const held = (h: Hold) => (h === "boat" ? (boats === 2 ? "the red boat" : "the boat") : h === "boat2" ? "the blue boat" : h === me.id ? "yourself" : short(h));
  const thinking = table.seats.filter((s) => !s.gone && s.id !== me.id && !view.in.includes(s.id)).map((s) => s.id);
  const rule = sign === "bridge" ? "Third or further back gets knocked off." : sign === "ramp" ? "Second in line gets 3 extra." : null;

  let words: { title: string; hint?: string | null; tone?: "bad" | "won" };
  if (asked) {
    const title = seen !== undefined ? `Hanging on to ${held(seen)}.` : settled ? "Hands under water." : calling ? (mine === undefined ? "Grab something, quick." : nobody ? "Nobody has the boat." : "Stay or switch?") : view.ride === view.rides ? "Last ride. Grab well." : "What do you grab?";
    const reason = glimpse?.of === "reason" && barred !== null ? (isBoat(barred) ? "You had it alone last time. Let your hands dry." : `You held on to ${short(barred)} last time.`) : null;
    const hint = reason ?? (settled ? (thinkingLine(thinking, short) ?? "You can still change your mind.") : calling && boats === 2 ? `Red has ${view.counted?.boat ?? 0}, blue has ${view.counted?.boat2 ?? 0}.` : rule ?? (view.times > 1 ? "Everything counts double now." : calling ? (nobody ? "Somebody do something." : "Look around. Somebody just went pale.") : view.ride === 1 ? "The further from the boat, the more it pays." : "Tap the boat, or tap somebody."));
    words = { title, hint, tone: nobody && !settled ? "bad" : undefined };
  } else if (!showing) {
    words = { title: view.counting ? "The captain counts." : "Hands off.", hint: view.counting ? "How many hands are on his rope?" : view.mine === undefined ? "You didn't grab anything, so you float." : "Too late to change it now." };
  } else if (past("mine")) {
    const { won, how } = mineLine(show, me.id, view.times);
    words = { title: won, hint: how, tone: (show.result.points[me.id] ?? 0) > 0 ? "won" : undefined };
  } else words = { title: line ?? (past("go") || !times ? "" : "Who has whom?") };

  /* ---- the wave that changes the picture ---- */
  const wave = useRef<HTMLDivElement>(null);
  const roll = useCallback(
    (t: number) => {
      const since = t - (times?.wave ?? Infinity);
      const breaks = showing && since > 0 && since < 2 * WAVE_HALF && !table.paused;
      put(wave.current, "display", breaks ? "block" : "none");
      if (breaks) put(wave.current, "transform", move(0, waveY(since, tall)));
    },
    [times, showing, tall, table.paused],
  );
  useFrames(table, roll);

  return (
    <>
      <Evening shore={stage.shore} under={past("cut")} />
      <div ref={whole} className="absolute inset-0">
        <PocketLake view={view} table={table} me={me.id} stage={stage} cast={cast} past={past} grabbing={grabbing} early={early} />
        {showing && riding.length > 0 && <PocketRide view={view} table={table} me={me.id} stage={stage} past={past} labels={labels} />}
      </div>
      <Words key={showing ? words.title : phase === "lock" ? "lock" : "ask"} {...words} />
      {asked && mine !== undefined && (
        <div className="hang-planks">
          <Pad testid="look" className="hang-plank" onDown={() => setPeek(true)} onUp={() => setPeek(false)}>
            Hold to look
          </Pad>
          {calling && !settled && (
            <button type="button" data-testid="stay" className="hang-plank" data-gold="" onClick={() => want({ on: mine, sure: true })}>
              Stay
            </button>
          )}
        </div>
      )}
      {showing && !calm && <Surge ref={wave} />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

function Last({ view, table, me, tall }: { view: View; table: TableView; me: SeatView; tall: number }) {
  const { results } = table;
  const first = results?.places.filter((p) => p.place === 1).map((p) => p.id) ?? [];
  const mine = view.scores[me.id] ?? 0;
  const alone = first.length === 1 && first[0] === me.id && mine > 0;
  const horizon = Math.round(tall * 0.3);
  const shore = useMemo(() => ({ tall, horizon, dock: horizon, boat: 1, far: horizon, first: horizon, last: tall }), [tall, horizon]);
  return (
    <>
      <Evening shore={shore} />
      <PocketLast view={view} table={table} me={me.id} shore={shore} />
      <Words title={alone ? `You win with ${mine}.` : `${results?.headline ?? "Back on dry land"}`.replace(/([^.])$/, "$1.")} tone={alone ? "won" : undefined} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** So wide can a line be. */
const LINE = WIDE - 28;

/** What is going on, in the dark part of the sky: one line, or two if it is long. */
function Words({ title, hint, tone }: { title: string; hint?: string | null; tone?: "bad" | "won" }) {
  const one = LINE / ems(title);
  const size = one >= 23 ? Math.min(29, one) : clamp((1.76 * LINE) / ems(title), 20, 24);
  // Rather a little smaller than a second line with one word in it.
  const small = hint ? LINE / ems(hint) : 17;
  return (
    <div className="hang-words" role="status" data-tone={tone}>
      <h1 style={{ fontSize: `${size / 16}rem` }} className={cx(one >= 23 && "whitespace-nowrap")}>
        {title}
      </h1>
      {hint && <p style={{ fontSize: `${(small >= 14.5 ? Math.min(17, small) : 16) / 16}rem` }}>{hint}</p>}
    </div>
  );
}
