/**
 * How each game works, as a three-panel comic strip. The TV plays it before a
 * game that is new to somebody, starring the people in the room; the rules
 * page prints all of them with a stand-in cast.
 *
 * Panels are drawn in units of their own width (cqw), so one strip fits a
 * television and a phone. The captions carry the whole explanation; the
 * pictures only act it out.
 */

import type { CSSProperties, ReactNode } from "react";
import { DOORS, HOT, POINTS as P } from "@/game/constants";
import type { HowtoKey } from "@/game/types";
import { cq } from "@/hub/kit/text";
import { Character, memberOf, type Mood } from "./cast/Character";
import { HotSeat } from "./chair";
import { BangArt, BoxArt, ParcelArt, SpotArt } from "./props";
import { Avatar, cx, fmt } from "./ui";

export type GameKey = Exclude<HowtoKey, "show">;

/** Who acts it out when nobody has joined yet. */
const UNDERSTUDIES = [0, 13, 14, 8] as const;

/* ------------------------------------------------------------------ */
/* Stage directions                                                    */
/* ------------------------------------------------------------------ */

/** Puts something on the panel: centre and bottom edge in percent, size in percent of the panel's width. */
function At({ x, y = 0, size, z, className, children }: { x: number; y?: number; size: number; z?: number; className?: string; children: ReactNode }) {
  return (
    <span className={cx("howto-at", className)} style={{ left: `${x}%`, bottom: `${y}%`, fontSize: cq(`${size}cqw`), zIndex: z }}>
      {children}
    </span>
  );
}

function Say({ x, y, size = 6.4, tail = "down", children }: { x: number; y: number; size?: number; tail?: "down" | "none"; children: ReactNode }) {
  return (
    <At x={x} y={y} size={size} z={3}>
      <span className="howto-say" data-tail={tail}>
        {children}
      </span>
    </At>
  );
}

/** A slip of paper. */
function Note({ x, y, size = 6, turn = 0, tone, z, children }: { x: number; y: number; size?: number; turn?: number; tone?: "lie" | "truth"; z?: number; children: ReactNode }) {
  return (
    <At x={x} y={y} size={size} z={z ?? 2}>
      <span className="howto-note" data-tone={tone} style={{ transform: `rotate(${turn}deg)` }}>
        {children}
      </span>
    </At>
  );
}

function Pts({ x, y, size = 9, bad, children }: { x: number; y: number; size?: number; bad?: boolean; children: ReactNode }) {
  return (
    <At x={x} y={y} size={size} z={4}>
      <span className={cx("font-display howto-pts tabular font-extrabold", bad ? "text-coral" : "text-mint")}>{children}</span>
    </At>
  );
}

/** A points value inside a caption. */
function V({ n }: { n: number }) {
  return <strong className="font-display text-gold tabular font-extrabold whitespace-nowrap">{n < 0 ? `\u2212${fmt(-n)}` : fmt(n)}</strong>;
}

interface Panel {
  caption: ReactNode;
  art: (who: (i: number, x: number, mood: Mood, opts?: { size?: number; y?: number; flip?: boolean }) => ReactNode, color: (i: number) => string, avatar: (i: number) => number) => ReactNode;
}

/* ------------------------------------------------------------------ */
/* The strips                                                          */
/* ------------------------------------------------------------------ */

