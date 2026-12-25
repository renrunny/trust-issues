/** The house rules on the TV: a wall of small signs during play, and the big posters when somebody adds one. */

import type { CSSProperties, ReactNode } from "react";
import { rankLabel, type Rank } from "@/cards/cards";
import type { TableView } from "@/hub/contract";
import { Avatar, Character } from "@/hub/kit";
import { POSTER, RuleArt } from "./art";
import type { View } from "./rules";
import { atWork, type Offered, type Rule } from "./words";

const ground = (id: Rule["id"], i = 0) => ({ "--ground": POSTER[id], "--i": i }) as CSSProperties;

/** The corner of a card: enough to know which one is meant. */
export function RankTile({ rank, className }: { rank: Rank; className?: string }) {
  return <b className={`ce8-rank ${className ?? ""}`}>{rankLabel(rank)}</b>;
}

/** One rule in force, and whom to thank for it. */
function Sign({ rule, lit, fresh, table }: { rule: Rule; lit?: boolean; fresh?: boolean; table: TableView }) {
  return (
    <li className="ce8-sign" data-lit={lit ? "" : undefined} style={ground(rule.id)}>
      <RankTile rank={rule.rank} />
      <span className="ce8-sign-name">{rule.name}</span>
      {rule.by && <Avatar index={table.who(rule.by).avatar} className="ce8-sign-by" />}
      {fresh && <span className="ce8-new">New</span>}
    </li>
  );
}

/** Whether there is, or will be, anything to hang up. */
export const hasWall = (view: View): boolean => view.rules.length > 0 || (view.grows && view.rounds > 1);

/** Everything in force, down the side of the table. The one whose card has just been played lights up. */
export function Wall({ view, table }: { view: View; table: TableView }) {
  const lit = atWork(view);
  return (
    <aside className="ce8-wall">
      <h2>House rules</h2>
      <ul>
        {view.rules.map((rule) => (
          <Sign key={rule.id} rule={rule} table={table} lit={lit === rule.id} fresh={view.added?.rule.id === rule.id} />
        ))}
        {view.grows && view.round < view.rounds && (
          <li className="ce8-sign ce8-hook">{view.rules.length ? "Win this hand and add the next one" : "Win this hand and add the first one"}</li>
        )}
      </ul>
    </aside>
  );
}

/** The signs in a row, for the ends of things. */
export function Row({ rules, fresh, table }: { rules: readonly Rule[]; fresh?: Rule["id"]; table: TableView }) {
  return (
    <ul className="ce8-row">
      {rules.map((rule) => (
        <Sign key={rule.id} rule={rule} table={table} fresh={fresh === rule.id} />
      ))}
    </ul>
  );
}

function Poster({ rule, i, children }: { rule: Offered; i?: number; children?: ReactNode }) {
  return (
    <article className="ce8-poster" style={ground(rule.id, i)}>
      <i className="ce8-nail" aria-hidden />
      <RuleArt id={rule.id} className="ce8-art" />
      <div className="ce8-print">
        <h3>{rule.name}</h3>
        <p>{rule.text}</p>
        {children}
      </div>
    </article>
  );
}

/** The best moment of the game: three posters, one winner, and a couch full of advice. */
export function Pick({ view, table }: { view: View; table: TableView }) {
  const { by, rules } = view.offer!;
  const who = table.who(by);
  return (
    <section className="ce8-pick">
      <header>
        <Character index={who.avatar} mood="think" className="-my-[0.6rem] shrink-0 text-[7.4rem]" />
        <div>
          <h2>{who.name} adds a house rule</h2>
          <p>It stays for the rest of the game. Shout your advice!</p>
        </div>
      </header>
      <div className="ce8-posters">
        {rules.map((rule, i) => (
          <Poster key={rule.id} rule={rule} i={i} />
        ))}
      </div>
    </section>
  );
}

/** The chosen one, nailed to the wall. */
export function Added({ view, table }: { view: View; table: TableView }) {
  const { by, rule } = view.added!;
  const who = table.who(by);
  return (
    <section className="ce8-added">
      <div className="ce8-hung">
        <Poster rule={rule}>
          <p className="ce8-thanks">
            <Avatar index={who.avatar} mood="win" className="text-[1.9rem]" />
            Added by {who.name}
          </p>
        </Poster>
        <i className="ce8-nail ce8-nail-2" aria-hidden />
        <span className="ce8-stamp">New rule!</span>
      </div>
      {view.rules.length > 1 && <Row rules={view.rules} fresh={rule.id} table={table} />}
    </section>
  );
}
