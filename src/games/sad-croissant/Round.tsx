"use client";

/** One round on the TV: cloths off, talking, hands off, and then the pictures come down one by one. */

import { useEffect, useRef, useState } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { ems, type Mood } from "@/hub/kit";
import { CountUp, fx, Line, ramp, tuba, useFrames, useMusic, useT } from "@/party";
import { present } from "@/party/rules";
import { revealTimes } from "./engine";
import { Gallery } from "./Gallery";
import { NARROW, People, type Standing } from "./People";
import type { View } from "./rules";
import { move, put, useMoments, type Moment } from "./scene";
import { answerAt, apart, CLOSE_UP, drop, FEW, heldDrop, hoist, landing, LATE, row, type Spot } from "./stage";
import { dealLine, huntLine, onPhones, unlike, verdictLine } from "./told";
import { Brass, Cloth, Landing, LitPhone, Picture, type Light } from "./world";

/** Somebody who hasn't tapped anything gets looked at after this many seconds alone. */
const STARE_AFTER = 5;

/** What people do while they talk. Neighbours are never at the same one. */
const CHATTER: readonly { mood: Mood; pose?: "chest" }[] = [
  { mood: "think", pose: "chest" },
  { mood: "idle", pose: "chest" },
  { mood: "point" },
  { mood: "sly", pose: "chest" },
  { mood: "deadpan", pose: "chest" },
  { mood: "happy", pose: "chest" },
];

/** The first time there are two things to say, one after the other. */
const STARTS_AT = 5;

/** "Christopher?" The shock on their face lasts this long. Then they know. */
const SHOCK_SECONDS = 1.5;

/** When each cloth comes off. The first time, the box is still in front of them. */
const clothAt = (i: number, first: boolean) => (first ? 2.3 : 0.4) + i * 0.16;

