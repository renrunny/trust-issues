"use client";

/** What is said, and the one line in the sky over the house that says what is going on. */

import { Fragment } from "react";
import { sentences } from "@/hub/kit";
import { boxed, u } from "./scene";
import { fitIn, type Box } from "./stage";

export const said = (text: string): string[] => sentences(text, ".?!");

/** Sentence by sentence: no line ends inside one that has room on a line of its own. Its size comes from fitIn(said(text), ...). */
export function Said({ text }: { text: string }) {
  return said(text).map((sentence, i) => (
    <Fragment key={i}>
      <span className="nine-cats-sentence">{sentence}</span>{" "}
    </Fragment>
  ));
}

/** `more` is a smaller line below it. */
export function Words({ text, more, box, dark }: { text: string; more?: string | null; box: Box; /** Dark letters, for a bright phone. */ dark?: boolean }) {
  return (
    <div className="nine-cats-words" data-ink={dark ? "" : undefined} style={{ ...boxed(box), fontSize: u(fitIn(said(text), { w: box.w - 8, h: box.h + (more ? -24 : 3) }, { most: more ? 29 : 32, least: 17 })) }} role="status">
      <p>
        <Said text={text} />
      </p>
      {more && <small>{more}</small>}
    </div>
  );
}
