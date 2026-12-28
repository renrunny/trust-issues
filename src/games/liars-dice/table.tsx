"use client";

/** The TV: a row of players behind a long table, a cup each, and whatever has just been claimed over their heads. */

import { useEffect, useState, type CSSProperties } from "react";
import { Die } from "@/games/_shared/Die";
import { Line } from "@/games/_shared/news";
import { Fact, Stage } from "@/games/_shared/Tv";
import type { TableView, TvProps } from "@/hub/contract";
import { Avatar, cue, cx } from "@/hub/kit";
import { BidFace, Bubble } from "./art";
import { Finale } from "./finale";
import { countBeats } from "./pace";
import { headAt, Row, spotOf, type Telling } from "./row";
import type { Bid, View } from "./rules";
import { bidWords, faceName } from "./words";

type Props = TvProps<View>;

/** How many of these moments (in seconds) have passed since `key` last changed. */
export function useBeats(key: string, at: readonly number[]): number {
  const [now, setNow] = useState({ key, beat: 0 });
  const plan = at.join();
  useEffect(() => {
    if (!plan) return;
    const timers = plan.split(",").map((s, i) => setTimeout(() => setNow({ key, beat: i + 1 }), Number(s) * 1000));
    return () => timers.forEach(clearTimeout);
  }, [key, plan]);
  return now.key === key ? now.beat : 0;
}

/** One tick for each die that is counted. The commentary has no line for those. */
function useTicks(up: boolean, found: number): void {
  useEffect(() => {
    if (up) cue(found ? "lock" : "reveal");
  }, [up, found]);
}

/* ------------------------------------------------------------------ */
/* Over their heads                                                    */
/* ------------------------------------------------------------------ */

/** Before the first bid: how many dice there are, and what everybody is about to guess. */
function Opening({ view }: { view: View }) {
  return (
    <div className="ld-opening">
      <p className="ld-hidden">
        <b>{view.inPlay}</b> dice are hidden
      </p>
      <p>{view.inPlay === 2 ? "One die each. Somebody has to start lying." : "How many of one number are there, all cups together?"}</p>
    </div>
  );
}

/** The bids that led up to this one, climbing towards it. */
function Climb({ bids, table }: { bids: readonly Bid[]; table: TableView }) {
  const shown = bids.slice(-4);
  if (!shown.length) return null;
  return (
    <ol className="ld-climb" aria-label="Bids before this one">
      {shown.map((bid, i) => (
        <li key={bids.length - shown.length + i} style={{ "--i": i + 4 - shown.length } as CSSProperties}>
          <Avatar index={table.who(bid.who).avatar} className="text-[1.15rem]" />
          <BidFace count={bid.count} face={bid.face} />
        </li>
      ))}
    </ol>
  );
}

const between = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));

/** The middles of two bubbles next to each other, each as near to its speaker as the screen and the other one allow. */
function sideBySide(left: { at: number; w: number }, right: { at: number; w: number }): [number, number] {
  const apart = (left.w + right.w) / 2 + 1.8;
  const push = Math.max(0, apart - (right.at - left.at)) / 2;
  const x = between(left.at - push, left.w / 2 + 0.5, 75.5 - right.w / 2 - apart);
  return [x, between(right.at + push, x + apart, 75.5 - right.w / 2)];
}

function Claim({ view, table }: Props) {
  const bid = view.bid!;
  const { call } = view;
  const n = table.seats.length;
  const bidder = table.who(bid.who);
  const caller = call && table.who(call.who);
  const claim = { at: spotOf(bidder.index, n), w: bid.count > 9 ? 30 : 25 };
  // In the middle, but leaning towards whoever says it, as far as the earlier bids and the number of dice leave room.
  const middle = between(38 + (claim.at - 38) * 0.25, 21.5 + claim.w / 2, 64 - claim.w / 2);
  // While somebody is being called out it makes room for the shout.
  const shout = { at: caller ? spotOf(caller.index, n) : 0, w: call?.kind === "spot" ? 34 : 28 };
  const first = !!caller && bidder.index < caller.index;
  const [left, right] = first ? sideBySide(claim, shout) : sideBySide(shout, claim);
  const x = !caller ? middle : first ? left : right;
  const shoutX = first ? right : left;
  return (
    <>
      <div
        key={caller ? "called" : view.bids.length}
        className={cx("ld-claim", caller && "ld-claim-aside")}
        style={{ transformOrigin: `${claim.at}rem 15rem`, "--from": `${middle - x}rem` } as CSSProperties}
        role="status"
        aria-label={`${bidder.name}: ${bidWords(bid)}`}
      >
        <Bubble x={x} w={claim.w} h={10.6} tip={headAt(bidder, n)} fill="#fff" />
        <div className="ld-in-bubble" style={{ left: `${x}rem`, width: `${claim.w}rem`, height: "10.6rem" }}>
          <BidFace count={bid.count} face={bid.face} className="text-[8.6rem]" />
        </div>
      </div>
      {caller && (
        <div className="ld-shout" style={{ transformOrigin: `${shout.at}rem 15rem` }} role="status">
          <Bubble x={shoutX} w={shout.w} h={9.4} top={1} tip={headAt(caller, n)} fill={call!.kind === "liar" ? "var(--color-coral)" : "var(--color-gold)"} />
          <p className="ld-in-bubble" data-kind={call!.kind} style={{ left: `${shoutX}rem`, top: "1rem", height: "9.4rem" }}>
            {call!.kind === "liar" ? "Liar!" : "Spot on!"}
          </p>
        </div>
      )}
    </>
  );
}

