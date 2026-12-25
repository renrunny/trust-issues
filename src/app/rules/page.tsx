import type { Metadata } from "next";
import Link from "next/link";
import { DETECTOR, DOORS, EXTEND_SECONDS, HIDE, HOT, MAX_PLAYERS, MIN_PLAYERS, MIN_PLAYERS_FOR_RAT, POINTS, SORT_COUNT } from "@/game/constants";
import { TWISTS } from "@/game/twists";
import type { RoundKind } from "@/game/types";
import { Polly } from "@/components/cast/Polly";
import { Rat } from "@/components/cast/Rat";
import { RooLockup } from "@/components/brand/DataRoo";
import { GameBadge, GAMES } from "@/components/games";
import { HowtoStrip, type GameKey } from "@/components/howto";
import { fmt, Logo } from "@/components/ui";

export const metadata: Metadata = { title: "How to play" };

const P = POINTS;

function Round({ art, name, pitch, strip, children }: { art: React.ReactNode; name: string; pitch: string; strip?: GameKey; children: React.ReactNode }) {
  return (
    <section className="card flex flex-col gap-3 p-6">
      <h3 className="font-display flex items-center gap-3 text-2xl font-extrabold sm:text-3xl">
        <span aria-hidden className="shrink-0">
          {art}
        </span>
        {name}
      </h3>
      <p className="text-xl">{pitch}</p>
      {strip && <HowtoStrip game={strip} tone={GAMES[strip.split(":")[0] as RoundKind].tone} className="howto-page" />}
      <ul className="text-mute flex list-disc flex-col gap-1 pl-6 text-lg">{children}</ul>
    </section>
  );
}

const badge = (kind: RoundKind) => <GameBadge kind={kind} style={{ fontSize: "3rem", display: "block" }} />;
const ORDER: RoundKind[] = ["fib", "read", "trust", "dilemma", "memo", "face", "doors", "sort", "hot", "hide", "gift", "detector"];

