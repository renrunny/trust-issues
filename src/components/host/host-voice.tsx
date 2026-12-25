"use client";

/**
 * Polly at work: decides when each line is said, plays it, and shows it as a
 * caption. The caption is not an extra. With the sound off, or before the
 * recordings exist, it is how the host talks.
 */

import { createContext, useCallback, useContext, useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Track } from "@/audio/clips";
import { caption, hurryLine, joinLine, lineFor, waitingLine, welcomeLine, type HostLine } from "@/audio/host";
import { hush, preloadEffects, setMusic, speak } from "@/client/show-audio";
import { onSoundReady } from "@/client/sound";
import { useMusicOn, useVoiceOn } from "@/client/storage";
import { isInputStep } from "@/game/pacing";
import type { ClientView } from "@/game/types";
import { Polly } from "@/components/cast/Polly";
import { cx } from "@/components/ui";
import { useClock, useTv } from "./bits";
import { finishedIds } from "./hooks";
import { BEAT_TIMING } from "../timing";

interface Speech {
  line: HostLine;
  talking: boolean;
}

const HostContext = createContext<Speech | null>(null);

/** What the host is saying at the moment, if anything. */
export function useSpeech(): Speech | null {
  return useContext(HostContext);
}

/** Long enough to read twice, for lines without a recording. */
const readingSeconds = (text: string) => 1.2 + caption(text).length / 14;
/** The caption stays up a moment after the last word. */
const LINGER_MS = 900;
/** Clocks shorter than this don't need a warning. */
const HURRY_FROM = 30;

/** The music for the moment on screen. */
export function trackFor(view: ClientView): Track {
  switch (view.stage) {
    case "intro":
    case "board":
      return "show";
    case "finale":
      return "finale";
    case "play": {
      const r = view.round;
      if (!r) return "show";
      if (r.kind === "doors") return r.beats.at(-1)?.t === "scores" ? "show" : "heist";
      if (r.kind === "detector") return r.beats.at(-1)?.t === "sealed" ? "show" : "tension";
      if (r.step === "reveal") return "show";
      if (r.kind === "sort") return "race";
      if (r.kind === "hot") return "fuse";
      if (r.step === "write" || r.step === "answer" || r.step === "hide" || r.step === "pitch" || r.kind === "read" || r.kind === "dilemma") return "think";
      return "tension";
    }
    default:
      return "lobby";
  }
}

export function HostProvider({
  view,
  calm,
  hold,
  children,
}: {
  view: ClientView;
  calm: boolean;
  /** The studio card is up: no music and no talking over it. */
  hold: boolean;
  children: ReactNode;
}) {
  const [speech, setSpeech] = useState<Speech | null>(null);
  const [ready, setReady] = useState(false);
  /** Goes up each time a line has been finished. */
  const [rests, setRests] = useState(0);
  const voiceOn = useVoiceOn();
  const musicOn = useMusicOn();
  const turn = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const queue = useRef<HostLine[]>([]);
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
    hush();
  }, []);

  const say = useEffectEvent((line: HostLine) => {
    clear();
    const mine = turn.current;
    busy.current = true;
    const finish = () => {
      if (turn.current !== mine) return;
      setSpeech({ line, talking: false });
      later(LINGER_MS, () => {
        setSpeech(null);
        busy.current = false;
        setRests((n) => n + 1);
      });
    };
    // With reduced motion reveals are complete at once, so nothing needs waiting for.
    later((calm ? Math.min(line.at, 0.3) : line.at) * 1000, () => {
      setSpeech({ line, talking: true });
      if (!voiceOn) {
        later(readingSeconds(line.text) * 1000, finish);
        return;
      }
      void speak(line.text).then((spoken) => {
        if (turn.current !== mine) return;
        if (spoken) finish();
        else later(readingSeconds(line.text) * 1000, finish);
      });
    });
  });

  /* ---- a new moment ---- */

  const moment = `${view.gameNo}:${view.seq}:${view.stage}`;
  const onMoment = useEffectEvent(() => {
    queue.current = [];
    const line = view.stage === "lobby" ? null : lineFor(view, BEAT_TIMING);
    // What she was saying was about the last moment.
    setSpeech(null);
    if (line) say(line);
    else clear();
  });
  useEffect(() => {
    const timer = setTimeout(() => onMoment(), 0);
    return () => clearTimeout(timer);
  }, [moment]);

  useEffect(() => clear, [clear]);

  /* ---- the lobby ---- */

  const enqueue = useEffectEvent((line: HostLine) => {
    if (!busy.current) say(line);
    // When a crowd arrives at once, only the latest few get an introduction.
    else queue.current = [...queue.current, line].slice(-2);
  });

  const onRest = useEffectEvent(() => {
    const next = queue.current.shift();
    if (next) say(next);
  });
  useEffect(() => {
    if (rests) onRest();
  }, [rests]);

  const seats = useRef<Set<string> | null>(null);
  const roll = view.players.map((p) => p.id).join(" ");
  const onRoll = useEffectEvent(() => {
    const before = seats.current;
    seats.current = new Set(view.players.map((p) => p.id));
    if (!before || view.stage !== "lobby") return;
    for (const p of view.players) if (!before.has(p.id) && p.role === "player") enqueue(joinLine(p.avatar));
  });
  useEffect(() => onRoll(), [roll]);

  useEffect(
    () =>
      onSoundReady(() => {
        setReady(true);
        preloadEffects();
      }),
    [],
  );
  const open = ready && !hold;
  const onOpen = useEffectEvent(() => {
    if (view.stage !== "lobby" || busy.current) return;
    say(welcomeLine(view));
    // People who joined at the shelf are here already, so she greets the latest few of them now.
    for (const p of view.players.filter((x) => x.role === "player").slice(-2)) enqueue(joinLine(p.avatar));
  });
  useEffect(() => {
    if (open) onOpen();
  }, [open]);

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

  // Everybody but one is done, and the clock has just been cut short.
  const waiting = !!view.waitingFor?.length;
  const onWaiting = useEffectEvent(() => {
    if (!busy.current) say(waitingLine(view));
  });
  useEffect(() => {
    if (waiting) onWaiting();
  }, [waiting, view.seq]);

  /* ---- music ---- */

  const track = trackFor(view);
  useEffect(() => {
    if (open) setMusic(musicOn ? track : null);
  }, [open, musicOn, track]);
  useEffect(() => () => setMusic(null), []);

  return <HostContext.Provider value={speech}>{children}</HostContext.Provider>;
}

/* ------------------------------------------------------------------ */
/* Showing it                                                          */
/* ------------------------------------------------------------------ */

/** Polly, acting out the current line. Sizes with the font. */
export function PollyNow({ className, style }: { className?: string; style?: CSSProperties }) {
  const speech = useSpeech();
  const { view } = useTv();
  return (
    <Polly
      hat={view.season}
      mood={speech?.line.mood ?? "idle"}
      reading={speech?.line.reading ?? "unsure"}
      talking={speech?.talking}
      className={className}
      style={style}
    />
  );
}

/** The caption as a speech bubble. Renders nothing while Polly is quiet, or while the words are on screen already. */
export function Bubble({ tail, className, style }: { tail: "left" | "right" | "down"; className?: string; style?: CSSProperties }) {
  const speech = useSpeech();
  if (!speech || speech.line.onScreen) return null;
  return (
    <p key={speech.line.text} className={cx("tv-bubble animate-pop", className)} data-tail={tail} style={style} role="status">
      {caption(speech.line.text)}
    </p>
  );
}
