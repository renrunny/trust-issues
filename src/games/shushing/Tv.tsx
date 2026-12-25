"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { PlayerId, TableView, TvProps } from "@/hub/contract";
import { listNames } from "@/hub/kit";
import { At, easeInOut, fx, Gain, hiss, Line, ramp, SCENE, Scene, tone, useBeats, useFrames, useMusic, useT } from "@/party";
import { ALL_OUT, AWAKE_SHOW, calmTimes, FINE, fineTimes, FIRST, OPENS, PRACTICE, STAGES, stageOf, type Stage } from "./engine";
import { Owl, OwlWings, type OwlHandle, type OwlMode } from "./owl";
import { Figure, Name, type Pose } from "./people";
import type { View } from "./rules";
import "./shushing.css";
import { levelAt } from "./sleep";
import { balloonFor, buttonsCount, capped, cornersOf, DESK, headOf, placesToPoint, placesToTalk, shownAt, soundBy, type Spot } from "./stage";
import { Bill, Fingers, LittleHands, Tape, Unsaid, Words } from "./words";
import { CoffeeTable, Cup, Desk, Lamp, PayCard, WallClock, type ClockHandle } from "./world";

/** With nobody making a sound, this is how deep she is under. */
const DEEP = 8;

/** Where everybody is, and in which order. */
function useSpots(view: View, table: TableView) {
  const { phase } = view;
  const here = table.seats.filter((s) => !s.gone).map((s) => s.id);
  const talking = phase === "read" || phase === "stretch" || phase === "calm" || phase === "awake";
  const speakers = view.speakers.filter((id) => here.includes(id));
  const key = `${talking}|${speakers.join(" ")}|${here.join(" ")}`;
  return useMemo(() => {
    const [mode, front, all] = key.split("|");
    const speaking = front ? front.split(" ") : [];
    const ids = all ? all.split(" ") : [];
    const others = ids.filter((id) => !speaking.includes(id));
    const spots = mode === "true" ? placesToTalk(speaking, others) : placesToPoint([...speaking, ...others]);
    return { ids: [...speaking, ...others], speaking, spots };
  }, [key]);
}

/** Seconds after the picture has changed on which the awake show depends, one bubble after the other. */
const fallsAt = (n: number): number[] => Array.from({ length: n }, (_, i) => AWAKE_SHOW.void + i * Math.min(0.22, 0.9 / Math.max(1, n)));

