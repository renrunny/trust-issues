"use client";

/** The last picture, which stays for a while: everything of the evening on one wall, then its best photo in front of it, and whoever won beside that with a glass. */

import { useMemo, useRef, useState } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { easeInOut, fx, lerp, place, Puppet, ramp, useFrames, type Arm } from "@/party";
import { LINES } from "./lines";
import { Guest, Walker } from "./people";
import type { View } from "./rules";
import { crowdAt, exhibition, outside, tall, type Place } from "./stage";
import { Headline } from "./words";
import { Bare, Frame } from "./world";

/** Everybody gets a look at the whole wall. After this many seconds the photo of the evening comes forward. */
const COMES = 4;
/** Where it stays, and how wide it is there. */
const FRONT = { x: 608, y: 66, w: 260 } as const;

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

  const [front, setFront] = useState(false);
  const [settled, setSettled] = useState(false);
  const began = useRef(0);
  const best = useRef<HTMLDivElement>(null);
  useFrames(
    table,
    () => {
      began.current ||= performance.now() / 1000;
      const t = performance.now() / 1000 - began.current;
      if (!star || t < COMES) return;
      if (!front) {
        setFront(true);
        fx.whoosh(0, 0.5, 0.16);
      }
      if (!best.current) return;
      const from = spots[star.hung][star.slot];
      const k = calm ? 1 : easeInOut(ramp(t, COMES, COMES + 0.8));
      const crooked = wall[star.hung].crooked[star.slot] ? lean(star.hung, star.slot) : 0;
      best.current.style.transform = place(lerp(from.x, FRONT.x, k), lerp(from.y, FRONT.y, k), `scale(${lerp(plan.frame / FRONT.w, 1, k).toFixed(4)}) rotate(${(crooked * (1 - k * 0.5)).toFixed(2)}deg)`);
      best.current.style.opacity = String(calm ? ramp(t, COMES, COMES + 0.5) : 1);
      if (k === 1 && t > COMES + 1) setSettled(true);
    },
    !settled,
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
  const crowd = crowdAt(winners.length, rest.length);
  const placeOf = (id: string): Place => {
    if (bare) {
      const i = here.findIndex((s) => s.id === id);
      const pitch = Math.min(130, 900 / here.length);
      return { x: 1080 - i * pitch, y: 536 - (i % 2) * 14, size: Math.min(150, pitch * 1.25) };
    }
    if (id === admirer) return { x: 1108, y: 530, size: 128 };
    return winners.includes(id) ? crowd.winners[winners.indexOf(id)] : crowd.rest[rest.indexOf(id)];
  };

  return (
    <div className="party-scene">
      <Headline key={front ? "star" : "over"} calm={calm}>
        {front && star ? star.line : bare ? LINES.overBare : LINES.over}
      </Headline>

      <div className="c-is-for-sofa-hall" data-back={front ? "" : undefined}>
        {wall.map((h, i) => (
          <div key={i}>
            {h.photos.map((photo, k) => {
              const s = spots[i][k];
              /** It has come forward, so it isn't here any more. */
              const taken = front && star?.hung === i && star.slot === k;
              return (
                <div key={k} className="c-is-for-sofa-slot" style={{ transform: place(s.x, s.y) }}>
                  <div className="absolute" style={{ fontSize: `${plan.frame / 16}rem`, left: "-0.5em", width: "1em", transformOrigin: k % 2 ? "94% 3%" : "6% 3%", transform: h.crooked[k] && !taken ? `rotate(${lean(i, k)}deg)` : undefined }}>
                    {taken ? <Bare /> : <Frame photo={photo} code={table.code} />}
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
        <div ref={best} className="c-is-for-sofa-slot" style={{ zIndex: 25, opacity: 0 }}>
          <div className="absolute" style={{ fontSize: `${FRONT.w / 16}rem`, left: "-0.5em", width: "1em" }}>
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
