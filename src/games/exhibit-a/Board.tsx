"use client";

/** The six orders on the wall. */

import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar } from "@/hub/kit";
import { hiss, SCENE } from "@/party";
import type { OrderView, View } from "./rules";
import { useFadeIn, useGray, useLast, useLater } from "./scene";
import { cardBox, caseNow, linesOf, typeFor, type Box } from "./stage";
import { BoardFrame } from "./world";

export const at = (box: Box): CSSProperties => ({ left: `${box.x / 16}rem`, top: `${box.y / 16}rem`, width: `${box.w / 16}rem`, height: `${box.h / 16}rem` });

/** A paper flick. */
export const flick = (when = 0): void => hiss({ at: when, len: 0.07, f: 2300, to: 3600, gain: 0.2, q: 0.7 });

/** "A thank-you gift": no line may end in the middle of a word, unless it is longer than there is room for. */
export const whole = (text: string, longest = 20): ReactNode => text.split(/(\S+-\S+)/).map((bit, i) => (i % 2 && bit.length <= longest ? <span key={i} className="exhibit-a-word">{bit}</span> : <Fragment key={i}>{bit}</Fragment>));

/** An order. In the last round the name in it stands out, with its owner's face beside it. */
export function OrderText({ text, about, table }: { text: string; about?: PlayerId | null; table: Pick<TableView, "who"> }) {
  if (!about) return whole(text);
  const who = table.who(about);
  const from = text.indexOf(who.name);
  if (from < 0) return whole(text);
  const [first, ...more] = who.name.split(" ");
  return (
    <>
      {whole(text.slice(0, from))}
      <span className="exhibit-a-name">
        <span>
          <Avatar index={who.avatar} className="exhibit-a-about" />
          {first}
        </span>
        {more.map((bit) => ` ${bit}`)}
      </span>
      {whole(text.slice(from + who.name.length))}
    </>
  );
}

/** One card. It hangs face down until it is `open`. */
function Card({ order, box, table, open, delay, seam, stamped, out, nobodys, side }: { order: OrderView; box: Box; table: TableView; open: boolean; /** Seconds before it turns over by itself. */ delay: number; /** The other name for the same order hangs right beside it. */ seam: boolean; /** Just now, so it isn't crossed out yet. */ stamped: boolean; /** The stamp has fallen, and it wasn't this one. */ out: boolean; nobodys: boolean; side: 0 | 1 }) {
  const done = order.by !== undefined && !stamped;
  const wide = box.w - 36;
  // The face beside a name is about as wide as two letters.
  const words = order.about ? order.text.replace(table.who(order.about).name, "om$&") : order.text;
  const size = typeFor(words, wide, 92, [1.75, 1.6, 1.5, 1.4]);
  // While faces sit along the lower edge, three lines have to make do with less. The words stay where they are, only smaller.
  const less = linesOf(words, wide, size) > 2 ? 1.4 / size : 1;
  const front = useFadeIn<HTMLDivElement>(table.calm, open);
  useGray(front, table.calm, done || out);
  return (
    <li className="exhibit-a-card" data-seam={seam ? side : undefined} data-done={done ? "" : undefined} data-out={out ? "" : undefined} style={at(box)}>
      {open && (
        <div ref={front} className="exhibit-a-front" style={{ animationDelay: `${delay}s` }}>
          <p data-less={less < 1 ? "" : undefined} style={{ fontSize: `${size}rem`, "--less": less.toFixed(3) } as CSSProperties}>
            <OrderText text={order.text} about={order.about} table={table} />
          </p>
          {done && <Avatar index={table.who(order.by!).avatar} className="exhibit-a-owner" />}
          {nobodys && <span className="exhibit-a-nobody">NOBODY</span>}
        </div>
      )}
    </li>
  );
}

function Cards({ view, table, past, delays, sound }: { view: View; table: TableView; past: (name: string) => boolean; delays: boolean; sound: boolean }) {
  const { board, stamp, phase } = view;
  const pairs = board.some((o) => o.about);
  /** Once it has been stamped, only the right one is still bright. Until the next jurors come up. */
  const now = caseNow(view, past);
  const right = phase === "defend" || past(`stamp:${now}`) ? stamp?.cases[now]?.order : undefined;
  const later = useLater();
  useEffect(() => {
    if (sound) for (let row = 0; row < 3; row++) later(0.65 + row * 0.45, () => [0, 0.09].forEach(flick));
  }, [sound, later]);
  return (
    <ul className="exhibit-a-fill" data-stamping={phase === "stamp" || phase === "defend" ? "" : undefined}>
      {board.map((order, i) => {
        const row = Math.floor(i / 2);
        return (
          <Card
            key={order.id}
            order={order}
            box={cardBox(i, pairs)}
            table={table}
            open={phase !== "docket" || past(`row:${row}`)}
            delay={delays ? 0.65 + row * 0.45 + (i % 2) * 0.09 : (i % 2) * 0.09}
            seam={pairs}
            side={i % 2 ? 1 : 0}
            stamped={!!stamp?.cases.some((c) => c.order === order.id)}
            out={right !== undefined && right !== order.id}
            nobodys={!!stamp?.nobodys.includes(order.id) && (phase === "defend" || past("nobodys"))}
          />
        );
      })}
    </ul>
  );
}

const always = () => true;

/** The board itself. It comes down when the court sits and goes up again for the vote. Old cards drop off when new ones are due. */
export function Board({ view, table, up, past }: { view: View; table: TableView; up: boolean; past: (name: string) => boolean }) {
  const here = view.board.length > 0;
  const now = useLast(view, here);
  const key = now?.board.map((o) => o.id).join(" ") ?? "";
  const [last, setLast] = useState({ key, now, up });
  const [old, setOld] = useState<{ key: string; now: View } | null>(null);
  if (now && (last.key !== key || last.now !== now || last.up !== up)) {
    if (last.key !== key && last.up && up && last.now) setOld({ key: last.key, now: last.now });
    setLast({ key, now, up });
  }
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), 700);
    return () => clearTimeout(timer);
  }, [old]);
  const all = useFadeIn<HTMLDivElement>(table.calm && up, up ? key : "");
  if (!now) return null;
  return (
    <div ref={all} className="exhibit-a-fill exhibit-a-board" data-up={up ? "" : undefined} data-off={now.phase === "lock" && here ? "" : undefined} style={{ zIndex: 12 }}>
      <svg className="exhibit-a-frame" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        <BoardFrame />
      </svg>
      {old && (
        <div className="exhibit-a-fill exhibit-a-drop" key={old.key}>
          <Cards view={old.now} table={table} past={always} delays={false} sound={false} />
        </div>
      )}
      <Cards key={key} view={now} table={table} past={here ? past : always} delays={!!old && !table.calm} sound={!!old && old.key !== key} />
    </div>
  );
}
