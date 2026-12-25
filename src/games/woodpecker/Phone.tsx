"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { PhoneProps } from "@/hub/contract";
import { Avatar, cx, ems } from "@/hub/kit";
import { Ask, Choice, LookUp, tapSound, useBeats, usePhoneSound, useWish, Won } from "@/party";
import { Drum, Lyrics } from "./Drum";
import { useHeld, useUnwrapped } from "./held";
import { INSTRUMENTS, VOICE_IDS, type VoiceId } from "./instruments";
import { PHONE } from "./lines";
import { Noise } from "./Noise";
import type { Move, Title, View } from "./rules";
import { playAwake, useAwake, useStandIn } from "./speaker";
import { playTimes, revealTimes } from "./timing";
import { knock, lengths, playVoice, tryVoice, useNotes } from "./voices";
import "./woodpecker.css";

type Props = PhoneProps<View, Move>;

/** Keeps the line free, so that nothing moves under a thumb when it is filled in. Also keeps two words together. */
const BLANK = "\u00a0";

/** In two lines, where the sentence says so. */
const Lines = ({ children }: { children: string }) => <span className="whitespace-pre-line">{children}</span>;

/** "Nothing coming out?" Works at any time and at once: the TV takes over. On the pad the words stay, because the pad itself says what happens now. */
function Quiet({ view, send, small, still, short }: Pick<Props, "view" | "send"> & { small?: boolean; still?: boolean; short?: boolean }) {
  const on = !!view.me?.quiet;
  return (
    <button type="button" data-testid="quiet" aria-pressed={on} className="woodpecker-quiet" data-small={small ? "" : undefined} onClick={() => void send({ type: "quiet", quiet: !on })}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="none" stroke="currentColor" strokeWidth="3" />
        {on && <path d="M7 12.5l3.6 3.8L17.4 8" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      {short ? PHONE.quietShort : on && !still ? PHONE.quietOn : PHONE.quiet}
    </button>
  );
}

/** Something for somebody else. */
function PickVoice({ view, table, send }: Props) {
  const gift = view.me!.gift!;
  const [voice, pick] = useWish<VoiceId | undefined>(table, gift.voice, (v) => send({ type: "voice", voice: v! }));
  const [open, setOpen] = useState<VoiceId | null>(null);
  const shut = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hush = useRef(() => {});
  const to = table.who(gift.to);
  const bumped = gift.wanted && gift.voice && voice === gift.voice;
  const choose = (id: VoiceId) => {
    pick(id);
    hush.current();
    hush.current = playAwake(() => tryVoice(id));
    setOpen(id);
    clearTimeout(shut.current);
    shut.current = setTimeout(() => setOpen(null), 1100);
  };
  return (
    <Ask
      className="gap-2!"
      title={
        <span className="flex items-center justify-center gap-3">
          <Avatar index={to.avatar} className="shrink-0 text-[1.7rem]" />
          {/* The name in one piece, on two lines at the most. */}
          <span className="max-w-[15rem] text-[1.6rem]">{PHONE.voice(to.name.replaceAll(" ", BLANK))}</span>
        </span>
      }
      hint={<span className={cx("woodpecker-two-lines", bumped && "text-gold font-bold")}>{bumped ? PHONE.voiceTaken(to.name, gift.voice!) : voice ? PHONE.change : PHONE.voiceHint(to.name)}</span>}
    >
      <div className="grid grid-cols-2 gap-2">
        {VOICE_IDS.map((id) => {
          const taken = gift.gone.includes(id) && voice !== id;
          return (
            <Choice key={id} testid={`voice-${id}`} on={voice === id} onPick={() => choose(id)} className="woodpecker-present">
              <span className="woodpecker-picture" data-taken={taken ? "" : undefined}>
                <Noise voice={id} open={open === id} />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-base leading-none text-balance">{INSTRUMENTS[id].name}</span>
                {/* What it says about itself keeps its place, so that the rows below don't move up under a thumb. */}
                <span className="relative text-[0.84rem] leading-[1.1] font-semibold opacity-80">
                  <span className={cx(taken && "invisible")}>{INSTRUMENTS[id].about}</span>
                  {taken && <span className="absolute inset-x-0 top-0">{PHONE.taken}</span>}
                </span>
              </span>
            </Choice>
          );
        })}
      </div>
      <Quiet view={view} send={send} />
    </Ask>
  );
}

/** Something for yourself. */
function PickSong({ view, table, send }: Props) {
  const { song, offers = [] } = view.me!;
  const [mine, pick] = useWish<string | undefined>(table, song, (s) => send({ type: "song", song: s! }));
  return (
    <Ask title={PHONE.song} hint={mine ? PHONE.songPicked : BLANK}>
      <div className="grid gap-4">
        {offers.map((o) => (
          <Choice key={o.id} tall testid={`song-${o.id}`} on={mine === o.id} onPick={() => (tapSound(), pick(o.id))} className="min-h-[9.5rem]!">
            <span className="font-display text-[1.55rem] leading-tight">{o.title}</span>
            {o.aka && <span className="text-base font-bold opacity-80">{o.aka}</span>}
            <span className="text-lg leading-snug font-semibold text-balance italic opacity-90">{o.words}</span>
          </Choice>
        ))}
      </div>
    </Ask>
  );
}

/** Twelve titles, in the order they hang on the TV: down the columns. Everything there is to say goes in the one line above them, so that they never move. */
function Titles({ view, table, me, send, gave }: Props & { gave: string | null }) {
  const { guess, struck: wrong } = view.me!;
  const [mine, pick] = useWish<string | undefined>(table, guess, (title) => send({ type: "guess", title: title! }));
  const board: readonly Title[] = view.board ?? [];
  const hint = view.last ? <PartLine view={view} table={table} me={me} send={send} /> : gave ? <OneLine>{gave}</OneLine> : mine ? (view.locked ? PHONE.songPicked : PHONE.guessed) : BLANK;
  return (
    <Ask className="woodpecker-ask" title={view.pass === 2 ? PHONE.which2 : PHONE.which} hint={hint}>
      <div className="woodpecker-titles">
        {board.map((b) => {
          const struck = wrong === b.id;
          const size = Math.min(1.08, 18.4 / ems(b.title));
          return (
            <Choice key={b.id} testid={`title-${b.id}`} on={mine === b.id && !struck} disabled={view.locked || struck} onPick={() => (tapSound(), pick(b.id))}>
              <span className={cx("woodpecker-name", struck && "line-through")} style={{ "--type": `${Math.max(0.95, size)}rem` } as CSSProperties}>
                {b.title}
                {b.aka && <span className="woodpecker-also">{b.aka}</span>}
              </span>
            </Choice>
          );
        })}
      </div>
    </Ask>
  );
}

/** This long after their last touch (ms) they have noticed that the song is over. */
const SWING = 900;

/** Whoever is in the swing drums on after the last syllable, and would answer whatever takes the place of the pad. */
function useSwinging(on: boolean): boolean {
  const [swinging, swing] = useState(on);
  useEffect(() => {
    if (!swinging) return;
    let timer = setTimeout(() => swing(false), SWING);
    const more = () => {
      clearTimeout(timer);
      timer = setTimeout(() => swing(false), SWING);
    };
    const kinds = ["touchstart", "pointerdown", "keydown"] as const;
    for (const kind of kinds) window.addEventListener(kind, more, { capture: true, passive: true });
    return () => {
      clearTimeout(timer);
      for (const kind of kinds) window.removeEventListener(kind, more, { capture: true });
    };
  }, [swinging]);
  return swinging;
}

/** How many of them got that? The number goes on a sign over their head. */
function Say({ view, table, me, send }: Props) {
  const { ask = 1, said } = view.me!;
  const swinging = useSwinging(said === undefined);
  const [mine, say] = useWish<number | undefined>(table, said, (n) => send({ type: "say", n: n! }));
  const listener = table.seats.find((s) => s.id !== view.performer && !s.gone);
  const pick = (n: number) => () => (tapSound(), say(n));
  if (swinging) return <LookUp me={me} mood="deadpan" title={PHONE.done} />;
  return (
    <Ask className="justify-center" title={ask === 1 ? PHONE.askOne(listener?.name ?? "") : PHONE.ask} hint={mine === undefined ? BLANK : PHONE.said(mine, ask)}>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${ask === 1 ? 2 : ask < 5 ? ask + 1 : Math.ceil((ask + 1) / 2)}, minmax(0, 1fr))` }}>
        {(ask === 1 ? [1, 0] : Array.from({ length: ask + 1 }, (_, n) => n)).map((n) => (
          <Choice key={n} tall testid={`say-${n}`} on={mine === n} disabled={view.locked} onPick={pick(n)} className="items-center">
            <span className="font-display text-[2.6rem] leading-none font-extrabold">{ask === 1 ? (n ? "Yes" : "No") : n}</span>
          </Choice>
        ))}
      </div>
    </Ask>
  );
}

/** The last round: this phone plays its part by itself, also for somebody who has nothing left to guess. */
function MyPart({ view, table }: Props) {
  const { part, voice } = view.me!;
  const edge = useRef<HTMLDivElement>(null);
  const times = part ? playTimes(part) : null;
  const tune = part?.tune;
  const long = tune ? lengths(tune) : [];
  useNotes(
    table,
    times ? (tune ? times.tune : times.taps) : [],
    (i, at) => {
      if (tune && voice) playVoice(voice, tune[i].note, at, long[i]);
      else knock(at);
      edge.current?.animate([{ opacity: table.calm ? 0.4 : 1 }, { opacity: 0 }], { delay: at * 1000, duration: table.calm ? 600 : 320, easing: "ease-out" });
    },
    `${table.step}:${view.phase}:${!!part}`,
  );
  return <div ref={edge} className="woodpecker-edge" />;
}

/** Who has this phone's part. As tall with it as without. */
function PartLine({ view, table, me, send }: Pick<Props, "view" | "table" | "me" | "send">) {
  const now = view.play?.parts && (view.me!.part ? "partPhone" : view.play.parts.some((p) => p.by === me.id) ? "partTv" : "partNone");
  const said = useHeld(`${table.step}:${view.phase}`, now);
  return (
    <span className="woodpecker-part">
      {said && <span>{PHONE[said]}</span>}
      {(said === "partPhone" || (said === "partTv" && view.me!.quiet)) && <Quiet view={view} send={send} small short />}
    </span>
  );
}

/** A sentence that has to fit on one line, whatever the name in it. A phone's column is never wider than 28rem, also when it is held sideways. */
const OneLine = ({ children }: { children: string }) => (
  <span className="woodpecker-one-line" style={{ fontSize: `min(1.125rem, calc((min(100vw, 28rem) - 2.5rem) / ${ems(children).toFixed(2)}))` }}>
    {children}
  </span>
);

/** What is on this phone, one screen at a time. */
function Screen(props: Props & { gave: string | null; awake: boolean }) {
  const { view, table, me, send, gave, awake } = props;
  const { phase, pass, performer, reveal } = view;
  const mine = view.me!;
  // Points only once the TV has them on screen, so that nobody reads the end on their phone.
  const paid = useBeats(table, reveal ? [revealTimes(reveal.play).points] : [], undefined, `${table.step}:${phase}`) > 0;

  if (mine.gift) return <PickVoice {...props} />;
  if (phase === "song") return <PickSong {...props} />;
  if (phase === "over") {
    const song = mine.offers?.find((o) => o.id === mine.song);
    return (
      <Won me={me} n={view.scores[me.id] ?? 0} mood="happy" title={song?.title}>
        {song && <span className="italic">{song.words}</span>}
      </Won>
    );
  }
  if (phase === "last")
    return (
      <LookUp me={me} mood={awake ? "happy" : "asleep"} title={awake || mine.quiet ? PHONE.last : PHONE.wake}>
        <span className="mt-3 block">
          <Quiet view={view} send={send} />
        </span>
      </LookUp>
    );
  if (reveal) {
    const n = reveal.points[me.id] ?? 0;
    if (!paid) return <LookUp me={me} mood="think" title={PHONE.watching} />;
    const title =
      me.id === performer
        ? PHONE.performed(reveal.knocks.length, reveal.needed.length, reveal.inTime === null)
        : reveal.twin?.who.includes(me.id)
          ? PHONE.fromTwin(reveal.twin.title)
          : reveal.knocks.includes(me.id)
            ? PHONE.fromKnocks
            : reveal.needed.includes(me.id)
              ? PHONE.fromNotes
              : <Lines>{PHONE.was(reveal.title)}</Lines>;
    return <Won me={me} n={n} title={title} />;
  }

  if (mine.role === "performer" && mine.act) {
    if (phase === "curtain")
      return (
        <Ask className="justify-center text-center" title={PHONE.on} hint={PHONE.onHint}>
          <p className="font-display text-gold text-[1.7rem] leading-tight font-extrabold text-balance">{mine.act.title}</p>
          <Lyrics act={mine.act} />
          <p className="text-mute text-base">{PHONE.worth(view.worth.knocks, view.worth.performer)}</p>
        </Ask>
      );
    if (phase === "live") return <Drum key={table.step} view={view} table={table} me={me} send={send} quietButton={<Quiet view={view} send={send} small still />} />;
    if (pass === 1) return mine.ask ? <Say {...props} /> : <LookUp me={me} mood="deadpan" title={PHONE.stood} />;
    if (phase === "count") return <LookUp me={me} mood="idle" title={mine.tapped ? PHONE.again : PHONE.shown} />;
    return <LookUp me={me} mood="happy" title={PHONE.sung} />;
  }

  if (phase === "curtain") return <LookUp me={me} mood="think" title={PHONE.listen} />;
  if (phase === "count") {
    const struck = view.board?.find((b) => b.id === mine.struck);
    return mine.heard ? <LookUp me={me} mood="sly" title={<span className="text-mint">{PHONE.heard}</span>} /> : <LookUp me={me} mood="sad" title={struck ? <Lines>{PHONE.wasnt(struck.title)}</Lines> : PHONE.late} />;
  }
  if (mine.heard)
    return (
      <>
        {view.last && (
          <p className="text-center">
            <PartLine {...props} />
          </p>
        )}
        {gave && <p className="woodpecker-gave">{gave}</p>}
        <LookUp me={me} mood="sly" title={PHONE.have} />
      </>
    );
  return <Titles {...props} />;
}

export function Phone(props: Props) {
  usePhoneSound();
  const { view, table, me } = props;
  const awake = useAwake();
  useStandIn(view, awake, props.send);
  const unwrapped = useUnwrapped(view, table);
  const { performer, thanks } = view;
  const voice = performer ? view.voices[performer] : undefined;
  if (!view.me) return <LookUp me={me} title={PHONE.watching} />;
  const gave = unwrapped && voice && thanks === me.id ? PHONE.gave(table.who(performer!).name, voice).replace("5 a.m.", "5\u00a0a.m.") : null;
  return (
    <div className="woodpecker-phone">
      {(view.phase === "relay" || (view.phase === "tail" && view.last)) && <MyPart key={table.step} {...props} />}
      <Screen {...props} gave={gave} awake={awake} />
    </div>
  );
}
