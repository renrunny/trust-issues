"use client";

/**
 * One Long Dog, on one phone. This only finds out how large the glass is: the
 * stage goes down to its very edge, because that is what people line up.
 */

import { useLayoutEffect, useRef, useState } from "react";
import type { PocketProps } from "@/hub/contract";
import { canSound, PocketPlace, usePhoneSound } from "@/party";
import "./long-dog.css";
import type { Size } from "./draw";
import { Night } from "./Night";
import type { Move, View } from "./rules";
import { placeOf, SKY } from "./world";

export function Pocket(props: PocketProps<View, Move>) {
  const { view } = props;
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const [w, h] = [el.clientWidth, el.clientHeight];
      const rem = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
      if (w > 0 && h > 0) setSize((old) => (old && old.w === w && old.h === h && old.rem === rem ? old : { w, h, rem }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <section className="long-dog-p" data-testid="pocket" data-phase={view.phase}>
      <PocketPlace colour={SKY[placeOf(view.stretch)]} />
      {canSound() && <Speaker />}
      <div ref={box} className="long-dog-glass">
        {size && <Night {...props} size={size} />}
      </div>
    </section>
  );
}

function Speaker() {
  usePhoneSound();
  return null;
}
