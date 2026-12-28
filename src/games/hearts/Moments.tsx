/** The two things that people shout about: the queen lands on somebody, and somebody takes everything. */

import type { CSSProperties } from "react";
import { CardFace, SuitSign } from "@/components/cards/CardFace";
import { Moment } from "@/games/_shared/Tv";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar, Character, Confetti, cx } from "@/hub/kit";
import type { Summary, View } from "./rules";
import { cost, QUEEN } from "./words";

/** Somebody who has every point so far, and a few of them, may well have wanted her. */
export function onPurpose(view: View, who: PlayerId): boolean {
  return view.seats.every((s) => (s.id === who ? s.points >= 3 : s.points <= 0));
}

/** The strip above it says who and how much, so this only has to be a picture. */
export function QueenLands({ view, table }: { view: View; table: TableView }) {
  const who = view.winning!;
  const keen = onPurpose(view, who);
  return (
    <Moment table={table} tone="coral" title={keen ? "The queen, on purpose?" : "Oh no, the queen!"}>
      <div className="hrt-landed">
        <Character index={table.who(who).avatar} mood={keen ? "sly" : "shock"} className="text-[15rem]" />
        <CardFace card={QUEEN} className="hrt-slap" />
        <b className="hrt-cost">{cost(view.worth)}</b>
      </div>
    </Moment>
  );
}

/** Where the hearts come down, in percent, and when. */
export const RAIN = [6, 15, 24, 33, 42, 51, 60, 69, 78, 87, 95, 38, 72];

export function MoonShot({ summary, table }: { summary: Summary; table: TableView }) {
  const hero = table.who(summary.moon!);
  const others = table.seats.filter((s) => s.id !== hero.id);
  // 26 for everybody, but whoever caught the jack still gets ten off.
  const pays = (id: PlayerId) => summary.rows.find((r) => r.id === id)!.points;
  return (
    <div className="hrt-moon" role="status">
      {!table.calm && <Confetti />}
      <div className="hrt-moon-disc" aria-hidden />
      {RAIN.map((x, i) => (
        <SuitSign key={i} suit="H" className="hrt-rain" style={{ left: `${x}%`, "--i": (i * 5) % 13 } as CSSProperties} />
      ))}
      <Character index={hero.avatar} mood="win" className="hrt-moon-hero" />
      <p className={cx("ts-moment-title hrt-moon-title", hero.name.length > 9 && "hrt-moon-long")}>{hero.name} shot the moon!</p>
      <p className="hrt-moon-why">Took every heart and the queen, so everybody else pays.</p>
      <ul className="hrt-moon-rest">
        {others.map((s) => (
          <li key={s.id}>
            <Avatar index={s.avatar} mood="shock" className="text-[2.9rem]" />
            <b className="hrt-cost">{cost(pays(s.id))}</b>
            <span>{s.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
