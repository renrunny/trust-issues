"use client";

/**
 * The committee room, from the first coaster to the last vote: the question
 * beside the lamp, the committee on the wall, and the candidates on their steps.
 * It stays the same room for a whole topic, so whoever looks away and back finds
 * everything where it was. play-room.ts makes it move.
 */

import { useMemo } from "react";
import type { Mood } from "@/hub/kit";
import type { PlayerId } from "@/hub/contract";
import { useBeats, useFrames } from "@/party";
import { isPineapple, Prints, TentCard } from "./cards";
import { Committee, namesOf } from "./committee";
import { TIP_TIMES, worth } from "./engine";
import { ballsAt, fanAt, playRoom } from "./play-room";
import type { Picture } from "./picture";
import type { View } from "./rules";
import { boxed, put, seconds, turn, u, useParts } from "./scene";
import { click, skid, squelch, topple, wobble } from "./sounds";
import { ballSize, roomPlan } from "./stage";
import { SPIN, Strip } from "./strip";
import { useTap } from "./tap";
import { fallLine, heldLine, holdLine, hushLine, restLine, stubbornLine, thinkingLine, tipLine, tipRule, underLine } from "./told";
import { Coaster } from "./members";
import { Ball, Bar, CoasterEdge, CREAM, Dust, ink, Lamp, Prop, Shining, Spot, Steps, Towel, Wall, WOOD } from "./world";
import { Kept, Words } from "./words";

type Cue = "click" | "hush" | "fall" | "under" | "slide" | "look" | "rock";
/** What happens when in a show, for the words, the faces and the sounds. */
function cuesOf({ out, tip }: Pick<View, "out" | "tip">): [number, Cue][] {
  const slid = (at: number): [number, Cue][] => [[at, "slide"], [at + SPIN, "look"]];
  if (tip) return [[TIP_TIMES.rock, "rock"], [TIP_TIMES.tip + 0.1, "fall"], [TIP_TIMES.tip + 0.95, "under"], ...slid(TIP_TIMES.slide)];
  if (!out) return [];
  const { votes, hush, fall, under, slide } = out.times;
  return [...votes.map((at): [number, Cue] => [at, "click"]), [hush, "hush"], [fall, "fall"], [under, "under"], ...(slide === null ? [] : slid(slide))];
}

/** The two lines beside the lamp. */
function sayOf(view: View, me: PlayerId, name: (id: PlayerId) => string, cue: Cue | null): { text: string; more?: string | null } | null {
  const { phase, asks, out, tip, cards } = view;
  const mine = (id: PlayerId) => (id === me ? "you" : name(id));
  if (phase === "hold") return { text: view.away.includes(me) ? "You were gone for a while." : holdLine(view.away, name) };
  if (tip) return cue === "rock" || !cue ? null : { text: tipLine(cards[tip.card], tip.coasters, tip.here) };
  if (out) {
    if (!cue || cue === "click") return null;
    if (cue === "hush") {
      const text = hushLine(out);
      return text ? { text } : null;
    }
    const text = fallLine(out.out.map((i) => cards[i]));
    return cue === "fall" ? { text } : { text: underLine(out.under, out.out.length, out.here) };
  }
  if (phase === "lock" && !view.go) return { text: "Hands off." };
  if (view.go || phase === "lock") return { text: "Everybody's in." };
  const waiting = view.in.includes(me) ? thinkingLine(view.thinking.filter((id) => id !== me), mine) : null;
  const more = asks === "pick" ? tipRule(view.here) : view.stubborn ? stubbornLine(cards[view.stubborn.card], view.stubborn.votes) : view.round === 1 ? "Talk. Lie, if you like." : null;
  return { text: waiting ?? (asks === "pick" ? "Tap the one that should win." : "Vote one out."), more };
}

