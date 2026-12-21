# Trust Issues: design notes

Why the game is the way it is, for whoever changes it next.

## 1. The brief, in one line

A phone-and-TV party game for 3 to 10 people who like bluffing, trivia and a little backstabbing, that is kind to people who are bad at trivia, needs no drawing, and can be explained in under a minute.

## 2. Concepts considered

Seven concepts were scored from 1 to 5 on each criterion. For content, 5 means the least original content needed.

| Concept | Laughs | Replay | Phone/TV | Fair | Feasible | Content | Total |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Trust Issues** (mixed rounds, one theme) | 5 | 5 | 5 | 4 | 4 | 3 | **26** |
| Punchline Duel (head-to-head joke votes) | 5 | 4 | 4 | 2 | 5 | 3 | 23 |
| Alibi (improv interrogation) | 5 | 4 | 3 | 2 | 4 | 4 | 22 |
| Hive Mind (type what the herd types) | 3 | 4 | 4 | 4 | 2 | 5 | 22 |
| Auction of Lies (bid on boxes others describe) | 4 | 4 | 2 | 4 | 3 | 4 | 21 |
| Double Agents (teams with secret moles) | 4 | 3 | 4 | 3 | 3 | 3 | 20 |
| Last One Standing (elimination trivia) | 3 | 4 | 4 | 3 | 2 | 2 | 18 |

Why the others lost:

- **Punchline Duel** is the funniest for the two funniest people in the room and a popularity contest for everyone else.
- **Alibi** depends on confident improvisers and has nothing for a phone to do while two people talk.
- **Hive Mind** needs fuzzy matching of free text ("the Beatles" against "beatles"), which is where the arguments would start.
- **Auction of Lies** keeps eyes on phones for too long between reveals.
- **Double Agents** needs even teams, which a family of seven does not have.
- **Last One Standing** eliminates the weakest trivia players first, which is the opposite of the brief.

**Trust Issues** keeps the strongest piece of several of them and ties them together with one question asked five ways: *who do you believe?* The fact, the room, a person, your own nerve, or the player who is acting a bit too relaxed.

## 3. Principles

1. **One idea per round, one decision per screen.** A phone never asks two things at once. A round is over in about two minutes.
2. **Eyes up.** A phone is busy for 15 to 60 seconds and then tells you to look at the TV. Every reveal happens on the TV and waits for the host.
3. **Knowledge is one of four ways to score.** Writing a good lie, reading the room and betting on the right person score as much as knowing the answer. A player who knows nothing but knows the family can win.
4. **Silence is never a strategy.** Not answering scores nothing in every round, and the server decides what counts as answering.
5. **The room writes the rankings.** Read the Room has no survey data. The "top answer" is whatever the people on the couch said tonight.
6. **Nobody is special-cased.** There is no code path that looks at a player's name. The Prophecy lets the room doom someone for laughs, and the scoring cannot see it.
7. **Late points are worth more, and not too much more.** Acts are worth one, two and three times the points. A leader can be caught, and a lead still means something (see the balance numbers below).

## 4. The rounds

**Fib.** A true fact with a blank. Everyone writes a lie in 60 seconds, then picks what they think is true, then hands a heart to the lie they liked best. Find the truth: 500. Each player your lie fools: 250. Each heart: 50. Typing the real answer is refused. Identical lies are merged and their authors share the catch. If the room is small or someone writes nothing, the game adds house lies from the question's decoys so that the truth always has company. Hearts are the humour award. They are worth little on purpose: enough to nudge a close game and to earn the Crowd Favorite honour at the end, and too little to turn the round into a popularity contest.

**The Rat.** With four or more players, at most one Fib per game (never the first, and one game in five has none) secretly shows one player the real answer. Their phone tells them to act natural. After the reveal an alarm goes off and the room votes on who it was. Correct accusers get 200. A Rat accused by fewer than half the room escapes with 500. The Rat's own pick is a cover story and scores nothing, so knowing the answer is worth nothing unless they can hide it. This is the surprise mechanic: nobody knows whether tonight's game has a Rat until the siren.

