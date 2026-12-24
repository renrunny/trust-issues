"use client";

/** The TV: a row of players behind a long table, a cup each, and whatever has just been claimed over their heads. */

import { useEffect, useState, type CSSProperties } from "react";
import { Die } from "@/games/_shared/Die";
import { Line } from "@/games/_shared/news";
import { Fact, Stage } from "@/games/_shared/Tv";
import type { TableView, TvProps } from "@/hub/contract";
import { Avatar, cue } from "@/hub/kit";
import { BidFace, Bubble } from "./art";
import { Finale } from "./finale";
import { countBeats } from "./pace";
import { headAt, Row, spotOf, type Telling } from "./row";
import type { Bid, View } from "./rules";
import { bidWords, faceName } from "./words";

type Props = TvProps<View>;

/** How many of these moments (in seconds) have passed since `key` last changed. */
function useBeats(key: string, at: readonly number[]): number {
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

/** Before the first bid: how many dice there are, written like a bid. */
function Opening({ view }: { view: View }) {
  return (
    <div className="ld-opening">
      <BidFace count={view.inPlay} face={null} />
      <p>{view.inPlay === 2 ? "One die each. Somebody has to start lying." : "How many of one number are under all the cups together?"}</p>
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

function Claim({ view, table }: Props) {
  const bid = view.bid!;
  const { call } = view;
  const n = table.seats.length;
  const bidder = table.who(bid.who);
  const caller = call && table.who(call.who);
  const wide = bid.count > 9;
  // While somebody is being called out the claim moves to its owner's side, and the shout takes the other.
  const side = !caller ? 0 : bidder.index < caller.index ? -1 : 1;
  const x = 38 + side * 19;
  const w = wide ? 30 : 25;
  return (
    <>
      <div key={view.bids.length} className="ld-claim" style={{ transformOrigin: `${spotOf(bidder.index, n)}rem 15rem` }} role="status" aria-label={`${bidder.name}: ${bidWords(bid)}`}>
        <Bubble x={x} w={w} h={10.6} tip={headAt(bidder, n)} fill="#fff" />
        <div className="ld-in-bubble" style={{ left: `${x}rem`, width: `${w}rem`, height: "10.6rem" }}>
          <BidFace count={bid.count} face={bid.face} className="text-[8.6rem]" />
        </div>
      </div>
      {caller && (
        <div className="ld-shout" style={{ transformOrigin: `${spotOf(caller.index, n)}rem 15rem` }} role="status">
          <Bubble x={38 - side * 18} w={call!.kind === "liar" ? 28 : 34} h={9.4} top={1} tip={headAt(caller, n)} fill={call!.kind === "liar" ? "var(--color-coral)" : "var(--color-gold)"} />
          <p className="ld-in-bubble" data-kind={call!.kind} style={{ left: `${38 - side * 18}rem`, top: "1rem", height: "9.4rem" }}>
            {call!.kind === "liar" ? "Liar!" : "Spot on!"}
          </p>
        </div>
      )}
    </>
  );
}

/** Every die that counts fills a place in the claim. Places that stay empty give the liar away. */
function Tally({ view, table, found, settled }: Props & { found: number; settled: boolean }) {
  const lift = view.lift!;
  const bid = view.bid!;
  const faces = lift.cups.flatMap((cup) => cup.dice.filter((die) => die.counts).map((die) => die.face));
  const places = Math.max(bid.count, lift.count);
  const size = places <= 8 ? 4 : places <= 16 ? 3.1 : 2.3;
  const spot = view.call!.kind === "spot";
  const good = spot ? lift.exact : lift.bidWasTrue;
  const verdict = spot ? (good ? "Spot on!" : "Not quite") : good ? "True!" : "A lie!";
  return (
    <div className="ld-tally" data-verdict={settled ? (good ? "good" : "bad") : undefined}>
      <b key={found} className="ld-found" style={{ minWidth: `${String(places).length * 0.66}em` }}>
        {found}
      </b>
      <div className="ld-places-side">
        <p>
          {table.who(bid.who).name} said {bidWords(bid)}
        </p>
        <span className="ld-places" style={{ fontSize: `${size}rem`, "--columns": places <= 8 ? places : Math.ceil(places / 2) } as CSSProperties}>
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
  return (
    <div className="ld" data-phase={phase} data-call={view.call?.kind}>
      <Stage
        table={table}
        news={lift && !settled ? news.slice(0, called + 1) : news}
        headline={!lift ? undefined : line ? <span key={line.n}><Line text={line.text} table={table} /></span> : counting(view)}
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
