/**
 * The show's memory. As every round ends, this writes down what is worth
 * bringing up again before the night is over: things a player did that the
 * whole room has seen (for The Lie Detector), who did what to whom, and the
 * best lines anyone wrote (both for the finale).
 *
 * Nothing in here is news. Everything recorded has just been on the TV, with one
 * exception: hearts and laughs go up as numbers, and only a habit of giving
 * them to the same person comes out in the finale.
 */

import { DETECTOR, hidingPlaces, NOBODY, SORT_COUNT } from "./constants";
import { pickOne, seededRng, shuffle, type Rng } from "./rng";
import { faceTally } from "./scoring";
import { sameAnswer } from "./text";
import type { Bond, BondKind, Claim, GameState, Night, PlayerId, PollQ, Quote, Round, ScaleQ } from "./types";

/** Claims kept per player, and per player for any one game. */
const KEEP = 12;
const KEEP_PER_GAME = 3;

export function emptyNight(): Night {
  return { claims: [], bonds: {}, quotes: [], spent: [], done: [] };
}

/** A short stand-in for a sentence, so that a long night doesn't fill the room's record. */
function mark(who: PlayerId, text: string): string {
  let h = 2166136261;
  for (const c of `${who} ${text.toLowerCase()}`) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return (h >>> 0).toString(36);
}

const bondKey = (kind: BondKind, from: PlayerId, to: PlayerId) => `${kind}:${from}>${to}`;

export function bondsOf(night: Night | undefined): Bond[] {
  return Object.entries(night?.bonds ?? {}).map(([key, n]) => {
    const [kind, pair] = key.split(":");
    const [from, to] = pair.split(">");
    return { kind: kind as BondKind, from, to, n };
  });
}

function better(a: Quote, b: Quote): boolean {
  const share = a.n / Math.max(1, a.of) - b.n / Math.max(1, b.of);
  return share > 0 || (share === 0 && a.n > b.n);
}

/** Writes down what one finished round was worth remembering for. */
export function remember(s: GameState, r: Round): void {
  const night = (s.night ??= emptyNight());
  // The same round always leaves the same notes, however often it is asked for.
  const rng = seededRng(s.createdAt + s.gameNo * 131 + s.index * 7919 + 17);
  const present = r.participants.filter((id) => s.players.some((p) => p.id === id && !p.gone));
  const name = (id: PlayerId) => s.players.find((p) => p.id === id)?.name ?? "Someone";

  const bond = (kind: BondKind, from: PlayerId, to: PlayerId) => {
    if (from === to) return;
    const key = bondKey(kind, from, to);
    night.bonds[key] = (night.bonds[key] ?? 0) + 1;
  };

  const claim = (who: PlayerId, yes: string, no: string | undefined, key?: string) => {
    // What is kept as a lie about somebody has to stay one, whatever they go on to do.
    night.claims = night.claims.filter((c) => c.who !== who || c.no.toLowerCase() !== yes.toLowerCase());
    const did = mark(who, yes);
    if (!night.done.includes(did)) night.done.push(did);
    if (key) {
      const spent = `${who}:${key}`;
      if (night.spent.includes(spent)) return;
      const before = night.claims.findIndex((c) => c.who === who && c.key === key);
      if (before >= 0) {
        // It happened a second time, so "the time that..." no longer means anything.
        night.claims.splice(before, 1);
        night.spent.push(spent);
        return;
      }
    }
    if (no === undefined || night.done.includes(mark(who, no))) return;
    if (yes.length > DETECTOR.textMax || no.length > DETECTOR.textMax) return;
    const item: Claim = { who, game: r.kind, yes, no, ...(key ? { key } : {}) };
    const mine = night.claims.filter((c) => c.who === who);
    const sameGame = mine.filter((c) => c.game === r.kind);
    const drop = sameGame.length >= KEEP_PER_GAME ? sameGame[0] : mine.length >= KEEP ? mine[0] : null;
    if (drop) {
      night.claims.splice(night.claims.indexOf(drop), 1);
      // Forgotten, but it did happen: a second time must not pass for the first.
      if (drop.key) night.spent.push(`${who}:${drop.key}`);
    }
    night.claims.push(item);
  };

  const quote = (q: Quote) => {
    for (const id of q.by) {
      const own = { ...q, by: [id, ...q.by.filter((x) => x !== id)] };
      const before = night.quotes.findIndex((x) => x.kind === q.kind && x.by[0] === id);
      if (before < 0) night.quotes.push(own);
      else if (better(own, night.quotes[before])) night.quotes[before] = own;
    }
  };

  record(s, r, { present, name, bond, claim, quote, rng });
}

