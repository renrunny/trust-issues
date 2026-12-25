"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { TableView, TvProps } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { fx, useMusic, type Song } from "@/party";
import { HatArt, puffs, SheepArt } from "./animals";
import { INK } from "@/components/cast/ink";
import { Closeup } from "./Closeup";
import { Column, Rolling } from "./Column";
import { Ending } from "./Ending";
import { COUNT, TALLY, VERDICT } from "./engine";
import { Farm } from "./Farm";
import "./kevin-no.css";
import { noise, useNight } from "./noises";
import type { View } from "./rules";
import { move, useMoments, useShown, VIEW, WIPE_HALF, WOOL_HOLDS, type Moment } from "./scene";
import { barkMoments } from "./stage";
import { besidePen, penOf } from "./yard";

/** The hub shows the box for this long when a game begins. */
const SPLASH = 2.1;
/** He looks at them for this long before he says anything. */
const TALLY_SAYS = TALLY.line + 0.3;
const VERDICT_SAYS = VERDICT.line + 0.4;
/** How long the name of a field stays up in calm mode. */
const SHEET = 1.3;
/** The first half of the rule for the last bark, then the second. */
const ALSO = 7;

/** A field that has only just begun opens with its name. A TV that is switched on in the middle of it goes straight to the sheep. */
const justBegan = ({ phase, bark, settling }: View, { clock, serverNow }: TableView): boolean => phase === "place" && bark === 1 && !settling && !!clock && clock.total - (clock.deadline - serverNow()) < 1600;

export function Tv(props: TvProps<View>) {
  const { view, table, scene, changed } = useShown(props.view, props.table);
  const [fresh] = useState(() => justBegan(props.view, props.table));
  const { field, phase } = props.view;
  const next = phase === "over" ? field.of + 1 : field.no;
  return (
    <>
      {view.phase === "over" ? <Ending key="over" view={view} table={table} /> : <Field key={scene} view={view} table={table} early={!changed} />}
      {(changed || fresh) && <Wool key={`wool ${next}`} title={phase === "over" ? null : field} wait={changed ? null : table.calm ? 0 : SPLASH} calm={props.table.calm} />}
    </>
  );
}

