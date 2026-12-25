"use client";

/**
 * The scores beat that ends every round. The rows stand as they stood before
 * it, the points come in, whoever has enough of them overtakes, and only then
 * does the headline say what just happened.
 */

import { Fragment, useState } from "react";
import type { Deltas, PlayerId, PublicPlayer } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { Avatar, cx, fmt, signed } from "@/components/ui";
import { after, COUNT_UP, DoomMark, ems, FitName, fitLines, recallScores, useCountUp, useLater, useTv, vars } from "./bits";
import { headline, placesBy, standings, type Standing } from "./headline";
import { CrownMark } from "./marks";

const QUIET = ["Nothing this time.", "A quiet one.", "Saving it for later.", "The next one is yours.", "Biding their time."];

/** Seconds: the points arrive, the totals run, the rows move. The headline waits for all of it. */
const POINTS_AT = 0.45;
const COUNT_AT = COUNT_UP.delay / 1000;
const COUNT_FOR = COUNT_UP.duration / 1000;
const MOVE_AT = 2;
const MOVE_FOR = 0.75;

/** Everything here is in rem. The list is as tall as the stage allows, whoever turned up. */
interface Sizes {
  row: number;
  gap: number;
  name: number;
  text: number;
  gain: number;
  total: number;
  nameWidth: number;
  /** Lines of small print. */
  lines: 1 | 2;
}

function sizesFor(n: number): Sizes {
  const gap = n <= 5 ? 0.5 : n <= 7 ? 0.4 : 0.26;
  const row = Math.min(7.2, (25 - gap * (n - 1)) / n);
  if (n <= 5) return { row, gap, name: 2.3, text: 1.55, gain: 2.5, total: 3.1, nameWidth: 14.5, lines: 2 };
  if (n <= 7) return { row, gap, name: 1.9, text: 1.55, gain: 2.1, total: 2.4, nameWidth: 14, lines: 1 };
  return { row, gap, name: 1.6, text: 1.5, gain: 1.75, total: 1.85, nameWidth: 13, lines: 1 };
}

function Total({ from, to }: { from: number; to: number }) {
  const { calm } = useTv();
  const value = useCountUp(from, to, { calm, ...COUNT_UP });
  return <>{fmt(value)}</>;
}

/**
 * What the points were for, biggest first, in as many words as there is room
 * for. It never pushes the numbers aside: what doesn't fit isn't printed, and
 * numbers are only printed if all of them are, so that they add up.
 */
function smallPrint(parts: Deltas[string]["parts"], room: number): { label: string; pts: number | null }[] {
  const sorted = [...parts]
    .sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts))
    // The heart stays with its number.
    .map((part) => ({ label: part.label.replace(/ (?=\S$)/, "\u00a0"), pts: part.pts }));
  const wide = (part: { label: string; pts: number | null }) => ems(part.label) + (part.pts ? ems(signed(part.pts)) + 0.3 : 0) + 1;
  // With one reason, the number is the round's number, and that is on the row already.
  if (sorted.length > 1 && sorted.reduce((sum, part) => sum + wide(part), 0) <= room) return sorted.map((part) => ({ ...part, pts: part.pts || null }));
  const out: { label: string; pts: null }[] = [];
  let used = 0;
  for (const { label } of sorted) {
    const width = wide({ label, pts: null });
    if (out.length && used + width > room) continue;
    used += width;
    out.push({ label, pts: null });
  }
  return out;
}

