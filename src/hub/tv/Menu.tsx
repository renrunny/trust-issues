"use client";

/** The host's menu on the hub's own screens and over any game. */

import { useEffect, useState } from "react";
import type { House, HouseAsk, ApiResult } from "@/client/api";
import { setCalm, setMuted, useCalm, useMuted } from "@/client/storage";
import { Avatar, cx } from "@/components/ui";
import { Kbd } from "@/components/host/Frame";
import { useFullscreen } from "@/components/host/hooks";
import { CloseButton, Dialog } from "@/components/host/Menu";
import type { HubAction, PersonView, RoomView } from "@/hub/types";
import { HouseForm } from "../HouseForm";
import { NightList } from "./Shelf";

function Toggle({ label, on, onChange, hint, testId }: { label: string; on: boolean; onChange: (next: boolean) => void; hint?: string; testId?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} data-testid={testId} className="tv-row tv-row-btn" onClick={() => onChange(!on)}>
      <span className="flex-1">
        {label} {hint && <Kbd>{hint}</Kbd>}
      </span>
      <span className={cx("pill min-w-[4.2rem] justify-center text-[1.05rem]", on ? "tv-mint" : "text-mute")}>{on ? "✓ On" : "Off"}</span>
    </button>
  );
}

export type MenuPage = "menu" | "house" | "night";

export function HubMenu({
  room,
  page: first = "menu",
  focus,
  link,
  busy,
  send,
  house,
  ready,
  changeHouse,
  reloadHouse,
  onClose,
}: {
  room: RoomView;
  page?: MenuPage;
  /** Whose row to point at, when the menu was opened by pressing a person. */
  focus?: string | null;
  /** The address that hands these controls to another device. */
  link: string;
  busy: ReadonlySet<string>;
  send: (action: HubAction, key?: string) => void;
  house: House | null | undefined;
  /** Whether this site can sign anybody in. */
  ready: boolean;
  changeHouse: (ask: HouseAsk) => Promise<ApiResult<{ house: House | null }>>;
  /** Asks who lives in the house again: phones add people all evening. */
  reloadHouse: () => void;
  onClose: () => void;
}) {
  const [page, setPage] = useState<MenuPage>(first);
  const [sure, setSure] = useState<string | null>(null);
  const [copied, setCopied] = useState<"no" | "yes" | "manual">("no");
  const calm = useCalm();
  const muted = useMuted();
  const fullscreen = useFullscreen();
  const playing = room.stage === "table" && !room.table?.results;

  useEffect(() => {
    if (page === "house") reloadHouse();
  }, [page, reloadHouse]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      setCopied("manual");
    }
  }

  if (page === "night") {
    return (
      <Dialog label="Tonight" onClose={onClose} className="flex w-[62rem] flex-col gap-4 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-[2.2rem] font-extrabold">Tonight&apos;s games</h2>
          <CloseButton onClose={onClose} autoFocus />
        </div>
        <div className="tv-scroll max-h-[30rem]">
          <NightList room={room} />
        </div>
      </Dialog>
    );
  }

  if (page === "house") {
    return (
      <Dialog label="Your house" onClose={onClose} className="flex w-[40rem] flex-col gap-4 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-[2.2rem] font-extrabold">{room.house ?? "Your house"}</h2>
          <CloseButton onClose={onClose} />
        </div>
        {room.house && house ? (
          <>
            <p className="text-[1.35rem] leading-snug">
              Phones that join this room can tap their own face, and every win is written down.
            </p>
            <ul className="flex flex-wrap gap-3">
              {house.people.map((p) => (
                <li key={p.id} className="pill text-[1.25rem]" style={{ paddingLeft: "0.25em" }}>
                  <Avatar index={p.avatar} className="text-[0.95em]" /> {p.name}
                </li>
              ))}
              {house.people.length === 0 && <li className="text-mute text-[1.25rem]">Nobody yet. People are added when they join and tick &quot;Remember me&quot;.</li>}
            </ul>
            <div className="flex gap-3">
              <button type="button" className="btn btn-ghost tv-ctl" onClick={() => void changeHouse({ do: "leave", room: room.code }).then((r) => r.ok && setPage("menu"))}>
                Sign out on this TV
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-mute text-[1.3rem] leading-snug">
              Sign in once on this TV. From then on everyone taps their own face to join, and the wins add up from one night to the next.
            </p>
            <HouseForm big submit={changeHouse} room={room.code} onDone={onClose} />
          </>
        )}
      </Dialog>
    );
  }

  return (
    <Dialog label="Host menu" onClose={onClose} className="flex w-[66rem] flex-col gap-4 p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-[2.2rem] font-extrabold">Menu</h2>
        <CloseButton onClose={onClose} autoFocus={!focus} />
      </div>
      <div className="grid min-h-0 grid-cols-[1fr_1.25fr] gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-label="Settings" className="flex flex-col">
            <Toggle label="Relaxed pace: 50% more time" testId="toggle-pace" on={room.pace === "relaxed"} onChange={(on) => send({ do: "pace", pace: on ? "relaxed" : "normal" })} />
            <Toggle label="Sound" hint="M" on={!muted} onChange={(on) => setMuted(!on)} />
            <Toggle label="Reduce motion" on={calm} onChange={setCalm} />
            <Toggle label="Fullscreen" hint="F" on={fullscreen.on} onChange={fullscreen.toggle} />
            <button type="button" className="tv-row tv-row-btn" onClick={() => setPage("night")}>
              <span className="flex-1">Tonight&apos;s games</span>
              <span className="text-mute">{room.night.length}</span>
            </button>
            {(ready || room.house) && (
              <button type="button" className="tv-row tv-row-btn" data-testid="menu-house" onClick={() => setPage("house")}>
                <span className="flex-1">{room.house ? "Your house" : "Sign in to your house"}</span>
                <span className="text-mute truncate">{room.house ?? "→"}</span>
              </button>
            )}
          </section>

          <section aria-label="Move the controls" className="flex flex-col gap-2">
            <button type="button" className="btn tv-ctl self-start" onClick={copyLink}>
              {copied === "yes" ? "✓ Host link copied" : "Copy host link"}
            </button>
            {copied === "manual" && (
              <input
                readOnly
                aria-label="Host link"
                className="field"
                style={{ minHeight: 0, padding: "0.4rem 0.7rem", fontSize: "0.95rem" }}
                value={link}
                onFocus={(e) => e.currentTarget.select()}
              />
            )}
            <p className="text-mute text-[1.05rem] leading-snug">Opens these controls on another device. Anyone with the link runs the room, so share it with care.</p>
          </section>

          {playing && (
            <section aria-label="End the game" className="mt-auto">
              {sure === "end" ? (
                <div className="flex flex-wrap items-center gap-2" role="alert">
                  <span className="text-[1.15rem] font-bold">Stop this game? Nobody wins it.</span>
                  <button
                    type="button"
                    data-testid="menu-end-yes"
                    className="btn btn-coral tv-mini-btn"
                    disabled={busy.has("shelf")}
                    onClick={() => {
                      send({ do: "shelf" });
                      onClose();
                    }}
                  >
                    Yes, back to the shelf
                  </button>
                  <button type="button" data-safe className="btn tv-mini-btn" onClick={() => setSure(null)}>
                    Keep playing
                  </button>
                </div>
              ) : (
                <button type="button" data-testid="menu-end" className="btn btn-ghost tv-ctl tv-danger" onClick={() => setSure("end")}>
                  Stop this game
                </button>
              )}
            </section>
          )}
        </div>

        <section aria-label="People" className="flex min-h-0 min-w-0 flex-col gap-2">
          <h3 className="text-mute text-[1.15rem] font-bold">Whoever is in charge can pick games and start them from their phone.</h3>
          {room.people.length === 0 && <p className="text-mute text-[1.15rem]">Nobody has joined yet.</p>}
          <ul className="tv-scroll flex max-h-[30rem] flex-col">
            {room.people.map((p) => (
              <PersonRow key={p.id} p={p} asking={sure === p.id} focus={focus === p.id} busy={busy} setSure={setSure} send={send} />
            ))}
          </ul>
        </section>
      </div>
    </Dialog>
  );
}

