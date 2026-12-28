"use client";

/**
 * The end of the night: the last ruling, on paper, in the best frame of the
 * house. People take a picture of this, so nothing lies over it. Under it
 * whoever won the game has their feet on the bar.
 */

import { useMemo } from "react";
import { INK } from "@/components/cast/ink";
import { memberOf } from "@/components/cast/Character";
import type { SeatView } from "@/hub/contract";
import { ems } from "@/hub/kit";
import { Puppet, ranked, useFrames } from "@/party";
import { TentCard } from "./cards";
import { Letters } from "./letters";
import { Hat, Head, TALL } from "./members";
import type { Picture } from "./picture";
import { attention, awkward, poseCard, type Figure } from "./pose";
import type { Official } from "./rules";
import { seconds, u, useParts, whim } from "./scene";
import { fitIn, linesOf, WIDE } from "./stage";
import { rulingLine, sealLine } from "./told";
import { Kept } from "./words";
import { BRASS, BRASS_DARK, CREAM, CREAM_DARK, Gilt, ink, LEAF, LEAF_DARK, OXBLOOD, Prop, Shining, Spot, Wall, WOOD } from "./world";

/** The paper. */
const W = 316;
/** At full height. On a short phone everything on it moves together. */
const FULL = 352;

export function Certificate({ h, view, table, leaving }: Picture) {
  const { wall, scores } = view;
  const paper = Math.min(FULL, Math.max(238, h * 0.565));
  const last = wall[wall.length - 1];
  const others = wall.slice(0, -1).slice(-4);
  const bar = h - (h < 480 ? 46 : 58);
  const under = paper + 60;
  const seats = table.seats.filter((s) => !s.gone);
  const top = ranked(table, scores).filter((s) => s.place === 1 && s.points > 0 && !s.gone);

  return (
    <div className="pineapple-place" data-leaving={leaving ? "" : undefined}>
      <Wall h={h} wood={bar - 24} />
      <Spot x={WIDE / 2} y={34 + paper / 2}>
        <Shining r={250} />
      </Spot>
      <div className="pineapple-hung" data-calm={table.calm ? "" : undefined} style={{ width: u(WIDE), height: u(under) }}>
        <svg className="pineapple-paper" viewBox={`0 0 ${WIDE} ${under}`} style={{ height: u(under) }} role={last ? "img" : undefined} aria-label={last ? rulingLine(last.title, last.winner) : undefined}>
          <path d={`M${WIDE / 2} -4L${WIDE / 2 - 56} 20M${WIDE / 2} -4L${WIDE / 2 + 56} 20`} stroke={INK} strokeWidth="3" />
          <g transform={`translate(${WIDE / 2} ${34 + paper / 2})`}>
            {last && <Paper h={paper} />}
            <Gilt w={W} h={paper} d={15} fancy />
          </g>
        </svg>
        {last ? <Written official={last} h={paper} seats={seats} /> : <p className="pineapple-nothing" style={{ top: u(34), height: u(paper) }}>Nothing was settled tonight.</p>}
      </div>
      {top.length < 3 && others.map((it, i) => (
        <SmallFrame key={i} official={it} i={i} n={others.length} from={under + 6} to={bar} />
      ))}
      <Winners top={top} from={under} bar={bar} h={h} last={last} calm={table.calm} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The paper                                                           */
/* ------------------------------------------------------------------ */

/** One line of an engraved border: a wave from one corner to the next. */
function wave(x0: number, y0: number, x1: number, y1: number, n: number, high: number): string {
  const [dx, dy] = [(x1 - x0) / n, (y1 - y0) / n];
  const long = Math.hypot(dx, dy);
  const [nx, ny] = [(-dy / long) * high, (dx / long) * high];
  const f = (v: number) => v.toFixed(2);
  let d = `M${f(x0)} ${f(y0)}`;
  for (let i = 0; i < n; i++) {
    const way = i % 2 ? -1 : 1;
    d += `Q${f(x0 + dx * (i + 0.5) + nx * way)} ${f(y0 + dy * (i + 0.5) + ny * way)} ${f(x0 + dx * (i + 1))} ${f(y0 + dy * (i + 1))}`;
  }
  return d;
}

/** The pineapple of the house, printed on the crest and pressed into the seal. */
const FRUIT = "M0 -4C9 -4 12 3 12 11C12 20 8 26 0 26S-12 20 -12 11C-12 3 -9 -4 0 -4z";
const NET = "M-11 5L4 25M-5 -2L11 18M11 5L-4 25M5 -2L-11 18";
const LEAVES = "M-3 -4C-9 -8 -14 -10 -17 -17C-10 -17 -4 -13 -1 -6zM3 -4C9 -8 14 -10 17 -17C10 -17 4 -13 1 -6zM-3 -4C-8 -12 -7 -20 0 -27C7 -20 8 -12 3 -4z";

/** The house prints on the best paper it can find: a rosette, a border that nobody could forge, and four little pineapples. */
function Paper({ h }: { h: number }) {
  const [x, y] = [W / 2, h / 2];
  const [a, b] = [13, 24];
  const mid = (a + b) / 2;
  const corner = 15;
  const across = Math.round((W - 2 * mid - 2 * corner) / 9);
  const down = Math.round((h - 2 * mid - 2 * corner) / 9);
  const sides = [
    [-x + mid + corner, -y + mid, x - mid - corner, -y + mid, across],
    [x - mid, -y + mid + corner, x - mid, y - mid - corner, down],
    [x - mid - corner, y - mid, -x + mid + corner, y - mid, across],
    [-x + mid, y - mid - corner, -x + mid, -y + mid + corner, down],
  ] as const;
  return (
    <>
      <path d={`M${-x} ${-y}H${x}V${y}H${-x}z`} fill={CREAM} />
      <g fill="none" stroke={CREAM_DARK} strokeWidth="1" opacity="0.62">
        {Array.from({ length: 24 }, (_, i) => (
          <ellipse key={i} rx={x - 46} ry={(x - 46) * 0.4} transform={`rotate(${i * 7.5})`} />
        ))}
      </g>
      <g fill="none" stroke={OXBLOOD.base}>
        <rect x={-x + a} y={-y + a} width={W - 2 * a} height={h - 2 * a} strokeWidth="2.600" />
        <rect x={-x + b} y={-y + b} width={W - 2 * b} height={h - 2 * b} strokeWidth="1.400" />
        {sides.map(([x0, y0, x1, y1, n], i) => (
          <g key={i} strokeWidth="1.200">
            <path d={wave(x0, y0, x1, y1, n, 8)} />
            <path d={wave(x0, y0, x1, y1, n, -8)} />
            <path d={wave(x0, y0, x1, y1, n, 3.4)} stroke={OXBLOOD.bright} />
          </g>
        ))}
      </g>
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sy]) => (
        <g key={`${sx}${sy}`} transform={`translate(${sx * (x - mid - 1)} ${sy * (y - mid - 1)})`}>
          <path d="M0 -13L13 0L0 13L-13 0z" fill={CREAM} stroke={OXBLOOD.base} strokeWidth="2" strokeLinejoin="round" />
          <path d="M0 -7.500L7.500 0L0 7.500L-7.500 0z" fill={BRASS} stroke={OXBLOOD.base} strokeWidth="1.600" strokeLinejoin="round" />
        </g>
      ))}
      {/* The border makes way for the crest */}
      <g transform={`translate(0 ${-y})`} stroke={OXBLOOD.base} strokeLinejoin="round">
        <path d="M-90 24.700C-72 24.700 -77 6 -56 6H56C77 6 72 24.700 90 24.700V27H-90z" fill={CREAM} stroke="none" />
        <path d="M-90 24C-72 24 -77 6.500 -56 6.500H56C77 6.500 72 24 90 24" fill="none" strokeWidth="2.600" />
        <path d="M-68 25C-62 22 -64 11 -52 11H52C64 11 62 22 68 25" fill="none" strokeWidth="1.200" />
      </g>
      {/* The light of the lamp on old paper */}
      <path d={`M${-x} ${-y}H${x}V${-y + 5}H${-x + 5}V${y}H${-x}z`} fill={INK} opacity="0.16" />
    </>
  );
}

