/**
 * Trapdoor on a phone: what was claimed, your own trapdoor beside it, your
 * cards, and one question. Then, sooner or later, your turn on the boards.
 */

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Hand } from "@/games/_shared/Hand";
import { cap } from "@/games/_shared/play";
import { PhoneScreen, Turn, usePicked, useWhy, Why } from "@/games/_shared/Phone";
import type { PhoneProps, TableView } from "@/hub/contract";
import { buzz, CardBack, CardFace, Character, cx, type Mood } from "@/hub/kit";
import { Faller, lastBoard, Trapdoor } from "./art";
import type { Mine, Move, View } from "./rules";
import { change, claimed, single, turning, useBeat } from "./words";

type Props = PhoneProps<View, Move>;

export function PhoneGame(props: Props) {
  const { view, me } = props;
  if (view.phase === "over") return <Scene title="That was the last round" sub="Look up at the TV." {...props} />;
  if (view.walk) return view.walk.who === me.id ? <MyWalk {...props} /> : <TheirWalk {...props} />;
  if (view.call) return <Verdict {...props} />;
  return <Cards {...props} />;
}

/* ------------------------------------------------------------------ */
/* Cards in hand                                                       */
/* ------------------------------------------------------------------ */

function Cards({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [picked, tap] = usePicked(mine.hand, 3);
  const [why, tellWhy] = useWhy();
  const { top } = view;
  // What has been put down leaves the hand, and then it isn't picked any more either.
  const play = () => void send({ type: "play", cards: picked });
  const said = picked.length ? claimed(picked.length, view) : "";
  return (
    <PhoneScreen
      actions={
        !mine.canPlay ? undefined : top ? (
          <>
            <button type="button" className="btn btn-mint trap-answer" data-testid="believe" disabled={busy} aria-disabled={!picked.length} onClick={() => (picked.length ? play() : tellWhy("To play on, pick one to three cards first."))}>
              Believe it
              <small>{said ? `say ${said}` : "and play your own"}</small>
            </button>
            <button type="button" className="btn btn-coral trap-answer" data-testid="lie" disabled={busy} onClick={() => void send({ type: "call" })}>
              Lie!
              <small>turn theirs over</small>
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-gold btn-lg trap-opener" data-testid="play" disabled={busy || !picked.length} onClick={play}>
            {said ? `Say: ${said}` : "Pick one to three cards"}
          </button>
        )
      }
    >
      <Head view={view} table={table} me={me.id} />
      <div className="trap-top-row">
        <OnTheTable view={view} table={table} me={me.id} />
        <Perch avatar={me.avatar} odds={view.seats[me.id].odds} mood={mine.canPlay ? "think" : "idle"} />
      </div>
      {mine.hand.length > 0 && (
        <div className="flex flex-col gap-2">
          <Hand cards={mine.hand} picked={picked} playable={view.phase === "lastcall" ? undefined : mine.hand} onTap={tap} size="min(6rem, 25vw)" />
          <Why why={why}>{hint(view, mine, picked.length, picked.filter((c) => !mine.real.includes(c)).length)}</Why>
        </div>
      )}
      {/* The buttons have their place before they come. Otherwise the cards would jump up, and "Lie!" would land under a thumb. */}
      {!mine.canPlay && <div className="trap-later" aria-hidden />}
    </PhoneScreen>
  );
}

/** Whose turn it is, or what is being asked. */
function Head({ view, table, me }: { view: View; table: TableView; me: string }) {
  const { top, turn, next, ranks, phase } = view;
  const mine = turn === me;
  const name = turn ? table.who(turn).name : "";
  if (phase === "deal") return <Turn mine={false} title={`We're collecting ${ranks}`} sub={mine ? "You go first." : `${name} goes first.`} />;
  if (phase === "lastcall") return <Turn mine={false} title={mine ? "Only you still have cards" : `Only ${name} still has cards`} sub={`So ${mine ? "you" : "they"} call ${top!.who === me ? "you" : table.who(top!.who).name}. Look up!`} />;
  if (mine) return top ? <Turn mine title="Do you believe it?" /> : <Turn mine title="You go first" sub={`Put cards down and say they're ${ranks}. They don't have to be.`} />;
  if (top?.who === me) return <Turn mine={false} title={`Does ${name} believe you?`} sub="Keep a straight face." />;
  if (view.seats[me].empty) return <Turn mine={false} title="You're out of cards" sub={`Sit back. It's between the others now.`} />;
  return <Turn mine={false} title={`${name} is thinking`} sub={next === me ? "You're next." : undefined} />;
}

/** The play that can be called: somebody's word for it, or your own cards if it is yours. */
function OnTheTable({ view, table, me }: { view: View; table: TableView; me: string }) {
  const { top } = view;
  const mine = view.mine!;
  if (!top) {
    return (
      <div className="trap-claim">
        <p className="trap-rank">{cap(view.ranks)}</p>
        <p className="text-mute text-[1rem] font-semibold">
          {view.possible} in the pack, counting the jokers. You have {mine.real.length || "none"}.
        </p>
      </div>
    );
  }
  const own = top.who === me ? mine.down.slice(-top.count) : null;
  const honest = own?.every((c) => passesFor(c, view));
  return (
    <div className="trap-claim">
      <span className="trap-pile">{own ? own.map((c) => <CardFace key={c} card={c} />) : Array.from({ length: top.count }, (_, i) => <CardBack key={i} />)}</span>
      <p className="text-[1.2rem] leading-tight font-extrabold">
        {own ? "You" : table.who(top.who).name} said <span className="whitespace-nowrap">{top.claim}</span>
      </p>
      <p className={cx("text-mute text-[1rem] leading-snug font-semibold", !own && view.claimed > view.possible && "text-coral")}>
        {own ? (honest ? "And it's the truth." : "And it's a lie.") : counting(view, mine)}
      </p>
    </div>
  );
}

const passesFor = (card: string, view: View): boolean => card[0] === "X" || card[0] === view.rank;

/** What a sharp player would count: everybody's claims so far, and how many of the real ones have been in your own hand. */
function counting({ claimed, possible }: View, mine: Mine): string {
  if (claimed > possible) return `That makes ${claimed} claimed, and there are only ${possible}. Somebody's lying!`;
  return `That makes ${claimed} claimed out of ${possible}. You've had ${possible - mine.elsewhere || "none"}.`;
}

/** One line under the cards: what you hold, or what you are about to do. */
function hint(view: View, mine: Mine, picked: number, lies: number): ReactNode {
  if (!mine.canPlay) return picked ? "Ready for your turn." : undefined;
  if (picked) {
    const word = lies ? "That's a lie" : "That's the truth";
    // Only one other player has cards left, and nobody after them to pass the question on to.
    if (picked === mine.hand.length && mine.lastCardsGetCalled) return `${word}, and it will be called${lies ? "!" : "."}`;
    return lies ? `${word}. Keep a straight face.` : `${word}.`;
  }
  const real = mine.real.length;
  if (!real) return `None of these are ${view.ranks}, so you'd be lying.`;
  if (real === mine.hand.length) return real === 1 ? `This one counts as ${single(view)}.` : `These all count as ${view.ranks}.`;
  return real === 1 ? `Only the last one counts as ${single(view)}.` : `The last ${["", "", "two", "three", "four"][real]} count as ${view.ranks}.`;
}

/** You, on your own trapdoor, small. Always there. */
function Perch({ avatar, odds, mood }: { avatar: number; odds: number; mood: Mood }) {
  return (
    <figure className="trap-perch" data-thin={odds < 3 ? "" : undefined}>
      <span style={{ "--step": lastBoard(odds) } as CSSProperties}>
        <Character index={avatar} mood={mood} still />
      </span>
      <Trapdoor left={odds} />
      <figcaption>
        <b>1 in {odds}</b> to fall
      </figcaption>
    </figure>
  );
}

/* ------------------------------------------------------------------ */
/* When the cards are over                                             */
/* ------------------------------------------------------------------ */

/** A big line, a small one, and you on your trapdoor. */
function Scene({ title, sub, tone, mood = "idle", view, me, children }: Pick<Props, "view" | "me"> & { title: ReactNode; sub: ReactNode; tone?: "mint" | "coral"; mood?: Mood; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-evenly text-center" role="status">
      <div className="flex flex-col items-center gap-3">
        <h1 className={cx("font-display text-[2.6rem] leading-none font-extrabold text-balance", tone === "mint" && "text-mint", tone === "coral" && "text-coral")}>{title}</h1>
        <p className="text-[1.2rem] leading-snug font-semibold text-balance">{sub}</p>
      </div>
      {children}
      <div className="trap-perch-big">
        <Perch avatar={me.avatar} odds={view.seats[me.id].odds} mood={mood} />
      </div>
    </div>
  );
}

function Verdict(props: Props) {
  const { view, table, me } = props;
  const { caller, accused, lie, winner, loser, cards, points } = view.call!;
  const told = useBeat(table.step, turning(cards.length));
  if (!told) {
    const title = me.id === caller ? "Lie!" : me.id === accused ? "You've been called" : `${table.who(caller).name} says it's a lie`;
    return <Scene {...props} title={title} sub="Look up. The cards are turning over." mood={me.id === caller ? "point" : me.id === accused ? "deadpan" : "think"} />;
  }
  const shown = (
    <span className="trap-pile text-[3.6rem]">
      {cards.map(({ card, real }) => (
        <CardFace key={card} card={card} ring={real ? "var(--color-mint)" : "var(--color-coral)"} />
      ))}
    </span>
  );
  if (me.id === winner) {
    return (
      <Scene {...props} tone="mint" mood="win" title={me.id === caller ? "You were right!" : "You told the truth!"} sub={<b className="text-gold text-[1.7rem]">{change(points)} points</b>}>
        {shown}
      </Scene>
    );
  }
  if (me.id === loser) {
    return (
      <Scene {...props} tone="coral" mood="shock" title={me.id === accused ? "Caught!" : cards.length > 1 ? "They were real" : "It was real"} sub="Now you have to step on the trapdoor.">
        {shown}
      </Scene>
    );
  }
  return (
    <Scene {...props} title={lie ? "It was a lie" : "It was true"} sub={`${table.who(loser).name} has to step on the trapdoor.`} mood="happy">
      {shown}
    </Scene>
  );
}

function TheirWalk(props: Props) {
  const { view, table } = props;
  const { who, odds, outcome } = view.walk!;
  const { name } = table.who(who);
  const next = view.round < view.rounds ? "New cards are coming." : "That was the last round.";
  if (outcome === "held") return <Scene {...props} title="It holds" sub={`${name} is safe. ${next}`} mood="happy" />;
  if (outcome === "fell") return <Scene {...props} title={`Down goes ${name}!`} sub={next} mood="shock" />;
  return <Scene {...props} title={`${name} is on the trapdoor`} sub={`${odds === 1 ? "Only the rotten board is left." : `The chance of falling is 1 in ${odds}.`} Look up!`} mood="think" />;
}

/** Browsers refuse to shake a phone that nobody has touched yet, and complain about it. */
export function rattle(pattern: number[]): void {
  if ((navigator as { userActivation?: UserActivation }).userActivation?.hasBeenActive ?? true) buzz(pattern);
}

/** The whole phone is the trapdoor now, and you are on it. */
function MyWalk({ view, table, me }: Props) {
  const { odds, outcome, points } = view.walk!;
  const fell = outcome === "fell";
  const left = view.seats[me.id].odds;
  const last = view.round >= view.rounds;
  useEffect(() => {
    // Two creaks under your feet, along with the ones on the TV. Then the fall, if it comes to that.
    if (!outcome) rattle([0, 950, 30, 600, 60]);
    if (outcome === "fell") rattle([60, 60, 260]);
  }, [outcome]);
  return (
    <div className="trap-mine" data-outcome={outcome ?? "wait"} data-calm={table.calm ? "" : undefined} data-testid="on-the-trapdoor">
      <div className="trap-floor" aria-hidden />
      <div className="trap-shaft" aria-hidden />
      <Trapdoor left={odds} going={outcome === "held"} open={fell} className="trap-doors" />
      <div className="trap-hero" style={{ "--step": lastBoard(outcome === "held" ? left : odds) } as CSSProperties}>
        {fell ? <Faller index={me.avatar} /> : <Character index={me.avatar} mood={outcome ? "happy" : "shock"} />}
      </div>
      <div key={outcome} className="trap-words" data-tone={outcome ? (fell ? "coral" : "mint") : undefined} data-risk={odds < 3 ? "" : undefined} role="status">
        <p>{!outcome ? "You're on the trapdoor" : fell ? "Down you go!" : "It holds!"}</p>
        <strong>
          {outcome ? (
            change(points!)
          ) : (
            <>
              1 <small>in</small> {odds}
            </>
          )}
        </strong>
        <p>{!outcome ? (odds === 1 ? "Only the rotten board is left" : "Hold your breath") : last ? "That was the last round" : fell ? "You get six new boards" : left === 1 ? "Only the rotten board is left now" : `Next time it's 1 in ${left}`}</p>
      </div>
    </div>
  );
}
