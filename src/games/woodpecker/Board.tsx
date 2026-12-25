"use client";

/** The twelve titles, and the one that it was. */

import { Fragment } from "react";
import { ems } from "@/hub/kit";
import type { Title as Name } from "./rules";
import { wordsOf } from "./stage";

/** Three ropes with four planks each, in the order the titles come. Each plank has a name for the stagehands. */
export function Board({ titles, lit }: { titles: readonly Name[]; /** In front of the dark. */ lit: boolean }) {
  return (
    <div className="woodpecker-board" style={{ left: "29.75rem", top: "3.9rem", width: "47.25rem", zIndex: lit ? 38 : 3 }}>
      {[0, 1, 2].map((c) => (
        <div key={c} className="woodpecker-column">
          {titles.slice(c * 4, c * 4 + 4).map((t, i) => (
            <div key={t.id} data-m={`sign:${t.id}`} className="woodpecker-sign" data-top={i === 0 ? "" : undefined}>
              <span>{t.title}</span>
              {t.aka && <span className="woodpecker-aka">{t.aka}</span>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** The right one, as large as it can be on one line. `small`: a list follows. */
export function Title({ title, turns, small }: { title: string; turns?: boolean; small?: boolean }) {
  return (
    <span className="woodpecker-title" data-turns={turns ? "" : undefined} style={{ fontSize: `${Math.min(small ? 2.7 : 3.6, 39 / ems(title))}rem` }}>
      {title}
    </span>
  );
}

/** Every tap has one: "Jin-", "gle", "bells". A word stays in one piece. */
export function Strip({ syllables }: { syllables: readonly string[] }) {
  return (
    <p className="woodpecker-strip">
      {wordsOf(syllables).map(({ from, parts }) => (
        <Fragment key={from}>
          <span>
            {parts.map((s, i) => (
              <span key={i} data-m={`syl:${from + i}`}>
                {s.endsWith("-") ? s.slice(0, -1) : s}
              </span>
            ))}
          </span>{" "}
        </Fragment>
      ))}
    </p>
  );
}
