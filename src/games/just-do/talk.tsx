"use client";

/** The evening itself: choosing a habit, talking, last call, and the bell. */

import { useLayoutEffect, useRef, useState } from "react";
import type { PlayerId, SeatView, SendResult, TableView } from "@/hub/contract";
import { lerp, ramp, useBeats, useFrames } from "@/party";
import { Asked, GuestBook } from "./asked";
import { NEWS } from "./engine";
import { Lobby, type Guest } from "./lobby";
import { at, put } from "./move";
import type { Showing } from "./news";
import { Nut } from "./papers";
import { isPaper, pilesOnTable } from "./playlist";
import { Ding, Unmasked } from "./reveals";
import type { Move, News, View } from "./rules";
import * as sound from "./sounds";
import { lowerOf, talkPlan, WIDE, type Lower, type Plan } from "./stage";
import { Key, MyPaper, Pick, Suspects, Trembling, Words } from "./table";
import { askLine, knowButton, lateLine, pickLine, talkLine, tell, timesLine, type NameOf } from "./told";
import { backLine, LAST_ANSWER, waitLine, WHO } from "./words";
import { MyTable, TableDark } from "./world";

/** The second of the game, for whatever is written on the screen: looked at when my phone has rested for another second, and otherwise now and then. */
function useGlance(second: () => number, view: View, paused: boolean): number {
  const [now, setNow] = useState(view.from);
  const { from, mine, phase } = view;
  const rest = mine?.rest ?? 0;
  const swap = mine?.swapFrom ?? 0;
  useLayoutEffect(() => {
    if (paused) return;
    let timer: ReturnType<typeof setTimeout>;
    const look = () => {
      const t = second();
      setNow(t);
      const next = rest > t ? (rest - t) % 1 || 1 : swap > t ? swap - t : 30;
      timer = setTimeout(look, next * 1000 + 12);
    };
    look();
    return () => clearTimeout(timer);
  }, [second, from, rest, swap, phase, paused]);
  return now;
}

/* ------------------------------------------------------------------ */
/* Peanuts that change tables                                          */
/* ------------------------------------------------------------------ */

const HOPS = 6;

/** So many peanuts hop from one place on the phone to another. `from` seconds after `start` the first one leaves. */
function Hops({ table, second, start, from, to, n, leave }: { table: TableView; second: () => number; start: number; from: { x: number; y: number }; to: { x: number; y: number }; n: number; leave: number }) {
  const nuts = useRef<(HTMLDivElement | null)[]>([]);
  useFrames(table, () => {
    const t = second() - start - leave;
    nuts.current.forEach((el, i) => {
      const k = ramp(t, i * 0.07, 0.55 + i * 0.07);
      // Two hops: one off the lap, one onto the table.
      const hop = Math.abs(Math.sin(k * Math.PI * 2)) * (k < 0.5 ? 34 : 20);
      put(el, "visibility", k > 0 && k < 1 ? "visible" : "hidden");
      put(el, "transform", at(lerp(from.x, to.x, k), lerp(from.y, to.y, k) - hop, ` rotate(${Math.round(k * 540 + i * 50)}deg)`));
    });
  });
  if (table.calm) return null;
  return Array.from({ length: Math.min(HOPS, n) }, (_, i) => (
    <div key={i} ref={(el) => void (nuts.current[i] = el)} className="just-do-hop">
      <svg viewBox="-19 -11 38 22" aria-hidden>
        <Nut />
      </svg>
    </div>
  ));
}

/** What it sounds like. There only while something happens, because it looks at the clock sixty times a second. */
function Sounds({ table, news, beat, me }: { table: TableView; news: News; /** When it began, on the playhead. */ beat: number; me: PlayerId }) {
  const paper = isPaper(news);
  /** Peanuts land on somebody's table. My own yellow picture makes its own noises. */
  const pay = news.type === "wrong" || (news.type === "paid" && news.by !== me) ? news.points : 0;
  useBeats(
    table,
    paper ? [beat - NEWS.spinAfter] : [beat, beat + 0.95],
    (i) => {
      if (i) return void (pay && sound.nutsLand(pay));
      if (paper) sound.lampsDown();
      if (news.type === "last") sound.lastCall();
      if (news.type === "wrong") sound.wrong();
    },
    `news:${news.n}`,
  );
  return null;
}

/* ------------------------------------------------------------------ */
/* Who does what in the lobby                                          */
/* ------------------------------------------------------------------ */

/** How far the lamps go down while a habit comes out. */
const DARK = 0.68;