/** How big the places in the claim are, and in how many rows. Somebody always says "40 sixes" to see what happens. */
function placesFor(n: number): { size: number; rows: number } {
  if (n <= 8) return { size: 4, rows: 1 };
  if (n <= 16) return { size: 3.1, rows: 2 };
  return { size: 2.3, rows: n <= 24 ? 2 : 3 };
}

/** Every die that counts fills a place in the claim. Places that stay empty give the liar away. */
function Tally({ view, table, found, settled }: Props & { found: number; settled: boolean }) {
  const lift = view.lift!;
  const bid = view.bid!;
  const faces = lift.cups.flatMap((cup) => cup.dice.filter((die) => die.counts).map((die) => die.face));
  const places = Math.max(bid.count, lift.count);
  const { size, rows } = placesFor(places);
  const spot = view.call!.kind === "spot";
  const good = spot ? lift.exact : lift.bidWasTrue;
  const verdict = spot ? (good ? "Spot on!" : "Not quite") : good ? "True!" : "A lie!";
  return (
    <div className="ld-tally" data-verdict={settled ? (good ? "good" : "bad") : undefined} data-many={rows > 2 ? "" : undefined}>
      <b key={found} className="ld-found" style={{ minWidth: `${String(places).length * 0.66}em` }}>
        {found}
      </b>
      <div className="ld-places-side">
        <p>
          {table.who(bid.who).name} said {bidWords(bid)}
        </p>
        <span className="ld-places" style={{ fontSize: `${size}rem`, "--columns": Math.ceil(places / rows) } as CSSProperties}>
          {Array.from({ length: places }, (_, i) => (
            <span key={i} data-extra={i >= bid.count ? "" : undefined} data-empty={i >= found ? "" : undefined}>
              {i < found && <Die value={faces[i]} className="ld-drop" />}
            </span>
          ))}
        </span>
      </div>
      {/* Its place is kept free from the start, so that nothing jumps when it falls. */}
      <p key={settled ? "said" : "unsaid"} className="ld-verdict" aria-hidden={!settled}>
        {verdict}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

/** The bid in words, for whoever doesn't know yet how to read the bubble, and whose turn it is to answer. */
function Question({ view, table }: Props) {
  const bid = view.bid!;
  const highest = bid.count === view.inPlay && bid.face === 6;
  return (
    <span key={view.bids.length} className="ld-line">
      <Line text={`{${bid.who}} says ${bidWords(bid)}. `} table={table} />
      {!highest && (view.spot ? "Higher, liar or spot on, " : "Higher or liar, ")}
      <b className="text-gold">{table.who(view.turn!).name}</b>
      {highest ? " can't go any higher." : "?"}
    </span>
  );
}

function counting(view: View): string {
  const face = view.bid!.face;
  return `Counting the ${faceName(face, 2)}${view.wild && face !== 1 ? " and the wild ones" : ""}`;
}

export function LiarsDiceTv({ view, table }: Props) {
  const { lift, phase, news } = view;
  // Everything after the call gives the answer away, so it waits until the last die has been counted.
  const called = news.findLastIndex((line) => line.sound === "knock");
  const told = lift ? news.slice(called + 1) : [];
  const beat = useBeats(table.step, lift && phase === "lifted" ? countBeats(lift.count, told.length - 1) : []);
  const found = lift ? Math.min(beat, lift.count) : 0;
  const telling: Telling = { found, told: lift ? Math.max(0, beat - lift.count) : 0, lines: told.length };
  const settled = telling.told > 0;
  useTicks(phase === "lifted" && !settled, found);

  if (phase === "over" || table.over) return <Stage table={table} news={news} sheet={<Finale view={view} table={table} />} />;

  const line = settled ? told[Math.min(telling.told, told.length) - 1] : null;
  const headline = line ? (
    <span key={line.n} className="ld-line">
      <Line text={line.text} table={table} />
    </span>
  ) : lift ? (
    counting(view)
  ) : phase === "bid" && view.bid ? (
    <Question view={view} table={table} />
  ) : undefined;
  return (
    <div className="ld" data-phase={phase} data-call={view.call?.kind}>
      <Stage
        table={table}
        news={lift && !settled ? news.slice(0, called + 1) : news}
        headline={headline}
        left={<Fact label="Round">{view.round}</Fact>}
        right={
          view.wild && (
            <Fact label="Ones are wild">
              <span className="ld-wild">
                <Die value={1} /> is any number
              </span>
            </Fact>
          )
        }
      >
        <div className="ld-scene">
          {lift ? (
            <Tally view={view} table={table} found={found} settled={settled} />
          ) : view.bid ? (
            <>
              {!view.call && <Climb bids={view.bids.slice(0, -1)} table={table} />}
              <Claim view={view} table={table} />
              {!view.call && (
                <p className="ld-all">
                  <b>{view.inPlay}</b>
                  dice under
                  <br />
                  all the cups
                </p>
              )}
            </>
          ) : (
            <Opening view={view} />
          )}
          <Row view={view} table={table} telling={telling} />
        </div>
      </Stage>
    </div>
  );
}
