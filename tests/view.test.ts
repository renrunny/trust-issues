/**
 * Secrecy tests. These walk complete games and, at every single step, build
 * the view for the TV, for every phone and for a stranger, then check that
 * nothing private is in any of them.
 */

import { describe, expect, it } from "vitest";
import type { ClientView, FibRound, GameState, TrustRound } from "@/game/types";
import { hotTargets } from "@/game/engine";
import { playlistContentIds } from "@/game/playlist";
import { buildView, type Viewer } from "@/game/view";
import { as, Sim } from "./sim";

function viewsOf(sim: Sim): { who: string; viewer: Viewer; view: ClientView; json: string }[] {
  const viewers: { who: string; viewer: Viewer }[] = [
    { who: "host", viewer: { kind: "host" } },
    { who: "guest", viewer: { kind: "guest" } },
    ...sim.state.players.map((p) => ({ who: p.id, viewer: { kind: "player", id: p.id } as Viewer })),
  ];
  return viewers.map(({ who, viewer }) => {
    const view = buildView(sim.state, viewer, { version: 1, now: sim.now, presence: sim.allPresent() });
    return { who, viewer, view, json: JSON.stringify(view) };
  });
}

/** Checks every invariant that must hold for the current state. */
function assertNoLeaks(sim: Sim): void {
  const s: GameState = sim.state;
  const r = s.round;
  for (const { who, view, json } of viewsOf(sim)) {
    const at = `${who} @ ${s.stage}/${r?.kind ?? "-"}/${r && "step" in r ? r.step : "-"}/beat ${s.beat}`;

    // Tokens and hashes never leave the server.
    expect(json, at).not.toContain("tokenHash");
    expect(json, at).not.toContain("hostHash");
    expect(json, at).not.toContain("host-hash");
    for (const p of s.players) expect(json, at).not.toContain(p.tokenHash);
    // The stored round object itself is never sent.
    expect(json, at).not.toContain('"statAdds"');
    expect(json, at).not.toContain('"playlist"');

    if (s.stage === "play" && r?.kind === "fib") {
      const truthShown = view.round?.beats.some((b) => b.t === "fibTruth") ?? false;
      const isRat = r.ratId === who;
      const truthText = r.q.truth.toUpperCase();
      if (r.step === "write") {
        // Nobody sees any answers yet; only the Rat sees the truth.
        expect(view.round?.kind === "fib" && view.round.options, at).toBeUndefined();
        if (!isRat) expect(json.toUpperCase(), at).not.toContain(truthText);
        for (const [author, lie] of Object.entries(r.lies)) {
          if (author !== who) expect(json, at).not.toContain(lie);
        }
      }
      if (!truthShown) {
        // The note explains the truth; it must wait for the truth.
        if (r.q.note) expect(json, at).not.toContain(r.q.note);
        // Options carry no hint of which is true or who wrote them.
        expect(json, at).not.toContain('"truth":true');
        if (r.step === "write" || r.step === "pick") {
          expect(json, at).not.toContain('"authors"');
          expect(json, at).not.toContain('"house"');
        }
        if (view.round?.kind === "fib" && view.round.options) {
          for (const o of view.round.options) {
            expect(Object.keys(o).sort().join(","), at).toMatch(/^id,(mine,)?text$/);
            const real = r.options.find((x) => x.id === o.id)!;
            // "mine" appears only on the author's own phone.
            expect(!!o.mine, at).toBe(real.authors.includes(who));
          }
        }
      }
      // Only the Rat is told who the Rat is, until the Rat reveal.
      const ratRevealed = view.round?.beats.some((b) => b.t === "ratReveal") ?? false;
      if (r.ratId && !ratRevealed) {
        const my = view.round?.kind === "fib" ? view.round.my : undefined;
        expect(!!my?.rat, at).toBe(isRat);
        if (!isRat) expect(my?.truth, at).toBeUndefined();
        expect(json, at).not.toContain('"ratId"');
      }
      // Picks, hearts and accusations stay private until revealed.
      if (r.step === "pick") {
        expect(json, at).not.toContain('"picks"');
        expect(json, at).not.toContain('"pickers"');
        expect(json, at).not.toContain('"likes"');
      }
      if (r.step === "ratVote") {
        expect(json, at).not.toContain('"ratVotes"');
        expect(json, at).not.toContain('"votes"');
        expect(json, at).not.toContain('"accusers"');
      }
      // Score changes are not visible before the scores beat.
      const scoresShown = view.round?.beats.some((b) => b.t === "scores") ?? false;
      if (!scoresShown) expect(json, at).not.toContain('"deltas"');
    }

    if (s.stage === "play" && r?.kind === "trust") {
      const answerShown = view.round?.beats.some((b) => b.t === "trustAnswer") ?? false;
      const v = view.round?.kind === "trust" ? view.round : undefined;
      if (r.step === "trust") {
        // Category only: no question, no options, nobody else's bet.
        expect(v?.question, at).toBeUndefined();
        expect(v?.options, at).toBeUndefined();
        expect(v?.trusts, at).toBeUndefined();
        expect(json, at).not.toContain(r.q.question);
      }
      if (!answerShown) {
        expect(json, at).not.toContain('"correct"');
        expect(json, at).not.toContain('"answer":');
        expect(json, at).not.toContain('"answers"');
      }
    }

    if (s.stage === "play" && r?.kind === "read" && r.step === "answer") {
      expect(json, at).not.toContain('"answers"');
      expect(json, at).not.toContain('"counts"');
    }

    if (s.stage === "play" && r?.kind === "dilemma" && r.step === "choose") {
      expect(json, at).not.toContain('"choices"');
    }

    if (s.stage === "play" && r?.kind === "memo") {
      const v = view.round?.kind === "memo" ? view.round : undefined;
      const isOdd = r.oddId === who;
      const revealed = view.round?.beats.some((b) => b.t === "memoReveal") ?? false;
      if (r.step === "write") {
        // Nobody can tell that there are two questions, least of all the one holding the wrong one.
        expect(json, at).not.toContain('"odd"');
        expect(json.includes(r.oddQuestion), at).toBe(isOdd);
        expect(json.includes(r.question), at).toBe(!!v?.my && !isOdd);
        expect(json, at).not.toContain('"answers"');
      } else if (!revealed) {
        expect(v?.question, at).toBe(r.question);
        expect(!!v?.my?.odd, at).toBe(isOdd);
        expect(json.includes(r.oddQuestion), at).toBe(isOdd);
        expect(json, at).not.toContain('"oddId"');
      }
      if (r.step === "vote") expect(json, at).not.toContain('"votes"');
    }

    if (s.stage === "play" && r?.kind === "face") {
      const v = view.round?.kind === "face" ? view.round : undefined;
      const unmasked = view.round?.beats.some((b) => b.t === "faceUnmask") ?? false;
      if (r.step === "write") for (const [author, joke] of Object.entries(r.jokes)) if (author !== who) expect(json, at).not.toContain(joke);
      if (r.step === "vote") expect(json, at).not.toContain('"voters"');
      if (!unmasked) {
        expect(json, at).not.toContain('"authors"');
        expect(json, at).not.toContain('"guesses"');
        const top = r.options.find((o) => o.id === r.topId);
        expect(!!v?.my?.author, at).toBe(!!top && top.authors.includes(who));
      }
      for (const o of v?.options ?? []) expect(!!o.mine, at).toBe(r.options.find((x) => x.id === o.id)!.authors.includes(who));
    }

    if (s.stage === "play" && r?.kind === "doors" && r.step === "choose") {
      expect(json, at).not.toContain('"choices"');
      const my = view.round?.kind === "doors" ? view.round.my : undefined;
      expect(my?.choice, at).toBe(r.choices[who]);
    }

    if (s.stage === "play" && r?.kind === "sort" && r.step === "sort") {
      // What to sort is on the phones only, and which pile it belongs in is nowhere.
      expect(json, at).not.toContain('"side"');
      const my = view.round?.kind === "sort" ? view.round.my : undefined;
      expect(!!my?.items, at).toBe(who !== "host" && who !== "guest");
      expect(json.includes(r.q.items[0].text), at).toBe(!!my?.items);
    }

    if (s.stage === "intro") {
      // The title card gives nothing away about the question to come.
      expect(view.round, at).toBeNull();
      if (r?.kind === "fib") expect(json.toUpperCase(), at).not.toContain(r.q.truth.toUpperCase());
      if (r?.kind === "trust") expect(json, at).not.toContain(r.q.question);
      if (r?.kind === "memo") for (const q of [r.question, r.oddQuestion]) expect(json, at).not.toContain(q);
      if (r?.kind === "face") expect(json, at).not.toContain(r.q.prompt);
      if (r?.kind === "sort") expect(json, at).not.toContain(r.q.items[0].text);
      if (r?.kind === "gift") for (const box of Object.values(r.gifts)) expect(json, at).not.toContain(`"${box.name}"`);
    }

    if (s.stage === "prophecy") {
      // Who voted is public; who they voted for is not.
      expect(json, at).not.toContain('"votes"');
      expect(json, at).not.toContain('"doomed":true');
    }

    // Reveals are never ahead of the host: a view holds exactly the beats shown so far.
    if (s.stage === "play" && r) {
      // Some games go back to the phones between reveals; what was shown stays shown.
      const midway = (r.kind === "fib" && r.step === "ratVote") || (r.kind === "face" && r.step === "guess") || r.kind === "doors" || r.kind === "hot" || r.kind === "detector";
      expect(view.round!.beats, at).toEqual(r.step === "reveal" || midway ? r.beats.slice(0, s.beat + 1) : []);
    }
    if (s.stage === "opening" || s.stage === "finale") {
      expect(view.beats, at).toEqual(s.stageBeats.slice(0, s.beat + 1));
    }

    if (s.stage === "play" && r?.kind === "hot" && r.step === "hold") {
      // How long is left is a secret from everyone, the TV included.
      expect(view.fuse, at).toBe(true);
      expect(view.deadline, at).toBeNull();
      if (s.deadline !== null) expect(json, at).not.toContain(String(s.deadline));
      const my = view.round?.kind === "hot" ? view.round.my : undefined;
      if (my) expect(my.targets.length > 0, at).toBe(r.holder === who);
    }

    if (s.stage === "play" && r?.kind === "hide") {
      const v = view.round?.kind === "hide" ? view.round : undefined;
      expect(json, at).not.toContain('"hides"');
      expect(json, at).not.toContain('"seeks"');
      expect(v?.my?.at, at).toBe(who in r.hides ? r.hides[who] : undefined);
      // What people claim goes up only once everybody has claimed something.
      if (r.step === "hide") expect(json, at).not.toContain('"says"');
    }

    if (s.stage === "play" && r?.kind === "gift") {
      const v = view.round?.kind === "gift" ? view.round : undefined;
      expect(json, at).not.toContain('"gifts":{');
      expect(json, at).not.toContain('"takes"');
      expect(v?.my?.gift, at).toEqual(who in r.gifts ? { name: r.gifts[who].name, emoji: r.gifts[who].emoji, good: r.gifts[who].good } : undefined);
      if (r.step === "pitch") expect(json, at).not.toContain('"pitches"');
      // Nobody else's box can be looked into before they are all opened.
      if (r.step !== "reveal") for (const [owner, box] of Object.entries(r.gifts)) expect(json.includes(`"${box.name}"`), at).toBe(owner === who);
    }

    if (s.stage === "play" && r?.kind === "detector") {
      const v = view.round?.kind === "detector" ? view.round : undefined;
      const st = r.statements[r.no];
      const chair = who === st.who;
      if (r.step === "call") {
        // Only the chair knows. Nobody knows what anybody has called.
        expect(v?.my?.truth, at).toBe(chair ? st.truth : undefined);
        expect(v?.my?.really, at).toBe(chair ? st.really : undefined);
        expect(json, at).not.toContain('"calls"');
        expect(v?.my?.call, at).toBe(chair ? undefined : r.calls[who]);
        expect(v?.swore ?? null, at).toBe(r.swear);
        if (st.really && !chair) expect(json, at).not.toContain(JSON.stringify(st.really).slice(1, -1));
      }
      // What is coming stays a surprise, the last word above all.
      for (const later of r.statements.slice(r.no + 1)) expect(json, at).not.toContain(JSON.stringify(later.text).slice(1, -1));
      expect(json, at).not.toContain('"statements"');
      expect(json, at).not.toContain('"factId"');
      expect(json, at).not.toContain('"banked"');
      // With the lights off, not even the TV knows who is winning.
      const lit = r.beats.filter((b, i) => i <= s.beat && b.t === "detectorResult" && b.totals).at(-1);
      expect(v?.totals, at).toEqual(lit?.t === "detectorResult" ? lit.totals : Object.fromEntries(s.players.map((p) => [p.id, p.score])));
      if (r.no >= r.statements.length - 2 && r.step === "reveal") expect(view.round!.beats.at(-1), at).not.toHaveProperty("totals");
    }

    // The envelope: the last round's points are in the state, and nowhere else until each place is called.
    if (s.stage === "play" && s.index === s.playlist.length - 1) expect(json, at).not.toContain('"deltas"');
    if (s.stage === "finale") {
      const called = new Set(view.beats.flatMap((b) => (b.t === "places" || b.t === "podium" || b.t === "winner" ? b.rows.map((row) => row.id) : [])));
      for (const p of view.players) {
        if (called.has(p.id)) continue;
        expect(p.score, at).toBe(s.sealed![p.id]);
        expect(p.rank, at).toBe(0);
      }
      expect(view.me.report, at).toBeUndefined();
    }

    // What people told their own phone is on their own phone.
    for (const p of s.players) for (const told of p.secrets ?? []) if (p.id !== who) expect(json, at).not.toContain(`"${told.id}"`);
    expect(json, at).not.toContain('"night"');

    // No screen, the host's included, is told the id of a question. Ids often
    // name their own answer.
    if (s.stage !== "lobby" && s.stage !== "finale" && s.stage !== "done") {
      for (const id of playlistContentIds(s.playlist).filter((x) => !x.startsWith("dilemma:"))) expect(json, at).not.toContain(`"${id}"`);
    }
  }
}