/** `param` is the number a Dilemma turns on (see DilemmaRound in game/types.ts), or what a call is worth in The Lie Detector. */
const STRIPS: Record<GameKey, (param: number) => [Panel, Panel, Panel]> = {
  fib: () => [
    {
      caption: <>You all get the same strange, true fact, with a hole in it.</>,
      art: (who) => (
        <>
          {who(0, 24, "think", { size: 34 })}
          <Note x={67} y={32} size={7.4} turn={-3}>
            A true fact
            <br />
            about <i className="howto-hole" />
          </Note>
        </>
      ),
    },
    {
      caption: <>Fill the hole with a lie. Make it believable.</>,
      art: (who) => (
        <>
          {who(0, 30, "sly", { size: 36 })}
          <Note x={70} y={36} size={8.3} turn={5} tone="lie">
            JELLYFISH
          </Note>
        </>
      ),
    },
    {
      caption: (
        <>
          Then find the real one: <V n={P.fibTruth} />. Everyone your lie fools: <V n={P.fibFool} />.
        </>
      ),
      art: (who) => (
        <>
          <Note x={25} y={60} size={5.8} turn={-4} tone="lie">
            JELLYFISH
          </Note>
          <Note x={73} y={60} size={5.8} turn={3} tone="truth">
            THE TRUTH ✓
          </Note>
          {who(1, 27, "shock", { size: 29 })}
          {who(2, 73, "win", { size: 27 })}
        </>
      ),
    },
  ],
  read: () => [
    {
      caption: <>A question with no right answer. Say what you honestly think.</>,
      art: (who) => (
        <>
          {who(0, 30, "happy", { size: 34 })}
          <Say x={68} y={54} size={6.2}>
            Pizza, obviously.
          </Say>
        </>
      ),
    },
    {
      caption: <>Then guess what everybody else in the room said.</>,
      art: (who, _c, avatar) => (
        <>
          {who(0, 26, "think", { size: 34 })}
          <At x={69} y={42} size={7.6} z={2}>
            <span className="howto-thought">
              {[1, 2, 3].map((i) => (
                <Avatar key={i} index={avatar(i)} />
              ))}
              <b className="font-display">?</b>
            </span>
          </At>
        </>
      ),
    },
    {
      caption: (
        <>
          Read the room right: up to <V n={P.readTop} />. Nearly right still pays.
        </>
      ),
      art: (who) => (
        <>
          <At x={66} y={10} size={8} z={1}>
            <span className="howto-bars">
              <i style={{ height: "2.2em" }} />
              <i style={{ height: "5.2em" }} data-top />
              <i style={{ height: "1.2em" }} />
            </span>
          </At>
          {who(0, 24, "win", { size: 30 })}
        </>
      ),
    },
  ],
  trust: () => [
    {
      caption: <>You see the category, and nothing else.</>,
      art: (who) => (
        <>
          {who(0, 25, "think", { size: 34 })}
          <Note x={67} y={40} size={8.6} turn={-3}>
            🧀 CHEESE
          </Note>
        </>
      ),
    },
    {
      caption: <>Bet on whose brain you trust with that. Your own is allowed.</>,
      art: (who) => (
        <>
          {who(0, 26, "point", { size: 33 })}
          {who(1, 73, "shock", { size: 33 })}
          <At x={73} y={66} size={13} z={3}>
            🧠
          </At>
        </>
      ),
    },
    {
      caption: (
        <>
          Everyone answers. You&apos;re right: <V n={P.trustRight} />. Your brain is right: <V n={P.trustPaid} /> more.
        </>
      ),
      art: (who) => (
        <>
          {who(0, 28, "win", { size: 31 })}
          {who(1, 72, "win", { size: 31 })}
          <Note x={50} y={52} size={9} turn={4} tone="truth" z={1}>
            ✓
          </Note>
        </>
      ),
    },
  ],
  "dilemma:pot": (n) => [
    {
      caption: <>There&apos;s a pot in the middle. In secret, share it or snatch it.</>,
      art: (who) => (
        <>
          {who(0, 22, "sly", { size: 28 })}
          <At x={50} y={6} size={26} z={1}>
            🍯
          </At>
          {who(1, 78, "sly", { size: 28, flip: true })}
        </>
      ),
    },
    {
      caption: (
        <>
          All share: <V n={P.pot.everyoneShares} /> each. If a few snatch, they take <V n={P.pot.snatch} />.
        </>
      ),
      art: (who) => (
        <>
          {who(0, 28, "win", { size: 32 })}
          <Pts x={28} y={74}>
            +{P.pot.snatch}
          </Pts>
          {who(1, 60, "sad", { size: 24 })}
          {who(2, 84, "sad", { size: 24 })}
        </>
      ),
    },
    {
      caption: (
        <>
          More than {n || "a few"} snatch, and it collapses: <V n={P.pot.collapse} /> each. Sharers get <V n={P.pot.loyal} />.
        </>
      ),
      art: (who) => (
        <>
          <At x={50} y={18} size={48} z={0}>
            <BangArt />
          </At>
          {who(0, 24, "shock", { size: 29 })}
          {who(1, 76, "shock", { size: 29, flip: true })}
        </>
      ),
    },
  ],
  "dilemma:unique": (n) => [
    {
      caption: <>Pick a number from 1 to {n || "the top"}. In secret.</>,
      art: (who) => (
        <>
          {who(0, 26, "think", { size: 33 })}
          <Note x={50} y={50} size={8} turn={-6}>
            2
          </Note>
          <Note x={69} y={36} size={10.5} turn={4}>
            5
          </Note>
          <Note x={88} y={50} size={8} turn={-3}>
            7
          </Note>
        </>
      ),
    },
    {
      caption: <>Same as somebody else? You both get nothing.</>,
      art: (who) => (
        <>
          <Note x={28} y={60} size={8} turn={-4} tone="lie">
            7
          </Note>
          <Note x={72} y={60} size={8} turn={4} tone="lie">
            7
          </Note>
          {who(1, 28, "shock", { size: 29 })}
          {who(2, 72, "shock", { size: 29, flip: true })}
        </>
      ),
    },
    {
      caption: (
        <>
          Alone on it: <V n={P.unique.per} /> times your number. The highest lone wolf adds <V n={P.unique.top} />.
        </>
      ),
      art: (who) => (
        <>
          {who(0, 34, "win", { size: 34 })}
          <Note x={72} y={32} size={12.5} turn={5} tone="truth">
            5
          </Note>
        </>
      ),
    },
  ],
  "dilemma:rob": () => [
    {
      caption: (
        <>
          Rob one person, or stay home for a safe <V n={P.rob.home} />.
        </>
      ),
      art: (who) => (
        <>
          {who(0, 28, "sly", { size: 33 })}
          {who(1, 74, "happy", { size: 27 })}
          <At x={52} y={48} size={13} z={2}>
            👛
          </At>
        </>
      ),
    },
    {
      caption: (
        <>
          Rob them alone and you take <V n={P.rob.steal} />.
        </>
      ),
      art: (who) => (
        <>
          {who(0, 28, "win", { size: 33 })}
          <Pts x={28} y={73}>
            +{P.rob.steal}
          </Pts>
          {who(1, 74, "sad", { size: 27 })}
        </>
      ),
    },
    {
      caption: (
        <>
          Two robbers, one victim? Alarm. You each lose <V n={-P.rob.caught} />, and they get <V n={P.rob.alarm} />.
        </>
      ),
      art: (who) => (
        <>
          <At x={50} y={66} size={13} z={3}>
            🚨
          </At>
          {who(0, 20, "shock", { size: 25 })}
          {who(1, 50, "win", { size: 25 })}
          {who(2, 80, "shock", { size: 25, flip: true })}
        </>
      ),
    },
  ],
  memo: () => [
    {
      caption: <>Everyone gets the same question. Except one of you.</>,
      art: (who) => (
        <>
          <Note x={18.5} y={66} size={3.9} turn={-3}>
            Worst smell?
          </Note>
          <Note x={50} y={66} size={3.9} turn={2}>
            Worst smell?
          </Note>
          <Note x={81.5} y={66} size={3.9} turn={-2} tone="lie">
            Best snack?
          </Note>
          {who(1, 18.5, "idle", { size: 24 })}
          {who(2, 50, "idle", { size: 24 })}
          {who(0, 81.5, "idle", { size: 24 })}
        </>
      ),
    },
    {
      caption: <>Answer yours. The odd one out has no idea it&apos;s them.</>,
      art: (who) => (
        <>
          <Say x={24} y={62} size={6.6}>
            Wet dog
          </Say>
          <Say x={72} y={62} size={6.6}>
            Cheese puffs
          </Say>
          {who(1, 24, "happy", { size: 28 })}
          {who(0, 72, "happy", { size: 28 })}
        </>
      ),
    },
    {
      caption: (
        <>
          Up goes the real question. Spot the odd one: <V n={P.memoSpot} />. Blend in: up to <V n={P.memoBlend} />.
        </>
      ),
      art: (who) => (
        <>
          {who(1, 22, "point", { size: 27 })}
          {who(0, 74, "shock", { size: 32 })}
          <At x={50} y={66} size={13} z={2}>
            👀
          </At>
        </>
      ),
    },
  ],
  face: () => [
    {
      caption: <>Finish the thought. Be as funny as you can.</>,
      art: (who) => (
        <>
          {who(0, 24, "sly", { size: 33 })}
          <Note x={67.5} y={38} size={5.2} turn={-2}>
            The worst thing to
            <br />
            whisper in an elevator: <i className="howto-hole" />
          </Note>
        </>
      ),
    },
    {
      caption: (
        <>
          Vote for the best one. Every vote pays its author <V n={P.faceVote} />.
        </>
      ),
      art: (who) => (
        <>
          <Note x={50} y={62} size={7.2} turn={2}>
            “Going down?” ♥♥
          </Note>
          {who(1, 28, "win", { size: 27 })}
          {who(2, 72, "win", { size: 27 })}
        </>
      ),
    },
    {
      caption: (
        <>
          Guess who wrote the winner: <V n={P.faceSpot} />. If it&apos;s yours, don&apos;t smile.
        </>
      ),
      art: (who) => (
        <>
          {who(1, 22, "point", { size: 27 })}
          {who(0, 70, "deadpan", { size: 36 })}
        </>
      ),
    },
  ],
  doors: () => [
    {
      caption: (
        <>
          Behind every door there&apos;s more loot: <V n={DOORS.loot[0]} />, then more, up to <V n={DOORS.loot[DOORS.loot.length - 1]} />.
        </>
      ),
      art: (who) => (
        <>
          <At x={70} y={6} size={50} z={0}>
            <span aria-hidden className="block leading-none">
              🚪
            </span>
          </At>
          {who(0, 28, "sly", { size: 32 })}
        </>
      ),
    },
    {
      caption: <>Before each one, in secret: run with your bag, or stay. The bigger the crowd, the likelier the alarm.</>,
      art: (who) => (
        <>
          {who(1, 20, "sly", { size: 24 })}
          {who(2, 42, "sly", { size: 24 })}
          {who(0, 80, "wave", { size: 28 })}
          <At x={80} y={70} size={10.5} z={3}>
            💰
          </At>
        </>
      ),
    },
    {
      caption: <>If the alarm goes off, everyone still inside loses the lot.</>,
      art: (who) => (
        <>
          <At x={50} y={64} size={13.5} z={3}>
            🚨
          </At>
          {who(1, 30, "shock", { size: 29 })}
          {who(2, 70, "shock", { size: 29, flip: true })}
        </>
      ),
    },
  ],
  sort: () => [
    {
      caption: <>Things land on your phone, one by one. Left pile or right pile?</>,
      art: (who) => (
        <>
          <Note x={50} y={62} size={7.6}>
            Banana
          </Note>
          <Note x={20} y={24} size={5.6} turn={-3}>
            ← 🍎 Fruit
          </Note>
          <Note x={79} y={24} size={5.4} turn={3}>
            Phone 📱 →
          </Note>
          {who(0, 50, "think", { size: 26 })}
        </>
      ),
    },
    {
      caption: (
        <>
          Right pays <V n={P.sortRight} />. Wrong costs <V n={P.sortWrong} />.
        </>
      ),
      art: (who) => (
        <>
          {who(0, 28, "win", { size: 30 })}
          <Pts x={28} y={74}>
            +{P.sortRight}
          </Pts>
          {who(1, 72, "sad", { size: 30 })}
          <Pts x={72} y={74} bad>
            {`\u2212${P.sortWrong}`}
          </Pts>
        </>
      ),
    },
    {
      caption: <>There isn&apos;t much time. Don&apos;t think.</>,
      art: (who) => (
        <>
          <At x={50} y={62} size={14} z={3}>
            ⏱️
          </At>
          {who(0, 24, "shock", { size: 26 })}
          {who(1, 50, "shock", { size: 26 })}
          {who(2, 76, "shock", { size: 26 })}
        </>
      ),
    },
  ],
  hot: () => [
    {
      caption: <>Hold the parcel and it pays you. More with every second.</>,
      art: (who) => (
        <>
          {who(0, 32, "win", { size: 34 })}
          <At x={70} y={14} size={28} z={2}>
            <ParcelArt heat={0.2} />
          </At>
          <Pts x={70} y={74} size={7.6}>
            +20 +35 +50
          </Pts>
        </>
      ),
    },
    {
      caption: <>Tap a name to throw it. It can&apos;t come straight back.</>,
      art: (who) => (
        <>
          {who(0, 22, "point", { size: 30 })}
          <At x={50} y={58} size={19} z={2} className="howto-lob">
            <ParcelArt heat={0.5} />
          </At>
          {who(1, 78, "shock", { size: 30 })}
        </>
      ),
    },
    {
      caption: (
        <>
          It goes off when it likes. Whoever&apos;s holding it loses what it paid, and <V n={HOT.blast} /> more.
        </>
      ),
      art: (who) => (
        <>
          <At x={42} y={2} size={72} z={0}>
            <BangArt />
          </At>
          {who(1, 42, "shock", { size: 32 })}
          {who(0, 84, "win", { size: 22 })}
        </>
      ),
    },
  ],
  hide: () => [
    {
      caption: <>Hide. Nobody sees where, so keep your face still.</>,
      art: (who) => (
        <>
          <At x={24} y={6} size={30} z={1}>
            <SpotArt spot="wardrobe" />
          </At>
          <At x={77} y={6} size={28} z={1}>
            <SpotArt spot="bed" />
          </At>
          {who(0, 51, "sly", { size: 27 })}
        </>
      ),
    },
    {
      caption: (
        <>
          Tell the room where you are. Lies are welcome: <V n={P.hideDecoy} /> for each person you send the wrong way.
        </>
      ),
      art: (who) => (
        <>
          {who(0, 26, "happy", { size: 32 })}
          <Say x={67} y={53} size={6.4}>
            I&apos;m in the clock. Honest.
          </Say>
        </>
      ),
    },
    {
      caption: (
        <>
          The most suspected places get opened. Find someone: <V n={P.hideFind} />. Never found: <V n={P.hideSafe} />.
        </>
      ),
      art: (who) => (
        <>
          <At x={66} y={6} size={36} z={0}>
            <SpotArt spot="wardrobe" open />
          </At>
          {who(1, 26, "point", { size: 29 })}
          {who(0, 70, "shock", { size: 26 })}
        </>
      ),
    },
  ],
  gift: () => [
    {
      caption: <>Look in your box. Is it treasure or junk? Nobody else knows.</>,
      art: (who, color) => (
        <>
          {who(0, 28, "think", { size: 33 })}
          <At x={70} y={8} size={30} z={2}>
            <BoxArt color={color(0)} open inside="🧦" />
          </At>
        </>
      ),
    },
    {
      caption: <>Say something about it. Sell your junk. Put them off your treasure.</>,
      art: (who, color) => (
        <>
          {who(0, 24, "sly", { size: 31 })}
          <At x={52} y={6} size={17} z={2}>
            <BoxArt color={color(0)} />
          </At>
          <Say x={67} y={53} size={6.4}>
            You&apos;ll use it every day.
          </Say>
        </>
      ),
    },
    {
      caption: (
        <>
          Take someone else&apos;s. Treasure: <V n={P.giftGood} />. Junk: <V n={-P.giftJunk} />, and <V n={P.giftSold} /> to the liar.
        </>
      ),
      art: (who, color) => (
        <>
          {who(1, 32, "sad", { size: 32 })}
          <At x={60} y={6} size={24} z={2}>
            <BoxArt color={color(0)} open inside="🧦" />
          </At>
          {who(0, 86, "win", { size: 21 })}
        </>
      ),
    },
  ],
  detector: (worth) => [
    {
      caption: <>Take the chair. The TV says something about you, and your phone tells you if it&apos;s true.</>,
      art: (_who, _color, avatar) => (
        <>
          <At x={30} y={2} size={48}>
            <HotSeat sitter={avatar(0)} mood="shock" wired />
          </At>
          <Note x={77} y={34} size={7} turn={4}>
            You once
            <br />
            ate glue.
          </Note>
        </>
      ),
    },
    {
      caption: <>Swear that it&apos;s true, or swear that it&apos;s a lie. Say it out loud. Keep a straight face.</>,
      art: (_who, _color, avatar) => (
        <>
          <At x={30} y={2} size={48}>
            <HotSeat sitter={avatar(0)} mood="deadpan" needle="doubt" wired />
          </At>
          <Say x={76} y={42} size={7.4}>
            It&apos;s true.
            <br />I swear.
          </Say>
        </>
      ),
    },
    {
      caption: (
        <>
          Everyone else calls it. Right{worth > 0 && <>: <V n={worth} /></>}. Wrong, and the chair gets paid instead.
        </>
      ),
      art: (who, _color, avatar) => (
        <>
          <At x={50} y={2} size={42}>
            <HotSeat sitter={avatar(0)} mood="sly" />
          </At>
          {who(1, 14, "point", { size: 21 })}
          {who(2, 86, "point", { size: 21, flip: true })}
          <Note x={14} y={56} size={6.4} turn={-4} tone="lie">
            LIE
          </Note>
          <Note x={86} y={56} size={6.4} turn={4} tone="truth">
            TRUE
          </Note>
        </>
      ),
    },
  ],
};