/** The rule book. Point values are read from the same constants the game uses, so they cannot drift. */
export default function RulesPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-5 py-10">
      <header className="flex flex-col gap-4">
        <Link href="/" aria-label="Home">
          <Logo className="text-4xl sm:text-5xl" />
        </Link>
        <div className="flex items-end justify-between gap-4">
          <h1 className="font-display text-4xl font-extrabold sm:text-5xl">How to play</h1>
          <Polly mood="wave" style={{ fontSize: "6rem", flexShrink: 0 }} />
        </div>
      </header>

      <section className="card flex flex-col gap-3 p-6" style={{ borderColor: "var(--color-gold)" }} aria-labelledby="minute">
        <h2 id="minute" className="font-display text-gold text-2xl font-extrabold">
          The one-minute version
        </h2>
        <p className="text-xl">
          The TV asks the questions. Your phone is your secret controller. Every show is a mix of quick games, all
          feeding one leaderboard, and they all ask the same thing: <strong>who do you believe?</strong>
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {ORDER.map((kind) => (
            <li key={kind} className="flex items-center gap-3 text-lg leading-snug">
              <GameBadge kind={kind} className="shrink-0" style={{ fontSize: "2.6rem" }} />
              <span>
                <strong>{GAMES[kind].name}.</strong> {GAMES[kind].line}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-lg">
          A game that&apos;s new to somebody explains itself on the TV before it starts. Points go up in every act, so the final is worth the most.
          Most points wins. You never need to know trivia to win: fooling people and reading people score just as well.
        </p>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="rounds">
        <h2 id="rounds" className="font-display text-3xl font-extrabold">
          The games
        </h2>

        <Round art={badge("fib")} name="Fib" strip="fib" pitch="Write a lie good enough to fool the room, then find the truth.">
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
          <li>Stuck? Borrow a ready-made lie. It pays half for every person it fools.</li>
        </Round>

        <Round art={<Rat style={{ fontSize: "3rem" }} />} name="The Rat" pitch="Sometimes one player's phone secretly shows the real answer.">
          <li>Only with {MIN_PLAYERS_FOR_RAT} or more players. Usually once a show at most, and some nights not at all, so you can never be sure. A show with more than five Fibs can have more than one.</li>
          <li>The Rat still writes a lie and still &quot;picks&quot; an answer, but that pick is a cover story and scores nothing.</li>
          <li>After the reveal the alarm goes off and everyone accuses someone.</li>
          <li>
            Accuse the right player: <strong className="text-paper">{fmt(P.ratCatch)}</strong>.
          </li>
          <li>
            If fewer than half the votes name the Rat, the Rat escapes with <strong className="text-paper">{fmt(P.ratEscape)}</strong>. A Rat who
            wrote no lie gets nothing.
          </li>
        </Round>

        <Round art={badge("read")} name="Read the Room" strip="read" pitch="Say what you think. Then guess what the room thinks.">
          <li>Three flavors: a poll, a &quot;who here…&quot; vote about the players, and a 1 to 10 rating.</li>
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

        <Round art={badge("trust")} name="Trust Fall" strip="trust" pitch="See the category. Bet on a brain. Then answer.">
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

        <Round art={badge("dilemma")} name="The Dilemma" pitch="One secret choice. Everyone's choices flip at once.">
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

        <Round art={badge("memo")} name="Wrong Memo" strip="memo" pitch="Everyone answers the same question. Except one of you, who has no idea.">
          <li>Write a short answer on your phone, and don&apos;t read your question out.</li>
          <li>All the answers go up with the real question. One of them won&apos;t quite fit. Argue about it, then accuse someone.</li>
          <li>Only now does the odd one out learn it was them, so act natural.</li>
          <li>
            Accuse the right player: <strong className="text-paper">{fmt(P.memoSpot)}</strong>.
          </li>
          <li>
            The odd one out earns up to <strong className="text-paper">{fmt(P.memoBlend)}</strong>, depending on how much of the
            room they fooled.
          </li>
        </Round>

        <Round art={badge("face")} name="Straight Face" strip="face" pitch="Write the funniest answer. Then don't give yourself away.">
          <li>
            Vote for the answer that made you laugh. Each vote pays its writer{" "}
            <strong className="text-paper">{fmt(P.faceVote)}</strong>, and the winner gets{" "}
            <strong className="text-paper">{fmt(P.faceWin)}</strong> more. You can&apos;t vote for your own. If you
            don&apos;t vote, your own answer isn&apos;t paid.
          </li>
          <li>Then everybody studies everybody, and points at whoever wrote the winner.</li>
          <li>
            Guess right: <strong className="text-paper">{fmt(P.faceSpot)}</strong>. The writer gets{" "}
            <strong className="text-paper">{fmt(P.faceHide)}</strong> for each person who guessed wrong, up to {P.faceHideMax}.
          </li>
        </Round>

        <Round art={badge("doors")} name="One More Door" strip="doors" pitch="Grab more loot, or run before the alarm goes.">
          <li>
            Everyone starts with {fmt(DOORS.start)} in the bag. There are {DOORS.loot.length} doors, worth {DOORS.loot.map(fmt).join(", ")}.
          </li>
          <li>Before each door, choose in secret: run with what you have, or stay for one more.</li>
          <li>
            The more of you who stay, the likelier the alarm: {DOORS.crowd[0]}% at the first door if everyone stays, up to{" "}
            {DOORS.crowd[DOORS.crowd.length - 1]}% at the last. Alone, it is far lower.
          </li>
          <li>If the alarm goes off, everyone still inside loses the lot. Not choosing means leaving with nothing.</li>
        </Round>

        <Round art={badge("sort")} name="Sort Yourself Out" strip="sort" pitch="Two piles, not much time, no thinking.">
          <li>
            {SORT_COUNT} things appear on your phone, one at a time. Cheese or dance? Tap a side. The TV shows the race.
          </li>
          <li>
            Each right answer: <strong className="text-paper">{fmt(P.sortRight)}</strong>. Each wrong one takes{" "}
            {fmt(P.sortWrong)} back, so mashing one side gets you nowhere. It can&apos;t go below zero.
          </li>
        </Round>

        <Round art={badge("hot")} name="Hot Goods" strip="hot" pitch="A ticking parcel that pays you to hold it.">
          <li>There are {HOT.fuses.length} parcels, one after the other. Whoever has it earns more with every second they keep it.</li>
          <li>Tap a name to throw it to them. It can&apos;t go straight back to whoever threw it, unless there are only two of you.</li>
          <li>Nobody knows when it goes off, not even the TV.</li>
          <li>
            Holding it at the bang costs you everything that parcel had paid you, and <strong className="text-paper">{fmt(HOT.blast)}</strong> on top.
          </li>
        </Round>

        <Round art={badge("hide")} name="Hide and Sneak" strip="hide" pitch="Pick a hiding place. Then lie about it.">
          <li>There are {HIDE.spots.length} places. Pick one in secret, then pick what you tell the room. It can be true.</li>
          <li>Everybody reads everybody, and chooses where to look. The most suspected places get opened.</li>
          <li>
            Find people where you looked: <strong className="text-paper">{fmt(P.hideFind)}</strong> each, up to {P.hideFindMax}.
          </li>
          <li>
            Never found: <strong className="text-paper">{fmt(P.hideSafe)}</strong>. If you told the truth and still got away with it,{" "}
            <strong className="text-paper">{fmt(P.hideHonest)}</strong> more.
          </li>
          <li>
            Each person your lie sends to the wrong place: <strong className="text-paper">{fmt(P.hideDecoy)}</strong>, up to {P.hideDecoyMax}.
          </li>
        </Round>

        <Round art={badge("gift")} name="White Lie Elephant" strip="gift" pitch="Talk up your junk. Take someone else's treasure.">
          <li>Your phone shows what&apos;s in your box, and whether it&apos;s treasure or junk. Write one line about it. It doesn&apos;t have to be true.</li>
          <li>Then everybody takes somebody else&apos;s box. More than one of you can take the same one.</li>
          <li>
            Take treasure: <strong className="text-paper">{fmt(P.giftGood)}</strong>. Take junk: lose {fmt(P.giftJunk)}.
          </li>
          <li>
            Each person who falls for your junk pays you <strong className="text-paper">{fmt(P.giftSold)}</strong>, up to {P.giftSoldMax}. And if nobody
            takes your treasure, you keep it.
          </li>
          <li>Both of those only count if you took a box yourself.</li>
        </Round>

        <Round art={badge("detector")} name="The Lie Detector" strip="detector" pitch="The last game of the night, and it's about you.">
          <li>
            One at a time, everybody takes the chair. The TV says something about them: what they did tonight, what they told their phone in the lobby, or
            something strange that may or may not be so.
          </li>
          <li>Only the chair&apos;s own phone says whether it is true. They swear that it is, or that it isn&apos;t, and defend it out loud.</li>
          <li>Everybody else makes the call. Get it right and you are paid. Get it wrong and the chair is.</li>
          <li>
            With up to {DETECTOR.twiceUpTo} players everybody sits twice, and the second lap counts double. With more, everybody sits once and the last{" "}
            {DETECTOR.darkFor} count double.
          </li>
          <li>The scoreboard goes dark near the end, and the final scores stay in an envelope until the finale.</li>
          <li>The host can switch it off. The show then ends on one more Fib.</li>
        </Round>

        <Round art={<span className="text-4xl leading-none">🎲</span>} name="Twists" pitch="Now and then a game you already know gets a rule of its own.">
          {Object.entries(TWISTS).map(([key, twist]) => (
            <li key={key}>
              <strong className="text-paper">{twist.name}.</strong> {twist.kinds && <>{twist.kinds.map((k) => GAMES[k].name).join(", ")}: </>}
              {twist.rule}
            </li>
          ))}
          <li>The TV always says so first. They never touch the last game, and the host can switch them off.</li>
        </Round>

        <Round art={<span className="text-4xl leading-none">📜</span>} name="The Prophecy" pitch="Before the show, everyone predicts who will finish last.">
          <li>The player the room picks wears the doomed badge all night.</li>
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
          <li>
            Point values double in act two and triple in act three, and the last game of the night is worth four times as much. A short show has two acts, and
            its last game is worth triple. A long one has four, and its last game is worth five times as much.
          </li>
          <li>The host decides how many rounds of a game you play in a row, or picks the games one by one. The points work the same either way.</li>
          <li>When only one person is still thinking, the clock hurries up and the TV says who everyone is waiting for.</li>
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
          <li>Join late and you play from the next game, starting level with whoever is in last place.</li>
          <li>
            Phone died? Open the join link again and enter the same name to get your seat and score back.
          </li>
          <li>The show moves along by itself. The host can skip ahead, pause, or add {EXTEND_SECONDS} seconds to a clock at any time.</li>
        </ul>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-6 pb-6">
        <Link href="/" className="btn btn-gold">
          Back to the start
        </Link>
        <RooLockup className="text-lg" />
      </footer>
    </main>
  );
}
