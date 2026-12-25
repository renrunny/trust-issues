"use client";

/**
 * The Dilemma. Three little plays with one rule in common: everybody holds
 * their choice in front of them, everybody turns it over at the same moment,
 * and then you see what it did.
 */

import type { ReactNode } from "react";
import { POINTS } from "@/game/constants";
import type { Beat, DilemmaKind, DilemmaView, PlayerId, RoundView } from "@/game/types";
import { Character, memberOf, type Mood } from "@/components/cast/Character";
import { BangArt } from "@/components/props";
import { BellArt, CoinArt, HouseArt, LootArt, masked, PotArt, ShareArt, SnatchArt, wolfish } from "@/components/quick-art";
import { Avatar, cx, signed } from "@/components/ui";
import { after, PhoneCue, sizeFor, TimedHead, useLater, useTv, vars } from "./bits";
import { BEAT_TIMING } from "../timing";
import { Huddle, Lineup, numberWord, packCrowd, packRows, Plate, plateType, STAGE, type Dress, type Part } from "./quick";
import { Scores } from "./Scores";

type DilemmaRoundView = RoundView & DilemmaView;
type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;
type Choices = Record<PlayerId, string | null>;

/** Seconds into each beat. */
export const DILEMMA_TIMING = {
  /** Every card turns over. */
  flip: BEAT_TIMING.dilemmaFlip,
  /** The consequence. */
  fallout: BEAT_TIMING.dilemmaFallout,
} as const;

const TITLES: Record<DilemmaKind, { name: string; pitch: string }> = {
  pot: { name: "The Pot", pitch: "Share it, or snatch it." },
  unique: { name: "Lone Wolf", pitch: "Pick a number nobody else picks." },
  rob: { name: "Pickpocket", pitch: "Rob somebody, or stay home." },
};

const DRESS: Record<DilemmaKind, Dress | undefined> = { pot: undefined, unique: wolfish, rob: masked };

function lower(n: number): string {
  return numberWord(n).toLowerCase();
}

/* ------------------------------------------------------------------ */
/* Choosing                                                            */
/* ------------------------------------------------------------------ */

function Num({ n }: { n: number }) {
  return <strong className={cx("font-display text-[1.35em]", n < 0 ? "text-[#ff9aab]" : "text-mint")}>{signed(n)}</strong>;
}

function rules(round: DilemmaRoundView): Array<{ art: ReactNode; when: string; then: ReactNode }> {
  const m = round.mult;
  if (round.sub === "pot") {
    const P = POINTS.pot;
    const n = round.param;
    return [
      { art: <ShareArt />, when: "Everybody shares", then: <><Num n={P.everyoneShares * m} /> each</> },
      { art: <SnatchArt />, when: n === 1 ? "One snatches" : `Up to ${lower(n)} snatch`, then: <><Num n={P.snatch * m} />, others <Num n={P.sucker * m} /></> },
      { art: <PotArt state="smashed" style={{ fontSize: "4.2rem" }} />, when: `${numberWord(n + 1)} or more`, then: <><Num n={P.collapse * m} />, others <Num n={P.loyal * m} /></> },
    ];
  }
  if (round.sub === "unique") {
    const P = POINTS.unique;
    return [
      { art: <NumberArt n={round.param - 1} />, when: "Only you have it", then: <><strong className="font-display text-mint text-[1.35em]">{P.per * m}</strong> x your number</> },
      { art: <NumberArt n={round.param} crowned />, when: "Highest lone wolf", then: <><Num n={P.top * m} /> on top</> },
      { art: <NumberArt n={2} twin />, when: "Two have the same", then: <>Nothing for either</> },
    ];
  }
  const P = POINTS.rob;
  return [
    { art: <HouseArt />, when: "Stay home", then: <Num n={P.home * m} /> },
    { art: <LootArt />, when: "Rob somebody", then: <><Num n={P.steal * m} /> from them</> },
    { art: <BellArt />, when: "Two rob the same", then: <><Num n={P.caught * m} />, victim <Num n={P.alarm * m} /></> },
  ];
}

