"use client";

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { soundState } from "@/client/sound";
import { useMuted } from "@/client/storage";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { ems, memberOf } from "@/hub/kit";
import { fx, Line, midi, ramp, useDrone, useFrames, useMusic } from "@/party";
import { fingersOf, firstPicture, lookOf, sidesOf, type Now } from "./acting";
import { GLUE_FROM, INTRO, stareTimes, truthTimes, type SideResult, type TruthTimes } from "./engine";
import { Finale } from "./Finale";
import { Flying, flyFirst, flyPlates, LongArm, reachOver, thief } from "./flying";
import "./forty-fingers.css";
import { asideLine, closerLine, COUNT, gluedAgain, introLines, nobodyTold, offTag, platesLine, RUN, slippedOf, standsLine, TEAMS, title, TV, verdict } from "./lines";
import { Somebody, STUCK, Sweat } from "./people";
import { Digits, Drawing, inShort, PlaceCard, Prop, Put, Question, Shade, SignBoard, signKind, SmallSign, unbroken, Words, type Light, type Mark } from "./pieces";
import { Tower } from "./plates";
import type { View } from "./rules";
import { useMoments, useRefs, useRoom, useTurns, move } from "./scene";
import { lastLook, lostOf, momentsOf, signFor, timesOf } from "./show";
import { hear } from "./sounds";
import { FRONT, onStage, starsOf, under, W, type Spot } from "./stage";
import { Stroll, Visitor } from "./walkers";
import { Brush, Candle, Cloth, Cozy, Feather, GluePot, Goo, Smoke, Step, sunk } from "./world";

export function Tv({ view, table }: TvProps<View>) {
  return view.phase === "over" ? <Finale view={view} table={table} /> : <Table view={view} table={table} />;
}

/** Somebody bangs on the drum, and everything on the table hops. */
function bang(scene: HTMLElement | null): void {
  scene?.querySelectorAll("[data-hops]").forEach((el) => el.animate([{ translate: "0 0" }, { translate: "0 -0.32rem", offset: 0.4 }, { translate: "0 0" }], { duration: 130, easing: "ease-out" }));
}

