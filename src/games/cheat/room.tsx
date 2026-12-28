"use client";

/**
 * The TV during a hand: everybody on the far side of one round table, facing
 * the couch, with the pile in front of them. Whoever speaks does it in letters
 * that can be read from the kitchen.
 */

import type { CSSProperties, ReactNode } from "react";
import { rankOf, type Card } from "@/cards/cards";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { CardBack, CardFace, Character, Confetti, listNames, memberOf, useClock, type Mood } from "@/hub/kit";
import { Line } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { BackArt, Fan, Pile } from "./pile";
import type { View } from "./rules";
import { inWords, spoken, times, turnsAt } from "./words";

/* ------------------------------------------------------------------ */
/* Where everybody sits                                                */
/* ------------------------------------------------------------------ */

/** By the number of players: room per chair and size of the characters, in rem, and how far to the side they hold their cards. */
const CHAIRS: Record<number, [step: number, size: number, hold: number]> = { 2: [30, 12.6, 0.4], 3: [25, 12.6, 0.4], 4: [18, 12.2, 0.4], 5: [14.8, 11.8, 0.3], 6: [12.6, 11, 0.22], 7: [10.9, 10.2, 0.22], 8: [9.6, 9.4, 0.22] };
/** Half the width and half the depth of the table. */
const TABLE = { x: 47, y: 22 };

interface Chair {
  /** From the middle of the screen, in rem. */
  x: number;
  /** How much nearer to the couch than the far edge of the table: it is round. */
  y: number;
  size: number;
  hold: number;
}

function chairOf(i: number, n: number): Chair {
  const [step, size, hold] = CHAIRS[Math.min(8, Math.max(2, n))];
  // A crowd moves up a little, so that the cards of the last one stay on the screen.
  const x = (i - (n - 1) / 2) * step - (n > 5 ? 0.6 : 0);
  return { x, y: TABLE.y * (1 - Math.sqrt(1 - (x / TABLE.x) ** 2)), size, hold };
}

const at = ({ x, y, size, hold }: Chair): CSSProperties => ({ "--x": `${x.toFixed(2)}rem`, "--y": `${y.toFixed(2)}rem`, "--size": `${size}rem`, "--hold": hold }) as CSSProperties;

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

export function Room({ view, table, told, going }: { view: View; table: TableView; /** The cards have been turned over and seen. */ told: boolean; /** The pile is on its way to whoever has to take it. */ going: boolean }) {
  const n = table.seats.length;
  const chair = (id: PlayerId) => chairOf(table.who(id).index, n);
  const { phase, reveal, claim, current, summary } = view;
  const counts = table.seats.map((s) => view.seats[s.id].cards);
  const least = Math.min(...counts);
  const few = counts.filter((c) => c === least).length * 2 <= n;
  // A crown only means something if few wear one, so not yet at the start. Whoever has to take the pile loses it at once.
  const leads = (id: PlayerId) => (summary ? summary.winners.includes(id) : few && view.seats[id].cards === least && least < Math.max(...counts) - 1 && !(told && reveal?.shares.some((x) => x.who === id)));
  const put = claim?.count ?? 0;
  // At the very end the last cards are lifted off the pile and turned over.
  const turned = summary?.last && !summary.last.called ? summary.last.cards.length : 0;
  return (
    <div className="cht-room" data-phase={phase} data-crowd={n > 5 ? "" : undefined} data-tight={n > 4 ? "" : undefined}>
      <BackArt />
      <div className="cht-wall" aria-hidden />
      {table.seats.map((s, i) => (
        <Sitter key={s.id} seat={s} view={view} table={table} told={told} crowned={leads(s.id)} chair={chairOf(i, n)} />
      ))}
      <div className="cht-table" aria-hidden />
      {phase === "window" && <Ring table={table} />}
      {reveal ? (
        <Shares view={view} chair={chair} going={going} />
      ) : (
        <div className="cht-share">
          <Pile size={view.pile - turned} fresh={phase === "window" ? put : 0} from={chair(current).x} />
        </div>
      )}
      {view.pile > 0 && !reveal && !summary && <PileLabel view={view} table={table} />}
      {view.turn === 1 && phase === "play" && (
        <p className="cht-opening">
          Put cards face down. Say what they are.
          <small>The truth is optional.</small>
        </p>
      )}
      <ul className="contents">
        {table.seats.map((s, i) => (
          <Plate key={s.id} seat={s} view={view} told={told} chair={chairOf(i, n)} />
        ))}
      </ul>
      {reveal ? (
        <>
          {[...reveal.callers, reveal.who].map((id) => (
            <Shout key={id} chair={chair(id)} loud={id !== reveal.who} crowned={leads(id)}>
              {id === reveal.who ? spoken(claim!.words) : "Cheat!"}
            </Shout>
          ))}
          <Turned cards={reveal.cards} wrong={reveal.wrong} told={told}>
            <Line text={takes(reveal)} table={table} />
          </Turned>
        </>
      ) : summary ? (
        <Finale view={view} table={table} told={told} chair={chair} />
      ) : claim ? (
        <Speech key={view.turn} text={spoken(claim.words)} chair={chair(claim.who)} />
      ) : (
        <Speech key={`${view.turn}?`} text={`${cap(view.rankNames)}\u2026`} chair={chair(current)} thought />
      )}
    </div>
  );
}

