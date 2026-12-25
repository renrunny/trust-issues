"use client";

/**
 * The microphone of the phone that lies on the table. All it does is measure
 * how loud the room is, thirty times a second; ear.ts decides what a sound is,
 * and only "from when to when" ever leaves the phone. Nothing is recorded.
 *
 * To tune it: put a real phone on a real table. If a normal voice doesn't
 * register, or a dishwasher does, change ABOVE in ear.ts first. The ring on the
 * phone's own screen turns yellow for as long as it thinks there is a sound.
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { PlayerId, SendResult, TableView } from "@/hub/contract";
import { usePlayhead } from "@/party";
import { clear, decibels, faint, fresh, hear, hushed, newEar, report } from "./ear";
import { PRACTICE } from "./engine";
import type { Move, View } from "./rules";

const MIC = {
  /** Milliseconds between two measurements. */
  every: 33,
  /** Samples in each: 43 ms at 48 kHz, so nothing falls between two of them. */
  window: 2048,
  /** Hz. Fridges, trucks and thumps on the table are below this, voices aren't. */
  low: 120,
  /** Seconds after "Nobody breathe." in which sleeves still rustle. */
  settle: 0.4,
  /** This many dB over the hush fill the ring. */
  full: 32,
  /** Seconds without a measurement (a call, an alarm, Siri) until the phone admits that it has stopped listening. */
  deaf: 1,
} as const;

interface Mic {
  /** How loud it is right now, or null if the phone isn't listening at the moment. */
  level(): number | null;
  wake(): void;
  close(): void;
}

/** Has to be called from a tap: phones only start audio while a finger is involved. */
async function openMic(onLost: () => void): Promise<Mic> {
  const sound = new AudioContext();
  // Turned down if nobody has tapped yet, and once more when it is closed while still waiting.
  const resume = () => void sound.resume().catch(() => {});
  resume();
  let release = () => {};
  try {
    // Phones like to clean up a voice and turn silence down. Here the room itself is what counts.
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    release = () => {
      for (const one of stream.getTracks()) one.stop();
    };
    const cut = new BiquadFilterNode(sound, { type: "highpass", frequency: MIC.low });
    const meter = new AnalyserNode(sound, { fftSize: MIC.window });
    sound.createMediaStreamSource(stream).connect(cut).connect(meter);
    const samples = new Float32Array(meter.fftSize);
    const [track] = stream.getAudioTracks();
    track.addEventListener("ended", onLost);
    // After a call or an alarm, and on an iPhone that was only just allowed to listen, the sound has to be woken up again.
    const wake = () => {
      if (sound.state !== "running" && sound.state !== "closed" && !document.hidden) resume();
    };
    document.addEventListener("visibilitychange", wake);
    sound.addEventListener("statechange", wake);
    wake();
    return {
      level() {
        if (sound.state !== "running" || track.muted) return null;
        meter.getFloatTimeDomainData(samples);
        return decibels(samples);
      },
      wake,
      close() {
        document.removeEventListener("visibilitychange", wake);
        sound.removeEventListener("statechange", wake);
        track.removeEventListener("ended", onLost);
        release();
        void sound.close();
      },
    };
  } catch (error) {
    release();
    void sound.close();
    throw error;
  }
}

export interface Listening {
  /** "asking": the browser is waiting for a yes. "lost": this phone should be listening, but was reloaded or interrupted. */
  how: "off" | "asking" | "on" | "refused" | "lost";
  /** Offers this phone. Call it straight from a tap. */
  ask(): void;
  /** Good night came through, but hardly louder than the room. */
  unclear: boolean;
  /** Swells with the sound, without React. */
  ring: RefObject<HTMLSpanElement | null>;
}

