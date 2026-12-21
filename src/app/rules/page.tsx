import type { Metadata } from "next";
import Link from "next/link";
import { EXTEND_SECONDS, MAX_PLAYERS, MIN_PLAYERS, MIN_PLAYERS_FOR_RAT, POINTS } from "@/game/constants";
import { fmt, Logo } from "@/components/ui";

export const metadata: Metadata = { title: "How to play" };

const P = POINTS;

function Round({ emoji, name, pitch, children }: { emoji: string; name: string; pitch: string; children: React.ReactNode }) {
  return (
    <section className="card flex flex-col gap-3 p-6">
      <h3 className="font-display text-2xl font-extrabold sm:text-3xl">
        <span aria-hidden className="mr-2">
          {emoji}
        </span>
        {name}
      </h3>
      <p className="text-xl">{pitch}</p>
      <ul className="text-mute flex list-disc flex-col gap-1 pl-6 text-lg">{children}</ul>
    </section>
  );
}

/** The rule book. Point values are read from the same constants the game uses, so they cannot drift. */
export default function RulesPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-5 py-10">
      <header className="flex flex-col gap-4">
        <Link href="/" aria-label="Home">
          <Logo className="text-4xl sm:text-5xl" />
        </Link>
        <h1 className="font-display text-4xl font-extrabold sm:text-5xl">How to play</h1>
      </header>

      <section className="card flex flex-col gap-3 p-6" style={{ borderColor: "var(--color-gold)" }} aria-labelledby="minute">
        <h2 id="minute" className="font-display text-gold text-2xl font-extrabold">
          The one-minute version
        </h2>
        <p className="text-xl">
          The TV asks the questions. Your phone is your secret controller. Every round is a different way of asking the same
          thing: <strong>who do you believe?</strong>
        </p>
        <ol className="flex list-decimal flex-col gap-2 pl-6 text-lg">
          <li>
            <strong>Fib.</strong> A strange true fact with a blank. Everyone invents a fake answer, then tries to spot the
            real one hiding among the fakes.
          </li>
          <li>
            <strong>Read the Room.</strong> Answer honestly, then guess what everyone else said.
          </li>
          <li>
            <strong>Trust Fall.</strong> You only see the category. Bet on whose brain you trust, then everybody answers.
          </li>
          <li>
            <strong>The Dilemma.</strong> One secret choice each. Play nice, or stab.
          </li>
        </ol>
        <p className="text-lg">
          Points double in the second round and triple in the final. Most points wins. You never need to know trivia to
          win: fooling people and reading people score just as well.
        </p>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="rounds">
        <h2 id="rounds" className="font-display text-3xl font-extrabold">
          The rounds
        </h2>

        <Round emoji="🤥" name="Fib" pitch="Write a lie good enough to fool the room, then find the truth.">
          <li>
            Find the real answer: <strong className="text-paper">{fmt(P.fibTruth)}</strong>.
          </li>
          <li>
            Each player who picks your lie: <strong className="text-paper">{fmt(P.fibFool)}</strong>.
          </li>
          <li>
            Each heart your lie gets for being funny: <strong className="text-paper">{fmt(P.fibLike)}</strong>. Everyone
            hands out one heart, and never to themselves.
          </li>
          <li>You can&apos;t enter the real answer as your lie, and you can&apos;t pick or heart your own.</li>
          <li>Wrote the same lie as someone else? You share it, and both get paid.</li>
        </Round>

        <Round emoji="🐀" name="The Rat" pitch="Sometimes one player's phone secretly shows the real answer.">
          <li>Only with {MIN_PLAYERS_FOR_RAT} or more players, at most once a game, and never in the very first Fib.</li>
          <li>The Rat still writes a lie and still &quot;picks&quot; an answer, but that pick is a cover story and scores nothing.</li>
          <li>After the reveal the alarm goes off and everyone accuses someone.</li>
          <li>
            Accuse the right player: <strong className="text-paper">{fmt(P.ratCatch)}</strong>.
          </li>
          <li>
            If fewer than half the votes name the Rat, the Rat escapes with <strong className="text-paper">{fmt(P.ratEscape)}</strong>.
          </li>
        </Round>

        <Round emoji="🔮" name="Read the Room" pitch="Say what you think. Then guess what the room thinks.">
          <li>Three flavours: a poll, a &quot;who here…&quot; vote about the players, and a 1 to 10 rating.</li>
          <li>
            Guess the room&apos;s top answer: <strong className="text-paper">{fmt(P.readTop)}</strong>. Guess the runner-up:{" "}
            <strong className="text-paper">{fmt(P.readNear)}</strong>.
          </li>
          <li>
            Ratings: guess the room&apos;s average within half a point for{" "}
            <strong className="text-paper">{fmt(P.scaleBands[0][1])}</strong>, within one for{" "}
            <strong className="text-paper">{fmt(P.scaleBands[1][1])}</strong>, within two for{" "}
            <strong className="text-paper">{fmt(P.scaleBands[2][1])}</strong>.
          </li>
          <li>
            Your guess is scored against everyone <em>else&apos;s</em> answers, so your own vote can&apos;t help you. Just be
            honest.
          </li>
          <li>The results are this room&apos;s answers. No surveys, no &quot;we asked 100 people&quot;.</li>
        </Round>

        <Round emoji="🧠" name="Trust Fall" pitch="See the category. Bet on a brain. Then answer.">
          <li>You see only the category first, and pick whose answer you&apos;d trust. You may pick yourself.</li>
          <li>Bets go up on the TV for everyone to see, then the question appears.</li>
          <li>
            Answer correctly: <strong className="text-paper">{fmt(P.trustRight)}</strong>.
          </li>
          <li>
            The brain you bet on gets it right: <strong className="text-paper">{fmt(P.trustPaid)}</strong> more. So knowing
            who knows things pays, even if you don&apos;t.
          </li>
          <li>
            Get it right while others bet on you: <strong className="text-paper">{fmt(P.trustCarry)}</strong> per backer, up
            to {P.trustCarryMax}.
          </li>
        </Round>

        <Round emoji="🗡️" name="The Dilemma" pitch="One secret choice. Everyone's choices flip at once.">
          <li>
            <strong className="text-paper">The Pot.</strong> Share or Snatch. All share: {fmt(P.pot.everyoneShares)} each. A
            few snatch: snatchers take {fmt(P.pot.snatch)}, sharers get {fmt(P.pot.sucker)}. Too many snatch: the pot
            collapses, snatchers lose {fmt(Math.abs(P.pot.collapse))} and sharers get {fmt(P.pot.loyal)}. The TV says how
            many is too many.
          </li>
          <li>
            <strong className="text-paper">Lone Wolf.</strong> Pick a number. If nobody else picked it, you score{" "}
            {fmt(P.unique.per)} times that number, and the highest lone number adds {fmt(P.unique.top)}. Match someone and
            you both get nothing.
          </li>
          <li>
            <strong className="text-paper">Pickpocket.</strong> Rob one player or stay home. Stay home: {fmt(P.rob.home)}.
            Rob alone: take {fmt(P.rob.steal)} from them. Two or more rob the same person: the alarm goes off, each robber
            loses {fmt(Math.abs(P.rob.caught))} and the victim gets {fmt(P.rob.alarm)}.
          </li>
        </Round>

        <Round emoji="📜" name="The Prophecy" pitch="Before the game, everyone predicts who will finish last.">
          <li>The player the room picks wears the doomed badge all game.</li>
          <li>It changes nothing about scoring. Nobody is helped or held back.</li>
          <li>At the end the TV announces whether the prophecy came true, or whether the doomed one defied it.</li>
          <li>The host can switch it off in the lobby.</li>
        </Round>
      </section>

      <section className="card flex flex-col gap-3 p-6" aria-labelledby="fine">
        <h2 id="fine" className="font-display text-2xl font-extrabold">
          Fair play
        </h2>
        <ul className="text-mute flex list-disc flex-col gap-1 pl-6 text-lg">
          <li>Every point value is doubled in round two and tripled in the final, so the game is never over early.</li>
          <li>Not answering scores nothing. There is no trick where sitting out beats playing.</li>
          <li>You can never score from your own vote, your own pick or your own heart.</li>
          <li>Scores can&apos;t go below zero.</li>
          <li>
            Ties: the player who fooled more people ranks higher, then the one with more correct reads and answers. Still
            level? You share the place, and the win.
          </li>
          <li>
            {MIN_PLAYERS} to {MAX_PLAYERS} players. Extra people join the audience and watch on their phones.
          </li>
          <li>Join late and you play from the next question, starting level with whoever is in last place.</li>
          <li>
            Phone died? Open the join link again and enter the same name to get your seat and score back.
          </li>
          <li>The host can add {EXTEND_SECONDS} seconds, pause, or skip a slow step at any time.</li>
        </ul>
      </section>

      <footer className="pb-6">
        <Link href="/" className="btn btn-gold">
          Back to the start
        </Link>
      </footer>
    </main>
  );
}
