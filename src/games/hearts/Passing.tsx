/**
 * Three cards from everybody to somebody else, drawn on the felt: an arrow
 * from each player to whoever gets their cards, and in front of everyone a
 * place that fills up once they have chosen. Then all of them set off at once.
 */

import type { CSSProperties, ReactNode } from "react";
import { CardBack } from "@/components/cards/CardFace";
import { cx, listNames } from "@/hub/kit";
import type { TableView } from "@/hub/contract";
import type { View } from "./rules";
import { opening, WAY } from "./words";

/** The ring that the cards lie on, in rem from the middle of the table. */
const RX = 14.8;
const RY = 9;
/** Degrees that an arrow keeps away from the cards it starts at, and from the ones it points to. */
const LEAVE = 17;
const ARRIVE = 27;

const spot = (degrees: number, scale = 1) => {
  const a = (degrees * Math.PI) / 180;
  return { x: Math.cos(a) * RX * scale, y: Math.sin(a) * RY * scale };
};

/** Seat 0 is at the bottom and the rest follow clockwise, as round every table. */
const seatAngle = (i: number, n: number) => 90 + (i * 360) / n;

const at = ({ x, y }: { x: number; y: number }) => `${x.toFixed(2)} ${y.toFixed(2)}`;

/** One arrow of the picture: a line, and a point at the end of it. */
function Arrow({ from, sweep }: { from: number; /** Degrees along the ring. 180 is straight across. */ sweep: number }) {
  const turn = Math.sign(sweep);
  const across = Math.abs(sweep) === 180;
  // Straight across, everybody draws their half from the middle, and together that is a cross.
  const start = across ? { x: 0, y: 0 } : spot(from + turn * LEAVE);
  const tip = across ? spot(from + sweep, Math.abs(Math.cos((from * Math.PI) / 180)) > 0.5 ? 0.66 : 0.58) : spot(from + sweep - turn * ARRIVE);
  // Where the line is heading when it arrives, for the point.
  const before = across ? start : spot(from + sweep - turn * (ARRIVE + 3));
  const heading = (Math.atan2(tip.y - before.y, tip.x - before.x) * 180) / Math.PI;
  return (
    <>
      <path d={across ? `M${at(start)}L${at(tip)}` : `M${at(start)}A${RX} ${RY} 0 0 ${turn > 0 ? 1 : 0} ${at(tip)}`} fill="none" />
      <path d="M1.35 0L-0.55 1.15V-1.15Z" transform={`translate(${at(tip)}) rotate(${heading})`} fill="currentColor" className="hrt-point" />
    </>
  );
}

/** Three backs, or the place where they will lie. */
function Three({ here }: { here: boolean }) {
  if (!here) return <span className="hrt-place" />;
  return (
    <span className="hrt-three">
      {[-9, 0, 9].map((turn) => (
        <CardBack key={turn} style={{ transform: `rotate(${turn}deg)`, transformOrigin: "50% 130%" }} />
      ))}
    </span>
  );
}

function Ring({ view, moved }: { view: View; moved: boolean }) {
  const n = view.seats.length;
  const ids = view.seats.map((s) => s.id);
  const step = { left: 1, right: -1, across: n / 2, keep: 0 }[view.direction];
  const sweep = (step * 360) / n;
  // Once the cards have crossed the middle, that is where the words go.
  const layers = moved && view.direction === "across" ? [] : ["ink", "colour"];
  return (
    <div className="hrt-ring">
      <svg viewBox="-20 -12.5 40 25" aria-hidden strokeLinecap="round" strokeLinejoin="round">
        {/* All the outlines first, so that arrows can meet. */}
        {layers.map((layer) => (
          <g key={layer} className={`hrt-arrows-${layer}`}>
            {ids.map((id, i) => (
              <Arrow key={id} from={seatAngle(i, n)} sweep={sweep} />
            ))}
          </g>
        ))}
      </svg>
      {view.seats.map((s, i) => {
        const angle = seatAngle(i, n);
        const end = spot(angle + (moved ? sweep : 0));
        // The way there, seen from the end of it: along the ring, or straight over the middle.
        const way = [0, 1 / 3, 2 / 3].map((f) => {
          const p = view.direction === "across" ? spot(angle, 1 - 2 * f) : spot(angle + sweep * f);
          return { x: p.x - end.x, y: p.y - end.y };
        });
        const style = {
          left: `calc(50% + ${end.x}rem)`,
          top: `calc(50% + ${end.y}rem)`,
          ...Object.fromEntries(way.flatMap((p, k) => [[`--x${k}`, `${p.x}rem`], [`--y${k}`, `${p.y}rem`]])),
        } as CSSProperties;
        return (
          <span key={s.id} className={cx("hrt-slot", moved && "hrt-slot-moved")} style={style}>
            <Three here={moved || s.ready} />
          </span>
        );
      })}
    </div>
  );
}

function Words({ title, late, children }: { title: ReactNode; /** Waits until the cards have landed. */ late?: boolean; children: ReactNode }) {
  return (
    <div className="hrt-words" data-late={late ? "" : undefined}>
      <p className="font-display text-[2.8rem] leading-[1.05] font-extrabold text-balance">{title}</p>
      <p className="text-mute mt-2 text-[1.5rem] leading-snug font-bold text-balance">{children}</p>
    </div>
  );
}

/** The middle of the table before the first card: choosing, handing over, or a hand without either. */
export function Passing({ view, table }: { view: View; table: TableView }) {
  if (view.direction === "keep") {
    return <Words title="No passing this time">{`Whoever has ${opening(view)} starts`}</Words>;
  }
  const moved = view.phase === "passed";
  // In a hand that goes across, the arrows need the middle, and the strip has the words.
  if (!moved && view.direction === "across") return <Ring view={view} moved={moved} />;
  const late = table.seats.filter((s) => s.waiting).map((s) => s.name);
  return (
    <>
      <Ring view={view} moved={moved} />
      {moved ? (
        <Words key="got" title="Three new cards each" late>{`Whoever has ${opening(view)} starts`}</Words>
      ) : (
        <Words key="pick" title={`Pass three ${WAY[view.direction]}`}>{late.length > 2 ? "Pick them on your phone" : `Waiting for ${listNames(late.map((name) => name.replaceAll(" ", "\u00a0")))}`}</Words>
      )}
    </>
  );
}
