"use client";

/**
 * Cuckoo on phones alone. The board is a cuckoo clock: you stand on its balcony
 * with your one card, and beside you stands whoever you would swap with. In the
 * row at the top everybody has their card in front of them, and the arrows
 * between them are the way the swaps travel. A card that you have had in your
 * hand lies there face up for you alone, wherever it goes.
 */

import { useEffect, type CSSProperties, type ReactNode } from "react";
import type { Card } from "@/cards/cards";
import { Line, plain } from "@/games/_shared/news";
import { useWhy } from "@/games/_shared/Phone";
import { PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView } from "@/hub/contract";
import { Avatar, buzz, CardBack, CardFace, Character, Confetti, cx, type Mood } from "@/hub/kit";
import { Bird, Clock, Door, Feathers, Gable, Spring, Weight } from "./art";
import type { Move, MyView, SummaryRow, View } from "./rules";
import { useBeats } from "./timing";

type Props = PocketProps<View, Move>;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** What somebody said on their turn. */
const SAID = { keep: "Keep", swap: "Swap", cuckoo: "Stuck", pack: "Pack", king: "Stuck" } as const;

/** Between two neighbours: the way the swaps go. */
function Arrow({ state, at }: { state: "past" | "now" | "next"; at?: "in" }) {
  return (
    <svg viewBox="0 0 12 20" aria-hidden className="ck-arrow" data-state={state} data-at={at}>
      <path d="M2.5 2.5 9.5 10 2.5 17.5" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Lives under the name, and the card in front of everybody. The two that are being swapped cross over. */
function about(view: View, table: Props["table"], me: PlayerId, covered: boolean) {
  const { last, turns, phase } = view;
  const seats = table.seats.map((s) => s.id);
  const busy = phase === "look" ? last.who : view.turn;
  const now = busy ? turns.indexOf(busy) : -1;
  const state = (id: PlayerId) => {
    const i = turns.indexOf(id);
    return i === now ? "now" : i < now || (phase === "look" && last.kind === "keep") ? "past" : "next";
  };
  const known = new Map(covered ? [] : view.mine?.knows.flatMap((k) => (k.who ? [[k.who, k.card] as const] : [])));
  const end = seats.at(-1)!;
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const from = last.kind === "deal" ? view.dealer : last.kind === "swap" && last.who === seat.id ? last.with : last.kind === "swap" && last.with === seat.id ? last.who : null;
    const steps = from ? seats.indexOf(from) - seats.indexOf(seat.id) : 0;
    const face = p.card ?? known.get(seat.id);
    const kind = last.kind === "deal" ? "deal" : steps ? "swap" : last.kind === "pack" && last.who === seat.id ? "pack" : last.kind === "cuckoo" && last.with === seat.id ? "turn" : undefined;
    const said = p.did && !(phase === "turn" && view.turn === seat.id) ? SAID[p.did] : null;
    return {
      sub: p.out ? "out" : <Feathers left={p.lives} of={view.maxLives} />,
      badge: view.dealer === seat.id ? "D" : undefined,
      badgeName: "Dealer",
      active: busy === seat.id,
      mood: busy === seat.id ? (phase === "look" && (last.kind === "cuckoo" || last.kind === "king") ? "shock" : "think") : p.card ? "win" : undefined,
      dim: !p.in || seat.gone,
      front: p.in ? (
        <span className="ck-spot" data-breath={phase === "look" && last.kind === "keep" ? "" : undefined}>
          <span key={kind ? last.n : "still"} className="ck-card" data-move={kind} data-mine={!p.card && face ? "" : undefined} style={{ "--steps": steps, "--nth": turns.indexOf(seat.id) } as CSSProperties}>
            {face ? <CardFace card={face} ring={p.card ? "var(--color-gold)" : undefined} /> : <CardBack />}
          </span>
          {said && (
            <b key={said} className="ck-said">
              {said}
            </b>
          )}
          {seat.id !== view.dealer && <Arrow state={state(seat.id)} />}
          {seat.id === seats[0] && end !== view.dealer && view.players[end].in && <Arrow state={state(end)} at="in" />}
        </span>
      ) : undefined,
    };
  };
}

/* ------------------------------------------------------------------ */
/* The clock                                                           */
/* ------------------------------------------------------------------ */

/** What I look like with a card worth this much: nobody needs to know the order of a pack. */
const moodFor = ({ value, safe }: MyView): Mood => (safe ? "sly" : value >= 13 ? "win" : value >= 9 ? "happy" : value >= 6 ? "idle" : "sad");

const a = (name: string) => `${/^[ae]/.test(name) ? "An" : "A"} ${name}`;

/** What I say about my card. */
function sentence({ swapped, name, text }: MyView): string {
  if (!swapped) return text;
  if (swapped.better === null) return `${a(name)}. The same again.`;
  return swapped.better ? `${a(name)}! Better.` : `${a(name)}. ${swapped.mine ? "Oops!" : "Thanks a lot!"}`;
}

/** Cards nobody has had yet. */
function Pack({ away, taken }: { /** The dealer has laid a card away here. */ away: boolean; taken: boolean }) {
  return (
    <span className="ck-pack">
      {away && (
        <span className="ck-away">
          <CardBack dim />
        </span>
      )}
      <CardBack />
      <CardBack />
      <CardBack />
      {taken && (
        <span className="ck-draw" aria-hidden>
          <CardBack />
        </span>
      )}
    </span>
  );
}

/** Who stands on the other side of my card: the one I would swap with, whoever has the card I gave away, or whoever has to decide now. */
function Beside({ view, table, me, covered }: Pick<Props, "view" | "table"> & { me: PlayerId; covered: boolean }) {
  const { mine, last, phase, dealer, players } = view;
  const swapped = mine?.swapped;
  const person = (id: PlayerId, card: Card | null, mood: Mood, given?: boolean, lit = true) => (
    <span className="ck-beside" data-lit={lit ? "" : undefined}>
      <Character key={id} index={table.who(id).avatar} mood={mood} flip still={!lit} />
      <span key={`${id}${card}`} className="ck-held" data-given={given ? "" : undefined}>
        {card ? <CardFace card={card} /> : <CardBack />}
      </span>
    </span>
  );
  if (swapped?.with) return covered ? person(swapped.with, null, "deadpan") : person(swapped.with, swapped.gave, swapped.better === null ? "idle" : swapped.better ? "sad" : "win", true);
  const packing = phase === "look" && last.kind === "pack";
  if (packing || view.turn === dealer) return <span className="ck-beside" data-lit=""><Pack away={view.laidAway} taken={packing && last.who !== me} /></span>;
  if (!mine) return view.next ? person(view.next, null, "idle") : null;
  if (!players[me].did) return mine.neighbour ? person(mine.neighbour, null, mine.canKeep ? "think" : "idle", false, mine.canKeep) : <span className="ck-beside"><Pack away={false} taken={false} /></span>;
  const old = mine.knows.find((k) => k.who);
  if (old && !covered) return person(old.who!, old.card, "idle", false, false);
  const busy = view.turn ?? last.who;
  return busy && busy !== me ? person(busy, players[busy].card, view.turn ? "think" : "idle", false, false) : null;
}

/** Under the balcony, on either side of the line of words. */
const Weights = () => (
  <>
    <Weight className="ck-weight" />
    <Weight className="ck-weight" />
  </>
);

function Balcony({ view, table, me, covered }: Pick<Props, "view" | "table" | "me"> & { covered: boolean }) {
  const { mine, last, phase } = view;
  const standing = mine ? me.id : (view.turn ?? last.who);
  const swapped = mine?.swapped;
  const mood: Mood = !mine || covered ? "deadpan" : swapped ? (swapped.better === null ? "deadpan" : swapped.better ? "win" : "shock") : moodFor(mine);
  return (
    <div className="ck-house" data-breath={phase === "look" && last.kind === "keep" ? "" : undefined}>
      <Weights />
      <Clock className="ck-clock" />
      {standing && <Character key={mood} index={table.who(standing).avatar} mood={mood} className="ck-me" />}
      <Beside view={view} table={table} me={me.id} covered={covered} />
      <span key={mine && !covered ? mine.card : "back"} className="ck-big" data-new={swapped ? (swapped.with ? "swap" : "pack") : phase === "deal" ? "deal" : undefined}>
        {mine && !covered ? <CardFace card={mine.card} /> : <CardBack />}
      </span>
      {mine && !covered && (
        <p key={mine.text} className="ck-bubble">
          {plain(sentence(mine), table)}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cuckoo!                                                             */
/* ------------------------------------------------------------------ */

/** The door flies open, and out comes the bird, into the face of whoever tried it. */
function Burst({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const { kind, who, with: owner, card } = view.last;
  const pack = kind === "king";
  useEffect(() => {
    if (who === me.id) buzz([0, 180, 60, 320, 60]);
  }, [who, me.id]);
  return (
    <div className="ck-burst" data-kind={kind} role="status">
      <svg viewBox="0 0 366 276" preserveAspectRatio="xMidYMin slice" aria-hidden>
        <rect x="-300" y="-300" width="1000" height="900" fill="#8d5227" />
        {Array.from({ length: 20 }, (_, i) => (
          <path key={i} d={`M${-320 + i * 52} -300V600`} stroke="#5e3418" strokeWidth="3.5" opacity="0.55" />
        ))}
        <g transform="translate(72 178) scale(1.75)">
          <Door open />
        </g>
        <g transform="translate(78 122) rotate(9)">
          <g className="ck-boing">
            <Spring long={110} turns={6} />
          </g>
          <g className="ck-out">
            <g transform="translate(76 -78) scale(0.94)">
              <Bird />
            </g>
          </g>
        </g>
      </svg>
      <Character index={table.who(who!).avatar} mood="shock" className="ck-victim" flip />
      <span className="ck-owner">
        {owner ? <Character index={table.who(owner).avatar} mood="win" still /> : <Pack away={false} taken={false} />}
        <span>
          <CardFace card={card!} ring="var(--color-gold)" />
        </span>
      </span>
      <p className="pk-moment-title">{pack ? "Doesn\u2019t count!" : "Cuckoo!"}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* All cards up                                                        */
/* ------------------------------------------------------------------ */

function Shown({ row, view, table, me, up, told, large }: Pick<Props, "view" | "table"> & { row: SummaryRow; me: PlayerId; up: boolean; told: boolean; /** Room for the whole of them. */ large: boolean }) {
  const lost = told && row.lost;
  const { avatar } = table.who(row.id);
  const mood: Mood = !told ? "think" : row.out ? "sad" : row.lowest ? "shock" : "happy";
  return (
    <li data-low={told && row.lowest ? "" : undefined} data-high={told && !row.lowest ? "" : undefined} data-me={row.id === me ? "" : undefined}>
      <span className="ck-shown">
        {up ? (
          <span className="ck-over">
            <CardFace card={row.card} ring={told && row.lowest ? "var(--color-coral)" : undefined} />
          </span>
        ) : (
          <CardBack />
        )}
        {!large && <Avatar index={avatar} mood={mood} className="ck-face" />}
      </span>
      {large && <Character key={mood} index={avatar} mood={mood} className="ck-stands" />}
      <b className="ck-name" data-long={table.who(row.id).name.length > 10 ? "" : undefined}>{row.id === me ? "You" : table.who(row.id).name}</b>
      <Feathers key={String(told)} left={told ? row.lives : row.lives + (row.lost ? 1 : 0)} of={view.maxLives} lost={lost ? 1 : 0} />
    </li>
  );
}

/** Everybody's card, in the order they sit. The lowest one jumps out. */
function Show({ view, table, me }: Props) {
  const summary = view.summary!;
  const beat = useBeats(table.step, table.calm ? [] : [0.45, 1.25]);
  const [up, told] = table.calm ? [true, true] : [beat > 0, beat > 1];
  const rows = table.seats.flatMap((s) => summary.rows.find((r) => r.id === s.id) ?? []);
  const lost = summary.rows.some((r) => r.id === me.id && r.lost);
  return (
    <div className="ck-show" data-n={rows.length} data-large={rows.length < 5 ? "" : undefined}>
      <Gable open={up} className="ck-gable" />
      <div role="status">
        <h1>{!told ? "Cards up!" : <Line text={lost ? view.prompt : summary.line} table={table} />}</h1>
        {told && summary.note && (
          <p>
            <Line text={summary.note} table={table} />
          </p>
        )}
      </div>
      <ol>
        {rows.map((row) => (
          <Shown key={row.id} row={row} view={view} table={table} me={me.id} up={up} told={told} large={rows.length < 5} />
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Whoever has the most feathers left stands on the balcony, and the bird sings for them. */
function Winner({ view, table }: Props) {
  const winners = table.seats.filter((s) => view.players[s.id].place === 1);
  return (
    <div className="ck-end" role="status">
      {!table.calm && <Confetti />}
      <h1>
        <Line text={view.news.at(-1)!.text} table={table} />
      </h1>
      <div className="ck-house">
        <Weights />
        <Clock
          className="ck-clock"
          door={
            <Door open>
              <g transform="translate(-14 -84) scale(0.74)">
                <Bird />
              </g>
            </Door>
          }
        />
        <span className="ck-winners" data-n={winners.length}>
          {winners.slice(0, 4).map((s) => (
            <Character key={s.id} index={s.avatar} mood="win" crowned />
          ))}
        </span>
      </div>
      {winners.length === 1 && <Feathers left={view.players[winners[0].id].lives} of={view.maxLives} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The screen                                                          */
/* ------------------------------------------------------------------ */

const KEEP = (
  <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 13l5.5 5.5L20 6.5" />
  </svg>
);
const SWAP = (
  <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 8.5h16M14.5 3.5l5 5-5 5M21 16H5M9.5 21l-5-5 5-5" />
  </svg>
);

function Buttons({ view, table, send, busy, tellWhy }: Pick<Props, "view" | "table" | "send" | "busy"> & { tellWhy: (why: string | null) => void }) {
  const [covered] = useCover();
  const mine = view.mine!;
  // It looks the same with a king, so that nobody can read it off my buttons. That is the only card it says no to.
  const button = (type: Move["type"], icon: ReactNode, children: ReactNode, act: () => void) => (
    <button type="button" className="btn btn-gold ck-button" data-testid={type} disabled={busy} onClick={act}>
      {icon}
      <span>{children}</span>
    </button>
  );
  return (
    <div className="ck-buttons" style={mine.canKeep ? undefined : { visibility: "hidden" }}>
      {button("keep", KEEP, "Keep it", () => void send({ type: "keep" }))}
      {button(
        "swap",
        SWAP,
        mine.neighbour ? (
          <>
            Swap with <b data-long={table.who(mine.neighbour).name.length > 10 ? "" : undefined}>{table.who(mine.neighbour).name}</b>
          </>
        ) : (
          "Swap with the pack"
        ),
        () => (mine.canSwap ? void send({ type: "swap" }) : tellWhy(covered ? "Look at your card first." : "A king stays with you.")),
      )}
    </div>
  );
}

/** One line above the buttons. What just happened stands at the top already, so here it is what that means for me, or who is next. */
function askFor({ view, table, me }: Pick<Props, "view" | "table" | "me">): string {
  const { mine, last, phase, turns, prompt } = view;
  if (mine?.canKeep) return mine.neighbour ? "Keep it, or pass it on?" : "Keep, or try the pack?";
  const next = turns[turns.indexOf(last.who ?? "") + 1];
  if (phase !== "look" || last.kind === "keep" || !next) return plain(prompt, table);
  if (last.kind === "swap" && last.with === me.id) return `${table.who(last.who!).name} took your card. You are next.`;
  if (last.kind === "cuckoo" && last.who === me.id) return "You keep what you have.";
  if (last.with === me.id) return plain(prompt, table);
  return next === me.id ? "You are next." : `${table.who(next).name} is next.`;
}

export function Pocket(props: Props) {
  const { view, table, me } = props;
  const [why, tellWhy] = useWhy();
  const [covered] = useCover();
  const { mine, last, phase } = view;
  if (phase === "over") return <PocketTable className="ck" table={table} news={view.news} mine={false} sheet={<Winner {...props} />} />;
  if (view.summary) return <PocketTable className="ck" table={table} news={view.news} mine={false} sheet={<Show {...props} />} />;
  const burst = phase === "look" && (last.kind === "cuckoo" || last.kind === "king");
  return (
    <PocketTable
      className={cx("ck", !mine && "ck-watch")}
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view, table, me.id, covered)} front="card" />}
      ask={askFor(props)}
      why={why}
      actions={mine && <Buttons {...props} tellWhy={tellWhy} />}
    >
      {mine ? (
        <Secret className="ck-secret" covered={<Balcony {...props} covered />}>
          <Balcony {...props} covered={false} />
        </Secret>
      ) : (
        <Balcony {...props} covered />
      )}
      {burst && <Burst key={last.n} {...props} />}
    </PocketTable>
  );
}