function Row({
  p,
  row,
  delta,
  place,
  moved,
  anyMoved,
  lead,
  best,
  settled,
  share,
  size,
  crowd,
  index,
}: {
  p: PublicPlayer;
  row: Standing;
  delta: Deltas[string] | undefined;
  place: number;
  /** Places climbed (positive) or dropped (negative). */
  moved: number;
  anyMoved: boolean;
  lead: boolean;
  best: boolean;
  settled: boolean;
  /** How much of the row the score fills, before and after. */
  share: [number, number];
  size: Sizes;
  crowd: boolean;
  index: number;
}) {
  const gained = delta?.total ?? 0;
  const mood: Mood = !p.connected ? "asleep" : lead ? "win" : best ? "happy" : gained < 0 ? "sad" : gained === 0 ? "deadpan" : "idle";
  // The rest of the 76rem: place, arrow, face, name, the round's points, the total, and air.
  const room = 76 - size.nameWidth - (crowd ? 27 : 35.5) - (anyMoved ? 3.4 : 0);
  const print = smallPrint(delta?.parts ?? [], (room / size.text) * size.lines * 0.94);
  // Two reasons that need two lines get one each, and then nothing has to be put between them. (The estimate is a tenth too wide.)
  const widths = print.map((part) => ems(part.label + (part.pts === null ? "" : ` ${signed(part.pts)}`)) * size.text);
  const stacked = size.lines > 1 && print.length === 2 && widths[0] + widths[1] > room * 0.9 && Math.max(...widths) < room * 1.05;
  const quiet = p.waiting ? "Joins in from the next round." : !delta ? "Sat this one out." : QUIET[index % QUIET.length];
  return (
    <span className="tv-score" data-lead={lead || undefined} style={{ height: `${size.row}rem`, ...vars({ "--from": `${share[0] * 100}%`, "--to": `${share[1] * 100}%` }) }}>
      <span className="tv-score-bar" style={{ animationDelay: `${COUNT_AT}s`, animationDuration: `${COUNT_FOR}s` }} aria-hidden />
      <span className="font-display tabular w-[1.5em] shrink-0 text-center font-extrabold" style={{ fontSize: `${size.name}rem` }}>
        {place}
      </span>
      {anyMoved && (
        <span className="tv-score-moved" data-way={moved > 0 ? "up" : moved < 0 ? "down" : undefined}>
          {settled && moved !== 0 && (
            <span className="animate-pop inline-block" role="img" aria-label={moved > 0 ? `up ${moved}` : `down ${-moved}`}>
              {moved > 0 ? "▲" : "▼"}
              {Math.abs(moved)}
            </span>
          )}
        </span>
      )}
      <span className="relative flex shrink-0 items-end justify-center self-stretch" style={{ width: crowd ? `${size.row * 1.15}rem` : "6rem" }}>
        {crowd ? (
          <Avatar index={p.avatar} mood={mood} dim={!p.connected} className="self-center" style={{ fontSize: `${(size.row * 0.86) / 1.8}rem` }} />
        ) : (
          <Character index={p.avatar} mood={mood} style={{ fontSize: `${size.row * 0.74}rem`, marginBottom: "0.15rem" }} />
        )}
        {lead && settled && (
          <CrownMark
            className="animate-drop absolute left-1/2"
            style={{ height: `${size.row * 0.3}rem`, width: `${size.row * 0.38}rem`, top: crowd ? "-0.45rem" : "-0.85rem", marginLeft: `${size.row * -0.19}rem` }}
          />
        )}
      </span>
      <span className="flex shrink-0 items-center" style={{ width: `${size.nameWidth}rem`, fontSize: `${size.name * 0.9}rem` }}>
        <FitName name={p.name} width={size.nameWidth - (p.doomed ? size.name * 1.3 : 0)} most={size.name} least={1.3} lines={size.lines} split={1.6} className="font-extrabold" />
        {p.doomed && <DoomMark />}
      </span>
      <span className="tv-score-print" data-lines={size.lines} style={{ fontSize: `${size.text}rem`, WebkitLineClamp: size.lines }}>
        {print.length === 0 ? (
          <span className="tv-score-quiet">{quiet}</span>
        ) : (
          print.map((part, k) => (
            <Fragment key={k}>
              <span className={stacked ? "block" : size.lines > 1 ? "inline-block max-w-full" : undefined}>
                {part.label}
                {part.pts !== null && <span className="font-display tabular ml-[0.3em] font-extrabold whitespace-nowrap">{signed(part.pts)}</span>}
                {k < print.length - 1 && !stacked && <span aria-hidden> ·</span>}
              </span>{" "}
            </Fragment>
          ))
        )}
      </span>
      <span className="flex shrink-0 justify-end" style={{ width: `${size.gain * (crowd ? 4 : 3.5)}rem`, fontSize: `${size.gain}rem` }}>
        <span className="tv-score-gain font-display tabular animate-pop" data-way={gained > 0 ? "up" : gained < 0 ? "down" : undefined} data-best={best || undefined} style={after(POINTS_AT + index * 0.06)}>
          {signed(gained)}
        </span>
      </span>
      <span className="font-display tabular shrink-0 text-right font-extrabold" style={{ width: `${size.total * 3.25}rem`, fontSize: `${size.total}rem` }}>
        <Total from={row.before} to={row.score} />
      </span>
    </span>
  );
}