export function moodOf(id: PlayerId, view: View, told: boolean): Mood {
  const { phase, reveal, current, summary } = view;
  if (summary) {
    if (summary.winners.includes(id)) return "win";
    return told && summary.last && !summary.last.honest ? "shock" : "happy";
  }
  if (reveal) {
    const accused = id === reveal.who;
    const caller = reveal.callers.includes(id);
    if (!told) return accused ? "deadpan" : caller ? "point" : "think";
    if (!accused && !caller) return "happy";
    return accused === reveal.honest ? "win" : "shock";
  }
  if (phase === "window") return id === current ? "sly" : view.seats[id].answered ? "deadpan" : "think";
  return id === current ? "think" : "idle";
}

/** Whoever it is about stays in the light. */
const involved = (id: PlayerId, { reveal }: View): boolean => !reveal || id === reveal.who || reveal.callers.includes(id);

/** Somebody on their chair. The table hides the rest of them. */
function Sitter({ seat, view, table, told, crowned, chair }: { seat: SeatView; view: View; table: TableView; told: boolean; crowned: boolean; chair: Chair }) {
  const { reveal } = view;
  // Whoever calls points at the one they don't believe.
  const flip = !!reveal && !told && reveal.callers.includes(seat.id) && table.who(reveal.who).index < seat.index;
  // Tall ones sit deeper in their chair, and a crown makes anybody taller, so that everything stays under the bubbles.
  const deep = Math.max(0, 40 - memberOf(seat.avatar).crown.y) / 200 + (crowned ? 0.07 : 0);
  return (
    <div className="cht-sitter" style={{ ...at(chair), "--deep": `${deep}em` } as CSSProperties} data-shade={involved(seat.id, view) ? undefined : ""} data-gone={seat.gone ? "" : undefined}>
      <span className="cht-chair" aria-hidden />
      <Character index={seat.avatar} mood={seat.gone ? "asleep" : moodOf(seat.id, view, told)} crowned={crowned} flip={flip} />
    </div>
  );
}

/** What the table remembers about somebody. The call that is being settled only counts once the cards have been seen. */
function standing(view: View, id: PlayerId, told: boolean): string | null {
  const { points } = view.seats[id];
  const { reveal } = view;
  const pending = reveal?.who === id && !told;
  const doubted = view.seats[id].doubted - (pending ? 1 : 0);
  const caught = view.seats[id].caught - (pending && !reveal.honest ? 1 : 0);
  // In the first hand of a match nobody has any yet.
  if (view.hand > 1) return points === 1 ? "1 point" : `${points} points`;
  if (caught) return `caught ${times(caught)}`;
  return doubted ? "honest so far" : null;
}