function PersonRow({
  p,
  asking,
  focus,
  busy,
  setSure,
  send,
}: {
  p: PersonView;
  asking: boolean;
  focus: boolean;
  busy: ReadonlySet<string>;
  setSure: (id: string | null) => void;
  send: (action: HubAction, key?: string) => void;
}) {
  if (asking) {
    return (
      <li className="tv-row text-[1.2rem]" role="alert">
        <Avatar index={p.avatar} className="text-[1.05rem]" />
        <span className="min-w-0 flex-1 truncate font-bold">Remove {p.name}?</span>
        <button
          type="button"
          className="btn btn-coral tv-mini-btn"
          disabled={busy.has(`kick:${p.id}`)}
          onClick={() => {
            send({ do: "kick", pid: p.id }, `kick:${p.id}`);
            setSure(null);
          }}
        >
          Yes, remove
        </button>
        <button type="button" data-safe className="btn tv-mini-btn" onClick={() => setSure(null)}>
          Cancel
        </button>
      </li>
    );
  }
  return (
    <li className="tv-row text-[1.2rem]">
      <Avatar index={p.avatar} dim={!p.connected} className="text-[1.05rem]" />
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <span className="truncate font-bold">{p.name}</span>
        {p.lead && <span className="tv-tag">in charge</span>}
        {!p.connected && <span className="tv-tag text-coral">asleep</span>}
      </span>
      {!p.lead && (
        <button type="button" className="btn tv-mini-btn" data-autofocus={focus ? "" : undefined} disabled={busy.has("lead")} onClick={() => send({ do: "lead", pid: p.id })}>
          Put in charge
        </button>
      )}
      <button type="button" className="btn tv-mini-btn" onClick={() => send({ do: "sit", pid: p.id, out: !p.sitOut }, `sit:${p.id}`)}>
        {p.sitOut ? "Deal in" : "Sit out"}
      </button>
      <button type="button" className="btn btn-ghost tv-mini-btn" aria-label={`Remove ${p.name}`} onClick={() => setSure(p.id)}>
        Remove
      </button>
    </li>
  );
}
