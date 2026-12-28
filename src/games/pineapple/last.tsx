"use client";

/**
 * Two are left. First the question, in big letters: tap the one you want to be
 * under. Then the ruling: one coaster after the other comes out from under a
 * lifted shoe and turns over, and it is somebody at this bar. play-last.ts makes
 * it move, and words come only when everybody is out.
 */

import { useMemo } from "react";
import { buzz, ems, type Mood } from "@/hub/kit";
import type { PlayerId } from "@/hub/contract";
import { shortName } from "@/party/rules";
import { useBeats, useFrames } from "@/party";
import { isPineapple, TentCard } from "./cards";
import { Committee, namesOf } from "./committee";
import { LEAST, type Coaster as Coasting } from "./engine";
import { Letters } from "./letters";
import { Coaster, CoasterFace } from "./members";
import type { Picture } from "./picture";
import { facesAt, FRAMED, playLast, type Reveal } from "./play-last";
import { Soles } from "./room";
import type { View } from "./rules";
import { boxed, u, useParts } from "./scene";
import { coin as ping, face as reveal, frame as clack, points as pay, strike, topple } from "./sounds";
import { ballSize, closeUp, facesPlan, fitIn, lastPlan, LINE, linesOf, nameSize, WIDE } from "./stage";
import { Strip } from "./strip";
import { useTap } from "./tap";
import { CALL_RULE, heldLine, judgeLine, restLine, rulingLine, thinkingLine } from "./told";
import { Ball, BRASS, BRASS_DARK, CREAM, Dust, Gavel, Gilt, ink, Lamp, Prop, Shining, Spot, Wall, WOOD } from "./world";
import { Kept, Said, Words } from "./words";

type Cue = "face" | "hush" | "judge" | "fall" | "official" | "framed" | "points";

