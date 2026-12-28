"use client";

/**
 * Buck Euchre on phones alone (see _shared/Pocket.tsx). The number under each
 * name is the race: it starts at 21 or so and counts down to nothing, trick by
 * trick. Whoever is in wears a hat, whoever is out has laid an egg, and the
 * tricks hang on the fence as horseshoes with the face of whoever took them.
 */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Play } from "@/cards/tricks";
import { cardName, isRed, rankLabel, rankOf, SUIT_NAMES, suitOf, type Card } from "@/cards/cards";
import { CardBack, CardFace, SuitSign, SUIT_COLOURS } from "@/components/cards/CardFace";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { Avatar, Character, Confetti, cx, fmt, listNames, memberOf } from "@/hub/kit";
import { plain } from "@/games/_shared/news";
import { usePicked, useWhy, waitingFor } from "@/games/_shared/Phone";
import { cap } from "@/games/_shared/play";
import { LastTrick, PocketHand, PocketMoment, PocketScores, PocketTable, Rail, useCover, type RailSeat } from "@/games/_shared/Pocket";
import { Bucked, chicken, Egg, Hat, Horseshoe, Mud, Ride, rider, Splash } from "./art";
import { suitWith } from "./cards";
import { BUCKED } from "./scoring";
import type { Move, PlayerView, SummaryRow, View } from "./rules";
import "./buck-euchre.css";

type Props = PocketProps<View, Move>;

/** How long the last trick lies there before the bull does its work. */
const BUCK_BEAT = 1300;

/** "7", or "−2" with a proper minus. */
const points = (n: number): string => fmt(n).replace("-", "\u2212");

/** False at first, true `ms` after this moment began. */
function useBeat(moment: string, ms: number): boolean {
  const [past, setPast] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setPast(moment), ms);
    return () => clearTimeout(timer);
  }, [moment, ms]);
  return past === moment;
}

const namer = (table: TableView, me: PlayerId) => (id: PlayerId) => (id === me ? "you" : table.who(id).name);

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** With no trick yet and this many to come, it is time to sweat. */
const LATE = 2;

/** What they have left. It hops when it changes. */
function Left({ p, left }: { p: PlayerView; left: number }) {
  const now = p.mark === "bucked" ? "bucked" : p.now <= 0 ? "home" : p.now < p.score ? "less" : p.mark === "empty" && left <= LATE ? "late" : undefined;
  return (
    <b key={p.now} className="bek-left" data-now={now}>
      {points(p.now)}
    </b>
  );
}

/** A card in front of somebody. The one jack that isn't what it says shows what it counts as. */
function Thrown({ play, view }: { play: Play; view: View }) {
  const best = view.winner === play.seat;
  return (
    <span key={play.card} className="pk-played bek-played" data-best={best ? "" : undefined} data-lost={view.phase === "trick" && !best ? "" : undefined}>
      <CardFace card={play.card} ring={best ? "var(--color-gold)" : undefined} />
      {play.card === view.bowers.left && (
        <i>
          <SuitSign suit={view.trumps} />
        </i>
      )}
    </span>
  );
}

