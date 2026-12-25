"use client";

import { useEffect } from "react";

/** Between a finger leaving and the browser's own click, if it makes one. */
const CLICK_MS = 60;
/** A click of the browser's this soon after ours can be the same tap. */
const SAME_MS = 600;
/** A tap is over by then, and hasn't gone further than this. Anything else is a hand that holds the phone, or a swipe. */
const TAP_MS = 700;
const TAP_PX = 15;
/** Two fingertips that land this close together on one button are one tap. */
const TOGETHER_MS = 80;
/** Somebody who presses slowly means it all the same. Longer than this is a thumb lying there. */
const SLOW_MS = 1000;

interface Landing {
  /** What it came down on. */
  target: HTMLElement | null;
  /** What that stood for at the time. */
  said: string;
  /** The step that was on, the time and the place. */
  step: string;
  /** Every button there was. */
  buttons: Set<Element>;
  at: number;
  x: number;
  y: number;
  /** Another finger was on the glass at some point while it was. */
  crowded: boolean;
  lifted: boolean;
  /** Its click has been made, by the browser or by us. */
  spent: boolean;
}

const BUTTON = "button, [role='button']";
const buttonAt = (node: Element | null | undefined): HTMLElement | null => node?.closest<HTMLElement>(BUTTON) ?? null;
/** Everything a tap can do something to. Fields look after themselves. */
const tappableAt = (node: Element | null | undefined): HTMLElement | null => node?.closest<HTMLElement>(`${BUTTON}, label, a[href]`) ?? null;
const meaning = (it: HTMLElement | null): string => (it ? [it.dataset.testid, it.getAttribute("aria-label"), it.textContent].join("|") : "");
const stepNow = (): string => document.querySelector<HTMLElement>("[data-testid='phone']")?.dataset.step ?? "";
const elementOf = (target: EventTarget | null): Element | null => (target instanceof Element ? target : null);

/**
 * Makes every button on the phone work the way hands do. Phones get held, so:
 *
 * - While a second finger is on the glass, browsers make no click of a tap. We
 *   make it ourselves, whichever finger came first, as long as it was a tap.
 * - A finger that came down on the last page and goes up on this one would
 *   answer a question nobody has read. That click goes nowhere.
 *
 * It listens to touches and not to pointers: a resting thumb that rolls a
 * little counts as scrolling, and then there are no pointer events for any
 * finger until all of them are gone.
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
    let lastWasTouch = false;
    /** The last click we made. */
    let ours: { target: HTMLElement; at: number } | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const land = (node: Element | null, x: number, y: number, touch: boolean): Landing => {
      const target = tappableAt(node);
      const landing = { target, said: meaning(target), step: stepNow(), buttons: new Set(document.querySelectorAll(BUTTON)), at: performance.now(), x, y, crowded: false, lifted: !touch, spent: false };
      recent = [...recent.slice(-7), landing];
      lastWasTouch = touch;
      return landing;
    };
    /** One landing has had its click, and so has every finger that landed there together with it. */
    const spend = (landing: Landing) => {
      for (const l of recent) if (l.target === landing.target && Math.abs(l.at - landing.at) < TOGETHER_MS) l.spent = true;
      landing.spent = true;
    };

    const mouse = (e: PointerEvent) => {
      if (e.pointerType !== "touch") first = land(elementOf(e.target), e.clientX, e.clientY, false);
    };
    const down = (e: TouchEvent) => {
      // Nobody tells us that a finger has gone if what it came down on went first.
      const there = new Set(Array.from(e.touches, (t) => t.identifier));
      for (const id of fingers.keys()) if (!there.has(id)) fingers.delete(id);
      const alone = fingers.size === 0;
      for (const t of Array.from(e.changedTouches)) {
        const landing = land(elementOf(t.target), t.clientX, t.clientY, true);
        if (alone && fingers.size === 0) first = landing;
        fingers.set(t.identifier, landing);
      }
      if (e.touches.length > 1) for (const l of fingers.values()) l.crowded = true;
    };
    const up = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        const landing = fingers.get(t.identifier);
        fingers.delete(t.identifier);
        if (!landing) continue;
        landing.lifted = true;
        const { target } = landing;
        if (!target || !landing.crowded || performance.now() - landing.at > TAP_MS || Math.hypot(t.clientX - landing.x, t.clientY - landing.y) > TAP_PX) continue;
        if (tappableAt(document.elementFromPoint(t.clientX, t.clientY)) !== target) continue;
        const timer = setTimeout(() => {
          timers.delete(timer);
          if (landing.spent || !target.isConnected || target.matches(":disabled") || elsewhere(landing, target)) return;
          spend(landing);
          ours = { target, at: performance.now() };
          target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, detail: 1 }));
        }, CLICK_MS);
        timers.add(timer);
      }
    };
    const cancel = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) fingers.delete(t.identifier);
    };
    const click = (e: MouseEvent) => {
      // Without a finger: a key, a screen reader, or the one we made ourselves.
      if (!e.isTrusted || e.detail === 0) return;
      // Two thumbs that tap together are one tap to an iPhone, halfway between them and with a Command key that no phone has.
      if (lastWasTouch && e.metaKey) return drop(e);
      const node = elementOf(e.target);
      const target = tappableAt(node);
      if (!target) return;
      const here = recent.filter((l) => l.target === target && l.lifted);
      const its = here.findLast((l) => !l.spent);
      if (its) spend(its);
      const button = buttonAt(node);
      if (!button) return;
      const twice = !its && here.length > 0 && ours?.target === button && performance.now() - ours.at < SAME_MS;
      // If what it came down on has gone since, nobody hears the finger leave. So this asks where it landed, and not where it left.
      // Should a phone make clicks of a second finger's taps after all, a thumb that has rested there since the last page doesn't spoil them.
      const meant = recent.some((l) => l.target === button && l.step === stepNow());
      const stray = first !== null && !meant && elsewhere(first, button);
      first = null;
      if (twice || stray) drop(e);
    };

    const quietly = { capture: true, passive: true };
    window.addEventListener("pointerdown", mouse, true);
    window.addEventListener("touchstart", down, quietly);
    window.addEventListener("touchend", up, quietly);
    window.addEventListener("touchcancel", cancel, quietly);
    window.addEventListener("click", click, true);
    return () => {
      for (const timer of timers) clearTimeout(timer);
      window.removeEventListener("pointerdown", mouse, true);
      window.removeEventListener("touchstart", down, true);
      window.removeEventListener("touchend", up, true);
      window.removeEventListener("touchcancel", cancel, true);
      window.removeEventListener("click", click, true);
    };
  }, []);
}

function drop(e: Event): void {
  e.preventDefault();
  e.stopImmediatePropagation();
}

/**
 * The page has turned under the finger, and what is there now isn't what it
 * came down on. A tap on a button that looks the same as before was meant.
 *
 * Within one step a game may swap its buttons at every tap, so there only a
 * finger that has lain there for a while counts, and only for a button that
 * came later.
 */
function elsewhere(landing: Landing, target: HTMLElement): boolean {
  const other = landing.target !== target || landing.said !== meaning(target);
  const age = performance.now() - landing.at;
  if (landing.step !== stepNow()) return other || age > SLOW_MS;
  return other && age > TAP_MS && !landing.buttons.has(target);
}
