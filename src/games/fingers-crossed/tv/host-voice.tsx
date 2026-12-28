"use client";

/** Miss Direction at work: decides when each line is said, shows it as a caption, and picks the music. */

import { createContext, useCallback, useContext, useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { TableView } from "@/hub/contract";
import { useMusic, type Mood as Tempo, type Song } from "@/party";
import { Hand } from "../cast/Hand";
import { isInputStep } from "../pacing";
import { caption, goodNightLine, hurryLine, lineFor, reportLine, type HostLine } from "../script";
import type { GameKind, ShowView } from "../types";
import { cx } from "../ui";
import { useClock } from "./bits";
import { BEAT_TIMING, finishedIds } from "./hooks";

interface Speech {
  line: HostLine;
  talking: boolean;
}

const HostContext = createContext<Speech | null>(null);

/** What the host is saying at the moment, if anything. */
export function useSpeech(): Speech | null {
  return useContext(HostContext);
}

/** Long enough to read twice. */
const readingSeconds = (text: string) => 1.2 + caption(text).length / 14;
/** The caption stays up a moment after the last word. */
const LINGER_MS = 900;
/** Clocks shorter than this don't need a warning. */
const HURRY_FROM = 30;

const SONGS: Record<GameKind, Song> = { speed: "bossa", price: "kitchen", button: "tiptoe", identity: "tango", dive: "oompah", cut: "walk" };

/** The music for the moment on screen. Softer while people read, or have to hear each other. */
function musicFor(view: ShowView): [Song, Tempo] {
  const r = view.round;
  if (view.stage !== "play" || !r) return [view.stage === "intro" && view.intro ? SONGS[view.intro.kind] : "tango", "easy"];
  const song = SONGS[r.kind];
  if (r.step === "reveal") return [song, "easy"];
  switch (r.kind) {
    case "button":
      return [song, r.step === "hold" ? "tense" : "soft"];
    case "dive":
      return [song, r.step === "act" ? "easy" : "soft"];
    default:
      return [song, "soft"];
  }
}

export function HostProvider({ view, table, calm, over, children }: { view: ShowView; table: TableView; calm: boolean; /** All the palms are up. */ over: boolean; children: ReactNode }) {
  const [speech, setSpeech] = useState<Speech | null>(null);
  const turn = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const busy = useRef(false);

  const later = useCallback((ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  }, []);

  /** Drops whatever is being said or about to be said. */
  const clear = useCallback(() => {
    turn.current++;
    busy.current = false;
    for (const timer of timers.current) clearTimeout(timer);
    timers.current.clear();
  }, []);

  const say = useEffectEvent((line: HostLine) => {
    clear();
    const mine = turn.current;
    busy.current = true;
    // With reduced motion reveals are complete at once, so nothing needs waiting for.
    later((calm ? Math.min(line.at, 0.3) : line.at) * 1000, () => {
      setSpeech({ line, talking: true });
      later(readingSeconds(line.text) * 1000, () => {
        if (turn.current !== mine) return;
        setSpeech({ line, talking: false });
        later(LINGER_MS, () => {
          setSpeech(null);
          busy.current = false;
        });
      });
    });
  });

  /* ---- a new moment ---- */

  const moment = `${view.night}:${view.seq}:${over}`;
  const onMoment = useEffectEvent(() => {
    const line = over ? goodNightLine(view) : lineFor(view, BEAT_TIMING);
    if (line) say(line);
    else {
      clear();
      setSpeech(null);
    }
  });
  useEffect(() => {
    const timer = setTimeout(() => onMoment(), 0);
    return () => clearTimeout(timer);
  }, [moment]);

  useEffect(() => clear, [clear]);

  /* ---- ten seconds left ---- */

  const clock = useClock();
  const hurry = !clock.paused && clock.seconds === 10 && (clock.total ?? 0) >= HURRY_FROM && isInputStep(view);
  const onHurry = useEffectEvent(() => {
    const seated = view.players.filter((p) => p.role === "player").length;
    if (!busy.current && finishedIds(view).length < seated) say(hurryLine(view));
  });
  useEffect(() => {
    if (hurry) onHurry();
  }, [hurry]);

  /* ---- the fuse ---- */

  const reported = view.round?.kind === "button" ? (view.round.report?.no ?? 0) : 0;
  const onReport = useEffectEvent(() => {
    const line = reportLine(view);
    if (line) say(line);
  });
  useEffect(() => {
    if (reported) onReport();
  }, [reported]);

  const [song, tempo] = musicFor(view);
  useMusic(table, song, tempo);

  return <HostContext.Provider value={speech}>{children}</HostContext.Provider>;
}

/* ------------------------------------------------------------------ */
/* Showing it                                                          */
/* ------------------------------------------------------------------ */

/** Miss Direction, acting out the current line. Sizes with the font. */
export function HostNow({ className, style, cuff }: { className?: string; style?: CSSProperties; cuff?: number }) {
  const speech = useSpeech();
  const line = speech?.line;
  return (
    <span className={cx("block", className)} style={style}>
      <span className={cx("block", speech?.talking ? "fc-hand-talk" : "fc-hand-idle")}>
        <Hand host pose={line?.pose ?? "open"} mood={line?.mood ?? "glam"} cuff={cuff} />
      </span>
    </span>
  );
}

/** The caption as a speech bubble. Renders nothing while she is quiet, or while the words are on screen already. */
export function Bubble({ tail, className, style }: { tail: "left" | "right" | "down"; className?: string; style?: CSSProperties }) {
  const speech = useSpeech();
  if (!speech || speech.line.onScreen) return null;
  return (
    <p key={speech.line.text} className={cx("fc-bubble animate-pop", className)} data-tail={tail} style={style} role="status">
      {caption(speech.line.text)}
    </p>
  );
}