/** One field, from its name to Kevin's verdict on it. */
function Field({ view, table, early }: { view: View; table: TableView; early: boolean }) {
  const { phase, bark, field, last, tally, show, kevin, settling } = view;
  const { calm } = table;
  const placing = phase === "place" || phase === "lock";

  // The first bark of a field begins without sheep: they come in while its name is leaving.
  const [intro] = useState<number | null>(() => (justBegan(view, table) ? (early && !calm ? SPLASH : 0) + WOOL_HOLDS + 0.25 : null));
  const [open, setOpen] = useState(intro === null);
  useEffect(() => {
    if (intro === null) return;
    const timer = setTimeout(() => {
      setOpen(true);
      fx.creak(0, 0.35, 0.1);
    }, (intro - 0.3) * 1000);
    return () => clearTimeout(timer);
  }, [intro]);

  const moments = useMemo((): Moment[] => {
    if (phase === "bark") {
      const list = barkMoments(view);
      // More of them the more of them run.
      const moved = view.show?.by.filter(Boolean).length ?? 0;
      const when = (name: string) => list.find((m) => m.name === name)?.at ?? Infinity;
      for (let i = 0; i < Math.min(9, moved); i++) {
        const at = when("woof") + 0.3 + i * (0.34 - i * 0.012);
        // Nobody says anything while Kevin is thinking about it in the gate.
        if (at < when("gate") - 0.2 || at > when("home") + 0.3) list.push({ at, name: `baa:${i + bark * 7}` });
      }
      return list.sort((a, b) => a.at - b.at);
    }
    const at = (list: readonly (readonly [string, number])[]): Moment[] => list.map(([name, t]) => ({ name, at: t }));
    if (phase === "place" && last) return at([["also", settling ? 0 : ALSO]]);
    if (phase === "tally" && field.no === field.of) return at([["count", COUNT.count], ["hat", COUNT.count + 0.62], ["family", COUNT.family]]);
    if (phase === "tally") return at([["count", TALLY.count], ["shut", TALLY.count + 0.35], ["hat", TALLY.count + 0.45], ["family", TALLY.family], ["kevin", TALLY.kevin], ["turn", TALLY.kevin + 0.25], ["chew", TALLY.kevin + 0.75], ["chew", TALLY.kevin + 1.1], ["says", TALLY_SAYS]]);
    if (phase === "verdict") return at([["turn", VERDICT.kevin + 0.25], ["chew", VERDICT.kevin + 0.85], ["says", VERDICT_SAYS]]);
    return [];
  }, [phase, view, last, field, bark, settling]);
  const heard = useMoments(table, moments, `${table.step}:${phase}`, (what, of) => {
    if (what === "hat" && !tally?.kevin && field.no < field.of) return;
    noise(view, what, of, calm);
  });
  const past = (name: string) => (name === "open" ? open : heard(name));

  /* ---- what the room hears ---- */
  const evening = field.scene === "evening";
  let song: Song | null = evening ? "night" : "oompah";
  if (last || phase === "verdict") song = null;
  else if (phase === "bark" && !past("line")) song = null;
  else if (phase === "tally" && past("family")) song = null;
  useMusic(table, song, phase === "lock" ? "tense" : "easy");
  useNight(table, last);
  const out = placing ? view.in.length : 0;
  useEffect(() => {
    if (out > 0) fx.creak(0, 0.2, 0.09);
  }, [out]);

  /* ---- the one line ---- */
  let line = "";
  if (phase === "place") line = last && past("also") ? (view.also ?? view.line) : view.line;
  else if (phase === "lock") line = "Ears up.";
  else if (phase === "bark") line = past("line") ? view.line : past("woof") && show?.dogs.length ? "" : "Ears up.";
  else if (phase === "tally") line = field.no === field.of || past("says") ? view.line : "";
  else if (phase === "verdict") line = past("says") ? view.line : "";

  // Kevin fills the picture from the first moment of his verdict on: nobody wants to see him get up for it.
  const verdict = phase === "verdict";
  const large = verdict || (phase === "tally" && field.no < field.of && past("kevin"));
  const veil = kevin !== null && (view.dressed.includes(kevin) || !!show?.dressed.includes(kevin));
  // A TV that is switched on during a pause comes in on the first picture of every entrance, and has to get past those before it can hold still.
  const [ran, setRan] = useState(!table.paused);
  if (!ran && !table.paused) setRan(true);
  // While there is nothing to say there is no plank either. The last words stay on it until it has faded.
  const [said, setSaid] = useState(line);
  if (line && line !== said) setSaid(line);

  return (
    <div className="kevin-no-tv" data-calm={calm ? "" : undefined} data-paused={table.paused && ran ? "" : undefined}>
      <Column view={view} table={table} past={past} />
      <Farm view={view} table={table} past={past} intro={intro} sign={phase === "tally" && !large && tally && past("count") && <Count view={view} calm={calm} hat={past("hat")} />}>
        {large && <Closeup scene={field.scene} where={verdict ? (view.home ? "bed" : "hill") : tally?.kevin ? "in" : "out"} table={table} veil={veil} at={verdict ? VERDICT.kevin : TALLY.kevin} line={past("says")} />}
      </Farm>
      <p className="kevin-no-plank" data-on={line ? "" : undefined}>
        <span key={said} className={calm ? "animate-fade" : "kevin-no-says"} style={{ fontSize: `${Math.min(2, 51 / ems(said || " "))}rem` }}>
          {said}
        </span>
      </p>
    </div>
  );
}