/** What everybody does right now. All of it follows from what happened, so it looks the same on every phone. */
function guestsOf(view: View, me: PlayerId, showing: Showing, piles: Readonly<Record<PlayerId, number>>): Guest[] {
  const { now, begun } = showing;
  const news = now?.news;
  const paper = news && isPaper(news) ? news : null;
  /** So long ago it was that they were found out, when this phone heard of it. */
  const since = now ? now.heard - now.news.at : 0;
  const ask = news ? undefined : view.asks.at(-1);
  const crowd = view.row.length > 5;
  return view.row
    .filter((id) => id !== me)
    .map((id): Guest => {
      const base: Guest = { id, pile: piles[id] ?? 0, paper: view.people[id].habit ? "up" : "none", look: view.people[id].habit ? "calm" : "thinking", mine: crowd && !!view.mine?.watch.includes(id) };
      // One light stays on, and everybody knows on whom. Then the newspaper is gone, and they sit there without it.
      if (paper?.who === id) return begun ? { ...base, look: "caught", star: true } : { ...base, paper: "up", look: "wide", star: true, tremble: since };
      if (paper) return { ...base, look: "wide" };
      if (news?.type === "paid" && news.by === id) return { ...base, paper: base.paper === "up" ? "down" : "none", look: "caught" };
      if (news?.type === "wrong" && news.by === id) return { ...base, paper: base.paper === "up" ? "hide" : "none", look: "glum" };
      if (ask?.who === id) return { ...base, look: "wide", star: true };
      if (ask?.by === id) return { ...base, paper: base.paper === "up" ? "down" : "none", look: "sly", star: true };
      return base;
    });
}

/** Whom everybody looks at: somebody in the lobby, me at the bottom of the picture, or the bell. */
function watchedOf(view: View, me: PlayerId, news: News | undefined, plan: Plan): PlayerId | { x: number } | null {
  const mine = { x: WIDE / 2 };
  if (news?.type === "last") return { x: plan.bell.x };
  // Somebody who sits there without a newspaper has everybody's attention for as long as it takes.
  const bare = view.phase === "talk" ? view.row.find((id) => !view.people[id].habit) : undefined;
  const who = news ? (news.type === "paid" || news.type === "wrong" ? news.by : news.who) : (view.asks.at(-1)?.who ?? bare);
  return who === undefined ? null : who === me ? mine : who;
}

/** The one place for text. If nobody has to be told anything, it asks the question of the game. */
function lineOf(view: View, me: PlayerId, now: number, wait: number, news: News | undefined, name: NameOf): { big: string; small?: string; /** The seconds until my phone has rested. */ counts?: boolean } {
  const { phase, held, asks, row, people, mine } = view;
  if (news) return tell(news, me, name);
  if (held && asks.length) return { big: LAST_ANSWER, small: askLine(asks.at(-1)!, me, name) };
  if (phase === "pick") return { big: mine?.offer ? pickLine(view, name) : waitLine(row.filter((id) => !people[id].habit && id !== me).map(name)) };
  const told = talkLine(view, me, now, name);
  if (told) return { big: told };
  const late = lateLine(view, now);
  // A single face is so large that it says all of this itself.
  if (row.length === 2) return { big: late };
  return wait ? { big: backLine(wait), small: late, counts: true } : { big: WHO, small: late };
}

/** Where somebody's peanuts lie. */
function tableOf(id: PlayerId, me: PlayerId, guests: readonly Guest[], plan: Plan, lower: Lower): { x: number; y: number } {
  if (id === me) return { x: 202, y: lower.mine + lower.mineHigh * 0.6 };
  const spot = plan.spots[guests.findIndex((g) => g.id === id)];
  return spot ? { x: spot.x, y: spot.y - 42 * spot.k } : { x: WIDE / 2, y: lower.line };
}

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

interface TalkProps {
  h: number;
  view: View;
  table: TableView;
  me: SeatView;
  send: (move: Move) => Promise<SendResult>;
  busy: boolean;
  second: () => number;
  showing: Showing;
  name: NameOf;
}

