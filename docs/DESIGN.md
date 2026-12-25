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

**Trust Issues** keeps the strongest piece of several of them and ties them together with one question asked many ways: *who do you believe?* The fact, the room, a person, your own nerve, or the player who is acting a bit too relaxed.

After the first real game night the show grew from four games to eight. The brief for the new ones was variety: each had to feel like a different genre, last about ninety seconds, and pay into the same leaderboard.

| New game | Genre | The feeling it adds |
| --- | --- | --- |
| Wrong Memo | Social deduction | Everyone talking at once |
| Straight Face | Comedy, then a poker face | The joke is only half of it |
| One More Door | Push your luck | Shouting at the person who stayed |
| Sort Yourself Out | Speed | Thirty seconds of panic, no talking |

The second game night asked for more like One More Door, the one that felt least like anything they had played. What made it work was not the vault. It was a decision everyone makes at once, where the danger comes from the other people on the couch. The next three were built on that:

| New game | Genre | The feeling it adds |
| --- | --- | --- |
| Hot Goods | Hot potato with a bribe | Holding on one second too long |
| Hide and Sneak | Hide and seek, by bluff | "You're in the fridge. I know you're in the fridge." |
| White Lie Elephant | A gift swap run by liars | Buying it because of who sold it |

The show then had eleven good games and a weak evening around them. The last game was one more Fib with bigger numbers, the ending was a list, the phones said "Eyes on the TV" for most of the night, and nothing that happened at nine o'clock mattered at ten. What came next was therefore not a twelfth game to pick from but the things that hold a night together: a closing act made out of the night itself, twists for regulars, an ending worth staying for, and phones that keep you company.

## 3. Principles

1. **One idea per game, one decision per screen.** A phone never asks two things at once. A game is over in about ninety seconds.
2. **Eyes up.** A phone is busy for 15 to 60 seconds and then tells you to look at the TV. Every reveal happens on the TV.
3. **Knowledge is one of many ways to score.** Writing a good lie, a good joke, reading the room, betting on the right person and leaving a vault in time score as much as knowing the answer. A player who knows nothing but knows the family can win.
4. **Silence is never a strategy.** Not answering scores nothing in every round, and the server decides what counts as answering.
5. **The room writes the rankings.** Read the Room has no survey data. The "top answer" is whatever the people on the couch said tonight.
6. **Nobody is special-cased.** There is no code path that looks at a player's name. The Prophecy lets the room doom someone for laughs, and the scoring cannot see it.
7. **Late points are worth more, and not too much more.** Acts are worth one, two and three times the points, and the very last game four. A leader can be caught, and a lead still means something (see the balance numbers below).
8. **The show runs itself.** Nobody should have to sit by the laptop. The host's keys are for speeding up, holding a laugh and rescuing, not for turning pages.

## 4. The games

**Fib.** A true fact with a blank. Everyone writes a lie in 60 seconds, then picks what they think is true, then hands a heart to the lie they liked best. Find the truth: 500. Each player your lie fools: 250. Each heart: 50. Typing the real answer is refused. Identical lies are merged and their authors share the catch. Anyone who is stuck can borrow a house lie, which pays half: enough to stay in the game, and never better than thinking of one. If the room is small or someone writes nothing, the game adds house lies from the question's decoys so that the truth always has company. Hearts are the humour award. They are worth little on purpose: enough to nudge a close game and to earn the Crowd Favorite honour at the end, and too little to turn the round into a popularity contest.

**The Rat.** With four or more players, one Fib in a show may secretly show one player the real answer. A picked list with more than five Fibs can have a second Rat, and so on for every five. It is never the first of several, so that the room knows the rules before they are broken. A short show has only the Final Fib, and there the Rat can turn up in that one. One show in five has none. Their phone tells them to act natural. After the reveal an alarm goes off and the room votes on who it was. Correct accusers get 200. A Rat accused by fewer than half the room escapes with 500, provided they wrote a lie to hide behind. The Rat's own pick is a cover story and scores nothing, so knowing the answer is worth nothing unless they can hide it. This is the surprise mechanic: nobody knows whether tonight's game has a Rat until the siren.