**Read the Room.** Answer honestly, then predict. Three shapes: a poll, a "who here would…" vote about the players themselves, and a 1 to 10 rating where you predict the average. Your prediction is scored against everyone else's answers and never your own, so voting for your own prediction does nothing. Top answer 400, runner-up 150. Ratings pay 400, 300 or 150 for landing within 0.5, 1 or 2 of the room's average.

**Trust Fall.** The TV shows only a category. In 15 seconds, bet on whose brain you trust for it. You may bet on yourself. Then the question appears and everyone answers. A right answer is 400. If the brain you backed is right, 200 more. Being backed pays 50 per backer (up to four) if you deliver. This is the round for people who "don't know anything": knowing that Dad knows every capital city is a skill, and it pays.

**The Dilemma.** One secret choice each, revealed together. Three variants, one per game:

- *The Pot.* Share or snatch. All share: 300 each. A few snatch: they get 700 and sharers 100. Too many snatch and the pot collapses: snatchers lose 200, sharers get 400.
- *Lone Wolf.* Pick a number. You score 100 times your number only if nobody else picked it, plus 300 for the highest lone number.
- *Pickpocket.* Stay home for a safe 100 or pick a pocket. A lone thief takes 300 from the victim. Two thieves on one victim are caught: each loses 150 and the victim gets 200.

**The Prophecy.** Before the first question everyone predicts who will finish last. The most-named player wears a "doomed" badge. At the end the TV says whether the prophecy came true. It never touches a score.

**The finale.** The last question is a Fib at triple points. Then the standings are read out from last place up to first, followed by honours such as Silver Tongue (most people fooled), Crowd Favorite (most hearts), Mind Reader, Most Trusted and Backstabber.

## 5. Scoring fairness

Ties are broken by players fooled, then by correct reads and answers. If two players are still level they share the place, and a shared first place is a shared win.

`npm run balance` plays thousands of games between bots and prints the numbers. With 700 games per line and the starter content:

| Question | Result |
| --- | --- |
| Does seat order matter? | No. Five random bots each win 19.4% to 20.6% of full games. |
| Can you win by not playing? | No. A bot that never answers wins 0% and averages 156 points against about 3,900. |
| Can you win without writing lies? | Barely. 3.4% against a fair share of 20%. |
| Does always betting on yourself pay? | No. 22.6%, which is no better than chance. |
| Does always backstabbing pay? | No. 18.7%. If everyone does it, everyone scores less. |
| Does skill pay? | Yes. A bot that spots the truth 60% of the time wins 48%. An all-round skilled bot wins 74% to 78%. |
| Is it over before the final question? | No. The leader going into the last question wins 53% to 63% of the time (71% with three players in a short game). The winner comes from the bottom half of the table in 6% to 28% of games, depending on player count. |
| How often is first place shared? | About 2% of games. |

In a full game Fib moves about half of all points, Trust Fall about 23%, Read the Room about 16% and the Dilemma about 10%.

Latecomers start level with whoever is in last place. That is deliberately generous: a cousin who arrives at question four should have a reason to play.

## 6. Architecture

```
 Phones ──HTTPS──▶ Vercel functions ──HTTPS──▶ Supabase Postgres  (one row per room)
   ▲  ▲                   │
   │  └── their own view ◀┘
   │
   └──── "something changed" ping ◀── Supabase Realtime ◀── Vercel function
```

**Why not WebSockets from the server?** Vercel functions are short-lived and there may be many instances, so they can neither hold a socket open nor remember a room. Every request therefore loads the room from Postgres, runs one pure function and saves the result.

**The engine** (`src/game/`) is `reduce(state, actor, action, ctx) → state` with no I/O. Randomness and the clock are passed in, which is why the tests can replay any game exactly.

**Concurrency.** A room row carries a version number. A save only succeeds if the version is the one that was loaded (`ti_room_cas`). When ten phones submit in the same instant, the losers reload and try again on the fresh state. Each action also names the step it was aimed at, so a retry or a late tap is recognised and ignored.

