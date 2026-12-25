"use client";

/** The family's dictionary, along the bottom of the TV: everything that has a name, with its name beside it. */

import type { Named } from "./engine";
import { LEDGE, shelf, SMALL } from "./stage";
import { Brass, Ledge, Picture } from "./world";

export function Gallery({ cast, fresh, hidden }: { cast: readonly Named[]; /** The last one has only just landed. */ fresh?: boolean; /** Nobody should be looking down there yet. */ hidden?: boolean }) {
  return (
    <div className="sad-leave" data-gone={hidden ? "" : undefined} style={{ zIndex: 40 }}>
      <div className="party-at">
        <Ledge />
      </div>
      {cast.map((c, i) => {
        const { x, w } = shelf(i, cast.length);
        return (
          <div key={c.blob} className="party-at" style={{ transform: `translate(${(x + 60) / 16}rem, ${LEDGE / 16}rem)` }}>
            <div className={fresh && i === cast.length - 1 ? "sad-landed" : undefined}>
              <div style={{ transform: `scale(${SMALL})` }}>
                <div className="sad-frame">
                  <Picture blob={c.blob} light="none" />
                </div>
              </div>
              <div className="sad-label" style={{ width: `${(w - 122) / 16}rem` }}>
                <Brass width={w - 122} size={1.7} two>
                  {c.name}
                </Brass>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