export function Scores({ deltas }: { deltas: Deltas }) {
  const { view } = useTv();
  const everyone = view.players.filter((p) => p.role === "player");
  // Totals already include this round. What they were, the beat may say; otherwise this screen has just been showing it.
  const beat = view.round?.beats.at(-1) as { before?: Record<PlayerId, number> } | undefined;
  const [past] = useState(() => (beat?.before ? new Map(Object.entries(beat.before)) : recallScores(view)));
  const rows = standings(everyone, deltas, past);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const now = placesBy(rows, (r) => r.score);
  const then = placesBy(rows, (r) => r.before);
  // While everyone was level (the first round) there is no "before" to move from. Nor if it is a guess.
  const hadOrder = rows.every((r) => r.known) && new Set(rows.map((r) => r.before)).size > 1;

  const order = [...everyone].sort((a, b) => b.score - a.score);
  // Rows start as they stood before the round, then overtake each other into the new order.
  const stood = new Map([...order].sort((a, b) => byId.get(b.id)!.before - byId.get(a.id)!.before).map((p, i) => [p.id, i]));
  const climbs = order.map((p, i) => (hadOrder ? stood.get(p.id)! - i : 0));
  const moves = climbs.some((c) => c !== 0);

  const settled = useLater(moves ? MOVE_AT + MOVE_FOR * 0.8 : COUNT_AT + COUNT_FOR);
  const n = everyone.length;
  const size = sizesFor(n);
  const best = Math.max(0, ...rows.map((r) => r.gained));
  // The leader's bar fills the row, so the others can be measured against it.
  const top = Math.max(1, ...rows.map((r) => r.score));
  const news = headline(
    rows.filter((r) => deltas[r.id] || r.score > 0),
    { seed: view.seq, kids: view.settings.ages === "kids" },
  );
  // One line if it can be big, otherwise two.
  const one = fitLines([news], 74, 3.9, 0);
  const newsSize = one >= 3 ? one : Math.min(2.75, one * 1.85);

  return (
    <div className="flex flex-1 flex-col justify-between">
      <div className="flex h-[5.6rem] items-center">
        <h1
          key={settled ? "news" : "damage"}
          className={cx("font-display leading-[1.02] font-extrabold text-balance", settled ? "animate-pop" : "animate-drop")}
          style={{ fontSize: `${settled ? newsSize : 3.6}rem`, transformOrigin: "0 60%" }}
          aria-live="polite"
        >
          {settled ? news : "The damage…"}
        </h1>
      </div>
      <ol className="flex flex-col" style={{ gap: `${size.gap}rem` }} aria-label="Scores after this round">
        {order.map((p, i) => {
          const row = byId.get(p.id)!;
          const climb = climbs[i];
          const place = (settled || !hadOrder ? now : then).get(p.id)!;
          return (
            <li
              key={p.id}
              className={climb ? "tv-score-move" : undefined}
              style={{
                // Whoever climbs passes in front.
                ...(climb > 0 ? { position: "relative", zIndex: 1 } : {}),
                ...(climb ? { animationDelay: `${MOVE_AT}s`, animationDuration: `${MOVE_FOR}s` } : {}),
                ...vars({ "--climb": climb, "--row-gap": `${size.gap}rem` }),
              }}
            >
              <Row
                p={p}
                row={row}
                delta={deltas[p.id]}
                place={place}
                moved={hadOrder ? then.get(p.id)! - now.get(p.id)! : 0}
                anyMoved={hadOrder && moves}
                lead={place === 1 && (settled || hadOrder) && (settled ? row.score : row.before) > 0}
                best={best > 0 && row.gained === best}
                settled={settled}
                share={[Math.min(1, Math.max(0, row.before) / top), Math.max(0, row.score) / top]}
                size={size}
                crowd={n > 5}
                index={i}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