**Read the Room.** Answer honestly, then predict. Three shapes: a poll, a "who here would…" vote about the players themselves, and a 1 to 10 rating where you predict the average. Your prediction is scored against everyone else's answers and never your own, so voting for your own prediction does nothing. Top answer 400, runner-up 150. Ratings pay 400, 300 or 150 for landing within 0.5, 1 or 2 of the room's average.

**Trust Fall.** The TV shows only a category. In 15 seconds, bet on whose brain you trust for it. You may bet on yourself. Then the question appears and everyone answers. A right answer is 400. If the brain you backed is right, 200 more. Being backed pays 50 per backer (up to four) if you deliver. This is the round for people who "don't know anything": knowing that Dad knows every capital city is a skill, and it pays.

**The Dilemma.** One secret choice each, revealed together. Three variants, one per game:

- *The Pot.* Share or snatch. All share: 300 each. A few snatch: they get 700 and sharers 100. Too many snatch and the pot collapses: snatchers lose 200, sharers get 400.
- *Lone Wolf.* Pick a number. You score 100 times your number only if nobody else picked it, plus 300 for the highest lone number.
- *Pickpocket.* Stay home for a safe 100 or pick a pocket. A lone thief takes 300 from the victim. Two thieves on one victim are caught: each loses 150 and the victim gets 200.

**Wrong Memo.** Everyone answers the same question in a few words, except one player whose phone shows a slightly different one. Nobody is told who, the odd one out included. The TV then shows the common question and every answer, with names, and the room has 45 seconds to argue and accuse. Spotting them pays 400. The odd one out earns up to 500 by the share of the room that accused somebody else, so realising it was you and bluffing is worth as much as detecting it. An odd one out who writes nothing earns nothing.

**Straight Face.** Finish a setup with the funniest answer you can. The room votes without names: 150 a vote, and 200 more for the winner. Then, before the winner is unmasked, everyone gets 20 seconds to look round the room and work out who wrote it. A right guess pays 200, and the author gets 50 for each person they fooled. That second half is why this is not a plain joke contest: people who aren't funny can still win it by watching faces. Anyone who refuses to vote is not paid for their own joke, so holding back a vote never helps.

**One More Door.** The whole room is in a vault with five doors and 100 points each in the bag. Before each door everyone secretly chooses to run with the bag or stay for more. The chance of an alarm grows with every door *and with the number of people who stay*, and the TV shows the current risk in plain numbers. An alarm empties the bag of everyone still inside. Because the crowd is the danger, the question is not only "is it worth it" but "who else is about to crack". Someone left alone faces a much smaller risk, which makes for good television.

**Sort Yourself Out.** Two piles, sixteen things, 32 seconds. Phones send progress in batches, which moves the race on the TV. Right 40, wrong minus 40, never below zero, so hammering one side averages out to nothing. Afterwards the TV shows the things that fooled the most people. It is the only game with no secrets in it and it moves the fewest points, on purpose: it is there for the change of pulse.

**Hot Goods.** One parcel, thrown from phone to phone. Holding it pays by the second, and the pay climbs the longer the fuse has burned, so the most tempting moment is always the most dangerous one. It goes off after a secret time between 11 and 32 seconds. Whoever holds it then loses everything that parcel paid them and 150 more. It can't be thrown straight back, so every throw picks a new victim. There are two parcels, and each starts with whoever has earned the least from them so far. The pay is scaled by the number of players, because in a big room each person holds it for less time. The fuse is the one clock nobody may see: phones and TV are told that there is a fuse, never how long it is, and nobody can add time to it.

**Hide and Sneak.** Six places. Everyone picks one in secret and then picks what to tell the room, which may be the truth. The claims go up with names on, and everyone chooses one place to search. The two or three most searched places are opened. Finding people pays 150 each, up to three. Never being found pays 250, and 250 more if you had said exactly where you were. Each person who searched where you *said* you were, when you weren't, pays 75. So a lie is steady money and the truth is a dare.

