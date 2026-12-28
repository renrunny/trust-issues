"use client";

/**
 * The board: five rows of handwriting, each with its price in a ring and the
 * coasters that lie on it. Every line is painted on a small canvas of its own,
 * once, when it is written. After that only transforms touch it: a line is
 * written and wiped by sliding the edge of a window over it.
 */

import { createRef, useCallback, useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { easeInOut, easeOut, ramp } from "@/party";
import { CHALK, draw, easel, firm, ghost, lettersOf, ringOf, streak, tooth } from "./chalk";
import { move, put, u, useMotion, useNow, type Clock } from "./clock";
import { HIT, priceOf, risesOf, SPIN, spinLeft, standing } from "./engine";
import { fitText, luck, scaleOf, widthOf, type Point, type Script } from "./letters";
import type { HitView, RowView, View } from "./rules";
import { bangOf, strikeOf } from "./shows";
import { BOARD, COLUMN, fanOf, ringSize, ROWS, rowTop, WIDE, type Plan } from "./stage";
import { rowLine } from "./told";
import { Eraser, Mat } from "./world";

/** So long it takes to write a thing up, and to wipe it. */
const WRITE = 0.55;
const WIPE = 0.46;
/** The first five go up one after the other. */
const NEXT_LINE = 0.5;
/** A price is wiped with the thumb and written again. */
const REWRITE = 0.4;
/** All start at the same moment, but nobody rewrites five prices at once. */
const LAG = 0.35;

type Painter = (ctx: CanvasRenderingContext2D, px: number) => void;

/** A canvas that is painted when it appears and whenever `paint` is another function. In stage units. */
function Chalked({ wide, high, paint, className, style }: { wide: number; high: number; paint: Painter; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const stage = canvas?.closest<HTMLElement>(".pocket-stage");
    if (!canvas || !stage) return;
    // The stage is scaled to the phone, and the paint has to be as fine as its screen.
    const px = Math.min(3, Math.max(1.5, (stage.getBoundingClientRect().width / WIDE) * window.devicePixelRatio));
    const ctx = easel(canvas, wide, high, px);
    if (ctx) paint(ctx, px);
  }, [wide, high, paint]);
  return <canvas ref={ref} className={`next-hat-canvas ${className ?? ""}`} style={{ width: u(wide), height: u(high), ...style }} aria-hidden />;
}

/* ------------------------------------------------------------------ */
/* Writing and wiping                                                  */
/* ------------------------------------------------------------------ */

/** A window and what is behind it. They are pushed in opposite directions, so that only the edge moves. */
type Pane = RefObject<HTMLDivElement | null>;

/** Shows only what is to the left of `k` (0 to 1), or with `from` only what is to the right of it. */
function slide(pane: Pane, k: number, from = false): void {
  const away = (from ? k : k - 1) * 100;
  put(pane.current, "transform", away ? `translateX(${away.toFixed(1)}%)` : "none");
  put(pane.current?.firstElementChild as HTMLElement | null, "transform", away ? `translateX(${(-away).toFixed(1)}%)` : "none");
}

function Window({ pane, style, children }: { pane: Pane; style: CSSProperties; children: ReactNode }) {
  return (
    <div ref={pane} className="next-hat-window" style={style}>
      <div className="next-hat-window-in">
        {children}
      </div>
    </div>
  );
}

const MARGIN = 7;

export interface Block {
  script: Script;
  /** The baseline of each line and its width, from the middle of the row. */
  lines: { text: string; y: number; wide: number }[];
  wide: number;
}

const known = new Map<string, Block>();

/** How a thing is set on the board. `row` is the height there is. */
function blockOf(text: string, row: number): Block {
  const key = `${row} ${text}`;
  const before = known.get(key);
  if (before) return before;
  const script = fitText(text, COLUMN.wide, { max: Math.min(24, row * 0.36), min: 17 });
  const step = script.size * 1.2;
  const n = script.lines.length;
  const lines = script.lines.map((line, i) => ({ text: line, y: (i - (n - 1) / 2) * step + script.size * 0.27, wide: widthOf(line, script.size) }));
  const block = { script, lines, wide: Math.max(...lines.map((l) => l.wide)) };
  known.set(key, block);
  return block;
}

