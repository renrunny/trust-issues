/** The big moments: somebody pushes everything in, and a visit from the Loan Shark. */

import { INK } from "@/components/cast/ink";
import { Avatar, Character, cx, fmt } from "@/hub/kit";
import { Moment } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import { FlatChip, Pile } from "./chips";
import type { View } from "./rules";

/** The Loan Shark's number in the cast. */
export const SHARK = 20;

/** The last time in this round of betting that somebody pushed everything in. `n` is the line that said so. */
export function pushOf(view: View): { n: number; who: string; amount: number } | null {
  const line = view.news.findLast((x) => x.sound === "big" && x.who);
  const did = line?.who ? view.players[line.who].did : null;
  if (!line?.who || did?.what !== "allin" || view.result) return null;
  return { n: line.n, who: line.who, amount: view.players[line.who].bet };
}

/**
 * Somebody has just gone all in. The moment is over the table for a few
 * seconds and then fades by itself, because the next player may already be
 * thinking about it.
 */
export function AllIn({ view, table }: { view: View; table: TableView }) {
  const push = pushOf(view);
  if (!push) return null;
  const { who, amount } = push;
  return (
    <div key={push.n} className="he-flash">
      <Moment table={table} tone="coral" who={who} mood="win" title="All in!" sub={`${fmt(amount)} chips on two secret cards`}>
        <Pile amount={amount} className="he-shove text-[4.4rem]" />
      </Moment>
    </div>
  );
}

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const LEATHER = "#47508c";
const STEEL = "#dfe3f5";

/** What he brought: column, row, colour, how many. */
const STOCK = [
  [46, 78, "#ffcc3d", 4],
  [87, 78, "#62d2ff", 5],
  [128, 78, "#ff5470", 4],
  [169, 78, "#ffcc3d", 5],
  [203, 80, "#9d8cff", 3],
  [66, 90, "#9d8cff", 3],
  [107, 90, "#ffcc3d", 3],
  [148, 90, "#62d2ff", 3],
  [186, 91, "#ff5470", 2],
] as const;

/** The Loan Shark's briefcase, open and full of chips, or shut. 1em wide. */
export function Briefcase({ shut, className }: { shut?: boolean; className?: string }) {
  const art = shut ? (
    <>
      <path d="M92 42V28q0-8 8-8h40q8 0 8 8v14" fill="none" {...line} strokeWidth={14} />
      <path d="M92 42V28q0-8 8-8h40q8 0 8 8v14" fill="none" stroke={STEEL} strokeWidth="5" />
      <rect x="12" y="40" width="216" height="104" rx="12" fill={LEATHER} {...line} />
      <path d="M12 88H228" {...line} strokeWidth={4} />
      <path d="M15 118Q120 134 225 118V132Q225 142 215 142H25Q15 142 15 132Z" fill={INK} opacity="0.22" />
      <path d="M25 66V56q0-4 5-4h40" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="6" strokeLinecap="round" />
      <rect x="46" y="77" width="26" height="22" rx="4" fill={STEEL} {...line} strokeWidth={4} />
      <rect x="168" y="77" width="26" height="22" rx="4" fill={STEEL} {...line} strokeWidth={4} />
    </>
  ) : (
    <>
      <path d="M20 86L30 14Q31 6 39 6H201Q209 6 210 14L220 86Z" fill={LEATHER} {...line} />
      <path d="M33 84L42 18H198L207 84Z" fill="#c23b5e" {...line} strokeWidth={4} />
      <path d="M52 18L42 84M198 18L207 84" stroke="#fff" strokeOpacity="0.18" strokeWidth="8" />
      {STOCK.map(([x, y, tone, count]) => (
        <g key={`${x}`}>
          {Array.from({ length: count }, (_, i) => (
            <FlatChip key={i} x={x} y={y - i * 7.4} tone={tone} mark="#fff" />
          ))}
        </g>
      ))}
      <rect x="8" y="90" width="224" height="46" rx="10" fill={LEATHER} {...line} />
      <path d="M11 118Q120 130 229 118V126Q229 134 220 134H20Q11 134 11 126Z" fill={INK} opacity="0.22" />
      <path d="M20 108v-4q0-4 5-4h34" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="6" strokeLinecap="round" />
      <rect x="44" y="84" width="22" height="20" rx="4" fill={STEEL} {...line} strokeWidth={4} />
      <rect x="174" y="84" width="22" height="20" rx="4" fill={STEEL} {...line} strokeWidth={4} />
      <path d="M94 106v8q0 9 9 9h34q9 0 9-9v-8" fill="none" {...line} strokeWidth={14} />
      <path d="M94 106v8q0 9 9 9h34q9 0 9-9v-8" fill="none" stroke={STEEL} strokeWidth="5" />
    </>
  );
  return (
    <svg viewBox="0 0 240 150" aria-hidden className={className} style={{ width: "1em", height: "0.625em", overflow: "visible" }}>
      {art}
    </svg>
  );
}

/** More than this many people at once don't fit with arms and legs. */
const CROWD = 4;

function Customer({ id, view, table, lent, of }: { id: string; view: View; table: TableView; lent: boolean; of: number }) {
  const who = table.who(id);
  const mood = lent ? "sad" : "shock";
  return (
    <div className={of > CROWD ? "flex items-center gap-3" : "flex flex-col items-center text-center"}>
      {of > CROWD ? <Avatar index={who.avatar} mood={mood} className="text-[2.4rem]" /> : <Character index={who.avatar} mood={mood} className={of > 3 ? "text-[7.8rem]" : of > 2 ? "text-[8.5rem]" : of > 1 ? "text-[11rem]" : "text-[13.5rem]"} />}
      <div>
        <p className={cx("font-extrabold whitespace-nowrap", of > 2 ? "text-[1.4rem]" : "text-[1.8rem]")}>{who.name}</p>
        <p className={cx("he-owes", lent ? "text-coral" : "text-mute")}>{lent ? `owes ${fmt(view.players[id].debt)}` : "is out"}</p>
      </div>
    </div>
  );
}

/** What the gentleman with the briefcase has to say. */
export function sharkSays(view: View): string {
  const { lent } = view.shark!;
  if (!lent.length) return "No more credit, my friend.";
  if (lent.every((id) => view.players[id].debt >= 1000)) return "Another 500. That\u2019s the last of it.";
  return lent.length > 1 ? "500 each, my friends. Pay me back at the end." : "500 chips, for a friend. Pay me back at the end.";
}

/** Between two hands: whoever has nothing left meets a gentleman with a briefcase. */
export function SharkVisit({ view, table }: { view: View; table: TableView }) {
  const { lent, out } = view.shark!;
  const customers = [...lent, ...out];
  return (
    <div className="he-shark" role="status">
      <div className="he-customers" data-n={customers.length > CROWD ? "crowd" : customers.length}>
        {customers.map((id) => (
          <Customer key={id} id={id} view={view} table={table} lent={lent.includes(id)} of={customers.length} />
        ))}
      </div>
      <Briefcase shut={!lent.length} className="he-case" />
      <div className="he-lender">
        <p className="he-lender-says">{sharkSays(view)}</p>
        <Character index={SHARK} mood={lent.length ? "sly" : "deadpan"} flip className="text-[18.5rem]" />
      </div>
    </div>
  );
}