**White Lie Elephant.** Everyone gets a box, and only its owner can look inside. You write one line about it and then take somebody else's. Treasure is worth 300 and junk costs 150. The seller of junk gets 150 for each person who fell for it. If nobody takes your treasure you keep it, so talking down something good is as useful as talking up something bad. Your own box only pays you if you took somebody else's, so sitting it out earns nothing. Several people can take the same box. Every phone offers three ready-made lines that would fit treasure and junk alike, so nobody is stuck for words.

**The Prophecy.** Before the first question everyone predicts who will finish last. The most-named player wears a "doomed" badge. At the end the TV says whether the prophecy came true. It never touches a score.

**The Lie Detector** closes the show. One at a time, everybody sits in the chair and the TV says something about them. Their own phone tells them whether it is true. They swear TRUE or LIE and defend it out loud, and everyone else calls it. Call it right and the points are yours. Call it wrong and the chair takes them, provided the chair swore to something, so a phone that sleeps earns nothing here either. In a room bigger than four the price of all those wrong calls is shared out, so that sitting in the chair is worth about as much as calling well.

What makes it a finale is where the statements come from. During the show the game writes down things a player did that the whole room has seen ("Maya came up with the lie *a moist trout*"), and in the lobby each phone asks its owner up to three quick questions about themselves ("Have you ever been on TV?"). Both come back here, half of them bent out of shape. A player the show knows too little about gets a strange fact to sell instead. About half of all statements are true, but never so exactly half that the last ones can be worked out.

With up to four players everyone sits twice, first for what they told their phone and then for what the room saw, and the second lap counts double. With five or more everyone sits once and the last two count double. The chair goes round from first place to last, so the last word belongs to the one who needs it most. For the last two statements the scoreboard goes dark. The stakes rise with the length of the show, because a longer show has more to catch up on.

The host can switch it off. The last game is then a Fib at one step more than the act it is in, the way it used to be: four times the points in a full show, three in a short one, five in a long one.

**The ending.** After the last answer nobody is told the scores: they go into an envelope. Then comes the line of the night (the lie, joke or sales pitch that did best, with its author), up to three things people did to each other all evening ("Rob fooled Maya five times"), and up to three honours such as Silver Tongue, Mind Reader or Human Polygraph. Then the envelope is opened from last place up to first. Every phone finishes on a report card of its own: place, victim, nemesis, best line. Shows won are counted for as long as the room is open, so the second show has a champion to dethrone.

**Twists.** From the second time a game comes round, a round may have a rule of its own, announced on the title card and kept on screen: Golden Round (everything counts double), Underdog Bonus (whoever is last earns double), No Egos (nobody bets on themselves in Trust Fall), Three Words (Straight Face), Nervous Vault (double loot, jumpy alarm), Short Fuses (three parcels), Switcheroo (the two piles swap sides halfway) and Clean Slate (there may be no wrong memo at all, and you can accuse nobody). They only ever change a game that everyone in the room has already played tonight, never the last one, and never twice in a show. They are for the people who know the show by heart. The host can switch them off.

**Last call.** Four people waiting for a fifth was the slowest moment of the show. When one person is still thinking, or only phones that have gone to sleep are missing, the clock drops to a few seconds and the TV says who the room is waiting for.

**Reactions.** Six buttons under every moment that asks nothing of a phone. They pop up on the TV next to whoever sent them, at most three in three seconds per phone. They never touch a score.

**The time of year.** Packs can belong to a season. From 1 to 28 December, over New Year and in the second half of October, about half of the questions come from there, as long as there are new ones. The host can switch that off too.

**The running order** is drawn fresh for every show from the games that are switched on. Every game gets a turn before any comes round again, the same game never runs twice in a row, the first is quick to grasp, and the Dilemma and the vault wait for act two, when there is something to lose. The one exception is a show with room for a single game before the finale, which is a short one at three or more rounds in a row. There any game may open, or most of them would never get a turn.

