"use client";

/** Dominoes without a TV: everybody along the top, the whole line in the middle with its two open ends, my tiles below. */

import { useState, type CSSProperties, type ReactNode } from "react";
import { DominoBack } from "@/games/_shared/Die";
import { plain } from "@/games/_shared/news";
import { useWhy } from "@/games/_shared/Phone";
import { some } from "@/games/_shared/play";
import { PocketFacts, PocketMoment, PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PocketProps, SeatView, TableView } from "@/hub/contract";
import { Heap } from "./Board";
import { Bone, TONES } from "./Bone";
import { Line, OpenEnd } from "./LongLine";
import type { End, Fit, Move, MyTile, MyView, View } from "./rules";
import { raceLine } from "./Sheet";
import { halves, noneOf, unbroken } from "./tiles";
import "./dominoes.css";

type Props = PocketProps<View, Move>;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Numbers they are known not to have, because they couldn't play on them. Worth more than anything else you can know in this game. */
function Lacks({ numbers }: { numbers: readonly number[] }) {
  return (
    <span className="dm-pk-lacks">
      no
      {numbers.map((n) => (
        <b key={n} style={{ color: TONES[n] }}>
          {n}
        </b>
      ))}
    </span>
  );
}

/** In front of somebody: what they just did, or else what they don't have. */
function front(view: View, id: string): ReactNode {
  const { last } = view;
  const p = view.players[id];
  const say = (text: string, tone?: "gold" | "coral") => (
    <span key={text} className="pk-says dm-pk-says" data-tone={tone}>
      {text}
    </span>
  );
  if (view.ended) return undefined;
  if (last.type === "play" && last.who === id && last.scored) return say(`+${last.scored}`, "gold");
  if ((last.type === "pass" && last.who === id) || (view.turn === id && view.phase === "pass")) return say("Pass");
  if (view.turn === id && p.drew) return say(`+${p.drew}`);
  if (p.tiles === 1) return say("1 left", "coral");
  return p.lacks.length ? <Lacks numbers={p.lacks} /> : undefined;
}

function about(view: View, table: TableView) {
  const crowd = table.seats.length > 6;
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const leads = p.place === 1 && p.score > 0;
    return {
      cards: p.tiles,
      sub: view.target || view.fives ? (crowd ? p.score : some(p.score, "pt")) : undefined,
      mark: leads ? "good" : undefined,
      active: view.turn === seat.id,
      mood: view.ended ? (view.ended.who === seat.id ? "win" : "shock") : view.turn === seat.id ? (view.phase === "play" ? "think" : "sad") : p.tiles === 1 ? "sly" : undefined,
      front: front(view, seat.id),
    };
  };
}

/* ------------------------------------------------------------------ */
/* My tiles                                                            */
/* ------------------------------------------------------------------ */

/** Tiles in one row, before there have to be two. And never more rows than this: with a lot of bad luck they get narrower. */
const ROW = 8;
const ROWS = 4;

interface TilesProps {
  mine: MyView;
  picked?: string;
  /** It is my turn, so those that don't fit are dimmed. */
  live?: boolean;
  /** They have only just been dealt. */
  dealt?: boolean;
  onTap?: (tile: MyTile) => void;
}

