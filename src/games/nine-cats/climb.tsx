"use client";

/** What only the count needs: the sheet with the number, the mark of the shoe, and the one button. */

import { Pad } from "@/party";
import { boxed, u, type Parts } from "./scene";
import { fitIn, onBoard, sizeFor, WIDE, type AlleyPlan, type Box } from "./stage";
import { claimStart, unitOf, type Claim } from "./told";
import { Bang, Board, ink, LILAC, Prop, Sheet, Shoe, Spot } from "./world";

/** The sheet on its line. The number on it is written by playAlley(). Before the first one there is room for what a beginner has to know. */
export function Laundry({ plan, parts, claim, n, without, rules }: { plan: AlleyPlan; parts: Parts; claim: Claim; /** The last number that was up, for the ending of the word below it. */ n: number | null; without: string | null; rules: readonly string[] }) {
  const { sheet, start, number, unit } = plan;
  const words = claimStart(claim);
  const many = unitOf(claim.unit, n ?? 9);
  return (
    <Spot ref={parts.hold("sheet")} z={10} style={{ transformOrigin: `${u(WIDE / 2)} 0` }}>
      <Prop>
        <path d={`M-500 ${sheet.y - 3}Q-140 ${sheet.y + 8} 13 ${sheet.y + 6}M377 ${sheet.y + 5}Q600 ${sheet.y + 7} 900 ${sheet.y - 3}`} fill="none" {...ink} strokeWidth="3" />
      </Prop>
      <Spot x={sheet.x} y={sheet.y}>
        <Sheet w={sheet.w} h={sheet.h} />
      </Spot>
      <p className="nine-cats-claim" style={{ ...boxed(start), fontSize: u(fitIn(words, start, { most: 27, least: 16 })) }}>
        <span>{words}</span>
      </p>
      {rules.length > 0 && (
        <div ref={parts.hold("rules")} className="nine-cats-rules" style={{ ...boxed(number), fontSize: u(plan.small ? 21 : 25) }}>
          {rules.map((line, i) => (
            <p key={line} data-first={i === 0 ? "" : undefined}>
              {line}
            </p>
          ))}
        </div>
      )}
      <div className="nine-cats-number" style={boxed(number)} data-testid="number">
        <b ref={parts.hold("number")} />
      </div>
      <p className="nine-cats-unit" style={{ ...boxed(unit), fontSize: u(fitIn(many, { w: unit.w, h: unit.h - (without ? 16 : 0) }, { most: 25, least: 15 })) }}>
        <span ref={parts.hold("unit")}>{many}</span>
        {without && <small>{without}</small>}
      </p>
    </Spot>
  );
}

/** Over the number, once somebody has said it. It hides the number, because an earlier thumb may still set it back. */
export function Stamp({ plan, parts }: { plan: AlleyPlan; parts: Parts }) {
  const { number } = plan;
  const h = Math.min(number.h * 0.92, 218);
  return (
    <Spot x={WIDE / 2} y={number.y + number.h / 2 + 4} z={12}>
      <Spot ref={parts.hold("bang")} style={{ visibility: "hidden" }}>
        <Bang w={348} h={h} />
        <span className="nine-cats-stamp">NO WAY.</span>
      </Spot>
    </Spot>
  );
}

/** A board with a shoe on it. The thumb already lies where it will be needed. */
export function NoWay({ plan, asleep, said, onDown }: { plan: AlleyPlan; asleep: boolean; /** It has been hit, and stays down. */ said: boolean; onDown: () => void }) {
  const { button: b } = plan;
  const face = asleep ? "#8f7ab8" : LILAC;
  return (
    <div className="nine-cats-noway-place" style={boxed(b)}>
      <Prop>
        <path d={`M2 20L${b.w - 2} 17V${b.h - 7}Q${b.w - 2} ${b.h} ${b.w - 10} ${b.h}H10Q2 ${b.h} 2 ${b.h - 8}z`} fill="#6d4aa8" {...ink} strokeWidth="5" />
      </Prop>
      <Pad testid="noway" className="nine-cats-noway" disabled={asleep || said} onDown={onDown} style={{ touchAction: "none" }}>
        <span className="nine-cats-noway-cap" data-said={said ? "" : undefined}>
          <Prop>
            <path d={`M4 6Q${b.w / 2} -2 ${b.w - 5} 4L${b.w - 1} ${b.h - 18}Q${b.w / 2} ${b.h - 12} 1 ${b.h - 16}z`} fill={face} {...ink} strokeWidth="5" />
            <path d={`M16 17Q${b.w * 0.3} 11 ${b.w * 0.55} 12`} fill="none" stroke="#fff" strokeOpacity={asleep ? 0.25 : 0.6} strokeWidth="6" strokeLinecap="round" />
          </Prop>
          <strong data-asleep={asleep ? "" : undefined}>{asleep ? "Wait for it" : "NO WAY"}</strong>
          {!said && (
            <Spot x={48} y={14}>
              <Prop>
                <g transform="rotate(-9)">
                  <Shoe k={0.62} />
                </g>
              </Prop>
            </Spot>
          )}
        </span>
      </Pad>
    </div>
  );
}

/** Words painted on the fence. */
export function OnTheFence({ y, h, children, big }: { y: number; h: number; children: string; big?: boolean }) {
  return (
    <p className="nine-cats-fence-words" data-big={big ? "" : undefined} style={{ top: u(y), height: u(h), fontSize: u(big ? sizeFor(children, WIDE - 40, { most: 40, least: 22 }) : sizeFor(children, WIDE - 90, { most: 17, least: 13 })) }}>
      {children}
    </p>
  );
}

/** One of the two boards that are compared: what was said, and what there is. Without digits it is playAlley() that writes on it. */
export function Sign({ name, box, label, parts, digits }: { name: string; box: Box; label: readonly [string, string]; parts: Parts; digits?: string }) {
  return (
    <Spot x={box.x} y={box.y} z={19}>
      <Spot ref={parts.hold(name)} style={{ transformOrigin: `${u(9)} ${u(9)}`, opacity: 0 }}>
        <Board w={box.w} h={box.h} fill={name === "claim" ? LILAC : undefined} />
        <div className="nine-cats-sign" style={{ width: u(box.w), height: u(box.h) }}>
          <small>
            {label[0]}
            <br />
            {label[1]}
          </small>
          <b ref={parts.hold(`${name}:n`)} style={digits === undefined ? undefined : { fontSize: u(onBoard(digits, box)) }}>
            {digits}
          </b>
        </div>
      </Spot>
    </Spot>
  );
}