**Rounds in a row.** The first round of a new game is often spent finding out how it works, so the host can have every game played up to five times before the next one. A show is made of blocks for this: one game, played once or several times. A mix is then drawn with fewer blocks rather than made longer, because the length was the host's other choice. It keeps at least two blocks, so a short show does grow at four or five in a row, to 8 and 10 rounds. Acts are cut between blocks, never inside one. The second round gets a short title card and a line of its own from Polly. A second go at the Dilemma is the same Dilemma again, now that everyone has seen what the others do. Read the Room keeps changing its kind of question.

**A picked list.** The host can also put a number on each game. The list is laid out from the back, one game at a time, drawing from what is left as if from a bag, and only from games that still leave a way to spread out the rest. So ten Fibs and five Hot Goods never come as ten and then five: every Hot Goods goes between two Fibs, and no more than two Fibs touch. With rounds in a row the same goes for blocks, and if two of the same game have to touch, the shorter one is one of them. The number of acts follows from the number of rounds: one up to 4, two up to 9, three up to 21 and four beyond that. There is at most one Rat for up to five Fibs, two for up to ten, and so on.

**Two ages.** "5 and up" and "15 and up" are two separate shelves of questions, not a filter over one: what makes a good lie for a fifteen-year-old is unreadable at six. Choosing 5 and up also changes what usually needs changing: a short show, clocks half as long again, no vote on who will come last, and three games out of the hat. Wrong Memo and Straight Face hang on typing something clever, and the Dilemma is about robbing each other. All of it can be put back with one tap. Whatever the host has set by hand stays put when the ages change, there and back again. Polly keeps her temper with children: the lines that insult the room have a gentler version in `host.json`. In Hide and Sneak the fridge makes way for the sofa, because a fridge is no place to give a six-year-old ideas about.

**How-tos.** The first time a game comes up for somebody, its title card turns into a three-panel comic strip, acted out by the characters of the people in the room. Polly reads it out. Phones remember which games they have been shown, so a room of regulars gets the short card, and a newcomer brings the strip back for one night. It ends when everyone it is for has tapped "Got it". Anyone can opt out in the lobby or during the opening, and the host can turn it off for the room. The points in the strips come from the same constants as the scoring, so the two cannot drift apart.

**No repeats.** The first version remembered played questions in the TV's browser, which forgets them on another laptop, at another address or in a private window. That is how a question came back on the second night. Now the server marks each question as played at the moment it goes on screen, and a new show picks from what has never been played, then from what was played longest ago. If that list can't be read the show still starts, with what the room itself remembers.

## 5. Pace

Until the first game night every reveal waited for the host to press Space. That was wrong for a party: somebody was always stuck at the laptop. Now every moment has a clock of its own.

- `src/game/pacing.ts` holds the length of each moment, and `src/components/timing.ts` what happens when inside it: the drum roll, the stamp, the points. The scenes on the TV, the sounds, Polly and the phones all read the same numbers, and a phone always waits until the TV has shown it. Reveals get longer with the amount of text on screen, at about 16 characters a second, and are never shorter than their own animation. A how-to stays for as long as Polly needs to read it, and a title card without one for 7 seconds, or 5 when the same game goes round again.
- The clock is part of the room's state on the server, like every other clock. The TV draws it as a ring around the Next button.
- Only the TV can turn the page. If the laptop sleeps or drops off the network, the show waits, and a moment nobody saw is shown again.
- Space jumps ahead, P holds, and T adds time to the answers. The host can turn hands-free off in the lobby or in the middle of a show.

`npm run length` plays whole shows on these clocks:

| Players | Short show | Full show | Long show |
| --- | --- | --- | --- |
| 3 | 10 to 13 min | 19 to 25 min | 33 to 43 min |
| 5 | 10 to 12 min | 20 to 25 min | 34 to 43 min |
| 8 | 11 to 14 min | 22 to 27 min | 37 to 46 min |

