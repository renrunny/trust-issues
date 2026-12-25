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
import { clear, fresh, hear, hushed, newEar, report } from "./ear";
import { PRACTICE } from "./engine";
import type { Move, View } from "./rules";

export const MIC = {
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
  /** What digital silence counts as. */
  floor: -90,
} as const;

/** How loud a stretch of samples is, in dB: 0 is as loud as it gets. */
export function decibels(samples: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.max(MIC.floor, 10 * Math.log10(sum / Math.max(1, samples.length) + 1e-12));
}

interface Mic {
  /** How loud it is right now, or null if the phone isn't listening at the moment. */
  level(): number | null;
  wake(): void;
  close(): void;
}

/** Has to be called from a tap: phones only start audio while a finger is involved. */
async function openMic(onLost: () => void): Promise<Mic> {
  const sound = new AudioContext();
  void sound.resume();
  try {
    // Phones like to clean up a voice and turn silence down. Here the room itself is what counts.
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const cut = new BiquadFilterNode(sound, { type: "highpass", frequency: MIC.low });
    const meter = new AnalyserNode(sound, { fftSize: MIC.window });
    sound.createMediaStreamSource(stream).connect(cut).connect(meter);
    const samples = new Float32Array(meter.fftSize);
    const [track] = stream.getAudioTracks();
    track.addEventListener("ended", onLost);
    return {
      level() {
        if (sound.state !== "running" || track.muted) return null;
        meter.getFloatTimeDomainData(samples);
        return decibels(samples);
      },
      wake: () => void (sound.state === "running" || sound.state === "closed" || sound.resume()),
      close() {
        track.removeEventListener("ended", onLost);
        for (const one of stream.getTracks()) one.stop();
        void sound.close();
      },
    };
  } catch (error) {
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
  const mine = view.ear === me;
  const [how, setHow] = useState<Listening["how"]>(mine ? "lost" : "off");
  const [unclear, setUnclear] = useState(false);
  const ring = useRef<HTMLSpanElement | null>(null);
  const mic = useRef<Mic | null>(null);
  const ear = useRef(newEar());
  const heardFor = useRef("");
  const chosen = useRef(mine);
  const playhead = usePlayhead(table);
  const latest = useRef({ view, send });
  useEffect(() => {
    latest.current = { view, send };
  });

  const close = useCallback(() => {
    mic.current?.close();
    mic.current = null;
  }, []);

  const start = useCallback(async () => {
    close();
    const got = await openMic(() => {
      close();
      setHow("lost");
    });
    mic.current = got;
    setHow("on");
  }, [close]);

  const ask = useCallback(() => {
    setHow("asking");
    void (async () => {
      try {
        await start();
      } catch {
        return setHow(chosen.current ? "lost" : "refused");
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
    window.addEventListener("pointerdown", wake);
    return () => window.removeEventListener("pointerdown", wake);
  }, []);

  const { phase } = view;
  const { paused } = table;
  const show = phase === "practice" ? `practice:${view.tries}` : `stretch:${view.stretch}`;
  const on = mine && how === "on" && !paused && (phase === "practice" || phase === "read" || phase === "stretch");
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => {
      const db = mic.current?.level() ?? null;
      if (db === null) return;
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
        if (phase === "practice" ? t > PRACTICE.stop : clear(e)) setUnclear(!clear(e));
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
