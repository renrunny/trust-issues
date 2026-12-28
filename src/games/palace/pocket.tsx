"use client";

/**
 * Palace on phones alone (see _shared/Pocket.tsx). Everybody has a wall with
 * three gates: a card face up on a card face down. The rail shows what is left
 * of everybody's, mine lies above my hand, and the pile between us is what
 * nobody wants. Blind cards are turned over in the middle of every phone.
 */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { cardName, rankLabel, rankName, rankOf, type Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { Character, cx, listNames, type Mood } from "@/hub/kit";
import { plain } from "@/games/_shared/news";
import { useWhy, waitingFor } from "@/games/_shared/Phone";
import { PocketMoment, PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import { Ashes, blind, Fire, Flame, Heap, Mini, MiniBack, MiniGate, Palace, Worn } from "./art";
import { FEW, Fan, PER_ROW } from "./Fan";
import { BURN, FOUR } from "./ranks";
import type { Move, PlayerView, View } from "./rules";
import "./palace.css";

type Props = PocketProps<View, Move>;

/** How long a blind card takes to turn before anybody says what it means. The very last one takes its time. */
const TURN_MS = 1000;
const LAST_TURN_MS = 2150;

const present = (cards: readonly (Card | null)[]): Card[] => cards.filter((c) => c !== null);

const PLACES = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

/** False at first, true `ms` after this moment began. */
function useBeat(moment: string, ms: number): boolean {
  const [past, setPast] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setPast(moment), ms);
    return () => clearTimeout(timer);
  }, [moment, ms]);
  return past === moment;
}

/** The cards that weren't in this hand before it changed last. */
function useArrived(hand: readonly Card[]): Card[] {
  const [seen, setSeen] = useState({ now: hand, before: hand });
  if (seen.now.join() !== hand.join()) setSeen({ now: hand, before: seen.now });
  return hand.filter((c) => !seen.before.includes(c));
}

/** Whose very last card it is that is about to be turned over, or just has been. */
function lastCardOf(view: View): PlayerId | null {
  if (view.flip) return view.players[view.flip.who].left === 0 ? view.flip.who : null;
  const p = view.phase === "play" && view.turn ? view.players[view.turn] : null;
  return p?.stage === "down" && p.left === 1 ? view.turn : null;
}

/** Where somebody sits, from the middle of the phone, for cards that fly there or come from there. */
const towards = (table: TableView, id: PlayerId): string => {
  const n = table.seats.length;
  const k = table.seats.findIndex((s) => s.id === id) - (n - 1) / 2;
  return `calc(min(92vw, 27rem) / ${Math.max(n, 4)} * ${k})`;
};

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Somebody's three places, small. */
function Gates({ p, last }: { p: PlayerView; last: boolean }) {
  const words = [
    ...present(p.up).map(cardName),
    ...(p.down.some(Boolean) ? [`${p.down.filter(Boolean).length} face down`] : []),
  ];
  return (
    <span className="pal-gates" role="img" aria-label={words.join(", ") || "Nothing left on the table"} data-last={last ? "" : undefined}>
      {p.up.map((card, i) => (
        <span key={`${i}${card}`}>{card ? <Mini card={card} /> : p.down[i] ? <MiniBack /> : <MiniGate />}</span>
      ))}
    </span>
  );
}

function about(view: View) {
  const last = lastCardOf(view);
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const blindly = p.out === null && (p.stage === "down" || view.flip?.who === seat.id);
    let badge: ReactNode;
    let badgeName: string | undefined;
    if (view.answered.includes(seat.id)) [badge, badgeName] = [<span key="b" className="pal-ready">{"\u2713"}</span>, "Ready"];
    else if (p.out === 1) [badge, badgeName] = [<Worn key="b" index={seat.avatar} what="crown" />, "Out first"];
    else if (blindly) [badge, badgeName] = [<Worn key="b" index={seat.avatar} what="blindfold" />, "Plays blind"];
    let mood: Mood | undefined;
    if (p.out === 1) mood = "happy";
    else if (view.stuck?.who === seat.id || view.took?.who === seat.id) mood = "shock";
    else if (view.phase === "burn" && view.turn === seat.id) mood = "win";
    return {
      cards: p.hand,
      ...(badge ? { badge, badgeName } : {}),
      mood,
      dim: seat.gone || (p.out ?? 1) > 1,
      active: view.turn === seat.id || view.starter === seat.id,
      front: p.out ? (
        <b className="pal-place" data-first={p.out === 1 ? "" : undefined}>
          {PLACES[p.out]}
        </b>
      ) : (
        <Gates p={p} last={last === seat.id} />
      ),
    };
  };
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** A number from a card, always the same one, so that a pile lies untidily but still. */
const untidy = (card: Card, k: number): number => (([...card].reduce((n, c) => n * 31 + c.charCodeAt(0), k * 7) % 13) - 6) / 6;

