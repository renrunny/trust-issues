"use client";

/**
 * Cheat on a phone. On your turn: what you have to say, your cards, and one
 * button that says it. On everybody else's: do you believe them?
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { rankLabel, rankOf, type Card, type Rank } from "@/cards/cards";
import { plain } from "@/games/_shared/news";
import { cap, some } from "@/games/_shared/play";
import { PhoneScreen, Rest, Turn, useWhy, waitingFor, Why } from "@/games/_shared/Phone";
import type { PhoneProps } from "@/hub/contract";
import { Avatar, CardBack, CardFace, Character, cx, type Mood } from "@/hub/kit";
import { CheatHand } from "./hand";
import type { Move, View } from "./rules";
import { allTurned, claimed, spoken, times, useBeat } from "./words";

type Props = PhoneProps<View, Move>;
type Mine = NonNullable<View["me"]>;
/** Whoever has a seat has cards, so from here on there is no doubt about `mine`. */
type Seated = Props & { mine: Mine };

export function CheatPhone(props: Props) {
  const { view } = props;
  const mine = view.me;
  if (!mine) return <Rest title="Look up at the TV" />;
  const seated = { ...props, mine };
  if (view.summary) return <HandOver {...seated} />;
  if (view.reveal) return <Verdict {...seated} />;
  // A new turn starts with nothing picked and nothing said.
  if (mine.canPlay) return <MyTurn key={`${view.hand}:${view.turn}`} {...seated} />;
  if (mine.canAnswer) return <Judge key={`${view.hand}:${view.turn}`} {...seated} />;
  if (mine.putDown) return <LookInnocent {...seated} />;
  return <Waiting {...seated} />;
}

/* ------------------------------------------------------------------ */
/* My turn                                                             */
/* ------------------------------------------------------------------ */

function MyTurn({ view, mine, send, busy }: Seated) {
  const [picks, setPicks] = useState<string[]>([]);
  const picked = picks.filter((c) => mine.cards.includes(c));
  const [why, tellWhy] = useWhy();
  const lies = picked.filter((c) => !mine.matching.includes(c)).length;
  return (
    <PhoneScreen
      actions={
        <button type="button" className="btn btn-gold btn-lg" data-testid="say" disabled={busy || !picked.length} onClick={() => void send({ type: "play", cards: picked })}>
          {picked.length ? `Say: ${claimed(picked.length, view)}` : `Pick one to ${view.most === 4 ? "four" : "eight"} cards`}
        </button>
      }
    >
      <Turn mine title={<>You have to say: {view.rankNames}</>} />
      <Outlook view={view} mine={mine} />
      <div className="mt-auto flex flex-col gap-2">
        <Why why={why}>{!picked.length ? mine.hint : !lies ? <span className="text-mint">That is the truth.</span> : <span className="text-coral">{lies === picked.length ? "That is a lie." : "That is partly a lie."} Keep a straight face.</span>}</Why>
        <CheatHand cards={mine.cards} marked={mine.matching} picked={picked} fresh={mine.fresh} most={view.most} onPick={setPicks} onLimit={() => tellWhy(mine.limit)} />
      </div>
    </PhoneScreen>
  );
}

/** The pile I may have to take, and what I have to say in the turns after this one. */
function Outlook({ view, mine }: { view: View; mine: Mine }) {
  const coming = mine.coming.slice(0, 3);
  return (
    <dl className="cht-outlook">
      <div>
        <dt>Pile</dt>
        <dd className="cht-size">{view.pile}</dd>
      </div>
      {coming.length > 0 && (
        <div>
          <dt>{coming.length === 1 ? "Your next turn" : mine.canPlay ? "Your turns after this" : "Your next turns"}</dt>
          <dd>
            {coming.map((rank) => {
              const n = mine.cards.filter((c) => rankOf(c) === rank).length;
              return (
                <span key={rank} className="cht-coming" data-none={n ? undefined : ""}>
                  <i>{rankLabel(rank)}</i>
                  {n ? `have ${n}` : "none"}
                </span>
              );
            })}
          </dd>
        </div>
      )}
    </dl>
  );
}

/* ------------------------------------------------------------------ */
/* Somebody else's cards are down                                      */
/* ------------------------------------------------------------------ */

type Answer = NonNullable<Mine["answer"]>;

/**
 * My answer, shown at the first touch. Whoever thinks again while the first one
 * is still on its way gets the second one sent after it, so that the last tap counts.
 */