export function Round({ view, table }: { view: View; table: TableView }) {
  const { phase, reveal, round } = view;
  const { calm } = table;
  const nameOf = (id: PlayerId) => table.who(id).name;

  /* ---- who is here, always in the same place ---- */
  const here = present(table.seats);
  /** In the order in which they come down. Only that says who comes last, never their place in the row. */
  const frames = reveal?.frames ?? [];
  const turn = new Map(frames.map((f, i) => [f.id, i]));
  const ids = table.seats.filter((s) => !s.gone || turn.has(s.id)).map((s) => s.id);
  const n = ids.length;
  const crowd = n > FEW;
  const times = reveal ? revealTimes({ frames: frames.length, all: reveal.all, odd: reveal.odd !== null }) : null;
  const last = frames.length - 1;
  /** The last picture is held back on its cord, every time: if it only were when it is a different one, the cord would tell. */
  const held = last > 0;
  const differs = held && frames[last].blob !== frames[0].blob;

  /* ---- what happens when ---- */
  const total = (table.clock?.total ?? 0) / 1000;
  const moments: Moment[] = [];
  if (phase === "deal") for (let i = 0; i < n; i++) moments.push({ at: clothAt(i, round === 1), name: `cloth:${i}` });
  if (phase === "deal" && round === 1) moments.push({ at: STARTS_AT, name: "starts" });
  if (phase === "hunt") moments.push({ at: -view.base, name: "start" }, { at: 5 - view.base, name: "hushed" });
  if (phase === "lock") moments.push({ at: 0, name: "off" }, { at: 0.3, name: "hoist" });
  if (times && reveal) {
    times.drops.forEach((at, i) => {
      if (i === last && held) moments.push({ at: at - 0.5, name: "held" }, { at: at + LATE, name: `drop:${i}` });
      else moments.push({ at: at - 0.36, name: "cord" }, { at, name: `drop:${i}` });
    });
    if (reveal.odd) moments.push({ at: times.drops[last] + LATE + 0.12, name: "gasp" }, { at: times.drops[last] + 0.5, name: "odd" }, { at: times.drops[last] + 0.5 + SHOCK_SECONDS, name: "resigned" });
    moments.push({ at: times.verdict, name: "verdict" }, { at: times.points, name: "points" });
    if (!reveal.all) moments.push({ at: times.verdict + 0.42, name: "answer" }, { at: times.verdict + 0.95, name: "phones" });
  }
  const past = useMoments(table, moments, `${phase}:${round}`, (what) => {
    const [name] = what.split(":");
    if (name === "cloth") {
      fx.whoosh(0, 0.3, 0.12);
      fx.pop(0.12, 0.12);
    } else if (name === "start") fx.knock(0, 0.25);
    else if (name === "off") fx.drum(0, 0.6);
    else if (name === "hoist") fx.whoosh(0, 0.5, 0.18);
    else if (name === "cord") fx.creak(0, 0.3, 0.05);
    else if (name === "held") fx.creak(0, 0.42, 0.11);
    else if (name === "drop") fx.thud(0, 0.45);
    else if (name === "gasp") fx.boing(0.1, 0.26);
    else if (name === "verdict" && reveal!.all) {
      fx.knock(0, 0.5);
      fx.ding(0.12, 0.34);
    } else if (name === "answer") {
      fx.thud(0, 0.4);
      tuba(38, 0.1, 0.4);
    } else if (name === "points" && reveal!.right.some((id) => reveal!.points[id] > 0)) fx.coins(0, reveal!.all ? 4 : 2);
  });
  const revealed = phase === "reveal" && past("verdict");
  const match = revealed && !!reveal?.all;
  const miss = revealed && !reveal?.all;
  const asking = phase === "reveal" && past("odd") && !revealed;
  const paid = phase === "reveal" && past("points");

  /* ---- the hunt: who the others are waiting for ---- */
  const missing = phase === "hunt" && !view.settling ? table.seats.filter((s) => s.waiting && s.connected && !s.gone).map((s) => s.id) : [];
  const alone = missing.length === 1 && view.in.length > 1 ? missing[0] : null;
  const [stared, setStared] = useState<PlayerId | null>(null);
  useEffect(() => {
    if (!alone) return;
    const timer = setTimeout(() => setStared(alone), STARE_AFTER * 1000);
    return () => clearTimeout(timer);
  }, [alone]);
  const stare = alone !== null && stared === alone ? alone : null;
  const chatter = Math.round(useT(table, 0.42, phase === "hunt" && !calm) * 0.42);

  const inNow = view.in.length;
  const heard = useRef(inNow);
  useEffect(() => {
    if (phase === "hunt" && inNow > heard.current) fx.pop(0, 0.14);
    heard.current = inNow;
  }, [phase, inNow]);

  const rushing = useT(table, 1, phase === "hunt" && !view.settling) > total - 6 && phase === "hunt" && !view.settling && total > 6;
  useMusic(table, phase === "deal" || phase === "hunt" ? "tiptoe" : null, rushing ? "tense" : phase === "hunt" ? "soft" : "easy");

  /* ---- places ---- */
  const roomy = view.cast.length === 0;
  const places = miss ? apart(n, roomy) : row(n, roomy);
  const answerSpot = answerAt(roomy);
  /** In the lower of two rows: in front, but their pictures hang behind those above. */
  const below = (i: number) => crowd && places[i].who.y > landing(roomy);
  const at = new Map(ids.map((id, i) => [id, i]));

  /* ---- pictures on their cords ---- */
  const cords = useRef<Record<string, HTMLDivElement | null>>({});
  const cloths = useRef<Record<string, HTMLDivElement | null>>({});
  const knock = useRef<Record<string, HTMLDivElement | null>>({});
  const order = reveal ? frames.map((f) => f.id) : ids;
  const verdict = times?.verdict ?? 0;
  const drops = times?.drops ?? [];
  const all = !!reveal?.all;
  const draw = (t: number) => {
    order.forEach((id, i) => {
      const late = held && i === last;
      const cord = cords.current[id];
      if (phase === "deal" || phase === "hunt") {
        put(cord, "transform", move(0, 0));
        put(cord, "opacity", "1");
      } else if (phase === "lock") {
        if (calm) put(cord, "opacity", String(1 - ramp(t, 0.3, 0.6)));
        else put(cord, "transform", move(0, -hoist(t)));
      } else if (calm) {
        put(cord, "transform", move(0, 0));
        // The one that is held back is a shadow first here, too.
        const from = drops[i] - (late ? 0.5 : 0.1);
        put(cord, "opacity", String(ramp(t, from, from + 0.3)));
      } else {
        const h = late ? heldDrop(t, drops[i]) : drop(t, drops[i], i % 2 ? -2.4 : 2.4);
        put(cord, "transform", move(0, -h.up, ` rotate(${h.turn.toFixed(2)}deg)`));
        put(cord, "opacity", "1");
      }
      // All of them against the wall, once.
      const k = all && phase === "reveal" && !calm ? t - verdict : -1;
      put(knock.current[id], "transform", k > 0 && k < 0.9 ? `scale(${(1 + 0.09 * Math.sin(k * 16) * Math.exp(-5 * k)).toFixed(3)}) rotate(${(3 * Math.sin(k * 21 + i) * Math.exp(-5 * k)).toFixed(2)}deg)` : "none");

      const cloth = cloths.current[id];
      const off = phase === "deal" ? ramp(t, clothAt(i, round === 1), clothAt(i, round === 1) + 0.42) : 1;
      put(cloth, "visibility", off < 1 ? "visible" : "hidden");
      if (calm) put(cloth, "opacity", String(1 - off));
      else {
        put(cloth, "transform", `translateY(${(off * off * 24).toFixed(2)}rem) rotate(${(off * (i % 2 ? 16 : -16)).toFixed(1)}deg) scale(${(1 - 0.25 * off).toFixed(3)},${(1 - 0.5 * off).toFixed(3)})`);
        put(cloth, "opacity", String(Math.min(1, 2.4 * (1 - off))));
      }
    });
  };
  useFrames(table, draw);

  /** The answer has its own cord. */
  const answer = useRef<HTMLDivElement>(null);
  useFrames(
    table,
    (t) => {
      const h = drop(t, verdict + 0.42, 1.6);
      put(answer.current, "transform", calm ? "none" : move(0, -h.up * 1.2, ` rotate(${h.turn.toFixed(2)}deg)`));
      put(answer.current, "opacity", calm ? String(ramp(t, verdict, verdict + 0.4)) : "1");
    },
    miss,
  );

  /** While they talk, a lamp means one thing: this one has tapped. */
  const lightOf = (id: PlayerId): Light => {
    if (phase === "hunt") return view.in.includes(id) ? "warm" : "off";
    if (!reveal || (asking && id !== reveal.odd)) return "off";
    if (match) return "mint";
    if (!past(`drop:${turn.get(id)}`)) return "off";
    return miss ? (reveal.right.includes(id) ? "mint" : "coral") : "warm";
  };

  /* ---- faces ---- */
  const standing = ids.map((id, i): Standing => {
    const s = table.who(id);
    const p = places[i];
    const before = view.scores[id] ?? 0;
    const after = before + (reveal?.points[id] ?? 0);
    const base = {
      id,
      spot: p.who,
      z: below(i) ? 34 : 30,
      tag: p.tag,
      // The points go from the wall into the name, where everybody can see them arrive.
      ...(miss && p.tag.w < NARROW ? {} : { score: paid ? <CountUp from={before} to={after} after={0.5} seconds={0.7} calm={calm} /> : before, scoreWidth: String(after).length }),
    } as const;
    const mood = ((): Partial<Standing> & { mood: Mood } => {
      if (!s.connected) return { mood: "asleep" };
      const opener = id === view.opener;
      const forward: Spot = { ...p.who, y: p.who.y + (crowd ? 0 : 5), k: p.who.k * 1.08 };
      if (phase === "deal") return opener ? { mood: "wave", spot: forward } : { mood: "think", pose: "chest" };
      if (phase === "hunt") {
        if (view.in.includes(id)) return stare ? { mood: i % 2 ? "deadpan" : "point", flip: (at.get(stare) ?? 0) < i, lean: (at.get(stare) ?? 0) < i ? -5 : 5 } : { mood: "happy" };
        if (id === stare) return { mood: "shock" };
        if (view.quiet.includes(id)) return { mood: "deadpan", pose: "chest" };
        if (opener && !past("hushed")) return { mood: "wave", spot: forward };
        const c = CHATTER[(i + chatter) % CHATTER.length];
        return { ...c, flip: c.mood === "point" && i >= n / 2 };
      }
      if (phase === "lock") return i === round % n ? { mood: "sly" } : { mood: "shock" };
      const mine = turn.get(id);
      if (!reveal || mine === undefined) return { mood: "deadpan" };
      const right = reveal.right.includes(id);
      if (match) return { mood: "win" };
      // Whoever missed it makes room for their phone, and where it was on it.
      if (miss) return right ? { mood: "happy" } : { mood: past("answer") ? "sad" : "shock", ...(crowd ? {} : { spot: { ...p.who, x: p.who.x - 42 * p.who.k } }) };
      if (asking && id === reveal.odd) return { mood: past("resigned") ? "deadpan" : "shock", spot: CLOSE_UP.who, z: 72, tag: undefined, score: undefined };
      // Nobody points unless there is somebody to point at.
      if (differs && past(`drop:${last}`)) return mine === last || !reveal.odd ? { mood: "shock" } : { mood: "point", flip: p.who.x > places[at.get(reveal.odd)!].who.x };
      if (past("held") && !past(`drop:${last}`)) return mine === last ? { mood: "deadpan" } : { mood: "shock" };
      const { blob } = frames[mine];
      return past(`drop:${mine}`) ? { mood: blob && blob === frames[0].blob && past("drop:1") ? "happy" : blob ? "idle" : "deadpan" } : { mood: "think" };
    })();
    const phone = miss && past("phones") && !crowd && turn.has(id) && !reveal!.right.includes(id);
    return {
      ...base,
      ...mood,
      extra: phone ? (
        <div className="sad-pop" style={{ transform: `translate(${(106 * p.who.k) / 16}rem, 0) scale(${1.47 * p.who.k})` }}>
          <LitPhone at={reveal!.where[id]} blob={reveal!.answer} />
        </div>
      ) : undefined,
    };
  });

  /* ---- words ---- */
  const dark = here.filter((id) => !view.in.includes(id) && !table.who(id).connected).map(nameOf);
  const accused = asking ? `${nameOf(reveal!.odd!)}?` : "";
  const line = phase === "deal" ? dealLine(view, past("starts"), nameOf) : phase === "hunt" ? huntLine(view, here, dark) : phase === "lock" ? "Hands off." : reveal && (match || (miss && past("answer"))) ? verdictLine(reveal, here, nameOf) : null;

  return (
    <>
      <div className="sad-dim" style={{ zIndex: 5, opacity: phase === "lock" ? 0.6 : phase === "reveal" ? (match ? 0 : miss ? 0.3 : 0.45) : 0 }} />
      {crowd && (
        <div className="party-at" style={{ zIndex: 3 }}>
          <Landing y={landing(roomy)} />
        </div>
      )}
      {ids.map((id, i) => {
        const f = reveal ? frames[turn.get(id) ?? -1] : null;
        if (reveal && !f) return null;
        const lit = asking && id === reveal?.odd;
        const p = lit ? CLOSE_UP.frame : places[i].frame;
        const won = paid ? (reveal!.points[id] ?? 0) : 0;
        const small = match && won > 0 && id === reveal!.finder ? (reveal!.known ? "first" : "names it") : null;
        // Why it wasn't this one. Five or six people leave room for a lookalike's difference only, a crowd for nothing.
        const wrong = miss && !crowd && past("answer") && f?.blob && f.blob !== reveal!.answer ? (unlike(f.blob, reveal!.answer) ?? (n <= 4 ? onPhones(f.on) : null)) : null;
        return (
          <div key={id} className="sad-shaft" style={{ zIndex: lit ? 70 : below(i) ? 18 : 20 }}>
            <div className="party-at sad-glide" style={{ transform: `translate(${p.x / 16}rem, 0)` }}>
              <div ref={(el) => void (cords.current[id] = el)} className="sad-cord">
                <div className="sad-glide" style={{ transform: `translate(0, ${p.y / 16}rem) scale(${p.k}) rotate(${phase === "reveal" ? 0 : [-1.6, 1.1, -0.7, 1.8, -1.2][i % 5]}deg)` }}>
                  <div ref={(el) => void (knock.current[id] = el)} className="sad-frame">
                    <Picture blob={f?.blob ?? null} light={lightOf(id)} cord={phase === "reveal"} bare={!!f && !f.blob} />
                    {won > 0 && (
                      <div className="sad-plate animate-pop" style={{ fontSize: `${Math.min(1.7, 1 / p.k)}rem` }}>
                        <span className="sad-brass" data-paid="">
                          {`+${won}`}
                          {small && <small>{small}</small>}
                        </span>
                      </div>
                    )}
                    {wrong && (
                      <div className="sad-plate animate-pop">
                        <Brass width={(places[i].tag.w - 2) / p.k} size={Math.min(2.55, 1.5 / p.k)} two>
                          {wrong}
                        </Brass>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {phase === "deal" && (
                <div style={{ transform: `translate(0, ${p.y / 16}rem) scale(${p.k})` }}>
                  <div ref={(el) => void (cloths.current[id] = el)} className="sad-frame">
                    <Cloth />
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
      {miss && (
        <div className="sad-shaft" style={{ zIndex: 26 }}>
          <div className="party-at" style={{ transform: `translate(${answerSpot.x / 16}rem, 0)` }}>
            <div ref={answer} className="sad-cord">
              <div style={{ transform: `translate(0, ${answerSpot.y / 16}rem)` }}>
                <div className="sad-frame" data-large="">
                  <Picture blob={reveal!.answer} light={past("answer") ? "warm" : "off"} cord />
                  {reveal!.known && past("phones") && (
                    <div className="sad-plate animate-pop">
                      <Brass width={310} size={2.1}>
                        {reveal!.known}
                      </Brass>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      <People table={table} all={standing} />
      <Gallery cast={view.cast} />

      <div className="sad-dim sad-black" style={{ zIndex: 60, opacity: asking ? 0.97 : 0 }} />
      {asking && (
        <p className="sad-who animate-fade" style={{ zIndex: 80, fontSize: `${Math.min(8, 47 / Math.max(...accused.split(" ").map(ems))).toFixed(2)}rem` }}>
          {accused}
        </p>
      )}
      {line && (
        <div className="sad-line" style={{ zIndex: 82 }}>
          <Line key={line}>{line}</Line>
        </div>
      )}
    </>
  );
}