export function Last({ h, view, table, me, name, send, leaving }: Picture) {
  const parts = useParts();
  const { calm, step } = table;
  const { phase, cards, up, old, mine, title, ruling } = view;
  const ids = useMemo(() => table.seats.filter((s) => !s.gone).map((s) => s.id), [table.seats]);
  const names = useMemo(() => namesOf(table, ids, me.id), [table, ids, me.id]);
  const plan = useMemo(() => lastPlan(h, names, `${title} is`, up.some((i) => isPineapple(cards[i]))), [h, names, title, up, cards]);
  const { f } = plan;
  const open = phase === "call" || phase === "lock";
  const mineIs = (id: PlayerId) => (id === me.id ? "you" : name(id));

  /* The ruling */
  const show = useMemo((): Reveal | null => {
    if (!ruling) return null;
    const from = ruling.lift.map(({ card }): 0 | 1 => (card === up[0] ? 0 : 1));
    const { r, at } = facesPlan(plan.floor, from);
    // First names, once they are a crowd.
    const all = table.seats.map((s) => s.name);
    const under = ruling.lift.map(({ id }) => (id === me.id ? "You" : r < 44 ? shortName(name(id), all) : name(id)));
    const names = under.map((text, i) => {
      const size = nameSize(under, at, i, r > 38 ? 15.5 : 13.5);
      return { text, size, half: ems(text) * 0.53 * size };
    });
    return { winner: ruling.winner === up[0] ? 0 : 1, why: ruling.why, times: ruling.times, from, seats: at, r, close: closeUp(plan, r), names };
  }, [ruling, up, plan, table.seats, me.id, name]);
  const cues = useMemo((): [number, Cue][] => {
    if (!ruling) return [];
    const { lift, hush, judge, fall, official, points } = ruling.times;
    return [...facesAt(lift).map((at): [number, Cue] => [at, "face"]), [hush, "hush"], ...(judge === null ? [] : [[judge, "judge"] as [number, Cue]]), [fall, "fall"], [official, "official"], [official + FRAMED, "framed"], [points, "points"]];
  }, [ruling]);
  const seen = useBeats(table, cues.map(([at]) => at), (i) => {
    const cue = cues[i]?.[1];
    if (cue === "face") reveal(i);
    else if (cue === "judge" && (ruling?.why === "coin" || ruling?.why === "empty")) ping();
    else if (cue === "fall") topple();
    else if (cue === "official") {
      strike();
      buzz(40);
    } else if (cue === "framed") clack();
    else if (cue === "points" && ruling) pay(Math.max(0, ...Object.values(ruling.gained)));
  }, step);
  const past = (cue: Cue) => cues.slice(0, seen).some(([, c]) => c === cue);
  const faces = cues.slice(0, seen).filter(([, c]) => c === "face").length;

  /* What I do */
  const { wish, tapped, choose } = useTap({ table, send }, "put", open && !leaving);
  const held = mine && wish !== null ? { ...mine, coaster: goneTo(wish, mine, cards.length) } : mine;

  useFrames(table, (t) => playLast(t, { parts, plan, calm, view, tapped: tapped.current, ruling: show }));

  /* What it says */
  const waiting = view.in.includes(me.id) ? thinkingLine(view.thinking.filter((id) => id !== me.id), mineIs) : null;
  const ask = phase === "lock" && !view.go ? "Hands off." : view.go || phase === "lock" ? "Everybody's in." : (waiting ?? null);
  const verdict = ruling ? (past("official") ? "It is official." : past(ruling.times.judge === null ? "hush" : "judge") ? judgeLine(ruling, ruling.here, mineIs) : null) : null;
  const official = ruling && past("official");
  // Both of them have to fit: the size must not tell which. Whatever room is left is for the winner.
  const sentence = useMemo(() => {
    const first = Math.min(...up.map((i) => fitIn([`${title} is`, winnerOf(title, cards[i])], plan.title, 29, 17)));
    const rest = plan.title.h - linesOf(`${title} is`, plan.title.w, first) * first * LINE;
    return { first, rest, winner: ruling ? fitIn(winnerOf(title, cards[ruling.winner]), { w: plan.title.w, h: rest }, 32, first) : 0 };
  }, [up, title, cards, plan, ruling]);

  const mood = (id: PlayerId, i: number): Mood => {
    if (!ruling || !show) return "deadpan";
    const won = ruling.gained[id] > 0;
    if (past("points")) return won ? "win" : "sad";
    if (past("fall")) return ruling.lift[i].card === ruling.winner ? "happy" : "shock";
    return i === faces - 1 ? "shock" : "deadpan";
  };

  return (
    <div className="pineapple-place" data-leaving={leaving ? "" : undefined}>
      <Wall h={h} wood={h * 0.62} />

      {/* Asked */}
      {!ruling && (
        <div ref={parts.hold("asking")}>
          <p className="pineapple-topic" style={{ top: u(plan.topic.y), height: u(plan.topic.h), fontSize: u(Math.min(17, 350 / (ems(title) * 1.06))) }}>
            {title}
          </p>
          {ask ? (
            <Words key={ask} text={ask} box={plan.call} most={42} least={22} tone="lamp" className="pineapple-call" />
          ) : (
            <h1 className="pineapple-words pineapple-call" style={{ ...boxed(plan.call), fontSize: u(plan.call.h * 0.37) }}>
              <span>Last call.</span>
              Tap the one you
              <br />
              want to be under.
            </h1>
          )}
          <p className="pineapple-rule" data-two={plan.rules.h > 20 ? "" : undefined} style={{ top: u(plan.rules.y), height: u(plan.rules.h) }}>
            {plan.rules.h > 20 ? <Said text={CALL_RULE} /> : CALL_RULE}
          </p>
          <Committee table={table} ids={ids} plan={plan.row} mood={(id) => (view.away.includes(id) ? "asleep" : view.in.includes(id) ? "deadpan" : "think")} away={view.away} />
        </div>
      )}
      {/* Told */}
      {ruling && (
        <div ref={parts.hold("telling")} className="pineapple-verdict" style={{ ...boxed(plan.title), fontSize: u(sentence.first) }}>
          <p>
            <Kept text={`${title} is`} />
            <b style={{ height: u(sentence.rest), fontSize: u(sentence.winner) }}>{official ? winnerOf(title, cards[ruling.winner]) : null}</b>
          </p>
        </div>
      )}

      <div ref={parts.hold("ground")} className="pineapple-spot">
        <Spot x={WIDE / 2} y={-plan.rail}>
          <Spot ref={parts.hold("lamp")}>
            <Spot y={plan.lamp.cord + 45}>
              <Shining r={130} />
            </Spot>
            <Lamp cord={plan.lamp.cord} k={plan.lamp.k} />
          </Spot>
        </Spot>
        <Top h={h} />
        {up.map((card, side) => {
          const id = `last:${side}`;
          return (
            <Spot key={card} z={10}>
              <Spot x={plan.x[side as 0 | 1]}>
                <div ref={parts.hold(`${id}:soles`)} className="pineapple-behind" style={{ left: u(-f.w / 2), top: u(-104), width: u(f.w), height: u(90) }}>
                  <Prop>
                    <g transform={`translate(${f.w / 2} 90)`}>
                      <g ref={parts.hold(`${id}:feet`)}>
                        <Soles k={f.k * 0.92} />
                      </g>
                    </g>
                  </Prop>
                </div>
              </Spot>
              <div ref={parts.hold(`${id}:body`)} style={{ transformOrigin: `${u(plan.x[side as 0 | 1])} 0` }}>
                <div ref={parts.hold(`${id}:at`)}>
                  <TentCard name={cards[card]} kind={card} f={f} side={side ? -1 : 1} parts={parts} id={id} />
                  {ruling?.winner === card && (
                    <Prop>
                      <g transform={`translate(0 ${-f.leg - f.p / 2})`}>
                        <g ref={parts.hold(`${id}:frame`)} visibility="hidden">
                          <Gilt w={f.w + 5} h={f.p + 6} d={13} fancy />
                        </g>
                      </g>
                    </Prop>
                  )}
                </div>
              </div>
              <Spot x={plan.x[side as 0 | 1]}>
                <Prop>
                  <g ref={parts.hold(`${id}:dust`)} opacity="0">
                    <Dust />
                  </g>
                </Prop>
                {Array.from({ length: old[card] }, (_, j) => (
                  <div key={j} className="pineapple-spot" ref={parts.hold(`${id}:ball:${j}`)}>
                    <Ball r={ballSize(f)} />
                  </div>
                ))}
              </Spot>
            </Spot>
          );
        })}
      </div>

      {open &&
        up.map((card, side) => (
          <button key={card} type="button" className="pineapple-hit" data-testid={`last-${side}`} aria-label={`Be under ${cards[card]}`} style={boxed(plan.hits[side as 0 | 1])} onClick={() => choose(card)} />
        ))}

      {ruling && show && (
        <>
          {ruling.lift.map(({ id }, i) => {
            const s = table.who(id);
            const won = ruling.gained[id] ?? 0;
            const at = `face:${i}`;
            const chip = Math.max(15, Math.min(22, show.r * 0.5));
            return (
              <Spot key={id} ref={parts.hold(at)} z={20 + i} style={{ visibility: "hidden" }}>
                {ruling.first.includes(id) && (
                  <Prop>
                    <g ref={parts.hold(`${at}:shine`)}>
                      <Burst r={show.r} />
                    </g>
                  </Prop>
                )}
                <div ref={parts.hold(`${at}:back`)}>
                  <Coaster r={show.r} />
                </div>
                <div ref={parts.hold(`${at}:front`)}>
                  <CoasterFace index={s.avatar} hat={s.index} mood={mood(id, i)} r={show.r} parts={parts} name={at} slap={past("points") && ruling.walked.includes(id)} />
                </div>
                <span ref={parts.hold(`${at}:name`)} className="pineapple-name pineapple-under-face" style={{ left: 0, top: u(show.r + 4), fontSize: u(show.names[i].size) }}>
                  {show.names[i].text}
                </span>
                {won > 0 && (
                  <Spot x={Math.min(show.r * 0.78, WIDE - 5 - chip - show.seats[i].x)} y={-show.r * 0.72}>
                    <div ref={parts.hold(`${at}:gain`)} style={{ visibility: "hidden" }}>
                      <Paid n={won} r={chip} />
                    </div>
                  </Spot>
                )}
              </Spot>
            );
          })}
          {(ruling.why === "coin" || ruling.why === "empty") && (
            <Spot ref={parts.hold("coin")} z={40} style={{ visibility: "hidden" }}>
              {[ruling.winner, ruling.loser].map((card, i) => (
                <div key={card} ref={parts.hold(i ? "coin:tails" : "coin:heads")}>
                  <Brass name={cards[card]} dark={card !== up[0]} />
                </div>
              ))}
            </Spot>
          )}
          <Spot ref={parts.hold("gavel")} z={42} style={{ visibility: "hidden" }}>
            <Gavel />
          </Spot>
          <Spot ref={parts.hold("bang")} z={41}>
            <Prop>
              <Dust />
            </Prop>
          </Spot>
          {verdict && <Words key={verdict} text={verdict} box={plan.words} most={34} least={19} tone="ink" className="pineapple-last-word" />}
        </>
      )}
      <Strip
        y={plan.bar}
        h={h - plan.bar}
        table={table}
        me={me}
        parts={parts}
        says={ruling ? null : restLine("call", view.moved, view.in.includes(me.id))}
        secret={held && !ruling ? heldLine({ asks: "call", cards, times: view.times, mine: held }) : ""}
        open={!ruling && !leaving && !!mine}
        spin={null}
        gone={ruling ? (t) => Math.min(1, t / 0.4) : undefined}
      />
    </div>
  );
}