export function captionsOf(key: GameKey, param = 0): ReactNode[] {
  return STRIPS[key](param).map((p) => p.caption);
}

/** Seconds after the strip appears that each panel lands, so that it can be told as well as shown. */
export const PANEL_AT = [0.2, 4, 8] as const;

/**
 * The strip itself. `cast` is a list of characters, most important first.
 * With `told`, the panels arrive one at a time.
 */
export function HowtoStrip({
  game,
  param = 0,
  cast = [],
  tone,
  told = false,
  from = 0,
  className,
}: {
  game: GameKey;
  param?: number;
  cast?: readonly number[];
  tone: string;
  told?: boolean;
  /** Seconds to hold everything back. */
  from?: number;
  className?: string;
}) {
  const roster = [...new Set([...cast, ...UNDERSTUDIES])].slice(0, 4);
  const avatar = (i: number) => roster[i] ?? 0;
  const who: Parameters<Panel["art"]>[0] = (i, x, mood, { size = 30, y = 3, flip } = {}) => (
    <At x={x} y={y} size={size * 0.9} z={1}>
      <Character index={avatar(i)} mood={mood} flip={flip} />
    </At>
  );
  return (
    <ol className={cx("howto-strip", className)}>
      {STRIPS[game](param).map((panel, i) => (
        <li key={i} className={cx("howto-panel", told && "animate-pop")} style={told ? { animationDelay: `${from + PANEL_AT[i]}s` } : undefined}>
          <div className="howto-art" style={{ "--tone": tone } as CSSProperties} aria-hidden>
            {panel.art(who, (k) => memberOf(avatar(k)).color, avatar)}
          </div>
          <p className="howto-caption">
            <span className="howto-no" aria-hidden>
              {i + 1}
            </span>
            <span>{panel.caption}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}
