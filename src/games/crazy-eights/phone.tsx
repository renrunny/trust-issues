"use client";

/** The phone: which screen goes with which moment, and the ones between hands. The hand itself is in hand.tsx. */

import { useState } from "react";
import { Hand } from "@/games/_shared/Hand";
import { PhoneScreen, Rest, Turn, usePicked } from "@/games/_shared/Phone";
import type { PhoneProps } from "@/hub/contract";
import { Character } from "@/hub/kit";
import { POSTER, RuleArt } from "./art";
import { ChoosePerson, MyTurn, PartWith, Watching } from "./hand";
import type { Move, View } from "./rules";
import { RankTile } from "./signs";
import { cards, points, type Offered, type Rule } from "./words";

type Props = PhoneProps<View, Move>;

export function CrazyEightsPhone(props: Props) {
  const { view, me } = props;
  const mine = view.mine!;
  // Kept here, so that a card put up while waiting is still up when it is my turn.
  const up = usePicked(mine.hand);
  switch (view.phase) {
    case "turn":
      return view.turn === me.id ? <MyTurn {...props} up={up} /> : <Watching {...props} up={up} />;
    case "choice":
      if (mine.choose.length) return <ChoosePerson {...props} />;
      return mine.give.length ? <PartWith {...props} /> : <Watching {...props} up={up} />;
    case "out":
      return <Out {...props} />;
    case "show":
      return <Counted {...props} />;
    case "pick":
      return mine.pick ? <PickRule {...props} /> : <Advice {...props} />;
    case "added":
      return <NewRule {...props} />;
    case "over":
      return <TheEnd {...props} />;
  }
}

/* ------------------------------------------------------------------ */
/* The end of a hand                                                   */
/* ------------------------------------------------------------------ */

function Out({ view, table, me }: Props) {
  const winner = table.who(view.winner!);
  const mine = winner.id === me.id;
  const stopped = view.last.kind === "cap";
  return (
    <PhoneScreen>
      <Rest
        title={stopped ? "That will do!" : mine ? "You are out of cards!" : `${winner.name} is out of cards`}
        sub={stopped ? `${mine ? "You have" : `${winner.name} has`} the lowest hand and ${mine ? "win" : "wins"} it.` : mine ? "The hand is yours." : "Now everybody else counts what they still hold."}
      >
        <Character index={winner.avatar} mood="win" className="mt-2 text-[8rem]" />
      </Rest>
      {!mine && <Hand cards={view.mine!.hand} />}
    </PhoneScreen>
  );
}

function Counted({ view, table, me }: Props) {
  const { winner, points: won, hands } = view.summary!;
  const left = hands.find((h) => h.id === me.id);
  const total = view.players.find((p) => p.id === me.id)!.score;
  if (winner === me.id) return <Rest title={`${points(won)} for you!`} sub={`That is what the others were still holding. You have ${total} now.`} />;
  return (
    <PhoneScreen>
      <Rest title={`${table.who(winner).name} gets ${points(won)}`} sub={left && `${left.points} of them from your ${cards(left.cards.length)}. You have ${points(total)}.`} />
      {left && <Hand cards={left.cards} />}
    </PhoneScreen>
  );
}

function TheEnd({ view, table, me }: Props) {
  const { score } = view.players.find((p) => p.id === me.id)!;
  return <Rest title={table.results?.headline ?? "That was the last hand"} sub={`You finish with ${points(score)}.`} />;
}

/* ------------------------------------------------------------------ */
/* A new house rule                                                    */
/* ------------------------------------------------------------------ */

function RuleText({ rule }: { rule: Offered }) {
  return (
    <>
      <RankTile rank={rule.rank} className="text-[2.2rem]" />
      <span>
        <b>{rule.name}</b>
        <span>{rule.text}</span>
      </span>
    </>
  );
}

function PickRule({ view, send, busy }: Props) {
  const [picked, pick] = useState<Rule["id"] | null>(null);
  const rules = view.offer!.rules;
  const chosen = rules.find((r) => r.id === picked);
  return (
    <PhoneScreen
      actions={
        <button type="button" className="btn btn-gold btn-lg" data-testid="add-rule" disabled={busy || !chosen} onClick={() => chosen && void send({ type: "rule", rule: chosen.id })}>
          {chosen ? `Add \u201c${chosen.name}\u201d` : "Pick a rule"}
        </button>
      }
    >
      <Turn mine title="You won! Add a house rule" sub="It stays for the rest of the game." />
      <div className="ce8p-rules" role="group" aria-label="Rules to choose from">
        {rules.map((rule) => (
          <button key={rule.id} type="button" className="ce8p-rule" data-testid={`rule-${rule.id}`} aria-pressed={picked === rule.id} style={{ background: POSTER[rule.id] }} onClick={() => pick(rule.id)}>
            <RuleText rule={rule} />
          </button>
        ))}
      </div>
    </PhoneScreen>
  );
}

/** Everybody else reads along, and has an opinion. */
function Advice({ view, table }: Props) {
  const { by, rules } = view.offer!;
  return (
    <PhoneScreen>
      <Turn mine={false} title={`${table.who(by).name} adds a house rule`} sub="Shout your advice!" />
      <ul className="ce8p-rules">
        {rules.map((rule) => (
          <li key={rule.id} className="ce8p-rule" style={{ background: POSTER[rule.id] }}>
            <RuleText rule={rule} />
          </li>
        ))}
      </ul>
    </PhoneScreen>
  );
}

function NewRule({ view, table, me }: Props) {
  const { by, rule } = view.added!;
  return (
    <PhoneScreen>
      <Turn mine={false} title="From now on" />
      <article className="ce8p-poster">
        <RuleArt id={rule.id} className="w-full" />
        <div>
          <h2>{rule.name}</h2>
          <p>{rule.text}</p>
        </div>
      </article>
      <p className="text-mute text-center text-[1.05rem] font-semibold">{by === me.id ? "That was your idea." : `That was ${table.who(by).name}\u2019s idea.`}</p>
    </PhoneScreen>
  );
}
