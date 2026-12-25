/** Runs before React starts. */

/**
 * What iPhones on iOS 15.4 to 16.3 don't have yet and our code uses. Those
 * phones (6s, 7, the first SE) get no newer iOS, and somebody in the family
 * still has one. Syntax is a matter for the build: see scripts/old-phones.ts.
 */
AbortSignal.timeout ??= (ms) => {
  const cut = new AbortController();
  setTimeout(() => cut.abort(new DOMException("The operation timed out.", "TimeoutError")), ms);
  return cut.signal;
};

function lend(name: string, value: (this: unknown[], ...args: never[]) => unknown): void {
  if (!(name in Array.prototype)) Object.defineProperty(Array.prototype, name, { value, configurable: true, writable: true });
}
lend("toReversed", function () {
  return [...this].reverse();
});
lend("toSorted", function (by?: (a: unknown, b: unknown) => number) {
  return [...this].sort(by);
});
lend("toSpliced", function (...args: Parameters<unknown[]["splice"]>) {
  const copy = [...this];
  copy.splice(...args);
  return copy;
});
lend("with", function (at: number, value: unknown) {
  const copy = [...this];
  copy[at < 0 ? copy.length + at : at] = value;
  return copy;
});

/** Measures every container for browsers without container units (Safari before 16). See scripts/container-units.cjs. */
if (!CSS.supports("width", "1cqw")) {
  const sizes = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      if (!target.isConnected) {
        sizes.unobserve(target);
        continue;
      }
      const { style } = target as HTMLElement;
      style.setProperty("--cqw", `${contentRect.width / 100}px`);
      if (tall.has(target)) style.setProperty("--cqh", `${contentRect.height / 100}px`);
    }
  });
  const tall = new WeakSet<Element>();
  const meet = (name: string, target: EventTarget | null | undefined) => {
    if (!name.startsWith("cq-") || !(target instanceof Element)) return;
    if (name === "cq-size") tall.add(target);
    sizes.observe(target);
  };
  document.addEventListener("animationstart", (e) => meet(e.animationName, e.target), true);
  // The ones that were on the page before this script.
  for (const a of document.getAnimations()) if (a instanceof CSSAnimation) meet(a.animationName, (a.effect as KeyframeEffect | null)?.target);
}

/**
 * React listens for every event there is, also for the one that says "this
 * loop has come round again". Nothing here uses that one. But as long as
 * anybody listens for it, the browser has to wake the page at every turn of
 * every endless loop, and a stage full of breathing characters is then worked
 * out and drawn again up to 60 times a second for nothing. Without the
 * listener the loops run on the graphics chip alone.
 */

const listen = EventTarget.prototype.addEventListener;

EventTarget.prototype.addEventListener = function (this: EventTarget, ...args: Parameters<typeof listen>) {
  if (args[0] !== "animationiteration") listen.apply(this, args);
};

export {};
