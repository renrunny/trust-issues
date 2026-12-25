"use client";

import { useEffect, useRef } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { cue } from "@/hub/kit";
import { bell, brass, Gain, fx, hiss, Line, marimba, NameTag, place, ranked, Scene, tuba, useBeats, useMusic } from "@/party";
import { Case, type Tile } from "./Case";
import { ALPHABET, culprits, inDanger, LATE_FROM, type Written } from "./engine";
import { Finale } from "./Finale";
import { ALONE, Blame, Fire, LAST, MARK, TILE } from "./Fire";
import { answerLine, backLine, blameLine, guessLine, reliefLine, verdict, writeLine } from "./lines";
import "./not-the-e.css";
import { Note, People, type Person } from "./People";
import { Press, Rails } from "./Press";
import { HOME, Return, voteLands } from "./Return";
import type { View } from "./rules";
import { answerTimes, BACK, fireTimes, landings } from "./show";
import { blocksOf, COUNTER, CROWD, LINE_Y, NAME_Y, onTheRight, RAIL_Y, railOf, rowOf, skyline, writerSpot, type Spot } from "./stage";
import { Wall } from "./Wall";
import { Bucket } from "./world";

/* ------------------------------------------------------------------ */
/* The script: what happens when, in seconds on the playhead           */
/* ------------------------------------------------------------------ */

interface Moment {
  at: number;
  what: "stamp" | "face" | "turn" | "points" | "land" | "roll" | "drum" | "flame" | "fall" | "out" | "dark" | "wake" | "spark" | "blame" | "mark" | "vote" | "rise" | "line" | "home";
  n: number;
}

/** Seconds until the first letter of a clue is stamped. Before the first one of a round the wall changes places, before the others the writers do. */
const enterAt = (n: number): number => (n === 1 ? 0.75 : 0.45);

function scriptOf(view: View): Moment[] {
  const { phase, reading, answer, fire, back, locked } = view;
  const list: Moment[] = [];
  const add = (at: number, what: Moment["what"], n = 0) => void list.push({ at, what, n });
  if (phase === "guess" && reading && !locked) {
    const long = Math.max(...reading.clues.map((c) => c.text.length));
    for (let i = 0; i < long; i++) add(enterAt(reading.n) + i * 0.06, "stamp", i);
  }
  if (phase === "answer" && reading && answer) {
    const t = answerTimes(view.round);
    Object.keys(answer.picks).forEach((_, i) => add(t.faces + i * 0.05, "face", i));
    add(t.turn, "turn");
    add(t.points, "points");
    if (view.round < view.rounds) landings(reading.clues.reduce((n, c) => n + c.text.length, 0)).forEach((at, i) => add(t.points + at, "land", i));
  }
  if (phase === "burn" && fire) {
    const t = fireTimes(fire.ash.length, fire.clues.length > 0);
    const last = t.flames.length - 1;
    add(t.drum, "drum");
    // The drum is played in short stretches, so that a pause and the dark can cut it dead.
    for (let i = 0; t.drum + i * 0.22 < t.dark - 0.1; i++) add(t.drum + i * 0.22, "roll", i);
    t.flames.forEach((at, i) => {
      const own = i === last ? LAST : TILE;
      add(at, "flame", i);
      add(at + own.fall, "fall", i);
      add(at + own.out, "out", i);
    });
    add(t.dark, "dark");
    add(t.dark + ALONE.wake, "wake");
    add(t.dark + ALONE.spark, "spark");
    add(t.blame, "blame");
    add(t.blame + MARK.to, "mark");
  }
  if (phase === "back" && back) {
    Object.keys(back.votes).forEach((_, i) => add(voteLands(i), "vote", i));
    add(BACK.rise, "rise");
    add(BACK.rise + 0.75, "line");
    add(HOME, "home");
  }
  return list.sort((a, b) => a.at - b.at);
}

/** Two octaves of a major scale: a letter that is hit again and again plays its way up. */
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];

