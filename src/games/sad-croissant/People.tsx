"use client";

/** Everybody who is playing, standing about in the museum with their phone to their chest. */

import type { ReactNode } from "react";
import { FaceArt, Glove, Hose, Leg, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { Character, ems, type Mood } from "@/hub/kit";
import { shortName } from "@/party/rules";
import { FIGURE, W, type Spot } from "./stage";
import { BlueHat } from "./world";

export interface Standing {
  id: PlayerId;
  spot: Spot;
  z: number;
  mood: Mood;
  /** Looks to the left instead of to the right. */
  flip?: boolean;
  /** Leans over, in degrees. */
  lean?: number;
  /** "chest": holding a phone where nobody can see it. "bench": sitting, and wearing the hat. */
  pose?: "chest" | "bench";
  /** Their name: the middle of its top edge, and the room there is. */
  tag?: { x: number; y: number; w: number };
  /** After the name. */
  score?: ReactNode;
  /** Roughly how wide that is, in letters. */
  scoreWidth?: number;
  /** It is what they have just won: with a plus, and in the green of the board. */
  gain?: boolean;
  /** Something hung around their neck or held up, drawn in scene units around their feet. */
  extra?: ReactNode;
}

/** Holds their phone to their chest with both hands. Whatever is on it is nobody's business. */
function Chest({ index, mood }: { index: number; mood: Mood }) {
  const m = memberOf(index);
  const chin = m.face.y + 40 * m.face.s;
  const y = Math.min(184, Math.max(chin + 24, m.arms.y + 12));
  const x = m.face.x;
  return (
    <svg viewBox="0 0 200 228" aria-hidden className="sad-figure" style={{ transform: "translateY(2.6%)" }}>
      <ellipse cx="100" cy="226" rx="54" ry="8" fill={INK} opacity="0.3" />
      <g className="cast-breathe" style={{ transformOrigin: "100px 222px", animationDelay: `${-((index * 0.37) % 2.4).toFixed(2)}s` }}>
        {m.legs && (
          <>
            <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
            <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
          </>
        )}
        {m.body}
        <FaceArt member={m} mood={mood} lively />
        {m.over}
        <g transform={`rotate(-5 ${x} ${y})`}>
          <rect x={x - 23} y={y - 31} width="46" height="62" rx="8" fill="#3a3164" stroke={INK} strokeWidth="5" />
          <circle cx={x + 11} cy={y - 19} r="5" fill="#8f84c4" stroke={INK} strokeWidth="3" />
        </g>
        <Hose colour={m.limb} d={`M${m.arms.l + 4} ${m.arms.y}Q${m.arms.l - 20} ${y + 22} ${x - 22} ${y + 13}`} />
        <Hose colour={m.limb} d={`M${m.arms.r - 4} ${m.arms.y}Q${m.arms.r + 20} ${y + 16} ${x + 22} ${y + 3}`} />
        <Glove x={x - 18} y={y + 12} turn={74} />
        <Glove x={x + 18} y={y + 2} turn={-74} flip />
      </g>
    </svg>
  );
}

/** On the bench, feet off the floor. */
function Seated({ index, mood }: { index: number; mood: Mood }) {
  const m = memberOf(index);
  const hips = m.legs?.y ?? 178;
  return (
    <svg viewBox="0 0 200 228" aria-hidden className="sad-figure" style={{ transform: "translateY(2.6%)" }}>
      <g className="cast-breathe" style={{ transformOrigin: "100px 190px" }}>
        <Hose colour={m.limb} d={`M${m.arms.l + 4} ${m.arms.y}Q${m.arms.l - 34} ${m.arms.y + 20} ${m.arms.l - 18} ${hips + 6}`} />
        <Hose colour={m.limb} d={`M${m.arms.r - 4} ${m.arms.y}Q${m.arms.r + 34} ${m.arms.y + 20} ${m.arms.r + 18} ${hips + 6}`} />
        <Glove x={m.arms.l - 18} y={hips + 8} turn={170} flip />
        <Glove x={m.arms.r + 18} y={hips + 8} turn={-170} />
        {m.body}
        <FaceArt member={m} mood={mood} lively />
        {m.over}
        <g transform={`translate(${m.crown.x} ${m.crown.y})`}>
          <BlueHat />
        </g>
      </g>
      {m.legs && (
        <g className="sad-dangle">
          <Leg x={m.legs.l - 6} y={hips + 2} side={-1} m={m} />
          <Leg x={m.legs.r + 6} y={hips + 2} side={1} m={m} />
        </g>
      )}
    </svg>
  );
}

/** With less room than this, points go below the name. */
export const NARROW = 140;

interface Label {
  text: string;
  narrow: boolean;
  /** In rem. */
  type: number;
  w: number;
}

/**
 * The names, each in the room it has. Where there isn't enough, one word of it
 * is left, then it borrows from a short name beside it, and then it gets smaller.
 */
function labels(table: TableView, all: readonly Standing[], size: number): Map<PlayerId, Label> {
  const names = table.seats.map((s) => s.name);
  const list = all.flatMap(({ id, tag, scoreWidth = 0 }) => {
    if (!tag) return [];
    const narrow = tag.w < NARROW;
    const beside = narrow ? 0.55 : 0.95 + (scoreWidth ? scoreWidth * 0.62 + 0.4 : 0);
    const letters = (text: string) => ems(text) * 1.07 + beside;
    const { name } = table.who(id);
    const text = tag.w / 16 >= 1.38 * letters(name) ? name : shortName(name, names);
    return [{ id, tag, text, narrow, letters: letters(text), wish: 16 * size * letters(text) }];
  });
  return new Map(
    list.map(({ id, tag, text, narrow, letters, wish }) => {
      const spare = list.filter((o) => o.id !== id && Math.abs(o.tag.y - tag.y) < 40).map((o) => 2 * (Math.abs(o.tag.x - tag.x) - Math.min(o.wish, o.tag.w) / 2 - 5));
      const w = Math.max(tag.w, Math.min(wish, 2 * tag.x + 16, 2 * (W - tag.x) + 16, ...spare));
      return [id, { text, narrow, w, type: Math.max(1.08, Math.min(size, w / 16 / letters)) }];
    }),
  );
}

/** They walk to a new place by themselves. In calm mode they are simply there. */
export function People({ table, all, tagSize = 1.6 }: { table: TableView; all: readonly Standing[]; tagSize?: number }) {
  const names = labels(table, all, tagSize);
  return all.map((p) => {
    const { avatar } = table.who(p.id);
    const label = names.get(p.id);
    return (
      <div key={p.id} className="contents">
        <div className="party-at sad-glide" style={{ zIndex: p.z, transform: `translate(${p.spot.x / 16}rem, ${p.spot.y / 16}rem)` }}>
          <div className="sad-glide" style={{ transform: `scale(${p.spot.k}) rotate(${p.lean ?? 0}deg)` }}>
            <div className="sad-person" style={{ fontSize: `${FIGURE / 16}rem` }}>
              <div style={{ transform: p.flip ? "scaleX(-1)" : undefined }}>
                {p.pose === "chest" ? <Chest index={avatar} mood={p.mood} /> : p.pose === "bench" ? <Seated index={avatar} mood={p.mood} /> : <Character key={p.mood === "win" || p.mood === "shock" ? p.mood : "calm"} index={avatar} mood={p.mood} style={{ display: "block" }} />}
              </div>
            </div>
          </div>
          {p.extra}
        </div>
        {p.tag && label && (
          <div className="party-at sad-glide" style={{ zIndex: p.z + 1, transform: `translate(${p.tag.x / 16}rem, ${p.tag.y / 16}rem)` }}>
            <div className="sad-tag-at">
              <span className="sad-tag" data-narrow={label.narrow ? "" : undefined} style={{ fontSize: `${label.type.toFixed(2)}rem`, maxWidth: `${label.w / 16}rem` }}>
                <span>{label.text}</span>
                {p.score !== undefined && (
                  <b data-gain={p.gain ? "" : undefined}>
                    {p.gain && "+"}
                    {p.score}
                  </b>
                )}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  });
}