/** The second half of the official sentence. It has a line to itself, and until somebody rules that line is empty. */
const winnerOf = (title: string, card: string): string => rulingLine(title, card).slice(`${title} is `.length);

/** Where my coaster is once the rules have heard of my tap: they do the same with it. */
function goneTo(card: number, { coaster, stay }: NonNullable<View["mine"]>, cards: number): Coasting {
  if (coaster?.card === card) return coaster;
  // Back to where I came from, for what I had there.
  if (stay !== null && coaster?.since === cards) return { card, pays: stay, since: 0 };
  return { card, pays: LEAST, since: cards };
}

/** The top of the bar, from its far edge towards us. */
function Top({ h }: { h: number }) {
  return (
    <Prop>
      <path d={`M-6 -15H396V${h}H-6z`} fill={WOOD.light} {...ink} strokeWidth="3.600" />
      <path d="M-6 -11H396" stroke="#ecbd7c" strokeWidth="4" />
      <path d={`M-6 62Q80 54 190 60T396 56M-6 148Q120 140 220 147T396 142M-6 238Q90 246 210 238T396 244`} fill="none" stroke="#c98f4d" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M30 24q50 -5 96 0M232 30q60 5 130 -1M52 98q40 4 92 -1M216 104q70 -6 118 1M14 190q70 6 128 0M246 196q50 -5 110 1" fill="none" stroke="#c98f4d" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    </Prop>
  );
}

