"use client";

/** The end of the evening: what is left of the tower is carried to the sideboard, and everybody hears something true about somebody. */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TvProps } from "@/hub/contract";
import { memberOf } from "@/hub/kit";
import { fx, lerp, Line, ramp, shoulder, useMusic } from "@/party";
import { DOWN, showing } from "./acting";
import { offBy, remarkLine, TEAMS } from "./lines";
import { Somebody, type ArmLook, type Look } from "./people";
import { Check, Drawing, PlaceCard, Prop, Put } from "./pieces";
import { Tower } from "./plates";
import type { View } from "./rules";
import { move, useRoom } from "./scene";
import { applauded, fork, landed } from "./sounds";
import { handsTop, onStage, thickness, W, WAIST, type Spot } from "./stage";
import { Cloth, Floor, PaperPlate, Sideboard, Step } from "./world";

/** Seconds: the light comes on in another part of the room, then across it, down on the sideboard, and then the talking. */
const LIGHT = 0.3;
const WALK = 3.6;
const SET = 1.1;
const TALK = 5;
/** Everybody sits there with a paper plate, and nobody says anything for a while. */
const HUSH = 3;

const TEN = showing(10, null);
const cheer: Look = { mood: "win", ...TEN, jump: true };
const applause: Look = { mood: "happy", ...TEN, jazz: true };
const paper: ArmLook = { pose: "serve", n: 5 };
const five: ArmLook = { pose: "up", n: 5 };

export function Finale({ view, table }: TvProps<View>) {
  const { calm } = table;
  const teams = view.sides.length > 1;
  const standing = view.sides[0].plates > 0;
  const carried = !teams && standing;
  const start = teams ? 1.6 : carried ? LIGHT + WALK + SET + 1.6 : HUSH;
  const remarks = view.end?.remarks ?? [];

  /* What is being said: nothing yet, then one after the other, over and over. */
  const [turn, setTurn] = useState(0);
  const many = remarks.length;
  useEffect(() => {
    let timer = setTimeout(function next() {
      setTurn((n) => n + 1);
      if (many > 1) timer = setTimeout(next, TALK * 1000);
    }, start * 1000);
    return () => clearTimeout(timer);
  }, [many, start]);
  const remark = turn > 0 && many ? remarks[(turn - 1) % many] : null;
  useMusic(table, turn > 0 ? "night" : null);
  useEffect(() => {
    if (!carried) (teams ? applauded : fork)();
  }, [carried, teams]);

  const room = useRoom(view);
  /** Whoever is being talked about waves. */
  const waving = (id: PlayerId) => !!remark?.who.includes(id);
  const wave: Look = { mood: "happy", l: DOWN, r: five, jazz: true };
  /** The winners hold theirs up: whoever stands in front, nearest the middle. For a real tie both towers stay where they are. */
  const holder = useMemo(() => {
    const side = room.spots.filter((s) => s.side === view.end?.winner);
    const middle = side.reduce((n, s) => n + s.x, 0) / side.length;
    return teams ? [...side].sort((a, b) => Number(a.back) - Number(b.back) || Math.abs(a.x - middle) - Math.abs(b.x - middle))[0] : undefined;
  }, [room, teams, view.end?.winner]);

  return (
    <div className="forty-scene" data-calm={calm ? "" : undefined}>
      {carried ? (
        <Carried view={view} table={table} waving={waving} talking={remark !== null} />
      ) : (
        <>
          {room.steps.length > 0 && (
            <Drawing z={9}>
              {room.steps.map((s) => (
                <Step key={s.x} {...s} />
              ))}
            </Drawing>
          )}
          {room.spots.map((s) => {
            const { avatar } = table.who(s.id);
            const won = teams && (view.end?.winner === null || view.end?.winner === s.side);
            const at = room.spots.find((x) => waving(x.id));
            // Nothing left to eat from. They never let go of these.
            const look: Look = teams
              ? waving(s.id) && s !== holder ? wave : won ? cheer : applause
              : waving(s.id) ? { ...wave, l: paper } : { mood: at ? "happy" : "deadpan", face: at && at.x < s.x ? -1 : 1, l: paper, r: DOWN };
            return (
              <Put key={s.id} x={s.x} y={s.y} z={s.back ? 8 : 12}>
                <div className="forty-person" style={{ fontSize: `${(200 * s.k) / 16}rem` }}>
                  <Somebody index={avatar} look={look} calm={calm}>
                    {look.l === paper && <PaperPlate />}
                  </Somebody>
                </div>
              </Put>
            );
          })}
          <Drawing z={20}>
            <Cloth />
          </Drawing>
          {room.spots.map((s) => (
            <PlaceCard key={s.id} table={table} spot={s} mark={null} hot={waving(s.id)} />
          ))}
          {teams &&
            room.towers.map((t, k) => {
              const by = holder?.side === k ? holder : null;
              const top = by ? handsTop(by) + 10 * by.k : t.y;
              return (
                <Put key={k} x={by ? by.x : t.x} y={top} z={by ? 14 : 22}>
                  <div className={by && !calm ? "forty-hoist" : undefined}>
                    <div style={{ transform: `scale(${by ? Math.min(t.k, (top - 80) / Math.max(40, view.sides[k].plates * thickness(view.sides[k].plates))) : t.k})` }}>
                      <Tower plates={view.sides[k].plates} patched={view.sides[k].patched} />
                    </div>
                  </div>
                </Put>
              );
            })}
        </>
      )}
      <div className="forty-top">
        {remark && (
          <Line key={turn} size={2.3} className={calm ? undefined : "forty-verdict"}>
            {remarkLine(remark, (id) => table.who(id).name)}
          </Line>
        )}
      </div>
      <Evening past={view.past} teams={teams} light={carried} />
    </div>
  );
}