/** The pile. The ones that count lie on top, side by side, and the rest sticks out below. */
function Pile({ view, table, me, children }: Pick<Props, "view" | "table" | "me"> & { children?: ReactNode }) {
  const run = view.top?.count ?? 0;
  const cards = view.pile.flatMap((x) => x.cards.map((card) => ({ card, seat: x.seat })));
  const shown = cards.slice(-(run + 6));
  // What lay here before I looked (or before a blind card was turned over in its place) doesn't fly in again.
  const [lay, setLay] = useState(view.pile.length);
  if (view.pile.length < lay) setLay(0);
  const old = view.pile.slice(0, lay).reduce((n, x) => n + x.cards.length, 0) - (cards.length - shown.length);
  const apart = Math.min(0.34, 1.1 / Math.max(run - 1, 1));
  return (
    <span className="pal-pile" data-stuck={view.stuck ? "" : undefined} data-burning={view.phase === "burn" ? "" : undefined}>
      {!shown.length && (view.burned > 0 && !view.took ? <Ashes className="pal-spot-ashes" /> : <span className="pal-spot" />)}
      {shown.map(({ card, seat }, i) => {
        const k = i - (shown.length - run);
        const x = k < 0 ? untidy(card, 1) * 0.2 : (k - (run - 1) / 2) * apart;
        const y = k < 0 ? untidy(card, 2) * 0.1 : 0;
        const turn = k < 0 ? untidy(card, 3) * 20 : (k - (run - 1) / 2) * (run > 1 ? 5 : 0) + untidy(card, 3) * 2;
        const from = seat === me.id ? { "--x": "0px", "--y": "13rem" } : { "--x": towards(table, seat), "--y": "-9rem" };
        return (
          <span key={card} className="pal-lies" style={{ transform: `translate(${x.toFixed(2)}em, ${y.toFixed(2)}em) rotate(${turn.toFixed(1)}deg)` }}>
            <span data-old={i < old ? "" : undefined} style={from as CSSProperties}>
              <CardFace card={card} decorative={k < 0} />
            </span>
          </span>
        );
      })}
      {view.pileCount > 1 && (
        <b className="pal-count" role="img" aria-label={`${view.pileCount} cards in the pile`}>
          {view.pileCount}
        </b>
      )}
      {children}
    </span>
  );
}

