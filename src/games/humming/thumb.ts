"use client";

/**
 * The thumb on the glass. This phone knows the timetable, so it decides by
 * itself when it stops humming and whether its fuse has blown, and only then
 * tells the server. The truth is the thumb: whenever the server's idea of it
 * differs, it is told again. With one exception: a thumb the server has never
 * heard of in time is not in the game, and must not go on humming.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { PlayerId, SendResult, TableView } from "@/hub/contract";
import { canSound, drone, useFrames, usePlayhead, wakePhoneSound, type Drone } from "@/party";
import { BOARDING, humAt, SLIP_MS } from "./engine";
import { LAST_CALL, news, type Thumb } from "./news";
import type { Move, View } from "./rules";
import { blow, loud } from "./sounds";

const HUSH = 0.015;
/** After a pause a thumb has this long to come back, in ms. */
const BACK_MS = 1500;

export interface ThumbState {
  thumb: Thumb;
  /** The second at which it went up. */
  lifted: number | null;
  /** It went up during a pause and may come back. */
  loose: boolean;
  press: () => void;
  release: () => void;
}

/**
 * One question's worth of thumb. Mount it once per question and keep it
 * mounted from "ready" to the end of the climb. `helpedRef` is true for as long
 * as the TV hums for this phone because the phone itself has asked for it.
 * `alone`: there is no TV that could, and a phone that can't be heard is as
 * good as any other.
 */
export function useThumb({ view, table, me, send, helpedRef, alone = false }: { view: View; table: TableView; me: PlayerId; send: (m: Move) => Promise<SendResult>; helpedRef: RefObject<boolean>; alone?: boolean }): ThumbState {
  const mine = view.mine;
  const [thumb, setThumb] = useState<Thumb>(() => (view.phase === "ready" ? "up" : mine?.bang ? "blown" : mine?.holding || mine?.number != null ? "off" : "up"));
  const [lifted, setLifted] = useState<number | null>(null);
  const [loose, setLoose] = useState(false);
  // Letting go after the first try was no mistake. (Only without a TV: there the same thumb goes on into question 1.)
  const [trying, setTrying] = useState(view.phase === "check");
  if (trying && view.phase !== "check") {
    setTrying(false);
    setLifted(null);
  }
  const playhead = usePlayhead(table);
  const latest = useRef({ view, table, send });
  useLayoutEffect(() => {
    latest.current = { view, table, send };
  });
  const s = useRef({ thumb, down: false, loose: false, liftedAt: null as number | null, slip: null as ReturnType<typeof setTimeout> | null, sending: false, retry: null as ReturnType<typeof setTimeout> | null, gone: false });
  const hum = useRef<Drone | null>(null);

  const second = useCallback(() => (latest.current.view.phase === "climb" ? latest.current.view.from + playhead() : 0), [playhead]);
  const become = useCallback((next: Thumb) => {
    s.current.thumb = next;
    setThumb(next);
  }, []);
  const slacken = useCallback((on: boolean) => {
    s.current.loose = on;
    setLoose(on);
  }, []);
  const hush = useCallback(() => {
    hum.current?.stop();
    hum.current = null;
  }, []);

  /** The same thing as below, for when an answer comes back. */
  const again = useRef(() => {});
  /** Compares the thumb with what the server believes, and sends one thing if they differ. */
  const compare = useCallback(() => {
    const it = s.current;
    const { view: v, table: at, send: tell } = latest.current;
    if (it.sending || it.gone || at.paused) return;
    if (it.retry) clearTimeout(it.retry);
    it.retry = null;
    const { hidden } = document;
    // After a reload: the thumb went up while the page was away.
    if (it.thumb !== "down" && v.mine?.holding && !hidden) it.liftedAt ??= second();
    const move = news(v, { me, thumb: it.thumb, t: second(), liftedAt: it.liftedAt, sound: alone || canSound(), helped: helpedRef.current, hidden });
    if (move === "drop") {
      hush();
      become("up");
      return;
    }
    if (!move) return;
    if (move.type === "heard") helpedRef.current = !move.ok;
    it.sending = true;
    void tell(move).then((res) => {
      it.sending = false;
      // That lift has been told. If the server hears of a thumb again, it isn't this one.
      if (res.ok && move.type === "letgo" && it.thumb !== "down") it.liftedAt = null;
      // By then the answer has reached the screen. A refused thumb is looked at again at once, everything else in a moment.
      const soon = move.type === "bang" ? false : res.ok || (move.type === "hold" && second() >= LAST_CALL);
      if (!it.gone) it.retry = setTimeout(() => again.current(), soon ? 60 : 1000);
    });
  }, [alone, become, helpedRef, hush, me, second]);
  useEffect(() => {
    again.current = compare;
  }, [compare]);

  /** Tried again before every picture for as long as the thumb is down: a speaker can take a moment to wake up. */
  const sing = useCallback(() => {
    const { view: v, table: at } = latest.current;
    if (hum.current || at.paused || v.deaf.includes(me) || !canSound()) return;
    const { voice, key } = v.voices[me];
    hum.current = drone(voice, humAt(second(), key), 0.05);
  }, [me, second]);

  /** The thumb is really gone. */
  const settle = useCallback(() => {
    const it = s.current;
    if (it.slip) clearTimeout(it.slip);
    it.slip = null;
    if (it.down || it.thumb !== "down") return;
    hush();
    slacken(false);
    setLifted(it.liftedAt);
    become(latest.current.view.phase === "ready" ? "up" : "off");
    compare();
  }, [become, compare, hush, slacken]);

  const press = useCallback(() => {
    const it = s.current;
    if (it.thumb === "blown") return;
    it.down = true;
    if (it.thumb === "down") {
      // It slipped, or the game is paused: as if nothing had happened.
      if (it.slip) clearTimeout(it.slip);
      it.slip = null;
      it.liftedAt = null;
      if (it.loose) slacken(false);
      return;
    }
    if (second() > BOARDING) return;
    it.liftedAt = null;
    become("down");
    sing();
    compare();
  }, [become, compare, slacken, second, sing]);

  const release = useCallback(() => {
    const it = s.current;
    if (!it.down) return;
    it.down = false;
    if (it.thumb !== "down") return;
    it.liftedAt = second();
    // During a pause people put their phones down. Only where the thumb is afterwards counts.
    if (latest.current.table.paused) return slacken(true);
    hum.current?.set(humAt(second(), latest.current.view.voices[me].key), HUSH, 0.008);
    it.slip = setTimeout(settle, SLIP_MS);
  }, [slacken, me, second, settle]);

  useFrames(table, () => {
    const it = s.current;
    const { view: v, table: at } = latest.current;
    if (at.paused || it.thumb !== "down") return;
    const t = second();
    if (v.phase === "climb" && v.climb && t >= v.climb.bangAt) {
      // Up before the bang is safe, also when the forgiving quarter of a second ends after it.
      if (!it.down) return settle();
      const { voice, key } = v.voices[me];
      if (!v.deaf.includes(me)) blow(voice, humAt(t, key), hum.current);
      hum.current = null;
      become("blown");
      compare();
      return;
    }
    if (v.phase === "climb" && t >= LAST_CALL && v.mine && !v.mine.holding) return compare();
    if (!it.down) return;
    sing();
    const { voice, key } = v.voices[me];
    const level = v.phase === "ready" ? 0.25 : v.alone?.id === me ? 0.9 : 0.5 + 0.25 * Math.min(1, t / 15);
    hum.current?.set(humAt(t, key), Math.min(1, level * loud(voice, t)));
  });

  // After every message, and after a pause.
  const { paused } = table;
  const { phase, again: falseStart } = view;
  useEffect(() => {
    const it = s.current;
    if (paused) {
      hush();
      // The TV says "Paused" a moment before this phone knows. A thumb that went up in that moment did so in the pause.
      if (!it.down && it.liftedAt !== null && it.liftedAt > second() && latest.current.view.mine?.holding) {
        it.liftedAt = second();
        become("down");
        slacken(true);
      }
      if (it.loose && it.slip) {
        clearTimeout(it.slip);
        it.slip = null;
      }
    } else if (it.thumb === "down" && !it.down && !it.slip) it.slip = setTimeout(settle, BACK_MS);
  }, [paused, become, hush, second, settle, slacken]);
  useEffect(() => {
    // A false start: everybody begins again.
    const it = s.current;
    if (phase === "ready" && it.thumb !== "down") {
      it.liftedAt = null;
      become("up");
    }
  }, [phase, falseStart, become]);
  const done = phase === "coast" || phase === "result" || phase === "over";
  useEffect(() => {
    // Only where this stays mounted after the climb: somebody has skipped it, and the thumb is still down.
    const it = s.current;
    if (!done || it.thumb !== "down") return;
    if (it.slip) clearTimeout(it.slip);
    it.slip = null;
    it.down = false;
    hush();
    slacken(false);
    become("off");
  }, [done, become, hush, slacken]);
  useEffect(() => {
    if (!paused) compare();
  }, [view, paused, compare]);
  useEffect(() => {
    const it = s.current;
    it.gone = false;
    return () => {
      it.gone = true;
      if (it.slip) clearTimeout(it.slip);
      if (it.retry) clearTimeout(it.retry);
      hush();
    };
  }, [hush]);

  return { thumb, lifted, loose, press, release };
}

