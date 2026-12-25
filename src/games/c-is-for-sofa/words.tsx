"use client";

import type { ReactNode } from "react";
import { cx, ems } from "@/hub/kit";
import { Line } from "@/party";

/** The one line at the top. Verdicts get long, so it finds the size at which this one fits. */
export function Headline({ children, extra, tone, loud, calm }: { children: string; /** Small, in front of it. */ extra?: ReactNode; tone?: "gold" | "mint" | "coral"; /** A question to the room: gold, and larger. */ loud?: boolean; calm?: boolean }) {
  const size = Math.max(1.5, Math.min(loud ? 2.25 : 2.05, 70 / (ems(children) * 1.02 + 1.6 + (extra ? 9 : 0))));
  return (
    <div className={cx("c-is-for-sofa-headline", calm ? "animate-fade" : loud ? "animate-pop" : "animate-rise")} data-testid={loud ? "ask" : "line"}>
      <Line size={size} tone={tone} className={loud ? "c-is-for-sofa-loud" : undefined}>
        {extra}
        {children}
      </Line>
    </div>
  );
}

/** How many lines a text needs at this size in a box this wide, both in rem. Counts words, as the browser does. */
export function linesOf(text: string, size: number, width: number): number {
  let lines = 1;
  let used = 0;
  for (const word of text.split(" ")) {
    const w = ems(word) * size;
    const next = used ? used + ems(" ") * size + w : w;
    if (used && next > width) {
      lines++;
      used = w;
    } else used = next;
  }
  return lines;
}