export function useAnswer(given: Answer | null, send: Props["send"]): [Answer | null, (answer: Answer) => void] {
  const [wish, setWish] = useState<Answer | null>(null);
  const [there, setThere] = useState(given);
  const onItsWay = useRef(false);
  // Sent from here and not from the tap, because the first answer may have been the one that ended the
  // window. Then this screen is gone, and a second thought must not end up with the next claim.
  useEffect(() => {
    if (onItsWay.current || !wish || wish === there) return;
    onItsWay.current = true;
    void send({ type: "answer", answer: wish }).then(({ ok }) => {
      onItsWay.current = false;
      if (ok) setThere(wish);
      // Turned away: back to what the table has.
      else setWish(null);
    });
  }, [wish, there, send]);
  return [wish ?? given, setWish];
}

function Judge({ view, table, mine, send }: Seated) {
  const [said, say] = useAnswer(mine.answer, send);
  const { claim, most, pile } = view;
  const { who, count, words } = claim!;
  const { name } = table.who(who);
  const { cards: left } = view.seats[who];
  const last = left === 0;
  // There are only so many of a rank. Whoever can count knows more.
  const sure = count > most - mine.known;
  return (
    <PhoneScreen
      className="justify-between"
      actions={
        <div className="cht-answers" data-said={said ?? undefined}>
          <button type="button" className="btn btn-coral" data-testid="cheat" aria-pressed={said === "cheat"} onClick={() => say("cheat")}>
            Cheat!
            <small>Whoever is wrong takes {pile === 1 ? "that card" : `the ${pile} cards`}.</small>
            <Chosen />
          </button>
          <button type="button" className="btn" data-testid="believe" aria-pressed={said === "believe"} onClick={() => say("believe")}>
            I believe it
            <Chosen />
          </button>
        </div>
      }
    >
      <Turn
        mine={!said}
        title={!said ? "Do you believe it?" : said === "cheat" ? "You call that a lie" : "You believe it"}
        sub={said ? "You can still change your mind." : last ? `If nobody calls, ${name} wins!` : left < 3 ? `${name} has only ${some(left, "card")} left.` : "Your answer is a secret for now."}
      />
      <Speaker table={table} who={who} mood="sly" lead={last ? `${name}'s last ${count === 1 ? "card" : "cards"}` : `${name} says`}>
        {spoken(words)}
      </Speaker>
      <div className="cht-known" data-sure={sure ? "" : undefined}>
        <span style={{ fontSize: most > 4 ? "2.3rem" : undefined }}>
          {Array.from({ length: most }, (_, i) => {
            const card = [...mine.inPile.filter((c) => rankOf(c) === view.rank), ...mine.matching][i];
            return card ? <CardFace key={i} card={card} /> : <CardBack key={i} />;
          })}
        </span>
        <p>{sure ? `${mine.hint} So this is a lie!` : mine.hint}</p>
      </div>
    </PhoneScreen>
  );
}

/** Somebody and what they say, or what they are still trying to say. */
function Speaker({ table, who, mood, lead, thought, children }: Pick<Props, "table"> & { who: string; mood: Mood; lead: string; thought?: boolean; children: ReactNode }) {
  return (
    <div className="cht-claim" data-thought={thought ? "" : undefined}>
      <Avatar index={table.who(who).avatar} mood={mood} className="text-[2.6rem]" />
      <div>
        <p>{lead}</p>
        <strong>{children}</strong>
      </div>
    </div>
  );
}

function Chosen() {
  return (
    <svg viewBox="0 0 24 24" className="cht-chosen" aria-hidden>
      <circle cx="12" cy="12" r="10.5" />
      <path d="M7 12.6l3.4 3.4L17 8.8" />
    </svg>
  );
}

/** The cards of a claim, face up: mint for what they were said to be, coral for the others. */
function Shown({ cards, rank }: { cards: readonly Card[]; rank: Rank }) {
  return (
    <span className="cht-shown" style={{ fontSize: `${Math.min(3.8, 19 / cards.length)}rem` }}>
      {cards.map((c) => (
        <CardFace key={c} card={c} ring={rankOf(c) === rank ? "var(--color-mint)" : "var(--color-coral)"} />
      ))}
    </span>
  );
}

/** My own cards are down, and everybody is looking at me. */
function LookInnocent({ view, table, mine, me }: Seated) {
  const { cards, honest } = mine.putDown!;
  return (
    <PhoneScreen className="items-center justify-between text-center">
      <div className="w-full">
        <Turn mine={false} title={honest ? "You told the truth" : "You lied"} sub={honest ? "Let them wonder." : "Look innocent."} />
      </div>
      <p className="cht-speech-small">{spoken(view.claim!.words)}</p>
      <Character index={me.avatar} mood={honest ? "happy" : "deadpan"} className="text-[min(9.5rem,23dvh)]" />
      <Shown cards={cards} rank={view.rank} />
      <p className="text-mute text-[1.1rem] font-bold">{waitingFor(table, me.id)}</p>
    </PhoneScreen>
  );
}

/* ------------------------------------------------------------------ */
/* The cards are turned over                                           */
/* ------------------------------------------------------------------ */