function about(view: View) {
  const tricks = view.phase === "play" || view.phase === "trick";
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const deals = view.dealer === seat.id;
    const play = view.trick.find((x) => x.seat === seat.id);
    const badge = (deals || p.in) && (
      <>
        {p.in && <Hat className="bek-hat" />}
        {deals && <span className="bek-dealer">D</span>}
      </>
    );
    let front: ReactNode;
    if (play) front = <Thrown play={play} view={view} />;
    else if (p.in === false) front = <Egg className="bek-egg">out</Egg>;
    else if (p.in && !tricks && !view.dirty && (view.phase === "reveal" || view.phase === "alone")) front = <span className="bek-in">In</span>;
    else if (view.answered.includes(seat.id)) front = <CardBack className="bek-said" />;
    return {
      sub: <Left p={p} left={view.left} />,
      ...(badge ? { badge, badgeName: listNames([...(deals ? ["Dealer"] : []), ...(p.in ? ["In"] : [])]) } : {}),
      dim: seat.gone || p.in === false,
      mood: p.mark === "bucked" ? "shock" : view.phase === "trick" && view.winner === seat.id ? "win" : p.mark === "empty" && view.left <= LATE ? "shock" : undefined,
      active: view.turn === seat.id,
      front,
    };
  };
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** The two best cards, for everybody who forgets about the other jack. One that has been played is crossed out of the race. */
function Bowers({ view }: { view: View }) {
  const seen = [...view.trick, ...view.tricks.flatMap((t) => t.plays)].map((p) => p.card);
  const { right, left } = view.bowers;
  return (
    <p className="bek-bowers">
      Best
      {[right, left].map((c) => (
        <span key={c} role="img" aria-label={`${cardName(c)}${seen.includes(c) ? ", played" : ""}`} data-gone={seen.includes(c) ? "" : undefined} style={{ color: SUIT_COLOURS[isRed(c) ? "red" : "black"] }}>
          {rankLabel(rankOf(c))}
          <SuitSign suit={suitOf(c)} fill="currentColor" />
        </span>
      ))}
    </p>
  );
}

const Trumps = ({ view }: { view: View }) => (
  <p className="bek-trumps">
    <SuitSign suit={view.trumps} />
    {cap(SUIT_NAMES[view.trumps])} are trumps
  </p>
);

const HandNo = ({ view }: { view: View }) => (
  <p className="bek-no" data-last={view.handNo === view.most ? "" : undefined}>
    {view.handNo === view.most ? "The last hand: lowest wins" : `First to 0 wins \u00b7 hand ${view.handNo} of ${view.most}`}
  </p>
);

/** Before the first trick: the card that was turned up, on what is left of the pack. */
function Turned({ view }: { view: View }) {
  return (
    <div className="bek-turned">
      <span className="bek-pack" data-fresh={view.phase === "deal" ? "" : undefined}>
        <CardBack />
        <CardBack />
        {view.picked ? <CardBack /> : <CardFace card={view.upcard} ring={view.phase === "swap" ? "var(--color-gold)" : undefined} />}
      </span>
      <div>
        <Trumps view={view} />
        <Bowers view={view} />
        <HandNo view={view} />
      </div>
    </div>
  );
}

/** Five tricks on the fence. */
function Fence({ view, table }: { view: View; table: TableView }) {
  const taken = [...view.tricks.map((t) => t.winner), ...(view.phase === "trick" ? [view.winner!] : [])];
  return (
    <div className="bek-fence" role="img" aria-label={`${taken.length} of 5 tricks taken`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Horseshoe key={i} state={taken[i] ? "won" : i === taken.length ? "now" : "open"}>
          {taken[i] && <Avatar index={table.who(taken[i]).avatar} mood={view.phase === "trick" && i === taken.length - 1 ? "win" : "idle"} />}
        </Horseshoe>
      ))}
    </div>
  );
}

