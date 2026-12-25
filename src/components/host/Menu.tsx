"use client";

/**
 * The host menu and the "how to play" overlay. Both are dialogs: focus moves
 * in when they open, Tab stays inside, Esc closes (handled by the screen's
 * key handler), and focus then goes to the show's main button.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { setCalm, setMusicOn, setMuted, setVoiceOn, useMusicOn, useVoiceOn } from "@/client/storage";
import type { PlayerId } from "@/game/types";
import { Avatar, cx } from "@/components/ui";
import { DoomMark, useTv } from "./bits";
import { Kbd } from "./Frame";
import { useArrows } from "@/hub/tv/useArrows";
import { useFullscreen, type HostActions } from "./hooks";
import { RemoteMark } from "./marks";
import { HowToTiles } from "./Opening";

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal shell: scrim, focus trap, and focus handed on afterwards. It goes to the
 * show's main button, not back to whatever opened the dialog: the next press of
 * Space has to move the show along, never open the same dialog again.
 */
export function Dialog({
  label,
  onClose,
  children,
  className,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useArrows(panel);

  // The button that was pressed may be gone, with a question or another page in
  // its place. Focus then stays in the dialog instead of falling behind it.
  useEffect(() => {
    if (document.activeElement !== document.body) return;
    const node = panel.current;
    (node?.querySelector<HTMLElement>("[data-safe]") ?? node?.querySelector<HTMLElement>("[data-autofocus]") ?? node?.querySelector<HTMLElement>(FOCUSABLE))?.focus({ preventScroll: true });
  });

  useEffect(() => {
    const node = panel.current;
    const first = node?.querySelector<HTMLElement>("[data-autofocus]") ?? node?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const head = items[0];
      const tail = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === head || !node.contains(active))) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && (active === tail || !node.contains(active))) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      document.querySelector<HTMLElement>("[data-main]:not([disabled])")?.focus();
    };
  }, []);

  return (
    <div
      className="tv-scrim animate-fade"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} className={cx("card animate-pop max-h-full", className)}>
        {children}
      </div>
    </div>
  );
}