/** Plays a game one action at a time, checking for leaks after every one. */
function playCheckingEverything(sim: Sim): number {
  let checks = 0;
  const check = () => {
    assertNoLeaks(sim);
    checks++;
  };
  sim.start();
  check();
  let guard = 0;
  while (sim.state.stage !== "done") {
    if (guard++ > 3000) throw new Error("stuck");
    const s = sim.state;
    if (s.stage === "prophecy") {
      const voted = new Set(Object.keys(s.prophecy!.votes));
      const next = sim.ids().find((id) => !voted.has(id))!;
      sim.do(as(next), { type: "prophecy", seq: s.seq, target: sim.ids()[0] });
    } else if (s.stage === "play" && s.round!.step !== "reveal") {
      const r = s.round!;
      const seq = s.seq;
      if (r.kind === "fib" && r.step === "write") {
        const id = r.participants.find((p) => !r.lies[p])!;
        sim.do(as(id), { type: "lie", seq, text: `Secret lie of ${id}` });
      } else if (r.kind === "fib" && r.step === "pick") {
        const id = r.participants.find((p) => r.likes[p] === undefined)!;
        const choice = r.options.find((o) => !o.authors.includes(id))!;
        if (!r.picks[id]) sim.do(as(id), { type: "pick", seq, option: choice.id });
        else sim.do(as(id), { type: "like", seq, option: "" });
      } else if (r.kind === "fib" && r.step === "ratVote") {
        const id = r.participants.find((p) => !r.ratVotes[p])!;
        sim.do(as(id), { type: "ratVote", seq, target: r.participants.find((p) => p !== id)! });
      } else if (r.kind === "read") {
        const id = r.participants.find((p) => !r.answers[p])!;
        const base = r.sub === "scale" ? 4 : 1;
        sim.do(as(id), { type: "read", seq, own: base, guess: base });
      } else if (r.kind === "trust" && r.step === "trust") {
        const id = r.participants.find((p) => !r.trusts[p])!;
        sim.do(as(id), { type: "trust", seq, target: r.twist === "noself" && id === r.participants[0] ? r.participants[1] : r.participants[0] });
      } else if (r.kind === "trust" && r.step === "answer") {
        const id = r.participants.find((p) => r.answers[p] === undefined)!;
        sim.do(as(id), { type: "answer", seq, choice: 0 });
      } else if (r.kind === "dilemma") {
        const id = r.participants.find((p) => r.choices[p] === undefined)!;
        sim.do(as(id), { type: "dilemma", seq, choice: r.sub === "pot" ? "snatch" : r.sub === "unique" ? "2" : "home" });
      } else if (r.kind === "memo" && r.step === "write") {
        const id = r.participants.find((p) => r.answers[p] === undefined)!;
        sim.do(as(id), { type: "memo", seq, text: `Memo answer of ${id}` });
      } else if (r.kind === "memo") {
        const id = r.participants.find((p) => !r.votes[p])!;
        sim.do(as(id), { type: "memoVote", seq, target: r.participants.find((p) => p !== id)! });
      } else if (r.kind === "face" && r.step === "write") {
        const id = r.participants.find((p) => r.jokes[p] === undefined)!;
        sim.do(as(id), { type: "joke", seq, text: r.twist === "three" ? `Joke of ${id}` : `Secret joke of ${id}` });
      } else if (r.kind === "face" && r.step === "vote") {
        const id = r.participants.find((p) => !r.votes[p])!;
        sim.do(as(id), { type: "faceVote", seq, option: r.options.find((o) => !o.authors.includes(id))!.id });
      } else if (r.kind === "face") {
        const id = r.participants.find((p) => !r.guesses[p])!;
        sim.do(as(id), { type: "faceGuess", seq, target: r.participants.find((p) => p !== id)! });
      } else if (r.kind === "doors") {
        const id = r.inside.find((p) => r.choices[p] === undefined)!;
        sim.do(as(id), { type: "door", seq, choice: r.door > 1 && id === r.inside[0] ? "run" : "stay" });
      } else if (r.kind === "sort") {
        const id = r.participants.find((p) => (r.answers[p]?.length ?? 0) < r.q.items.length)!;
        const so = r.answers[id] ?? [];
        sim.do(as(id), { type: "sort", seq, answers: [...so, ...r.q.items.slice(so.length, so.length + 4).map((_, i) => (i % 2) as 0 | 1)] });
      } else if (r.kind === "hot") {
        sim.wait(1500);
        if (sim.now >= s.deadline!) sim.host({ type: "tick", seq });
        else sim.do(as(r.holder!), { type: "throw", seq, pass: r.passes, target: hotTargets(s, r)[0] });
      } else if (r.kind === "hide" && r.step === "hide") {
        const id = r.participants.find((p) => r.hides[p] === undefined)!;
        sim.do(as(id), { type: "hide", seq, at: Number(id.slice(1)) % 6, say: 2 });
      } else if (r.kind === "hide") {
        const id = r.participants.find((p) => r.seeks[p] === undefined)!;
        sim.do(as(id), { type: "seek", seq, spot: r.hides[id] === 2 ? 3 : 2 });
      } else if (r.kind === "gift" && r.step === "pitch") {
        const id = r.participants.find((p) => r.pitches[p] === undefined)!;
        sim.do(as(id), { type: "pitch", seq, text: `What ${id} says` });
      } else if (r.kind === "gift") {
        const id = r.participants.find((p) => r.takes[p] === undefined)!;
        sim.do(as(id), { type: "take", seq, target: r.participants.find((p) => p !== id)! });
      } else if (r.kind === "detector") {
        const { who } = r.statements[r.no];
        const caller = r.participants.find((p) => p !== who && r.calls[p] === undefined);
        if (r.swear === null) sim.do(as(who), { type: "swear", seq, truth: r.no % 2 === 0 });
        else if (caller) sim.do(as(caller), { type: "call", seq, truth: Number(caller.slice(1)) % 2 === 0 });
        else sim.timeout();
      }
    } else {
      sim.next();
    }
    check();
  }
  return checks;
}