The low end is a room that answers in 40% of the time allowed. These include every how-to, so a room of regulars is a little quicker. Relaxed clocks add half as much again. The minutes in the lobby come from the same measurements, game by game (`ROUND_SECONDS` in `src/game/settings.ts`).

## 6. Scoring fairness

Ties are broken by players fooled, then by correct reads and answers. If two players are still level they share the place, and a shared first place is a shared win.

`npm run balance` plays thousands of shows between bots and prints the numbers. With 700 full shows per line and five players, a fair share is 20% and the numbers wobble by about 1.5 points:

| Question | Result |
| --- | --- |
| Does seat order matter? | No. Five random bots win 19% to 20% each, eight win 11% to 14%. |
| Can you win by not playing? | No. A bot that never answers scores exactly nothing, in every show. |
| Can you win without writing lies? | Yes, but less often: 15%. It was 6% before the closing act. |
| Does always betting on yourself pay? | No. 20%. |
| Does always backstabbing pay? | No. 20%. |
| Does never letting go of the parcel pay? | No. 15%. Throwing it on at once wins 18%. |
| Is it better to lie about your hiding place? | Hardly matters. Always telling the truth wins 21%, always lying 20%. |
| Does always staying in the vault pay? | A little: 26%, and there is an alarm to sit through for it. Always running at the first door wins 16%. |
| Does hammering one side of the sorting race pay? | No. 20%. Getting 85% of it right does: 25%. |
| Does skill pay? | Yes. A bot that spots the truth in Fib 60% of the time wins 26%. An all-round skilled bot wins 32% in a full show and 41% in a long one. It gets nothing extra for reading faces in The Lie Detector, because a bot has none to read. |
| Is it over before the last game? | No. The leader going into it wins 49% to 62% of the time when everyone is evenly matched, 72% in a short show with three. The winner comes from the bottom half of the table in 13% to 28% of shows with three to five players, and in about 10% with eight to ten. |
| How often is first place shared? | In about 1% of shows at most. |

What The Lie Detector pays was set by that second-to-last line. It moves a little under half of all points in a full show, which sounds like a lot and has to be: it pays everybody, a call at a time, so most of what it hands out cancels out. With smaller stakes the leader held on 70% of the time, which is the number that made the old finale count four times.

In a full show Fib moves about 12% of all points, Hide and Sneak and One More Door 7% each, Straight Face 6%, the Dilemma and White Lie Elephant 5%, Hot Goods 4%, Trust Fall, Wrong Memo and Read the Room 3%, and Sort Yourself Out 1%.

Latecomers start level with whoever is in last place. That is deliberately generous: a cousin who arrives at the fourth game should have a reason to play.

## 7. Characters, animation and sound

**The cast** (`src/components/cast/`) is drawn in SVG by the code, with no image files. Every player picks one of 32 suspects: Big Dill, Stool Pigeon, Loan Shark, Miss Fortune and so on. No two players can have the same one, and a phone offers last time's again. Each has the same set of moods (happy, win, sad, shock, sly, asleep, think, point, wave, deadpan), so any scene can ask any character to act. They stay sharp on any TV, weigh a few kilobytes and can wear things, such as the winner's crown. The Rat is a drawing of its own in a trench coat, so a player is never confused with it.

**Polly Graph** is the host: a lie detector whose needle swings between lie and truth. She reacts to what is on screen, and her lines come from `content/audio/host.json`.

**Her voice is recorded, not generated live.** `scripts/audio.ts` runs before every build. It works out everything that could ever be said (`src/audio/jobs.ts`), names each clip by a hash of the exact request, reuses what the last build or the live site already has, and records the rest with ElevenLabs. The key exists only in the build. A missing key or a failed clip never breaks a build: the game falls back to captions and simple sounds made in the browser. A test plays whole shows and checks that every line spoken is on the recording list.

