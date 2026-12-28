"use client";

/** The show on the TV: which scene the moment calls for, with Miss Direction above it and everybody playing below. */

import { useEffect, useMemo, useState } from "react";
import type { TvProps } from "@/hub/contract";
import { cx, useClock } from "@/hub/kit";
import "./fingers-crossed.css";
import { face } from "./face";
import { ClockProvider, Fit, makeWho, TvProvider, type TvClock, type TvValue } from "./tv/bits";
import { ButtonRound } from "./tv/Button";
import { CutRound } from "./tv/Cut";
import { DiveRound } from "./tv/Dive";
import { Confetti, Finale, Palms } from "./tv/Finale";
import { currentBeat, useShowSound } from "./tv/hooks";
import { Bubble, HostNow, HostProvider } from "./tv/host-voice";
import { IdentityRound } from "./tv/Identity";
import { Curtain, IntroCard } from "./tv/Intro";
import { Opening } from "./tv/Opening";
import { PriceRound } from "./tv/Price";
import { Scenery, setFor } from "./tv/Scenery";
import { SpeedRound } from "./tv/Speed";
import { Strip } from "./tv/Strip";
import type { ClientView, ShowView } from "./types";

/** How long the winner has the stage before everybody's palm goes up. */
const APPLAUSE_MS = 13_000;

function Scene({ view }: { view: ClientView }) {
  switch (view.stage) {
    case "opening":
      return <Opening key={view.seq} />;
    case "intro":
      return <IntroCard key={view.seq} />;
    case "finale":
      return <Finale />;
    case "play": {
      const round = view.round;
      switch (round?.kind) {
        case "speed":
          return <SpeedRound round={round} />;
        case "price":
          return <PriceRound round={round} />;
        case "button":
          return <ButtonRound round={round} />;
        case "identity":
          return <IdentityRound round={round} />;
        case "dive":
          return <DiveRound round={round} />;
        case "cut":
          return <CutRound round={round} />;
      }
    }
  }
  return null;
}

/** Title cards and the opening have a full-size Miss Direction of their own. */
const bare = (view: ClientView) => view.stage === "intro" || (view.stage === "opening" && view.beats.at(-1)?.t === "rule");

function Host({ view, over }: { view: ShowView; over: boolean }) {
  const { game, of } = view.progress;
  return (
    <div className="fc-top">
      <span className="fc-pill text-[1.15rem]">{view.stage === "opening" ? "Before the show" : view.stage === "finale" ? "Palm readings" : `Game ${game} of ${of}`}</span>
      <span className="ml-auto" />
      <Bubble tail="right" className={cx("max-w-[60rem]", over ? "text-[1.1rem]" : "text-[1.35rem]")} />
      <HostNow className="relative top-[0.9rem] shrink-0" cuff={20} style={{ fontSize: "5rem" }} />
    </div>
  );
}

export function Tv({ view: sent, table }: TvProps<ClientView>) {
  const { calm, code, gameNo, over } = table;
  const view = useMemo<ShowView>(() => ({ ...sent, night: `${code}${gameNo}` }), [sent, code, gameNo]);
  const reading = useClock(table);
  const total = table.clock ? table.clock.total / 1000 : null;

  const [applauded, setApplauded] = useState(false);
  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => setApplauded(true), APPLAUSE_MS);
    return () => clearTimeout(timer);
  }, [over]);

  const tv = useMemo<TvValue>(() => ({ view, who: makeWho(view.players), calm }), [view, calm]);
  const { seconds, fraction, paused } = reading;
  const clock = useMemo<TvClock>(() => ({ seconds, fraction, paused, total }), [seconds, fraction, paused, total]);
  useShowSound(view, calm);

  const beat = currentBeat(view);
  const palms = over && applauded && beat?.t === "winner" ? beat.palms : null;
  return (
    <TvProvider value={tv}>
      <ClockProvider value={clock}>
        <HostProvider view={view} table={table} calm={calm} over={palms !== null}>
          <div className={cx("fc fc-stage", face.variable)} data-dark={setFor(view).dark || undefined} data-bare={bare(view) || undefined} data-scene={view.round ? `${view.round.kind}:${view.round.step}` : view.stage}>
            {!bare(view) && <Host view={view} over={over} />}
            <Fit>{palms ? <Palms palms={palms} /> : <Scene view={view} />}</Fit>
            {!over && <Strip />}
            {beat?.t === "bang" && !calm && <div key={`bang-${view.seq}`} className="fc-cover fc-flash" aria-hidden />}
            {beat?.t === "winner" && !palms && !calm && <Confetti key="confetti" />}
            {view.stage === "intro" && <Curtain key={`curtain-${view.seq}`} />}
          </div>
        </HostProvider>
      </ClockProvider>
    </TvProvider>
  );
}

export function Backdrop({ view, table }: TvProps<ClientView>) {
  return (
    <div className="fc absolute inset-0 overflow-hidden">
      <Scenery {...setFor(view)} lip={!table.over} />
    </div>
  );
}
