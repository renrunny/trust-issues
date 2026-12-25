"use client";

import { useEffect } from "react";

/** Between a finger leaving and the browser's own click, if it makes one. */
const CLICK_MS = 60;
/** A click of the browser's this soon after ours is the same tap. */
const SAME_MS = 600;
/** Longer than this is no tap, but a thumb lying there. */
const TAP_MS = 400;

interface Landing {
  button: HTMLElement | null;
  /** What the button stood for when the finger came down. */
  said: string;
  /** The step that was on, and the time. */
  step: string;
  at: number;
}

const buttonAt = (node: Element | null | undefined): HTMLElement | null => node?.closest<HTMLElement>("button, [role='button']") ?? null;
const meaning = (button: HTMLElement | null): string => (button ? [button.dataset.testid, button.getAttribute("aria-label"), button.textContent].join("|") : "");
const stepNow = (): string => document.querySelector<HTMLElement>("[data-testid='phone']")?.dataset.step ?? "";

/**
 * Makes every button on the phone work the way hands do. Phones get held, so:
 *
 * - While a thumb rests on the glass, browsers make no click of what a second
 *   finger taps. We make it ourselves.
 * - A finger that came down on the last page and goes up on this one would
 *   answer a question nobody has read. That click goes nowhere.
 *
 * Pieces that follow fingers themselves (`touch-action: none`, such as Pad)
 * have no onClick, or only listen to clicks without a finger (`detail` 0), and
 * notice nothing of this.
 */
export function useFingers(): void {
  useEffect(() => {
    const fingers = new Map<number, Landing>();
    /** The finger whose taps the browser makes clicks of. */
    let first: Landing | null = null;
    /** The last few, whichever finger it was. */
    let recent: Landing[] = [];
    /** The last click of the browser's, and the last one of ours. */
    let theirs: { button: HTMLElement; at: number } | null = null;
    let ours: { button: HTMLElement; at: number } | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const down = (e: PointerEvent) => {
      const button = buttonAt(e.target instanceof Element ? e.target : null);
      const landing = { button, said: meaning(button), step: stepNow(), at: performance.now() };
      fingers.set(e.pointerId, landing);
      if (e.isPrimary) first = landing;
      recent = [...recent.slice(-5), landing];
    };
    const up = (e: PointerEvent) => {
      const landing = fingers.get(e.pointerId);
      fingers.delete(e.pointerId);
      if (!landing?.button || e.isPrimary || e.pointerType !== "touch") return;
      const { button } = landing;
      if (buttonAt(document.elementFromPoint(e.clientX, e.clientY)) !== button) return;
      const at = performance.now();
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (theirs?.button === button && theirs.at >= at) return;
        if (!button.isConnected || button.matches(":disabled") || elsewhere(landing, button)) return;
        ours = { button, at: performance.now() };
        button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, detail: 1 }));
      }, CLICK_MS);
      timers.add(timer);
    };
    const cancel = (e: PointerEvent) => void fingers.delete(e.pointerId);
    const click = (e: MouseEvent) => {
      // Without a finger: a key, a screen reader, or the one we made ourselves.
      if (!e.isTrusted || e.detail === 0) return;
      const button = buttonAt(e.target instanceof Element ? e.target : null);
      if (!button) return;
      const now = performance.now();
      theirs = { button, at: now };
      const twice = ours?.button === button && now - ours.at < SAME_MS;
      // If what it came down on has gone since, nobody hears the finger leave. So this asks where it landed, and not where it left.
      // Should a phone make clicks of a second finger's taps after all, a thumb that has rested there since the last page doesn't spoil them.
      const meant = recent.some((l) => l.button === button && l.step === stepNow());
      const stray = first !== null && !meant && elsewhere(first, button);
      first = null;
      if (!twice && !stray) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };

    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", cancel, true);
    window.addEventListener("click", click, true);
    return () => {
      for (const timer of timers) clearTimeout(timer);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", cancel, true);
      window.removeEventListener("click", click, true);
    };
  }, []);
}

/**
 * The page has turned under the finger, and what is there now isn't what it
 * came down on. A quick tap on a button that looks the same as before was meant.
 */
function elsewhere(landing: Landing, button: HTMLElement): boolean {
  return landing.step !== stepNow() && (landing.button !== button || landing.said !== meaning(button) || performance.now() - landing.at > TAP_MS);
}