/**
 * Tells whether a finger is on the glass, wherever it came down. The browser
 * says nothing about it to a pad that shows up underneath. A touch ends at the
 * element it began on, even if that has long been taken off the page, so this
 * listens there.
 */
export function useFinger(): () => boolean {
  const on = useRef(false);
  useEffect(() => {
    const up = (e: TouchEvent) => void (on.current = e.touches.length > 0);
    const down = (e: TouchEvent) => {
      on.current = true;
      e.target?.addEventListener("touchend", up as EventListener);
      e.target?.addEventListener("touchcancel", up as EventListener);
    };
    // A phone that falls asleep doesn't always get round to saying that the finger is gone.
    const away = () => {
      if (document.hidden) on.current = false;
    };
    window.addEventListener("touchstart", down, { capture: true, passive: true });
    document.addEventListener("visibilitychange", away);
    return () => {
      window.removeEventListener("touchstart", down, { capture: true });
      document.removeEventListener("visibilitychange", away);
    };
  }, []);
  return useCallback(() => on.current, []);
}

/**
 * Whether this phone still needs a tap before it can make a sound, and what to
 * do with a tap. Only the END of a touch wakes a phone's speaker, and in this
 * game people hold. A phone that can't be woken isn't kept waiting: after one
 * tap it plays along, and the TV hums for it.
 */
export function useAsleep(): [asleep: boolean, tapped: () => void] {
  const [asleep, setAsleep] = useState(() => !canSound());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!asleep) return;
    const look = setInterval(() => canSound() && setAsleep(false), 100);
    return () => {
      clearInterval(look);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [asleep]);
  const tapped = useCallback(() => {
    wakePhoneSound();
    timer.current ??= setTimeout(() => setAsleep(false), 600);
  }, []);
  return [asleep, tapped];
}
