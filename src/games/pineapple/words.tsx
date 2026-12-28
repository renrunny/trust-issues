"use client";

/** What is said, sentence by sentence: no line ends inside a sentence that has room on a line of its own. */

import { Fragment } from "react";
import { sentences } from "@/hub/kit";
import { boxed, u } from "./scene";
import { fitIn, linesOf, type Box } from "./stage";

/** "3 a.m." and "E.T." don't end anything. */
export function said(text: string): string[] {
  const out: string[] = [];
  for (const piece of sentences(text, ".?!")) {
    const last = out[out.length - 1];
    if (last !== undefined && (/(^| )(\w\.)+$/.test(last) || /^[a-z]/.test(piece))) out[out.length - 1] = `${last} ${piece}`;
    else out.push(piece);
  }
  return out;
}

/** "Made-up" stays in one piece: a browser would end a line after its hyphen. */
export function Kept({ text }: { text: string }) {
  return (
    <span>
      {text.split(/(\S+-\S+)/).map((piece, i) =>
        i % 2 ? (
          <span key={i} className="pineapple-whole">
            {piece}
          </span>
        ) : (
          piece
        ),
      )}
    </span>
  );
}

export function Said({ text }: { text: string }) {
  return said(text).map((sentence, i) => (
    <Fragment key={i}>
      <span className="pineapple-sentence">
        <Kept text={sentence} />
      </span>{" "}
    </Fragment>
  ));
}

/** One or two sentences in a box, as large as they fit. `more` is a smaller line below. */
export function Words({ text, more, box, most, least, className, tone }: { text: string; more?: string | null; box: Box; most: number; least?: number; className?: string; tone?: "lamp" | "ink" }) {
  const small = more ? fitIn(more, { w: box.w, h: 38 }, 15, 13) : 0;
  const lines = more ? linesOf(more, box.w, small) : 0;
  return (
    <div className={`pineapple-words ${className ?? ""}`} data-tone={tone} style={{ ...boxed(box), fontSize: u(fitIn(said(text), { w: box.w - 2, h: box.h - 4 - lines * small * 1.15 }, most, least)) }} role="status">
      <p>
        <Said text={text} />
      </p>
      {more && <small style={{ fontSize: u(small) }}>{more}</small>}
    </div>
  );
}
