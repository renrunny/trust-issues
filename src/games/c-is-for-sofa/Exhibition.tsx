"use client";

/** The last picture: everything of the evening on one wall, and whoever won in front of it with a glass. */

import { useMemo, useRef, useState } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { easeInOut, fx, place, Puppet, ramp, useFrames, type Arm } from "@/party";
import { LINES } from "./lines";
import { Guest, Walker } from "./people";
import type { View } from "./rules";
import { ADMIRER, exhibition, outside, tall, type Place } from "./stage";
import { Headline } from "./words";
import { Frame } from "./world";

/** The photo of the evening comes forward, stays, and goes back. In seconds since this screen came up. */
const COMES = 2;
const STAYS = 6.8;
/** Half the height of the stage. */
const BIG = 264 / 1.25;

const glass: Arm = { x: 176, y: 118, bend: 16 };

function Glass() {
  return (
    <g transform="translate(178 100) rotate(8)">
      <path d="M-11 -34H11L8 -14Q0 -4 -8 -14z" fill="#ffd977" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
      <path d="M0 -8V12M-9 13H9" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
    </g>
  );
}

export function Exhibition({ view, table }: TvProps<View>) {
  const calm = table.calm;
  const wall = useMemo(() => view.wall ?? [], [view.wall]);
  const star = view.star ?? null;
  const plan = useMemo(() => exhibition(wall.length), [wall.length]);
  const spots = useMemo(() => wall.map((h, i) => h.photos.map((_, k) => ({ x: plan.spots[i].x + (k - (h.photos.length - 1) / 2) * (plan.frame + 7), y: plan.spots[i].y }))), [wall, plan]);

  const [act, setAct] = useState<0 | 1 | 2>(0);
  const began = useRef(0);
  const front = useRef<HTMLDivElement>(null);
  useFrames(
    table,
    () => {
      began.current ||= performance.now() / 1000;
      const t = performance.now() / 1000 - began.current;
      const now = t < COMES ? 0 : t < STAYS ? 1 : 2;
      if (now !== act) {
        setAct(now);
        fx.whoosh(0, 0.5, 0.16);
      }
      if (!star || !front.current) return;
      const from = spots[star.hung][star.slot];
      const k = calm ? (now === 1 ? 1 : 0) : easeInOut(ramp(t, COMES, COMES + 0.8)) * (1 - easeInOut(ramp(t, STAYS, STAYS + 0.8)));
      const s = plan.frame / BIG;
      front.current.style.transform = place(from.x + (608 - from.x) * k, from.y + (72 - from.y) * k, `scale(${s + (1 - s) * k}) rotate(${(wall[star.hung].crooked[star.slot] ? lean(star.hung, star.slot) : 0) * (1 - k * 0.5)}deg)`);
      front.current.style.visibility = k > 0 ? "" : "hidden";
    },
    act < 2 || !calm,
  );

  /* ---- who stands where ---- */
  const places = table.results?.places ?? [];
  const first = places.filter((p) => p.place === 1 && (p.score ?? 0) > 0).map((p) => p.id);
  const here = table.seats.filter((s) => !s.gone);
  const winners = here.filter((s) => first.includes(s.id)).map((s) => s.id);
  const others = here.filter((s) => !first.includes(s.id)).map((s) => s.id);
  // Somebody has to look at the thermostat: the last of the others. Without a single photo on the wall, everybody does.
  const bare = !wall.length;
  const admirer = bare ? null : (others[others.length - 1] ?? null);
  const rest = others.filter((id) => id !== admirer);
  const step = Math.min(150, 420 / Math.max(1, Math.ceil(rest.length / 2)));
  const small = Math.min(118, step * 1.15);
  const placeOf = (id: string): Place => {
    if (bare) {
      const i = here.findIndex((s) => s.id === id);
      const pitch = Math.min(130, 900 / here.length);
      return { x: 1080 - i * pitch, y: 536 - (i % 2) * 14, size: Math.min(150, pitch * 1.25) };
    }
    const w = winners.indexOf(id);
    if (w >= 0) return { x: 553 + (w - (winners.length - 1) / 2) * Math.min(150, 620 / winners.length), y: 542, size: Math.min(158, 700 / winners.length) };
    if (id === admirer) return { ...ADMIRER, x: 1108, size: 128 };
    const i = rest.indexOf(id);
    return { x: 553 + (i % 2 ? 1 : -1) * (Math.max(130, winners.length * 78) + 40 + Math.floor(i / 2) * step), y: 526, size: small };
  };

  return (
    <div className="party-scene">
      <Headline key={act === 1 && star ? "star" : "over"} calm={calm}>
        {act === 1 && star ? star.line : bare ? LINES.overBare : LINES.over}
      </Headline>

      <div className="c-is-for-sofa-hall" data-back={act === 1 && star ? "" : undefined}>
        {wall.map((h, i) => (
          <div key={i}>
            {h.photos.map((photo, k) => {
              const s = spots[i][k];
              return (
                <div key={k} className="c-is-for-sofa-slot" style={{ transform: place(s.x, s.y) }}>
                  <div className="absolute" style={{ fontSize: `${plan.frame / 16}rem`, left: "-0.5em", width: "1em", transformOrigin: k % 2 ? "94% 3%" : "6% 3%", transform: h.crooked[k] ? `rotate(${lean(i, k)}deg)` : undefined }}>
                    <Frame photo={photo} code={table.code} />
                  </div>
                </div>
              );
            })}
            <span className="c-is-for-sofa-word" style={{ transform: `${place(plan.spots[i].x, plan.spots[i].y + tall(plan.frame) + 8)} translateX(-50%)` }}>
              {h.word}
            </span>
          </div>
        ))}
      </div>

      {star && (
        <div ref={front} className="c-is-for-sofa-slot" style={{ zIndex: 25, visibility: "hidden" }}>
          <div className="absolute" style={{ fontSize: `${BIG / 16}rem`, left: "-0.5em", width: "1em" }}>
            <Frame photo={wall[star.hung].photos[star.slot]} code={table.code} />
          </div>
        </div>
      )}

      {here.map(({ id, avatar }, i) => {
        const to = placeOf(id);
        const won = winners.includes(id);
        return (
          <Walker key={id} table={table} to={to} from={outside(to)} z={won ? 34 : 30}>
            {won ? (
              <Puppet index={avatar} mood="win" l="hip" r={glass} armsBehind={false} still={calm} shadow className={cx("c-is-for-sofa-puppet", !calm && "c-is-for-sofa-cheers")}>
                <Glass />
              </Puppet>
            ) : (
              <Guest index={avatar} mood="think" flip={id !== admirer && !bare && i % 2 === 0} still={calm} />
            )}
          </Walker>
        );
      })}
    </div>
  );
}

/** The way a misread photo was left hanging. */
const lean = (i: number, k: number) => (k % 2 ? -1 : 1) * (6 + ((i + k) % 3) * 1.6);