function Scene({ title, sub, tone, mood, me, children }: Pick<Props, "me"> & { title: ReactNode; sub: ReactNode; tone?: "mint" | "coral"; mood: Mood; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-evenly text-center" role="status">
      <div className="flex flex-col items-center gap-3">
        <h1 className={cx("font-display text-[2.8rem] leading-none font-extrabold text-balance", tone === "mint" && "text-mint", tone === "coral" && "text-coral")}>{title}</h1>
        <p className="text-[1.25rem] leading-snug font-semibold text-balance">{sub}</p>
      </div>
      {children}
      <Character index={me.avatar} mood={mood} className="text-[min(11rem,25dvh)]" />
    </div>
  );
}

function Verdict({ view, table, mine, me }: Seated) {
  const { cards, honest, who, callers, shares } = view.reveal!;
  const told = useBeat(table.step, table.calm ? 0 : allTurned(cards.length));
  const accused = me.id === who;
  const caller = callers.includes(me.id);
  if (!told) {
    const others = callers.length - (caller ? 1 : 0);
    const sub = accused ? "Your cards are being turned over." : caller && others ? `${cap(some(others, "other"))} said so too. Look up!` : "Look up, the cards are being turned over.";
    const title = caller ? "Cheat!" : accused ? "You've been called" : `${callers.length === 1 ? table.who(callers[0]).name : `${callers.length} of them`} called it`;
    return <Scene me={me} title={title} sub={sub} mood={accused ? "deadpan" : caller ? "point" : "think"} />;
  }
  const takes = shares.some((x) => x.who === me.id);
  const right = accused ? honest : caller ? !honest : null;
  const title = accused ? (honest ? "Honest!" : "Caught!") : caller ? (honest ? "It was true" : "You were right!") : honest ? "It was true" : "It was a lie";
  // The first few words are the title already.
  const sub = plain(mine.ask, table).replace(/^(You were (caught|right)|It was the truth|You told the truth)\. /, "");
  return (
    <Scene me={me} title={title} sub={sub} tone={right === null ? undefined : right ? "mint" : "coral"} mood={right === null ? "happy" : right ? "win" : takes ? "shock" : "sad"}>
      <Shown cards={cards} rank={view.rank} />
    </Scene>
  );
}

/* ------------------------------------------------------------------ */
/* The rest                                                            */
/* ------------------------------------------------------------------ */

function Waiting({ view, table, mine, me }: Seated) {
  const { next, current } = view;
  const { name } = table.who(current);
  return (
    <PhoneScreen>
      <Turn mine={false} title={next?.who === me.id ? `You're next, with ${next.name}` : `${name} is thinking`} />
      <div className="my-auto">
        <Speaker table={table} who={current} mood="think" lead={`${name} has to say`} thought>
          {cap(view.rankNames)}&hellip;
        </Speaker>
      </div>
      <Outlook view={view} mine={mine} />
      <div className="flex flex-col gap-2">
        <Why why={null}>{mine.fresh.length ? `You took ${some(mine.fresh.length, "card")} from the pile.` : mine.hint}</Why>
        <CheatHand cards={mine.cards} fresh={mine.fresh} />
      </div>
    </PhoneScreen>
  );
}

const PLACES = ["", "You win the hand!", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth"];

const rightly = (right: number, calls: number) => (!right ? (calls > 1 ? "wrong every time" : "wrong") : right < calls ? `right ${times(right)}` : calls > 1 ? "always right" : "right");

function HandOver({ view, mine, me }: Seated) {
  const s = view.summary!;
  const row = s.rows.find((r) => r.id === me.id)!;
  const shared = s.winners.length > 1 && row.place === 1;
  return (
    <Rest title={shared ? "You share the win" : PLACES[row.place]} sub={mine.ask}>
      <Character index={me.avatar} mood={row.place === 1 ? "win" : "sad"} className="text-[min(10rem,24dvh)]" />
      {view.hands > 1 && (
        <p className="text-gold text-[1.5rem] font-extrabold">
          {row.gained ? `+${row.gained} ${row.gained === 1 ? "point" : "points"}` : "No points"}
          <span className="text-mute">, {row.points} in all</span>
        </p>
      )}
      <p className="text-mute text-[1.1rem] leading-snug font-semibold text-balance">
        {row.lies ? `You told ${some(row.lies, "lie")} and were ${row.caught ? `caught ${times(row.caught)}` : "never caught"}.` : "You never told a lie."}{" "}
        {row.calls > 0 && `You called cheat ${times(row.calls)} and were ${rightly(row.right, row.calls)}.`}
      </p>
      {!s.final && <p className="text-[1.1rem] font-bold">The next hand is coming.</p>}
    </Rest>
  );
}