/** How many are in, and whether he is, on a sign next to the pen. No words: the numbers do it. */
function Count({ view, calm, hat }: { view: View; calm: boolean; hat: boolean }) {
  const { tally, field, kevin } = view;
  if (!tally) return null;
  const plot = besidePen(field.map);
  // The last field is counted from further away.
  const large = field.no === field.of ? 1.25 : 1;
  const [w, h] = [150 * large, (tally.kevin ? 112 : 66) * large];
  const x = plot.w < 200 ? plot.x + plot.w / 2 : plot.x0 === "left" ? plot.x + w / 2 : plot.x + plot.w - w / 2;
  const y = plot.y0 === "top" ? plot.y + h / 2 : plot.y + plot.h - h / 2 - 16 * large;
  let at = { x: Math.min(VIEW.w - w / 2 - 6, Math.max(w / 2 + 6, x)), y: Math.min(VIEW.h - h / 2 - 26, Math.max(h / 2 + 8, y)) };
  // The camera is close, and next to such a pen the yard goes on beyond the edge of the map.
  const p = penOf(field.map);
  if (p.upright && !calm && field.scene !== "evening") at = { x: p.side === "left" ? -w / 2 - 16 : VIEW.w + w / 2 + 16, y: p.y + p.h / 2 };
  const his = 10 * (kevin !== null && view.dressed.includes(kevin) ? 2 : 1) * field.times;
  return (
    <div className="kevin-no-at" style={{ zIndex: 950, transform: move(at.x, at.y) }}>
      <div className="kevin-no-sign" style={{ "--large": large } as CSSProperties}>
        <div className="kevin-no-board animate-pop">
          <p>
            <svg viewBox="-52 -76 100 84" data-legs="0" data-head="up" aria-hidden>
              <SheepArt />
            </svg>
            <strong>
              <From0 to={tally.sheep} calm={calm} />
            </strong>
          </p>
          {tally.kevin && (
            <p data-his="" className={hat ? "animate-pop" : "invisible"}>
              <svg viewBox="-34 -62 68 72" aria-hidden>
                <HatArt />
              </svg>
              <strong>+{his}</strong>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function From0({ to, calm }: { to: number; calm: boolean }) {
  const [n, setN] = useState(calm ? to : 0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setN(to));
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <Rolling to={n} seconds={0.65} calm={calm} />;
}

/**
 * Somebody walks past the camera and stops for a moment: on that side is the
 * name of the next field, and behind it, another field. `wait` is how long the
 * hub still shows the box at the start of a game, or null if the wool has to
 * come in first. In calm mode it is a sheet of paper that is simply there, and
 * then it isn't.
 */
function Wool({ title, wait, calm }: { title: View["field"] | null; wait: number | null; calm: boolean }) {
  const h = VIEW.h + 60;
  const on = wait === null ? WIPE_HALF : 0;
  const off = on + (wait ?? 0) + (title ? WOOL_HOLDS : 0);
  const [read, setRead] = useState(false);
  useEffect(() => {
    if (!calm) return;
    const timer = setTimeout(() => setRead(true), SHEET * 1000);
    return () => clearTimeout(timer);
  }, [calm]);
  if (calm && (read || !title)) return null;
  return (
    <div className="kevin-no-wipe" aria-hidden>
      <div className={cx("kevin-no-fleece", calm && "kevin-no-sheet")} style={calm ? undefined : { animation: `${on ? `kevin-no-wool-on ${on}s ease-out backwards, ` : ""}kevin-no-wool-off ${WIPE_HALF}s ease-in ${off}s forwards` }}>
        {!calm && (
          <svg viewBox={`-60 -30 1140 ${h}`}>
            <path d={puffs(510, VIEW.h / 2, 510, 420, 22, 0.56)} fill="#fff" stroke={INK} strokeWidth="9" />
            <rect x="70" y="-30" width="880" height={h} fill="#fff" />
            <path d="M180 90q50 -44 104 -12M210 500q52 -42 106 -10M700 80q56 -40 110 -8M640 510q56 -40 110 -8" fill="none" stroke={INK} strokeOpacity="0.14" strokeWidth="10" strokeLinecap="round" />
          </svg>
        )}
        {title && (
          <>
            <span>
              Field {title.no} of {title.of}
            </span>
            <strong style={{ fontSize: `${Math.min(5.6, 46 / ems(title.name))}rem` }}>{title.name}</strong>
          </>
        )}
      </div>
    </div>
  );
}
