"use client";

/**
 * The camera, inside the page. Leaving for the phone's own camera app costs ten
 * seconds a photo and sometimes the whole page, so that is only the way out
 * when the browser won't lend us the camera.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { shrinkPhoto, uploadClip } from "@/party";

export type CameraState = "off" | "asking" | "on" | "refused";

export interface Camera {
  state: CameraState;
  /** Asks for the camera, or does nothing if it is running. Call it straight from a tap. */
  open: () => Promise<boolean>;
  /** From the camera on the back to the one on the front, and back again. */
  flip: () => void;
  /** Goes on the <video>. */
  video: (el: HTMLVideoElement | null) => void;
  take: () => Promise<Blob | null>;
}

/** Keeps the camera for as long as `wanted`. */
export function useCamera(wanted: boolean): Camera {
  const [state, setState] = useState<CameraState>("off");
  const stream = useRef<MediaStream | null>(null);
  const screen = useRef<HTMLVideoElement | null>(null);
  const facing = useRef<"environment" | "user">("environment");
  /** Only the newest request counts. */
  const request = useRef(0);

  const show = useCallback(() => {
    const el = screen.current;
    if (!el || !stream.current || el.srcObject === stream.current) return;
    el.srcObject = stream.current;
    void el.play().catch(() => {});
  }, []);

  const letGo = useCallback(() => {
    request.current++;
    for (const t of stream.current?.getTracks() ?? []) t.stop();
    stream.current = null;
  }, []);

  const open = useCallback(async () => {
    if (stream.current?.getVideoTracks()[0]?.readyState === "live") return true;
    letGo();
    const mine = request.current;
    setState("asking");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera in this browser");
      const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing.current, width: { ideal: 1280 }, height: { ideal: 960 } } });
      if (mine !== request.current) {
        for (const t of got.getTracks()) t.stop();
        return false;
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
      return true;
    } catch {
      if (mine === request.current) setState("refused");
      return false;
    }
  }, [letGo, show]);

  const flip = useCallback(() => {
    facing.current = facing.current === "user" ? "environment" : "user";
    letGo();
    void open();
  }, [letGo, open]);

  const video = useCallback(
    (el: HTMLVideoElement | null) => {
      screen.current = el;
      if (el) show();
    },
    [show],
  );

  const take = useCallback(async () => (screen.current && stream.current ? shrinkPhoto(screen.current) : null), []);

  useEffect(() => {
    if (!wanted) return;
    return () => {
      letGo();
      setState((was) => (was === "refused" ? was : "off"));
    };
  }, [wanted, letGo]);

  return { state, open, flip, video, take };
}

/* ------------------------------------------------------------------ */

/** A photo this phone has just taken: on screen at once, on the wall when it has arrived. */
export interface Shot {
  url: string;
  state: "sending" | "there" | "lost";
  clip?: string;
}

/** Shrinks, shows and sends photos. `hang` tells the game, and says whether it took it. */
export function useShots(code: string, hang: (slot: number, clip: string) => Promise<boolean>) {
  const [shots, setShots] = useState<Readonly<Record<number, Shot>>>({});
  const newest = useRef<Record<number, string>>({});
  const urls = useRef<string[]>([]);
  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const keep = async (slot: number, taking: Promise<Blob | null>) => {
    const blob = await taking;
    const url = blob ? URL.createObjectURL(blob) : "";
    if (url) urls.current.push(url);
    newest.current[slot] = url;
    const put = (shot: Shot) => newest.current[slot] === url && setShots((was) => ({ ...was, [slot]: shot }));
    if (!blob) return void put({ url, state: "lost" });
    put({ url, state: "sending" });
    const clip = await uploadClip(code, blob);
    // A later photo for the same letter is already on its way.
    if (newest.current[slot] !== url) return;
    const hung = clip !== null && (await hang(slot, clip));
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
export function Viewfinder({ state, screen, letter, strip, onShoot, onWake, onFlip, onClose, note }: { state: CameraState; screen: Camera["video"]; letter: string; /** The other letters, to switch to. */ strip: ReactNode; onShoot: () => void; onWake: () => void; onFlip: () => void; onClose: () => void; note?: ReactNode }) {
  const [blink, setBlink] = useState(0);
  const ready = state === "on";
  return (
    <section className="c-is-for-sofa-finder">
      <div className="c-is-for-sofa-finder-frame">
        <video ref={screen} playsInline muted autoPlay />
        {!ready && <p>{state === "asking" ? "Waiting for the camera." : "Tap the button to wake the camera."}</p>}
        {blink > 0 && <span key={blink} className="c-is-for-sofa-blink" />}
        <b className="c-is-for-sofa-target">{letter}</b>
      </div>
      <div className="c-is-for-sofa-strip">{strip}</div>
      {note}
      <div className="c-is-for-sofa-controls">
        <button type="button" className="btn btn-ghost" data-testid="close-camera" onClick={onClose}>
          Back
        </button>
        <button
          type="button"
          className="c-is-for-sofa-shutter"
          data-testid="shutter"
          aria-label={`Take the photo for ${letter}`}
          onClick={() => {
            if (!ready) return onWake();
            setBlink((n) => n + 1);
            onShoot();
          }}
        />
        <button type="button" className="btn btn-ghost" data-testid="flip" onClick={onFlip}>
          Flip
        </button>
      </div>
    </section>
  );
}