**Privacy.** A client never receives room state. It receives a view built for it by `src/game/view.ts`, which is the only place that decides what a screen may know. The truth, other players' lies, votes and choices are added to a view only once the game has revealed them. The one exception is the Rat's own phone.

**Realtime.** After a successful save the function asks Supabase Realtime to broadcast `{v: version}` on the room's channel. The message carries no game data, so the channel can be public. Screens that hear it fetch their view. Supabase was chosen because one free project gives both the database and the broadcast, with one set of keys.

**When pings fail.** Every screen also polls: every 5 seconds while pings are healthy (which doubles as the presence heartbeat), every 1.5 seconds when the socket is down. If the slow poll twice discovers a change that no ping announced, the screen stops trusting pings and polls fast until one arrives again. The game is fully playable on polling alone; reveals are just a second slower.

**Presence** is a table of last-seen times written by the polling. A player silent for 12 seconds is shown as away on the TV. The round does not wait for them beyond its clock, and the host can press S to skip sooner, so a dead phone never stalls the game for longer than one timer. After 20 seconds of silence the seat can be taken back by name from another phone.

**Clocks.** Deadlines are server times. Phones measure their offset from the server and count down against that. When a deadline passes, whichever screen notices first sends a "time's up" that the server checks against its own clock.

**Cleanup.** Rooms expire four hours after the last move. A Vercel cron job deletes expired rooms (their presence rows go with them) and stale rate-limit counters twice a day. Those calls are also what keeps a free Supabase project from being paused for inactivity.

## 7. Security model

| Threat | Defence |
| --- | --- |
| Reading the answer from the network tab | Views are built per viewer on the server, the host laptop's included: no screen is sent a question, or even its id, before it is on the TV. Tests check views field by field, and the browser test searches real network responses for the answer during a Fib. |
| Listening to the realtime channel | It carries a version number and nothing else. |
| Pressing "Next" from a phone | Host actions need the host token, or the remote that the host hands to a player. |
| Forging a seat | Tokens are 192 random bits, stored only as SHA-256 hashes. |
| Guessing room codes | Four letters from twenty give 160,000 codes. Wrong guesses are limited to 20 per address per ten minutes, and rooms live for hours, not days. |
| Reading the database with the browser key | Row level security is on with no policies, and the functions can be run by the server's key only. |
| Flooding | Database-backed limits on creating rooms, joining and wrong codes. Lighter per-instance limits on views and actions. Request bodies are size-capped and validated. |
| Rude names or lies | Not filtered. This is a game for people who know each other, and the host can remove a player. |

## 8. Accessibility

- TV type scales with the size of the screen so that it reads from a couch, on a dark background with high-contrast text. Colour is never the only signal: right answers also get a tick.
- Phones use large touch targets, respect the notch and home bar, and keep the screen awake during a game where the browser allows it.
- Every sound cue has a visual twin. M mutes the TV. The game is fully playable in silence.
- Animations shrink to simple fades when the device asks for reduced motion, or when the host chooses "calm animations" in the menu.
- The host needs only a keyboard: Space for next, plus single keys for pause, more time, skip, mute and full screen. Focus is always visible.
- The phone exposes its countdown and status lines to screen readers. This has not been tried with a real screen reader yet.
- Relaxed clocks add half as much time again to every timer, for groups with young children or grandparents.

## 9. Deliberately left out

- **Pings sent from inside Postgres** (`realtime.send`) would make a save and its ping one atomic step. When this was tried on the fresh project it wrote nothing at all until the Realtime service had been started by something else, so the game uses the documented HTTP broadcast and treats pings as best-effort, with polling behind them.
- **Typed-answer trivia.** Judging free text ("the Beatles" against "beatles") is where arguments start. Trust Fall is multiple choice, and Fib only ever compares a typed lie with the truth in order to refuse it.
- **Audience voting.** It would make the scoring harder to explain. Extra people watch along on their phones.
- **A catch-up bonus for whoever is behind.** The act multipliers already keep the last question meaningful, and a bonus is hard to justify to whoever is in second place.
- **A profanity filter.** See the security table.
- **Accounts, history and leaderboards.** A room is forgotten four hours after its last move.