interface Pen {
  present: PlayerId[];
  name: (id: PlayerId) => string;
  bond: (kind: BondKind, from: PlayerId, to: PlayerId) => void;
  /** `yes` is what happened. `no` is what didn't. Without a believable `no`, nothing is kept. */
  claim: (who: PlayerId, yes: string, no: string | undefined, key?: string) => void;
  quote: (q: Quote) => void;
  rng: Rng;
}

const some = <T>(items: readonly T[], rng: Rng): T | undefined => (items.length ? pickOne(items, rng) : undefined);

function record(s: GameState, r: Round, pen: Pen): void {
  const { present, name, bond, claim, quote, rng } = pen;
  switch (r.kind) {
    case "fib": {
      const authored = r.options.filter((o) => o.authors.length > 0);
      for (const o of r.options) {
        if (o.truth || o.house) continue;
        const fell = present.filter((p) => p !== r.ratId && r.picks[p] === o.id && !o.authors.includes(p));
        const hearts = present.filter((p) => r.likes[p] === o.id && !o.authors.includes(p));
        for (const a of o.authors) {
          for (const p of fell) bond("fooled", a, p);
          for (const p of hearts) bond("loved", p, a);
        }
        const own = o.authors.filter((a) => present.includes(a) && !r.borrowed?.[a]);
        if (own.length && fell.length) quote({ kind: "lie", text: o.text, prompt: r.q.prompt, by: own, n: fell.length, of: present.length - own.length });
      }
      if (r.ratId) for (const p of present) if (r.ratVotes[p] === r.ratId) bond("caught", p, r.ratId);
      // Two Fibs about animals would make "the one about animals" anybody's guess.
      const sameTopic = s.playlist.filter((it, i) => i <= s.index && it.kind === "fib" && it.q.category === r.q.category).length > 1;
      for (const p of present) {
        const picked = r.options.find((o) => o.id === r.picks[p]);
        if (picked && p !== r.ratId) {
          const other = sameTopic ? undefined : some(r.options.filter((o) => o !== picked && !o.authors.includes(p)), rng);
          claim(p, `In the Fib about ${r.q.category}, ${name(p)} believed “${picked.text}”.`, other && `In the Fib about ${r.q.category}, ${name(p)} believed “${other.text}”.`);
        }
        const wrote = authored.find((o) => o.authors.includes(p));
        if (wrote && !r.borrowed?.[p]) {
          const others = r.options.filter((o) => !o.truth && !o.authors.includes(p));
          const other = some(others.filter((o) => !o.house), rng) ?? some(others, rng);
          claim(p, `${name(p)} came up with the lie “${wrote.text}”.`, other && `${name(p)} came up with the lie “${other.text}”.`);
        }
      }
      break;
    }
    case "read": {
      for (const p of present) {
        const a = r.answers[p];
        if (!a) continue;
        if (r.sub === "scale") {
          const q = r.q as ScaleQ;
          const far = Array.from({ length: 10 }, (_, i) => i + 1).filter((n) => Math.abs(n - a.own) >= 3);
          const say = (n: number) => `“${q.prompt}” ${name(p)} said ${n} out of 10.`;
          claim(p, say(a.own), say(pickOne(far, rng)));
        } else if (r.sub === "who") {
          const say = (i: number) => `“${r.q.prompt}” ${name(p)} voted for ${r.optionPids[i] === p ? "their own name" : name(r.optionPids[i])}.`;
          const other = some(r.optionPids.map((_, i) => i).filter((i) => i !== a.own), rng);
          claim(p, say(a.own), other === undefined ? undefined : say(other));
        } else {
          const { options, prompt } = r.q as PollQ;
          const say = (i: number) => `“${prompt}” ${name(p)} said “${options[i]}”.`;
          claim(p, say(a.own), say(pickOne(options.map((_, i) => i).filter((i) => i !== a.own), rng)));
        }
      }
      break;
    }
    case "trust": {
      const sameTopic = s.playlist.filter((it, i) => i <= s.index && it.kind === "trust" && it.q.category === r.q.category).length > 1;
      for (const p of present) {
        // Whoever said nothing backed themselves, which is nothing to remember them by.
        const bet = r.answers[p] === undefined ? undefined : r.trusts[p];
        if (bet && bet !== p) bond("backed", p, bet);
        if (bet) {
          const say = (id: PlayerId) => `When the category was ${r.q.category}, ${name(p)} bet on ${id === p ? "their own brain" : `${name(id)}'s brain`}.`;
          const other = sameTopic ? undefined : some(present.filter((x) => x !== bet && !(r.twist === "noself" && x === p)), rng);
          claim(p, say(bet), other && say(other));
        }
        const answer = r.answers[p];
        if (answer !== undefined) {
          const say = (i: number) => `“${r.q.question}” ${name(p)} said “${r.q.options[i]}”.`;
          claim(p, say(answer), say(pickOne(r.q.options.map((_, i) => i).filter((i) => i !== answer), rng)));
        }
      }
      break;
    }
    case "dilemma": {
      for (const p of present) {
        const c = r.choices[p];
        if (c === undefined) continue;
        if (r.sub === "pot") {
          const say = (x: string) => (x === "snatch" ? `${name(p)} snatched from The Pot.` : `${name(p)} shared in The Pot, like a decent person.`);
          claim(p, say(c), say(c === "snatch" ? "share" : "snatch"), "pot");
        } else if (r.sub === "unique") {
          const say = (n: number) => `In Lone Wolf, ${name(p)} picked the number ${n}.`;
          const others = Array.from({ length: r.param }, (_, i) => i + 1).filter((n) => String(n) !== c);
          claim(p, say(Number(c)), say(pickOne(others, rng)), "unique");
        } else {
          const say = (x: string) => (x === "home" ? `In Pickpocket, ${name(p)} stayed home.` : `In Pickpocket, ${name(p)} tried to rob ${name(x)}.`);
          if (c !== "home") bond("stabbed", p, c);
          claim(p, say(c), say(pickOne(["home", ...present.filter((x) => x !== p)].filter((x) => x !== c), rng)), "rob");
        }
      }
      break;
    }
    case "memo": {
      const odd = r.oddId;
      for (const p of present) {
        if (odd && p !== odd && r.votes[p]) bond(...((r.votes[p] === odd ? ["caught", p, odd] : ["fooled", odd, p]) as [BondKind, PlayerId, PlayerId]));
        const mine = r.answers[p];
        if (mine !== undefined) {
          const others = present.filter((x) => x !== p && r.answers[x] !== undefined && !sameAnswer(r.answers[x], mine));
          const other = some(others, rng);
          claim(p, `In Wrong Memo, ${name(p)} wrote “${mine}”.`, other && `In Wrong Memo, ${name(p)} wrote “${r.answers[other]}”.`);
        }
        if (r.votes[p] && r.votes[p] !== NOBODY) {
          const say = (id: PlayerId) => `${name(p)} accused ${name(id)} of having the wrong memo.`;
          const other = some(present.filter((x) => x !== p && x !== r.votes[p]), rng);
          claim(p, say(r.votes[p]), other && say(other), "accused");
        }
        if (odd) {
          const [had, never] = [`${name(p)} was the one with the wrong memo.`, `${name(p)} never had the wrong memo.`];
          claim(p, p === odd ? had : never, p === odd ? never : had, "odd");
        }
      }
      break;
    }
    case "face": {
      const tally = faceTally(r.options, present, r.votes);
      const top = r.options.find((o) => o.id === r.topId);
      for (const o of r.options) {
        const own = o.authors.filter((a) => present.includes(a));
        for (const a of own) for (const p of tally[o.id]) bond("loved", p, a);
        if (own.length && tally[o.id].length) quote({ kind: "joke", text: o.text, prompt: r.q.prompt, by: own, n: tally[o.id].length, of: present.length - own.length });
        const other = some(r.options.filter((x) => x !== o), rng);
        for (const a of own) claim(a, `${name(a)} wrote the joke “${o.text}”.`, other && `${name(a)} wrote the joke “${other.text}”.`);
      }
      if (top) for (const p of present) if (r.guesses[p] && !top.authors.includes(p) && top.authors.includes(r.guesses[p])) bond("caught", p, r.guesses[p]);
      break;
    }
    case "doors": {
      for (const p of present) {
        const turns = r.beats.flatMap((b) => (b.t === "doorsTurn" ? [b] : []));
        const out = turns.find((t) => t.ran.includes(p));
        const caught = turns.find((t) => t.alarm && t.stayed.includes(p));
        const ran = (door: number) => `${name(p)} ran at door ${door + 1}.`;
        const stuck = (door: number) => `The alarm caught ${name(p)} at door ${door + 1}.`;
        const doors = [0, 1, 2, 3, 4].filter((d) => d <= Math.max(2, turns.length));
        // Both sentences are true as often as they are not, or the wording would give the answer away.
        if (caught) claim(p, stuck(caught.door), rng() < 0.5 ? ran(pickOne(doors.filter((d) => d <= caught.door), rng)) : stuck(pickOne(doors.filter((d) => d !== caught.door), rng)), "doors");
        else if (out) claim(p, ran(out.door), rng() < 0.5 ? stuck(turns.find((t) => t.alarm)?.door ?? out.door) : ran(pickOne(doors.filter((d) => d !== out.door), rng)), "doors");
      }
      break;
    }
    case "sort": {
      const result = r.beats.find((b) => b.t === "sortResult");
      if (result?.t !== "sortResult") break;
      for (const p of present) {
        const got = result.right[p] ?? 0;
        if (!(r.answers[p]?.length ?? 0)) continue;
        const far = Array.from({ length: SORT_COUNT + 1 }, (_, n) => n).filter((n) => Math.abs(n - got) >= 3 && Math.abs(n - got) <= 6);
        const say = (n: number) => `In “${r.q.title}”, ${name(p)} got ${n} right.`;
        claim(p, say(got), say(pickOne(far, rng)));
      }
      break;
    }
    case "hot": {
      for (const { by, to } of r.blame ?? []) bond("stabbed", by, to);
      for (const p of present) {
        const boom = r.victims.includes(p);
        const [yes, no] = [`A parcel went off in ${name(p)}'s hands.`, `No parcel ever went off in ${name(p)}'s hands.`];
        claim(p, boom ? yes : no, boom ? no : yes, "hot");
      }
      break;
    }
    case "hide": {
      const places = hidingPlaces(s.settings.ages ?? "teens");
      const searched = r.beats.flatMap((b) => (b.t === "hideSearch" ? [b.spot] : []));
      for (const p of present) {
        const at = r.hides[p];
        const said = r.says[p];
        if (r.seeks[p] !== undefined && searched.includes(r.seeks[p])) for (const q of present) if (q !== p && r.hides[q] === r.seeks[p]) bond("caught", p, q);
        if (at === undefined) continue;
        if (said !== at) for (const q of present) if (q !== p && r.seeks[q] === said) bond("fooled", p, q);
        const say = (spot: number) => `${name(p)} was hiding ${places[spot].in}.`;
        const elsewhere = said !== at ? said : pickOne(places.map((_, i) => i).filter((i) => i !== at), rng);
        claim(p, say(at), say(elsewhere), "hide");
      }
      break;
    }
    case "gift": {
      for (const p of present) {
        const box = r.gifts[p];
        const from = r.takes[p];
        const takers = present.filter((q) => q !== p && r.takes[q] === p);
        if (!box.good) for (const q of takers) bond("fooled", p, q);
        if (!box.good && takers.length && r.pitches[p]) quote({ kind: "pitch", text: r.pitches[p], prompt: box.name, by: [p], n: takers.length, of: present.length - 1 });
        const other = some(present.filter((q) => q !== p), rng);
        claim(p, `${name(p)}'s box had this in it: ${box.name}.`, other && `${name(p)}'s box had this in it: ${r.gifts[other].name}.`);
        if (from !== undefined && r.gifts[from]) {
          const wrong = some(present.filter((q) => q !== from && q !== p), rng);
          claim(p, `${name(p)} went home with this: ${r.gifts[from].name}.`, wrong && `${name(p)} went home with this: ${r.gifts[wrong].name}.`);
        }
      }
      break;
    }
    case "detector":
      break;
  }
}

