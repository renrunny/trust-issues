"use client";

/** The phone while a hand is being played: my turn, choosing somebody, parting with a card, and watching the others. */

import { useState, type ReactNode } from "react";
import { cardName, rankOf, SUIT_NAMES, type Card, type Suit } from "@/cards/cards";
import { CardFace, SuitSign } from "@/components/cards/CardFace";
import { Hand } from "@/games/_shared/Hand";
import { Line, plain } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { PhoneScreen, SuitPicker, Turn, usePicked, useWhy, waitingFor, Why } from "@/games/_shared/Phone";
import type { PhoneProps, PlayerId, TableView } from "@/hub/contract";
import { Avatar, cx } from "@/hub/kit";
import { POSTER } from "./art";
import type { Move, View } from "./rules";
import { RankTile } from "./signs";
import { cards, type Rule } from "./words";

type Props = PhoneProps<View, Move>;
/** The card that is up, which outlives the change from waiting to playing. */
type Up = { up: ReturnType<typeof usePicked> };

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

/** One row of cards and no switch above the buttons: then there is room for more words and a bigger card. */
const roomy = ({ mine }: View): boolean => mine!.hand.length <= 8 && !mine!.shout;

/** What a card does, for whoever taps it. Nobody remembers all of them. */
function ruleLine(view: View, card: Card | undefined): string | null {
  if (!card) return null;
  if (rankOf(card) === "8") return "An eight goes on anything, and you choose the next suit.";
  const rule = view.rules.find((r) => r.rank === rankOf(card));
  if (!rule) return null;
  // Where every line counts, the sentence says it all.
  return roomy(view) ? `${rule.name}: ${rule.text}` : rule.text;
}

/** What I have to answer, and how my cards got here. */
function Latest({ view, table }: { view: View; table: TableView }) {
  const { got } = view.mine!;
  return (
    <>
      {view.pending > 0 ? (
        <p className="ce8p-big text-coral">+{view.pending}</p>
      ) : view.named ? (
        <p className="ce8p-big">
          <SuitSign suit={view.suit} /> {cap(SUIT_NAMES[view.suit])}
        </p>
      ) : null}
      <p className={cx("ce8p-note", got && "text-paper")}>
        <Line text={got ?? view.news.at(-1)!.text} table={table} />
      </p>
    </>
  );
}

/** The top card, small, because the table is on the TV. Beside it the latest, or the rule somebody has just asked for. */
function OnTable({ view, table, rule, children }: { view: View; table: TableView; rule?: string | null; children?: ReactNode }) {
  return (
    <div className="ce8p-table" data-roomy={roomy(view) ? "" : undefined} data-tight={view.mine!.hand.length > 8 ? "" : undefined}>
      <CardFace card={view.top} className="shrink-0" />
      <div>{children ?? (rule ? <p className="ce8p-note ce8p-rule-line">{rule}</p> : <Latest view={view} table={table} />)}</div>
    </div>
  );
}

const SMALLEST = "3.7rem";

/** The width of a card, so that even the longest hand leaves room for everything else. Undefined: as large as usual. */
function widthFor(n: number): string | undefined {
  if (n > 16) return SMALLEST;
  if (n > 12) return "min(17.5vw, 5rem)";
  return n > 8 ? "min(19.5vw, 5.6rem)" : undefined;
}

/** My cards, with a tag on the ones that have just arrived. */
function MyHand({ view, small, picked, playable, onTap, onBlocked, labels }: { view: View; small?: boolean; picked: readonly Card[]; playable?: readonly Card[]; onTap?: (c: Card) => void; onBlocked?: (c: Card) => void; labels?: Partial<Record<Card, string>> }) {
  const { hand, fresh } = view.mine!;
  return (
    <Hand
      cards={hand}
      picked={picked}
      playable={playable}
      onTap={onTap}
      onBlocked={onBlocked}
      fresh={fresh}
      labels={{ ...Object.fromEntries(fresh.map((c) => [c, "New"])), ...labels }}
      perRow={small || hand.length > 16 ? 10 : 8}
      size={small ? SMALLEST : widthFor(hand.length)}
      className="ce8p-hand mt-auto"
    />
  );
}