export function Tv({ view, table }: TvProps<View>) {
  const { phase, outcome, fine } = view;
  const { calm } = table;
  const show = `${view.stretch}:${view.tries}:${phase}`;
  const { ids, speaking, spots } = useSpots(view, table);
  const live = phase === "stretch";
  const name = (id: PlayerId) => table.who(id).name;
  // Four times a second is plenty for words. Whatever moves is moved below.
  const seconds = useT(table, 4, live || phase === "read");
  const now = view.base + seconds;

  // They tiptoe in at the very beginning. A TV that is switched on later finds them where they are.
  const [since] = useState(() => (phase === "ear" && table.clock ? (table.clock.total - table.clock.deadline + table.serverNow()) / 1000 : null));

  /* ---- moments ---- */
  const calmly = useMemo(() => calmTimes(outcome?.said.length ?? 0, outcome?.all ?? false), [outcome]);
  const order = useMemo(() => Object.keys(fine?.votes ?? {}), [fine]);
  const fined = useMemo(() => fineTimes(order.length, (fine?.to.length ?? 0) > 0), [order.length, fine]);
  const fallen = view.bubbles.filter((b) => b.text !== null).length;
  const moments = useMemo(() => {
    switch (phase) {
      case "practice":
        return [PRACTICE.say, PRACTICE.stop];
      case "read":
        return [2.6];
      case "calm":
        return [0.3, ...calmly.gains, ...(calmly.bonus !== null ? [calmly.bonus] : [])];
      case "awake":
        return [AWAKE_SHOW.eye, AWAKE_SHOW.turn, AWAKE_SHOW.stare, AWAKE_SHOW.void, ...fallsAt(fallen).map((t) => t + 0.02)];
      case "fine":
        return [...fined.arms, fined.verdict, ...(fined.gift !== null ? [fined.gift] : [])];
      default:
        return [];
    }
  }, [phase, calmly, fined, fallen]);
  const beat = useBeats(
    table,
    moments,
    (i) => {
      if (phase === "calm") {
        if (i === 0) hiss({ len: 1.7, f: 900, to: 420, gain: 0.16, q: 0.5, attack: 0.5 });
        else if (i <= calmly.gains.length) fx.pop(0, 0.26);
        else {
          fx.ding(0, 0.26);
          tone({ f: 1760, at: 0.14, len: 0.8, type: "sine", gain: 0.12 });
        }
      } else if (phase === "awake") {
        if (i === 0) tone({ f: 98, len: 0.7, type: "triangle", gain: 0.2, to: 92 });
        else if (i === 1) fx.creak(0.05, 0.95, 0.14);
        else if (i >= 4) fx.thud(calm ? 0 : 0.34, 0.4);
      } else if (phase === "fine") {
        if (i < fined.arms.length) fx.whoosh(0, 0.24, 0.2);
        else if (i === fined.arms.length) {
          fx.thud(0, 0.6);
          if (fine?.who && order.length > 1 && order.every((id) => fine.votes[id] === fine.who || id === fine.who)) fx.trombone(0.5, 0.13);
        } else fx.ding(0.1, 0.3);
      }
    },
    show,
  );

  /* ---- sound ---- */
  const left = table.clock ? table.clock.total / 1000 - seconds : 0;
  const song = phase === "ear" || phase === "over" ? "night" : phase === "blame" || (phase === "read" && left > 1.4) ? "tiptoe" : null;
  useMusic(table, song, phase === "blame" ? "tense" : "soft");

  /* ---- how awake she is ---- */
  const [stage, setStage] = useState<Stage>(0);
  const drawn = useRef({ key: "", level: DEEP, at: 0, hand: 0, swing: 0, stage: 0 as Stage });
  const owl = useRef<OwlHandle>(null);
  const clock = useRef<ClockHandle>(null);
  const rings = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const accused = fine?.who ? spots[fine.who] : null;

  const draw = useCallback(
    (t: number) => {
      const d = drawn.current;
      const real = performance.now() / 1000;
      const dt = Math.min(0.1, Math.max(0, real - d.at));
      d.at = real;
      const listening = phase === "stretch" || phase === "practice";
      const at = shownAt(view, t);
      let goal = 100;
      if (listening) {
        goal = levelAt(cornersOf(view, Math.max(0, at)), Math.max(0, at));
        // "Good night" is a lesson, and has to be seen from the couch.
        goal = capped(phase === "practice" ? goal + Math.max(0, goal - view.her.start) * 1.2 : goal);
      } else if (phase === "read") goal = view.her.start;
      else if (phase === "ear") goal = DEEP;
      else if (phase === "calm") {
        const last = capped(levelAt(cornersOf(view, view.closing), view.closing));
        goal = last + (DEEP - last) * ramp(t, 0.4, 3);
      }
      if (d.key === "" || (d.key !== show && phase === "practice")) d.level = goal;
      d.level += (goal - d.level) * (1 - Math.exp(-dt / (phase === "awake" ? 0.05 : 0.2)));
      if (Math.abs(goal - d.level) < 0.3) d.level = goal;
      d.key = show;
      const next = listening || phase === "calm" ? stageOf(goal) : 0;
      if (next !== d.stage) {
        d.stage = next;
        setStage(next);
      }

      /* Her face */
      const hushed = live && view.base + t < OPENS;
      const puff = d.level < STAGES[1].from && (phase === "ear" || phase === "read" || phase === "calm" || listening) ? (hushed || calm ? 0.55 : 0.5 + 0.42 * Math.sin(real * 1.7)) : 0;
      if (phase === "awake") {
        const { turn, stare, void: end } = AWAKE_SHOW;
        const slow = calm ? 0.5 : 0.13;
        const wind = calm ? 0 : -15 * Math.sin(Math.PI * ramp(t, turn - 0.12, turn + 0.12));
        const round = calm ? 0 : 360 * easeInOut(ramp(t, turn + 0.06, stare - 0.06));
        owl.current?.set({
          level: 100,
          open: [ramp(t, 0.02, 0.02 + slow), ramp(t, turn - 0.2, turn - 0.2 + slow)],
          turn: wind + round,
          pupil: t < stare - 0.3 ? 1 : 1 - 0.36 * ramp(t, stare - 0.3, stare),
          look: [0, 0.7 * ramp(t, end + 0.25, end + 0.5)],
        });
      } else if (phase === "blame") {
        owl.current?.set({ level: 100, open: [0.72, 0.72], look: [calm ? 0 : Math.round(Math.sin(real * 0.8)) * 0.8, 0.1] });
      } else if (phase === "lock") owl.current?.set({ level: 100, open: [0.95, 0.95], pupil: 0.7 });
      else if (phase === "fine") {
        const side = accused && t > fined.verdict ? Math.sign(accused.x - DESK.x) : 0;
        const shut = fine && !fine.who && t > fined.verdict ? 0.4 : 0.85;
        owl.current?.set({ level: 100, open: [shut, shut], look: [side * 0.9, side ? 0.4 : 0] });
      } else if (phase === "over") owl.current?.set({ level: 100, open: [0.86, 0.86] });
      else owl.current?.set({ level: d.level, bubble: puff });

      /* The clock stands still at closing time, and its pendulum waits for whoever is still talking. */
      const wanted = phase === "read" ? view.lastCall : live ? Math.max(0, view.lastCall - view.base - t) : 0;
      d.hand += (wanted - d.hand) * (Math.abs(wanted - d.hand) > 0.4 ? 1 - Math.exp(-dt / 0.16) : 1);
      const waits = live && view.base + t >= view.lastCall && view.bubbles.some((b) => b.on);
      const beatOf = calm || phase === "over" ? 0 : waits ? 1 : Math.sin(real * Math.PI);
      d.swing += (beatOf - d.swing) * (1 - Math.exp(-dt / 0.06));
      clock.current?.set(d.hand, d.swing);

      /* Sound that nobody has signed for comes from the middle of the room, never from a person. */
      const loud =
        listening &&
        at > 0 &&
        soundBy(view, at).some(([a, b]) => a <= at && b >= at - 0.12) &&
        !view.bubbles.some((b) => !b.tap && b.from - 0.35 <= at && (b.on || b.to + 0.35 >= at));
      rings.current?.toggleAttribute("data-on", loud && !calm);
      if (glow.current) glow.current.style.opacity = loud && calm ? "1" : "0";
    },
    [view, phase, live, show, calm, accused, fine, fined],
  );
  useFrames(table, draw);

  /* ---- the last picture ---- */
  if (phase === "over") return <Morning view={view} table={table} owl={owl} clock={clock} />;

  /* ---- what is going on ---- */
  const opened = live && now >= OPENS;
  const asleep = live && view.ear !== null && buttonsCount(view, now);
  const closed = live && now >= view.lastCall;
  const said = (id: PlayerId) => view.bubbles.find((b) => b.id === id);
  const turn = live && opened && !closed && view.night > 1 ? speaking.find((id) => !said(id)) : undefined;
  const furniture = phase === "awake" && beat > 1;
  const voided = phase === "awake" && beat >= 4;
  const verdict = phase === "fine" && beat > fined.arms.length;
  const given = phase === "fine" && fined.gift !== null && beat > fined.arms.length + 1;
  const gained = (id: PlayerId) => {
    const i = outcome?.said.findIndex((s) => s.id === id) ?? -1;
    if (phase !== "calm" || i < 0 || beat < i + 2) return null;
    const s = outcome!.said[i];
    return { ...s, n: ((s.late ? 0 : STAGES[s.stage].pays) + (s.first ? FIRST : 0)) * view.times };
  };
  const bonus = phase === "calm" && calmly.bonus !== null && beat >= moments.length;

  const pose = (id: PlayerId): Pose => {
    if (view.dozing.includes(id)) return "asleep";
    const b = said(id);
    const reader = speaking.includes(id);
    switch (phase) {
      case "ear":
        return "sly";
      case "practice":
        return beat === 0 ? "hush" : beat === 1 ? "talk" : "hush";
      case "read":
        // One after the other they get to the end of their line, and have to swallow it.
        return !reader ? "plain" : Math.floor((seconds - 3) / 0.9) === speaking.indexOf(id) ? "burst" : "reads";
      case "stretch":
        if (b?.on) return "talk";
        if (!opened) return "hush";
        if (view.early) return "clock";
        return stage === 2 ? "burst" : stage === 1 || b ? "hush" : reader ? "reads" : "plain";
      case "calm":
        return bonus && id in (outcome?.points ?? {}) ? "proud" : gained(id)?.n ? "proud" : beat === 0 ? "burst" : b ? "relief" : "plain";
      case "awake":
        return furniture ? "furniture" : "shock";
      case "blame":
        return view.in.includes(id) ? "hand" : "sly";
      case "lock":
        return view.in.includes(id) ? "hand" : "plain";
      case "fine": {
        const i = order.indexOf(id);
        if (given && fine!.to.includes(id)) return "relief";
        if (verdict && fine!.who === id) return "shock";
        if (i >= 0 && beat > i && !given) return (spots[fine!.votes[id]]?.x ?? 0) >= spots[id].x ? "armR" : "armL";
        return "sly";
      }
      default:
        return "plain";
    }
  };

  const mode: OwlMode = phase === "awake" || phase === "fine" ? "awake" : phase === "blame" || phase === "lock" ? "write" : "sleep";
  // She only wakes from the last stage. It stays on the card until all of it is void.
  const pays = voided ? 0 : STAGES[phase === "awake" ? STAGES.length - 1 : stage].pays * view.times;
  const crowd = ids.length > 6;
  const tight = ids.some((id) => spots[id].row === "front" && spots[id].size < 150);
  const line = wording();

  function wording(): { text: string; size?: number; tone?: "coral" | "gold" } | null {
    switch (phase) {
      case "ear":
        return { text: "Put one phone in the middle of the table. It listens." };
      case "practice":
        if (beat === 0) return view.tries > 1 ? { text: "The phone heard nothing. Out loud this time." } : { text: "Nobody breathe." };
        if (beat === 1) return { text: "Now all together, out loud: Good night, Mrs. Pellet.", size: 2.5, tone: "gold" };
        return view.sound.length ? { text: "See? Every sound wakes her a little." } : null;
      case "read": {
        const first = beat === 0;
        const coffee = view.cup === "coffee" ? { text: "She has had coffee." } : null;
        if (view.stretch === 1) return first ? { text: "Night 1", size: 2.6 } : { text: "Read your line. Don't say it yet. First to speak gets 1 more." };
        if (view.stretch === 2) return { text: "The nearer she is to waking, the more it pays." };
        if (view.stretch === 3) return first ? { text: "Night 2: questions and answers.", size: 2.6 } : { text: "One after the other. Your phone says when." };
        if (view.stretch === 4) return coffee ?? { text: "Read your line. Don't say it yet." };
        if (view.stretch === 5) return first || !coffee ? { text: "Night 3: everything counts double.", size: 2.6 } : coffee;
        return { text: "Last conversation. Whoever is behind has the last word." };
      }
      case "stretch":
        if (!opened) return { text: "Shhh.", size: 2.6 };
        if (view.early) return { text: "All said. Now just be quiet." };
        if (asleep) return { text: "The phone has nodded off. Hold the button when somebody else makes a sound.", size: 1.7 };
        return null;
      case "calm": {
        if (beat === 0 || !outcome) return null;
        const quiet = !outcome.said.length;
        if (outcome.clash) return { text: "Two at once. Nobody was first." };
        if (quiet) return { text: view.sound.length ? "Plenty of noise. Not one whole line." : "Nobody said a word. Technically a success." };
        if (outcome.peak >= 85) return { text: "That was close." };
        return { text: outcome.all ? "Every word of it. She never noticed." : "She slept through it." };
      }
      case "awake":
        return voided ? { text: ids.length > 2 ? "Nothing counts. Who was that?" : "Nothing counts. You know who it was.", tone: "coral" } : null;
      case "blame":
        return { text: view.stretch === view.of ? "Who woke her? The fine goes to whoever is last." : "Who woke her? Point." };
      case "lock":
        return { text: "Hands off." };
      case "fine": {
        if (!verdict || !fine) return null;
        if (!order.length) return { text: "Nobody saw anything." };
        if (!fine.who) return { text: "They can't agree. She lets it go." };
        if (given) {
          if (fine.to.length === 1) return { text: `It goes to ${name(fine.to[0])}, who needs it more.` };
          return { text: `It goes to ${fine.to.length === 2 ? `${listNames(fine.to.map(name))}, who need it more` : "everybody who has the least"}. ${fine.gets} each.` };
        }
        if (fine.paid < FINE * view.times) return { text: `${name(fine.who)} owes the library a cookie.` };
        return { text: `${name(fine.who)} pays.` };
      }
    }
    return null;
  }

  return (
    <Scene>
      <At x={SCENE.w / 2} y={0} from="top" z={60} style={{ width: 0 }}>
        <div className="flex w-[74rem] justify-center" style={{ transform: "translateX(-50%)", marginLeft: "50%" }}>
          {line && (
            <div key={line.text} className="animate-fade">
              <Line size={line.size ?? 2.2} tone={line.tone}>
                {line.text}
              </Line>
            </div>
          )}
        </div>
      </At>

      <WallClock ref={clock} peek={phase === "calm" && !calm} />

      {/* Everybody but the audience on the rug stands behind this darkness, for as long as only one eye matters. */}
      <div className="shushing-dusk" data-on={phase === "awake" && beat < 3 ? "" : undefined} aria-hidden />
      <div ref={glow} className="shushing-lighter" aria-hidden />

      {/* Mrs. Pellet */}
      <div className="shushing-her" data-stare={phase === "awake" && beat >= 3 && !calm ? "" : undefined} style={{ left: `${DESK.x / 16}rem`, top: `${DESK.y / 16}rem` }}>
        <Owl ref={owl} mode={mode} stage={stage} wide={phase === "awake"} />
      </div>
      <svg className="party-paint" style={{ zIndex: 21 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        <Desk />
        <g transform={`translate(${DESK.x - 180} ${DESK.y})`}>
          <Lamp />
        </g>
      </svg>
      <div className="shushing-her" style={{ left: `${DESK.x / 16}rem`, top: `${DESK.y / 16}rem`, zIndex: 22 }}>
        <OwlWings mode={mode} stage={stage} hold={mode === "write" ? <Pencil /> : undefined} />
      </div>
      <svg className="party-paint" style={{ zIndex: 23 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        <g key={view.cup} className="animate-fade">
          <g transform={`translate(${DESK.x - 40} ${DESK.y + 6})`}>
            <Cup drink={view.cup} />
          </g>
        </g>
      </svg>
      {(phase === "read" || phase === "stretch" || phase === "calm" || phase === "awake") && (
        <At x={DESK.x + 176} y={DESK.y + 4} z={22}>
          <PayCard pays={pays} calm={calm} />
        </At>
      )}

      {/* The middle of the room */}
      <At x={DESK.x} y={520} z={24}>
        <CoffeeTable phone={view.ear !== null} glow={phase === "ear"} dozed={view.deaf || asleep} />
      </At>
      <div ref={rings} className="shushing-rings" aria-hidden>
        <i />
        <i />
        <i />
      </div>
      {(phase === "blame" || phase === "lock") && outcome && <Tape key={view.stretch} outcome={outcome} sound={view.sound} her={view.her} table={table} calm={calm} />}

      {ids.map((id, i) => (
        <Figure
          key={id}
          id={id}
          table={table}
          spot={spots[id]}
          pose={pose(id)}
          nth={i}
          calm={calm}
          still={live || phase === "practice" || phase === "awake" || phase === "lock"}
          enter={since !== null && (phase === "ear" || phase === "practice") ? 1.9 + i * Math.min(0.45, 2.6 / ids.length) - since : null}
          walk={phase === "read" ? `read${view.stretch}` : phase === "blame" && crowd ? `blame${view.stretch}` : ""}
          dark={phase === "awake" && beat < 3 && spots[id].row === "rug"}
        />
      ))}

      {(live || phase === "calm" || phase === "awake") &&
        view.bubbles.map((b, i) => {
          const spot = spots[b.id];
          if (!spot || (phase !== "stretch" && b.text === null)) return null;
          const box = balloonFor(spot, spots, b.text, view.night > 1 && speaking.indexOf(b.id) % 2 === 1);
          const won = gained(b.id);
          return (
            <Words key={b.id} box={box} text={b.text} dots nth={i} calm={calm} behind={phase === "awake" && beat < 3} fell={voided && beat >= 5 + i}>
              {won && !tight && <Won {...won} />}
            </Words>
          );
        })}
      {/* Three on a side: there is no room between the bubbles, so it lands at their feet. */}
      {tight &&
        view.bubbles.map((b) => {
          const won = gained(b.id);
          const spot = spots[b.id];
          return (
            won &&
            spot && (
              <At key={b.id} x={spot.x} y={spot.y - 12} from="middle" z={56}>
                <Won {...won} />
              </At>
            )
          );
        })}
      {turn && <Words box={balloonFor(spots[turn], spots, null, false)} text={null} nth={0} calm={calm} />}
      {phase === "calm" && beat > 0 && view.unsaid?.map((u, i) => spots[u.id] && <Unsaid key={u.id} box={balloonFor(spots[u.id], spots, u.text, false)} text={u.text} nth={i} />)}
      {bonus &&
        ids
          .filter((id) => id in (outcome?.points ?? {}))
          .map((id) => <Beside key={id} spot={spots[id]} n={ALL_OUT * view.times} />)}

      {phase === "fine" && fine && (
        <>
          <Fingers table={table} votes={fine.votes} order={order} times={fined.arms} until={fined.gift} spots={spots} />
          {fine.who && spots[fine.who] && (
            <>
              {(given && fine.to.length ? fine.to : [fine.who]).map((id, i) => {
                const to = spots[given ? id : fine.who!];
                return to && <Bill key={i} x={verdict ? to.x : DESK.x} y={verdict ? to.y + (to.row === "ledge" ? 10 : -to.size * 0.24) : DESK.y + 40} amount={FINE * view.times} calm={calm} shown={verdict} />;
              })}
              {verdict && !given && fine.paid > 0 && <Beside spot={spots[fine.who]} n={-fine.paid} above />}
              {given && fine.to.map((id) => spots[id] && <Beside key={id} spot={spots[id]} n={fine.gets} above />)}
            </>
          )}
        </>
      )}
    </Scene>
  );
}

/** What a line has earned. */
function Won({ n, late, first }: { n: number; late: boolean; first: boolean }) {
  return (
    <span className="shushing-won">
      {late ? <em>late</em> : <Gain n={n} size={3} />}
      {first && <em>first</em>}
    </span>
  );
}

/** Points that have nothing to do with a bubble: over their shoulder, or over their head when everybody is pointing at it. */
function Beside({ spot, n, above }: { spot: Spot; n: number; above?: boolean }) {
  const y = headOf(spot) + (above ? (spot.row === "ledge" ? -58 : -30) : spot.size * 0.24);
  return (
    <At x={spot.x + (above ? 0 : spot.size * 0.4)} y={y} from="middle" z={56}>
      <Gain n={n} size={spot.size > 120 ? 3 : 2.2} />
    </At>
  );
}

function Pencil() {
  return (
    <g>
      <path d="M-62 -22H18V52H-62z" transform="rotate(-6)" fill="#fff1d6" stroke="#22143f" strokeWidth="5" strokeLinejoin="round" />
      <path d="M-48 -6H-8M-48 8H-2" transform="rotate(-6)" stroke="#22143f" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
      <path d="M8 4L46 -74" stroke="#22143f" strokeWidth="15" strokeLinecap="round" />
      <path d="M12 -4L46 -74" stroke="#ffcc3d" strokeWidth="7" strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Morning                                                             */
/* ------------------------------------------------------------------ */

function ReadingTable() {
  return (
    <g>
      <path d="M22 26V84M338 26V84" stroke="#22143f" strokeWidth="24" />
      <path d="M22 26V80M338 26V80" stroke="#7d4d38" strokeWidth="13" />
      <rect x="0" y="0" width="360" height="30" rx="7" fill="#a86a4a" stroke="#22143f" strokeWidth="6" />
    </g>
  );
}

/** Nobody has gone home. Whoever won has been put in charge. */
function Morning({ view, table, owl, clock }: { view: View; table: TableView; owl: React.Ref<OwlHandle>; clock: React.Ref<ClockHandle> }) {
  const { calm } = table;
  const winners = view.winners ?? [];
  const best = Math.max(0, ...Object.values(view.scores));
  // Somebody had just as many points, and more fingers. Then the fingers are shown.
  const close = winners.length > 0 && table.seats.some((s) => !winners.includes(s.id) && (view.scores[s.id] ?? 0) === best);
  const behind = winners.length <= 2 ? winners : [];
  const rest = table.seats.filter((s) => !behind.includes(s.id)).map((s) => s.id);
  const left = Math.ceil(rest.length / 2);
  const many = rest.length > 6;
  const side = (k: number) => Math.min(172, 344 / Math.max(1, k));
  const size = Math.min(170, side(left) * (many ? 1.72 : 1.32));
  const spot = (i: number): Spot => {
    const mine = i < left;
    const k = mine ? left : rest.length - left;
    const j = mine ? i : i - left;
    const gap = side(k);
    return { x: (mine ? 190 : 1026) + (j - (k - 1) / 2) * gap, y: 436 + size * (many ? 0.24 : 0.48), size, row: "front", room: many ? gap * 1.9 : gap - 8, side: mine ? -1 : 1 };
  };
  const most = Math.max(...table.seats.map((s) => ((view.scores[s.id] ?? 0) === best ? (view.fingers[s.id] ?? 0) : 0)));
  const points = (id: PlayerId) => (
    <span className="shushing-score">
      {view.scores[id] ?? 0}
      {close && (view.scores[id] ?? 0) === best && <LittleHands n={view.fingers[id] ?? 0} most={most} />}
    </span>
  );
  return (
    <Scene>
      <WallClock ref={clock} />
      {behind.map((id, i) => {
        const x = DESK.x + (behind.length === 1 || i ? 184 : -184);
        return <Figure key={id} id={id} table={table} spot={{ x, y: DESK.y + 58, size: 196, row: "front", room: 190, side: x > DESK.x ? 1 : -1 }} pose="winner" nth={i} calm={calm} tag={false} onDesk />;
      })}
      <div className="shushing-her" style={{ left: `${DESK.x / 16}rem`, top: `${DESK.y / 16}rem` }}>
        <Owl ref={owl} mode="morning" stage={0} />
      </div>
      <svg className="party-paint" style={{ zIndex: 21 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        <Desk />
        {behind.length < 2 && (
          <g transform={`translate(${DESK.x - 180} ${DESK.y})`}>
            <Lamp off />
          </g>
        )}
      </svg>
      <div className="shushing-her" style={{ left: `${DESK.x / 16}rem`, top: `${DESK.y / 16}rem`, zIndex: 22 }}>
        <OwlWings mode="awake" stage={0} hold={<g transform="translate(34 6) scale(1.15)"><Cup drink="coffee" /></g>} />
      </div>
      {view.woken > 0 && (
        <svg className="party-paint" style={{ zIndex: 23 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
          <g transform={`translate(${DESK.x - 92} ${DESK.y + 2})`}>
            <path d="M0 0V-64" stroke="#22143f" strokeWidth="7" strokeLinecap="round" />
            {Array.from({ length: view.woken }, (_, i) => (
              <path key={i} d="M-24 -7H24V5H-24z" transform={`translate(${i % 2 ? 3 : -2} ${-10 - i * 8}) rotate(${i % 2 ? 5 : -4})`} fill="#fff1d6" stroke="#22143f" strokeWidth="4" strokeLinejoin="round" />
            ))}
            <path d="M-20 0h40" stroke="#22143f" strokeWidth="9" strokeLinecap="round" />
          </g>
        </svg>
      )}
      <At x={DESK.x} y={DESK.y + 58} from="middle" z={24}>
        <p className="shushing-sign">
          Open.
          <br />
          Quiet please.
        </p>
      </At>
      {behind.map((id, i) => (
        <At key={id} x={DESK.x + (behind.length === 1 || i ? 162 : -162)} y={DESK.y + 58} from="middle" z={24}>
          <span className="shushing-plate">
            <Name id={id} table={table} room={126} size={1.5} />
            {points(id)}
          </span>
        </At>
      ))}
      {rest.map((id, i) => (
        <Figure key={id} id={id} table={table} spot={spot(i)} pose={winners.includes(id) ? "winner" : "asleep"} nth={i} calm={calm} lean={winners.includes(id) ? 0 : [-13, 12, 9, -11, 14][i % 5]} tag={false} />
      ))}
      <svg className="party-paint" style={{ zIndex: 25 }} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        {[10, 846].map((x, i) =>
          (i ? rest.length > left : rest.length > 0) ? (
            <g key={x} transform={`translate(${x} 436)`}>
              <ReadingTable />
            </g>
          ) : null,
        )}
      </svg>
      {/* The scores are carved into the edge of the table, the names are under it. */}
      {rest.map((id, i) => (
        <At key={id} x={spot(i).x} y={452} from="middle" z={26}>
          {points(id)}
        </At>
      ))}
      {rest.map((id, i) => (
        <At key={id} x={spot(i).x} y={474 + (many && i % 2 ? 28 : 0)} from="top" z={26}>
          <Name id={id} table={table} room={spot(i).room} size={many ? 1.2 : 1.5} single={many} />
        </At>
      ))}
    </Scene>
  );
}