/** One line of chalk. */
function ChalkLine({ text, size, colour, pen, style, pane }: { text: string; size: number; colour?: string; /** A ballpoint, on paper. */ pen?: boolean; style?: CSSProperties; pane: Pane }) {
  const wide = widthOf(text, size) + 2 * MARGIN;
  const high = size * 1.55;
  const paint = useCallback<Painter>(
    (ctx, px) => {
      const ways = lettersOf(text, MARGIN, size * 1.02, size);
      const hand = { colour, weight: pen ? 2.5 : 2.3 * Math.max(0.94, scaleOf(size)), seed: text, covers: pen ? 0.95 : undefined };
      if (!pen) {
        draw(ctx, ways, hand);
        tooth(ctx, px);
      }
      firm(ctx, ways, hand);
    },
    [text, size, colour, pen],
  );
  return (
    <Window pane={pane} style={{ width: u(wide), height: u(high), ...style }}>
      <Chalked wide={wide} high={high} paint={paint} />
    </Window>
  );
}

/** Words on the slate, written at `from` and wiped at `until`. The middle of the block is at (x, y). */
export function Words({ clock, block, x, y, from, until = Infinity, colour, pen: ballpoint, lasts = WRITE }: { clock: Clock; block: Block; x: number; y: number; from: number; until?: number; colour?: string; pen?: boolean; lasts?: number }) {
  const panes = useMemo(() => block.lines.map((): Pane => createRef()), [block]);
  const chalk = useRef<HTMLDivElement>(null);
  const { lines, script } = block;
  const all = lines.reduce((s, l) => s + l.wide, 0);
  const pen = useCallback(
    (t: number) => {
      const wiping = t >= until;
      const k = wiping ? easeInOut(ramp(t, until, until + WIPE)) : ramp(t, from, from + lasts);
      let done = k * all;
      let at: Point | null = null;
      lines.forEach((l, i) => {
        if (wiping) {
          // The eraser goes over the whole block at once.
          slide(panes[i], Math.min(1, (k * (block.wide + 30)) / (l.wide + 2 * MARGIN)), true);
          return;
        }
        const part = Math.min(1, Math.max(0, done / l.wide));
        if (part > 0 && part < 1 && k < 1) at = [x + l.wide * part, y + l.y];
        slide(panes[i], part);
        done -= l.wide;
      });
      put(chalk.current, "opacity", at ? "1" : "0");
      if (at) put(chalk.current, "transform", move(at[0], at[1] - 5 - Math.abs(Math.sin(t * 46)) * 8, "rotate(-52deg)"));
    },
    [all, block.wide, lines, panes, from, until, lasts, x, y],
  );
  useMotion(clock, from, from + lasts, pen);
  useMotion(clock, until, until + WIPE, pen);
  return (
    <>
      {lines.map((l, i) => (
        <ChalkLine key={`${i}:${l.text}`} text={l.text} size={script.size} colour={colour} pen={ballpoint} pane={panes[i]} style={{ left: u(x - MARGIN), top: u(y + l.y - script.size * 1.02) }} />
      ))}
      <div ref={chalk} className="next-hat-stub" aria-hidden />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Prices                                                              */
/* ------------------------------------------------------------------ */

/** Two digits need smaller ones, and three are possible on a very long evening. */
const digitSize = (n: number, r: number) => r * (n < 10 ? 1.5 : n < 100 ? 1.22 : 0.88);

function PriceTag({ n, was, r, pane }: { n: number; /** What stood there before: it shines through. */ was: number | null; r: number; pane: Pane }) {
  const side = 2 * r + 12;
  const paint = useCallback<Painter>(
    (ctx, px) => {
      const mid = side / 2;
      const lay = (k: number, dx = 0) => {
        const size = digitSize(k, r);
        const text = String(k);
        return lettersOf(text, mid - widthOf(text, size) / 2 + dx, mid + size * 0.365, size, `p${k}`);
      };
      if (was !== null) ghost(ctx, lay(was, 2), { colour: CHALK.yellow, weight: 4, drag: 5, strength: 0.9 });
      const hand = { colour: CHALK.yellow, weight: 4.9 * (r / 24), seed: n, dust: 0.08 };
      const ways = lay(n);
      draw(ctx, ways, hand);
      tooth(ctx, px, 0.36);
      firm(ctx, ways, hand);
    },
    [n, was, r, side],
  );
  return (
    <Window pane={pane} style={{ width: u(side), height: u(side) }}>
      <Chalked wide={side} high={side} paint={paint} />
    </Window>
  );
}

function Ring({ r, seed }: { r: number; seed: string }) {
  const side = 2 * r + 12;
  const paint = useCallback<Painter>(
    (ctx, px) => {
      const ways = [ringOf(side / 2, side / 2, r, seed)];
      draw(ctx, ways, { colour: CHALK.yellow, weight: 2.7, seed, dust: 0.08 });
      tooth(ctx, px);
      firm(ctx, ways, { colour: CHALK.yellow, weight: 2.2 });
    },
    [r, side, seed],
  );
  return <Chalked wide={side} high={side} paint={paint} />;
}

/** The price of a row. `since`: when it was written like that. */
function Price({ clock, n, was, since, flips, from, r, y, gone, asked, seed, calm }: { clock: Clock; n: number; was: number | null; since: number; /** All of them turn over together, for last call. */ flips: boolean; /** When the row went up. */ from: number; r: number; y: number; /** The number has jumped off the board. */ gone: boolean; /** Somebody says it happened. */ asked: boolean; seed: string; calm: boolean }) {
  const [now, old] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const ring = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const side = 2 * r + 12;
  const written = from + WRITE;
  const paint = (t: number) => {
    const first = was === null;
    if (first) {
      slide(now, ramp(t, from, written));
      put(ring.current, "opacity", ramp(t, from, from + 0.2).toFixed(2));
      put(ring.current, "transform", "none");
      put(thumb.current, "opacity", "0");
      return;
    }
    const k = ramp(t, since, since + REWRITE);
    put(ring.current, "opacity", "1");
    if (flips) {
      put(ring.current, "transform", calm || k >= 1 ? "none" : `scaleY(${Math.abs(Math.cos(Math.PI * easeInOut(k))).toFixed(3)})`);
      slide(old, k < 0.5 ? 1 : 0);
      slide(now, k < 0.5 ? 0 : 1);
      put(thumb.current, "opacity", "0");
      return;
    }
    slide(old, ramp(k, 0.05, 0.45), true);
    slide(now, ramp(k, 0.5, 0.95));
    put(thumb.current, "opacity", !calm && k > 0 && k < 0.6 ? "1" : "0");
    put(thumb.current, "transform", move(-4 + ramp(k, 0, 0.5) * (side - 4), side * 0.5 + Math.sin(k * 30) * 3, "rotate(-24deg)"));
  };
  useMotion(clock, was === null ? from : since, was === null ? written : since + REWRITE, paint);
  return (
    <div className="next-hat-price" data-gone={gone ? "" : undefined} data-asked={asked ? "" : undefined} style={{ left: u(COLUMN.ring - side / 2), top: u(y - side / 2), width: u(side), height: u(side) }}>
      <div ref={ring} className="next-hat-fill">
        <Ring r={r} seed={seed} />
        <div className="next-hat-fill next-hat-digits">
          <PriceTag key={n} n={n} was={was} r={r} pane={now} />
        </div>
        {was !== null && (
          <div className="next-hat-fill next-hat-digits">
            <PriceTag key={was} n={was} was={null} r={r} pane={old} />
          </div>
        )}
      </div>
      {asked && <Doubt side={side} />}
      <div ref={thumb} className="next-hat-thumb" aria-hidden />
    </div>
  );
}

/** Over the price, for as long as nobody else has said so too. */
function Doubt({ side }: { side: number }) {
  const paint = useCallback<Painter>(
    (ctx, px) => {
      const size = side * 0.66;
      const ways = lettersOf("?", side / 2 - widthOf("?", size) / 2, side / 2 + size * 0.36, size, "doubt");
      draw(ctx, ways, { weight: 5.4, dust: 0.1 });
      tooth(ctx, px, 0.4);
      firm(ctx, ways, { weight: 5.4 });
    },
    [side],
  );
  return (
    <div className="next-hat-doubt">
      <Chalked wide={side} high={side} paint={paint} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Coasters                                                            */
/* ------------------------------------------------------------------ */

const TURNS = 34;
/** A coin on its edge that takes half a minute to lie down: ever flatter, ever faster, and at the end a clack. */
const WOBBLE: Keyframe[] = [
  ...Array.from({ length: 25 }, (_, i) => {
    const k = i / 24;
    const lean = 58 * (1 - k) ** 0.7 + 9 * (k < 1 ? 1 : 0);
    const turn = 360 * TURNS * (0.42 * k + 0.58 * k ** 2.6);
    return { offset: k * 0.988, transform: `rotateZ(${turn.toFixed(0)}deg) rotateX(${lean.toFixed(1)}deg) rotateZ(${(-turn).toFixed(0)}deg) scale(1)` };
  }),
  { offset: 0.994, transform: `rotateZ(${360 * TURNS}deg) rotateX(0deg) rotateZ(${-360 * TURNS}deg) scale(1.06)` },
  { offset: 1, transform: `rotateZ(${360 * TURNS}deg) rotateX(0deg) rotateZ(${-360 * TURNS}deg) scale(1)` },
];

/** Still spinning. The movement belongs to the graphics chip; this only says when it began. In calm mode a ring closes around it instead. */
function Spinning({ clock, at, d, children }: { clock: Clock; at: number; d: number; children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const { table, read, base } = clock;
  const { paused, calm } = table;
  const deadline = table.clock?.deadline ?? 0;
  const steps = useMemo(() => Array.from({ length: 11 }, (_, i) => at + (i * SPIN) / 10), [at]);
  const t = useNow(clock, calm ? steps : [at + SPIN]);
  const on = t < at + SPIN;
  useEffect(() => {
    if (!on || calm) return;
    const spin = box.current?.animate?.(WOBBLE, { duration: SPIN * 1000 });
    if (!spin) return;
    spin.currentTime = Math.max(0, (read() - at) * 1000);
    if (paused) spin.pause();
    return () => spin.cancel();
  }, [on, calm, at, read, base, deadline, paused]);
  const part = Math.min(1, Math.max(0, (t - at) / SPIN));
  return (
    <span className="next-hat-spin" data-on={on ? "" : undefined}>
      <span ref={box} className="next-hat-spin-in">
        {children}
      </span>
      {on && calm && (
        <svg viewBox="0 0 100 100" className="next-hat-spin-ring" style={{ width: u(d + 9), height: u(d + 9) }} aria-hidden>
          <circle cx="50" cy="50" r="46" fill="none" stroke="#ffffff30" strokeWidth="7" />
          <circle cx="50" cy="50" r="46" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.max(1, part * 100)} 100`} transform="rotate(-90 50 50)" />
        </svg>
      )}
    </span>
  );
}

/** Which way somebody's coaster goes to get home: over the edge of the phone that they sit at, or down to my side of the bar. */
const homeward = (table: TableView, me: PlayerId, id: PlayerId): Point => {
  if (id === me) return [0, 640];
  return [table.who(id).index < table.who(me).index ? -420 : 190, 26];
};

interface Lying {
  by: PlayerId;
  /** When it was put there; null for one that has done its job. */
  at: number | null;
}

/** Everybody's coasters on a row: in the order they sit, mine on top. */
function Coasters({ clock, all, me, row, y, hit, bang }: { clock: Clock; all: readonly Lying[]; me: SeatView; row: number; y: number; /** They have just been paid out, at this moment. */ hit: HitView | null; bang: number }) {
  const { table } = clock;
  const order = [...all].sort((a, b) => Number(a.by === me.id) - Number(b.by === me.id));
  const spots = fanOf(order.length, row);
  const boxes = useRef<Record<string, HTMLDivElement | null>>({});
  const at = hit ? hit.show : Infinity;
  const { calm } = table;
  const dance = (t: number) => {
    order.forEach((c, i) => {
      const spot = spots[i];
      const el = boxes.current[c.by];
      const home = homeward(table, me.id, c.by);
      // Not before everybody has read who gets what.
      const leave = easeInOut(ramp(t, at + HIT.wipe - 1.1 + i * 0.07, at + HIT.wipe - 0.55 + i * 0.07));
      const hop = calm ? 0 : Math.sin(Math.PI * ramp(t, bang, bang + 0.34)) * (12 + ((i * 7) % 9)) + Math.sin(Math.PI * ramp(t, bang + 0.34, bang + 0.5)) * 4;
      put(el, "transform", move(spot.x + (calm ? 0 : home[0] * leave), y + spot.y - hop + (calm ? 0 : home[1] * leave), hop ? `rotate(${(hop * (i % 2 ? 0.8 : -0.9)).toFixed(1)}deg)` : ""));
      put(el, "opacity", calm ? (1 - leave).toFixed(2) : "1");
    });
  };
  useMotion(clock, at - 0.1, at + HIT.wipe, dance);
  return (
    <>
      {order.map((c, i) => (
        <div
          key={c.by}
          ref={(el) => {
            boxes.current[c.by] = el;
          }}
          className="next-hat-lies"
          style={{ zIndex: 4 + i }}
        >
          <Arrival from={homeward(table, me.id, c.by)} at={c.at} clock={clock}>
            {c.at === null ? (
              <Mat avatar={table.who(c.by).avatar} d={spots[i].d} mine={c.by === me.id} />
            ) : (
              <Spinning clock={clock} at={c.at} d={spots[i].d}>
                <Mat avatar={table.who(c.by).avatar} d={spots[i].d} mine={c.by === me.id} />
              </Spinning>
            )}
          </Arrival>
        </div>
      ))}
    </>
  );
}

/** Slides in from wherever its owner sits, if it has only just been put there. */
function Arrival({ from, at, clock, children }: { from: Point; at: number | null; clock: Clock; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { read } = clock;
  const { calm } = clock.table;
  const [x, y] = from;
  useEffect(() => {
    if (at === null || read() - at > 4) return;
    ref.current?.animate?.(
      calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: move(x, y) }, { transform: move(0, -6), offset: 0.8 }, { transform: "none" }],
      { duration: 420, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
    );
    // Only when it lands: whatever changes afterwards is not a reason to throw it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={ref} className="next-hat-arrival">
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* One row                                                             */
/* ------------------------------------------------------------------ */

/** When it is really written: at the very beginning, one after the other. */
const writtenAt = (row: Pick<RowView, "at">, i: number): number => (row.at === 0 ? 0.3 + i * NEXT_LINE : row.at);

const isHit = (x: RowView | HitView): x is HitView => "show" in x;

export function Slot({ i, plan, clock, view, me, picked, onPick, faded, quiet }: { i: number; plan: Plan; clock: Clock; view: View; me: SeatView; picked: boolean; onPick: (no: number) => void; /** Something else is going on. */ faded: boolean; /** Nothing to tap any more. */ quiet: boolean }) {
  const { table } = clock;
  const { calm } = table;
  const row = view.rows[i];
  const hits = view.hits.filter((h) => h.row === i);
  const bang = (h: HitView) => bangOf(h, table, me.id);
  const late = i * LAG;
  const rises = risesOf(row, view.end);
  const t = useNow(clock, [
    ...hits.flatMap((h) => [h.show, strikeOf(h, table, me.id), h.show + HIT.jump, h.show + HIT.wipe, h.show + HIT.wipe + WIPE, h.show + HIT.chalk]),
    writtenAt(row, i),
    ...rises,
    ...rises.map((m) => m + late),
    ...row.on.map((c) => c.at + SPIN),
    view.last,
    row.claim?.until ?? 0,
  ]);
  // From last call on nobody waits for the row above.
  const lag = t >= view.last ? 0 : late;

  const closing = hits.find((h) => h.closes && t >= h.show);
  const there = closing ?? standing(i, view.rows, view.hits, t);
  const over = isHit(there) ? there : null;
  const leaving = over ? null : (hits.find((h) => t >= h.show + HIT.wipe && t < h.show + HIT.wipe + WIPE) ?? null);
  const y = plan.row / 2;
  const r = ringSize(plan);

  const shown = over ?? leaving;
  const fresh = !over && row.claim && t < row.claim.until ? row.claim : null;
  const from = over ? -10 : writtenAt(row, i);
  const text = shown ? shown.text : row.text;
  const block = blockOf(text, plan.row);

  // What it costs, what it cost before, and since when. Once the tab is closed it doesn't rise any more.
  const now = Math.min(t, view.end) - lag;
  const price = shown ? shown.price : fresh ? fresh.price : priceOf(row, now, view.last - lag);
  const step = Math.floor(Math.max(0, now - row.at) / 60);
  const doubled = t >= view.last && t < view.last + 2;
  const since = doubled ? view.last : row.at + step * 60 + lag;
  const was = shown || fresh ? null : doubled ? priceOf(row, view.last - 0.01, view.last) : step > 0 && view.last !== since ? priceOf(row, since - lag - 0.5, view.last - lag) : null;

  const lying: Lying[] = shown ? (leaving ? [] : [...shown.on, ...shown.early].map((by) => ({ by, at: null }))) : row.on;
  const up = shown !== null || t >= from;
  const who = (spinning: boolean) => row.on.filter((c) => (spinLeft(c, t) > 0) === spinning).map((c) => (c.by === me.id ? "you" : table.who(c.by).name));
  const label = rowLine(text, price, shown ? [] : who(false), shown ? [] : who(true));
  return (
    <div className="next-hat-slot" data-faded={faded ? "" : undefined} style={{ top: u(rowTop(plan, i)), height: u(plan.row) }}>
      <button type="button" className="next-hat-row" data-testid={`row-${row.no}`} data-row={i} aria-label={label} aria-pressed={picked} data-picked={picked ? "" : undefined} disabled={quiet || !up || shown !== null} onClick={() => onPick(row.no)}>
        {picked && <Loop high={plan.row} />}
        {up && (
          <div className="next-hat-swell" data-on={fresh && !calm ? "" : undefined}>
            <Words key={text} clock={clock} block={block} x={COLUMN.text} y={y} from={shown ? -10 : from} until={leaving ? leaving.show + HIT.wipe : undefined} />
            {!leaving && <Price key={over ? `h${over.n}` : row.no} clock={clock} n={price} was={was} since={since} flips={doubled} from={shown ? -10 : from} r={r} y={y} gone={!!over && t >= over.show + HIT.jump} asked={!!fresh} seed={`r${i}`} calm={calm} />}
          </div>
        )}
      </button>
      {shown && t >= strikeOf(shown, table, me.id) && <Strike key={shown.n} clock={clock} block={block} y={y} from={strikeOf(shown, table, me.id)} until={leaving ? leaving.show + HIT.wipe : Infinity} />}
      {up && !leaving && <Coasters clock={clock} all={lying} me={me} row={plan.row} y={y} hit={over} bang={over ? bang(over) : 0} />}
      {leaving && !calm && <Wiper clock={clock} from={leaving.show + HIT.wipe} y={y} wide={block.wide} />}
    </div>
  );
}

/** Drawn round the row that I have tapped. */
function Loop({ high }: { high: number }) {
  const [w, h] = [BOARD.right - BOARD.left - 2 * BOARD.frame, high];
  const paint = useCallback<Painter>(
    (ctx, px) => {
      const rng = luck("loop");
      const j = () => (rng() - 0.5) * 1.8;
      const side = (a: Point, b: Point): Point[] => Array.from({ length: 20 }, (_, k): Point => [a[0] + ((b[0] - a[0]) * k) / 19 + j() * 0.3, a[1] + ((b[1] - a[1]) * k) / 19 + Math.sin(k * 0.5) * 0.7]);
      const [l, r, t, b] = [4, w - 4, 4, h - 4];
      const ways = [side([l + 1, t], [r - 2, t + 1.4]), side([r, t - 1], [r - 1, b]), side([r + 1, b - 1], [l, b + 0.6]), side([l, b + 1.5], [l + 1, t - 2])];
      const hand = { colour: CHALK.amber, weight: 2.6, seed: "loop", dust: 0.1 };
      draw(ctx, ways, hand);
      tooth(ctx, px);
      firm(ctx, ways, hand);
    },
    [w, h],
  );
  return (
    <div className="next-hat-loop" style={{ left: u(BOARD.left + BOARD.frame) }}>
      <Chalked wide={w} high={h} paint={paint} />
    </div>
  );
}

/** One hard stroke through it. */
function Strike({ clock, block, y, from, until }: { clock: Clock; block: Block; y: number; from: number; until: number }) {
  const pane = useRef<HTMLDivElement>(null);
  const wide = block.wide + 34;
  const high = 58;
  const two = block.lines.length > 1;
  const paint = useCallback<Painter>(
    (ctx, px) => {
      const lift = two ? 13 : 4;
      const way: Point[] = Array.from({ length: 60 }, (_, i): Point => {
        const k = i / 59;
        return [5 + k * (wide - 12), high / 2 + lift - k * 2 * lift + Math.sin(k * 5) * 1.6];
      });
      const back = way.slice(48).map(([x, yy], i): Point => [x - i * 2.6, yy + 2 + i * 0.7]);
      const hand = { colour: CHALK.white, weight: 5.2, seed: "strike", dust: 0.4 };
      draw(ctx, [way, back], hand);
      tooth(ctx, px, 0.7);
      firm(ctx, [way], hand);
    },
    [wide, two],
  );
  const pen = (t: number) => (t >= until ? slide(pane, Math.min(1, easeInOut(ramp(t, until, until + WIPE))), true) : slide(pane, easeOut(ramp(t, from, from + 0.13))));
  useMotion(clock, from, from + 0.13, pen);
  useMotion(clock, until, until + WIPE, pen);
  return (
    <Window pane={pane} style={{ left: u(COLUMN.text - 16), top: u(y - high / 2), width: u(wide), height: u(high), zIndex: 3 }}>
      <Chalked wide={wide} high={high} paint={paint} />
    </Window>
  );
}

/** The eraser goes over the row. The writing under it goes away by itself, at the same speed. */
function Wiper({ clock, from, y, wide }: { clock: Clock; from: number; y: number; wide: number }) {
  const eraser = useRef<HTMLDivElement>(null);
  const [x0, x1] = [COLUMN.ring - 40, COLUMN.text + wide + 22];
  useMotion(clock, from, from + WIPE + 0.1, (t) => {
    const k = easeInOut(ramp(t, from, from + WIPE));
    put(eraser.current, "transform", move(x0 + (x1 - x0) * k, y + Math.sin(k * 15) * 9, `rotate(${(Math.cos(k * 15) * 9).toFixed(1)}deg)`));
  });
  return (
    <div ref={eraser} className="next-hat-prop" style={{ zIndex: 9 }}>
      <svg className="next-hat-mid" viewBox="-40 -30 80 60" style={{ width: u(80), height: u(60) }}>
        <Eraser />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The slate under it                                                  */
/* ------------------------------------------------------------------ */

/** What was on it before we came. Nobody has ever cleaned this board properly. */
const BEFORE = ["Soup of the day", "Happy hour", "Try the pie", "Kitchen closes at 9", "Quiz on Tuesday"];

/** Dust, streaks, and the ghosts of whatever stood there last. Painted anew only when something has been wiped. */
export function Slate({ plan, wiped, clean }: { plan: Plan; /** For each row the last thing that was wiped off it, or an empty string. */ wiped: readonly string[]; /** Nothing on it yet. */ clean?: boolean }) {
  const { row } = plan;
  const [w, h] = [BOARD.right - BOARD.left - 2 * BOARD.frame, row * ROWS];
  const key = wiped.join("\n");
  const paint = useCallback<Painter>(
    (ctx, px) => {
      const rng = luck("board");
      const off = BOARD.left + BOARD.frame;
      for (let i = 0; i < 9; i++) {
        const [y, bend, a, b] = [(i + 0.5) * (h / 9) + rng() * 20 - 10, rng() * 50 - 25, rng() * w * 0.4 - 30, w * (0.6 + rng() * 0.45)];
        const way = Array.from({ length: 30 }, (_, k): Point => [a + ((b - a) * k) / 29, y + Math.sin((k / 29) * Math.PI) * bend]);
        streak(ctx, way, 26 + rng() * 34, { seed: i, strength: 0.8 });
      }
      key.split("\n").forEach((text, i) => {
        if (text) {
          const block = blockOf(text, row);
          for (const l of block.lines) ghost(ctx, lettersOf(l.text, COLUMN.text - off, row * (i + 0.5) + l.y, block.script.size, l.text), { drag: 13, strength: 1.05 });
        } else {
          const size = 25 + rng() * 9;
          ghost(ctx, lettersOf(BEFORE[i], 14 + rng() * Math.max(0, w - widthOf(BEFORE[i], size) - 30), row * (i + 0.5) + 12 + rng() * 12 - 6, size), { drag: 16, weight: 3.4, strength: 0.72 });
        }
      });
      if (!clean)
        for (let i = 1; i < ROWS; i++) {
          const way = Array.from({ length: 40 }, (_, k): Point => [9 + (k / 39) * (w - 18), row * i + Math.sin(k * 0.24 + i) * 0.8]);
          ctx.globalAlpha = 0.36;
          draw(ctx, [way], { weight: 1.2, seed: i, dust: 0.05 });
          ctx.globalAlpha = 1;
        }
      tooth(ctx, px, 0.7);
    },
    [key, row, w, h, clean],
  );
  return <Chalked wide={w} high={h} paint={paint} style={{ position: "absolute", left: u(BOARD.left + BOARD.frame), top: u(plan.first) }} />;
}

/** The board is still being cleaned while we look around: back and forth, a rest, and once more. */
export function Cleaning({ clock, plan }: { clock: Clock; plan: Plan }) {
  const eraser = useRef<HTMLDivElement>(null);
  const { calm } = clock.table;
  const mid = plan.first + plan.row * 3.85;
  useMotion(clock, calm ? Infinity : -1, calm ? Infinity : 14, (t) => {
    const beat = Math.min(3.6, t % 5) / 3.6;
    const k = calm ? 0.8 : (1 - Math.cos(beat * Math.PI * 6)) / 2;
    put(eraser.current, "transform", move(66 + k * 252, mid + (calm ? 0 : (beat - 0.5) * plan.row * 1.3), `rotate(${(-8 + k * 16).toFixed(1)}deg)`));
  });
  return (
    <div ref={eraser} className="next-hat-prop" style={{ zIndex: 6 }}>
      <svg className="next-hat-mid" viewBox="-46 -30 92 60" style={{ width: u(110), height: u(72) }}>
        <Eraser />
      </svg>
    </div>
  );
}
