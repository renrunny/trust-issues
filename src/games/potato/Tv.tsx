"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { Avatar, cue, cx, ems } from "@/hub/kit";
import { At, bell, brass, crown, fx, Gain, hiss, Line, marimba, pluck, Rounds, Scene, tone, tuba, useFrames, useMusic } from "@/party";
import { admire, aside, brief, calling, curious, dash, finale, HOP, idle, measure, push, reveal, unveil } from "./acts";
import { move, rem, useMoments, useSeconds, useTurn } from "./bits";
import { demo, type Shown } from "./demos";
import { Arrows, Beam, Dust, Handshake } from "./details";
import { Duo } from "./Duo";
import { KNOWN, resultTimes, REVEAL, seated, sideOf } from "./engine";
import { Gallery, plateLines, type Slot } from "./Gallery";
import { aloft, armful, folded, onStage, Person, pondering, type Look } from "./People";
import "./potato.css";
import type { View } from "./rules";
import { drops, momentsOf, UNVEIL } from "./show";
import { BELOW, CENTER, DUO, faceOf, FEET, HIGH, HUNG, inRow, isAgain, isWide, OFF, overhead, places, PLINTH, stand, type Group } from "./stage";
import { BRIEF_LINE, HAND_LINE, KEEP_LINE, oneOrTwo, SAFETY_LINE, turnLine } from "./words";
import { Parcel, Plinth, Sack, Sock } from "./world";

/** How it is done, in rem: readable from the rug. */
const HOW = 2.15;

/* ------------------------------------------------------------------ */
/* The TV                                                              */
/* ------------------------------------------------------------------ */

/** A tuba going for a walk, faster when time runs short. */
function useWalk(table: TableView, on: boolean) {
  const beat = useRef(-1);
  const total = (table.clock?.total ?? 0) / 1000;
  useFrames(
    table,
    (t) => {
      // Up to fifteen seconds before the end at a stroll, then at a trot.
      const slow = Math.max(0, total - 15);
      const n = Math.floor(t < slow ? t / 0.3 : slow / 0.3 + (t - slow) / 0.215);
      if (n === beat.current) return;
      const fresh = n === beat.current + 1;
      beat.current = n;
      if (!fresh || table.paused) return;
      const walk = [36, 40, 43, 45, 46, 45, 43, 40, 41, 45, 48, 45, 43, 41, 40, 38];
      if (n % 2 === 0) tuba(walk[(n / 2) % walk.length], 0, 0.26);
      else hiss({ len: 0.05, f: 5200, gain: 0.035 });
      if (n % 16 === 14) marimba(67, 0, 0.12);
      if (n % 16 === 15) marimba(64, 0, 0.12);
    },
    on,
  );
}

/** Text that has already been broken into lines. */
const Lines = ({ of }: { of: readonly string[] }) =>
  of.map((line) => (
    <span key={line} className="block whitespace-nowrap">
      {line}
    </span>
  ));