function Plate({ seat, view, told, chair }: { seat: SeatView; view: View; told: boolean; chair: Chair }) {
  const p = view.seats[seat.id];
  const sub = seat.gone ? "left the table" : seat.bot || seat.connected ? standing(view, seat.id, told) : "phone asleep";
  const gets = told ? view.reveal?.shares.find((x) => x.who === seat.id)?.cards : undefined;
  return (
    <li className="cht-seat" style={at(chair)} data-shade={involved(seat.id, view) ? undefined : ""}>
      {p.cards > 0 && <Fan n={p.cards} />}
      {gets !== undefined && <span className="cht-gets">+{gets}</span>}
      <span className="cht-plate" data-active={(view.summary?.winners ?? [view.current]).includes(seat.id) ? "" : undefined} data-gone={seat.gone ? "" : undefined}>
        <b>{seat.name}</b>
        {sub && <small>{sub}</small>}
        {p.answered && (
          <svg viewBox="0 0 24 24" className="cht-tick" role="img" aria-label="has answered">
            <circle cx="12" cy="12" r="10.5" />
            <path d="M7 12.6l3.4 3.4L17 8.8" />
          </svg>
        )}
      </span>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* What is said                                                        */
/* ------------------------------------------------------------------ */

/** Half the width of the screen that a bubble may use, in rem. */
const EDGE = 38.6;

/** The claim, enormous. Or, before it, what somebody is going to have to say. */
function Speech({ text, chair, thought }: { text: string; chair: Chair; thought?: boolean }) {
  // Near enough: letters of this font are a little over half as wide as they are high.
  const half = text.length * 1.42 + 2;
  const middle = Math.max(half - EDGE, Math.min(EDGE - half, chair.x));
  // It comes from beside their head, on the side of the middle, so that it never cuts through a crown.
  const reach = chair.x - middle + (chair.x > 0 ? -1 : 1) * chair.size * 0.3;
  const lean = Math.max(3 - half, Math.min(half - 3, reach * 0.8));
  const drop = (thought ? 12.3 : 13.4) + chair.y - chair.size * 0.75;
  return (
    <p className="cht-speech" data-thought={thought ? "" : undefined} style={{ "--at": `${middle.toFixed(2)}rem`, "--lean": `${reach.toFixed(2)}rem` } as CSSProperties}>
      <svg className="cht-tail" viewBox={`-20 0 40 ${drop + 1}`} style={{ width: "40rem", height: `${drop + 1}rem` }} aria-hidden>
        {thought ? (
          <>
            <ellipse cx={lean + (reach - lean) * 0.4} cy={drop * 0.36 + 0.3} rx="1.05" ry="0.8" />
            <ellipse cx={reach} cy={drop * 0.85} rx="0.6" ry="0.48" />
          </>
        ) : (
          <path d={`M${lean - 1.3} 0L${reach} ${drop}L${lean + 1.3} 0`} />
        )}
      </svg>
      <span>{text}</span>
    </p>
  );
}

/** Everybody who called shouts it at the same time; the one they mean still says what they said. */
function Shout({ chair, loud, crowned, children }: { chair: Chair; loud: boolean; crowned: boolean; children: ReactNode }) {
  return (
    <p className="cht-shout" data-loud={loud ? "" : undefined} data-crowned={crowned ? "" : undefined} style={at(chair)}>
      {children}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* The pile                                                            */
/* ------------------------------------------------------------------ */

/** The seconds in which it can still be called. */
function Ring({ table }: { table: TableView }) {
  const { fraction } = useClock(table);
  const left = fraction ?? 1;
  return (
    <svg className="cht-ring" viewBox="0 0 400 160" data-late={left < 0.38 ? "" : undefined} aria-hidden>
      <ellipse cx="200" cy="80" rx="192" ry="72" />
      <ellipse cx="200" cy="80" rx="192" ry="72" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - left * 100} />
    </svg>
  );
}

function PileLabel({ view, table }: { view: View; table: TableView }) {
  const { claim, pile } = view;
  // One more round of silence and it is over. Everybody should know.
  const last = claim && view.seats[claim.who].cards === 0;
  return (
    <>
      <p className="cht-count">{pile === 1 ? "1 card" : `${pile} cards`}</p>
      {last && (
        <p className="cht-stake">
          If nobody calls,
          <br />
          {table.who(claim.who).name} wins!
        </p>
      )}
    </>
  );
}

/** After a call: what is left of the pile, already split between those who will have to take it. */
function Shares({ view, chair, going }: { view: View; chair: (id: PlayerId) => Chair; going: boolean }) {
  const { shares, cards, pile } = view.reveal!;
  const under = pile - cards.length;
  return shares.map(({ who }, k) => {
    const to = chair(who);
    return (
      <div key={who} className="cht-share" data-going={going ? "" : undefined} style={{ "--tx": `${to.x}rem`, "--ty": `${to.y - 10}rem` } as CSSProperties}>
        <Pile size={under} share={[k, shares.length]} />
      </div>
    );
  });
}

/** Cards turned over one by one, and then the verdict on them. `children` is what comes of it. */
function Turned({ cards, wrong, told, children }: { cards: readonly Card[]; wrong: readonly Card[]; told: boolean; children?: ReactNode }) {
  return (
    <>
      <div className="cht-dark" aria-hidden />
      <div className="cht-turned" role="status">
        <span className="cht-cards" style={{ "--n": cards.length } as CSSProperties}>
          {cards.map((card, i) => (
            <span key={card} className="cht-flip" style={{ "--turn": `${turnsAt(i, cards.length)}s` } as CSSProperties}>
              <CardFace card={card} ring={told ? (wrong.includes(card) ? "var(--color-coral)" : "var(--color-mint)") : undefined} />
              <CardBack />
            </span>
          ))}
        </span>
        {told ? (
          <Stamp tone={wrong.length ? "coral" : "mint"} title={wrong.length ? "A lie!" : cards.length === 1 ? "It's true!" : "All true!"}>
            {children}
          </Stamp>
        ) : (
          <span className="cht-verdict">True or a lie?</span>
        )}
      </div>
    </>
  );
}

function Stamp({ tone, title, children }: { tone: "mint" | "coral" | "gold"; title: string; children?: ReactNode }) {
  return (
    <span className="cht-verdict" data-tone={tone}>
      <strong>{title}</strong>
      {children && <span>{children}</span>}
    </span>
  );
}

/** Who gets the pile. With more than two of them, the numbers on their plates say who. */
function takes({ shares, pile }: NonNullable<View["reveal"]>): string {
  const [a, b] = shares.map((x) => `{${x.who}}`);
  if (shares.length === 1) return pile === 1 ? `${a} takes it.` : `${a} takes ${pile === 2 ? "both" : `all ${pile}`} cards.`;
  return `${shares.length === 2 ? `${a} and ${b}` : `All ${inWords(shares.length)}`} share the ${pile} cards.`;
}

/**
 * The hand is over. Whoever got rid of their last cards without being called
 * shows them now: by this time it can't be helped any more.
 */
function Finale({ view, table, told, chair }: { view: View; table: TableView; told: boolean; chair: (id: PlayerId) => Chair }) {
  const { winners, last } = view.summary!;
  const names = winners.map((id) => table.who(id).name);
  return (
    <>
      {!table.calm && <Confetti />}
      {last && <Speech text="No cards left!" chair={chair(winners[0])} />}
      {last && !last.called ? (
        <Turned cards={last.cards} wrong={last.cards.filter((c) => rankOf(c) !== view.rank)} told={told}>
          {last.cards.every((c) => rankOf(c) === view.rank) ? "Good thing nobody called." : "And nobody called it."}
        </Turned>
      ) : (
        <>
          <div className="cht-dark" aria-hidden />
          <div className="cht-turned" role="status">
            <Stamp tone="gold" title={winners.length === 1 ? `${names[0]} wins!` : "A tie!"}>
              {last ? null : winners.length === 1 ? "Nobody has fewer cards." : `${listNames(names)} share the win.`}
            </Stamp>
          </div>
        </>
      )}
    </>
  );
}
