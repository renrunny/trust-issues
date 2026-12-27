"use client";

/** Getting the others in, in a room without a TV: the code to scan off this phone, and a link to send. */

import { useState } from "react";
import { Qr } from "@/components/host/Qr";
import { ErrorNote } from "@/components/play/parts";
import { Avatar, cx, listNames } from "@/components/ui";
import type { Hub } from "@/hub/client/useHub";
import type { RoomView } from "@/hub/types";
import { BRAND } from "../brand";
import { Code } from "../tv/bits";
import { Sheet } from "./Sheet";

function useInvite(hub: Hub): { url: string; host: string } {
  const origin = hub.site ?? (typeof window === "undefined" ? "" : window.location.origin);
  return { url: `${origin}/play/${hub.code}`, host: origin.replace(/^https?:\/\//, "") };
}

/** Sends the link with whatever the phone has for that, or copies it. */
function ShareButton({ url, code }: { url: string; code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  async function share() {
    if (canShare) {
      try {
        await navigator.share({ title: BRAND.name, text: `Come and play. Room ${code}.`, url });
        return;
      } catch (err) {
        // Changed their mind. Anything else: copy it instead.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("manual");
    }
  }
  return (
    <>
      <button type="button" data-testid="share-room" className="btn btn-block" onClick={() => void share()}>
        {state === "copied" ? "✓ Link copied" : canShare ? "Send them the link" : "Copy the link"}
      </button>
      {state === "manual" && <input readOnly aria-label="Link to this room" className="field text-base" value={url} onFocus={(e) => e.currentTarget.select()} />}
    </>
  );
}

/** Big enough to scan from the next stool. */
export function InviteCode({ hub }: { hub: Hub }) {
  const { url, host } = useInvite(hub);
  return (
    <section className="flex flex-col items-center gap-3 text-center" aria-label="How the others join" data-testid="invite">
      <div className="w-[min(62vw,15rem)] rounded-[1.2rem] bg-white p-1.5">
        <Qr text={url} label={`QR code that opens ${url}`} className="block w-full" />
      </div>
      <p className="text-lg leading-snug">
        Point a camera at this, or go to <strong className="text-gold break-all">{host}</strong> and type
      </p>
      <Code code={hub.code} className="text-[2.6rem]" />
      <ShareButton url={url} code={hub.code} />
    </section>
  );
}

/** Who is here, and a way in for the next one. Alone, the way in is all there is to see. */
export function Company({ hub, room }: { hub: Hub; room: RoomView }) {
  if (room.people.length < 2) {
    return (
      <div className="card flex flex-col gap-3 p-4">
        <h2 className="font-display text-center text-2xl font-extrabold">Get the others in</h2>
        <InviteCode hub={hub} />
      </div>
    );
  }
  return (
    <section className="card flex flex-col gap-2 px-4 py-3" aria-label="Who is here" data-testid="company">
      <div className="flex items-center gap-3">
        <span className="flex min-w-0 flex-1 flex-wrap gap-1" aria-hidden>
          {room.people.map((p) => (
            <Avatar key={p.id} index={p.avatar} dim={!p.connected} className="text-lg" />
          ))}
        </span>
        <AddButton hub={hub} className="btn-sm shrink-0" />
      </div>
      <p className="text-mute text-base leading-tight font-bold">{listNames(room.people.map((p) => p.name))}</p>
    </section>
  );
}

export function AddButton({ hub, className }: { hub: Hub; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-testid="invite-open" className={cx("btn", className)} onClick={() => setOpen(true)}>
        Add someone
      </button>
      {open && <InviteSheet hub={hub} onClose={() => setOpen(false)} />}
    </>
  );
}

export function InviteSheet({ hub, onClose }: { hub: Hub; onClose: () => void }) {
  return (
    <Sheet label="Add someone" onClose={onClose}>
      <InviteCode hub={hub} />
      {!hub.online && <ErrorNote>This phone is offline right now. The code works again once it&apos;s back.</ErrorNote>}
      <button type="button" className="btn btn-gold btn-lg btn-block" onClick={onClose}>
        Done
      </button>
    </Sheet>
  );
}
