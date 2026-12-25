"use client";

/**
 * What a player takes home when the show is over: their own card out of the
 * envelope on the TV, filled in. Made to be screenshotted and sent to somebody,
 * so it stands on its own and fits on one screen.
 */

import type { ClientView, Quote } from "@/game/types";
import { Character, memberOf } from "@/components/cast/Character";
import { Avatar, cx, fmt } from "@/components/ui";
import { ordinal, type ScreenProps } from "./parts";
import "./report.css";

/** What the evening said about them. Kind to whoever came last. */
function verdict(place: number, of: number): string {
  if (place === 1) return "Do not trust this person.";
  if (place === of) return "Far too honest for this.";
  if (place === 2) return "So close. Still going on about it.";
  if (place === 3) return "On the podium. Just.";
  return "Knows more than they admit.";
}

/** "1 lie believed", not "1 lies believed". */
const counted = (label: string, n: number) => (n === 1 ? label.replace(/^people/, "person").replace(/(\w)s\b/, "$1") : label);

function howItWent(q: Quote): string {
  if (q.kind === "joke") return `Won over ${q.n} of ${q.of}`;
  if (q.kind === "pitch") return `Sold it to ${q.n} of ${q.of}`;
  return q.n === q.of && q.of > 1 ? "Fooled everybody" : `Fooled ${q.n} of ${q.of}`;
}

/** Sixteen rays in the player's own colour, behind them. */
function Rays() {
  const ray = (i: number) => {
    const at = (d: number) => `${100 + 260 * Math.cos(d)} ${104 + 260 * Math.sin(d)}`;
    const a = (i * Math.PI) / 8;
    return `M100 104L${at(a)}L${at(a + Math.PI / 16)}z`;
  };
  return (
    <svg className="report-rays" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <path d={Array.from({ length: 16 }, (_, i) => ray(i)).join("")} />
    </svg>
  );
}

/** Somebody they will be hearing from, or who will be hearing from them. */
function Person({ view, id, role, did, n }: { view: ClientView; id: string; role: string; did: string; n: number }) {
  const p = view.players.find((x) => x.id === id);
  if (!p) return null;
  return (
    <li className="report-person">
      <Avatar index={p.avatar} className="text-[1.75rem]" style={{ boxShadow: "0 0 0 2.5px #22143f" }} />
      <span className="min-w-0 flex-1 leading-[1.15]">
        <span className="block">{role}</span>
        <strong className="block truncate text-[1.2rem] font-extrabold">{p.name}</strong>
      </span>
      <span className="report-tally">
        <span className="report-did">{did} </span>
        <span className="font-display text-[1.6rem] font-extrabold">{n}&times;</span>
      </span>
    </li>
  );
}

export function ReportCard({ view, me }: Pick<ScreenProps, "view" | "me">) {
  const r = view.me.report;
  if (!r) return null;
  const first = r.place === 1;
  // Two of the three, so that the card stays on one screen.
  const people = [
    r.victim && <Person key="victim" view={view} {...r.victim} role="Favorite victim" did="fooled" />,
    r.nemesis && <Person key="nemesis" view={view} {...r.nemesis} role="Nemesis" did="fooled you" />,
    r.fan && <Person key="fan" view={view} {...r.fan} role="Biggest fan" did="cheered" />,
  ]
    .filter(Boolean)
    .slice(0, 2);
  // A shelf full of prizes says enough about the night. The numbers make room for them.
  const facts = r.facts.slice(0, r.awards.length > 1 && people.length > 1 && r.quote ? 2 : 4);
  const empty = !r.awards.length && !r.facts.length && !people.length && !r.quote;

  return (
    <article className="report" aria-label={`${me.name}'s report card`} data-testid="report-card">
      <div className="report-picture" style={{ background: memberOf(me.avatar).color }}>
        <Rays />
        <Character index={me.avatar} mood={first ? "win" : r.place === r.of ? "sly" : "happy"} crowned={first} className="report-character" style={{ fontSize: first ? "6.5rem" : "7.3rem" }} />
        <p className="report-place" data-first={first || undefined}>
          <span className="font-display report-nth">{ordinal(r.place)}</span>
          <span className="block font-bold">of {r.of}</span>
          <span className="report-score tabular">
            {fmt(r.score)} <span className="font-bold">points</span>
          </span>
        </p>
      </div>

      <header className="report-name">
        <h2 className="font-display truncate leading-[1.1] font-extrabold" data-long={me.name.length > 11 || undefined}>
          {me.name}
        </h2>
        <p className="text-[1.05rem] leading-tight">{verdict(r.place, r.of)}</p>
      </header>

      {!empty && (
        <div className="report-body">
          {r.awards.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Awards">
              {r.awards.slice(0, 3).map((a) => (
                <li key={a.title} className="report-award">
                  <span aria-hidden>{a.emoji}</span> {a.title}
                </li>
              ))}
            </ul>
          )}

          {facts.length > 0 && (
            <ul className={cx("report-facts", facts.length === 1 && "grid-cols-1")} aria-label="Your night in numbers">
              {facts.map((f) => (
                <li key={f.label}>
                  <span className="font-display tabular text-[2rem] leading-none font-extrabold">{f.n}</span>
                  <span className="leading-[1.1] font-bold">{counted(f.label, f.n)}</span>
                </li>
              ))}
            </ul>
          )}

          {people.length > 0 && <ul className="report-people">{people}</ul>}

          {r.quote && (
            <figure className="report-quote">
              <blockquote
                className="font-display leading-[1.1] font-extrabold text-balance [overflow-wrap:anywhere]"
                style={{ fontSize: r.quote.text.length > 44 ? "1.2rem" : r.quote.text.length > 24 ? "1.35rem" : "1.6rem" }}
              >
                &ldquo;{r.quote.text}&rdquo;
              </blockquote>
              <figcaption className="leading-tight">Best line. {howItWent(r.quote)}.</figcaption>
            </figure>
          )}
        </div>
      )}

      <footer className="report-foot">
        <span className="font-display font-extrabold tracking-tight">
          TRUST <span className="report-issues">ISSUES</span>
        </span>
        <time dateTime={new Date(view.now).toISOString().slice(0, 10)}>{new Date(view.now).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</time>
      </footer>
    </article>
  );
}