/** Eight small tags. People will point at them. */
function Evening({ past, teams, light }: { past: View["past"]; teams: boolean; light: boolean }) {
  return (
    <div className="forty-evening" data-two={teams ? "" : undefined} data-light={light ? "" : undefined}>
      {(teams ? [0, 1] : [0]).map((k) => (
        <p key={k}>
          <span>{offBy(teams ? TEAMS[k] : null)}</span>
          {past.map((sides, i) => {
            const off = sides[k] ?? null;
            return (
              <b key={i} className="forty-display" data-hit={off === 0 ? "" : undefined}>
                {off === null ? "–" : off === 0 ? <Check /> : Math.abs(off)}
              </b>
            );
          })}
        </p>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* To the sideboard, very slowly, all hands on it                      */
/* ------------------------------------------------------------------ */

const FEET = 540;
const SHELF = { x: W / 2, y: 330 } as const;
/** How high they carry it. */
const HIGH = 240;

function Carried({ view, table, waving, talking }: TvProps<View> & { waving: (id: PlayerId) => boolean; talking: boolean }) {
  const { calm } = table;
  const { ids, plates, patched } = view.sides[0];
  const seated = ids.join(" ");
  const spots = useMemo(() => {
    const all = seated.split(" ");
    const slot = Math.min(250, 900 / all.length);
    const k = Math.min(1.26, slot / 158);
    const left = Math.ceil(all.length / 2);
    const gap = 268;
    // The sideboard stands in the middle, and so there are as many steps to it from either side.
    return all.map((id, i): Spot => {
      const x = i < left ? W / 2 - gap / 2 - (left - i - 0.5) * slot : W / 2 + gap / 2 + (i - left + 0.5) * slot;
      return { id, side: 0, x, y: FEET - (222 - WAIST) * k, k, back: false, card: { x, y: FEET + 28, w: Math.min(slot - 4, 230) } };
    });
  }, [seated]);
  const [done, setDone] = useState(calm);
  const group = useRef<HTMLDivElement>(null);
  const tower = useRef<HTMLDivElement>(null);
  const arms = useRef<SVGSVGElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  // News from the server mustn't send them back to the start.
  const latest = useRef(table);
  useEffect(() => {
    latest.current = table;
  });

  // They have just been sitting at the table. An animation, because calm mode has it too.
  useLayoutEffect(() => {
    curtain.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "ease-out" });
  }, []);

  // The first picture has to be there before anybody sees it, with the tower in their hands.
  useLayoutEffect(() => {
    const put = (x: number, y: number, tilt: number) => {
      if (tower.current) tower.current.style.transform = move(x, y, ` rotate(${tilt.toFixed(2)}deg)`);
    };
    if (calm) return put(SHELF.x, SHELF.y, 0);
    let steps = 0;
    const draw = (t: number) => {
      const u = ramp(t, 0.2, WALK);
      const go = u < 1 ? u + Math.sin(u * Math.PI * 2 * 7) / (Math.PI * 2 * 7) : 1;
      const off = lerp(-430, 0, go);
      // Seven small steps. The tower leans a little later than the people do.
      const step = Math.floor(u * 7);
      if (step > steps && u < 1) fx.creak(0, 0.25, 0.05);
      steps = step;
      const bob = u < 1 ? Math.abs(Math.sin(u * Math.PI * 7)) * 7 : 0;
      if (group.current) group.current.style.transform = move(off, -bob);
      const down = ramp(t, WALK + 0.25, WALK + SET);
      const x = SHELF.x + off;
      const y = lerp(HIGH - bob * 0.6, SHELF.y, down * down);
      const tilt = u < 1 ? Math.sin(u * Math.PI * 7 - 0.9) * 3.2 : 3 * Math.exp(-4 * (t - WALK)) * Math.sin((t - WALK) * 9);
      put(x, y, tilt);
      [...(arms.current?.children ?? [])].forEach((g, i) => {
        const s = spots[i];
        const inner = s.x < SHELF.x ? 1 : -1;
        const from = onStage(s, shoulder(latest.current.who(s.id).avatar, inner > 0 ? "r" : "l"));
        // Whoever stands closest has the edge, the others have what is left.
        const near = spots.filter((o) => o.x < SHELF.x === s.x < SHELF.x && Math.abs(o.x - SHELF.x) < Math.abs(s.x - SHELF.x)).length;
        const hx = x - inner * (58 - near * 34);
        const hy = y + 15;
        // Over the heads of whoever stands in between.
        const [bend, arrive] = near ? [Math.min(hy, FEET - 200 * s.k) - 70 - near * 26, -8] : [hy + 60, 12];
        const d = `M${(from.x + off).toFixed(1)} ${(from.y - bob).toFixed(1)}C${(from.x + off + inner * 30).toFixed(1)} ${bend.toFixed(1)} ${(hx - inner * (near ? 80 : 46)).toFixed(1)} ${bend.toFixed(1)} ${hx.toFixed(1)} ${(hy + arrive).toFixed(1)}`;
        g.children[0].setAttribute("d", d);
        g.children[1].setAttribute("d", d);
        g.children[2].setAttribute("transform", `translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${inner * 14})`);
      });
    };
    draw(0);
    const since = performance.now() + LIGHT * 1000;
    let frame = 0;
    const loop = () => {
      const t = Math.max(0, (performance.now() - since) / 1000);
      draw(t);
      if (t < WALK + SET) frame = requestAnimationFrame(loop);
      else {
        landed();
        setDone(true);
      }
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [calm, spots]);

  const star = spots.find((s) => waving(s.id));
  return (
    <>
      <Drawing z={4}>
        <Floor y={FEET - 26} />
      </Drawing>
      <Put x={SHELF.x} y={SHELF.y} z={5}>
        <Prop>
          <Sideboard floor={FEET + 12 - SHELF.y} />
        </Prop>
      </Put>
      <Put ref={tower} x={SHELF.x - 430} y={HIGH} z={done ? 6 : 16}>
        <Tower plates={plates} patched={patched} />
      </Put>
      <div ref={group} className="forty-group" style={calm ? undefined : { transform: move(-430, 0) }}>
        {spots.map((s) => {
          const left = s.x < SHELF.x;
          const free: ArmLook = { pose: "hang", n: 5 };
          // The arm that carries is drawn over the tower, further down.
          const busy: ArmLook = { pose: "none", n: 5 };
          const look: Look = !done
            ? { mood: "think", face: left ? 1 : -1, l: left ? free : busy, r: left ? busy : free }
            : waving(s.id)
              ? { mood: "happy", l: free, r: five, jazz: true }
              : talking
                ? { mood: "happy", face: star && star.x < s.x ? -1 : 1, l: free, r: free }
                : cheer;
          return (
            <Put key={s.id} x={s.x} y={s.y} z={12}>
              <div className="forty-person" style={{ fontSize: `${(200 * s.k) / 16}rem` } as CSSProperties}>
                <Somebody index={table.who(s.id).avatar} look={look} calm={calm} floor />
              </div>
            </Put>
          );
        })}
        {spots.map((s) => (
          <PlaceCard key={s.id} table={table} spot={s} mark={null} hot={waving(s.id)} />
        ))}
      </div>
      {!done && (
        <Drawing ref={arms} z={17}>
          {spots.map((s) => (
            <g key={s.id}>
              <path fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
              <path fill="none" stroke={memberOf(table.who(s.id).avatar).limb} strokeWidth="8" strokeLinecap="round" />
              <path d="M-19 8Q-22 -9 -8 -11H12Q22 -9 19 8Q14 19 0 19T-19 8z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            </g>
          ))}
        </Drawing>
      )}
      <div ref={curtain} className="forty-curtain" />
    </>
  );
}
