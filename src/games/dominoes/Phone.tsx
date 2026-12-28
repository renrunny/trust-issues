"use client";

/** The phone: the two ends, your tiles, and one or two buttons. */

import { useState, type CSSProperties } from "react";
import { DominoBack, Domino } from "@/games/_shared/Die";
import { plain } from "@/games/_shared/news";
import { Facts, PhoneScreen, Rest, Turn, useWhy, Why } from "@/games/_shared/Phone";
import { some } from "@/games/_shared/play";
import type { PhoneProps, SeatView, TableView } from "@/hub/contract";
import { Avatar, Character, cx } from "@/hub/kit";
import { OpenSlot } from "./Chain";
import type { End, Fit, Move, MyTile, MyView, View } from "./rules";
import "./dominoes.css";

type Props = PhoneProps<View, Move>;

/** The tile at one end of the line, turned the way it lies there. */
function EndTile({ view, end }: { view: View; end: End }) {
  const placed = view.line.at(end === "left" ? 0 : -1)!;
  return <Domino a={placed.left} b={placed.right} lying={placed.left !== placed.right} className="dm-bone" />;
}

/** What there is to match: both ends of the line, with the rest of it left out. */
function Ends({ view, lit, small }: { view: View; /** Where the tile that is picked can go. */ lit: readonly End[]; small: boolean }) {
  if (!view.ends) return <p className="tp-empty dm-ends">The highest double starts.</p>;
  const slot = (end: End) => <OpenSlot number={view.ends![end].number} className={cx(lit.includes(end) && "dm-slot-lit")} />;
  return (
    <div className="dm-ends" data-small={small ? "" : undefined} role="img" aria-label={`The ends are ${view.ends.left.number} and ${view.ends.right.number}`}>
      {slot("left")}
      <EndTile view={view} end="left" />
      {view.line.length > 1 && (
        <>
          <span className="dm-more" />
          <EndTile view={view} end="right" />
        </>
      )}
      {slot("right")}
    </div>
  );
}

