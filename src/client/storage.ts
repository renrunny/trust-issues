"use client";

/**
 * Small, safe wrapper around localStorage.
 *
 * - Never throws (private browsing, full disk, storage switched off): values
 *   fall back to memory, so the current visit still works.
 * - Works with useSyncExternalStore, so components re-render when a value
 *   changes, including from another tab.
 */

import { useMemo, useSyncExternalStore } from "react";
import type { HowtoKey } from "@/game/types";

const memory = new Map<string, string>();
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function readRaw(key: string): string | null {
  try {
    const value = window.localStorage.getItem(key);
    if (value !== null) return value;
  } catch {
    // fall through to memory
  }
  return memory.get(key) ?? null;
}

export function writeRaw(key: string, value: string | null): void {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // memory copy is enough for this visit
  }
  emit();
}

/**
 * Raw stored string for `key`.
 * `undefined` means "not known yet" (server render / before hydration);
 * `null` means "nothing stored".
 */
export function useStoredRaw(key: string): string | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => undefined,
  );
}

function parseJson<T>(raw: string | null | undefined): T | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function useStoredJson<T>(key: string): T | null | undefined {
  const raw = useStoredRaw(key);
  return useMemo(() => parseJson<T>(raw), [raw]);
}

/* ------------------------------------------------------------------ */
/* What the game keeps on a device                                     */
/* ------------------------------------------------------------------ */

export interface Seat {
  id: string;
  token: string;
  name: string;
}

/**
 * `ns` lets one browser hold several players at once (open /play/CODE?seat=2
 * in another tab). Handy for trying the game alone, and used by the tests.
 */
const seatKey = (code: string, ns: string) => `ti:seat:${code}${ns ? `:${ns}` : ""}`;
const hostKey = (code: string) => `ti:host:${code}`;
const NAME_KEY = "ti:name";
const AVATAR_KEY = "ti:avatar";
const KNOWS_KEY = "ti:knows";
const SKIP_KEY = "ti:skip-howtos";

export function useSeat(code: string, ns = ""): Seat | null | undefined {
  return useStoredJson<Seat>(seatKey(code, ns));
}

export function saveSeat(code: string, ns: string, seat: Seat | null): void {
  writeRaw(seatKey(code, ns), seat ? JSON.stringify(seat) : null);
  if (seat) writeRaw(NAME_KEY, seat.name);
}

export function useHostToken(code: string): string | null | undefined {
  return useStoredRaw(hostKey(code));
}

export function saveHostToken(code: string, token: string | null): void {
  writeRaw(hostKey(code), token);
}

export function lastName(): string {
  return readRaw(NAME_KEY) ?? "";
}

/** The character this phone played last, or undefined. */
export function lastAvatar(): number | undefined {
  const n = Number(readRaw(AVATAR_KEY) ?? "");
  return readRaw(AVATAR_KEY) !== null && Number.isInteger(n) ? n : undefined;
}

export function saveAvatar(avatar: number): void {
  writeRaw(AVATAR_KEY, String(avatar));
}

/** What this phone has already had explained, so that regulars aren't told twice. */
export function explained(): HowtoKey[] {
  const known = parseJson<HowtoKey[]>(readRaw(KNOWS_KEY));
  return Array.isArray(known) ? known : [];
}

export function rememberExplained(key: HowtoKey): void {
  const known = explained();
  if (!known.includes(key)) writeRaw(KNOWS_KEY, JSON.stringify([...known, key]));
}

/** Whether this phone asked to skip the how-tos last time. */
export function skipsHowtos(): boolean {
  return readRaw(SKIP_KEY) === "1";
}

export function saveSkipsHowtos(skip: boolean): void {
  writeRaw(SKIP_KEY, skip ? "1" : null);
}

/* ------------------------------------------------------------------ */
/* Preferences                                                         */
/* ------------------------------------------------------------------ */

const MUTE_KEY = "ti:mute";
const VOICE_KEY = "ti:voice";
const MUSIC_KEY = "ti:music";
const MOTION_KEY = "ti:motion";
const PHONE_SOUND_KEY = "ti:phone-sound";

export function useMuted(): boolean {
  return useStoredRaw(MUTE_KEY) === "1";
}

export function setMuted(muted: boolean): void {
  writeRaw(MUTE_KEY, muted ? "1" : null);
}

/** Sound from this phone in a room without a TV. Off until its owner wants it: the bar didn't ask for it. */
export function usePhoneSoundOn(): boolean {
  return useStoredRaw(PHONE_SOUND_KEY) === "1";
}

export function setPhoneSoundOn(on: boolean): void {
  writeRaw(PHONE_SOUND_KEY, on ? "1" : null);
}

/** The host's voice. On unless switched off; the captions are always shown. */
export function useVoiceOn(): boolean {
  return useStoredRaw(VOICE_KEY) !== "0";
}

export function setVoiceOn(on: boolean): void {
  writeRaw(VOICE_KEY, on ? null : "0");
}

export function useMusicOn(): boolean {
  return useStoredRaw(MUSIC_KEY) !== "0";
}

export function setMusicOn(on: boolean): void {
  writeRaw(MUSIC_KEY, on ? null : "0");
}

function osPrefersCalm(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** True when animations should be kept to simple fades. Follows the device setting unless overridden here. */
export function useCalm(): boolean {
  const raw = useStoredRaw(MOTION_KEY);
  if (raw === undefined) return false;
  if (raw === "reduced") return true;
  if (raw === "full") return false;
  return osPrefersCalm();
}

export function setCalm(calm: boolean): void {
  writeRaw(MOTION_KEY, calm ? "reduced" : "full");
  document.documentElement.dataset.motion = calm ? "reduced" : "full";
}

/* ---- the studio card ---- */

const identKey = (code: string) => `ti:ident:${code}`;

/** Marks a room as brand new, so that its TV opens with the studio card. */
export function queueIdent(code: string): void {
  try {
    sessionStorage.setItem(identKey(code), "1");
  } catch {
    // Private mode: the show simply starts without it.
  }
}

export function identQueued(code: string): boolean {
  try {
    return sessionStorage.getItem(identKey(code)) !== null;
  } catch {
    return false;
  }
}

export function identShown(code: string): void {
  try {
    sessionStorage.removeItem(identKey(code));
  } catch {
    // Nothing to forget.
  }
}
