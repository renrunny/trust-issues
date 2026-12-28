"use client";

/** Cribbage on phones alone: the board with everybody's pegs, below it the count or whatever is being counted, and my own cards. */

import type { ReactNode } from "react";
import { byRank, lowValue, rankLabel, rankName, rankOf, SUIT_NAMES, suitOf, type Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { Line as Text, plain } from "@/games/_shared/news";
import { usePicked, useWhy } from "@/games/_shared/Phone";
import { cap, some } from "@/games/_shared/play";
import { PocketHand, PocketScores, PocketTable, Rail, useCover, useFresh, type RailSeat } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { Avatar, Character, Confetti, cx, useClock } from "@/hub/kit";
import { Board, LANES, type Runner } from "./Board";
import { Skunk } from "./Skunk";
import type { Line, Move, ShowView, View } from "./rules";
import { FIRST_LINE, lineEvery, showSeconds, verdictAt } from "./timing";
import "./cribbage.css";

type Props = PocketProps<View, Move>;
type At = Pick<Props, "view" | "table" | "me">;

const GOLD = "var(--color-gold)";

/** "Your crib", "Maya's hand" */
const whose = (id: PlayerId, what: string, table: Pick<TableView, "who">, me: PlayerId): string => (id === me ? `Your ${what}` : `${table.who(id).name}'s ${what}`);

/* ------------------------------------------------------------------ */
/* How far the counting has got                                        */
/* ------------------------------------------------------------------ */

interface Said {
  lines: number;
  sum: number;
  /** Everything has been said, and it has sunk in. */
  done: boolean;
}

/** What has been said so far of the hand on show. Read off the clock, so that all phones say it at the same time. */
function useSaid(view: View, table: TableView): Said {
  const counting = view.phase === "show";
  const { fraction } = useClock({ clock: counting ? table.clock : null, serverNow: table.serverNow, paused: table.paused });
  const all = view.show?.lines ?? [];
  if (!counting || fraction === null) return { lines: all.length, sum: all.at(-1)?.sum ?? 0, done: true };
  const gone = (1 - fraction) * showSeconds(all.length);
  const lines = all.filter((_, i) => gone >= FIRST_LINE + i * lineEvery(all.length)).length;
  return { lines, sum: lines ? all[lines - 1].sum : 0, done: gone >= verdictAt(all.length) };
}

/* ------------------------------------------------------------------ */
/* Everybody, and their pegs                                           */
/* ------------------------------------------------------------------ */

/** Where everybody's pegs are. While a hand is counted its owner's walk along with every line. */
function runnersOf(view: View, said: Said, fresh: boolean): Runner[] {
  const { show, gain, won } = view;
  return Object.entries(view.players).map(([id, p]) => {
    if (won) return { id, at: p.score, back: p.back, mood: id === won.who ? "win" : p.skunked ? "shock" : "sad" };
    if (view.phase === "show" && show?.who === id) return { id, at: show.before + said.sum, back: said.sum ? show.before : p.back, mood: said.sum ? "happy" : "idle" };
    const now = fresh && view.phase !== "show" && gain?.who === id;
    return { id, at: p.score, back: p.back, plus: now ? gain!.points : undefined, mood: now ? "happy" : "idle" };
  });
}

/** For whoever hasn't even got to the skunk line when it is all over. */
const SkunkSign = () => (
  <svg viewBox="-20 -18 40 32" role="img" aria-label="skunked" className="cb-skunked">
    <Skunk />
  </svg>
);

function about(view: View, table: TableView, runners: readonly Runner[]) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const at = Math.min(view.target, runners.find((r) => r.id === seat.id)!.at);
    const mood = view.won ? (seat.id === view.won.who ? "win" : p.skunked ? "shock" : "sad") : undefined;
    return {
      // With three or four there is only room for the number.
      sub: p.skunked ? <SkunkSign /> : table.seats.length > 2 ? at : `${at} ${at === 1 ? "pt" : "pts"}`,
      badge: p.dealer ? "D" : undefined,
      badgeName: "Dealer",
      cards: view.phase === "lay" || view.phase === "play" || view.phase === "sweep" ? p.cards : undefined,
      active: view.turn === seat.id,
      tone: LANES[seat.index],
      mood,
      says: p.go && !view.won ? "Go" : view.answered.includes(seat.id) ? "\u2713" : undefined,
    };
  };
}

/* ------------------------------------------------------------------ */
/* The crib                                                            */
/* ------------------------------------------------------------------ */