describe("views never leak secrets", () => {
  it("holds at every step of full games, with and without a Rat", () => {
    let sawRat = false;
    let sawNoRat = false;
    let total = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = new Sim(5, { seed, settings: { length: "full" } });
      total += playCheckingEverything(sim);
      if (sim.state.playlist.some((it) => it.kind === "fib" && it.rat)) sawRat = true;
      else sawNoRat = true;
    }
    expect(sawRat).toBe(true);
    expect(sawNoRat).toBe(true);
    expect(total).toBeGreaterThan(1000);
  }, 120_000);

  it("holds at every step of short games with three and ten players", () => {
    for (const n of [3, 10]) {
      for (let seed = 1; seed <= 4; seed++) {
        playCheckingEverything(new Sim(n, { seed, settings: { length: "short" } }));
      }
    }
  });
});

describe("what each screen does see", () => {
  function atPick() {
    const sim = new Sim(4, { seed: 3 });
    sim.openOnly("fib");
    sim.answerAll();
    return sim;
  }
  const view = (sim: Sim, viewer: Viewer) => buildView(sim.state, viewer, { version: 9, now: sim.now, presence: sim.allPresent() });

  it("shows a player their own lie and marks it as theirs, and nobody else's", () => {
    const sim = atPick();
    const v = view(sim, { kind: "player", id: "p2" });
    expect(v.round?.kind).toBe("fib");
    if (v.round?.kind !== "fib") return;
    expect(v.round.my?.lie).toBe("LIE FROM P2");
    const mine = v.round.options!.filter((o) => o.mine);
    expect(mine).toHaveLength(1);
    expect(mine[0].text).toBe("LIE FROM P2");
    const tv = view(sim, { kind: "host" });
    expect(tv.round?.kind === "fib" && tv.round.options!.some((o) => o.mine)).toBe(false);
    expect(tv.round?.kind === "fib" && tv.round.my).toBeUndefined();
  });

  it("shows who has answered, but not what", () => {
    const sim = atPick();
    const r = sim.state.round as FibRound;
    const target = r.options.find((o) => !o.authors.includes("p1"))!.id;
    sim.do(as("p1"), { type: "pick", seq: sim.state.seq, option: target });
    sim.do(as("p1"), { type: "like", seq: sim.state.seq, option: "" });
    const tv = view(sim, { kind: "host" });
    expect(tv.round!.done).toEqual(["p1"]);
    const other = view(sim, { kind: "player", id: "p2" });
    expect(other.round?.kind === "fib" && other.round.my?.pick).toBeUndefined();
    const self = view(sim, { kind: "player", id: "p1" });
    expect(self.round?.kind === "fib" && self.round.my?.pick).toBe(target);
  });

  it("tells only the Rat the truth", () => {
    for (let seed = 1; seed < 60; seed++) {
      const sim = new Sim(5, { seed, settings: { prophecy: false } });
      sim.toFirstIntro();
      const idx = sim.state.playlist.findIndex((it) => it.kind === "fib" && it.rat);
      if (idx < 0) continue;
      sim.playUpTo(idx);
      sim.next();
      const r = sim.state.round as FibRound;
      const rat = r.ratId!;
      const ratView = view(sim, { kind: "player", id: rat });
      expect(ratView.round?.kind === "fib" && ratView.round.my).toMatchObject({ rat: true, truth: r.q.truth });
      for (const id of sim.ids().filter((p) => p !== rat)) {
        const v = view(sim, { kind: "player", id });
        expect(v.round?.kind === "fib" && v.round.my?.rat).toBe(false);
        expect(JSON.stringify(v)).not.toContain(r.q.truth);
      }
      expect(JSON.stringify(view(sim, { kind: "host" }))).not.toContain(r.q.truth);
      return;
    }
    throw new Error("no Rat game found");
  });

  it("makes the bets public once the question opens, for the TV's trust web", () => {
    const sim = new Sim(4, { seed: 5 });
    sim.openOnly("trust");
    sim.answerAll(() => ({ target: "p1" }));
    const r = sim.state.round as TrustRound;
    expect(r.step).toBe("answer");
    const tv = view(sim, { kind: "host" });
    expect(tv.round?.kind === "trust" && tv.round.trusts).toEqual({ p1: "p1", p2: "p1", p3: "p1", p4: "p1" });
    expect(tv.round?.kind === "trust" && tv.round.question).toBe(r.q.question);
  });

  it("marks players as connected only when their phone checked in recently", () => {
    const sim = new Sim(3);
    const v = buildView(sim.state, { kind: "host" }, { version: 1, now: sim.now, presence: { p1: sim.now - 1000, p2: sim.now - 60_000 } });
    expect(v.players.map((p) => p.connected)).toEqual([true, false, false]);
  });

  it("identifies the viewer and who may drive the show", () => {
    const sim = new Sim(3);
    sim.host({ type: "remote", pid: "p2", on: true });
    expect(view(sim, { kind: "host" }).me).toEqual({ kind: "host", canDrive: true });
    expect(view(sim, { kind: "player", id: "p1" }).me).toMatchObject({ kind: "player", id: "p1", canDrive: false });
    expect(view(sim, { kind: "player", id: "p2" }).me).toMatchObject({ kind: "player", canDrive: true });
    expect(view(sim, { kind: "guest" }).me).toEqual({ kind: "guest", canDrive: false });
    expect(view(sim, { kind: "player", id: "p99" }).me.kind).toBe("guest");
  });

  it("shows the doomed badge only after the prophecy is announced", () => {
    const sim = new Sim(4);
    sim.start();
    for (const id of sim.ids()) {
      expect(view(sim, { kind: "host" }).players.some((p) => p.doomed)).toBe(false);
      sim.do(as(id), { type: "prophecy", seq: sim.state.seq, target: "p2" });
    }
    expect(view(sim, { kind: "host" }).players.filter((p) => p.doomed).map((p) => p.id)).toEqual(["p2"]);
  });
});