function NumberArt({ n, crowned, twin }: { n: number; crowned?: boolean; twin?: boolean }) {
  return (
    <span className="dilemma-number" data-crowned={crowned || undefined} data-twin={twin || undefined}>
      <b>{n}</b>
      {twin && <b>{n}</b>}
    </span>
  );
}

function Choose({ round }: { round: DilemmaRoundView }) {
  const t = TITLES[round.sub];
  const done = new Set(round.done);
  const ids = round.participants;
  const part = (id: PlayerId, i: number) => ({ mood: (done.has(id) ? "sly" : "think") as Mood, dress: DRESS[round.sub], className: "animate-pop stagger", style: vars({ "--i": i }) });
  const half = Math.ceil(ids.length / 2);
  return (
    <div className="flex flex-1 flex-col">
      <TimedHead clock={7}>
        <div className="flex items-center gap-7">
          <h1 className="font-display text-gold animate-pop text-[5.4rem] leading-none font-extrabold whitespace-nowrap" style={{ transformOrigin: "0 50%" }}>
            {t.name}
          </h1>
          <div>
            <p className="text-[2.1rem] leading-tight font-extrabold">{round.sub === "unique" ? `Pick a number, 1 to ${round.param}.` : t.pitch}</p>
            <PhoneCue size={1.6} className="mt-2">
              Choose in secret.
            </PhoneCue>
          </div>
        </div>
      </TimedHead>
      <ul className="mt-4 grid grid-cols-3 gap-3" aria-label={`What it pays${round.mult > 1 ? `, already times ${round.mult}` : ""}`}>
        {rules(round).map((r, i) => (
          <li key={i} className="dilemma-rule animate-rise stagger" style={vars({ "--i": i * 2 })}>
            <span className="grid w-[5rem] flex-none place-items-center text-[4.8rem]" aria-hidden>
              {r.art}
            </span>
            <span className="min-w-0">
              <span className="block text-[1.7rem] leading-tight font-extrabold whitespace-nowrap">{r.when}</span>
              <span className="mt-[0.1rem] block text-[1.5rem] leading-tight font-bold whitespace-nowrap">{r.then}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="quick-stage flex flex-1 items-end justify-center">
        {round.sub === "pot" ? (
          <>
            <Camp ids={ids.slice(0, half)} width={29} crowd={ids.length > 6} part={part} />
            <PotArt className="mx-2 mb-[0.6rem]" style={{ fontSize: "13rem" }} />
            <Camp ids={ids.slice(half)} width={29} crowd={ids.length > 6} part={part} />
          </>
        ) : (
          <Lineup ids={ids} most={9.8} part={part} />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Everybody turns over                                                */
/* ------------------------------------------------------------------ */

function CardFace({ sub, choice, size, width, low }: { sub: DilemmaKind; choice: string | null; size: number; width: number; /** A card that is wider than it is tall. */ low?: boolean }) {
  const { who } = useTv();
  const word = (text: string) => (
    <span className="-mb-[0.14em] max-w-full truncate pb-[0.14em] leading-none font-extrabold" style={{ fontSize: `${plateType(text.length * 1.12, width, Math.max(1.3, size * 0.19))}rem` }}>
      {text}
    </span>
  );
  if (choice === null)
    return (
      <span className="dilemma-face" data-tone="froze">
        <span className="font-display leading-none font-extrabold" style={{ fontSize: `${size * 0.55}rem` }}>?</span>
        {word("Froze")}
      </span>
    );
  if (sub === "pot")
    return (
      <span className="dilemma-face" data-tone={choice === "snatch" ? "bad" : "good"}>
        {choice === "snatch" ? <SnatchArt style={{ fontSize: `${size * 0.6}rem` }} /> : <ShareArt style={{ fontSize: `${size * 0.6}rem` }} />}
        {word(choice === "snatch" ? "SNATCH" : "SHARE")}
      </span>
    );
  if (sub === "unique")
    return (
      <span className="dilemma-face" data-tone="gold">
        <span className="font-display leading-none font-extrabold" style={{ fontSize: `${size * 0.86}rem` }}>
          {choice}
        </span>
      </span>
    );
  if (choice === "home")
    return (
      <span className="dilemma-face" data-tone="good">
        <HouseArt style={{ fontSize: `${size * 0.6}rem` }} />
        {word("Home")}
      </span>
    );
  if (low)
    return (
      <span className="dilemma-face" data-tone="bad">
        <span className="flex items-center gap-[0.4rem]">
          <span className="sr-only">Robs</span>
          <LootArt style={{ fontSize: `${size * 0.4}rem` }} />
          <Avatar index={who(choice).avatar} style={{ fontSize: `${size * 0.27}rem` }} />
        </span>
        {word(who(choice).name)}
      </span>
    );
  return (
    <span className="dilemma-face" data-tone="bad">
      {word("Robs")}
      <Avatar index={who(choice).avatar} style={{ fontSize: `${size * 0.235}rem` }} />
      {word(who(choice).name)}
    </span>
  );
}

/** What the choice does to a face, before anybody knows how it turned out. */
function moodOf(sub: DilemmaKind, choice: string | null): Mood {
  if (choice === null) return "asleep";
  if (sub === "unique") return "idle";
  return choice === "share" || choice === "home" ? "happy" : "sly";
}

/** What the cards add up to. The consequences are for the next beat. */
function count(sub: DilemmaKind, choices: Choices): string {
  const all = Object.values(choices).filter((c): c is string => c !== null);
  if (all.length === 0) return "Nobody moved a muscle.";
  if (sub === "pot") {
    const n = all.filter((c) => c === "snatch").length;
    return n === 0 ? "Not a single snatcher." : n === all.length && n > 1 ? "Snatchers. All of you." : `${numberWord(n)} ${n === 1 ? "snatcher" : "snatchers"}.`;
  }
  if (sub === "rob") {
    const n = all.filter((c) => c !== "home").length;
    return n === 0 ? "Everybody stayed home." : `${numberWord(n)} ${n === 1 ? "thief" : "thieves"} out tonight.`;
  }
  const same = all.length - new Set(all).size;
  return same === 0 ? "All different. Remarkable." : "Somebody has company.";
}

function ChoicesBeat({ round, beat }: { round: DilemmaRoundView; beat: BeatOf<"dilemmaChoices"> }) {
  const { who } = useTv();
  const open = useLater(DILEMMA_TIMING.flip + 0.25);
  const ids = Object.keys(beat.choices);
  const n = ids.length;
  const rows = n > 7 ? [ids.slice(0, Math.ceil(n / 2)), ids.slice(Math.ceil(n / 2))] : [ids];
  const cell = Math.min(rows.length > 1 ? 15 : 19, STAGE / rows[0].length);
  const deep = rows.length > 1;
  const card = deep ? 8.4 : Math.min(11.4, cell * 0.68);
  const tall = deep ? 5.8 : card * 1.04;
  const figure = deep ? 6 : card * 1.1;
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="font-display h-[3.7rem] text-center text-[3.4rem] leading-none font-extrabold" role="status">
        <span key={String(open)} className="animate-pop inline-block">{open ? count(round.sub, beat.choices) : "All together now…"}</span>
      </h1>
      <div className="quick-stage flex flex-1 flex-col justify-end gap-[0.2rem]">
        {rows.map((row, r) => (
          <ul key={r} className="flex items-end justify-center">
            {row.map((id) => {
              const p = who(id);
              const choice = beat.choices[id];
              // The card starts right under the chin, wherever this one keeps it.
              const { y, s } = memberOf(p.avatar).face;
              const chin = 1.27 - (y + 46 * s + 14) / 200;
              return (
                <li key={id} className="dilemma-holder" style={{ width: `${cell}rem` }}>
                  <Character index={p.avatar} mood={open ? moodOf(round.sub, choice) : "deadpan"} costume={DRESS[round.sub]} style={{ fontSize: `${figure}rem` }} />
                  {/* Every card turns over at the same moment: that is the whole point of the round. */}
                  <span className="dilemma-card" style={{ width: `${card}rem`, height: `${tall}rem`, marginTop: `${-chin * figure}rem`, ...after(DILEMMA_TIMING.flip) }}>
                    <span className="dilemma-face dilemma-back" aria-hidden>
                      <span className="font-display font-extrabold" style={{ fontSize: `${tall * 0.6}rem` }}>?</span>
                    </span>
                    <CardFace sub={round.sub} choice={choice} size={deep ? 5.6 : card} width={card} low={deep} />
                  </span>
                  <Plate id={id} width={cell - 0.4} most={deep ? 1.4 : 1.9} style={{ marginTop: "-0.3rem" }} />
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What it did                                                         */
/* ------------------------------------------------------------------ */

function Tag({ children, tone, size = 2.4, className }: { children: ReactNode; tone: "mint" | "coral" | "paper"; size?: number; className?: string }) {
  return (
    <span className={cx("quick-points animate-pop", `tv-${tone}`, className)} style={{ fontSize: `${size}rem` }}>
      {children}
    </span>
  );
}

/* ---- The Pot ---- */

/** One side of the pot: with their names if there is room for them, and shoulder to shoulder if there isn't. */
function Camp({ ids, width, crowd, part }: { ids: PlayerId[]; width: number; crowd: boolean; part: (id: PlayerId, i: number) => Part }) {
  if (!crowd) return <Lineup ids={ids} width={width} most={11} part={part} />;
  return (
    <div className="mb-[0.6rem]" style={{ width: `${width}rem` }}>
      <Huddle ids={ids} pack={packCrowd(Math.max(2, ids.length), width + 1, 14.4, 9)} part={part} />
    </div>
  );
}

function PotOutcome({ round, choices, known }: { round: DilemmaRoundView; choices: Choices; known: boolean }) {
  const ids = Object.keys(choices);
  const m = round.mult;
  const P = POINTS.pot;
  const snatchers = ids.filter((id) => choices[id] === "snatch");
  const sharers = ids.filter((id) => choices[id] === "share");
  const froze = ids.filter((id) => choices[id] === null);
  const smashed = snatchers.length > round.param;
  const taken = snatchers.length > 0 && !smashed;
  const calmNight = snatchers.length === 0;
  const pot = calmNight ? 15 : 13;
  // Everybody gets the same room, whichever side they are on.
  const slot = (STAGE - pot - 8) / Math.max(1, ids.length);
  const camp = (who: PlayerId[], pts: number, mood: Mood) =>
    who.length > 0 && (
      <div className="relative">
        <Camp
          ids={who}
          width={Math.max(ids.length > 6 ? 8 : 12, slot * who.length)}
          crowd={ids.length > 6}
          part={(id) => ({ mood: choices[id] === null ? "asleep" : known ? mood : choices[id] === "snatch" ? "sly" : "happy", tone: known && pts < 0 ? "coral" : undefined })}
        />
        {known && (
          <span className="absolute inset-x-0 top-[-0.6rem] flex justify-center">
            <Tag tone={pts > 0 ? "mint" : pts < 0 ? "coral" : "paper"} size={pts > 0 && mood === "win" ? 3 : 2.3}>
              {signed(pts)}
              {who.length > 1 && " each"}
            </Tag>
          </span>
        )}
      </div>
    );
  if (calmNight) {
    const half = Math.ceil(ids.length / 2);
    const crowd = (list: PlayerId[]) => (
      <Camp ids={list} width={30} crowd={ids.length > 6} part={(id) => ({ mood: choices[id] === null ? "asleep" : known ? "win" : "happy" })} />
    );
    return (
      <div className="flex items-end justify-center">
        {crowd(ids.slice(0, half))}
        <span className="relative flex justify-center px-1 pb-[0.6rem]">
          <PotArt style={{ fontSize: `${pot}rem` }} />
          {known && sharers.length > 0 && <Tag tone="mint" size={3}>{signed(P.everyoneShares * m)} each</Tag>}
        </span>
        {crowd(ids.slice(half))}
      </div>
    );
  }
  return (
    <div className="flex items-end justify-center gap-3">
      {camp(froze, 0, "asleep")}
      {camp(sharers, (smashed ? P.loyal : P.sucker) * m, smashed ? "win" : "sad")}
      <span className="relative flex w-[15rem] flex-none justify-center pb-[0.6rem]">
        {taken && (
          <span className="absolute bottom-[0.8rem] left-[1rem] flex gap-2 text-[1.9rem]" aria-hidden>
            <CoinArt /> <CoinArt style={{ marginTop: "0.5rem" }} />
          </span>
        )}
        {smashed && known && <BangArt className="dilemma-bang" style={{ fontSize: "19rem" }} />}
        <span className={taken ? "dilemma-grab" : smashed && !known ? "dilemma-strain" : undefined} style={taken ? after(DILEMMA_TIMING.fallout - 0.3) : undefined}>
          <PotArt state={smashed && known ? "smashed" : "full"} style={{ fontSize: `${pot}rem` }} />
        </span>
      </span>
      {camp(snatchers, (smashed ? P.collapse : P.snatch) * m, smashed ? "shock" : "win")}
    </div>
  );
}

/* ---- Lone Wolf ---- */

function WolfOutcome({ round, choices, known }: { round: DilemmaRoundView; choices: Choices; known: boolean }) {
  const { who } = useTv();
  const all = useLater(DILEMMA_TIMING.fallout + 0.7);
  const m = round.mult;
  const P = POINTS.unique;
  const cols = Array.from({ length: round.param }, (_, i) => Object.keys(choices).filter((id) => choices[id] === String(i + 1)));
  const froze = Object.keys(choices).filter((id) => choices[id] === null);
  const top = cols.reduce((best, c, i) => (c.length === 1 ? i : best), -1);
  // The moon behind the winner is wider than a rock, and has to stay on the stage.
  const cell = Math.min(14, (STAGE - 3.4 - (froze.length ? 9 : 0)) / round.param);
  const listed = froze.length > 3 ? froze.slice(0, 2) : froze;
  const most = Math.max(1, ...cols.map((c) => c.length));
  const rise = 8.6 / round.param;
  return (
    <div className="flex items-end justify-center">
      {froze.length > 0 && (
        <ul className="mr-3 flex w-[8rem] flex-col items-center gap-1" aria-label="Froze">
          {listed.map((id) => (
            <li key={id} className="flex flex-col items-center">
              <Character index={who(id).avatar} mood="asleep" style={{ fontSize: froze.length > 1 ? "4rem" : "6rem" }} />
              <Plate id={id} width={8} most={1.3} />
            </li>
          ))}
          {froze.length > listed.length && <li className="text-center text-[1.4rem] leading-tight font-bold">and {lower(froze.length - listed.length)} more</li>}
        </ul>
      )}
      {cols.map((here, i) => {
        const lone = here.length === 1;
        const crash = here.length > 1;
        const size = Math.min(lone ? 8.6 : 7, (cell + 1.4) / (1 + (Math.min(here.length, 3) - 1) * 0.62) / (crash ? 1 : 1.05));
        const pts = P.per * (i + 1) * m + (i === top ? P.top * m : 0);
        const howls = i === top && all;
        return (
          <div key={i} className="relative flex flex-col items-center" style={{ width: `${cell}rem`, zIndex: i === top ? 2 : 1 }}>
            {howls && <span className="dilemma-moon animate-rise" aria-hidden style={{ width: "13rem", height: "13rem" }} />}
            <span className="relative z-[1] flex justify-center" style={{ height: `${size * 1.18}rem` }}>
              {here.map((id, k) => (
                <span
                  key={id}
                  className={cx("absolute bottom-[-0.09em]", crash && known && "dilemma-tumble")}
                  style={{
                    fontSize: `${size}rem`,
                    left: `${((k - (here.length - 1) / 2) * Math.min(0.62, (cell + 1.4 - size) / size / Math.max(1, here.length - 1))) - 0.62}em`,
                    zIndex: here.length - k,
                    ...vars({ "--way": k % 2 ? 1 : -1 }),
                  }}
                >
                  <Character index={who(id).avatar} mood={crash && known ? "shock" : howls ? "win" : lone && known ? "happy" : "idle"} costume={wolfish} />
                  <span className="sr-only">{who(id).name}</span>
                </span>
              ))}
              {crash && known && <BangArt className="dilemma-bang" style={{ fontSize: `${Math.min(11, cell)}rem` }} />}
              {known && lone && (i !== top || all) && <Tag tone="mint" size={i === top ? 2.7 : 1.9} className="bottom-[calc(100%-0.2rem)]!">{signed(pts)}</Tag>}
              {known && crash && <Tag tone="paper" size={1.9} className="bottom-[calc(100%-0.2rem)]!">0</Tag>}
            </span>
            {here.length > 0 && (
              <span className="z-[3] mb-[-0.7rem] flex flex-col items-center">
                {here.length === 1 ? (
                  <Plate id={here[0]} width={cell - 0.3} most={1.7} tone={howls ? "gold" : undefined} style={{ marginTop: "-0.4rem" }} />
                ) : (
                  <span className="tv-placard quick-plate" data-tone={known ? "coral" : undefined} style={{ marginTop: "-0.4rem", maxWidth: `${cell - 0.3}rem` }}>
                    {(most > 3 ? here.slice(0, 2) : here).map((id) => (
                      <span key={id} className="block truncate text-[1.25rem] leading-[1.15] font-extrabold">
                        {who(id).name}
                      </span>
                    ))}
                    {most > 3 && here.length > 2 && <span className="block text-[1.25rem] leading-[1.15] font-extrabold">and {lower(here.length - 2)} more</span>}
                  </span>
                )}
              </span>
            )}
            <span className="dilemma-rock" data-empty={here.length === 0 || undefined} data-top={howls || undefined} style={{ height: `${4.4 + i * rise}rem` }}>
              {i + 1}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ---- Pickpocket ---- */

type Job =
  | { kind: "theft"; victim: PlayerId; robbers: PlayerId[]; width: number }
  | { kind: "alarm"; victim: PlayerId; robbers: PlayerId[]; width: number }
  | { kind: "home" | "froze"; ids: PlayerId[]; width: number };

function jobsOf(choices: Choices): Job[] {
  const ids = Object.keys(choices);
  const jobs: Job[] = [];
  for (const victim of ids) {
    const robbers = ids.filter((id) => choices[id] === victim);
    if (robbers.length === 1) jobs.push({ kind: "theft", victim, robbers, width: 2.35 });
    if (robbers.length > 1) jobs.push({ kind: "alarm", victim, robbers, width: 1.9 + robbers.length * 0.78 });
  }
  jobs.sort((a, b) => Number(b.kind === "alarm") - Number(a.kind === "alarm"));
  const home = ids.filter((id) => choices[id] === "home" && !ids.some((r) => choices[r] === id));
  const froze = ids.filter((id) => choices[id] === null && !ids.some((r) => choices[r] === id));
  if (home.length) jobs.push({ kind: "home", ids: home, width: Math.max(1.9, 0.5 + home.length * 0.8) });
  if (froze.length) jobs.push({ kind: "froze", ids: froze, width: Math.max(1.3, 0.5 + froze.length * 0.8) });
  return jobs;
}

function RobOutcome({ round, choices, known, height }: { round: DilemmaRoundView; choices: Choices; known: boolean; height: number }) {
  const { who } = useTv();
  const P = POINTS.rob;
  const m = round.mult;
  const { rows, size } = packRows(jobsOf(choices), height, 4.2, 11);
  const name = (id: PlayerId) => who(id).name;
  const listed = (list: readonly PlayerId[]) => (list.length < 3 ? list.map(name).join(" and ") : `${numberWord(list.length)} people`);
  const figure = (id: PlayerId, x: number, mood: Mood, extra: { dress?: Dress; z?: number; className?: string; way?: number } = {}) => (
    <span key={`${id}-${x}`} className={cx("trust-figure", extra.className)} style={{ left: `${x - 0.62}em`, zIndex: extra.z ?? 1, ...vars({ "--way": extra.way ?? 1 }) }}>
      <Character index={who(id).avatar} mood={mood} costume={extra.dress} />
      <span className="sr-only">{name(id)}</span>
    </span>
  );
  /** A thing in the scene. `x` is its middle, everything in figures. */
  const thing = (art: ReactNode, x: number, y: number, big: number, z: number, className?: string) => (
    <span className="absolute" style={{ left: `${x - big / 2}em`, bottom: `${y}em`, zIndex: z }}>
      <span className={cx("block", className)} style={{ fontSize: `${big}em` }}>
        {art}
      </span>
    </span>
  );
  const scene = (job: Job, key: number) => {
    let picture: ReactNode;
    let lines: [string, string];
    let tone: "mint" | "coral" | undefined;
    const tags: Array<{ x: number; pts: number; each?: boolean }> = [];
    if (job.kind === "theft") {
      const [r] = job.robbers;
      const paid = P.steal * m;
      tone = undefined;
      // Two lines that are about as long as each other.
      lines = name(r).length > name(job.victim).length ? [name(r), `robbed ${name(job.victim)}`] : [`${name(r)} robbed`, name(job.victim)];
      picture = (
        <>
          {figure(job.victim, 1.68, known ? "sad" : choices[job.victim] === null ? "asleep" : "idle", { z: 1 })}
          {figure(r, known ? 0.62 : 0.94, known ? "win" : "sly", { dress: masked, z: 2, className: "dilemma-sneak" })}
          {known && thing(<LootArt />, 1.12, 0.08, 0.44, 3, "animate-pop")}
        </>
      );
      tags.push({ x: 0.62, pts: paid }, { x: 1.68, pts: -paid });
    } else if (job.kind === "alarm") {
      const at = job.robbers.length * 0.78;
      lines = [listed(job.robbers), `got caught at ${name(job.victim)}'s`];
      tone = "coral";
      picture = (
        <>
          {job.robbers.map((r, k) => figure(r, 0.62 + k * 0.78, known ? "shock" : "sly", { dress: masked, z: 3 - k }))}
          {figure(job.victim, at + 1.12, !known ? (choices[job.victim] === null ? "asleep" : "idle") : choices[job.victim] === null ? "asleep" : "win", { z: 1 })}
          {known && thing(<BellArt />, at + 0.46, 0.86, 0.5, 4, "animate-shake")}
        </>
      );
      tags.push({ x: 0.62 + ((job.robbers.length - 1) * 0.78) / 2, pts: P.caught * m, each: true });
      if (choices[job.victim] !== null) tags.push({ x: at + 1.12, pts: P.alarm * m });
    } else {
      const home = job.kind === "home";
      lines = [listed(job.ids), home ? "stayed home" : "froze"];
      picture = (
        <>
          {home && thing(<HouseArt />, job.width / 2, 0.08, 1.3, 0)}
          {job.ids.map((id, k) => figure(id, job.width / 2 + (k - (job.ids.length - 1) / 2) * 0.8, home ? "happy" : "asleep", { z: 2 }))}
        </>
      );
      if (home) tags.push({ x: job.width / 2, pts: P.home * m, each: job.ids.length > 1 });
    }
    // Who gets away with it is not said before it is shown.
    const told = known ? lines : lines.map((line) => line.replace("got caught at", "broke in at").replace("robbed", "robs"));
    const longest = Math.max(lines[0].length, lines[1].length);
    const type = Math.max(1.25, Math.min(1.7, (job.width * size - 1.5) / (longest * 0.64)));
    return (
      <li key={key} className="trust-group" style={{ width: `${job.width}em` }}>
        <span className="trust-floor">
          {picture}
          {known &&
            tags.map((t) => (
              <span key={t.x} className="trust-paid" style={{ left: `${t.x}em`, bottom: "1.2em" }}>
                <Tag tone={t.pts > 0 ? "mint" : "coral"} size={size > 6 ? 1.9 : 1.4} className="bottom-0!">
                  {signed(t.pts)}
                  {t.each && size > 6 && " each"}
                </Tag>
              </span>
            ))}
        </span>
        <span className="trust-caption">
          <span className="tv-placard quick-plate" data-tone={known ? tone : undefined} style={{ fontSize: `${type}rem` }}>
            <span className="block truncate">{told[0]}</span>
            <span className="block truncate">{told[1]}</span>
          </span>
        </span>
      </li>
    );
  };
  return (
    <div className="flex flex-col gap-[1.6rem]">
      {rows.map((row, r) => (
        <ul key={r} className="trust-row" style={{ fontSize: `${size}rem` }}>
          {row.map(scene)}
        </ul>
      ))}
    </div>
  );
}

/** "2 clean getaways, 1 alarm." with the numbers as words. */
function spelled(text: string): string {
  return text.replace(/\d+/g, (n, at: number) => (at === 0 ? numberWord(Number(n)) : lower(Number(n))));
}

function OutcomeBeat({ round, beat }: { round: DilemmaRoundView; beat: BeatOf<"dilemmaOutcome"> }) {
  const known = useLater(DILEMMA_TIMING.fallout);
  const told = useLater(DILEMMA_TIMING.fallout + (round.sub === "unique" ? 0.8 : 0.3));
  const choices = round.beats.find((b): b is BeatOf<"dilemmaChoices"> => b.t === "dilemmaChoices")?.choices ?? {};
  const nobody = Object.values(choices).every((c) => c === null);
  // Nobody's number crashed if nobody had one. And small numbers read better as words, except the ones on the rocks.
  const headline = round.sub === "unique" ? (nobody ? "Not one number between you." : beat.headline) : round.sub === "rob" ? spelled(beat.headline) : beat.headline;
  const len = headline.length;
  // The scene says who did what to whom. Only The Pot has something to add.
  const aside = round.sub === "pot" ? beat.lines[0] : undefined;
  return (
    <div className="flex flex-1 flex-col">
      <div className="h-[6.4rem] text-center" role="status">
        {told && (
          <>
            <h1 className="font-display animate-pop leading-[1.08] font-extrabold text-balance" style={{ fontSize: sizeFor(len, [[36, 4], [48, 3.4]], 2.7) }}>
              {headline}
            </h1>
            {aside && len <= 60 && aside.length <= 90 && (
              <p className="text-paper/85 animate-fade truncate leading-tight font-bold" style={{ fontSize: sizeFor(aside.length, [[76, 1.8]], 1.5), ...after(0.5) }}>
                {aside}
              </p>
            )}
          </>
        )}
      </div>
      <div className="quick-stage flex flex-1 flex-col justify-end">
        {round.sub === "pot" && <PotOutcome round={round} choices={choices} known={known} />}
        {round.sub === "unique" && (nobody ? <Lineup ids={Object.keys(choices)} most={12} part={() => ({ mood: "asleep", dress: wolfish })} /> : <WolfOutcome round={round} choices={choices} known={known} />)}
        {round.sub === "rob" && <RobOutcome round={round} choices={choices} known={known} height={Object.keys(choices).length > 6 ? 21.6 : 23.2} />}
      </div>
    </div>
  );
}

export function DilemmaRound({ round }: { round: DilemmaRoundView }) {
  const { view } = useTv();
  if (round.step === "choose") return <Choose round={round} />;
  const beat = round.beats.at(-1);
  if (!beat) return null;
  if (beat.t === "scores") return <Scores key={view.seq} deltas={beat.deltas} />;
  if (beat.t === "dilemmaChoices") return <ChoicesBeat key={view.seq} round={round} beat={beat} />;
  if (beat.t === "dilemmaOutcome") return <OutcomeBeat key={view.seq} round={round} beat={beat} />;
  return null;
}