/** The switch that everybody forgets. It goes along with the next move, and is off again after it. */
function useAloud(step: string): [boolean, () => void] {
  const [at, setAt] = useState<string | null>(null);
  const on = at === step;
  return [on, () => setAt(on ? null : step)];
}

function ShoutSwitch({ on, onChange }: { on: boolean; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="ce8p-switch" data-testid="last-card" onClick={onChange}>
      <span>{on ? "Saying \u201cLast card!\u201d" : "Say \u201cLast card!\u201d"}</span>
      <i aria-hidden />
    </button>
  );
}

/** Somebody forgot. It may be me. */
function Slip({ view, table, send, busy, big }: Pick<Props, "view" | "table" | "send" | "busy"> & { big?: boolean }) {
  const mine = view.mine!;
  if (mine.shout === "late") {
    return (
      <button type="button" className="ce8p-slip" data-big={big ? "" : undefined} data-testid="late" disabled={busy} onClick={() => void send({ type: "shout" })}>
        Shout &ldquo;Last card!&rdquo;
        <small>Quick, before somebody notices</small>
      </button>
    );
  }
  if (!mine.catch) return null;
  const { id, name } = table.who(mine.catch);
  return (
    <button type="button" className="ce8p-slip" data-big={big ? "" : undefined} data-testid="catch" disabled={busy} onClick={() => void send({ type: "catch", target: id })}>
      Catch {name}!<small>Nobody heard &ldquo;Last card!&rdquo;</small>
    </button>
  );
}

const slipping = ({ mine }: View): boolean => mine!.shout === "late" || mine!.catch !== null;