export function Talk({ h, view, table, me, send, busy, second, showing, name }: TalkProps) {
  const { calm } = table;
  const { mine, phase, held, last, row, asks } = view;
  const room = useRef<HTMLDivElement>(null);
  const now = useGlance(second, view, table.paused);
  const [sent, setSent] = useState<PlayerId | null>(null);
  const [book, setBook] = useState(false);
  const [holding, setHolding] = useState(false);

  const others = row.filter((id) => id !== me.id);
  const lower = lowerOf(h);
  const plan = talkPlan(h, others.length);
  const { now: playing, owed } = showing;
  const news = playing?.news;
  const piles = pilesOnTable(view, owed);
  const guests = guestsOf(view, me.id, showing, piles);

  const picking = phase === "pick";
  const ringing = phase === "lock" && !held;
  const question = asks.find((a) => a.who === me.id);
  const asking = asks.some((a) => a.by === me.id);
  const paper = news && isPaper(news) ? news : null;
  const frozen = !!paper || news?.type === "last" || ringing;
  /** The question covers everything, and there is nothing below it to press by accident. */
  const answering = !!question && !!mine && !paper;
  /** Whoever has just been caught looks at their old habit first, like everybody else, and then at three new ones. */
  const offer = paper?.who === me.id ? null : mine?.offer;
  const open = book && phase === "talk" && !question && !asking && !paper;

  const start = playing?.start ?? 0;
  const beat = start - view.from;

  const tap = async (who: PlayerId) => {
    setSent(who);
    await send({ type: "saw", who });
    setSent(null);
  };
  const say = (who: PlayerId) => {
    setBook(false);
    void send({ type: "guess", who });
  };

  const wait = Math.max(0, Math.ceil((mine?.rest ?? 0) - now - 0.02));
  const key = phase === "talk" && !asking && !question ? knowButton(view, me.id, name) : null;
  const moved = news?.type === "paid" && news.by !== me.id ? { from: news.by, to: news.who, n: news.points, leave: 0.5 } : news?.type === "wrong" ? { from: news.by, to: news.who, n: news.points, leave: 0.8 } : null;

  return (
    <>
      {news && <Sounds table={table} news={news} beat={beat} me={me.id} />}
      <div ref={room} className="just-do-room">
        <Lobby table={table} me={me.id} plan={plan} guests={guests} late={last} hour={last ? "late" : "talk"} watch={watchedOf(view, me.id, news, plan)} frozen={frozen} lit={news?.type === "last" ? "spot" : last} dark={paper ? DARK : !news && asks.length ? 0.55 : 0} />
        <MyTable h={h} at={lower} />
        {moved && moved.n > 0 && <Hops key={news!.n} table={table} second={second} start={start} leave={moved.leave} n={moved.n} from={tableOf(moved.from, me.id, guests, plan, lower)} to={tableOf(moved.to, me.id, guests, plan, lower)} />}
        {!holding && !paper && <Words at={lower} {...lineOf(view, me.id, now, wait, news, name)} calm={calm} loud={news?.type === "last"} />}
        {answering ? null : offer ? (
          <Pick offer={offer} lower={lower} h={h} busy={busy} calm={calm} onHold={setHolding} onTake={(n) => void send({ type: "take", n })} />
        ) : (
          mine && (
            <>
              <Suspects table={table} lower={lower} ids={mine.watch} wait={picking ? 0 : wait} sent={sent} off={picking || phase === "lock" || !mine.habit} onTap={tap} />
              <MyPaper habit={mine.habit} foot={mine.habit?.times.length ? timesLine(mine.habit.times, row, me.id, name) : ""} lower={lower} pile={piles[me.id] ?? 0} canSwap={phase === "talk" && now >= mine.swapFrom} busy={busy} onSwap={() => void send({ type: "swap" })} onHold={setHolding} calm={calm} />
              {key && <Key text={key} lower={lower} onTap={() => setBook(true)} calm={calm} />}
            </>
          )
        )}
        <TableDark h={h} at={lower} dark={paper ? DARK : 0} />
        {playing && paper?.who === me.id && !showing.begun && <Trembling lower={lower} calm={calm} since={playing.heard - paper.at} />}
      </div>
      {paper && <Unmasked key={paper.n} table={table} h={h} view={view} me={me.id} news={paper} since={() => second() - start} beatsFrom={beat} plan={plan} seat={paper.who === me.id ? -1 : guests.findIndex((g) => g.id === paper.who)} room={room} name={name} />}
      {open && <GuestBook table={table} h={h} view={view} me={me.id} piles={piles} busy={busy} name={name} onSay={say} onClose={() => setBook(false)} />}
      {answering && <Asked key={question.n} table={table} h={h} me={me.id} ask={question} habit={mine.habit} foot={mine.habit?.times.length ? timesLine(mine.habit.times, row, me.id, name) : ""} name={name} onAnswer={(yes) => void send({ type: "verdict", n: question.n, yes })} />}
      {ringing && <Ding table={table} h={h} ids={row} />}
    </>
  );
}
