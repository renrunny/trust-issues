"use client";

/**
 * The camera, inside the page. Leaving for the phone's own camera app costs ten
 * seconds a photo and sometimes the whole page, so that is only the way out
 * when the browser won't lend us the camera.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ems } from "@/hub/kit";
import { shrinkPhoto, uploadClip } from "@/party";

type CameraState = "off" | "asking" | "on" | "refused";
/** How a request for the camera ended. "stale": it was no longer wanted by the time it was answered, which says nothing about a no. */
type Opened = "on" | "refused" | "stale";

export interface Camera {
  state: CameraState;
  /** Asks for the camera, or does nothing if it is running. Call it straight from a tap. A second tap waits for the same answer. */
  open: () => Promise<Opened>;
  /** Lets go of it, also if the question is still open. */
  close: () => void;
  /** From the camera on the back to the one on the front, and back again. */
  flip: () => void;
  /** Goes on the <video>. */
  video: (el: HTMLVideoElement | null) => void;
  take: () => Promise<Blob | null>;
}

/** A picture that was stopped is started again after this long. */
const WAKE_MS = 500;
/** Back from a call or another app, a camera that shows nothing for this long has been taken away. An old iPhone needs a while to start it again. */
const BLIND_MS = 2500;

/** Keeps the camera for as long as `wanted`. */
export function useCamera(wanted: boolean): Camera {
  const [state, setState] = useState<CameraState>("off");
  const stream = useRef<MediaStream | null>(null);
  const screen = useRef<HTMLVideoElement | null>(null);
  const facing = useRef<"environment" | "user">("environment");
  /** Only the newest request counts. */
  const request = useRef(0);
  const pending = useRef<Promise<Opened> | null>(null);

  /** An iPhone stops the picture for a call or the lock button, and doesn't always start it again. Every photo would be the same one. */
  const wake = useCallback(() => {
    if (screen.current?.paused && stream.current && !document.hidden) void screen.current.play().catch(() => {});
  }, []);

  const show = useCallback(() => {
    const el = screen.current;
    if (!el || !stream.current || el.srcObject === stream.current) return;
    el.srcObject = stream.current;
    void el.play().catch(() => {});
  }, []);

  const letGo = useCallback(() => {
    request.current++;
    pending.current = null;
    for (const t of stream.current?.getTracks() ?? []) t.stop();
    stream.current = null;
  }, []);

  const ask = useCallback(async (): Promise<Opened> => {
    const mine = request.current;
    setState("asking");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera in this browser");
      const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing.current, width: { ideal: 1280 }, height: { ideal: 960 } } });
      if (mine !== request.current) {
        for (const t of got.getTracks()) t.stop();
        return "stale";
      }
      stream.current = got;
      // A phone call takes the camera away. The next tap asks for it again.
      got.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (stream.current !== got) return;
        stream.current = null;
        setState("off");
      });
      setState("on");
      show();
      return "on";
    } catch {
      if (mine !== request.current) return "stale";
      setState("refused");
      return "refused";
    }
  }, [show]);

  const open = useCallback((): Promise<Opened> => {
    if (pending.current) return pending.current;
    if (stream.current?.getVideoTracks()[0]?.readyState === "live") return Promise.resolve("on");
    letGo();
    const asked = ask();
    pending.current = asked;
    void asked.then(() => {
      if (pending.current === asked) pending.current = null;
    });
    return asked;
  }, [ask, letGo]);

  const flip = useCallback(() => {
    facing.current = facing.current === "user" ? "environment" : "user";
    letGo();
    void open();
  }, [letGo, open]);

  const video = useCallback(
    (el: HTMLVideoElement | null) => {
      screen.current = el;
      if (!el) return;
      // Not at once: while the call lasts, it would only be stopped again.
      el.addEventListener("pause", () => setTimeout(wake, WAKE_MS));
      show();
    },
    [show, wake],
  );

  const take = useCallback(async () => (screen.current && stream.current ? shrinkPhoto(screen.current) : null), []);

  const close = useCallback(() => {
    letGo();
    setState((was) => (was === "refused" ? was : "off"));
  }, [letGo]);
  useEffect(() => (wanted ? close : undefined), [wanted, close]);

  useEffect(() => {
    let timer = 0;
    const back = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      wake();
      // Still nothing to see: the next tap asks for the camera again.
      timer = window.setTimeout(() => {
        if (stream.current?.getVideoTracks()[0]?.muted) close();
      }, BLIND_MS);
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [wake, close]);

  return { state, open, close, flip, video, take };
}

/* ------------------------------------------------------------------ */