export function Room({ h, view, table, me, name, send, leaving }: Picture) {
  const parts = useParts();
  const { calm, step } = table;
  const { phase, cards, up, old, out, tip, mine, asks } = view;
  const ids = useMemo(() => table.seats.filter((s) => !s.gone).map((s) => s.id), [table.seats]);
  const names = useMemo(() => namesOf(table, ids, me.id), [table, ids, me.id]);
  const plan = useMemo(() => roomPlan(h, cards.length, names, view.title, cards.findIndex(isPineapple)), [h, cards, names, view.title]);
  const { f, slots } = plan;
  const open = phase === "pick" || phase === "vote" || phase === "lock";

  /* What happens */
  const cues = useMemo(() => cuesOf({ out, tip }), [out, tip]);
  const seen = useBeats(table, cues.map(([at]) => at), (i) => {
    const cue = cues[i]?.[1];
    if (cue === "click") click(i);
    else if (cue === "rock") wobble();
    else if (cue === "hush" && (out?.how === "towel" || out?.how === "nobody")) squelch();
    else if (cue === "fall") topple();
    else if (cue === "slide") skid();
  }, step);
  const cue = seen ? (cues[Math.min(seen, cues.length) - 1]?.[1] ?? null) : null;

  /* What I do */
  const { wish, tapped, choose } = useTap({ table, send }, asks === "vote" ? "vote" : "put", open && !leaving);
  const held = mine && wish !== null ? (asks === "vote" ? { ...mine, vote: wish } : { ...mine, coaster: { card: wish, pays: worth(up.length), since: 0 } }) : mine;
  useFrames(table, (t) => {
    playRoom(t, { parts, plan, calm, view, out, tip, tapped: tapped.current });
    put(parts.at("lamp"), "transform", calm ? "none" : turn(Math.sin(seconds() * 0.7) * 1.6).trim());
  });

  const say = sayOf(view, me.id, name, cue);
  const mood = (id: PlayerId): Mood => {
    if (view.away.includes(id)) return "asleep";
    if (cue === "fall") return "shock";
    if (cue === "under") return "sly";
    if (out || tip || phase === "hold") return "deadpan";
    return view.in.includes(id) ? "deadpan" : "think";
  };
  const gone = view.away.includes(me.id) && phase === "hold";
  const coasters = out?.under ?? tip?.coasters ?? 0;
  const { r } = fanAt(plan, (out?.out ?? [tip?.card ?? 0]).map((i) => slots[i]), Math.max(1, coasters));
  // The coasters have stopped, and what they say can be looked at. By now that vote is history.
  const slid = cue === "slide" || cue === "look";
  const show = !!out || !!tip;

  return (
    <div className="pineapple-place" data-leaving={leaving ? "" : undefined}>
      <Wall h={h} wood={plan.wood} />
      <Spot x={plan.lamp.x} y={plan.lamp.cord + 40}>
        <Shining r={92} />
      </Spot>
      <Spot x={plan.lamp.x}>
        <div ref={parts.hold("lamp")}>
          <Lamp cord={plan.lamp.cord} k={plan.lamp.k} note />
          <span className="pineapple-plate" data-double={view.times > 1 ? "" : undefined} style={{ top: u(plan.lamp.cord + 88 * plan.lamp.k + 8) }}>
            {view.times > 1 ? "Counts double." : `${view.n} of ${view.of}`}
          </span>
        </div>
      </Spot>
      <h1 className="pineapple-title" style={{ ...boxed(plan.title), fontSize: u(plan.title.size) }}>
        <span>
          <Kept text={view.title} />
        </span>
      </h1>
      {say && <Words key={say.text} text={say.text} more={say.more} box={plan.say} most={31} least={15} tone="lamp" />}
      <Committee table={table} ids={ids} plan={plan.row} mood={mood} away={view.away} />
      <Steps risers={plan.risers} h={h} />

      {cards.map((card, i) => {
        const id = `card:${i}`;
        return (
          <Spot key={i} x={slots[i].x} y={slots[i].y} z={10 + (i >> 1)}>
            <div ref={parts.hold(`${id}:prints`)}>
              <Prop>
                <Prints f={f} />
              </Prop>
            </div>
            <div ref={parts.hold(`${id}:soles`)} className="pineapple-behind" style={{ left: u(-f.w / 2), top: u(-82), width: u(f.w), height: u(70) }}>
              <Prop>
                <g transform={`translate(${f.w / 2} 70)`}>
                  <g ref={parts.hold(`${id}:feet`)}>
                    <Soles k={Math.max(1.2, f.k * 1.3)} />
                  </g>
                </g>
              </Prop>
            </div>
            <div ref={parts.hold(`${id}:body`)}>
              <div ref={parts.hold(`${id}:at`)}>
                {tip?.card === i && (
                  <Prop>
                    {Array.from({ length: tip.coasters }, (_, n) => (
                      <g key={n} ref={parts.hold(`stack:${n}`)}>
                        <g transform={`translate(0 ${6.2 * f.k * tip.coasters})`}>
                          <CoasterEdge w={64} />
                        </g>
                      </g>
                    ))}
                  </Prop>
                )}
                <TentCard name={card} kind={i} f={f} side={slots[i].side} parts={parts} id={id} crown={plan.crown} />
              </div>
            </div>
            <Prop>
              <g ref={parts.hold(`${id}:dust`)} opacity="0">
                <Dust />
              </g>
            </Prop>
            {Array.from({ length: ballsAt(old, out, i) }, (_, j) => (
              <div key={j} className="pineapple-spot" ref={parts.hold(`ball:${i}:${j}`)}>
                <Ball r={ballSize(f)} />
              </div>
            ))}
          </Spot>
        );
      })}
      <Spot ref={parts.hold("towel")} z={26}>
        <Towel parts={parts} />
      </Spot>
      {Array.from({ length: coasters }, (_, i) => (
        <Spot key={`${step}:${i}`} ref={parts.hold(`under:${i}`)} z={30} style={{ visibility: "hidden" }}>
          <Coaster r={r} />
        </Spot>
      ))}

      {cards.map((card, i) =>
        up.includes(i) ? (
          <button key={i} type="button" className="pineapple-hit" data-testid={`card-${i}`} aria-label={card} disabled={!open} style={boxed(plan.hits[i])} onClick={() => choose(i)} />
        ) : null,
      )}

      {gone ? (
        <Spot y={plan.bar} z={40}>
          <Bar h={h - plan.bar} />
          <button type="button" className="pineapple-back" data-testid="back" style={{ left: u(16), top: u(12), width: u(358), height: u(h - plan.bar - 24) }} onClick={() => void send({ type: "back" })}>
            I&apos;m back
          </button>
        </Spot>
      ) : (
        <Strip
          y={plan.bar}
          h={h - plan.bar}
          table={table}
          me={me}
          parts={parts}
          says={show ? (slid ? restLine("vote", true, false) : null) : restLine(asks, view.moved, view.in.includes(me.id))}
          secret={held ? heldLine({ asks: show ? "vote" : asks, cards, times: view.times, mine: show ? { ...held, vote: null } : held }) : ""}
          open={(!show || cue === "look") && !leaving && !!mine}
          spin={out ? out.times.slide : tip ? TIP_TIMES.slide : null}
        />
      )}
    </div>
  );
}

/** The last we see of a candidate. */
export function Soles({ k }: { k: number }) {
  return (
    <g transform={`scale(${k})`}>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 17} 4) rotate(${side * 9})`}>
          <path d="M-7 6V-6Q-11 -18 -9 -27Q-6 -37 1 -37Q10 -36 10 -25Q10 -14 7 -6V6z" fill={CREAM} {...ink} />
          <path d="M-7 -5Q0 -2 7 -5V6H-7z" fill={WOOD.dark} {...ink} strokeWidth="2.600" />
          <path d="M-4 -26q4 3 9 0M-4 -19q4 3 8 0" fill="none" stroke={WOOD.dark} strokeWidth="2.200" strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}