/** Everybody else, whoever comes after you first: how many tiles they hold, and what they are known not to have. */
function Others({ view, table, me }: { view: View; table: TableView; me: SeatView }) {
  const others = [...table.seats.slice(me.index + 1), ...table.seats.slice(0, me.index)];
  return (
    <ul className="dm-others">
      {others.map((s) => {
        const p = view.players[s.id];
        return (
          <li key={s.id} data-turn={view.turn === s.id ? "" : undefined} data-last={p.tiles === 1 ? "" : undefined}>
            <Avatar index={s.avatar} className="text-[1.4rem]" />
            <b aria-label={some(p.tiles, "tile")}>
              <DominoBack /> {p.tiles}
            </b>
            <p>{s.name}</p>
            {p.lacks.length > 0 && <p>no {p.lacks.join(", ")}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */

/** Up to this many tiles leave room for the others as well. */
const FEW = 5;
/** From here on the tiles need all the room there is. */
const MANY = 11;

/** As many tiles in a row as makes them biggest, in about the room that a phone leaves for them. In rem. */
function columnsFor(n: number): number {
  const high = n <= FEW ? 12 : n < MANY ? 15 : 17;
  const width = (cols: number) => Math.min(21.4 / cols, high / Math.ceil(n / cols) / 2 + 0.3, 5.2);
  return [3, 4, 5, 6, 7, 8].filter((cols) => cols <= Math.max(3, n)).reduce((best, cols) => (width(cols) > width(best) ? cols : best));
}

interface TilesProps {
  mine: MyView;
  picked: string | null;
  /** It is my turn, so those that don't fit are dimmed. */
  live: boolean;
  onTap: (tile: string) => void;
  onBlocked: (tile: MyTile) => void;
}

function Tiles({ mine, picked, live, onTap, onBlocked }: TilesProps) {
  const n = mine.hand.length;
  const cols = Math.min(n, columnsFor(n));
  const ring = (t: MyTile) => (picked === t.tile ? "var(--color-gold)" : mine.drawn === t.tile ? (t.playable ? "var(--color-mint)" : "var(--color-coral)") : undefined);
  return (
    <div className="dm-hand">
      <div className="dm-room">
        <div className="dm-tiles" data-many={n >= MANY ? "" : undefined} role="group" aria-label="Your tiles" style={{ "--cols": cols, "--rows": Math.ceil(n / cols) } as CSSProperties}>
          {mine.hand.map((t) => (
            <button
              key={t.tile}
              type="button"
              data-card={t.tile}
              data-testid={`tile-${t.tile}`}
              data-can={t.playable ? "" : undefined}
              data-fresh={mine.drawn === t.tile ? "" : undefined}
              aria-label={t.name}
              aria-pressed={picked === t.tile}
              aria-disabled={!t.playable}
              onClick={() => (t.playable ? onTap(t.tile) : onBlocked(t))}
            >
              <Domino a={t.a} b={t.b} decorative dim={live && !t.playable} ring={ring(t)} className="dm-bone" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** "All fives": what this would score, on the corner of the button. */
function Pays({ points }: { points: number }) {
  return points > 0 && <span className="dm-pays">+{points}</span>;
}

function EndButton({ view, fit, busy, onPlay }: { view: View; fit: Fit; busy: boolean; onPlay: () => void }) {
  const { number, double } = view.ends![fit.end];
  return (
    <button type="button" className="btn btn-gold btn-lg dm-btn" data-testid={`play-${fit.end}`} disabled={busy} onClick={onPlay}>
      <EndTile view={view} end={fit.end} />
      <span>
        On the {double ? "double " : ""}
        {number}
      </span>
      <Pays points={fit.scores} />
    </button>
  );
}

function Buttons({ view, mine, picked, busy, send, done }: Pick<Props, "view" | "busy" | "send"> & { mine: MyView; picked: MyTile | undefined; done: () => void }) {
  if (mine.draw) {
    return (
      <button type="button" className="btn btn-gold btn-lg dm-btn" data-testid="draw" disabled={busy} onClick={() => void send({ type: "draw" })}>
        <DominoBack className="dm-draw" />
        {view.players[view.turn!].drew ? "Draw another tile" : "Draw a tile"}
      </button>
    );
  }
  // It stays picked until the answer is in, so that nothing flickers on a slow line.
  const play = (end?: End) => void send({ type: "play", tile: picked!.tile, end }).then(done);
  if (picked?.choose) return picked.fits.map((fit) => <EndButton key={fit.end} view={view} fit={fit} busy={busy} onPlay={() => play(fit.end)} />);
  return (
    <button type="button" className="btn btn-gold btn-lg dm-btn" data-testid="play" disabled={busy || !picked} onClick={() => play()}>
      {picked ? `Play the ${picked.name}` : "Pick a tile"}
      <Pays points={picked?.fits[0].scores ?? 0} />
    </button>
  );
}

/** While there is nothing to press. */
function Meanwhile({ view, mine, passing }: { view: View; mine: MyView; passing: boolean }) {
  if (passing) return <p className="dm-knock">Knock, knock!</p>;
  return (
    <Facts
      items={[
        { label: "Dots you hold", value: mine.pips },
        { label: view.drawing ? "Left to draw" : "Not in this hand", value: view.boneyard },
      ]}
    />
  );
}

export function PhoneInPlay({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  // Only for as long as the same question stands: what was tapped before the clock ran out is forgotten.
  const [tapped, setTapped] = useState<{ tile: string; step: string } | null>(null);
  const [why, tellWhy] = useWhy();
  const myTurn = view.turn === me.id;
  const asked = myTurn && !view.forced && (view.phase === "play" || view.phase === "draw");
  const find = (tile: string | null) => mine.hand.find((t) => t.tile === tile && t.playable);
  // A tile that was drawn just now is the only one that fits, so it is picked already.
  const picked = asked ? (find(tapped?.step === table.step ? tapped.tile : null) ?? find(mine.drawn)) : undefined;
  const n = mine.hand.length;
  return (
    <PhoneScreen
      actions={
        asked ? (
          <Buttons view={view} mine={mine} picked={picked} busy={busy} send={send} done={() => setTapped(null)} />
        ) : (
          <div className="dm-bar">
            <Meanwhile view={view} mine={mine} passing={myTurn && view.phase === "pass"} />
          </div>
        )
      }
    >
      <Turn mine={asked} title={plain(view.prompt, table)} />
      <Ends view={view} lit={picked ? picked.fits.map((f) => f.end) : []} small={n >= MANY} />
      {n <= FEW && <Others view={view} table={table} me={me} />}
      <Tiles
        mine={mine}
        picked={picked?.tile ?? null}
        live={myTurn}
        onTap={(tile) => setTapped(tile === picked?.tile ? null : { tile, step: table.step })}
        onBlocked={(t) => tellWhy(t.why ?? "Wait for your turn.")}
      />
      <Why why={why} />
    </PhoneScreen>
  );
}

/** Before the dots are counted. Says who won: "You're out" sounds like losing to anybody who is new to this. */
function ending(view: View, table: TableView, me: SeatView): { title: string; sub?: string } {
  const { how, who } = view.ended!;
  const dots = some(view.mine!.pips, "dot");
  if (how === "stuck") return { title: "Nobody can play any more.", sub: `You hold ${dots}. The fewest wins.` };
  if (how === "target") return { title: plain(view.prompt, table) };
  if (who === me.id) return { title: "You win the hand!", sub: "Your tiles are gone. Now the others count their dots." };
  return { title: `${table.who(who!).name} has no tiles left.`, sub: `You hold ${dots}.` };
}

/** From the last tile to the next deal: what you were left with, and then what that did to the match. */
export function PhoneAfter({ view, table, me }: Props) {
  const mine = view.mine!;
  const row = view.summary?.rows.find((r) => r.id === me.id);
  const best = view.summary?.rows[0];
  const won = row ? row.won : view.ended!.who === me.id;
  const { title, sub } = row
    ? { title: plain(view.prompt, table), sub: `You have ${some(row.total, "point")}.${best!.total > row.total ? ` ${table.who(best!.id).name} has ${best!.total}.` : ""}` }
    : ending(view, table, me);
  return (
    <Rest title={title} sub={sub}>
      <span className="dm-kept">
        {mine.hand.map((t) => (
          <Domino key={t.tile} a={t.a} b={t.b} />
        ))}
      </span>
      <Character index={me.avatar} mood={won ? "win" : view.ended!.who ? "sad" : "shock"} className="text-[7.5rem]" />
    </Rest>
  );
}