/** A box with room for four cards, and the face of whoever gets what is in it. */
function Crib({ view, table, me }: At) {
  const { owner, count } = view.crib;
  const inside = count || view.answered.length * view.toLay;
  return (
    <div className="cb-crib" role="img" aria-label={`${whose(owner, "crib", table, me.id)}, ${some(inside, "card")}`}>
      <Avatar index={table.who(owner).avatar} ring={LANES[table.who(owner).index]} mood={inside === 4 ? "sly" : "idle"} />
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i}>{i < inside && <CardBack className="cb-drop" style={{ animationDelay: `${(i % Math.max(1, view.toLay)) * 0.12}s` }} />}</span>
      ))}
    </div>
  );
}

/** One line, also for whoever has a long name: "Put one in Christopher's crib." */
function askOf(view: View, table: TableView, me: SeatView): string {
  const text = plain(view.prompt, table);
  return view.phase === "lay" && me.waiting && text.length > 30 ? text.replace(/^Lay (.*) away/, "Put $1") : text;
}

/** What laying cards away is about, for as long as somebody might still wonder. */
function CribHint({ view, table, me }: At) {
  if (view.handNo > 2) return null;
  return (
    <p className="cb-hint" style={view.phase === "deal" ? { visibility: "hidden" } : undefined}>
      {view.crib.owner === me.id ? "It counts for you, so be generous." : `It counts for ${table.who(view.crib.owner).name}, so be stingy.`}
    </p>
  );
}