/** A photo this phone has just taken: on screen at once, on the wall when it has arrived. */
export interface Shot {
  url: string;
  state: "sending" | "there" | "lost";
  clip?: string;
}

/** Longer than it takes this phone to hear that the game is paused. */
const HEARS_MS = 2000;
/** A photo from the cellar is kept until there is Wi-Fi again, as long as the hub keeps a tap, and tried again this often. */
const KEEP_MS = 20_000;
const AGAIN_MS = 1500;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Shrinks, shows and sends photos. `hang` tells the game, and says whether it
 * took it. Belongs to one hunt: a photo that arrives after it is thrown away,
 * or it would hang in the next word.
 */
export function useShots(code: string, paused: boolean, hang: (slot: number, clip: string) => Promise<boolean>) {
  const [shots, setShots] = useState<Readonly<Record<number, Shot>>>({});
  const newest = useRef<Record<number, string>>({});
  const urls = useRef<string[]>([]);
  const alive = useRef(false);
  const pausedNow = useRef(paused);
  useEffect(() => {
    pausedNow.current = paused;
  }, [paused]);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const keep = async (slot: number, taking: Promise<Blob | null>) => {
    const blob = await taking;
    const url = blob ? URL.createObjectURL(blob) : "";
    if (url) urls.current.push(url);
    newest.current[slot] = url;
    /** Still this hunt, and no later photo for the same letter. */
    const wanted = () => alive.current && newest.current[slot] === url;
    const put = (shot: Shot) => wanted() && setShots((was) => ({ ...was, [slot]: shot }));
    if (!blob) return void put({ url, state: "lost" });
    put({ url, state: "sending" });
    const since = performance.now();
    let clip = await uploadClip(code, blob);
    while (clip === null && wanted() && performance.now() - since < KEEP_MS) {
      await wait(AGAIN_MS);
      if (wanted()) clip = await uploadClip(code, blob);
    }
    if (!wanted()) return;
    let hung = clip !== null && (await hang(slot, clip));
    if (clip !== null && !hung) {
      // It did arrive. Most likely the game is paused, which this phone may not have heard yet: once more when it goes on.
      await wait(HEARS_MS);
      while (wanted() && pausedNow.current) await wait(250);
      hung = wanted() && (await hang(slot, clip));
    }
    put({ url, state: hung ? "there" : "lost", clip: clip ?? undefined });
  };
  return { shots, keep };
}

/* ------------------------------------------------------------------ */

/**
 * What the camera sees, in a frame of the same shape as the ones on the wall,
 * so that nothing you aimed at is cut off later. The picture is not mirrored,
 * not even in the front camera: you would bend yourself into a C and hang up
 * its mirror image.
 */
export function Viewfinder({ state, screen, letter, rule, strip, onShoot, onWake, onFlip, onClose, note }: { state: CameraState; screen: Camera["video"]; letter: string; /** What every photo has to stick to. */ rule: string; /** The other letters, to switch to. */ strip: ReactNode; /** Says whether it took one. */ onShoot: () => boolean; onWake: () => void; onFlip: () => void; onClose: () => void; note?: ReactNode }) {
  const [blink, setBlink] = useState(0);
  const ready = state === "on";
  const asking = state === "asking";
  return (
    <section className="c-is-for-sofa-finder">
      <div className="c-is-for-sofa-finder-frame">
        <video ref={screen} playsInline muted autoPlay />
        {!ready && <p>{asking ? "Waiting for the camera." : "Tap the button to wake the camera."}</p>}
        {blink > 0 && <span key={blink} className="c-is-for-sofa-blink" />}
        <b className="c-is-for-sofa-target">{letter}</b>
        {note}
      </div>
      <p className="c-is-for-sofa-reminder" style={{ fontSize: `min(1.15rem, calc((100vw - 2.6rem) / ${(ems(rule) * 1.04).toFixed(2)}))` }}>
        {rule}
      </p>
      <div className="c-is-for-sofa-strip">{strip}</div>
      <div className="c-is-for-sofa-controls">
        <button type="button" className="btn btn-ghost" data-testid="close-camera" onClick={onClose}>
          Back
        </button>
        <button
          type="button"
          className="c-is-for-sofa-shutter"
          data-testid="shutter"
          aria-label={`Take the photo for ${letter}`}
          aria-disabled={asking}
          onClick={() => {
            if (asking) return;
            if (!ready) onWake();
            else if (onShoot()) setBlink((n) => n + 1);
          }}
        />
        <button type="button" className="btn btn-ghost" data-testid="flip" disabled={asking} onClick={onFlip}>
          Flip
        </button>
      </div>
    </section>
  );
}