function Middle({ view, table }: Pick<Props, "view" | "table">) {
  if (view.phase !== "play" && view.phase !== "trick") return <Turned view={view} />;
  return (
    <div className="bek-tricks">
      <div>
        <Trumps view={view} />
        <Bowers view={view} />
      </div>
      <Fence view={view} table={table} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Big moments                                                         */
/* ------------------------------------------------------------------ */

/** Everybody who dared, and everybody who didn't. */
function Lineup({ view, table }: Pick<Props, "view" | "table">) {
  const group = (stay: boolean) => table.seats.filter((s) => view.players[s.id].in === stay);
  return (
    <div className="bek-lineup" style={{ "--n": Math.max(3, table.seats.length + 0.4) } as CSSProperties} aria-hidden>
      {[true, false].map((stay) =>
        group(stay).map((s, i) => <Character key={s.id} index={s.avatar} mood={stay ? "win" : "sad"} costume={stay ? rider : chicken} className={cx(!stay && "bek-coward", !stay && !i && "bek-gap")} />),
      )}
    </div>
  );
}

function Moment({ view, table, me, thrown }: Pick<Props, "view" | "table" | "me"> & { thrown: boolean }) {
  const name = namer(table, me.id);
  const ids = table.seats.map((s) => s.id);
  const out = ids.filter((id) => view.players[id].in === false);
  if (view.phase === "deal" && view.dirty) {
    return (
      <PocketMoment table={table} tone="coral" title="Dirty clubs!" sub="Nobody gets out of this one.">
        <div className="bek-mud" style={{ "--n": ids.length } as CSSProperties} aria-hidden>
          <Splash x={4} y={2} size={1.5} turn={-24} />
          <Splash x={88} y={-6} size={1.8} turn={20} />
          <Splash x={-4} y={-34} size={1.1} turn={8} />
          <div>
            {table.seats.map((s, i) => (
              <Character key={s.id} index={s.avatar} mood={i % 3 ? "shock" : "sad"} />
            ))}
          </div>
          <Mud />
        </div>
      </PocketMoment>
    );
  }
  if (view.phase === "reveal") {
    const all = !out.length;
    return (
      <PocketMoment
        table={table}
        tone="mint"
        title={all ? (ids.length === 2 ? "Both in!" : `All ${ids.length} in!`) : `${view.inCount} are in!`}
        sub={all ? (ids.length > 5 ? "For five tricks. Somebody will be sorry." : "Nobody blinked.") : `${out.length > 2 ? `${out.length} people` : cap(listNames(out.map(name)))} chickened out.`}
      >
        <Lineup view={view} table={table} />
      </PocketMoment>
    );
  }
  if (view.phase === "alone") {
    const { who, hadTo, change } = view.alone!;
    const mine = who === me.id;
    return (
      <PocketMoment
        table={table}
        title={hadTo ? "Nobody dares!" : "All alone!"}
        sub={hadTo ? `So the dealer has to. ${cap(name(who))} ${mine ? "take" : "takes"} ${-change} off, just like that.` : `${cap(name(who))} ${mine ? "ride" : "rides"} for nothing and ${mine ? "take" : "takes"} ${-change} off.`}
      >
        <Ride member={memberOf(table.who(who).avatar)} className="bek-scene" />
      </PocketMoment>
    );
  }
  if (!thrown) return null;
  const bucked = ids.filter((id) => view.players[id].mark === "bucked");
  // Mine first, or I might not be among the four that are drawn.
  const shown = [...bucked].sort((a, b) => Number(b === me.id) - Number(a === me.id));
  return (
    <PocketMoment table={table} tone="coral" title={bucked.includes(me.id) ? "You\u2019re bucked!" : "Bucked!"} sub={`No trick${bucked.length > 1 || bucked[0] !== me.id ? ` for ${bucked.length > 3 ? `${bucked.length} people` : listNames(shown.map(name))}` : ""}: ${view.stakes.bucked} on top${bucked.length > 1 ? " for each" : ""}.`}>
      <Bucked members={shown.map((id) => memberOf(table.who(id).avatar))} className="bek-scene" />
    </PocketMoment>
  );
}

/* ------------------------------------------------------------------ */
/* In or out                                                           */
/* ------------------------------------------------------------------ */

const COUNT = ["", "One trump", "Two trumps", "Three trumps", "Four trumps", "Five trumps"];

/** What a beginner would like to know about their own cards. */
function holding({ trumps, sure }: NonNullable<View["mine"]>): string {
  const n = trumps.length;
  if (!n) return "No trumps. In would be brave.";
  if (!sure) return `${COUNT[n]} in your hand.`;
  return n === 1 ? "One trump, and nobody can beat it." : `${COUNT[n]}. ${sure === 1 ? "The best one is a sure trick" : `${sure} of them are sure tricks`}.`;
}

function InOrOut({ view, me, send, busy }: Props) {
  const mine = view.mine!;
  const [covered] = useCover();
  const button = (stay: boolean, word: string, stake: ReactNode, sign: ReactNode) => {
    // Face down it doesn't show what was said either.
    const on = !covered && mine.choice === stay;
    return (
      <button type="button" className={cx("btn", stay ? "btn-mint" : "bek-chicken")} data-testid={stay ? "in" : "out"} data-other={!covered && mine.choice === !stay ? "" : undefined} aria-pressed={on} disabled={busy} onClick={() => mine.choice !== stay && void send({ type: "stay", in: stay })}>
        {sign}
        <span>
          <b>
            {word}
            {on && " \u2713"}
          </b>
          <small>{stake}</small>
        </span>
      </button>
    );
  };
  const stakes = (
    <>
      {"\u2212"}1 per trick
      <br />+{view.stakes.bucked} with none
    </>
  );
  return (
    <div className="bek-choice">
      {button(false, "Out", `You stay at ${points(view.players[me.id].score)}`, <Egg />)}
      {button(true, "In", stakes, <Hat />)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The table                                                           */
/* ------------------------------------------------------------------ */

function ask({ view, table, me }: Props, covered: boolean): ReactNode {
  const mine = view.mine!;
  const { upcard, phase } = view;
  switch (phase) {
    case "deal":
      // "Dirty clubs" is being shouted over the table already.
      if (view.handNo === view.most) return "This is the last hand!";
      return view.dealer === me.id ? "You are dealing." : `${table.who(view.dealer).name} is dealing.`;
    case "choose": {
      if (mine.choice !== null)
        return (
          <>
            {covered ? "You have answered." : `You\u2019re ${mine.choice ? "in" : "out"}, for now.`}
            <small>{waitingFor(table, me.id)}</small>
          </>
        );
      const tip = me.id === view.dealer ? `You may take the ${cardName(upcard).split(" ")[0]} if you\u2019re in. If nobody is, you get ${view.stakes.alone} off.` : holding(mine);
      return (
        <>
          In or out?
          {!covered && <small>{tip}</small>}
        </>
      );
    }
    case "swap":
      // It lies there with a gold ring, and its name would make the line too long for a phone.
      return mine.swap ? `Take the ${cardName(upcard)}?` : `${table.who(view.turn!).name} may take it.`;
    case "play":
      if (view.forced || !mine.legal || !view.led) break;
      // Whether you can follow is nobody else's business yet.
      if (covered) return `${cap(SUIT_NAMES[view.led])} led. Your turn.`;
      return mine.hand.some((c) => suitWith(c, view.trumps) === view.led) ? `Play a ${SUIT_NAMES[view.led].slice(0, -1)}.` : `No ${SUIT_NAMES[view.led]}? Any card.`;
    case "trick":
      // Who took it is written above, and lit.
      if (view.left === 1 && view.players[me.id].mark === "empty") return "The last one has to be yours!";
      return !view.left ? "That\u2019s the hand." : view.winner === me.id ? "You lead next." : `${table.who(view.winner!).name} leads next.`;
  }
  return plain(view.prompt, table);
}

/** The tags of the two jacks are in the stylesheet, because the corner they belong on is the only part of a card that is never covered. */
const jacks = (view: View) => ({ "data-trumps": view.trumps });

/** For whoever is out: nothing to do, and nothing to fear. */
function OnTheFence({ view, me }: Pick<Props, "view" | "me">) {
  return (
    <div className="bek-sitting">
      <Character index={me.avatar} mood="sad" costume={chicken} />
      <PocketHand cards={view.mine!.hand} size="3.3rem" />
    </div>
  );
}

function Playing(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const { phase } = view;
  const [covered] = useCover();
  const [picked, tap, drop] = usePicked(mine.hand);
  const [why, tellWhy] = useWhy();
  const past = useBeat(table.step, BUCK_BEAT);
  const thrown = past && phase === "trick" && Object.values(view.players).some((p) => p.mark === "bucked");
  const tricks = phase === "play" || phase === "trick";
  const mayPlay = mine.legal !== null && !view.forced;
  const can = mine.swap ?? (mayPlay ? mine.legal! : null);
  const card: Card | undefined = can ? (picked.find((c) => can.includes(c)) ?? (can.length === 1 && !mine.swap ? can[0] : undefined)) : undefined;
  const out = view.players[me.id].in === false && phase !== "reveal";
  const last = view.tricks.at(-1);
  const go = (move: Move) => {
    drop();
    void send(move);
  };
  const the = (c: Card) => (covered ? "the card you picked" : `the ${cardName(c)}`);

  let actions: ReactNode;
  if (mine.canChoose) actions = <InOrOut {...props} />;
  else if (mine.swap)
    actions = (
      <div className="bek-choice">
        <button type="button" className="btn" data-testid="leave" disabled={busy} onClick={() => go({ type: "swap", card: null })}>
          Leave it
        </button>
        <button type="button" className="btn btn-gold" data-testid="swap" disabled={busy || !card} onClick={() => go({ type: "swap", card: card! })}>
          {card ? `Swap ${the(card)}` : "Pick a card for it"}
        </button>
      </div>
    );
  else
    actions = (
      // It keeps its place while others play, so that the hand never moves.
      <button type="button" className="btn btn-gold btn-lg bek-play" data-testid="play" style={mayPlay ? undefined : { visibility: "hidden" }} disabled={busy || !card} onClick={() => go({ type: "play", card: card! })}>
        {card ? `Play ${the(card)}` : "Pick a card"}
      </button>
    );

  // Nobody needs their cards any more, and the picture needs the room.
  const show = thrown || phase === "alone";
  // These say what the line of news says, only louder, so they lie on top of it as well.
  const big = show || phase === "reveal" || (phase === "deal" && view.dirty);
  return (
    <PocketTable
      className={cx("bek", big && "bek-big")}
      table={table}
      news={view.news}
      mine={me.waiting}
      missed={last && <LastTrick plays={last.plays} winner={last.winner} table={table} me={me.id} />}
      rail={<Rail table={table} me={me.id} about={about(view)} front={tricks ? "card" : "talk"} />}
      ask={show ? undefined : ask(props, covered)}
      why={why}
      moment={<Moment {...props} thrown={thrown} />}
      hand={
        show ? undefined : out ? (
          <OnTheFence view={view} me={me} />
        ) : (
          <div className="bek-hand" {...jacks(view)}>
            <PocketHand
              cards={mine.hand}
              picked={card ? [card] : []}
              playable={can}
              onTap={(c) => {
                tellWhy(null);
                tap(c);
              }}
              onBlocked={() => tellWhy(mine.why ?? "Not that one.")}
            />
          </div>
        )
      }
      actions={show || out ? undefined : actions}
    >
      {!big && <Middle view={view} table={table} />}
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* After a hand                                                        */
/* ------------------------------------------------------------------ */

function verdict(r: SummaryRow, alone: boolean): { text: string; tone: "mint" | "coral" | "plain" } {
  if (r.bucked) return { text: "You\u2019re bucked!", tone: "coral" };
  if (!r.in) return { text: "You sat it out.", tone: "plain" };
  return { text: !alone && r.taken === 5 ? "All five!" : `${-r.change} off for you!`, tone: "mint" };
}

/** What happened to the others, on one line also with eight long names. */
function story(rows: readonly SummaryRow[], name: (id: PlayerId) => string, alone: boolean, dirty: boolean): string {
  const are = (ids: PlayerId[], is: string, are: string) => `${ids.length > 2 ? `${ids.length} of you` : cap(listNames(ids.map(name)))} ${ids.length > 1 || name(ids[0]) === "you" ? are : is}`;
  const bucked = rows.filter((r) => r.bucked).map((r) => r.id);
  if (alone) return `${are([rows.find((r) => r.in)!.id], "was", "were")} the only one in.`;
  if (!bucked.length) return dirty ? "A trick for everybody. Nobody is bucked." : "A trick for everybody who was in.";
  const five = rows.find((r) => r.taken === 5);
  if (five) return `${cap(name(five.id))} took all five. ${are(bucked, "is", "are")} bucked.`;
  return `${are(bucked, "is", "are")} bucked: ${BUCKED} on top${bucked.length > 1 ? " for each" : ""}.`;
}

/** Longer than this, and the words over the scores take a second line on the narrowest phones. */
const ONE_LINE = 45;
const LONG_TITLE = 20;

function Scores({ view, table, me }: Props) {
  const { rows, last } = view.summary!;
  const name = namer(table, me.id);
  const mine = rows.find((r) => r.id === me.id)!;
  const first = rows.filter((r) => r.place === 1).map((r) => r.id);
  const bucked = rows.filter((r) => r.bucked).map((r) => r.id);
  const won = first.includes(me.id);
  const least = rows[0].total;
  const v = verdict(mine, view.inCount === 1);
  const many = first.length > 1 || won;
  const title = last ? `${cap(listNames(first.map(name)))} ${many ? "win" : "wins"}!` : v.text;
  // Whoever was thrown off has just been seen flying, unless it is the end.
  const best = last ? (won ? me.id : first[0]) : [...rows].sort((a, b) => a.change - b.change)[0].id;
  const next = view.lead[0];
  const ahead = first.length > 2 ? `${first.length} of you are` : `${cap(listNames(first.map(name)))} ${many ? "are" : "is"}`;
  let sub: string;
  if (last) sub = least === 0 ? "Not a single point left." : least < 0 ? `Down to nothing, and ${-least} below.` : `That was the last hand, and ${least} is the lowest.`;
  else if (bucked.length === 1 && bucked[0] === me.id) sub = `${view.stakes.bucked} on top. ${ahead} ahead.`;
  else sub = story(rows, name, view.inCount === 1, view.dirty);
  const deals = `${cap(name(next))} ${next === me.id ? "deal" : "deals"} ${view.handNo + 1 === view.most ? "the last hand" : "next"}.`;
  return (
    <>
      {last && !table.calm && (
        <div className="bek-sky" aria-hidden>
          <Confetti />
        </div>
      )}
      <PocketScores
        table={table}
        me={me.id}
        best="low"
        title={
          <span className="bek-verdict" data-tone={last ? "gold" : v.tone}>
            {title}
          </span>
        }
        sub={sub}
        columns={["Tricks"]}
        rows={rows.map((r) => ({
          who: r.id,
          cells: [r.in ? view.inCount === 1 ? "alone" : r.taken : <Egg key="egg" className="bek-egg">out</Egg>],
          change: r.change,
          total: r.total,
          mark: r.bucked ? "bad" : r.change < 0 ? "good" : undefined,
        }))}
        totalLabel="Left"
        foot={last ? undefined : `First to 0 wins. ${deals}`}
      >
        <div className="bek-after" style={{ "--n": rows.length } as CSSProperties} data-crowd={rows.length > 5 ? "" : undefined} data-eight={rows.length > 7 && !last ? "" : undefined} data-big={last || rows.length < 4 ? "" : undefined} data-last={last ? "" : undefined} data-two={sub.length > ONE_LINE || title.length > LONG_TITLE ? "" : undefined}>
          <Ride member={memberOf(table.who(best).avatar)} />
        </div>
      </PocketScores>
    </>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.summary) return <PocketTable className="bek" table={table} news={view.news} mine={false} sheet={<Scores {...props} />} />;
  return <Playing key={view.handNo} {...props} />;
}
