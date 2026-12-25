"use client";

/** The twelve titles, and the one that it was. */

import { Fragment, useLayoutEffect, useRef } from "react";
import { ems } from "@/hub/kit";
import type { Title as Name } from "./rules";
import { wordsOf } from "./stage";

/** Three ropes with four planks each, in the order the titles come. Each plank has a name for the stagehands. */
export function Board({ titles, lit, taken }: { titles: readonly Name[]; /** In front of the dark. */ lit: boolean; /** This one has become the title. */ taken?: string }) {
  return (
    <div className="woodpecker-board" style={{ zIndex: lit ? 38 : 3 }}>
      {[0, 1, 2].map((c) => (
        <div key={c} className="woodpecker-column">
          {titles.slice(c * 4, c * 4 + 4).map((t, i) => (
            <div key={t.id} data-m={`sign:${t.id}`} className="woodpecker-sign" data-top={i === 0 ? "" : undefined} data-taken={t.title === taken ? "" : undefined}>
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
    <span className="woodpecker-title" data-turns={turns ? "" : undefined} style={{ fontSize: `${Math.min(small ? 2.7 : 3.2, 37 / ems(title))}rem` }}>
      {title}
    </span>
  );
}

/** Every tap has one: "Jin-", "gle", "bells". A word stays in one piece, and on two lines the box closes around the longer one (as `Line` does). */
export function Strip({ syllables }: { syllables: readonly string[] }) {
  const box = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const p = box.current;
    if (!p) return;
    p.style.width = "";
    const words = [...p.children].map((c) => c as HTMLElement);
    const left = Math.min(...words.map((w) => w.offsetLeft));
    const right = Math.max(...words.map((w) => w.offsetLeft + w.offsetWidth));
    const { fontSize, paddingLeft, paddingRight } = getComputedStyle(p);
    // In em, so that it stays right when the window changes size.
    if (words.some((w) => w.offsetTop > words[0].offsetTop + 4)) p.style.width = `${((right - left + parseFloat(paddingLeft) + parseFloat(paddingRight) + 2) / parseFloat(fontSize)).toFixed(3)}em`;
  }, [syllables]);
  return (
    <p ref={box} className="woodpecker-strip">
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
