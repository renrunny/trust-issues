"use client";

import type { ReactNode } from "react";
import { cx, ems } from "@/hub/kit";
import { Line } from "@/party";

/** The one line at the top. Verdicts get long, so it finds the size at which this one fits. */
export function Headline({ children, extra, tone, calm }: { children: string; /** Small, in front of it. */ extra?: ReactNode; tone?: "gold" | "mint" | "coral"; calm?: boolean }) {
  const size = Math.max(1.5, Math.min(2.05, 70 / (ems(children) * 1.02 + 1.6 + (extra ? 8 : 0))));
  return (
    <div className={cx("c-is-for-sofa-headline", calm ? "animate-fade" : "animate-rise")} data-testid="line">
      <Line size={size} tone={tone}>
        {extra}
        {children}
      </Line>
    </div>
  );
}