/** The pack, with the card that was turned up on top. */
function Starter({ card, large }: { card: Card; large?: boolean }) {
  return (
    <span className="cb-starter" data-large={large ? "" : undefined}>
      <CardBack />
      {large ? (
        <span className="cb-flip">
          <CardFace card={card} ring={rankOf(card) === "J" ? GOLD : undefined} />
          <CardBack />
        </span>
      ) : (
        <CardFace card={card} />
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* The count                                                           */
/* ------------------------------------------------------------------ */

const R = 42;
const ROUND = 2 * Math.PI * R;
/** Where a count is on the ring: 0 and 31 at the top. */
const onRing = (n: number) => ({ x: 50 + R * Math.sin((n / 31) * 2 * Math.PI), y: 50 - R * Math.cos((n / 31) * 2 * Math.PI) });

/** The sum so far, and how far it is to 15 and to 31. `next` is where the card that is up would take it. */
function Count({ n, next }: { n: number; next?: number }) {
  const arc = (k: number) => ({ strokeDasharray: `${((k / 31) * ROUND).toFixed(1)} 400` });
  return (
    <svg className="cb-count" viewBox="0 -8 100 116" role="img" aria-label={`The count is ${n}`} data-hit={n === 15 || n === 31 ? "" : undefined}>
      <circle cx="50" cy="50" r={R + 7} fill="#2a1609" stroke="#6f3f17" strokeWidth="3" />
      <g fill="none" strokeWidth="9" transform="rotate(-90 50 50)">
        <circle cx="50" cy="50" r={R} stroke="#ffffff1f" />
        {next !== undefined && <circle cx="50" cy="50" r={R} stroke="#ffe9a8" strokeOpacity="0.45" style={arc(next)} />}
        {n > 0 && <circle cx="50" cy="50" r={R} stroke="#ffcc3d" className="cb-arc" style={arc(n)} />}
      </g>
      {[15, 31].map((mark) => {
        const { x, y } = onRing(mark);
        const on = n === mark || next === mark;
        return (
          <g key={mark} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={n > mark ? 0.45 : 1}>
            <circle r="13" fill={on ? "#ffcc3d" : "#5a3413"} stroke="#22143f" strokeWidth="2.5" />
            <text y="5.5" textAnchor="middle" fontSize="15.5" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill={on ? "#2e2000" : "#ffe9c9"}>
              {mark}
            </text>
          </g>
        );
      })}
      <text key={n} className="cb-number" x="50" y="64" textAnchor="middle" fontSize="40" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill="#fff8ec">
        {n}
      </text>
    </svg>
  );
}

/** Not every point deserves a shout. */
function shoutFor(view: View): string | null {
  const { gain } = view;
  if (!gain || gain.from !== "play") return null;
  if (gain.text.includes("of a kind")) return gain.text.includes("four of") ? "Four of a kind!" : "Three of a kind!";
  const run = gain.text.match(/a run of (four|five|six|seven)/);
  if (run) return `A run of ${run[1]}!`;
  return gain.text.startsWith("31") ? "31!" : null;
}

/** The cards of this count, each with the face of whoever played it. Those that made the last points are lit. */
function Pile({ view, table, me }: At) {
  const { pile, gain } = view;
  const last = pile.at(-1);
  const lit = gain && last && gain.cards.includes(last.card) ? gain.cards : [];
  return (
    <ol className="cb-pile" aria-label="Played since the count began" data-many={pile.length > 5 ? "" : undefined}>
      {!pile.length && <li className="cb-slot" />}
      {pile.map((p) => (
        <li key={p.card} data-mine={p.seat === me.id ? "" : undefined} data-last={p === last ? "" : undefined}>
          <CardFace card={p.card} ring={lit.includes(p.card) ? GOLD : undefined} />
          <Avatar index={table.who(p.seat).avatar} ring={LANES[table.who(p.seat).index]} className="cb-by" />
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Counting a hand                                                     */
/* ------------------------------------------------------------------ */

/** So many lines only fit in smaller letters. */
const MANY = 5;

const small = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** "Fifteen two, fifteen four, and a pair is six." for as many lines as have been said. */
function aloud(lines: readonly Line[], said: number): string[] {
  return lines.slice(0, said).map((x, i) => {
    const last = i === lines.length - 1;
    return `${i ? (last ? "and " : "") : ""}${i ? small(x.text) : x.text}${last ? "." : ","}`;
  });
}

/** Why a line is worth its points, for whoever has never played. */
function because({ kind, cards }: Line): string {
  const ranks = cards.map((c) => rankLabel(rankOf(c)));
  switch (kind) {
    case "fifteen":
      return `${cards
        .map((c) => Math.min(10, lowValue(c)))
        .sort((a, b) => b - a)
        .join(" + ")} = 15`;
    case "pair":
      return cards.length === 2 ? `${ranks.join(", ")}: 2 alike` : cards.length === 3 ? "Three pairs in there: 2 + 2 + 2" : "Six pairs in there: 6 \u00d7 2";
    case "run":
      return `${ranks.join(", ")}: ${cards.length} in a row`;
    case "flush":
      return `${cards.length} ${SUIT_NAMES[suitOf(cards[0])]}`;
    case "nobs":
      return `${ranks.join(" and ")}: both ${SUIT_NAMES[suitOf(cards[0])]}`;
    default:
      return "";
  }
}

/** Four cards and the one that was turned up. The cards of the line that is being said come up. */
function Five({ cards, starter, lit, size }: { cards: readonly Card[]; starter: Card; lit: readonly Card[] | null; size?: "small" }) {
  return (
    <div className="cb-five" data-size={size}>
      {[...cards, starter].map((c, i) => (
        <span key={c} data-lit={lit?.includes(c) ? "" : undefined} data-off={lit && !lit.includes(c) ? "" : undefined} data-starter={i === 4 ? "" : undefined}>
          <CardFace card={c} ring={lit?.includes(c) ? GOLD : undefined} />
        </span>
      ))}
    </div>
  );
}

function Showing({ view, table, me, show, said }: At & { show: ShowView; said: Said }) {
  const now = said.lines ? show.lines[said.lines - 1] : null;
  const words = aloud(show.lines, said.lines);
  const best = said.done && show.points === 29;
  const special = said.done && !show.points;
  return (
    <div className="cb-show">
      <h1>
        <Avatar index={table.who(show.who).avatar} ring={LANES[table.who(show.who).index]} mood={said.sum ? "happy" : "idle"} className="text-[1.25rem]" />
        <span>{whose(show.who, show.what, table, me.id)}</span>
        <b key={said.sum}>{said.sum}</b>
      </h1>
      <Five cards={show.cards} starter={view.starter!} lit={best ? [...show.cards, view.starter!] : now ? now.cards : null} />
      {best && !table.calm && <Confetti />}
      {!best && !special && <p className="cb-because">{now ? because(now) : "\u00a0"}</p>}
      {best && (
        <div className="cb-best">
          <p className="pk-moment-title">29!</p>
          <p>The best hand there is.</p>
        </div>
      )}
      {!best && (
        <p className="cb-aloud" data-many={show.lines.length > MANY ? "" : undefined} aria-live="polite">
          <span>
            {special ? (
              <b>
                <Text text={show.verdict} table={table} />
              </b>
            ) : (
              words.map((w, i) => (
                <span key={i} data-now={i === words.length - 1 ? "" : undefined}>
                  {w}{" "}
                </span>
              ))
            )}
          </span>
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

function Won({ view, table, me }: At) {
  const won = view.won!;
  const mine = won.who === me.id;
  const { name, avatar } = table.who(won.who);
  const low = won.skunked.includes(me.id) ? me.id : won.skunked[0];
  const sad = won.groan ? won.left.filter((x) => x.uncounted >= x.toGo).sort((a, b) => a.toGo - b.toGo)[0] : null;
  return (
    <div className="cb-won">
      {!table.calm && <Confetti />}
      <div className="cb-winner">
        <Character index={avatar} mood="win" crowned className="shrink-0 text-[6.2rem]" />
        <div>
          <p className="pk-moment-title" data-long={!mine && name.length > 6 ? "" : undefined}>
            {mine ? "You win!" : `${name} wins!`}
          </p>
          <p className="cb-how">with {won.text.replace(/, for \w+$/, "")}</p>
          <div className="cb-few">
            {byRank(view.gain!.cards, lowValue).map((c) => (
              <CardFace key={c} card={c} ring={GOLD} />
            ))}
          </div>
        </div>
      </div>
      {sad && (
        <div className="cb-groan">
          <Avatar index={table.who(sad.id).avatar} mood="sad" ring={LANES[table.who(sad.id).index]} className="text-[1.6rem]" />
          <p>
            <Text text={sad.id === me.id ? won.groan!.replace(/^\{[^}]+\}/, "You") : won.groan!} table={table} />
          </p>
          <div className="cb-few">
            {sad.cards.map((c) => (
              <CardFace key={c} card={c} />
            ))}
          </div>
        </div>
      )}
      {!sad && low && (
        <div className="cb-groan cb-stinks">
          <span className="cb-smelly">
            {won.skunked.map((id) => (
              <Avatar key={id} index={table.who(id).avatar} mood="shock" ring={LANES[table.who(id).index]} className="text-[1.6rem]" />
            ))}
          </span>
          <p>
            <b>{won.skunked.length > 1 ? `${won.skunked.length === 2 ? "Two" : "Three"} are skunked!` : low === me.id ? "You are skunked!" : `${table.who(low).name} is skunked!`}</b>
            {view.skunkLine * 2 > view.target + 1 ? `Not even at ${view.skunkLine}.` : "Not even half way."}
          </p>
          <svg viewBox="-22 -19 44 33" aria-hidden className="cb-skunk">
            <g transform="scale(-1 1)">
              <Skunk />
            </g>
          </svg>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My cards and the button                                             */
/* ------------------------------------------------------------------ */

/** The button for my turn: what it does, and below that what comes of it. */
function Go({ id, busy, off, hidden, onClick, children, sub }: { id: string; busy?: boolean; off?: boolean; hidden?: boolean; onClick?: () => void; children: ReactNode; sub?: ReactNode }) {
  return (
    <button type="button" className="btn btn-gold btn-lg cb-go" data-testid={id} style={hidden ? { visibility: "hidden" } : undefined} disabled={busy || off} onClick={onClick}>
      <span>{children}</span>
      {sub && <small>{sub}</small>}
    </button>
  );
}

const theCards = (cards: readonly Card[]): string => cards.map((c) => `the ${rankName(rankOf(c))}`).join(" and ");
const same = (a: readonly Card[], b: readonly Card[]): boolean => a.length === b.length && a.every((c) => b.includes(c));

function useMine({ view, me, send, busy }: Props) {
  const mine = view.mine!;
  const [covered] = useCover();
  const [picked, tap, drop] = usePicked(mine.hand, mine.lay?.need ?? 1);
  const [why, tellWhy] = useWhy();
  const { lay } = mine;
  const up = lay?.done && !picked.length ? mine.away : picked;
  const play = mine.plays.find((x) => x.card === picked[0]);

  let button: ReactNode;
  if (lay) {
    const ready = up.length === lay.need;
    const keeps = lay.choices.find((c) => same(c.cards, up))?.keeps ?? 0;
    button = (
      <Go id="lay" busy={busy} off={!ready} hidden={lay.done && (!ready || same(up, mine.away))} onClick={() => void send({ type: "lay", cards: [...up] }).then(drop)} sub={ready && !covered && (keeps ? `You keep ${some(keeps, "point")}` : "No points in the rest yet")}>
        {!ready ? `Pick ${lay.need === 1 ? "one card" : up.length ? "one more" : "two cards"}` : covered ? "Lay them away" : `Lay ${theCards([...up].sort((a, b) => mine.hand.indexOf(a) - mine.hand.indexOf(b)))} away`}
      </Go>
    );
  } else {
    button = (
      <Go
        id="play"
        busy={busy}
        off={!play}
        hidden={!me.waiting}
        onClick={() => void send({ type: "play", card: picked[0] }).then(drop)}
        sub={play && !covered && (play.text ? cap(play.text) : `That makes ${play.count}`)}
      >
        {!play ? "Pick a card" : covered ? "Play it" : `Play the ${rankName(rankOf(play.card))}`}
      </Go>
    );
  }
  // When my cards are gone their place stays, so that the count doesn't move.
  const hand = !mine.hand.length ? (
    <div className="cb-none" />
  ) : (
    <PocketHand
      className="cb-hand"
      cards={mine.hand}
      picked={up}
      playable={lay ? mine.hand : mine.legal}
      onTap={(card) => {
        tellWhy(null);
        // What is in the crib already is the first thing to change.
        if (lay?.done && !picked.length) for (const c of mine.away) if (c !== card) tap(c);
        tap(card);
      }}
      onBlocked={() => tellWhy(mine.why ?? "Not that one.")}
    />
  );
  return { hand, button, why, next: play && !covered ? play.count : undefined };
}

/* ------------------------------------------------------------------ */
/* The screens                                                         */
/* ------------------------------------------------------------------ */

/** For whoever was talking: the cards of the counts before this one, and what I can look forward to. */
function Missed({ view }: { view: View }) {
  const [covered] = useCover();
  const worth = view.mine?.worth;
  return (
    <>
      {view.before.length > 0 && (
        <div className="cb-earlier">
          <p>Played before this count</p>
          <div className="cb-few">
            {view.before.map((p) => (
              <CardFace key={p.card} card={p.card} />
            ))}
          </div>
        </div>
      )}
      {typeof worth === "number" && !covered && view.phase !== "show" && !view.won && <p>Your four cards are worth {some(worth, "point")} with the one that was turned up.</p>}
    </>
  );
}

function Playing(props: Props) {
  const { view, table, me } = props;
  const mine = useMine(props);
  const said = useSaid(view, table);
  const fresh = useFresh(view.gain?.n ?? 0, 2800);
  const runners = runnersOf(view, said, fresh);
  const { phase, show, won } = view;
  const shout = fresh && (phase === "play" || phase === "sweep") ? shoutFor(view) : null;
  const counting = phase === "show" || !!won;
  return (
    <PocketTable
      className={`cb cb-${table.seats.length}`}
      table={table}
      news={view.news}
      mine={me.waiting}
      missed={<Missed view={view} />}
      rail={<Rail table={table} me={me.id} about={about(view, table, runners)} />}
      ask={counting ? undefined : askOf(view, table, me)}
      why={mine.why}
      hand={counting ? undefined : mine.hand}
      actions={counting ? undefined : mine.button}
    >
      <Board runners={runners} target={view.target} skunkLine={view.skunkLine} table={table} me={me.id} />
      <div className="cb-zone" data-phase={phase}>
        {won ? (
          <Won view={view} table={table} me={me} />
        ) : show ? (
          <Showing view={view} table={table} me={me} show={show} said={said} />
        ) : phase === "deal" || phase === "lay" ? (
          <>
            <Crib view={view} table={table} me={me} />
            <CribHint view={view} table={table} me={me} />
          </>
        ) : phase === "starter" ? (
          <div className="cb-turned">
            <Crib view={view} table={table} me={me} />
            <Starter key={view.starter} card={view.starter!} large />
          </div>
        ) : (
          <div className="cb-play">
            <Count n={view.count} next={mine.next} />
            <Pile view={view} table={table} me={me} />
            <Starter card={view.starter!} />
            {shout && (
              <p key={view.gain!.n} className={cx("pk-moment-title", "cb-shout")}>
                {shout}
              </p>
            )}
          </div>
        )}
      </div>
    </PocketTable>
  );
}

/** Between hands: the board once more, and where everybody's points came from. */
function Scores({ view, table, me }: At) {
  const { line, rows, nextDealer } = view.summary!;
  const ahead = `{${me.id}} leads`;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={line.startsWith(ahead) ? line.replace(ahead, "You lead") : <Text text={line} table={table} />}
      columns={["Play", "Hand", "Crib"]}
      rows={rows.map((r) => ({ who: r.id, cells: [r.play || "\u2013", r.hand || "\u2013", r.crib ?? ""], total: r.total }))}
      foot={`The next crib is ${nextDealer === me.id ? "yours" : `${table.who(nextDealer).name}'s`}.`}
    >
      <Board runners={Object.entries(view.players).map(([id, p]) => ({ id, at: p.score, back: p.back }))} target={view.target} skunkLine={view.skunkLine} table={table} me={me.id} />
    </PocketScores>
  );
}

export function Pocket(props: Props) {
  const { view, table, me } = props;
  if (view.summary) return <PocketTable className="cb" table={table} news={view.news} mine={false} sheet={<Scores view={view} table={table} me={me} />} />;
  return <Playing {...props} />;
}


