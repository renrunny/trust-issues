"use client";

/** The TV while the game is on: everybody round the pond, and what they are up to. */

import type { CSSProperties, ReactNode } from "react";
import { SUITS } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { INK } from "@/components/cast/ink";
import { Backs } from "@/games/_shared/Table";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Character, cx, sentences, type Mood } from "@/hub/kit";
import { bookSize, handOf, HEIGHT, inward, layoutFor, planksOf, rodOf, shelfOf, WIDTH, type Layout, type Point, type Pool, type Spot } from "./layout";
import { FishCard, Pond, Shoal } from "./Pond";
import { Book, RankCard, Tail } from "./RankCard";
import type { View } from "./rules";
import { manyOf } from "./words";

const percent = (p: Point): CSSProperties => ({ left: `${(p.x / WIDTH) * 100}%`, top: `${(p.y / HEIGHT) * 100}%` });

/** From one place to another, for the keyframes. */
const way = (from: Point, to: Point) => ({ x: `${(from.x - to.x) / 10}rem`, y: `${(from.y - to.y) / 10}rem` });

export function Scene({ view, table }: { view: View; table: TableView }) {
  const layout = layoutFor(table.seats.length);
  const { pond, spots, jetty } = layout;
  const spotOf = (id: PlayerId) => spots[table.seats.findIndex((s) => s.id === id)];
  const q = view.request;
  const fishing = view.phase === "answered" && !!q && q.got === 0 && q.drew !== "none";
  const rod = view.phase === "turn" ? view.turn : fishing ? q.asker : null;
  const dealt = table.seats.length <= 3 ? 7 : 5;
  return (
    <div className="gf-scene" data-calm={table.calm ? "" : undefined}>
      <Pond pond={pond} />
      <Shoal n={view.pond} most={52 - dealt * table.seats.length} pond={pond} arriving={view.phase === "deal"} />
      {rod && <Rod key={rod} at={rodOf(spotOf(rod), layout)} bite={fishing} />}
      {table.seats.map((seat, i) => (
        <Player key={seat.id} seat={seat} table={table} spot={spots[i]} view={view} jetty={jetty} />
      ))}
      {view.phase === "asked" && (
        <Bubble key="question" spot={spotOf(q!.asker)} jetty={jetty}>
          <RankCard rank={q!.rank} className="text-[3.5rem]" />
          <span className="text-left">
            {table.who(q!.target).name},
            <br />
            any {manyOf(q!.rank)}?
          </span>
        </Bubble>
      )}
      {view.phase === "answered" && (
        <Bubble key="answer" spot={spotOf(q!.target)} jetty={jetty}>
          {/* On two lines it leaves more room for the cards. Behind the pond there is no height for that. */}
          <span className="text-left">
            {(spotOf(q!.target).side ? sentences(q!.reply!) : [q!.reply!]).map((part) => (
              <span key={part} className="block">
                {part}
              </span>
            ))}
          </span>
        </Bubble>
      )}
      {view.phase === "answered" && (
        <div key={q!.n}>
          {q!.got! > 0 && <HandOver cards={q!.cards} from={spotOf(q!.target)} to={spotOf(q!.asker)} pond={pond} />}
          {fishing && (q!.drew === "match" ? <Lucky card={q!.cards[0]} from={rodOf(spotOf(q!.asker), layout).float} pond={pond} /> : <Catch spot={spotOf(q!.asker)} at={rodOf(spotOf(q!.asker), layout)} />)}
        </div>
      )}
      {view.phase === "book" && <NewBooks view={view} spotOf={spotOf} layout={layout} />}
      {view.phase === "turn" && !table.calm && q?.refills.map((id) => <NewCard key={`${q.n}${id}`} spot={spotOf(id)} from={rodOf(spotOf(id), layout).float} />)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The people                                                          */
/* ------------------------------------------------------------------ */

export function moodOf(view: View, seat: SeatView): Mood {
  if (seat.gone) return "asleep";
  const q = view.request;
  const [asker, target] = [q?.asker === seat.id, q?.target === seat.id];
  if (view.phase === "turn" && view.turn === seat.id) return "think";
  if (view.phase === "asked") return asker ? "point" : target ? "shock" : "idle";
  if (view.phase === "answered") {
    if (q!.got) return asker ? "happy" : target ? "sad" : "idle";
    if (q!.drew === "match" && asker) return "win";
    return target ? "wave" : asker ? "think" : "idle";
  }
  if (view.phase === "book" && view.laid.some((b) => b.who === seat.id)) return "win";
  return view.players[seat.id].out ? "happy" : "idle";
}

function Player({ seat, table, spot, view, jetty }: { seat: SeatView; table: TableView; spot: Spot; view: View; jetty: Layout["jetty"] }) {
  const p = view.players[seat.id];
  const first = Object.values(view.players).filter((x) => x.place === 1).length;
  // A crown that half the table wears says nothing.
  const leads = p.place === 1 && p.books.length > 0 && first * 2 <= table.seats.length;
  const mine = view.turn === seat.id;
  const asked = view.phase === "asked" && view.request?.target === seat.id;
  const laid = view.laid.filter((b) => b.who === seat.id).map((b) => b.rank);
  // Whoever has just given away or laid down their last cards has their moment first.
  const busy = laid.length > 0 || (view.phase === "answered" && view.request?.target === seat.id);
  const resting = seat.gone || (p.out && !busy);
  const side = spot.side === -1 ? "left" : spot.side ? "right" : "behind";
  return (
    <div className="gf-player" data-side={side} data-dim={resting ? "" : undefined} style={{ ...percent(spot), "--size": `${spot.size / 10}rem`, "--jetty": `${planksOf(spot, jetty) / 10}rem` } as CSSProperties}>
      <div className="gf-place">
        <div className="gf-plate" data-mine={mine ? "" : undefined} data-asked={asked ? "" : undefined}>
          <b>{seat.name}</b>
          {p.cards > 0 && <Backs n={p.cards} size={spot.size > 80 ? "1.7rem" : "1.5rem"} />}
          {mine && view.phase === "turn" && <Tag view={view} person={!seat.bot && !seat.gone} />}
        </div>
        <div className="gf-jetty" data-at={spot.side ? jetty.at : "beside"} role="img" aria-label={`Books: ${p.books.length ? p.books.map(manyOf).join(", ") : "none yet"}`} style={{ fontSize: `${bookSize(p.books.length, spot, jetty).toFixed(2)}rem` }}>
          {p.books.map((rank) => (
            <Book key={rank} rank={rank} isNew={laid.includes(rank)} />
          ))}
        </div>
      </div>
      <Character index={seat.avatar} mood={moodOf(view, seat)} flip={inward(spot) === -1} crowned={leads} className="gf-body" />
    </div>
  );
}

/** Going again is worth telling everybody. That it is their turn only somebody who can be nudged. */
function Tag({ view, person }: { view: View; person: boolean }) {
  if (view.streak > 0) {
    return (
      <span key={view.streak} className="gf-tag" data-again="">
        Again!
      </span>
    );
  }
  return person && !view.forced ? <span className="gf-tag">Your turn!</span> : null;
}

/** Whoever holds the rod has the turn. When there is a bite, the line pulls tight. */
function Rod({ at: { butt, tip, float }, bite }: { at: ReturnType<typeof rodOf>; bite: boolean }) {
  const bend = { x: (butt.x + tip.x) / 2, y: (butt.y + tip.y) / 2 - 7 };
  const rod = `M${butt.x} ${butt.y}Q${bend.x} ${bend.y} ${tip.x} ${tip.y}`;
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden className="gf-rod" data-bite={bite ? "" : undefined}>
      <path d={rod} fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d={rod} fill="none" stroke="#e0a458" strokeWidth="4" strokeLinecap="round" />
      <path className="gf-line" d={`M${tip.x} ${tip.y}Q${(tip.x + float.x) / 2} ${(tip.y * 0.3 + float.y * 0.7)} ${float.x} ${float.y - 9}`} fill="none" stroke="#fff" strokeWidth="1.8" strokeOpacity="0.9" />
      <g transform={`translate(${float.x} ${float.y})`}>
        <g className="gf-line" fill="none" stroke="#fff" strokeWidth="2.4">
          <ellipse className="gf-ring" rx="24" ry="9" cy="4" />
          <ellipse className="gf-ring" rx="24" ry="9" cy="4" style={{ animationDelay: "-1.1s" }} />
        </g>
        <g className="gf-float" stroke={INK} strokeWidth="3">
          <path d="M-9 0a9 9 0 0 1 18 0Z" fill="#ff5470" />
          <path d="M-9 0a9 9 0 0 0 18 0Z" fill="#fff" />
          <path d="M0-9V-15" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

/** What somebody says, over the water. */
function Bubble({ spot, jetty, children }: { spot: Spot; jetty: Layout["jetty"]; children: ReactNode }) {
  // Behind the pond it stands on their jetty, to stay clear of the news above. Along the sides it hangs beside their head,
  // lower where that hides nobody's books.
  const up = spot.size * (jetty.at === "below" ? 0.92 : 1.12);
  const at: Point = { x: spot.x + inward(spot) * spot.size * 0.62, y: spot.side ? Math.max(2, spot.y - up) : spot.y - 11 };
  return (
    <div className="gf-bubble" data-to={inward(spot) === 1 ? "left" : "right"} data-behind={spot.side ? undefined : ""} style={percent(at)}>
      <Tail />
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What happens in the middle                                          */
/* ------------------------------------------------------------------ */

/** The cards go from hand to hand by way of the middle, where everybody can see them. */
function HandOver({ cards, from, to, pond }: { cards: readonly string[]; from: Spot; to: Spot; pond: Pool }) {
  // A little to one side, clear of what the giver is saying.
  const middle: Point = { x: pond.x + (from.side ? inward(from) * 40 : 0), y: pond.y };
  const a = way(handOf(from), middle);
  const b = way(handOf(to), middle);
  return (
    <div className="gf-pass" style={{ ...percent(middle), "--ax": a.x, "--ay": a.y, "--bx": b.x, "--by": b.y } as CSSProperties}>
      <Fan cards={cards} />
    </div>
  );
}

function Fan({ cards }: { cards: readonly string[] }) {
  const mid = (cards.length - 1) / 2;
  return (
    <span className="gf-fan" data-n={cards.length}>
      {cards.map((c, i) => (
        <CardFace key={c} card={c} style={{ rotate: `${(i - mid) * 9}deg`, translate: `0 ${Math.abs(i - mid) ** 2 * 0.06}em`, marginLeft: i ? "-0.34em" : 0 }} />
      ))}
    </span>
  );
}

export function Splash() {
  return (
    <svg viewBox="-60 -60 120 80" aria-hidden className="gf-splash">
      <g fill="#dff6ff" stroke={INK} strokeWidth="3" strokeLinejoin="round">
        <path d="M-34 2C-42-14-38-28-30-34-26-22-22-16-16-12-16-30-8-44 2-52 6-38 10-24 14-14 20-20 26-26 34-28 38-16 38-6 32 2 14 12-16 12-34 2Z" />
        <circle cx="-42" cy="-40" r="5" />
        <circle cx="26" cy="-48" r="6" />
        <circle cx="46" cy="-34" r="4" />
      </g>
    </svg>
  );
}

/** Not what they wanted, so nobody else sees what it is. */
function Catch({ spot, at: { tip, float } }: { spot: Spot; at: ReturnType<typeof rodOf> }) {
  const a = way(tip, float);
  const b = way(handOf(spot), float);
  return (
    <div className="gf-catch" style={{ ...percent(float), "--ax": a.x, "--ay": a.y, "--bx": b.x, "--by": b.y } as CSSProperties}>
      <Splash />
      <FishCard className="gf-caught" />
    </div>
  );
}

/** The very card they asked for, straight from the pond. */
function Lucky({ card, from, pond }: { card: string; from: Point; pond: Pool }) {
  const a = way(from, pond);
  return (
    <div className="gf-lucky" style={{ ...percent(pond), "--ax": a.x, "--ay": a.y } as CSSProperties}>
      <Rays />
      <span className="gf-prize">
        <CardFace card={card} />
      </span>
      <p className="gf-stamp">Lucky!</p>
    </div>
  );
}

/** A new card for an empty hand, straight out of the water. */
function NewCard({ spot, from }: { spot: Spot; from: Point }) {
  const b = way(handOf(spot), from);
  return (
    <div className="gf-catch" style={{ ...percent(from), "--bx": b.x, "--by": b.y } as CSSProperties}>
      <Splash />
      <FishCard className="gf-newcard" />
    </div>
  );
}

/** Four of a kind come together in the middle, and then they go where the others are. */
function NewBooks({ view, spotOf, layout: { pond, jetty } }: { view: View; spotOf: (id: PlayerId) => Spot; layout: Layout }) {
  return (
    <div className={cx("gf-newbooks", view.laid.length > 1 && "gf-several")} style={percent(pond)}>
      <Rays />
      {view.laid.map(({ who, rank }, i, { length }) => {
        // Several at once lie side by side, about this far apart.
        const rest: Point = { x: pond.x + (i - (length - 1) / 2) * 280, y: pond.y };
        const a = way(handOf(spotOf(who)), rest);
        const b = way(shelfOf(spotOf(who), jetty, view.players[who].books.length), rest);
        return (
          <div key={rank} className="gf-four" style={{ "--ax": a.x, "--ay": a.y, "--bx": b.x, "--by": b.y } as CSSProperties}>
            <Fan cards={SUITS.map((s) => `${rank}${s}`)} />
            <p className="gf-stamp">All four {manyOf(rank)}!</p>
          </div>
        );
      })}
    </div>
  );
}

/** Light from behind, for good news. */
export function Rays() {
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden className="gf-rays">
      <g>
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d="M0 0-11-98H11Z" transform={`rotate(${(i * 360) / 14})`} />
        ))}
      </g>
    </svg>
  );
}
