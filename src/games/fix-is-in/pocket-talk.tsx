"use client";

/** Between the picks and the trips: something to say out loud, and the stool of whoever has to hear it. */

import { useRef } from "react";
import { Character, type Mood } from "@/hub/kit";
import { easeBack, PocketScene, ramp, Say } from "@/party";
import type { PlayerId } from "@/hub/contract";
import type { Props } from "./Pocket";
import { called, ownedBy, Pointer, sizeFor, Wood } from "./pocket-words";
import { PhoneDirt, PhoneSky } from "./pocket-world";
import { Racer } from "./racer";
import { move, put, useDrawing } from "./scene";

export function PocketTalk(props: Props) {
  return <PocketScene className="fix-p-scene">{(h) => <Picture h={h} {...props} />}</PocketScene>;
}

function Picture({ h, view, table, me }: Props & { h: number }) {
  const { calm } = table;
  const say = view.mine?.say ?? null;
  const floor = h - 60;
  /** What is said, and to whom, comes first; they get what is left. */
  const top = say?.promise ? 122 : 100;
  const size = Math.min(172, Math.max(96, (floor - top - 96) / 1.24));
  const bubble = useRef<HTMLDivElement>(null);
  useDrawing(table, (t) => {
    const k = calm ? 1 : easeBack(ramp(t, 0.35, 0.6));
    put(bubble.current, "opacity", ramp(t, 0.3, 0.42).toFixed(2));
    put(bubble.current, "transform", `scale(${(0.7 + 0.3 * k).toFixed(3)})`);
  });
  const racerOf = (id: PlayerId) => view.field.find((r) => view.backers?.[r.id].includes(id));
  const stand = (id: PlayerId, x: number, side: -1 | 1, mood: Mood, flip: boolean) => {
    const r = racerOf(id);
    const sign = r && ownedBy(table, me.id, r.name, view.backers![r.id], true);
    return (
      <>
        {r && (
          <div className="party-at" style={{ zIndex: 10, fontSize: `${(size * 0.86) / 16}rem`, transform: move(x + side * size * 0.4, floor - 26) }}>
            <div className="fix-shade" />
            <div className="fix-body">
              <Racer cast={r.cast} mood={id === me.id ? "sly" : "think"} favorite={r.id === view.favorite} champion={r.champion} />
            </div>
          </div>
        )}
        <div className="party-at" style={{ zIndex: 14, fontSize: `${size / 16}rem`, transform: move(x - side * size * 0.12, floor) }}>
          <div className="fix-watcher">
            <Character index={table.who(id).avatar} mood={mood} flip={flip} still={calm} />
          </div>
        </div>
        {sign && (
          <div className="party-at" style={{ zIndex: 20, transform: move(x + side * 8, floor + 52) }}>
            <div className="fix-over">
              <Wood name={sign.name} over={sign.over} width={174} size={1.12} />
            </div>
          </div>
        )}
      </>
    );
  };

  if (!say) {
    return (
      <>
        <PhoneSky course={view.course} h={h} far={h * 0.5} />
        <PhoneDirt course={view.course} far={h * 0.5} near={h - 26} h={h} />
        <div className="fix-p-ask">
          <h1>Make your deals. Or your threats.</h1>
        </div>
        {stand(me.id, 180, 1, "sly", false)}
      </>
    );
  }
  const to = called(table, me.id, say.to);
  const room = floor - size * 1.2 - top;
  const type = Math.min(sizeFor(say.line, 292, say.line.length > 44 ? 3 : 2, 1.05, 1.7), room / 16 / (say.line.length > 44 ? 4.3 : 3.2));
  return (
    <>
      <PhoneSky course={view.course} h={h} far={floor - size * 0.66} />
      <PhoneDirt course={view.course} far={floor - size * 0.66} near={h - 24} h={h} />
      <div className="fix-p-ask">
        <h1>Say this to</h1>
        <Pointer way={to.way} size={sizeFor(to.name, 250, 1, 1.3, 2.3)}>
          {to.name}
        </Pointer>
        {say.promise && <p>You don&apos;t have to mean it.</p>}
      </div>
      <div className="fix-p-line" style={{ top: `${top / 16}rem`, height: `${room / 16}rem` }}>
        <div ref={bubble} style={{ fontSize: `${type.toFixed(2)}rem` }}>
          <Say size={type}>{say.line}</Say>
        </div>
      </div>
      {stand(me.id, 104, -1, "sly", false)}
      {stand(say.to, 286, 1, say.promise ? "think" : "shock", true)}
    </>
  );
}