/** Whoever was there first shines, but not over their own name. */
function Burst({ r }: { r: number }) {
  const n = 14;
  const d = Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2;
    const far = Math.sin(a) > 0.6 ? r - 4 : r + (i % 2 ? 5 : 15);
    return `${i ? "L" : "M"}${(Math.cos(a) * far).toFixed(1)} ${(Math.sin(a) * far).toFixed(1)}`;
  }).join("");
  return <path d={`${d}z`} fill={BRASS} {...ink} />;
}

/** Points, as brass. */
function Paid({ n, r }: { n: number; r: number }) {
  return (
    <>
      <Prop>
        <circle r={r} fill={BRASS} {...ink} />
        <circle r={r - 3.4} fill="none" stroke={BRASS_DARK} strokeWidth="1.800" />
      </Prop>
      <b className="pineapple-paid" style={{ fontSize: u(r * 1.02) }}>+{n}</b>
    </>
  );
}

/** The coin of the house has the two of them on its sides. */
function Brass({ name, dark }: { name: string; dark: boolean }) {
  const r = 56;
  return (
    <Prop>
      <circle r={r} fill={dark ? CREAM : BRASS} {...ink} strokeWidth="4" />
      <circle r={r - 7} fill="none" stroke={BRASS_DARK} strokeWidth="3" strokeDasharray="2 5" strokeLinecap="round" />
      <Letters name={name} w={88} h={48} most={32} />
    </Prop>
  );
}