function play(m: Moment, view: View): void {
  const { reading, answer, fire } = view;
  if (m.what === "stamp") fx.thud(0, 0.34);
  else if (m.what === "face") fx.pop(0, 0.16);
  else if (m.what === "turn") {
    if (answer?.right.length) bell(answer.right.length > 1 ? 79 : 76, 0, 0.3);
    else tuba(36, 0.05, 0.42);
  } else if (m.what === "land" && reading) {
    const all = [...view.solved.flatMap((s) => s.clues), ...reading.clues].map((c) => c.text).join("");
    const now = all.length - reading.clues.reduce((n, c) => n + c.text.length, 0) + m.n;
    const uses = [...all.slice(0, now + 1)].filter((c) => c === all[now]).length;
    marimba(60 + (SCALE[uses - 1] ?? 26), 0, 0.3);
  } else if (m.what === "roll") fx.drumroll(0, 0.22, 0.07 + m.n * 0.011);
  else if (m.what === "flame" && fire) {
    if (m.n < fire.ash.length - 1) {
      hiss({ len: 0.4, f: 1800, to: 700, gain: 0.3, q: 0.5 });
      fx.pop(0, 0.14);
    } else {
      fx.boom(0, 0.6);
      hiss({ at: 0.05, len: 0.9, f: 900, to: 300, gain: 0.3, q: 0.4 });
      brass(41, 0.02, 0.2);
      brass(36, 0.02, 0.18);
    }
  } else if (m.what === "fall" && fire && m.n === fire.ash.length - 1) fx.crash(0, 0.14);
  else if (m.what === "out" && fire && m.n < fire.ash.length - 1) fx.knock(0.2, 0.2);
  else if (m.what === "spark") hiss({ len: 0.25, f: 5200, gain: 0.12, q: 0.8 });
  else if (m.what === "blame") {
    if (fire?.clues.length) {
      tuba(43, 0, 0.42);
      tuba(38, 0.42, 0.45);
    } else cue("crickets");
  } else if (m.what === "mark") fx.pop(0, 0.2);
  else if (m.what === "vote") fx.pop(0, 0.18);
  else if (m.what === "rise") fx.creak(0, 0.5, 0.1);
  else if (m.what === "line") for (let i = 0; i < 6; i++) fx.knock(0.12 + i * 0.105, 0.2);
  else if (m.what === "home") {
    fx.knock(0, 0.4);
    fx.fanfare(0.08, 0.16);
  }
}

/* ------------------------------------------------------------------ */
/* The picture                                                         */
/* ------------------------------------------------------------------ */

const byLetters = (clues: readonly Written[]): { by: PlayerId; text: string }[] => clues.flatMap((c) => [...c.text].map((text) => ({ by: c.by, text })));

/** Who is behind the counter when the TV says whose fault it was: everybody, or in a crowd the ones who had a hand in it. */
function witnesses(table: TableView, who: readonly PlayerId[]): Record<PlayerId, Spot> {
  const all = table.seats.map((s) => s.id);
  const cast = all.length < CROWD ? all : [...who.slice(0, 4), ...all.filter((id) => !who.includes(id))].slice(0, 5);
  const inOrder = all.filter((id) => cast.includes(id));
  const spots = rowOf(inOrder.length, 232);
  return Object.fromEntries(inOrder.map((id, i) => [id, spots[i]]));
}