export function Tv({ view, table }: TvProps<View>) {
  const { phase, locked, round, contest, sides, lineup, among, left, givers, backs, outcome, rematch, scores } = view;
  const { calm } = table;
  const key = `${phase}:${round}${rematch ? ":again" : ""}`;
  const last = round === view.rounds;
  const swap = givers !== null;
  const seconds = useSeconds(table, key);

  /* ---- what has happened, and what it sounds like ---- */

  const moments = useMemo(() => momentsOf(view, calm), [view, calm]);
  const times = outcome && resultTimes(outcome);
  const spare = useMemo(() => (phase === "reveal" ? drops(view) : []), [phase, view]);
  // What the TV asks for on top. Once two people have voted it is over, even if another one is due.
  const [heard, setHeard] = useState({ key: "", i: -1 });
  const past = useMoments(table, moments, key, (what, i) => {
    if (what === "lamp") {
      fx.knock(0, 0.35);
      marimba([60, 64, 67, 72][i], 0.02, 0.35);
    } else if (what === "surprise") fx.creak(0, 0.5, 0.06);
    else if (what === "safety") hiss({ len: 0.7, f: 900, to: 1800, gain: 0.05 });
    else if (what === "trip") {
      fx.slap(0, 0.35);
      fx.thud(0.16, 0.5);
    } else if (what === "lands") fx.knock(0, 0.5);
    else if (what === "ready") fx.drumroll(0, 1, 0.12);
    else if (what === "bang") {
      fx.drum(0, 0.7);
      fx.whoosh(0.03, 0.8, 0.3);
    } else if (what === "pull") {
      fx.whoosh(0, 0.5, 0.25);
      fx.ding(0.4, 0.2);
    } else if (what === "arrows") lineup.forEach((_, n) => brass(60 + [0, 2, 4, 5, 7, 9][n % 6], n * 0.16, 0.1));
    else if (what === "three" || what === "two") fx.drum(0, 0.7);
    else if (what === "one") {
      fx.drum(0, 0.7);
      fx.drumroll(0, 0.85, 0.2);
    } else if (what === "up") {
      fx.crash(0, 0.3);
      for (const n of [55, 62, 67, 71, 74]) brass(n, 0, 0.12);
    } else if (what === "hand") fx.whoosh(0, 0.55, 0.3);
    else if (what === "drum") fx.drumroll(0, 1.05, 0.22);
    else if (what === "title") {
      fx.whoosh(0, 0.4, 0.25);
      fx.thud(0.28, 0.6);
    } else if (what === "keep") pluck(55, 0, 0.3);
    else if (what === "drop") fx.pop(0, 0.22);
    else if (what === "call") {
      if (view.in.length >= 2) return;
      setHeard({ key, i });
      brass(62, 0, 0.2);
      brass(69, 0.16, 0.22);
    } else if (what === "vote") {
      // All at once is a chord, one by one is a scale.
      const together = times!.votes.length > 1 && times!.votes.at(-1) === times!.votes[0];
      marimba(60 + (together ? [0, 4, 7, 12, 16, 19, 24, 28, 31, 36] : [0, 2, 4, 5, 7, 9, 11, 12, 14, 16])[Math.min(9, i)], 0, together ? 0.3 : 0.42);
    } else if (what === "verdict") {
      if (outcome?.flop) fx.trombone(0, 0.18);
      else if (outcome?.kind === "void") cue("crickets");
      else if (outcome?.kind === "tie") fx.boing(0, 0.22);
      else if (outcome?.kind === "split") fx.ding(0, 0.4);
      else if (outcome?.behind) fx.thud(0, 0.4);
    } else if (what === "center") {
      fx.fanfare(0, 0.16);
      hiss({ len: 1.2, f: 600, to: 1300, gain: 0.05, q: 0.5, attack: 0.35 });
    } else if (what === "points") fx.coins(0, 4, 0.2);
    else if (what === "return") fx.whoosh(0, 0.6, 0.2);
    else if (what === "ouch") fx.thud(0, 0.5);
    else if (what === "hang") fx.whoosh(0, 0.35, 0.16);
    else if (what === "on") {
      fx.knock(0, 0.6);
      fx.knock(0.17, 0.5);
    } else if (what === "straighten") fx.creak(0, 0.22, 0.07);
    else if (what === "name") [43, 43, 48, 36].forEach((n, k) => tuba(n, k * 0.17, 0.32));
    else if (what === "note") pluck(67, 0, 0.26);
  });

  const done = view.jury.length > 0 && view.jury.every((id) => view.in.includes(id));
  useTurn(phase === "back" && done, () => bell(79, 0, 0.35));
  useTurn(phase === "do" && locked, () => {
    tone({ f: 2300, len: 0.1, type: "square", gain: 0.07, flat: true, vibrato: [38, 160] });
    tone({ f: 2300, at: 0.17, len: 0.34, type: "square", gain: 0.07, flat: true, vibrato: [38, 160] });
  });
  // Everybody is listening to what somebody does with an object, so the TV keeps still.
  const hush = phase === "do" && contest?.family === "sound";
  const answered = view.in.length;
  const count = useRef({ key, n: answered });
  useEffect(() => {
    if (count.current.key === key && answered > count.current.n) {
      if (phase === "dash") {
        fx.whoosh(0, 0.35, 0.2);
        fx.thud(0.3, 0.35);
      } else if (phase !== "do" && phase !== "judge") fx.pop(0, 0.18);
      else if (!hush) pluck(64 + answered * 2, 0, 0.2);
    }
    count.current = { key, n: answered };
  }, [key, answered, phase, hush]);

  const running = phase === "dash" && !table.seats.every((s) => s.gone || view.in.includes(s.id));
  useWalk(table, running);
  useEffect(() => {
    if (!running || table.paused || seconds === null) return;
    // The hub ticks through the last five by itself.
    if (seconds > 5 && seconds <= 10) fx.tick(0, 0.14);
    if (seconds === 0) fx.buzzer(0, 0.2);
  }, [running, seconds, table.paused]);
  // A small stadium, a long way off.
  const floor = phase === "do" && !hush && !locked && !table.paused;
  useEffect(() => {
    if (!floor) return;
    const swell = () => hiss({ len: 4.6, f: 480, to: 640, gain: 0.03, q: 0.5, attack: 2.2 });
    swell();
    const timer = setInterval(swell, 5200);
    return () => clearInterval(timer);
  }, [floor, key]);
  const quiet = phase === "dash" || phase === "raise" || phase === "reveal" || phase === "do" || phase === "judge" || phase === "plaque" || (phase === "result" && !past("points")) || (phase === "think" && swap && !past("wall"));
  useMusic(table, quiet ? null : "oompah", phase === "back" ? "tense" : phase === "think" || phase === "name" ? "soft" : "easy");

  /* ---- where everybody is ---- */

  const winner = outcome?.kind === "win" ? outcome.top[0] : null;
  const again = isAgain(view);
  const wide = isWide(view);
  const verdict = past("verdict");
  // The winner has the middle of the stage.
  const crowned = phase === "result" && past("center") ? winner : null;
  const honored = phase === "name" || phase === "plaque" ? winner : null;
  const best = Math.max(0, ...table.seats.map((s) => scores[s.id] ?? 0));
  const champions = phase === "over" && best > 0 ? table.seats.filter((s) => (scores[s.id] ?? 0) === best).map((s) => s.id) : [];

  const here = table.seats.filter((s) => !s.gone).map((s) => s.id);
  const groups = stand(view, here, past);
  // Where they were when the result came up: votes and objects stay there and fade while the winner walks away.
  const stood = phase === "result" ? stand(view, here, () => false) : groups;
  const order = seated(sides, Object.keys(groups));
  const spots = places(groups, table.seats.map((s) => s.id), champions);

  const crowd = table.seats.length > 6;
  const crewOf = (side: PlayerId) => sides.find((s) => s.id === side)?.who ?? [side];
  const holder = (side: PlayerId) => crewOf(side).find((id) => !table.who(id).gone) ?? crewOf(side)[0];
  const away = phase === "dash" ? here.filter((id) => !view.in.includes(id)) : [];
  const missing = away.length === 1 && view.in.length > 0 ? away[0] : null;
  // After a tie the others stand on the plinth and look on. With only one of them it is up to them.
  const onlookers = again && sides.some((s) => !among.includes(s.id) && s.who.some((id) => here.includes(id)));
  const judge = again && view.jury.length === 1 ? view.jury[0] : null;

  /* ---- what everybody does ---- */

  const lookOf = (id: PlayerId): Look => {
    const face = table.who(id).avatar;
    const side = sideOf(sides, id)?.id ?? id;
    const me = spots[id];
    const holds = holder(side) === id;
    const towards = (x: number) => x < me.x;
    const n = order.indexOf(side);
    switch (phase) {
      case "brief":
        if (past("ready")) return { mood: "sly", motion: "crouch", l: "hip", r: "hip" };
        if (past("trip") && !past("lands")) return { mood: "shock" };
        return { mood: "think", l: "hip", r: pondering(face) };
      case "dash": {
        if (away.includes(id)) return { mood: "shock", motion: "run", l: "up", r: "out", flip: me.x < 608 };
        return { mood: missing ? "sly" : "happy", sit: true, l: "hip", r: "hip", flip: missing ? towards(spots[missing].x) : me.x > 608 };
      }
      case "think": {
        if (swap && past("arrows")) return { mood: "shock", flip: towards(groups[givers![side]]?.x ?? 0), l: "none", r: "none" };
        return { mood: "think", l: "none", r: pondering(face), flip: me.x > 608 };
      }
      case "raise": {
        if (!past("up")) return { mood: "sly", l: "none", r: "none", motion: past("three") ? "lean" : "breathe" };
        const up = last && (left[side] ?? 0) > 1 ? { l: armful(face, "l"), r: armful(face, "r") } : { l: "hip" as const, r: aloft(face) };
        const arms = holds ? up : { l: "hip" as const, r: "up" as const };
        if (past("hand")) return { mood: n % 2 ? "deadpan" : "shock", ...arms, motion: "nod" };
        if (past("peek")) return { mood: n % 2 ? "sly" : "shock", ...arms, flip: n % 2 ? n > 0 : n === order.length - 1 };
        return { mood: "happy", ...arms, motion: "nod" };
      }
      case "reveal": {
        const many = (left[side] ?? 0) > 1;
        const alone = !many || spare.every((d, i) => d.side !== side || past(`drop:${i}`));
        const arms = !holds ? { l: "hip" as const, r: "hang" as const } : alone ? { l: "hip" as const, r: aloft(face) } : { l: armful(face, "l"), r: armful(face, "r") };
        return { mood: !past("title") ? "idle" : !past("keep") ? "shock" : alone ? "deadpan" : "think", ...arms };
      }
      case "back":
        if (view.in.includes(id)) return { mood: done ? "happy" : "sly", l: "hip", r: "hip", flip: me.x > 608 };
        return { mood: "think", l: "none", r: holds ? aloft(face) : pondering(face), flip: me.x > 608 };
      case "do":
      case "judge":
        if (again && !among.includes(side)) return id === judge ? { mood: "think", l: "hip", r: pondering(face) } : { mood: "deadpan", ...folded(face) };
        if (judge) return { mood: "shock", l: "hip", r: "hip", flip: me.x > 608 };
        if (locked) return { mood: "deadpan", l: "hang", r: "hang" };
        return { mood: view.in.includes(id) ? "happy" : "idle", l: "hip", r: "hip" };
      case "result":
        return resultLook(id, side);
      case "name":
        if (side === honored) return outcome!.asleep.includes(id) ? { mood: "asleep" } : { mood: "happy", l: "hang", r: "hang" };
        return { mood: givers?.[honored ?? ""] === side ? "sad" : n % 2 ? "deadpan" : "idle", l: "hip", r: "hip", flip: me.x > 608 };
      case "plaque":
        if (side === honored) return { mood: past("name") ? "win" : "happy", l: "hip", r: "hip" };
        return givers?.[honored ?? ""] === side ? { mood: "sad", flip: me.x > 608 } : { mood: past("name") ? "happy" : "idle", l: "hip", r: "hip", flip: me.x > 608 };
      case "over":
        if (champions.includes(id)) return { mood: "win", l: "up", r: "up", motion: "jump" };
        return champions.length ? { mood: "happy", ...folded(face), motion: "clap", flip: me.x > 608 } : { mood: "deadpan", l: "hang", r: "hang" };
    }
  };

  function resultLook(id: PlayerId, side: PlayerId): Look {
    const o = outcome!;
    const face = table.who(id).avatar;
    const at = (x: number) => spots[id].x > x;
    if (!verdict) return again && !among.includes(side) ? { mood: "think", ...folded(face) } : { mood: "idle", l: "hip", r: "hip" };
    if (o.kind === "void") return { mood: "deadpan", l: "hang", r: "hang" };
    const top = o.top.includes(side);
    if (o.kind === "tie") return top ? { mood: "sly", l: "hip", r: "hip", flip: at(608) } : { mood: "shock", flip: at(608) };
    if (o.kind === "split") return top ? { mood: "deadpan", l: "hang", r: o.top.length === 2 && holder(side) === id ? "none" : "hang", flip: at(608) } : { mood: "sly", flip: at(608) };
    // The room was so sure. First everybody who was looks at the one they were so sure about.
    if (o.flop && !crowned) {
      if (side === o.favorite) return { mood: !past("turn") ? "idle" : past("sink") ? "sad" : "shock", l: "hang", r: "hang" };
      return past("turn") && backs?.[id] === o.favorite ? { mood: "sly", ...folded(face), flip: at(groups[o.favorite!]?.x ?? 608) } : { mood: "idle", l: "hip", r: "hip" };
    }
    // Pushed.
    if (top && !crowned) return { mood: "shock", l: "out", r: "out" };
    if (top) return o.asleep.includes(id) ? { mood: "asleep" } : { mood: "win", l: "up", r: "up", motion: past("points") ? "jump" : "breathe" };
    if (o.flop && side === o.favorite) return { mood: "sad", l: "hang", r: "hang", flip: at(608) };
    if (givers && winner && givers[winner] === side && past("ouch")) return { mood: "sad", l: "hang", r: "hang", motion: "nod", flip: at(608) };
    return { mood: past("points") && (o.points[id] ?? 0) > 0 ? "happy" : "deadpan", l: "hip", r: "hang", flip: at(608) };
  }

  /* ---- what they hold ---- */

  interface Thing {
    key: string;
    x: number;
    y: number;
    k: number;
    turn?: number;
    hidden?: boolean;
    sock?: boolean;
    /** One of several still in the pile. */
    small?: boolean;
    /** Instead of the question mark: whose turn it is. */
    mark?: string;
    shape: number;
    hop?: string;
    slow?: boolean;
    wobble?: boolean;
  }
  const things: Thing[] = [];
  /** Everybody is on their way to another place, and what they have goes with them. */
  const walking = !calm && ((phase === "back" && locked) || phase === "do" || (phase === "reveal" && !past("title")));
  if (phase === "think") {
    const room = Math.min(...order.map((id) => groups[id].room));
    const most = Math.max(3, ...order.map((id) => left[id] ?? 0));
    // Bigger in the last contest, if that leaves a gap to the neighbors.
    const large = Math.min(last ? 0.62 : 0.4, ((room - 16) / most - 5) / 72);
    order.forEach((side, i) => {
      // How much everybody still has, in the shape in which they are about to hold it up.
      const g = groups[side];
      const n = left[side] ?? 0;
      for (let j = 0; j < Math.max(1, n); j++) things.push({ key: `pile:${side}:${j}`, x: g.x + (j - (Math.max(1, n) - 1) / 2) * (72 * large + 5), y: g.y - g.size * 1.2 - 4, k: n ? large : large * 1.25, small: true, sock: !n, shape: i + j });
    });
  }
  if (["raise", "reveal", "back", "do", "judge", "result"].includes(phase)) {
    // By whose they are. What somebody has given away stays when they leave.
    const owners = givers ? seated(sides, Object.values(givers)) : order;
    owners.forEach((owner, i) => {
      /** In the swap everything ends up with the next one in line. */
      const receiver = givers ? Object.keys(givers).find((id) => givers[id] === owner)! : owner;
      const now = givers && (phase !== "raise" || past("hand")) ? receiver : owner;
      // Whoever has left has taken it along, and whoever only looks on has put it away.
      if (!stood[now] || (again && !among.includes(now))) return;
      const at = holder(now);
      const spot = spots[at];
      const face = table.who(at).avatar;
      const k = (spot.size / 160) * (crowd ? 1.12 : 0.98);
      const many = last && (phase === "raise" || phase === "reveal") ? Math.max(1, left[owner] ?? 0) : 1;
      const sock = (left[owner] ?? 0) === 0;
      // When they turn round, their arm is on the other side.
      const hand = onStage(spot, aloft(face), lookOf(at).flip);
      // Beside a pair of feet, or between two pairs of them.
      const beside = (g: Group) => ({ x: crewOf(now).length > 1 ? g.x : g.x + g.size * 0.4 + 14, y: g.y + 7 });
      // In the swap the winner takes it along to the middle, because it has to go home from there.
      const taken = phase === "result" && winner !== null && givers?.[winner] === owner;
      const mark = contest?.turns && (phase === "do" || phase === "judge" || phase === "result") ? String(among.indexOf(now) + 1) : undefined;
      for (let n = 0; n < many; n++) {
        const base: Thing = { key: `${owner}:${n}`, x: hand.x, y: hand.y - 4, k, shape: i + n, sock, mark };
        if (phase === "raise" && !past("up")) things.push({ ...base, x: spot.x, y: spot.y - spot.size * 0.35, k: k * 0.4, hidden: true });
        else if (many > 1) {
          const gone = spare.findIndex((d) => d.side === owner && d.k === n);
          const solo = spare.every((d, q) => d.side !== owner || past(`drop:${q}`));
          if (phase === "reveal" && gone >= 0 && past(`drop:${gone}`)) things.push({ ...base, x: spot.x + (n % 2 ? 1 : -1) * spot.size * 0.42, y: FEET + 10, k: k * 0.8, hidden: true, slow: true });
          else if (phase === "reveal" && solo) things.push(base);
          else {
            // Two at the bottom, the rest on top of them.
            const pile = onStage(spot, { x: 100, y: Math.min(crown(face).y - 4, 36) });
            const [dx, dy] = many === 2 ? [n ? 27 : -27, 0] : many === 3 ? ([[-27, 0], [27, 0], [0, -44]] as const)[n] : ([[-28, 0], [28, 0], [-22, -44], [24, -46]] as const)[Math.min(3, n)];
            things.push({ ...base, x: pile.x + dx * k, y: pile.y + (dy - 2) * k, k: k * 0.86, wobble: true });
          }
        } else if (phase === "raise") things.push({ ...base, hop: givers && past("hand") ? "hand" : undefined, slow: past("hand") });
        else if (phase === "reveal") things.push(base);
        else if (phase === "back" && !view.in.includes(at)) things.push(base);
        else if (phase === "result" && winner && givers && givers[winner] === owner && past("return")) {
          const home = spots[holder(owner)];
          things.push({ ...base, x: home.x + home.size * 0.12, y: home.y - 8, k: k * 0.86, hop: "return", slow: true, turn: 14, hidden: !stood[owner] });
        } else things.push({ ...base, ...beside((taken ? groups : stood)[now]), k: k * 0.86, slow: taken && !!crowned, hidden: phase === "result" && verdict && !taken });
      }
    });
  }

  /* ---- the frames ---- */

  const wall = phase === "brief" || phase === "dash" || phase === "name" || phase === "over";
  const next = round + 1;
  const slots: Slot[] = view.row.map((card, i) => {
    const n = i + 1;
    const piece = view.shelf.find((p) => p.round === n);
    const now = n === round;
    const lit = phase === "brief" ? past(`lamp:${i}`) : i < KNOWN;
    const slot: Slot = { hang: inRow(i), shown: wall, sheet: card === null || (phase === "brief" && i >= KNOWN) ? "on" : null, lamp: lit && wall, glow: false, tilt: 0, nail: false };
    if (card && (phase !== "brief" || lit)) slot.plate = card.title;
    if (n === view.rounds && !card) slot.plate = "×2";
    if (piece && !(now && phase !== "over" && phase !== "plaque")) {
      slot.picture = piece.picture;
      slot.by = table.who(piece.by).avatar;
      slot.lamp = wall;
      if (phase === "over") slot.plate = piece.name;
    } else if (round > n || phase === "over") slot.lamp = phase === "over" && n <= round;
    if (phase === "brief" && past("surprise") && i >= KNOWN) slot.tilt = calm ? 0 : i === 4 ? -3 : 3;
    if (phase === "name") {
      slot.lamp = n === next;
      if (n === next && card) {
        slot.glow = true;
        if (card.needs) slot.tag = `You need ${card.needs}`;
        else if (card.turns) slot.tag = "One at a time";
      }
    }
    if (now && ((phase === "think" && (swap || last)) || (last && (phase === "raise" || phase === "reveal")))) {
      // A surprise comes down to the middle and loses its sheet. Then its title goes up on the wall and the frame makes room.
      const off = past("pull") || past("title");
      const high = last && phase === "think";
      // The big one fills the wall from top to bottom, so there is no room for a nail.
      Object.assign(slot, { hang: high ? HIGH : CENTER, shown: !past("wall") && !past("how"), sheet: off ? "off" : "on", mark: "?", words: off ? contest?.title : undefined, nail: high } satisfies Partial<Slot>);
    }
    if (now && phase === "plaque") {
      // It goes out where it was in the row, and comes back where it is going to be admired.
      const up = past("hang");
      const straight = past("straighten") && !past("crooked");
      Object.assign(slot, { ...(up && { hang: HUNG }), shown: up, sheet: null, tilt: up && !straight ? 6 : 0, swing: up && !calm && !past("straighten"), nail: up, by: undefined } satisfies Partial<Slot>);
    }
    return slot;
  });

  /* ---- the words ---- */

  const callAt = heard.key === key ? heard.i : answered < 2 ? view.calls.findLastIndex((_, i) => past(`call:${i}`)) : -1;
  const call = callAt >= 0 ? view.calls[callAt]?.say : undefined;
  const short = phase === "do" && view.opens > 0 && !view.line && seconds !== null && seconds <= 10;
  const lettering = contest !== null && (phase === "back" || phase === "do" || phase === "judge" || phase === "result" || (phase === "think" && (!swap || past("wall"))) || (phase === "reveal" && past("how")));
  let sub: { text: string; tone?: "gold" | "how"; /** The end of the text, which has its place already but is said later. */ late?: string } | null = null;
  if (phase === "think" || phase === "reveal") sub = { text: contest?.how ?? "", tone: "how" };
  else if (phase === "back" || phase === "judge") sub = { text: view.line };
  else if (phase === "do") sub = view.line ? { text: view.line } : short ? { text: "Almost out of time." } : call ? { text: call, tone: "gold" } : { text: contest?.how ?? "", tone: "how" };
  else if (phase === "result" && verdict) {
    // When the favorite fails, the first sentence is about the favorite. Who has won is told when they come to the middle, all of it if the line is about them alone.
    const cut = !outcome?.flop ? view.line.length : outcome.asleep.length ? 0 : view.line.indexOf(". ") + 1;
    sub = { text: view.line.slice(0, cut), late: view.line.slice(cut) };
  }
  const pill =
    phase === "brief" ? (past("safety") ? SAFETY_LINE : BRIEF_LINE) : phase === "dash" || phase === "name" ? view.line : phase === "think" ? (swap && !past("wall") ? null : view.line) : phase === "reveal" && past("keep") ? KEEP_LINE : null;
  const how = sub?.tone === "how" ? oneOrTwo(sub.text, 66 / HOW) : null;
  // Below whatever is written on the wall: one line of it, or two.
  const pillAt = lettering ? (how && how.length > 1 ? 200 : 162) : phase === "think" && last ? 200 : plateLines(slots) > 2 ? 240 : 226;
  // On the front of the plinth: what to have ready, and once they are at it, what the numbers on the parcels mean.
  let remark: string | null = null;
  if (contest && lettering && phase !== "result") {
    const playing = phase === "do" || phase === "judge";
    if (contest.turns && playing && among.length) remark = turnLine(crewOf(among[0]).map((id) => table.who(id).name), phase === "do");
    else if (contest.needs) remark = `You need ${contest.needs}`;
    else if (contest.turns) remark = "One at a time";
    else if (contest.silly && phase !== "think") remark = "A matter of taste";
  }

  /* ---- the two of them ---- */

  const own = view.shelf.some((p) => p.picture === "remote");
  // The ones who only look on are standing where the two of them usually are.
  const taken = onlookers && !crowned;
  // Three or more of them nose to nose hide everything that is on the plinth.
  const crush = phase === "result" && verdict && outcome?.kind === "tie" && outcome.top.flatMap(crewOf).length > 2;
  const empty = view.row.findIndex((_, i) => !view.shelf.some((p) => p.round === i + 1));
  // At the very end, if nobody has won with a remote, one frame is still free for one.
  const climbs = phase === "over" && !own && empty >= 0;
  let act: (t: number, now: number, since: number) => Shown = idle;
  let scene: string = phase;
  if (phase === "brief") act = (t) => brief(t, calm);
  else if (phase === "dash") act = (_, now) => dash(now, calm, !away.length);
  else if (phase === "think") {
    if (contest && (!swap || past("wall"))) {
      const start = swap ? UNVEIL.wall : 0.3;
      act = (t) => demo(contest.family, Math.max(0, t - start), calm);
      scene = `demo:${round}`;
    } else act = (t) => (swap ? unveil(t, UNVEIL.pull, calm) : curious(t, calm));
  } else if (phase === "reveal") {
    if (past("keep") && contest) {
      act = (t) => demo(contest.family, Math.max(0, t - REVEAL.keep), calm);
      scene = "demo:last";
    } else act = (t) => reveal(t, calm);
  } else if (phase === "do" && call && !view.line) {
    act = calling;
    scene = "call";
  } else if (phase === "result" && outcome?.behind && winner) {
    const from = (stood[winner].x - PLINTH.x) / DUO;
    act = (t) => push(t, times!.verdict, from, onlookers, calm);
  } else if (phase === "result" && (crowned || (verdict && outcome?.kind === "tie"))) {
    act = aside;
    scene = "aside";
  } else if (phase === "name") act = (t) => measure(t, crewOf(honored!).length > 1, calm);
  else if (phase === "plaque") act = (t) => admire(t, calm);
  else if (phase === "over") {
    const { x, y, k } = inRow(Math.max(0, empty));
    const hole = climbs ? { x: (x - PLINTH.x) / DUO, y: (y + 40 * k - PLINTH.top) / DUO, k: k / DUO } : null;
    act = (_, now, since) => finale(now, since, own, hole, calm);
  }
  useEffect(() => {
    if (!climbs || calm) return;
    const jump = setTimeout(() => fx.whoosh(0, 0.6, 0.25), HOP.from * 1000);
    const there = setTimeout(() => fx.knock(0, 0.5), HOP.to * 1000);
    return () => {
      clearTimeout(jump);
      clearTimeout(there);
    };
  }, [climbs, calm]);

  /* ---- light, always on whoever it is about ---- */

  const beams: { x: number; y: number; wide: number }[] = [];
  if (missing) beams.push({ x: spots[missing].x, y: FEET + 4, wide: spots[missing].size * 1.25 });
  else if (crowned) beams.push({ x: groups[crowned].x, y: groups[crowned].y + 2, wide: 290 });
  else if (phase === "result" && verdict && outcome?.flop && groups[outcome.favorite!]) beams.push({ x: groups[outcome.favorite!].x, y: FEET + 4, wide: Math.min(groups[outcome.favorite!].room, 220) });
  else if (onlookers) {
    for (const id of among) if (groups[id]) beams.push({ x: groups[id].x, y: FEET + 4, wide: Math.min(groups[id].room, 300) * 0.98 });
    if (judge && spots[judge].y < BELOW) beams.push({ x: spots[judge].x, y: PLINTH.top, wide: 130 });
  }

  /* ---- votes and backers ---- */

  const ballots = phase === "result" && outcome ? outcome.ballots : [];
  const behind = (id: PlayerId) => Object.keys(backs ?? {}).filter((by) => backs![by] === id);

  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (calm) box.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 380 });
  }, [calm, key]);

  const numeral = phase === "raise" ? (past("up") ? null : past("one") ? "1" : past("two") ? "2" : past("three") ? "3" : null) : null;
  const piece = phase === "plaque" ? view.shelf.find((p) => p.round === round) : undefined;

  return (
    <Scene>
      <div ref={box} className="absolute inset-0">
        <svg className="party-paint absolute inset-0" style={{ zIndex: 2 }} viewBox="0 0 1216 528" aria-hidden>
          {beams.map((b) => (
            <Beam key={`${b.x}:${b.y}`} {...b} />
          ))}
        </svg>

        <Gallery slots={slots} away={phase === "raise"} />

        <div className="potato-fades absolute inset-0" data-away={wide ? "" : undefined} style={{ zIndex: 4 }}>
          <Plinth>{remark}</Plinth>
        </div>
        <Duo table={table} name={scene} act={act} away={wide || crush || (taken && !outcome?.behind)} />

        {/* Whoever believed in them, right above their heads: beside them it would be anybody's guess whose they are */}
        {backs &&
          (phase === "do" || phase === "judge" || phase === "result") &&
          order.map((id) => {
            const g = stood[id];
            if (!g || (again && !among.includes(id))) return null;
            const fans = behind(id);
            const d = faceOf(g);
            return fans.map((by, i) => {
              const p = overhead(g, i, fans.length);
              // Once the votes come in, they have had their say.
              return (
                <div key={by} className="potato-disc" style={{ zIndex: 8, transform: move(p.x - d / 2, p.y - d / 2), opacity: phase === "result" ? 0 : 1 }}>
                  <Avatar index={table.who(by).avatar} mood="idle" className="animate-pop" style={{ fontSize: rem(d / 1.8) }} />
                </div>
              );
            });
          })}

        {/* Everybody */}
        {table.seats.map((s, i) => {
          const spot = spots[s.id];
          const side = sideOf(sides, s.id)?.id ?? s.id;
          const gone = away.includes(s.id);
          const leftSide = spot.x < 608;
          const at = gone ? { ...spot, x: leftSide ? OFF.left - i * 30 : OFF.right + i * 30 } : spot;
          const lead = holder(side) === s.id;
          // Whoever has the middle is in front of everybody, and the plinth is behind everybody.
          const z = 10 + (i % 5) + (spot.y > FEET ? 12 : spot.y > PLINTH.top ? 6 : 0);
          return (
            <Person key={s.id} index={s.avatar} at={at} look={lookOf(s.id)} z={z} hidden={(s.gone && !champions.includes(s.id)) || spot.y >= BELOW} glide={gone ? 0.95 : 0.7} calm={calm}>
              {phase === "dash" && !gone && lead && !s.gone && (
                <svg viewBox="0 0 16 16" className="potato-prop animate-pop" style={{ left: `${spot.x > 608 ? -0.52 : 0.52}em`, transformOrigin: "0 0" }} aria-hidden>
                  <g transform="scale(1.24)">
                    <Sack />
                  </g>
                </svg>
              )}
            </Person>
          );
        })}
        {phase === "dash" && past("bang") && !calm && order.map((id, i) => <Dust key={id} x={groups[id].x} y={FEET} delay={i * 0.05} />)}

        {swap && phase === "think" && past("arrows") && <Arrows groups={groups} order={order} />}

        {/* The things themselves, whatever they are */}
        <div className="absolute inset-0" style={{ zIndex: 30 }}>
          {things.map((x) => (
            <div key={x.key} className="potato-thing" data-slow={x.slow || walking ? "" : undefined} style={{ transform: `${move(x.x, x.y)} rotate(${x.turn ?? 0}deg) scale(${x.k.toFixed(3)})`, opacity: x.hidden ? 0 : 1 }}>
              <div key={x.hop} className={cx(x.hop && "potato-hop", x.wobble && "potato-wobble")}>
                <svg viewBox="0 0 16 16" className="potato-prop" aria-hidden>
                  {x.sock ? <Sock colour={["#e9eef2", "#f4c95d", "#9fc7e8"][x.shape % 3]} mark={x.mark} /> : <Parcel shape={x.shape} small={x.small} mark={x.mark} />}
                </svg>
              </div>
            </div>
          ))}
        </div>

        {/* The votes */}
        {ballots.map((b, i) => {
          if (!past(`vote:${i}`)) return null;
          const g = stood[b.on];
          if (!g) return null;
          const from = spots[b.by];
          const stack = ballots.filter((x) => x.on === b.on);
          const d = faceOf(g);
          const { x, y } = overhead(g, stack.indexOf(b), stack.length);
          return (
            <div key={b.by} className="potato-disc" style={{ zIndex: 33 + i, transform: move(x - d / 2, y - d / 2), opacity: verdict ? 0 : 1 }}>
              <div className="potato-fly" style={{ "--fx": rem(from.x - x), "--fy": rem(from.y - from.size * 0.9 - y) } as CSSProperties}>
                <Avatar index={table.who(b.by).avatar} mood="point" ring="var(--color-gold)" style={{ fontSize: rem(d / 1.8) }} />
              </div>
            </div>
          );
        })}
        {phase === "result" && verdict && outcome?.kind === "split" && outcome.top.length === 2 && <Handshake from={outcome.top.map((id) => ({ spot: spots[holder(id)], index: table.who(holder(id)).avatar }))} />}

        {/* Points */}
        {phase === "result" &&
          past("points") &&
          Object.entries(outcome?.points ?? {}).map(([id, n]) => {
            const spot = spots[id];
            const top = outcome!.top.includes(sideOf(sides, id)?.id ?? id);
            return (
              // Never so high that it covers the second line of the verdict.
              <At key={id} x={spot.x} y={Math.max(274, Math.min(FEET + 10, spot.y - spot.size * 1.2 - 4))} z={50}>
                <Gain n={n} size={top ? (crowned && crewOf(crowned).length > 1 ? 3.2 : 4) : crowd ? 2.1 : 2.8} />
              </At>
            );
          })}
      </div>

      {/* ---- Words ---- */}
      {lettering && (
        <div key={calm ? key : `${round}`} className="absolute inset-0" style={{ zIndex: 40 }}>
          <div className="potato-round">
            <Rounds label="Contest" n={round} of={view.rounds} note={view.times > 1 ? "Double points" : undefined} />
          </div>
          <h2 className="potato-title font-display animate-rise" style={{ fontSize: `${Math.min(4.5, 70 / ems(contest!.title))}rem` }}>
            {contest!.title}
          </h2>
          {sub && (
            <p key={sub.text} className="potato-sub animate-rise" data-call={sub.tone === "gold" ? "" : undefined} style={{ fontSize: `${how ? HOW : Math.min(sub.tone === "gold" ? 4.4 : 2.9, Math.max(2.2, 66 / ems(sub.text + (sub.late ?? ""))))}rem` }}>
              {how ? <Lines of={how} /> : sub.text}
              {sub.late && (
                <span className="potato-late" style={{ opacity: past("center") ? 1 : 0 }}>
                  {sub.late}
                </span>
              )}
            </p>
          )}
        </div>
      )}
      {pill && (
        <div className="absolute inset-x-0 flex justify-center" style={{ zIndex: 42, top: rem(pillAt) }}>
          <Line key={pill} size={Math.min(lettering ? 2 : 2.15, 70 / (ems(pill) + 2))} className="animate-rise" tone={pill === SAFETY_LINE ? "coral" : undefined}>
            {pill}
          </Line>
        </div>
      )}
      {/* The number everybody runs by stands on the plinth like everything else in here */}
      {phase === "dash" && seconds !== null && away.length > 0 && (
        <span className={cx("potato-clock font-display", seconds <= 10 && running ? "text-coral" : "text-paper")} style={{ left: rem(PLINTH.x - 80), top: rem(PLINTH.top + 2) }}>
          {seconds}
        </span>
      )}

      {numeral && (
        <div className="absolute inset-x-0 flex justify-center" style={{ zIndex: 50, top: rem(2) }}>
          <span key={numeral} className="potato-count font-display text-paper" style={{ fontSize: "18rem" }}>
            {numeral}
          </span>
        </div>
      )}
      {phase === "raise" && past("up") && !past("peek") && (
        <div className="absolute inset-x-0 top-0 flex justify-center" style={{ zIndex: 50 }}>
          <span className="potato-count font-display text-gold" data-now="" style={{ fontSize: "7.5rem", letterSpacing: "-0.02em", lineHeight: 1.05 }}>
            SHOW IT
          </span>
        </div>
      )}
      {phase === "raise" && past("hand") && (
        <div className="absolute inset-x-0 flex justify-center" style={{ zIndex: 50, top: rem(14) }}>
          <span className="potato-count font-display text-paper" style={{ fontSize: "4.8rem", letterSpacing: "-0.02em", lineHeight: 1.1 }}>
            {HAND_LINE}
          </span>
        </div>
      )}

      {piece && past("name") && (
        <div className="absolute" style={{ zIndex: 41, left: rem(486), top: rem(48), width: "38rem" }}>
          <div className="potato-brass potato-label potato-serif animate-rise" style={{ width: "37.5rem", minHeight: "10rem" }}>
            <b style={{ fontSize: `${Math.max(2.1, Math.min(3.6, 26 / ems(piece.name.toUpperCase())))}rem` }}>{piece.name}</b>
            <span>{piece.title}</span>
            <span style={{ fontSize: `${Math.max(1.45, Math.min(1.9, 34 / ems(piece.owner)))}rem` }}>{piece.owner}</span>
          </div>
          {past("note") && (
            <p className="potato-serif animate-fade mt-[0.7rem] leading-tight whitespace-nowrap italic" style={{ color: "#f1e6d0", fontSize: `${Math.max(1.4, Math.min(1.8, 39 / ems(piece.note)))}rem` }}>
              {piece.note}
            </p>
          )}
        </div>
      )}
      {phase === "over" && view.gossip && (
        // On the front of the plinth, under the winner's feet, and no wider than that if the names allow it.
        <div className="absolute inset-x-0 flex justify-center" style={{ zIndex: 41, top: rem(PLINTH.top + 6) }}>
          <div className="potato-brass potato-gossip animate-rise">
            <Lines of={oneOrTwo(view.gossip, 15)} />
          </div>
        </div>
      )}
    </Scene>
  );
}