export function CloseButton({ onClose, autoFocus }: { onClose: () => void; autoFocus?: boolean }) {
  return (
    <button type="button" className="btn btn-ghost tv-ctl" onClick={onClose} data-autofocus={autoFocus ? "" : undefined}>
      Close <Kbd>Esc</Kbd>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* How to play                                                         */
/* ------------------------------------------------------------------ */

export function HowToOverlay({ onClose }: { onClose: () => void }) {
  return (
    <Dialog label="How to play" onClose={onClose} className="flex w-[72rem] flex-col gap-5 p-7">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-[2.6rem] font-extrabold">How to play, in one minute</h2>
        <CloseButton onClose={onClose} autoFocus />
      </div>
      <HowToTiles />
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */

function Toggle({ label, on, onChange, hint }: { label: string; on: boolean; onChange: (next: boolean) => void; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="tv-row tv-row-btn"
      onClick={() => onChange(!on)}
    >
      <span className="flex-1">
        {label} {hint && <Kbd>{hint}</Kbd>}
      </span>
      <span className={cx("pill min-w-[4.2rem] justify-center text-[1.05rem]", on ? "tv-mint" : "text-mute")}>
        {on ? "✓ On" : "Off"}
      </span>
    </button>
  );
}

type Confirm = { kind: "kick"; pid: PlayerId } | { kind: "abort" } | null;

export function MenuOverlay({
  onClose,
  onHowTo,
  actions,
  muted,
  token,
  origin,
  focusPid,
  onShelf,
}: {
  onClose: () => void;
  onHowTo: () => void;
  actions: HostActions;
  muted: boolean;
  token: string;
  origin: string;
  /** Player whose row should take focus (the lobby opens the menu from a player chip). */
  focusPid?: PlayerId | null;
  onShelf?: () => void;
}) {
  const { view, calm } = useTv();
  const { act, busy } = actions;
  const fullscreen = useFullscreen();
  const voiceOn = useVoiceOn();
  const musicOn = useMusicOn();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [copied, setCopied] = useState<"no" | "yes" | "manual">("no");
  const link = `${origin}/host/${view.code}#k=${token}`;
  const inGame = view.stage !== "lobby";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      // No clipboard permission: show the link so it can be copied by hand.
      setCopied("manual");
    }
  }

  return (
    <Dialog label="Host menu" onClose={onClose} className="flex w-[66rem] flex-col gap-4 p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-[2.2rem] font-extrabold">Host menu</h2>
        <CloseButton onClose={onClose} autoFocus={!focusPid} />
      </div>

      <div className="grid min-h-0 grid-cols-[1fr_1.25fr] gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          {inGame && (
            <section aria-label="Pace" className="flex flex-col">
              <Toggle label="The show runs itself" on={!!view.settings.auto} onChange={(auto) => void act({ type: "settings", patch: { auto } }, "settings")} />
              <Toggle
                label="Relaxed pace: 50% more time"
                on={view.settings.pace === "relaxed"}
                onChange={(on) => void act({ type: "settings", patch: { pace: on ? "relaxed" : "normal" } }, "settings")}
              />
            </section>
          )}
          <section aria-label="Screen settings" className="flex flex-col">
            <Toggle label="Sound" hint="M" on={!muted} onChange={(on) => setMuted(!on)} />
            {!muted && (
              <>
                <Toggle label="Polly's voice" on={voiceOn} onChange={setVoiceOn} />
                <Toggle label="Music" on={musicOn} onChange={setMusicOn} />
              </>
            )}
            <Toggle label="Reduce motion" on={calm} onChange={(on) => setCalm(on)} />
            <Toggle label="Fullscreen" hint="F" on={fullscreen.on} onChange={fullscreen.toggle} />
            <button type="button" className="tv-row tv-row-btn" onClick={onHowTo}>
              <span className="flex-1">
                How to play <Kbd>H</Kbd>
              </span>
              <span aria-hidden>→</span>
            </button>
          </section>

          {/* The question below needs the room on a full menu. */}
          {confirm?.kind !== "abort" && (
            <section aria-label="Move the host" className="flex flex-col gap-2">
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
              <p className="text-mute text-[1.05rem] leading-snug">
                Opens these controls on another device. Anyone with the link controls the game, so share it with care.
              </p>
            </section>
          )}

          {inGame && (
            <section aria-label="End the game" className="mt-auto flex flex-col gap-2">
              {confirm?.kind === "abort" ? (
                <div className="flex flex-wrap items-center gap-2" role="alert">
                  <span className="w-full text-[1.15rem] font-bold">End this game? The points so far are lost.</span>
                  <button
                    type="button"
                    className="btn btn-coral tv-mini-btn"
                    disabled={busy.has("abort")}
                    onClick={async () => {
                      await act({ type: "abort" });
                      setConfirm(null);
                      onClose();
                    }}
                  >
                    End it
                  </button>
                  {onShelf && (
                    <button type="button" data-testid="menu-shelf" className="btn btn-coral tv-mini-btn" onClick={onShelf}>
                      Another game
                    </button>
                  )}
                  <button type="button" data-safe className="btn tv-mini-btn" onClick={() => setConfirm(null)}>
                    Keep playing
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn-ghost tv-ctl tv-danger self-start" onClick={() => setConfirm({ kind: "abort" })}>
                  End game
                </button>
              )}
            </section>
          )}
        </div>

        <section aria-label="Players" className="flex min-h-0 min-w-0 flex-col gap-2">
          <h3 className="text-mute text-[1.15rem] font-bold">
            Players. Give one of them the remote and their phone gets the Next button.
          </h3>
          {view.players.length === 0 && <p className="text-mute text-[1.15rem]">Nobody has joined yet.</p>}
          <ul className="tv-scroll flex max-h-[30rem] flex-col">
            {view.players.map((p) => {
              const asking = confirm?.kind === "kick" && confirm.pid === p.id;
              return (
                <li key={p.id} className="tv-row text-[1.2rem]">
                  <Avatar index={p.avatar} dim={!p.connected} className="text-[1.05rem]" />
                  {asking ? (
                    <span className="flex min-w-0 flex-1 items-center gap-2" role="alert">
                      <span className="min-w-0 flex-1 truncate font-bold">Remove {p.name}?</span>
                      <button
                        type="button"
                        className="btn btn-coral tv-mini-btn"
                        disabled={busy.has(`kick:${p.id}`)}
                        onClick={async () => {
                          await act({ type: "kick", pid: p.id }, `kick:${p.id}`);
                          setConfirm(null);
                        }}
                      >
                        Yes, remove
                      </button>
                      <button type="button" data-safe className="btn tv-mini-btn" onClick={() => setConfirm(null)}>
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <>
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="truncate font-bold">
                          {p.name}
                          {p.doomed && <DoomMark />}
                        </span>
                        {p.remote && <span className="tv-tag inline-flex items-center gap-[0.35em]"><RemoteMark /> remote</span>}
                        {p.role === "audience" && <span className="tv-tag">watching</span>}
                        {!p.connected && <span className="tv-tag text-coral">offline</span>}
                      </span>
                      {p.role === "player" && (
                        <button
                          type="button"
                          className="btn tv-mini-btn"
                          data-autofocus={focusPid === p.id ? "" : undefined}
                          disabled={busy.has(`remote:${p.id}`)}
                          onClick={() => void act({ type: "remote", pid: p.id, on: !p.remote }, `remote:${p.id}`)}
                        >
                          {p.remote ? "Take remote" : "Give remote"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost tv-mini-btn"
                        data-autofocus={focusPid === p.id && p.role !== "player" ? "" : undefined}
                        aria-label={`Remove ${p.name}`}
                        onClick={() => setConfirm({ kind: "kick", pid: p.id })}
                      >
                        Remove
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </Dialog>
  );
}