export function Tv({ view, table }: TvProps<View>) {
  const { phase, round, rounds, reading, answer, fire, back, solved, locked } = view;
  const { seats, calm } = table;
  const late = round >= LATE_FROM;

  const script = scriptOf(view);
  // "locked" starts a short clock of its own in the same step. The picture stays as it is.
  const beat = useBeats(
    table,
    script.map((m) => m.at),
    (i) => script[i] && play(script[i], view),
    `${table.step}:${locked}`,
  );
  const passed = (what: string, n = 0) => script.some((m, i) => i < beat && m.what === what && m.n === n);
  const count = (what: string) => script.filter((m, i) => i < beat && m.what === what).length;

  const quiet = phase === "burn" || (phase === "guess" && late) || (phase === "answer" && late && !passed("points"));
  useMusic(table, quiet ? null : "walk", phase === "write" ? "soft" : phase === "guess" || phase === "answer" ? "tense" : "easy");

  // A note lands on the counter for everybody who has sent or voted.
  const notes = phase === "write" || phase === "vote" ? view.in.length : 0;
  const had = useRef(notes);
  useEffect(() => {
    if (notes > had.current) fx.slap(0, 0.22);
    had.current = notes;
  }, [notes]);

  /* ---- the case ---- */
  const before = solved.flatMap((s) => s.clues);
  const landed = phase === "answer" ? count("land") : 0;
  const counting = round < rounds && (phase === "guess" || phase === "answer");
  const counted = fire ? fire.clues : counting ? [...before, ...byLetters(reading?.clues ?? []).slice(0, landed)] : [];
  const sky = skyline(counted, fire ? "fire" : "reading");
  const danger = counting ? inDanger(counted, view.alive) : [];
  const ash = fire?.ash ?? [];
  const last = ash.length - 1;
  const drum = passed("drum");
  const tiles = Object.fromEntries(
    [...ALPHABET].map((letter): [string, Tile] => {
      const k = ash.findIndex((a) => a.letter === letter);
      const killers = view.blame[letter] ?? [];
      const uses = sky.uses[letter] ?? 0;
      const rise = uses * sky.per;
      const plain: Tile = { state: "here", uses, rise, hot: danger.includes(letter), shake: false, killers: [] };
      if (k >= 0) {
        if (k === last && passed("dark")) return [letter, passed("fall", k) ? { ...plain, uses: 0, state: "gap", hot: false, killers: passed("mark") ? killers : [] } : { ...plain, uses: 0, state: "out", hot: false }];
        if (passed("fall", k)) return [letter, { ...plain, uses: 0, state: "gap", hot: false, killers }];
        return [letter, { ...plain, state: passed("flame", k) ? "charred" : "here", hot: drum || uses > 0, shake: drum && !calm }];
      }
      if (back?.letter === letter && !passed("home")) return [letter, { ...plain, state: "gap", killers }];
      if (view.burnt.includes(letter)) return [letter, { ...plain, state: "gap", killers }];
      return [letter, fire && drum ? { ...plain, uses: 0, rise: 0, hot: false } : plain];
    }),
  );
  const burnt = view.burnt.length - ash.filter((_, i) => !passed("out", i)).length;

  /* ---- the people ---- */
  const writers = reading?.clues.map((c) => c.by) ?? [];
  const blocks = blocksOf(reading?.clues ?? []);
  const paid = passed("points");
  const turned = passed("turn");
  const asked = answer ? seats.filter((s) => !s.gone && !reading?.by.includes(s.id)).length : 0;
  const right = answer?.right.length ?? 0;
  const doomed = ash[last];
  const guilty = doomed ? culprits(doomed) : [];
  const relief = fire ? reliefLine(view.alive) : null;
  const seen = fire ? witnesses(table, doomed?.who.map((w) => w.by) ?? []) : {};
  const row = rowOf(seats.length);
  const spotOf = Object.fromEntries(seats.map((s, i) => [s.id, row[i]]));
  const podium = phase === "over" ? podiumOf(table, view.scores) : {};
  const best = Math.max(0, ...Object.values(view.scores));

  const people = seats.map((s, i): Person => {
    const home = { id: s.id, spot: spotOf[s.id], up: false, mood: "idle" as const };
    if (phase === "write") return { ...home, up: true, mood: view.in.includes(s.id) ? "sly" : "think" };
    if (phase === "vote") {
      // They argue in pairs, until they have voted.
      return { ...home, up: true, mood: view.in.includes(s.id) ? "sly" : "point", flip: !view.in.includes(s.id) && (i % 2 === 1 || i === seats.length - 1) };
    }
    if (phase === "back") return { ...home, up: true, mood: passed("home") ? "win" : passed("rise") ? "shock" : "think" };
    if (phase === "over") return { ...home, spot: podium[s.id], up: true, ...ending(view, s.id, best) };
    if (reading) {
      const w = writers.indexOf(s.id);
      if (w < 0) return home;
      const spot = writerSpot(w, writers.length);
      const mood = !turned ? "idle" : asked > 0 && right === asked ? "win" : right ? "happy" : "sad";
      const empty = paid && round < rounds;
      return { ...home, spot, up: true, mood, flip: onTheRight(w, writers.length), hand: empty ? undefined : { x: railOf(blocks, w, writers.length).hand, y: RAIL_Y + 6 } };
    }
    if (fire) {
      const spot = seen[s.id];
      if (!spot || !passed("flame", last)) return { ...home, spot: spot ?? home.spot };
      if (!passed("blame")) return { ...home, spot, up: true, mood: "shock" };
      if (!guilty.length) return { ...home, spot, up: true, mood: "deadpan" };
      if (guilty.includes(s.id)) return { ...home, spot, up: true, mood: "shock" };
      const at = guilty.map((id) => seen[id]?.x ?? 0).sort((a, b) => Math.abs(a - spot.x) - Math.abs(b - spot.x))[0];
      return { ...home, spot, up: true, mood: "point", flip: at < spot.x };
    }
    return home;
  });

  const line =
    phase === "write"
      ? writeLine(round, rounds, view.alive)
      : phase === "guess"
        ? guessLine(round)
        : phase === "answer"
          ? turned
            ? answerLine(view.wall[answer!.at], right, asked)
            : guessLine(round)
          : phase === "vote"
            ? "One letter comes back. Argue."
            : phase === "back"
              ? passed("line")
                ? backLine(back!.letter, view.blame, seats)
                : Object.keys(back!.votes).length
                  ? "The votes are in."
                  : "Nobody voted. The bucket decides."
              : phase === "over"
                ? verdict(view.alive, view.blame, seats)
                : null;

  return (
    <Scene>
      {phase === "over" ? <Finale view={view} table={table} /> : <Wall key={round} view={view} table={table} up={phase === "burn"} faces={count("face")} turned={turned} paid={paid} />}

      {reading && <Rails key={`rail:${round}:${reading.n}`} blocks={blocks} of={writers.length} down={paid && round < rounds} />}
      <People table={table} people={people} />
      {(phase === "write" || phase === "vote") && seats.map((s) => view.in.includes(s.id) && <Note key={s.id} spot={spotOf[s.id]} />)}

      <Bucket part="back" full={burnt / 25} hot={(phase === "vote" || (phase === "back" && !passed("home"))) && !calm} />
      <Case table={table} tiles={tiles} slow={phase === "burn" || phase === "write"} />
      <Bucket part="front" full={burnt / 25} />

      {reading && (
        <Press
          key={`press:${round}:${reading.n}`}
          table={table}
          blocks={blocks}
          enter={phase === "guess" ? enterAt(reading.n) : 0}
          hum={late}
          landing={phase === "answer" && round < rounds ? { before, lift: answerTimes(round).points, at: landings(blocks.length).map((at) => answerTimes(round).points + at) } : null}
        />
      )}
      {reading &&
        writers.map((id, w) => {
          const spot = writerSpot(w, writers.length);
          return (
            <div key={id} className="party-at" style={{ zIndex: 32, transform: place(spot.x, NAME_Y) }}>
              <span className="not-the-e-named absolute">
                <NameTag table={table} id={id} width={writers.length > 1 ? 180 : 210} size={1.7} />
              </span>
              {paid && (
                <span className="absolute" style={{ left: "5.2rem", top: "1.25rem" }}>
                  <Gain key={`${round}:${reading.n}`} n={answer!.points[id] ?? 0} size={3.2} />
                </span>
              )}
            </div>
          );
        })}

      {fire && (
        <>
          <Fire table={table} times={fireTimes(ash.length, fire.clues.length > 0)} ash={ash} sky={sky} passed={passed} />
          {passed("blame") && doomed && (
            <>
              <div className="not-the-e-verdict not-the-e-pop absolute inset-x-0 top-[0.6rem] flex flex-col items-center gap-1" style={{ zIndex: 70 }}>
                <Line size={!guilty.length ? 2.6 : relief ? 2.8 : 3.4}>{blameLine(doomed, guilty, seats)}</Line>
                {relief && <Line size={1.5}>{relief}</Line>}
              </div>
              <Blame table={table} ash={doomed} spots={seen} times={fireTimes(ash.length, fire.clues.length > 0)} marked={passed("mark")} />
            </>
          )}
        </>
      )}
      {back && <Return table={table} letter={back.letter} votes={back.votes} killers={view.blame[back.letter] ?? []} spots={spotOf} home={passed("home")} />}

      {line && (
        <div className="absolute inset-x-0 flex items-center justify-center" style={{ top: `${(phase !== "over" ? LINE_Y : view.best?.gem || view.best?.dud ? 141 : 116) / 16}rem`, zIndex: 34 }}>
          <Line key={line} size={1.9} className="not-the-e-pop" tone={turned && right > 0 && right === asked ? "mint" : undefined}>
            {line}
          </Line>
        </div>
      )}
      {phase === "write" && (
        <>
          <Side left>
            Round {round} of {rounds}
          </Side>
          {round < rounds && (
            <Side>
              5 letters burn
              <br />
              after this
            </Side>
          )}
        </>
      )}
      {reading && phase === "guess" && (
        <Side left={writers.length < 2}>
          {reading.n} of {reading.of}
          {view.worth > 1 && <span className="text-gold"> x{view.worth}</span>}
        </Side>
      )}
    </Scene>
  );
}