/** Standing in rows, each in a cell that is wide enough for a thumb. Without `onTap` only their backs. */
function Tiles({ mine, picked, live, dealt, onTap }: TilesProps) {
  const n = mine.hand.length;
  const rows = Math.min(ROWS, Math.max(1, Math.ceil(n / ROW)));
  const ring = (t: MyTile) => (picked === t.tile ? "var(--color-gold)" : mine.drawn === t.tile ? (t.playable ? "var(--color-mint)" : "var(--color-coral)") : undefined);
  return (
    <span className="dm-pk-tiles" data-rows={rows} role={onTap ? "group" : undefined} aria-label={onTap ? "Your tiles" : undefined} style={{ "--cols": Math.ceil(n / rows) } as CSSProperties}>
      {mine.hand.map((t, i) =>
        onTap ? (
          <button
            key={t.tile}
            type="button"
            data-testid={`tile-${t.tile}`}
            data-can={t.playable ? "" : undefined}
            data-fresh={dealt || mine.drawn === t.tile ? "" : undefined}
            aria-label={t.name}
            aria-pressed={picked === t.tile}
            aria-disabled={!t.playable}
            style={{ "--i": dealt ? i : 0 } as CSSProperties}
            onClick={() => onTap(t)}
          >
            <Bone a={t.a} b={t.b} decorative dim={live && !t.playable} ring={ring(t)} />
          </button>
        ) : (
          <span key={t.tile}>
            <DominoBack />
          </span>
        ),
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* The buttons                                                         */
/* ------------------------------------------------------------------ */

/** "All fives": what this would score, on the corner of the button. */
const pays = (fit: Fit | undefined) => !!fit?.scores && <span className="dm-pays">+{fit.scores}</span>;

function Buttons({ view, mine, picked, busy, send, onPlay }: Pick<Props, "view" | "busy" | "send"> & { mine: MyView; picked?: MyTile; onPlay: (end?: End) => void }) {
  const [covered] = useCover();
  const same = view.ends?.left.number === view.ends?.right.number;
  if (mine.draw) {
    return (
      <button type="button" className="btn btn-gold btn-lg dm-btn" data-testid="draw" disabled={busy} onClick={() => void send({ type: "draw" })}>
        <DominoBack className="dm-draw" />
        {view.players[view.turn!].drew ? "Draw another tile" : "Draw a tile"}
        <small>{view.boneyard} left</small>
      </button>
    );
  }
  if (picked?.choose) {
    return picked.fits.map((fit) => (
      <button key={fit.end} type="button" className="btn btn-gold btn-lg dm-btn" data-testid={`play-${fit.end}`} disabled={busy} onClick={() => onPlay(fit.end)}>
        On the {same && view.ends![fit.end].double && "double"}
        <OpenEnd number={view.ends![fit.end].number} />
        {pays(fit)}
      </button>
    ));
  }
  return (
    <button type="button" className="btn btn-gold btn-lg dm-btn" data-testid="play" disabled={busy || !picked} onClick={() => onPlay()}>
      {!picked ? "Tap a tile that fits" : covered ? "Play it" : `Play the ${picked.name}`}
      {pays(picked?.fits[0])}
    </button>
  );
}

/** While there is nothing for me to press. */
function Meanwhile({ view, mine, passing }: { view: View; mine?: MyView; passing: boolean }) {
  const [covered] = useCover();
  if (passing) return <p className="dm-knock">Knock, knock!</p>;
  return (
    <PocketFacts
      items={[
        ...(mine ? [{ label: "Dots you hold", value: covered ? "?" : mine.pips }] : []),
        ...(view.total !== null ? [{ label: "The ends add up to", value: view.total }] : []),
        { label: view.drawing ? "Left to draw" : "Not in this hand", value: view.boneyard },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/* The end of a hand                                                   */
/* ------------------------------------------------------------------ */

/** How it ended, once the last tile has landed. */
function TheEnd({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const { how, who } = view.ended!;
  const you = who === me.id;
  const name = you ? "You" : who && table.who(who).name;
  return (
    <div className="dm-pk-moment">
      {how === "stuck" && <PocketMoment table={table} tone="coral" title="Stuck!" sub="The lightest hand wins." />}
      {how === "out" && <PocketMoment table={table} who={who} title="Out!" sub={`${name} ${you ? "win" : "wins"} the hand.`} />}
      {how === "target" && <PocketMoment table={table} who={who} title={`${view.players[who!].score} points!`} sub={`${name} ${you ? "win" : "wins"} the match.`} confetti />}
    </div>
  );
}

/** How the match stands after this hand, written to whoever holds the phone. */
function raceFor(view: View, table: TableView, me: SeatView): string {
  const s = view.summary!;
  const [best, second] = s.rows;
  if (!view.target) return "";
  if (second?.total === best.total) return s.final ? "" : raceLine(view, table)!;
  const mine = best.id === me.id;
  if (s.final) return `${mine ? "You win" : `${table.who(best.id).name} wins`} the match.`;
  return mine ? `You need ${some(view.target - best.total, "point")} more to win.` : raceLine(view, table)!;
}

/** What the hand paid, in one short line, and under it why. On a TV that has to be the same sentence for everybody, here it hasn't. */
function told(view: View, table: TableView, me: SeatView): { title: string; why: string } {
  const { how, winners, line } = view.summary!;
  const { won } = view.sheet.at(-1)!;
  if (how === "target") return { title: winners[0] === me.id ? "You have all the points it takes." : `${table.who(winners[0]).name} has all the points it takes.`, why: "The dots that are left don't count." };
  if (!won) return { title: plain(line, table), why: "" };
  // Me first: "Maya and you" sounds as if I had been forgotten.
  const names = [...winners].sort((a, b) => Number(b === me.id) - Number(a === me.id)).map((id) => (id === me.id ? "You" : table.who(id).name));
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  const s = names.length === 1 && winners[0] !== me.id ? "s" : "";
  const points = some(won, "point");
  if (how === "out") return { title: `${who} take${s} ${points}!`, why: "One for every dot in the other hands." };
  if (names.length > 1) return { title: `${who} win ${points} each.`, why: "Equally light hands share the difference." };
  return { title: `${who} win${s} ${points}.`, why: "The lightest hand wins the difference." };
}

/** What everybody was left with, turned over and counted. */
function Scores({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const s = view.summary!;
  const many = s.rows.length > 4;
  const { title, why } = told(view, table, me);
  const race = raceFor(view, table, me);
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={title}
      // With seven and more there is room for one line, or the last of them stands behind the button.
      sub={(s.rows.length > 6 ? race || why : `${why} ${race}`.trim()) || undefined}
      columns={["Left over", "Dots", ...(view.fives ? ["Fives"] : [])]}
      rows={s.rows.map((r) => ({
        who: r.id,
        cells: [
          <span key="tiles" className="dm-pk-left" style={{ "--n": r.tiles.length > 6 && !many ? Math.ceil(r.tiles.length / 2) : r.tiles.length } as CSSProperties}>
            {r.tiles.map((tile) => (
              <Bone key={tile} a={halves(tile)[0]} b={halves(tile)[1]} />
            ))}
          </span>,
          r.pips,
          ...(view.fives ? [r.fives] : []),
        ],
        // A single hand is the whole match, so this would be the total once more. And the names need the room, if there are many or one more column.
        change: view.target && !many && !view.fives ? r.points || null : undefined,
        total: r.total,
        mark: r.won ? "good" : undefined,
      }))}
    />
  );
}

/* ------------------------------------------------------------------ */
/* The line above my tiles                                             */
/* ------------------------------------------------------------------ */

/** Shorter than on a TV, because the button below and the row above say the rest. One line always, or the tiles in the middle would jump. */
function askOf(view: View, table: TableView, me: SeatView): string {
  const { phase, turn, ends, mine } = view;
  // How it ended stands in the middle. This is what it means for me.
  if (view.ended) return mine?.hand.length ? `You hold ${some(mine.pips, "dot")}.` : "\u00a0";
  if (!turn || !ends) return plain(view.prompt, table);
  const two = ends.left.number !== ends.right.number;
  const none = `${two ? "No" : "You have no"}${noneOf([ends.left.number, ends.right.number]).slice(2)}.`;
  if (turn === me.id) return phase === "pass" || (phase === "draw" && !view.players[turn].drew) ? none : phase === "draw" ? "Still nothing." : plain(view.prompt, table);
  const name = table.who(turn).name;
  if (phase === "pass") return `${name} can't play.`;
  if (phase !== "play") return `${name} has to draw.`;
  return view.forced ? `${name} drew one that fits.` : `${name}'s turn.${view.next === me.id ? " You're next." : ""}`;
}

/* ------------------------------------------------------------------ */
/* The screen                                                          */
/* ------------------------------------------------------------------ */

export function Pocket({ view, table, me, send, busy }: Props) {
  const { mine } = view;
  const news = unbroken(view.news);
  // Only for as long as the same question stands: what was tapped before the clock ran out is forgotten.
  const [tapped, setTapped] = useState<{ tile: string; step: string } | null>(null);
  const [why, tellWhy] = useWhy();
  if (view.summary) return <PocketTable table={table} news={news} mine={false} sheet={<Scores view={view} table={table} me={me} />} />;

  const myTurn = view.turn === me.id;
  const asked = me.waiting && !!mine;
  const find = (tile?: string | null) => mine?.hand.find((t) => t.tile === tile && t.playable);
  // A tile that was drawn just now is the only one that fits, so it is picked already.
  const picked = asked ? (find(tapped?.step === table.step ? tapped.tile : null) ?? find(mine.drawn)) : undefined;
  // It stays picked until the answer is in, so that nothing flickers on a slow line.
  const play = (end?: End) => void send({ type: "play", tile: picked!.tile, end }).then(() => setTapped(null));
  const tap = (t: MyTile) => {
    if (!t.playable) return tellWhy(t.why ?? "Wait for your turn.");
    tellWhy(null);
    setTapped(t.tile === tapped?.tile ? null : { tile: t.tile, step: table.step });
  };


  return (
    <PocketTable
      table={table}
      news={news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} front="talk" about={about(view, table)} />}
      ask={picked?.choose ? "Which end?" : askOf(view, table, me)}
      why={why}
      hand={
        mine &&
        mine.hand.length > 0 && (
          <Secret covered={<Tiles mine={mine} />}>
            <Tiles key={view.handNo} mine={mine} picked={picked?.tile} live={myTurn} dealt={view.phase === "deal"} onTap={tap} />
          </Secret>
        )
      }
      actions={
        asked ? (
          <Buttons view={view} mine={mine} picked={picked} busy={busy} send={send} onPlay={play} />
        ) : (
          <div className="dm-pk-bar">{!view.ended && view.phase !== "deal" && <Meanwhile view={view} mine={mine} passing={myTurn && view.phase === "pass"} />}</div>
        )
      }
      moment={view.phase === "end" && <TheEnd view={view} table={table} me={me} />}
    >
      {view.ends ? (
        <Line key={view.handNo} view={view} table={table} me={me} fits={picked?.fits ?? []} busy={busy} onEnd={play} />
      ) : (
        <div className="dm-yard dm-pk-yard" data-mixing="">
          <span className="dm-heap" aria-hidden>
            <Heap n={view.boneyard} mixing />
          </span>
          <p className="dm-first">The highest double starts.</p>
        </div>
      )}
    </PocketTable>
  );
}