/** The line of the night: whatever worked on the biggest share of the room. */
export function quoteOfTheNight(s: GameState): Quote | null {
  const here = new Set(s.players.filter((p) => p.role === "player" && !p.gone).map((p) => p.id));
  const all = (s.night?.quotes ?? []).filter((q) => q.by.every((id) => here.has(id)));
  // Laughs before lies, lies before sales pitches, when they worked equally well.
  const order: Record<Quote["kind"], number> = { joke: 0, lie: 1, pitch: 2 };
  return all.slice().sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : order[a.kind] - order[b.kind]))[0] ?? null;
}

const BONDS_SHOWN = 3;

/** What the room should know about itself: the strongest bond of each kind, spread over different people. */
export function tellingBonds(s: GameState): Bond[] {
  const here = new Set(s.players.filter((p) => p.role === "player" && !p.gone).map((p) => p.id));
  const all = bondsOf(s.night).filter((b) => b.n >= 2 && here.has(b.from) && here.has(b.to));
  const rng = seededRng(s.createdAt + s.gameNo * 31);
  const out: Bond[] = [];
  for (const kind of ["fooled", "stabbed", "loved", "backed", "caught"] as const) {
    const most = Math.max(0, ...all.filter((b) => b.kind === kind).map((b) => b.n));
    const best = shuffle(all.filter((b) => b.kind === kind && b.n === most), rng).find((b) => !out.some((o) => o.from === b.from && o.to === b.to));
    if (best && out.length < BONDS_SHOWN) out.push(best);
  }
  return out;
}