/** The buttons at the bottom: the main one, a smaller one beside it, and the switch above both. */
function Buttons({ children, other, above }: { children: ReactNode; other?: ReactNode; above?: ReactNode }) {
  return (
    <div className="ce8p-actions">
      {above}
      <div>
        {other}
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My turn                                                             */
/* ------------------------------------------------------------------ */

export function MyTurn({ view, table, send, busy, up: [picked, tap, drop] }: Props & Up) {
  const mine = view.mine!;
  const [suit, setSuit] = useState<Suit | null>(null);
  const [aloud, toggle] = useAloud(table.step);
  const [why, tellWhy] = useWhy();
  // A card that has just been drawn is the only one that may be played, so it is up already.
  const card = mine.drawn ?? picked[0];
  const ready = !!card && mine.play.includes(card);
  const wild = ready && mine.wild.includes(card);

  // It stays up until it has really gone. Put down only then, or it would be up again whenever it comes back.
  const play = async () => {
    const sent = await send({ type: "play", card, ...(wild && suit ? { suit } : {}), ...(aloud ? { shout: true } : {}) });
    if (sent.ok) drop();
  };
  const take = () => {
    tellWhy(null);
    void send({ type: "draw" });
  };
  const draw = mine.draw > 0 && (
    <button type="button" className={cx("btn btn-lg", view.pending > 0 && "btn-coral", !mine.play.length && !view.pending && "btn-gold")} data-testid="draw" disabled={busy} onClick={take}>
      {view.pending ? `Take ${cards(mine.draw)}` : "Draw one"}
    </button>
  );
  const pass = mine.pass && (
    <button type="button" className={cx("btn btn-lg", mine.drawn ? "ce8p-wait" : "btn-gold")} data-testid="pass" disabled={busy} onClick={() => void send({ type: "pass" })}>
      {mine.drawn ? "Keep it" : "Pass"}
    </button>
  );

  return (
    <PhoneScreen
      actions={
        <Buttons above={mine.shout === "now" && <ShoutSwitch on={aloud} onChange={toggle} />} other={!(wild && suit) && (draw || pass)}>
          {mine.play.length > 0 && (
            <button type="button" className="btn btn-gold btn-lg" data-testid="play" disabled={busy || !ready || (wild && !suit)} onClick={() => void play()}>
              {!ready ? "Pick a card" : !wild ? `Play the ${cardName(card)}` : suit ? `Play the eight, ${SUIT_NAMES[suit]} next` : "Pick a suit"}
            </button>
          )}
        </Buttons>
      }
    >
      <MyTitle view={view} table={table} wild={wild} />
      {wild ? (
        <div className="ce8p-suits">
          <SuitPicker picked={suit} onPick={(s) => setSuit(suit === s ? null : s)} />
        </div>
      ) : (
        <OnTable view={view} table={table} rule={ready ? ruleLine(view, card) : null}>
          {slipping(view) ? <Slip view={view} table={table} send={send} busy={busy} /> : undefined}
        </OnTable>
      )}
      <Why why={why} />
      <MyHand
        view={view}
        picked={ready ? [card] : []}
        playable={mine.play}
        onTap={(c) => {
          setSuit(null);
          tellWhy(null);
          tap(c);
        }}
        onBlocked={(c) => tellWhy([mine.why, roomy(view) && !wild ? ruleLine(view, c) : null].filter(Boolean).join(" "))}
      />
    </PhoneScreen>
  );
}

/** Short lines are titles. The list of what fits goes under one. */
function MyTitle({ view, table, wild }: { view: View; table: TableView; wild: boolean }) {
  const { drawn, play, hint } = view.mine!;
  if (wild) return <Turn mine title="Which suit comes next?" sub={drawn ? "You may also keep the eight." : undefined} />;
  if (drawn) return <Turn mine title="It fits!" sub="Play the new card, or keep it and pass." />;
  if (view.pending || !play.length) return <Turn mine title={plain(hint, table)} />;
  return <Turn mine title="Your turn" sub={<span className="block text-balance">Play {view.wanted}.</span>} />;
}

/* ------------------------------------------------------------------ */
/* Choosing somebody: fives and sevens                                 */
/* ------------------------------------------------------------------ */

export function ChoosePerson({ view, table, send, busy }: Props) {
  const mine = view.mine!;
  const [who, setWho] = useState<PlayerId | null>(null);
  const [aloud, toggle] = useAloud(table.step);
  const swap = view.choice!.rule.id === "sevens";
  const held = (id: PlayerId) => view.players.find((p) => p.id === id)!.cards;
  const many = mine.choose.length > 3;
  const choose = (player: PlayerId | null) => void send({ type: "choose", player, ...(aloud ? { shout: true } : {}) });
  return (
    <PhoneScreen
      actions={
        <Buttons
          above={mine.shout === "now" && who !== null && held(who) === 1 && <ShoutSwitch on={aloud} onChange={toggle} />}
          other={
            mine.keep && (
              <button type="button" className="btn btn-lg" data-testid="keep" disabled={busy} onClick={() => choose(null)}>
                Keep mine
              </button>
            )
          }
        >
          <button type="button" className="btn btn-gold btn-lg" data-testid="choose" disabled={busy || !who} onClick={() => choose(who)}>
            {!who ? "Pick somebody" : swap ? `Swap with ${table.who(who).name}` : `${table.who(who).name} draws a card`}
          </button>
        </Buttons>
      }
    >
      <Turn mine title={swap ? "Swap hands?" : "Who has to draw a card?"} />
      {slipping(view) && <Slip view={view} table={table} send={send} busy={busy} />}
      <div className="ce8p-people" data-few={many ? undefined : ""} role="group" aria-label="Choose somebody">
        {mine.choose.map((id) => {
          const p = table.who(id);
          const n = held(id);
          return (
            <button key={id} type="button" data-testid={`who-${id}`} aria-pressed={who === id} onClick={() => setWho(id)}>
              <Avatar index={p.avatar} mood={who === id ? "shock" : "idle"} />
              <span>
                <b>{p.name}</b>
                <small className={cx(n === 1 && "text-coral")}>{cards(n)}</small>
              </span>
            </button>
          );
        })}
      </div>
      {/* With one card left there is room for either the shout or the card, and everybody remembers one card. */}
      {!(many && slipping(view)) && <MyHand view={view} small={many && (mine.hand.length > 8 || mine.shout !== null)} picked={[]} />}
    </PhoneScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Parting with a card: sixes, tens and kings                          */
/* ------------------------------------------------------------------ */

export function PartWith({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [picked, tap, drop] = usePicked(mine.hand);
  const [aloud, toggle] = useAloud(table.step);
  const card = picked.find((c) => c !== mine.chosen);
  const to = mine.to ? table.who(mine.to) : null;
  const name = card && cardName(card);
  const give = async () => {
    if (!card) return;
    const sent = await send({ type: "give", card, ...(aloud ? { shout: true } : {}) });
    if (sent.ok) drop();
  };
  const label = !card
    ? mine.chosen
      ? waitingFor(table, me.id)
      : "Pick a card"
    : mine.chosen
      ? `Send the ${name} instead`
      : to
        ? `Give ${to.name} the ${name}`
        : `Put the ${name} under the pile`;
  return (
    <PhoneScreen
      actions={
        <Buttons above={mine.shout === "now" && <ShoutSwitch on={aloud} onChange={toggle} />}>
          <button
            type="button"
            className="btn btn-gold btn-lg"
            data-testid="give"
            disabled={busy || !card}
            onClick={() => void give()}
          >
            {label}
          </button>
        </Buttons>
      }
    >
      <Turn mine={!mine.chosen} title={mine.chosen ? `Your ${cardName(mine.chosen)} goes to ${to?.name}` : to ? `Pick a card for ${to.name}` : "Put a card under the pile"} sub={partSub(view)} />
      {slipping(view) ? (
        <Slip view={view} table={table} send={send} busy={busy} />
      ) : to && (
        <p className="ce8p-to">
          <Avatar index={to.avatar} mood={mine.chosen ? "happy" : "idle"} className="text-[2.6rem]" />
          <span>
            <b>{to.name}</b>
            <small>{cards(view.players.find((p) => p.id === to.id)!.cards)}</small>
          </span>
        </p>
      )}
      <Why why={null}>
        <span className="ce8p-rule-line">{ruleLine(view, card)}</span>
      </Why>
      <MyHand view={view} picked={card ? [card] : mine.chosen ? [mine.chosen] : []} playable={mine.give} onTap={tap} labels={mine.chosen ? { [mine.chosen]: "Going" } : undefined} />
    </PhoneScreen>
  );
}

function partSub({ choice, mine }: View): string | undefined {
  if (choice!.rule.id === "kings") return "Because you hold the most.";
  if (choice!.rule.id !== "tens") return undefined;
  if (!mine!.chosen) return "Everybody passes one on at the same time.";
  return mine!.hand.length > 1 ? "You can still change your mind." : "It is the only card you have.";
}

/* ------------------------------------------------------------------ */
/* Somebody else's turn                                                */
/* ------------------------------------------------------------------ */

/** That is all there is to say, unless somebody has to choose: the view knows what. */
function whoseTurn({ phase, turn, mine }: View, table: TableView): string {
  return phase === "turn" ? `It\u2019s ${table.who(turn!).name}\u2019s turn` : plain(mine!.hint, table);
}

/** Time to read up on the rules, and to put a card up already. */
export function Watching({ view, table, me, send, busy, up: [picked, tap, drop] }: Props & Up) {
  const mine = view.mine!;
  const [asked, ask] = useState<Rule["id"] | null>(null);
  const rule = view.rules.find((r) => r.id === asked);
  const slip = slipping(view);
  return (
    <PhoneScreen actions={slip ? <Slip big view={view} table={table} send={send} busy={busy} /> : undefined}>
      <Turn mine={false} title={whoseTurn(view, table)} sub={view.phase === "turn" && view.next === me.id ? "You are next." : undefined} />
      <OnTable view={view} table={table} rule={rule ? rule.text : ruleLine(view, picked[0])} />
      {!slip && view.rules.length > 0 && mine.hand.length <= 16 && (
        <div className="ce8p-chips" role="group" aria-label="House rules">
          {view.rules.map((r) => (
            <button
              key={r.id}
              type="button"
              data-testid={`about-${r.id}`}
              aria-pressed={asked === r.id}
              style={{ background: POSTER[r.id] }}
              onClick={() => {
                drop();
                ask(asked === r.id ? null : r.id);
              }}
            >
              <RankTile rank={r.rank} />
              {r.name}
            </button>
          ))}
        </div>
      )}
      <MyHand
        view={view}
        picked={picked}
        playable={mine.hand}
        onTap={(c) => {
          ask(null);
          tap(c);
        }}
      />
    </PhoneScreen>
  );
}