/** An evening at the table. The same component from the first picture to the last count, so that nothing ever jumps. */
function Table({ view, table }: { view: View; table: TableView }) {
  const { phase, question: q, round, sides, run } = view;
  const { calm } = table;
  const teams = sides.length > 1;
  const room = useRoom(view);
  const { spots, towers } = room;
  const first = useMemo(() => firstPicture(room), [room]);
  const spotOf = (id: PlayerId | null | undefined) => spots.find((s) => s.id === id) ?? null;
  const name = useCallback((id: PlayerId) => table.who(id).name, [table]);

  const scene = useRef<HTMLDivElement>(null);
  const moments = useMemo(() => momentsOf(view), [view]);
  const past = useMoments(table, moments, `${phase}:${table.step}`, (moment) => {
    hear(moment, round);
    if (moment.startsWith("drum") && !calm) bang(scene.current);
  });
  /** How many of a list of numbered moments have been. */
  const howMany = (what: string, most: number) => {
    let n = 0;
    while (n < most && past(`${what}:${n}`)) n++;
    return n;
  };
  // The last gong is a secret, and people look at each other and not at the TV. So it sounds as soon as this screen knows of it, however late that is.
  const awaited = useRef(false);
  useEffect(() => {
    if (awaited.current && (phase === "gong" || phase === "report")) hear("gong", null);
    awaited.current = !!q?.secret && (phase === "stare" || phase === "fuse");
  }, [phase, q?.secret]);
  const truth: TruthTimes | null = useMemo(() => timesOf(view)?.truth ?? (view.phase === "truth" && view.round && view.round.truth !== null ? truthTimes(view.round) : null), [view]);
  const stare = q && phase === "stare" ? stareTimes({ rule: q.rule, secret: q.secret, teams }) : null;

  /* ---- where we are ---- */
  const counting = phase === "count";
  const show = counting || phase === "tally" || phase === "truth";
  const raised = (phase === "stare" && past("up")) || phase === "fuse" || phase === "gong";
  const gonged = (phase === "stare" && past("gong")) || phase === "gong";
  /** From HANDS UP to the gong. On the last question that runs across two steps, and nobody may notice. */
  const dark = raised && !gonged;
  const eyes = q?.rule === "eyes";
  const blind = dark && phase === "stare" && eyes && !past("look");
  const known = past("truth");
  const told = (k: number) => past(`words:${k}`);
  const closing = teams && round !== null && past("closer");
  /** Two teams get their answer one after the other. Whose turn is it? */
  const turn = !teams || !known || closing ? null : past("turn:1") ? 1 : 0;
  /** Questions about the house have a line more on top, and so do the long ones: .forty-small breaks at 28.4 em. */
  const low = teams ? 0 : q?.kind === "room" ? 28 : q && ems(inShort(q, view.worth)) > 28.4 ? 38 : 0;

  /* ---- numbers ---- */
  const progress = round?.sides.map((s, k) => {
    const counted = counting ? howMany("person", s.order.length) : s.order.length;
    const moved = counting ? howMany("change", s.changes.length) : s.changes.length;
    const fell = s.asides.findIndex((a) => a.kind === "dropped");
    const sum = s.order.slice(0, counted).reduce((n, id) => n + (s.first[id] ?? 0), 0);
    const total = !counting || past("total") || (fell >= 0 && past(`then:${fell}`)) ? s.total : moved ? s.changes[moved - 1].total : counted ? sum : null;
    const asideAt = (n: number) => (counting && !past("total") ? (s.asides[n - 1] ?? null) : null);
    const aside = asideAt(howMany("aside", s.asides.length));
    /** Whom the light is on already. The words come a moment later. */
    const next = asideAt(howMany("lamp", s.asides.length));
    const named = counting ? howMany("light", s.changes.length) : 0;
    /** Our number and the answer are the same number. Or they were, until somebody helped. */
    const same = past(`fly:${k}`) && (s.off === 0 || !told(k));
    return { k, counted, moved, total: same ? s.goal : total, same, one: same && past(`meet:${k}`), aside, next, named, light: named ? s.changes[named - 1].who : null };
  });

  /* ---- plates ---- */
  const plates = sides.map((s, k) => {
    const r = round?.sides[k];
    if (phase === "intro") return { plates: s.plates - (past("slip") && k === 0 ? 1 : 0), patched: 0 };
    if (!r || !truth) return { plates: s.plates, patched: s.patched };
    const broke = howMany(`slip:${k}`, r.broke);
    const mended = howMany(`mend:${k}`, r.mended);
    const taken = howMany("take", Math.abs(r.took)) * Math.sign(r.took);
    const left = r.before.plates - broke + mended + taken;
    return { plates: left, patched: Math.min(left, Math.max(0, r.before.patched - broke + Math.min(0, taken)) + mended) };
  });
  const hit = (k: number) => past(`slip:${k}:0`) || past(`climb:${k}:0`);

  const lost = lostOf(view);

  /* ---- who the light is on ---- */
  const lights = sides.map((_, k): PlayerId | null => {
    const s = round?.sides[k];
    if (s && progress && (counting || phase === "truth")) {
      const stars = starsOf(s.story);
      // Until the first plate moves. Then the tower is what people should see.
      if (told(k)) return turn === (teams ? k : null) && !past(`go:${k}`) && stars.length === 1 ? stars[0] : null;
      if (!counting || past("total")) return null;
      const { next, light } = progress[k];
      return next ? (next.who.length === 1 ? next.who[0] : null) : light;
    }
    return lost.length === 1 && spotOf(lost[0])?.side === k ? lost[0] : null;
  });
  /** After the last question it is on the tower. If that still stands, the room gets bright again. */
  const hush = past("hush") && !past("stands");
  const shades = lights.map((id, k): Light => {
    if (hush) return towers[k];
    const others = turn !== null ? turn !== k : lights.some((x) => x !== null);
    return spotOf(id) ?? (others ? "dark" : "off");
  });

  /* ---- glances in the dark ---- */
  const late = dark && past("late");
  const glance = useTurns(table, dark && !blind, late ? 0.8 : 1.5);
  const glancing = useMemo(() => {
    // Always two of the same team: the others are behind your back.
    const side = sidesOf(room)[glance % sidesOf(room).length] ?? [];
    if (side.length < 2 || !glance) return [];
    const a = (glance * 7 + 3) % side.length;
    return [side[a], side[(a + 1 + ((glance * 5) % (side.length - 1))) % side.length]];
  }, [glance, room]);
  const ideas = useTurns(table, phase === "tally" && run?.stage !== "doubt", 0.62);

  const now: Now = { view, room, past, first, raised, gonged, blind, glancing, ideas, lights, asides: progress?.map((p) => p.aside) ?? [], moved: progress?.map((p) => p.moved) ?? [] };
  const looks = spots.map((s, i) => lookOf(s, i, now));

  /* ---- sound that goes on ---- */
  const violin = useDrone(table, dark, "cello", midi(81), 0.25);
  useEffect(() => {
    // Half a tone, over the last four seconds.
    if (late) violin.current?.set(midi(82), 0.27, 1.4);
  }, [late, violin]);
  const slip = phase === "tally" && run?.stage === "doubt";
  useMusic(table, phase === "tally" && !slip && !run?.closing ? "walk" : null);
  useEffect(() => {
    if (slip) fx.slap(0, 0.4);
  }, [slip]);

  /* ---- movement ---- */
  const wax = useRef<HTMLDivElement>(null);
  const waxed = useRef("");
  const arm = useRef<SVGSVGElement>(null);
  const flying = useRefs<SVGSVGElement>();
  useFrames(table, (t) => {
    // The candle is the clock. On the last question a tea cozy goes over it, and what is under there has to fit.
    const whole = phase === "intro" || phase === "ask" || stare || phase === "fuse";
    const left = q?.secret ? 0.6 * room.cozy ** 1.5 : stare?.gong ? 1 - 0.9 * ramp(t, stare.up, stare.gong) : whole ? 1 : 0.1;
    const to = sunk(left);
    if (wax.current && to !== waxed.current) wax.current.style.transform = waxed.current = to;
    if (phase === "intro" && !calm) flyFirst(t, INTRO.plates - 0.1, room, sides[0].plates, flying.at);
    if (truth && round && !calm) {
      flyPlates(t, truth, round.sides, room, flying.at);
      if (arm.current && round.closer !== null) reachOver(arm.current, t, truth, round.closer, round.sides, room, (id) => table.who(id).avatar);
    }
  });

  /* ---- words ---- */
  const sign = signFor(view);
  const kind = sign && signKind(view);
  const alone = phase === "ask" && sign !== null && !past("question");
  const asked = phase === "ask" && past("question");
  const muted = useMuted();
  const heard = useSyncExternalStore(soundState.subscribe, soundState.running, () => true);
  /** On the cloth until the hands go up: what to do with them, and with the phone. */
  const caption: string | null = (() => {
    if (phase !== "ask" && phase !== "intro") return null;
    // Everybody looks at each other and goes by what they hear, so this comes first. One click, and it's gone.
    if (!muted && !heard) return TV.silent;
    if (phase === "intro" || !q) return null;
    if (muted && eyes) return TV.muted;
    if (view.q > GLUE_FROM) return q.glue ? gluedAgain(q.glue, teams, q.times > 1) : null;
    return alone ? (kind === "glue" ? TV.phones : null) : TV.hands[view.q === 1 ? 0 : 1];
  })();
  const words = introLines(spots.length, teams);
  const visited = eyes && past("tail");
  /** Then the cloth is quiet until everybody knows how the evening ends, and the small print comes early. */
  const ending = lastLook(view);
  const line: string | null = (() => {
    if (phase === "intro") return past("plates") ? words.plates : past("help") ? null : past("over") ? words.over : past("number") ? words.number : past("hands") ? words.hands : null;
    if (phase === "stare") return past("quiet") && view.q === 1 && !past("taught") && !gonged ? TV.first : null;
    if (phase === "report" || phase === "fill") return lost.length ? nobodyTold(lost.map(name), spots.length) : TV.report;
    if (phase === "tally" && run) {
      if (run.stage === "doubt" && run.counted) return RUN.says(name(run.counted.by), run.counted.n);
      if (run.stage === "again" && run.counted) return RUN.again(name(run.counted.by), name(run.doubter ?? run.counted.by));
      return run.late || !run.runner ? RUN.late : RUN.go(name(run.runner));
    }
    if (phase === "truth" && round) {
      if (round.truth === null) return TV.shrug;
      if (run?.counted?.twice && !told(0)) return RUN.twice(name(run.counted.by), run.counted.n);
    }
    if (visited) return TV.flamingo;
    return closing ? closerLine(round.closer, round.closer === null ? 0 : round.sides[round.closer].took) : null;
  })();
  /** Every side has its own words in the count. */
  const said = (s: SideResult, k: number): string | null => {
    if (told(k)) return teams && turn !== k ? null : verdict(s, round!.truth, view.q, name);
    // Then only the number stands there, and nobody breathes.
    if (!counting || past("total")) return null;
    const { aside, next, moved, named } = progress![k];
    // The light is on the next one already, and these words are about the last one.
    if (next !== aside || (moved && named > moved)) return null;
    if (aside) return asideLine(aside, name);
    if (moved) return COUNT.moved(name(s.changes[moved - 1].who), s.changes[moved - 1].total);
    if (past("change:0") && !s.changes.length && !slippedOf(s).length) return COUNT.nobody;
    return past("opening") ? COUNT.start(s.start) : null;
  };
  const speech = line === null && progress ? round!.sides.map(said) : [];
  /** The pot is on the table for as long as somebody can't move. Two teams have no room for it next to the cozy. */
  const glued = !!q && q.glue > 0 && !(teams && q.secret);

  const markOf = (s: Spot): Mark => {
    if (phase === "report" || phase === "fill" || phase === "lock") return view.in.includes(s.id) ? "in" : "wait";
    const side = round?.sides[s.side];
    if (!side || !progress) return null;
    const { counted, moved, aside } = progress[s.side];
    if (side.order.indexOf(s.id) >= counted) return null;
    if (side.unknown.includes(s.id)) return "wait";
    if (aside?.kind === "said" && aside.who[0] === s.id && !past(`then:${side.asides.indexOf(aside)}`)) return aside.was;
    return fingersOf(side, moved, s.id);
  };

  /* ---- somebody is up and counting ---- */
  const away = phase === "tally" && run && run.stage !== "doubt" ? (run.stage === "run" ? run.runner : (run.counted?.by ?? null)) : null;
  const reacher = round && round.closer !== null && round.sides[round.closer].took > 0 && !calm ? thief(room, round.closer) : undefined;
  /** Where two numbers become one. */
  const middle = { x: towers[0].x, y: room.answer.y + low + 18 };
  const together = !teams && !!progress?.[0].one;

  return (
    <div ref={scene} className="forty-scene" data-calm={calm ? "" : undefined}>
      {room.steps.length > 0 && (
        <Drawing z={9}>
          {room.steps.map((s) => (
            <Step key={s.x} {...s} />
          ))}
        </Drawing>
      )}

      {/* ---- everybody ---- */}
      {spots.map((s, i) => {
        const { avatar } = table.who(s.id);
        const out = phase === "intro" && !past(`pop:${i}`) ? "low" : s.id === away ? "left" : undefined;
        const counted = counting && !!progress && round!.sides[s.side].order.indexOf(s.id) < progress[s.side].counted && !round!.sides[s.side].unknown.includes(s.id);
        return (
          <Put key={s.id} x={s.x} y={s.y} z={s.back ? 8 : out === "left" ? 7 : 12}>
            <div className="forty-person" data-out={out} style={{ fontSize: `${(200 * s.k) / 16}rem`, "--run": `${-(s.x + 260) / 16}rem` } as CSSProperties}>
              <Somebody index={avatar} look={looks[i]} calm={calm} hop={counted ? view.q : 0}>
                {phase === "stare" && past("sweat") && !gonged && i === view.q % spots.length && <Sweat index={avatar} />}
              </Somebody>
            </div>
          </Put>
        );
      })}
      {/* Out on the left, and in again from there in front of the table */}
      {away !== null && !q?.away && <Stroll key={run!.stage} table={table} index={table.who(away).avatar} />}

      {/* ---- the table ---- */}
      <Drawing z={20}>
        <Cloth />
      </Drawing>
      {spots.map((s) => (
        <PlaceCard key={s.id} table={table} spot={s} mark={markOf(s)} hot={lights[s.side] === s.id} />
      ))}
      {towers.map((t, k) => (
        <div key={k} className="contents">
          <Put x={t.x} y={t.y} z={22} hops>
            <div style={{ transform: `scale(${t.k})` }}>
              <div className="forty-jolt" data-jolt={calm ? undefined : past("hush") ? "last" : hit(k) ? ((round!.sides[k].off ?? 0) < 0 ? "sag" : "up") : undefined}>
                <div className="forty-sway" data-still={dark || calm ? "" : undefined} style={{ "--sway": `${(0.25 + plates[k].plates * 0.055).toFixed(2)}deg` } as CSSProperties}>
                  <Tower {...plates[k]} />
                </div>
              </div>
            </div>
          </Put>
          {/* In the dark two teams have words in the corners, right where this is. */}
          <Words x={t.x} y={FRONT + (teams ? 38 : 21)} z={26} className="forty-stock" style={{ opacity: teams && dark ? 0 : undefined }}>
            <b key={plates[k].plates} className="forty-display" data-over={teams ? "" : undefined}>
              {plates[k].plates}
            </b>
            {teams ? TEAMS[k] : plates[k].plates === 1 ? "plate" : "plates"}
          </Words>
        </div>
      ))}
      {glued && (
        <Put x={room.glue.x} y={room.glue.y} z={23} hops>
          <Prop>
            <g transform={`scale(${room.glue.k})`}>
              <GluePot brush={!(phase === "ask" && kind === "glue")} />
            </g>
          </Prop>
        </Put>
      )}
      {phase === "ask" && kind === "glue" && !calm && (
        <Put x={room.glue.x} y={room.glue.y - 46 * room.glue.k} z={13}>
          <Prop className="forty-brush">
            <g transform={`scale(${room.glue.k})`}>
              <Brush eyes />
            </g>
          </Prop>
        </Put>
      )}
      <Put x={room.candle.x} y={room.candle.y} z={23} hops>
        <div key={view.q} className={phase === "ask" && !calm ? "animate-pop" : undefined}>
          <Candle wax={wax} lit={(phase === "stare" || phase === "fuse") && !gonged && !q?.secret} />
          {q?.secret && (
            <Prop>
              <g className={phase === "ask" && !calm ? "forty-cozy" : undefined}>
                <Cozy glow={dark} size={room.cozy} />
              </g>
            </Prop>
          )}
        </div>
      </Put>
      {gonged && !calm && (
        <Put x={room.candle.x} y={room.candle.y - (q?.secret ? 158 * room.cozy : 44)} z={23}>
          <Prop>
            <Smoke />
          </Prop>
        </Put>
      )}
      {eyes && (stare ? past("look") : phase !== "ask") && (
        <Put x={W - (teams ? 170 : 104)} y={teams ? 612 : 562} z={27}>
          <Prop>
            <Feather />
          </Prop>
        </Put>
      )}
      <Drawing z={25}>
        {spots.map((s, i) => {
          const stuck = looks[i].l.pose === "stuck";
          return stuck && [-STUCK.dx, STUCK.dx].map((dx) => <Goo key={`${s.id}${dx}`} {...onStage(s, { x: 100 + dx, y: STUCK.y })} to={under(s)} k={s.k} />);
        })}
      </Drawing>
      {stare && blind && <Visitor table={table} from={stare.up} />}
      {!calm && <Flying round={round} set={flying.set} intro={phase === "intro"} />}
      {reacher && (
        <Drawing ref={arm} z={31} style={{ visibility: "hidden" }}>
          <LongArm limb={memberOf(table.who(reacher.id).avatar).limb} />
        </Drawing>
      )}

      {/* ---- light. A pause must be easy to see, on the hub's bar too. ---- */}
      <div className="forty-night" data-on={dark ? "" : undefined} data-drums={calm && !dark ? howMany("drum", 3) || undefined : undefined} data-paused={table.paused ? "" : undefined}>
        <div className="forty-glowing" data-cozy={q?.secret ? "" : undefined} style={{ transform: move(room.candle.x, room.candle.y - 90) }} />
      </div>
      {shades.map((light, k) => (
        <Shade key={k} light={light} half={teams ? (k as 0 | 1) : null} />
      ))}

      {/* ---- numbers. Ours is coral, the answer is yellow. Two mean wrong, one means right. ---- */}
      {phase === "intro" && past("number") && (
        <>
          <Words {...room.answer}>
            <Digits n={first.number} tone="truth" size={room.digits} />
          </Words>
          {past("sum") &&
            sidesOf(room).map((side, k) => {
              const n = first.number + 1 - (past("help") ? side.filter((s) => first.helpers.includes(s.id)).length : 0);
              return (
                <Words key={k} {...room.totals[k]}>
                  <Digits n={n} tone={n === first.number ? "truth" : "total"} size={room.digits} />
                </Words>
              );
            })}
        </>
      )}
      {show &&
        progress?.map(({ k, total, same, one }) => {
          const at = { x: room.totals[k].x, y: room.totals[k].y + low };
          const { off, story } = round!.sides[k];
          const tag = phase === "tally" ? TV.said : !teams && past(`go:${k}`) && off && story.kind !== "off" && story.kind !== "close" ? offTag(off) : null;
          return (
            <div key={k} className="forty-ours" data-dim={turn !== null && turn !== k ? "" : undefined}>
              {total !== null && !together && (
                <Words {...(same && !teams ? middle : at)} fly={same && !calm}>
                  <Digits n={total} tone={one ? "truth" : "total"} size={room.digits} />
                </Words>
              )}
              {/* Two teams share one answer, so everybody gets a copy of it. */}
              {teams && same && !one && !calm && (
                <Words {...at}>
                  <span className="forty-copy" style={{ "--dx": `${(room.answer.x - at.x) / 16}rem`, "--dy": `${(room.answer.y - at.y) / 16}rem` } as CSSProperties}>
                    <Digits n={round!.truth!} tone="truth" size={room.digits} />
                  </span>
                </Words>
              )}
              {tag && (
                <Words x={at.x} y={at.y + room.digits * 9.5} className="forty-tag">
                  <span>{tag}</span>
                </Words>
              )}
            </div>
          );
        })}
      {known && !together && (
        <Words {...(progress![0].same && !teams ? middle : { x: room.answer.x, y: room.answer.y + low })} fly={progress![0].same && !teams && !calm}>
          <span className={told(0) ? undefined : "forty-lands"}>
            <Digits n={round!.truth!} tone="truth" size={room.digits} />
          </span>
        </Words>
      )}
      {together && (
        <Words {...middle}>
          <Digits n={round!.truth!} tone="truth" size={9} />
        </Words>
      )}
      {slip && run.counted && (
        <Words x={room.answer.x} y={room.answer.y + low}>
          <span className="forty-slip forty-display">{run.counted.n}</span>
        </Words>
      )}

      {/* ---- words ---- */}
      {phase === "intro" && !past("number") && (
        <Words x={W / 2} y={46} className="forty-title forty-display">
          {title(Math.max(...sides.map((s) => s.fingers)))}
        </Words>
      )}
      <div className="forty-top">
        {phase === "ask" && (alone || !sign) && (
          <p className="forty-count">
            Question {view.q} of {view.of}
          </p>
        )}
        {q && phase !== "ask" && !closing && !visited && (
          <p className="forty-small" data-stare={phase === "stare" || phase === "fuse" ? "" : undefined}>
            {unbroken(inShort(q, known ? view.worth : []))}
          </p>
        )}
        {phase === "tally" && q?.counting && <p className="forty-rule">{q.counting}</p>}
        {phase === "intro" && !past("number") && <div className="forty-title-room" />}
        {line !== null ? (
          <Line key={line} size={visited ? 2.4 : line.length > 62 ? 1.9 : 2.2} tone={closing && !visited ? "gold" : undefined} className={visited || closing ? "forty-lone" : undefined}>
            {line}
          </Line>
        ) : (
          !teams &&
          speech[0] && (
            <Line key={speech[0]} size={Math.min(told(0) ? 3.1 : 2.4, Math.max(1.8, 62 / ems(speech[0])))} className={told(0) && !calm ? "forty-verdict" : undefined}>
              {speech[0]}
            </Line>
          )
        )}
      </div>
      {teams &&
        speech.map(
          (text, k) =>
            text && (
              <Words key={k} x={room.half[k].x} y={70} w={room.half[k].w} className="forty-hanging">
                <Line key={text} size={speech.some((x) => x && ems(x) > 27) ? 1.7 : 2} className={told(k) && !calm ? "forty-verdict" : undefined}>
                  {text}
                </Line>
              </Words>
            ),
        )}
      {alone && kind && <SignBoard kind={kind} {...sign} />}
      {asked && q && (
        <div className="forty-ask">
          {sign && kind && <SmallSign kind={kind} title={sign.title} />}
          <Question q={q} small={teams && sign !== null} />
        </div>
      )}
      {caption && (
        <Words x={W / 2} y={612} z={28} className="forty-caption" style={{ fontSize: `${Math.min(1.9, 58 / ems(caption)).toFixed(2)}rem` }}>
          {caption}
        </Words>
      )}
      {phase === "stare" && past("up") && !past("quiet") && (
        <Words x={W / 2} y={230} z={60} className="forty-shout forty-display">
          {TV.up}
        </Words>
      )}
      {dark && (
        <>
          {/* A rule that is on for as long as the hands are up. Eyes shut is over at the bell. */}
          {sign && q?.rule && !eyes && (
            <p className="forty-corner" data-left="">
              {sign.title}
            </p>
          )}
          {(view.q > 1 || past("taught")) && !blind && <p className="forty-corner">{TV.stare}</p>}
        </>
      )}
      {/* Before the hands go up: there is nothing left to peek at once everybody has seen them. */}
      {eyes && stare && (past("up") ? past("quiet") && !past("looked") : past("drum:0")) && (
        <Words key={past("look") ? "look" : "shut"} x={W / 2} y={190} z={60} className="forty-shut forty-display">
          {past("look") ? TV.look : TV.shut}
        </Words>
      )}
      {gonged && (
        <Words x={teams ? W / 2 : towers[0].x} y={teams ? 124 : 190} z={60} className="forty-stamp forty-display" style={{ fontSize: teams ? "2.6rem" : "5rem" }}>
          {teams ? TV.gongTeams : TV.gong}
        </Words>
      )}

      {/* ---- on the cloth ---- */}
      {!teams && round && past(ending ? "stands" : "done:0") && !visited && (
        <Words x={room.half[0].x} y={599} z={28} className="forty-caption">
          {(ending ? standsLine : platesLine)(round.sides[0], q?.times ?? 1)}
        </Words>
      )}
      {view.note && past(ending ? "go:0" : "tail") && !visited && (
        <Words x={teams ? W / 2 : towers[0].x} y={teams ? 616 : 630} z={28} className="forty-note">
          {view.note}
        </Words>
      )}
    </div>
  );
}