Two consequences shape the writing. She cannot say the names people type, so she uses the characters' names, which turned out funnier. And she never reads answers aloud, because the room should do that together.

**Which line plays** is worked out from the view alone, so a refreshed TV says the same thing. Music follows the moment (thinking, tension, heist, race, finale), dips while Polly talks, and changes with a crossfade.

**The sets** (`src/components/host/Sets.tsx`). Every game has a painted backdrop of its own: docks for Hot Goods, a vault for One More Door, a comedy club for Straight Face. They follow three rules, to keep them from turning into noise. Flat shapes in two or three shades of the background, so that text always wins. At most one thing moves, slowly. Nothing in them means anything, so nobody has to look at them. A velvet curtain in the game's own colour closes over each change of set.

**Scores** arrive in the old order and then overtake each other into the new one, because who passed whom is the news.

**The label.** A new room opens with a short "A Data-Roo Game" card, in the shape of a film studio's. Any key skips it. The same lockup sits small on the home page, in the lobby, on the join screen and on the final results. The kangaroo is Data-Roo's own logo.

**Motion** that goes on and on uses transforms and opacity only, one movement to an element, which keeps it smooth on an old laptop. A color, a width or a new glide with every tick of the clock draws the whole page again, 60 times a second. With calm animations or the device's reduced-motion setting on, characters hold their pose and scenes fade.

## 8. Architecture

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

**Thumbs and bad Wi-Fi.** A new screen on a phone ignores taps for its first half second, so a tap meant for the question before never answers this one. An answer that can't be delivered is tried again for up to 20 seconds, as long as its question is still open, and the phone says so if it was lost.

**Clocks.** Deadlines are server times. Phones measure their offset from the server and count down against that. When a deadline passes, whichever screen notices first sends a "time's up" that the server checks against its own clock.

**Cleanup.** Rooms expire four hours after the last move. A Vercel cron job deletes expired rooms (their presence rows go with them) and stale rate-limit counters twice a day. Those calls are also what keeps a free Supabase project from being paused for inactivity.

## 9. Security model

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

## 10. Accessibility

- TV type scales with the size of the screen so that it reads from a couch, on a dark background with high-contrast text. Colour is never the only signal: right answers also get a tick.
- Phones use large touch targets, respect the notch and home bar, and keep the screen awake during a game where the browser allows it.
- Every sound has a visual twin, and Polly's lines appear as captions. M mutes the TV, and the voice and the music can be switched off separately. The game is fully playable in silence.
- Animations shrink to simple fades when the device asks for reduced motion, or when the host chooses "calm animations" in the menu.
- The host needs only a keyboard, and once the show is running not even that: Space for next, plus single keys for pause, more time, skip, mute and full screen. Focus is always visible.
- The phone exposes its countdown and status lines to screen readers. This has not been tried with a real screen reader yet.
- Relaxed clocks add half as much time again to every timer, reveals included, for groups with young children or grandparents.

## 11. Deliberately left out

- **Pings sent from inside Postgres** (`realtime.send`) would make a save and its ping one atomic step. When this was tried on the fresh project it wrote nothing at all until the Realtime service had been started by something else, so the game uses the documented HTTP broadcast and treats pings as best-effort, with polling behind them.
- **Typed-answer trivia.** Judging free text ("the Beatles" against "beatles") is where arguments start. Trust Fall is multiple choice, Fib only ever compares a typed lie with the truth in order to refuse it, and Wrong Memo and Straight Face leave the judging to the room.
- **Audience voting.** It would make the scoring harder to explain. Extra people watch along on their phones and can send reactions.
- **A standing catch-up bonus for whoever is behind.** The multipliers and the closing act already keep the end meaningful, and a bonus is hard to justify to whoever is in second place. Underdog Bonus is a twist for one round, announced in advance.
- **Live AI.** No voice, question or joke is generated while people play. It would be slower, cost money per game and fail when the internet does.
- **A profanity filter.** See the security table.
- **Accounts, history and leaderboards.** A room is forgotten four hours after its last move.