/** Small print at either end of the line. */
function Side({ left, children }: { left?: boolean; children: React.ReactNode }) {
  return (
    <p className="text-mute absolute flex h-[3.3rem] items-center text-[1.4rem] leading-tight font-bold whitespace-nowrap" style={{ top: `${LINE_Y / 16}rem`, zIndex: 33, ...(left ? { left: "-1rem" } : { right: "-1rem", textAlign: "right" }) }}>
      <span>{children}</span>
    </p>
  );
}

/** The best in the middle, the others outwards from there. */
function podiumOf(table: TableView, scores: View["scores"]): Record<PlayerId, Spot> {
  const spots = rowOf(table.seats.length, 166);
  const middle = spots.reduce((s, p) => s + p.x, 0) / spots.length;
  const order = spots.map((_, i) => i).sort((a, b) => spots[b].size - spots[a].size || Math.abs(spots[a].x - middle) - Math.abs(spots[b].x - middle));
  const best = ranked(table, scores);
  return Object.fromEntries(best.map((s, i) => [s.id, s.place === 1 && s.points > 0 ? { ...spots[order[i]], y: COUNTER + 2 } : spots[order[i]]]));
}

function ending(view: View, id: PlayerId, best: number): Pick<Person, "mood" | "crowned"> {
  if (best > 0 && view.scores[id] === best) return { mood: "win", crowned: true };
  if (view.blame.E?.includes(id) && view.blame.E.length < 3) return { mood: "sad" };
  return { mood: "happy" };
}