/** The pile, on its way to whoever had to take it. */
function Gone({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  if (!view.took || view.took.who === me.id) return null;
  return (
    <span aria-hidden className="pal-gone" style={{ "--x": towards(table, view.took.who) } as CSSProperties}>
      {Array.from({ length: Math.min(view.took.count, 7) }, (_, i) => (
        <i key={i} style={{ animationDelay: `${i * 0.05}s` }}>
          <CardBack />
        </i>
      ))}
    </span>
  );
}

/** What goes on the pile, as large as the pile itself. */
function Sign({ view }: { view: View }) {
  const { top, ranks } = view;
  if (!top?.needs)
    return (
      <p className="pal-sign">
        <b className="pal-any">Any</b>
        <span>card</span>
        {top?.toBurn === 1 && <OneMore view={view} />}
      </p>
    );
  const word = top.rank === ranks.low ? "or lower" : top.rank === "A" ? null : top.rank === "K" ? "or an ace" : "or higher";
  return (
    <p className="pal-sign">
      <b>{rankLabel(top.rank)}</b>
      {word && <span>{word}</span>}
      <span className="pal-or">
        or <Mini rank={ranks.reset} /> <Mini rank={ranks.burn} />
        <span className="sr-only">a two or a ten</span>
      </span>
      {top.toBurn === 1 && <OneMore view={view} />}
    </p>
  );
}

/** Three of a kind lie there. */
const OneMore = ({ view }: { view: View }) => (
  <span className="pal-more" role="img" aria-label={`One more ${rankLabel(view.top!.rank)} burns the pile`}>
    1 more = <Flame />
  </span>
);

/** The cards that can still be drawn. Once they are gone the hands run out. */
const Stock = ({ view }: { view: View }) => (
  <span className="pal-stock" role="img" aria-label={`${view.stock} ${view.stock === 1 ? "card" : "cards"} to draw`} style={view.stock ? undefined : { visibility: "hidden" }}>
    {view.stock > 9 && <CardBack />}
    {view.stock > 1 && <CardBack />}
    <CardBack />
    <b>{view.stock}</b>
  </span>
);

/** A blind card, about to be turned over or turning. `told`: everybody knows by now what it means. */
function Turning({ view, last, told }: { view: View; last: boolean; told: boolean }) {
  const { flip } = view;
  if (!flip)
    return (
      <span className="pal-turn" data-wait="">
        <CardBack />
      </span>
    );
  const verdict = !flip.fits ? (last ? "Nooo!" : "Nope!") : view.burning ? "It burns!" : "It fits!";
  return (
    <span className="pal-turn" data-last={last ? "" : undefined}>
      <span className="pal-turning">
        <span>
          <CardFace card={flip.card} ring={told ? (flip.fits ? "var(--color-mint)" : "var(--color-coral)") : undefined} />
        </span>
        <span>
          <CardBack />
        </span>
      </span>
      {told && flip.fits && view.burning && <Fire className="pal-blaze" />}
      {told && (
        <b className="pal-tag" data-tone={flip.fits ? "mint" : "coral"}>
          {verdict}
        </b>
      )}
    </span>
  );
}

/** The pile between what can be drawn and what goes on it. When something happens, whoever it happens to stands in the stock's place. */
function Middle({ view, table, me, told }: Pick<Props, "view" | "table" | "me"> & { told: boolean }) {
  const last = lastCardOf(view);
  // My own last card is the big one under my thumb. The others see it here.
  const turning = !!view.flip || (last !== null && last !== me.id);
  const star = view.stuck?.who ?? view.flip?.who ?? last ?? (view.phase === "burn" ? view.turn : null);
  let mood: Mood = "shock";
  if (view.phase === "burn") mood = "win";
  else if (view.stuck) mood = view.stuck.huge ? "shock" : "sad";
  else if (view.flip && told) mood = view.flip.fits ? "win" : "sad";
  else if (!last) mood = "think";
  return (
    <div className="pal-middle" data-last={last ? "" : undefined} data-turning={turning ? "" : undefined}>
      <div className="pal-left">
        {star ? <Character key={star} index={table.who(star).avatar} mood={mood} costume={view.flip || last ? blind : undefined} className="pal-star" /> : <Stock view={view} />}
      </div>
      {turning ? (
        <Turning view={view} last={last !== null} told={told} />
      ) : (
        <Pile view={view} table={table} me={me}>
          {view.stuck && (
            <b className="pal-tag" data-tone="coral" data-huge={view.stuck.huge ? "" : undefined}>
              {view.stuck.huge ? `All ${view.stuck.count} cards!` : ["", "Takes it", "Takes both"][view.stuck.count] ?? `Takes all ${view.stuck.count}`}
            </b>
          )}
          {view.phase === "burn" && (
            <>
              <Fire className="pal-blaze" />
              <b className="pal-tag" data-tone="fire">
                {view.pileCount === 1 ? "Poof!" : "It burns!"}
              </b>
            </>
          )}
        </Pile>
      )}
      <Gone key={`${view.took?.who}${view.took?.count}`} view={view} table={table} me={me} />
      <div className="pal-right" style={view.phase === "burn" ? { visibility: "hidden" } : undefined}>
        <Sign view={view} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My wall                                                             */
/* ------------------------------------------------------------------ */

/** My three places: what lies face up on what lies face down, or a gate that is open. */
function Wall({ own, size, legal, picked = [], onTap, flips, onFlip, last }: {
  own: PlayerView;
  size?: "big";
  /** The face-up cards that can be played now. Null when there is only something to look at. */
  legal?: readonly Card[] | null;
  picked?: readonly Card[];
  onTap?: (card: Card) => void;
  /** The face-down ones that can be turned over now. */
  flips?: readonly number[] | null;
  onFlip?: (slot: number) => void;
  /** Only this one is left, and it is mine to turn. */
  last?: boolean;
}) {
  return (
    <div className="pal-wall" data-size={size} data-last={last ? "" : undefined} role="group" aria-label="In front of you">
      {own.up.map((card, i) => {
        const up = !!card && picked.includes(card);
        const inside = (
          <>
            {own.down[i] && <CardBack />}
            {card && (
              <span key={card} className="pal-on">
                <CardFace card={card} decorative={!!legal} dim={!!legal && !legal.includes(card)} raised={up} ring={up ? "var(--color-gold)" : undefined} />
              </span>
            )}
          </>
        );
        if (card && legal)
          return (
            <button key={i} type="button" className="pal-gate" data-card={card} data-can={legal.includes(card) ? "" : undefined} aria-disabled={!legal.includes(card)} aria-pressed={up} aria-label={cardName(card)} onClick={() => onTap?.(card)}>
              {inside}
            </button>
          );
        if (flips?.includes(i))
          return (
            <button key={i} type="button" className="pal-gate" data-can="" data-testid={`flip-${i}`} aria-label={last ? "Turn over your last card" : `Turn over card ${i + 1}`} onClick={() => onFlip?.(i)}>
              {inside}
            </button>
          );
        return (
          <span key={i} className="pal-gate" data-open={!card && !own.down[i] ? "" : undefined}>
            {inside}
          </span>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Before it starts                                                    */
/* ------------------------------------------------------------------ */

/** My six cards as they lie: three on the wall, three in my hand. Tap one of each and they swap. */
function Arrange({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const own = view.players[me.id];
  const [wall, setWall] = useState<Card[]>(() => (mine.plan ? inPlace(present(own.up), mine.plan) : present(own.up)));
  const [picked, setPicked] = useState<Card | null>(null);
  const hand = mine.six!.filter((c) => !wall.includes(c));
  const said = !!mine.plan && wall.every((c) => mine.plan!.includes(c));
  const tap = (card: Card) => {
    if (!picked) return setPicked(card);
    const up = wall.includes(card);
    if (up === wall.includes(picked)) return setPicked(card === picked ? null : card);
    const [out, back] = up ? [card, picked] : [picked, card];
    setWall(wall.map((c) => (c === out ? back : c)));
    setPicked(null);
  };
  const row = (cards: readonly Card[], name: string, onWall: boolean) => (
    <div className={onWall ? "pal-wall" : "pal-three"} data-size={onWall ? "swap" : undefined} role="group" aria-label={name}>
      {cards.map((card, i) => (
        <button key={i} type="button" className={onWall ? "pal-gate" : "pal-held"} data-card={card} data-can="" data-want={picked && wall.includes(picked) !== onWall ? "" : undefined} aria-pressed={card === picked} aria-label={cardName(card)} onClick={() => tap(card)}>
          {onWall && <CardBack />}
          <span key={card} className="pal-on">
            <CardFace card={card} decorative ring={card === picked ? "var(--color-gold)" : undefined} />
          </span>
        </button>
      ))}
    </div>
  );
  return (
    <PocketTable
      className="pal"
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
      ask={picked ? "Swap it with which one?" : me.waiting ? "Tap two to swap them" : waitingFor(table, me.id)}
      hand={
        <Secret
          covered={
            <>
              <span className="pal-wall" data-size="swap">
                {wall.map((c) => (
                  <span key={c} className="pal-gate">
                    <CardBack />
                  </span>
                ))}
              </span>
              <span className="pal-three">
                {hand.map((c) => (
                  <span key={c} className="pal-held">
                    <CardBack />
                  </span>
                ))}
              </span>
            </>
          }
        >
          {row(wall, "Face up in front of you", true)}
          {row(hand, "Your hand", false)}
        </Secret>
      }
      actions={
        <button type="button" className="btn btn-gold btn-lg" data-testid="ready" disabled={busy || said} onClick={() => void send({ type: "arrange", up: wall })}>
          {said ? "You're ready" : "I'm ready"}
        </button>
      }
    >
      <p className="pal-hint">
        You play the wall last. <b>Put your best three there:</b> <Mini rank={view.ranks.reset} /> <Mini rank={view.ranks.burn} /> and high cards.
      </p>
    </PocketTable>
  );
}

/** `plan`, with every card that was there already in its old place. */
function inPlace(up: readonly Card[], plan: readonly Card[]): Card[] {
  const fresh = plan.filter((c) => !up.includes(c));
  return up.map((c) => (plan.includes(c) ? c : fresh.shift()!));
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

/** Whose turn it is and what is wanted, in a few words. What goes on the pile stands beside the pile. */
function ask({ view, table, me }: Props, told: boolean): string {
  const mine = view.turn === me.id;
  const name = view.turn ? table.who(view.turn).name : "";
  switch (view.phase) {
    case "deal":
      return "Nine cards each";
    case "flip":
      if (!told) return view.top?.needs ? "Will it fit?" : "What is it?";
      if (!view.flip!.fits) return mine ? "You take the pile" : `${name} takes the pile`;
      if (lastCardOf(view)) return "And that was the last one";
      return view.burning ? (mine ? "You go again" : `${name} goes again`) : mine ? "You\u2019re rid of it" : `${name} is rid of it`;
    case "ready":
      return "The lowest card starts";
    case "burn":
      return mine ? "You go again" : `${name} goes again`;
    case "play":
      if (view.stuck) return mine ? "Nothing fits. You take the pile." : `${name} is stuck`;
      if (lastCardOf(view)) return mine ? "Your last card. Turn it over!" : `${name}\u2019s last card`;
      if (view.players[view.turn!].stage === "down") return mine ? "Turn one over" : `${name} plays blind`;
      return mine ? "Your turn" : `${name}\u2019s turn`;
    default:
      return plain(view.prompt, table);
  }
}

/** The cards go round. */
function Dealing({ view }: { view: View }) {
  return (
    <span aria-hidden className="pal-dealing">
      <CardBack />
      {Object.keys(view.players).map((id, i, all) => (
        <i key={id} style={{ "--x": `calc(min(92vw, 27rem) / ${Math.max(all.length, 4)} * ${i - (all.length - 1) / 2})`, animationDelay: `${(i * 0.09).toFixed(2)}s` } as CSSProperties}>
          <CardBack />
        </i>
      ))}
      <CardBack />
    </span>
  );
}

/** Who begins. */
function Starter({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const who = table.who(view.starter!);
  return (
    <div className="pal-starter">
      <Character index={who.avatar} mood="point" className="pal-star" />
      <p>{who.id === me.id ? "You start" : `${who.name} starts`}</p>
    </div>
  );
}

function Out({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const { who, place } = view.moment!;
  const name = who === me.id ? "You" : table.who(who).name;
  if (place === 1)
    return (
      <PocketMoment table={table} confetti title={who === me.id ? "You win!" : `${name} wins!`}>
        <Palace index={table.who(who).avatar} first className="pal-hall" />
      </PocketMoment>
    );
  const words = `In ${["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh"][place]} place`;
  if (who === me.id)
    return (
      <PocketMoment table={table} tone="mint" title={"You\u2019re out!"} sub={words}>
        <Palace index={me.avatar} className="pal-hall" />
      </PocketMoment>
    );
  return <PocketMoment table={table} tone="mint" who={who} mood="win" title={`${name.replaceAll(" ", "\u00a0")} is\u00a0out`} sub={words} />;
}

/** What somebody on top of a wall says about the people below. They may be up there for a while, so they know more than one of each. */
const REMARKS = {
  burn: ["Ooh, nice and warm.", "Marshmallows, anybody?", "Can you do that again?"],
  huge: ["I\u2019m so glad I\u2019m up here.", "That\u2019s not a hand, that\u2019s a book.", "I can\u2019t see you any more behind all that."],
  took: ["Enjoy those.", "They look good on you.", "You dropped something."],
  fits: ["Well, well.", "Beginner\u2019s luck.", "Somebody has been peeking."],
  nope: ["Oh no. Anyway.", "So close. Well, no.", "I felt that up here."],
  last: ["I can\u2019t look.", "Don\u2019t think. Just turn it.", "Is it hot in here?"],
  up: ["Welcome upstairs!", "Come on up. Mind the step.", "Move over, we have company."],
  quiet: ["No rush, down there.", "Lovely view from here.", "Whose round is it?", "I could do this all night.", "It smells of cards down there.", "Wave if you need me."],
} as const;

const MOODS: Record<keyof typeof REMARKS, Mood> = { burn: "win", huge: "win", took: "sly", fits: "happy", nope: "sly", last: "shock", up: "win", quiet: "happy" };

function remark(view: View, told: boolean): { line: string; mood: Mood } {
  let kind: keyof typeof REMARKS = "quiet";
  if (view.moment) kind = "up";
  else if (view.phase === "burn") kind = "burn";
  else if (view.stuck?.huge || (view.took?.count ?? 0) >= 8) kind = "huge";
  else if (view.stuck || view.took) kind = "took";
  else if (view.flip && told) kind = view.flip.fits ? "fits" : "nope";
  else if (lastCardOf(view)) kind = "last";
  const lines = REMARKS[kind];
  // Another one every time round the table, and the same one for as long as it is about the same thing.
  return { line: lines[view.round % lines.length], mood: MOODS[kind] };
}

/** Out already, and the others are still at it. */
function Upstairs({ view, me, told }: Pick<Props, "view" | "me"> & { told: boolean }) {
  const { out } = view.players[me.id];
  const { line, mood } = remark(view, told);
  return (
    <div className="pal-upstairs">
      <Palace index={me.avatar} mood={mood} first={out === 1} className="pal-home" />
      <div>
        <p className="pal-won">{out === 1 ? "You won" : `You came ${PLACES[out!]}`}</p>
        <p key={line} className="pal-says">
          {line}
        </p>
      </div>
    </div>
  );
}

function Playing(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const own = view.players[me.id];
  const last = lastCardOf(view);
  const told = useBeat(table.step, last ? LAST_TURN_MS : TURN_MS) || !view.flip;
  const [picks, setPicks] = useState<Card[]>([]);
  const [why, tellWhy] = useWhy();
  const arrived = useArrived(mine.hand);
  const [down] = useCover();

  const legal = view.turn === me.id && view.phase === "play" ? (mine.legal ?? []) : null;
  const picked = picks.filter((c) => mine.legal?.includes(c));
  const choice = picked.length ? mine.choices.find((x) => x.rank === rankOf(picked[0])) : undefined;
  const label = choice?.plays.find((x) => x.count === picked.length)?.label;
  // One more of what lies there, or any ten.
  const lying = view.top && picked.length && view.top.rank === rankOf(picked[0]) ? view.top.count : 0;
  const burns = !!picked.length && (rankOf(picked[0]) === BURN || lying + picked.length >= FOUR);
  const pick = (cards: Card[]) => {
    tellWhy(null);
    setPicks(cards);
  };
  // What it takes stands beside the pile already.
  const blocked = (card: Card) => tellWhy(mine.blocked[card]?.split(". ")[0] ?? (view.stuck ? "Nothing you have fits." : "Not that one."));
  const flip = (slot: number) => !busy && void send({ type: "flip", slot });

  // Two rows of cards need the room of the pile.
  const full = new Set(mine.hand.map(rankOf)).size > PER_ROW;
  const turns = mine.auto === "flip";
  const out = own.out !== null;
  // While their last card turns over, somebody has nothing left but isn't out yet.
  const stage = out ? "out" : own.stage === "out" ? "down" : own.stage;
  const hush = !!view.flip && !told;
  // Face down, the button doesn't say what was picked either.
  const covered = down && stage === "hand";

  // Nobody would guess that equal cards go down together, and how to pick them.
  const more = choice && !covered ? choice.cards.length - picked.length : 0;
  let add: string | null = null;
  if (more) add = stage === "hand" && mine.hand.length > FEW ? "Tap again to add one more" : more === 1 ? `Add the other ${rankName(choice!.rank)} too?` : "Add the others too?";

  let hand: ReactNode;
  // My own way up fills the middle of the table.
  if (out) hand = view.moment?.who === me.id ? undefined : <Upstairs view={view} me={me} told={told} />;
  else if (stage === "hand")
    hand = (
      <>
        <Wall own={own} />
        <Fan cards={mine.hand} legal={legal} picked={picked} fresh={view.phase === "deal" ? mine.hand : mine.drew} came={view.took?.who === me.id ? arrived : undefined} onPick={pick} onBlocked={blocked} />
      </>
    );
  else
    hand = (
      <Wall
        own={own}
        size="big"
        legal={stage === "up" ? legal : null}
        picked={picked}
        onTap={(card) => (legal?.includes(card) ? pick(picked.includes(card) ? picked.filter((c) => c !== card) : [...picked.filter((c) => rankOf(c) === rankOf(card)), card]) : blocked(card))}
        flips={busy ? null : mine.flips}
        onFlip={flip}
        last={turns}
      />
    );

  return (
    <PocketTable
      className={cx("pal", (hush || view.moment) && "pal-hush", full && "pal-full", stage !== "hand" && "pal-bare")}
      table={table}
      news={view.news}
      missed={<Reminder view={view} />}
      mine={me.waiting || turns}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
      ask={view.moment ? (view.moment.place >= view.goal ? undefined : "The others play on") : (add ?? ask(props, told))}
      why={why}
      moment={view.moment ? <Out view={view} table={table} me={me} /> : undefined}
      hand={hand}
      actions={
        out || (stage === "down" && !turns && !(last && view.flip)) ? undefined : (
          <button
            type="button"
            className={cx("btn btn-lg", burns && !covered ? "pal-burn" : "btn-gold")}
            data-testid={turns ? "turn" : "play"}
            style={mine.legal || turns ? undefined : { visibility: "hidden" }}
            disabled={busy || (!turns && !label)}
            onClick={() => {
              if (turns) return flip(mine.flips![0]);
              setPicks([]);
              void send({ type: "play", cards: picked });
            }}
          >
            {turns ? (
              "Turn it over"
            ) : (
              <>
                {burns && !covered && <Flame className="pal-lit" />}
                {!label ? "Pick a card" : covered ? "Play it" : label}
              </>
            )}
          </button>
        )
      }
    >
      {view.phase === "deal" ? (
        <Dealing view={view} />
      ) : view.phase === "ready" ? (
        <Starter view={view} table={table} me={me} />
      ) : (
        !view.moment && <Middle view={view} table={table} me={me} told={told} />
      )}
    </PocketTable>
  );
}

/** What the special ones do, for whoever forgot. Behind "What did I miss?". */
function Reminder({ view }: { view: View }) {
  return (
    <ul className="pal-rules">
      <li>
        <Mini rank={view.ranks.reset} /> goes on anything, and anything goes on it.
      </li>
      <li>
        <Mini rank={view.ranks.burn} /> goes on anything, and burns the pile.
      </li>
      {view.ranks.low && (
        <li>
          <Mini rank={view.ranks.low} /> wants a seven or lower on it.
        </li>
      )}
      <li>
        <Flame /> Four of a kind burn the pile too.
      </li>
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

function Places({ view, table, me }: Props) {
  const { rows, counted } = view.summary!;
  const name = (id: PlayerId) => (id === me.id ? "You" : table.who(id).name);
  const best = rows.filter((r) => r.place === 1);
  const last = rows.at(-1)!;
  const won = best.length > 1 || best[0].id === me.id;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={
        <span className="pal-verdict">
          {listNames(best.map((r) => name(r.id)))} {won ? "win" : "wins"}!
        </span>
      }
      sub={`${name(last.id)} ${last.id === me.id ? "are" : "is"} left with ${last.left} ${last.left === 1 ? "card" : "cards"}.`}
      best="low"
      columns={["Place"]}
      totalLabel="Cards"
      rows={rows.map((r) => ({ who: r.id, cells: [PLACES[r.place]], total: r.left, mark: r.place === 1 ? "good" : r.left === last.left ? "bad" : undefined }))}
      foot={counted ? `That was ${view.most} rounds, so the cards were counted.` : undefined}
    >
      <div className="pal-end">
        <Palace index={table.who(best[0].id).avatar} first />
        <Heap index={table.who(last.id).avatar} cards={last.left} />
      </div>
    </PocketScores>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.summary) return <PocketTable className="pal" table={table} news={view.news} mine={false} sheet={<Places {...props} />} />;
  return view.mine!.six ? <Arrange {...props} /> : <Playing {...props} />;
}