export function useListening(view: View, table: TableView, me: PlayerId, send: (move: Move) => Promise<SendResult>): Listening {
  const mine = view.ear === me && view.phase !== "over";
  const [how, setHow] = useState<Listening["how"]>(mine ? "lost" : "off");
  const [unclear, setUnclear] = useState(false);
  const ring = useRef<HTMLSpanElement | null>(null);
  const mic = useRef<Mic | null>(null);
  /** Every start has a number. By the time the browser says yes, it may not be the last one any more. */
  const run = useRef(0);
  const ear = useRef(newEar());
  const heardFor = useRef("");
  const chosen = useRef(mine);
  const playhead = usePlayhead(table);
  const latest = useRef({ view, send });
  useEffect(() => {
    latest.current = { view, send };
  });

  const close = useCallback(() => {
    run.current++;
    mic.current?.close();
    mic.current = null;
  }, []);

  /** False if nobody is waiting for it any more. Then the microphone is let go at once, and its little light goes out. */
  const start = useCallback(async (): Promise<boolean> => {
    close();
    const turn = run.current;
    const got = await openMic(() => {
      if (turn !== run.current) return;
      close();
      setHow("lost");
    });
    if (turn !== run.current) {
      got.close();
      return false;
    }
    mic.current = got;
    setHow("on");
    return true;
  }, [close]);

  const ask = useCallback(() => {
    setHow("asking");
    void (async () => {
      const turn = run.current + 1;
      try {
        if (!(await start())) return;
      } catch {
        if (turn === run.current) setHow(chosen.current ? "lost" : "refused");
        return;
      }
      // Somebody else may have been quicker to say yes.
      const res = await latest.current.send({ type: "ear" });
      if (!res.ok && !chosen.current) {
        close();
        setHow("off");
      }
    })();
  }, [start, close]);

  // After a reload the browser usually remembers its yes.
  useEffect(() => {
    if (chosen.current && !mic.current) start().catch(() => {});
    return close;
  }, [start, close]);

  // Not needed any more: let go of the microphone, so that its little light goes out.
  useEffect(() => {
    if (mine) chosen.current = true;
    else if (chosen.current) {
      chosen.current = false;
      close();
      queueMicrotask(() => setHow("off"));
    }
  }, [mine, close]);

  useEffect(() => {
    const wake = () => mic.current?.wake();
    // An iPhone only calls it a tap when the finger comes up again.
    const taps = ["pointerdown", "pointerup", "click"] as const;
    for (const tap of taps) window.addEventListener(tap, wake);
    return () => {
      for (const tap of taps) window.removeEventListener(tap, wake);
    };
  }, []);

  const { phase } = view;
  const { paused } = table;
  const show = phase === "practice" ? `practice:${view.tries}` : `stretch:${view.stretch}`;
  const on = mine && (how === "on" || how === "lost") && !paused && (phase === "practice" || phase === "read" || phase === "stretch");
  useEffect(() => {
    if (!on) return;
    let missed = 1;
    const timer = setInterval(() => {
      const db = mic.current?.level() ?? null;
      // It must not go on saying that it listens when it doesn't. One tap anywhere on this phone usually brings it back.
      if (db === null) {
        if (++missed === Math.ceil((MIC.deaf * 1000) / MIC.every)) setHow((h) => (h === "on" ? "lost" : h));
        return;
      }
      if (missed) setHow((h) => (h === "lost" ? "on" : h));
      missed = 0;
      if (heardFor.current !== show) {
        heardFor.current = show;
        ear.current = phase === "practice" ? newEar() : fresh(ear.current);
      }
      const e = ear.current;
      const t = latest.current.view.base + playhead();
      if (phase === "practice" && t < PRACTICE.say) {
        if (t > MIC.settle) hushed(e, db);
      } else if (phase === "read") {
        // Reloaded since the practice: this is the quietest the room will get.
        if (e.samples.length < 60) hushed(e, db);
      } else {
        hear(e, t, db);
        const news = report(e);
        if (news && !latest.current.view.deaf) void latest.current.send(news);
        if (phase === "practice" ? t > PRACTICE.stop : clear(e)) setUnclear(faint(e));
      }
      const dot = ring.current;
      if (dot) {
        dot.style.transform = `scale(${1 + Math.min(1, Math.max(0, db - e.hush) / MIC.full)})`;
        dot.toggleAttribute("data-loud", e.open !== null);
      }
    }, MIC.every);
    return () => clearInterval(timer);
  }, [on, phase, show, playhead]);

  return { how, ask, unclear, ring };
}
