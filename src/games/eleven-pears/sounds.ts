"use client";

/** What the room hears. The people are the loudest thing in this game, so everything here is quiet, and stops when they speak. */

import { useEffect } from "react";
import type { TableView } from "@/hub/contract";
import { fx, hiss, marimba, midi, pluck, tone, tuba, useDrone, useMusic } from "@/party";
import type { View } from "./rules";
import { isLoud } from "./script";

/** One thing that happens on the TV, by the name script.ts gave it. */
export function playMoment(what: string, view: View): void {
  const [name, of] = what.split(":");
  const i = Number(of);
  const loud = isLoud(view);
  if (view.phase === "course") {
    if (name === "line") pluck([57, 60, 64][i], 0, 0.2);
    else if (name === "show") fx.drum(0, 0.4);
    else if (name === "shout") {
      fx.thud(0, 0.45);
      fx.boing(0.02, 0.14);
    } else if (name === "serve") fx.knock(0.2, 0.4);
    else if (name === "proud") fx.whoosh(0, 0.3, 0.16);
    else if (name === "goat") fx.boing(0, 0.1);
    else if (name === "card") fx.creak(0, 0.3, 0.05);
    else if (name === "hung") [0, 0.11].forEach((at) => fx.knock(at, 0.45));
    else if (name === "shut") fx.thud(0, 0.2);
    else if (name === "act") {
      if (view.mode === "whisper") hiss({ at: 0.35, len: 0.7, f: 5200, gain: 0.1, q: 0.6, attack: 0.1 });
      else if (view.mode === "shout" && loud) [0.35, 0.6].forEach((at) => fx.crash(at, 0.2));
      else if (view.mode === "shout") fx.ding(0.4, 0.2);
      else if (view.mode === "opera") [48, 60, 64, 67, 72].forEach((n, k) => tone({ f: midi(n), at: k * 0.05, len: 1.7, type: "sine", gain: 0.1, attack: 0.12 }));
      else [43, 42].forEach((n, k) => tuba(n, 0.3 + k * 0.34, 0.2));
    }
  } else if (view.phase === "call") {
    if (name === "drum") fx.drum(0, view.quiet ? 0.3 : 0.6);
    else if (name === "chalk") [0, 0.2, 0.36].forEach((at) => hiss({ at, len: 0.14, f: 4200, gain: 0.07, q: 2.5, attack: 0.02 }));
    else if (name === "hush" && i === view.turns.length - 1) {
      if (loud) [0.18, 0.46].forEach((at, k) => fx.crash(at, 0.3 - k * 0.08));
      else fx.ding(0, 0.3);
    }
  } else if (view.phase === "show" && view.show) {
    const beat = view.show.beats[i];
    const last = i === view.show.beats.length - 1;
    if (name === "lid") {
      if (beat.kind === "full") fx.fanfare(0.05);
      else if (beat.kind === "right") [76, 83].forEach((n, k) => marimba(n, 0.1 + k * 0.13, 0.35));
      else if (beat.kind === "empty") tuba(38, 0.3, 0.35);
      else if (beat.kind === "small") [64, 63].forEach((n, k) => marimba(n, 0.1 + k * 0.16, 0.3));
      else fx.whoosh(0, 0.35, 0.22);
    } else if (name === "beat" && beat.kind === "wrong" && !last) fx.drumroll(0.42, 0.5, 0.07);
    else if (name === "stare" && last) fx.trombone(0, 0.13);
    else if (name === "note") pluck(76, 0, 0.3);
    else if (name === "points" && Object.values(view.show.points).some((n) => n > 0)) fx.coins(0, 3);
  }
}

/** Runs `play` again and again, `gap()` seconds apart. */
function useNoise(on: boolean, play: () => void, gap: () => number): void {
  useEffect(() => {
    if (!on) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        play();
        next();
      }, gap() * 1000);
    };
    next();
    return () => clearTimeout(timer);
    // The two functions are written out where they are used and never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
}

/** Music, and the noises that go on. */
export function useRoomSounds(view: View, table: TableView, past: (name: string) => boolean): void {
  const { phase, mode, locked } = view;
  const loud = isLoud(view);
  const call = phase === "call";
  const picking = phase === "pick" && !locked && !table.paused;
  const last = `hush:${view.turns.length - 1}`;

  // Whoever wants to repeat an order now has to shout over a kitchen.
  const mistakes = view.show?.beats.filter((b) => b.kind === "wrong").length ?? 0;
  const first = view.show ? view.show.beats.length - mistakes : 0;
  // Before the last lid of all the band stops, and nobody moves.
  const hush = mistakes > 0 && past(`beat:${view.show!.beats.length - 1}`);
  const song = call ? (past("drum:0") ? null : "bossa") : phase === "pick" ? (loud ? "kitchen" : mode === "lips" ? null : "bossa") : phase === "show" && ((hush && !past("points")) || view.show?.beats[0].kind === "empty") ? null : "bossa";
  const mood = call ? "soft" : phase === "pick" ? (mode === "shout" ? "easy" : "soft") : phase === "show" && mistakes > 0 && past(`beat:${first}`) && !past("points") ? "tense" : "easy";
  useMusic(table, song, mood);

  useNoise(
    picking && loud,
    () => {
      if (Math.random() < 0.5) hiss({ len: 0.25, f: 3200 + Math.random() * 1800, gain: 0.05, q: 0.8 });
      else fx.knock(0, 0.1 + Math.random() * 0.1);
    },
    () => 0.25 + Math.random() * 0.5,
  );
  useNoise(picking && mode === "lips", () => fx.tick(0, 0.12), () => 1);
  // One tap running.
  useDrone(table, picking && mode === "whisper", "wind", 2600, 0.035);

  // One chord that grows with the drums and stays, so that everybody sings in the same key.
  const singing = call && mode === "opera" && !past(last);
  const level = view.quiet ? 0.035 : 0.07;
  const root = useDrone(table, singing && past("drum:0"), "organ", midi(48), level);
  const third = useDrone(table, singing && past("drum:1"), "organ", midi(52), level);
  const fifth = useDrone(table, singing && past("drum:2"), "organ", midi(55), level);
  const softly = singing && past("say:0");
  useEffect(() => {
    if (softly) for (const [i, d] of [root, third, fifth].entries()) d.current?.set(midi([48, 52, 55][i]), level * 0.45, 0.3);
  }, [softly, level, root, third, fifth]);
}

/** The first sound of somebody's plate arriving. */
export const clink = (): void => {
  fx.knock(0.2, 0.22);
  tone({ f: 2100, at: 0.21, len: 0.25, type: "sine", gain: 0.05, attack: 0.002 });
};