/** Two gavels behind the pineapple of the house, and a branch on either side. */
function Crest() {
  const gavel = (
    <>
      <path d="M-3 -14H3V36H-3z" fill={WOOD.mid} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M-13 -34H13V-15H-13z" fill={WOOD.mid} stroke={INK} strokeWidth="2.200" strokeLinejoin="round" />
      <path d="M-13 -34H-8V-15H-13zM8 -34H13V-15H8z" fill={BRASS} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    </>
  );
  return (
    <g>
      <g transform="translate(-3 5) rotate(-57)">{gavel}</g>
      <g transform="translate(3 5) rotate(57)">{gavel}</g>
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`} fill={LEAF_DARK} stroke={INK} strokeWidth="1.500" strokeLinejoin="round">
          <path d="M16 30Q46 28 60 4" fill="none" strokeWidth="2" />
          {[
            [24, 29, 8],
            [33, 26, -8],
            [42, 21, -20],
            [50, 14, -34],
            [57, 6, -48],
          ].map(([x, y, a], i) => (
            <path key={i} transform={`translate(${x} ${y}) rotate(${a})`} d="M0 0C3 -7 11 -9 16 -7C14 -1 7 3 0 0zM0 1C3 7 10 9 15 6C12 0 6 -1 0 1z" />
          ))}
        </g>
      ))}
      <g transform="translate(0 6) scale(1.12)" stroke={INK} strokeWidth="2.200" strokeLinejoin="round">
        <path d={FRUIT} fill={BRASS} />
        <path d={NET} strokeWidth="1.300" />
        <path d={LEAVES} fill={LEAF} />
      </g>
    </g>
  );
}

/** Brass foil with teeth, and two ribbons. */
function Seal({ ribbons }: { ribbons: boolean }) {
  const teeth = Array.from({ length: 44 }, (_, i) => {
    const a = (i / 44) * Math.PI * 2;
    const r = i % 2 ? 31 : 35.5;
    return `${i ? "L" : "M"}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  }).join("");
  return (
    <g transform="rotate(-9)">
      {ribbons && <path d="M-20 18L-27 66L-14 58L-4 68L2 24zM20 18L29 64L15 58L6 69L0 24z" fill={OXBLOOD.bright} stroke={INK} strokeWidth="2.600" strokeLinejoin="round" />}
      <path d={`${teeth}z`} fill={BRASS} stroke={INK} strokeWidth="2.800" strokeLinejoin="round" />
      <circle r="25.500" fill="none" stroke={BRASS_DARK} strokeWidth="2.200" />
      <g transform="translate(0 -1) scale(0.76)">
        <path d={FRUIT + LEAVES} fill={BRASS_DARK} stroke={INK} strokeWidth="2.600" strokeLinejoin="round" />
        <path d={NET} stroke={BRASS} strokeWidth="2" />
      </g>
      <path d="M-22 -9Q-17 -20 -6 -23" fill="none" stroke="#fff6cf" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/** How somebody signs who does this for a living. */
function scrawl(id: string, w: number): string {
  let d = `M${(-w / 2).toFixed(1)} 2`;
  const n = 5;
  for (let i = 1; i <= n; i++) {
    const [a, b] = [whim(`${id}a${i}`), whim(`${id}b${i}`)];
    const x = -w / 2 + (w * i) / n;
    d += `C${(x - w / n + 5 * a).toFixed(1)} ${(-9 - 11 * b * (i === 1 ? 1.5 : 0.7)).toFixed(1)} ${(x + 4 * a).toFixed(1)} ${(-8 * a).toFixed(1)} ${(x - 2 * b).toFixed(1)} ${(1 + 3 * b).toFixed(1)}`;
  }
  return d;
}

function Written({ official, h, seats }: { official: Official; h: number; seats: readonly SeatView[] }) {
  const k = h / FULL;
  const left = (WIDE - W) / 2;
  const at = (y: number) => 34 + y * k;
  const title = `${official.title} is`;
  const size = fitIn(title, { w: W - 74, h: 43 * k }, 24, 15);
  // From the crest down: who says so, what it is about, and all that is left for the winner.
  const says = { y: at(85), h: 19 * k + 3 };
  const of = { y: says.y + says.h, h: linesOf(title, W - 74, size) * size * 1.1 + 2 };
  const winner = { from: of.y + of.h + 2, to: at(231) };
  // The committee signs on the left, the seal is on the right.
  const rows = seats.length > 4 && k > 0.95 ? 2 : 1;
  const each = Math.ceil(seats.length / rows);
  const cell = Math.min(76, 196 / each);
  const first = at(262);
  const line = Math.min(50 * k, (34 + h - 29 - first) / rows);
  const head = Math.min(line - 3, cell * (cell < 34 ? 0.95 : 0.62));
  return (
    <>
      <svg className="pineapple-paper" viewBox={`0 0 ${WIDE} ${h + 60}`} style={{ height: u(h + 60) }} aria-hidden>
        <g transform={`translate(${WIDE / 2} ${at(49)}) scale(${0.96 * k + 0.02})`}>
          <Crest />
        </g>
        <g fill="none" stroke={OXBLOOD.base} strokeWidth="1.800" strokeLinecap="round">
          {[-1, 1].map((side) => (
            <path key={side} transform={`translate(${WIDE / 2} ${at(238)}) scale(${side} 1)`} d="M6 0C22 -7 34 7 50 0C62 -5 60 -13 53 -11C47 -9 51 0 62 0H92" />
          ))}
          <path transform={`translate(${WIDE / 2} ${at(238)})`} d="M0 -4L4 0L0 4L-4 0z" fill={BRASS} />
        </g>
        <g transform={`translate(${WIDE / 2} ${(winner.from + winner.to) / 2})`}>
          <g transform="translate(2.600 3)">
            <Letters name={official.winner} w={W - 66} h={winner.to - winner.from - 12} most={56} fill={BRASS} bold={1.08} />
          </g>
          <Letters name={official.winner} w={W - 66} h={winner.to - winner.from - 12} most={56} bold={1.08} />
        </g>
        {seats.map((s, i) => {
          const r = Math.floor(i / each);
          const x = left + 34 + cell * ((i % each) + 0.5);
          const y = first + line * (r + 1);
          return (
            <g key={s.id}>
              <path d={`M${x - cell / 2 + 3} ${y}H${x + cell / 2 - 3}`} stroke={INK} strokeWidth="1.300" />
              {cell >= 34 && <path transform={`translate(${x + head * 0.2} ${y - 3})`} d={scrawl(s.id, cell - 12)} fill="none" stroke={OXBLOOD.base} strokeWidth="1.800" strokeLinecap="round" />}
            </g>
          );
        })}
      </svg>
      {seats.map((s, i) => {
        const r = Math.floor(i / each);
        const x = left + 34 + cell * ((i % each) + 0.5);
        const y = first + line * (r + 1);
        return (
          <span key={s.id} className="pineapple-signed" style={{ left: u(x - head * 0.46 - (cell < 34 ? 0 : cell * 0.12)), top: u(y - head + 1) }}>
            <Head index={s.avatar} hat={s.index} mood="deadpan" w={head * 0.92} h={head} />
          </span>
        );
      })}
      <svg className="pineapple-paper" viewBox={`0 0 ${WIDE} ${h + 60}`} style={{ height: u(h + 60) }} aria-hidden>
        <g transform={`translate(${left + W - 50} ${at(320)}) scale(${0.45 + k / 2})`}>
          <Seal ribbons={k > 0.76} />
        </g>
      </svg>
      <p className="pineapple-ruled" style={{ top: u(says.y), height: u(says.h), fontSize: u(17.5 * (0.4 + 0.6 * k)) }}>
        The Committee has ruled.
      </p>
      <p className="pineapple-of" style={{ left: u(left + 32), width: u(W - 64), top: u(of.y), height: u(of.h), fontSize: u(size) }}>
        <Kept text={title} />
      </p>
      <p className="pineapple-against" style={{ top: u(at(247)), height: u(24 * k), fontSize: u(15.5 * (0.5 + 0.5 * k)) }}>
        {sealLine(official.against)}
      </p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Under it                                                            */
/* ------------------------------------------------------------------ */

/** What else was settled tonight. */
function SmallFrame({ official, i, n, from, to }: { official: Official; i: number; n: number; from: number; to: number }) {
  const side = i % 2 ? 1 : -1;
  const [w, h] = [84, n > 2 ? 32 : 42];
  const rows = Math.ceil(n / 2);
  const free = to - 20 - from;
  const y = from + (free * (Math.floor(i / 2) + 0.5)) / rows;
  return (
    <Spot x={WIDE / 2 + side * 138} y={y}>
      <Prop>
        <g transform={`rotate(${((whim(official.title) - 0.5) * 9).toFixed(1)})`}>
          <path d={`M${-w / 2} ${-h / 2}H${w / 2}V${h / 2}H${-w / 2}z`} fill={CREAM} />
          <Letters name={official.winner} w={w - 12} h={h - 10} most={24} />
          <Gilt w={w} h={h} d={8} />
        </g>
      </Prop>
    </Spot>
  );
}

const CARD: Figure = { w: 112, p: 56, leg: 40, k: 1.05 };

function Winners({ top, from, bar, h, last, calm }: { top: readonly SeatView[]; from: number; bar: number; h: number; last: Official | undefined; calm: boolean }) {
  const parts = useParts();
  const alone = !top.length && !!last;
  useFrames({ clock: null, serverNow: Date.now, paused: false }, () => poseCard(parts, "alone", CARD, calm ? attention(CARD) : awkward(CARD, seconds() / 1.6)), alone);
  const shown = useMemo(() => top.slice(0, 4), [top]);
  const n = shown.length;
  // As large as the highest hat and the frames beside them allow: nothing touches the certificate.
  const size = Math.min(n === 2 ? 110 : 190, ...shown.map((s) => ((bar - from) * 200) / (180 - memberOf(s.avatar).crown.y + TALL[s.index % TALL.length]))) * (n > 2 ? 0.86 : 1);
  const gap = n > 1 ? Math.min(size * 0.88, 330 / n) : 0;
  const names = shown.map((s) => s.name).join(" and ");
  const plate = Math.min(300, Math.max(90, ems(names) * 21 + 34));
  return (
    <>
      {alone && (
        <Spot x={WIDE / 2} y={bar + 6} z={6}>
          <TentCard name={last.winner} kind={2} f={CARD} side={1} parts={parts} id="alone" />
        </Spot>
      )}
      {shown.map((s, i) => (
        <Spot key={s.id} x={WIDE / 2 + (i - (n - 1) / 2) * gap - size * (n > 1 ? 0.06 : 0.1)} y={bar} z={4 + i}>
          <Lounging seat={s} size={size} calm={calm} mirror={n > 1 && i >= n / 2} />
        </Spot>
      ))}
      <Spot y={bar} z={3}>
        <Prop>
          <path d={`M-6 0H396V${h - bar + 40}H-6z`} fill={WOOD.dark} {...ink} strokeWidth="3.600" />
          <path d="M-6 4H396" stroke={WOOD.mid} strokeWidth="5" />
        </Prop>
      </Spot>
      {n > 0 && (
        <Spot x={WIDE / 2} y={bar + (h - bar) / 2 + 5} z={9}>
          <Prop>
            <path d={`M${-plate / 2} -16L${plate / 2} -15V15L${-plate / 2} 16z`} fill={BRASS} {...ink} />
            <path d={`M${-plate / 2 + 7} -10v.1M${plate / 2 - 7} -10v.1M${-plate / 2 + 7} 10v.1M${plate / 2 - 7} 10v.1`} stroke={INK} strokeWidth="3" strokeLinecap="round" />
          </Prop>
          <b className="pineapple-winner" style={{ fontSize: u(Math.min(20, (plate - 30) / (ems(names) * 1.06))) }}>{names}</b>
        </Spot>
      )}
    </>
  );
}

/** Leaning back behind the bar, hands behind the head and both feet on the wood. (0, 0) is on the edge of the bar. */
function Lounging({ seat, size, calm, mirror }: { seat: SeatView; size: number; calm: boolean; mirror: boolean }) {
  const m = memberOf(seat.avatar);
  const k = size / 200;
  const head = { x: m.crown.x, y: m.face.y - 8 };
  return (
    <div style={{ transform: mirror ? "scaleX(-1)" : undefined }}>
      <div className="pineapple-behind" style={{ left: u(-size), top: u(-size * 1.2), width: u(size * 2), height: u(size * 1.2) }}>
        <div style={{ position: "absolute", left: u(size * 0.44), top: u(size * 0.33), transform: "rotate(-9deg)", transformOrigin: "50% 90%" }}>
          <Puppet index={seat.avatar} mood="win" legs={false} still={calm} armsBehind l={{ x: head.x - 44, y: head.y, bend: -46 }} r={{ x: head.x + 44, y: head.y, bend: 46 }} hat={<g transform="translate(0 5)"><Hat hat={seat.index} /></g>} style={{ fontSize: u(size) }} />
        </div>
      </div>
      <Prop>
        <g transform={`scale(${k})`}>
          {/* Over the edge, crossed */}
          <path d="M34 26C40 -30 62 -44 92 -22" fill="none" stroke={INK} strokeWidth="25" strokeLinecap="round" />
          <path d="M34 26C40 -30 62 -44 92 -22" fill="none" stroke={m.limb} strokeWidth="15" strokeLinecap="round" />
          <Sole x={112} y={-26} turn={24} fill={m.shoes} />
          <path d="M60 30C52 -36 84 -62 122 -30" fill="none" stroke={INK} strokeWidth="25" strokeLinecap="round" />
          <path d="M60 30C52 -36 84 -62 122 -30" fill="none" stroke={m.limb} strokeWidth="15" strokeLinecap="round" />
          <g className="pineapple-foot" data-calm={calm ? "" : undefined}>
            <Sole x={140} y={-30} turn={-6} fill={m.shoes} />
          </g>
        </g>
      </Prop>
    </div>
  );
}

/** The underside of a shoe, with the heel on the bar. */
function Sole({ x, y, turn, fill }: { x: number; y: number; turn: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d="M-15 30V10Q-23 -14 -18 -32Q-12 -50 2 -50Q19 -48 19 -27Q19 -8 14 10V30Q0 36 -15 30z" fill={fill} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M-15 12Q0 18 14 12V30Q0 36 -15 30z" fill={WOOD.deep} stroke={INK} strokeWidth="4.500" strokeLinejoin="round" />
      <path d="M-9 -30q9 5 18 0M-9 -17q9 5 17 0M-8 -4q8 4 15 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" opacity="0.6" />
    </g>
  );
}
