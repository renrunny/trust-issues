/**
 * Runs before React starts.
 *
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
