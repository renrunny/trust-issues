# Data-Roo Games

Live at <https://games.data-roo.com>.

One room for the night, and a shelf of games to play in it. A laptop on the TV, everyone's phone as a private controller, no app to install.

*The name is easy to change: it lives in one file, [`src/hub/brand.tsx`](src/hub/brand.tsx).*

## The shelf

1. Open the site on the TV and press **Open a room**. It shows a four-letter code and a QR code.
2. Phones join once. The same people, with the same characters, stay for every game of the evening.
3. Pick a game on the TV, or from the phone of whoever is **in charge** (the first one in, unless you hand it on). Everybody else can hold up the game they'd like next.
4. The game's page shows who sits where, the options, and how to play. Missing a player? The computer can take a seat in games that allow it. More people than seats? They watch, and sit down first next time.
5. Every game pays crowns: three for winning, two for second, one for playing. The scoreboard carries on from game to game.

**Playing as a family (optional).** Someone makes a *house* with a name and a passphrase, once, on the TV. From then on phones join by tapping their own face, and wins add up from one evening to the next. A house is nicknames and drawn characters, nothing else: no email addresses, no photos. The passphrase can be changed, which signs out every other device, and a house can be deleted with everything in it. Without a house everybody is a guest, and nothing is kept.

If a phone falls asleep in the middle of a game, the computer plays its seat until it wakes up. **P** pauses, **S** skips ahead, **T** adds 15 seconds, and the arrow keys with Enter work everything on the TV, so a remote will do.

| Game | Players | Where it lives |
| --- | --- | --- |
| **Trust Issues** | 3 to 10 | `src/game`, and the rest of this page |
| **Fingers Crossed** | 3 to 10 | `src/games/fingers-crossed`. The second big show: promises made out loud, and who kept them. Its host speaks in captions only |
| Everything else on the shelf | See its box | `src/games/<id>` |

To add a game, read [`docs/HUB.md`](docs/HUB.md). It takes one folder and no changes anywhere else.

# Trust Issues

*A Data-Roo Game.*

A game show about lying to people you love. One laptop on the TV, everyone's phone as a private controller, no app.

Three to ten players, from 5 and up or from 15 and up. A full show is about 23 minutes, a short one 12, a long one 42, or pick the games yourself. Each show draws from eleven different games, ends in The Lie Detector, runs itself, has a voice, music and a cast of 32 suspects to play as, and pays into one leaderboard.

## The game in one minute

The TV runs the show. Your phone is your secret controller. Every game is a different way of asking the same thing: who do you believe?

| Game | What you do | What it rewards |
| --- | --- | --- |
| **Fib** | A strange true fact has a blank. Everyone writes a fake answer, then hunts for the real one among the fakes. Hand a heart to the lie you liked best. Stuck? Borrow a lie for half pay. | Clever lies, funny lies, a nose for the truth |
| **Read the Room** | Answer honestly, then guess what the room said. Polls, "who here would…" votes about each other, and 1 to 10 ratings. | Knowing your people |
| **Trust Fall** | You see only the category. Bet on whose brain you trust (your own counts), then everyone answers. | Knowing who knows things |
| **The Dilemma** | One secret choice each: play nice or stab. Three variants: The Pot, Lone Wolf, Pickpocket. | Nerve, and reading the table |
| **Wrong Memo** | Everyone answers the same question, except one player who was sent a different one and doesn't know it. The answers go up, one of them smells wrong, and the arguing starts. | Spotting a misfit, and talking your way out |
| **Straight Face** | Write the funniest answer. The room votes, then tries to work out who wrote the winner by staring at each other. | Jokes, and not smiling at your own |
| **One More Door** | A vault with five doors. Before each one, run with your loot or stay for more. The more people stay, the likelier the alarm, and anyone still inside loses the lot. | Nerve, and guessing who else will crack |
| **Sort Yourself Out** | Two piles, sixteen things, half a minute. Cheese or dance? Tap a side. The TV shows the race. | Quick fingers and a cool head |
| **Hot Goods** | A ticking parcel pays you for every second you hold it, more and more. Tap a name to throw it to them. Nobody knows when it goes off, and whoever has it then loses what it paid them and more. | Greed, timing, and aiming at the right person |
| **Hide and Sneak** | Pick one of six hiding places, then tell the room where you are. It can be a lie. Everybody searches where they think people are, and the most suspected places get opened. | Bluffing, double bluffing, and calling it |
| **White Lie Elephant** | Your phone shows what's in your box, treasure or junk. Write a line to sell it. Then everybody takes somebody else's box. | Sales talk, and hearing what somebody isn't saying |

| **The Lie Detector** | The closing act. Everybody takes the chair, and the TV says something about them: something from tonight, or something they told their own phone in the lobby. They swear it's true or swear it's a lie, and everyone else calls it. | A poker face, and reading everybody else's |

And a few things that can happen on top:

- **The Rat.** Sometimes one player was secretly shown the real answer to a Fib. After the reveal an alarm goes off and the room votes on who it was.
- **The Prophecy.** Before the show, everyone predicts who will finish last. The "doomed" player wears a badge all night. It never touches the scoring.
- **Twists.** Once everybody knows a game, a round of it may come with a rule of its own: a jumpier vault, three-word jokes, double points for whoever is last. They can be switched off.
- **Reactions.** Six buttons on every phone that has nothing better to do. They pop up on the TV.
- **The time of year.** Around Christmas about half of the questions join in, around New Year a few, and at Halloween only the hat.

Points double in the second act and triple in the third, and The Lie Detector is played for more still, with the scores hidden at the end, so it is never over early. The scores then go into an envelope that is opened from last place up. A short show has two acts, a long one four. The full rule book, with every point value, is in the app at `/rules`.

### Scoring at a glance

| Game | Points (before the act multiplier) |
| --- | --- |
| Fib | Find the truth 500. Each player your lie fools 250 (125 for a borrowed lie). Each heart 50. |
| The Rat | Accuse the right player 200. Rat escapes (fewer than half the votes) 500, if they wrote a lie. |
| Read the Room | Guess the top answer 400, the runner-up 150. Ratings: within 0.5 of the room's average 400, within 1 300, within 2 150. |
| Trust Fall | Right answer 400. The brain you backed is right 200 more. 50 per player who backed you, up to 4. |
| The Pot | All share 300 each. A few snatch: snatchers 700, sharers 100. Too many snatch: snatchers lose 200, sharers get 400. |
| Lone Wolf | Pick a number nobody else picks: 100 times the number, plus 300 for the highest lone number. |
| Pickpocket | Stay home 100. Rob alone: take 300. Two robbers on one victim: each loses 150, the victim gets 200. |
| Wrong Memo | Accuse the right player 400. The odd one out earns up to 500, by the share of the room they fooled. |
| Straight Face | Each vote for your joke 150, plus 200 for the winner. Name the winner's writer 200. The writer gets 50 for each person who guessed wrong, up to 5. |
| One More Door | Start with 100. The doors add 100, 150, 200, 250 and 300. Get out before the alarm and keep it all. With the whole room inside, the alarm chance is 15, 25, 35, 50 and 65%. |
| Sort Yourself Out | 40 for each right answer, minus 40 for each wrong one, never below zero. |
| Hot Goods | Two parcels. Each pays its holder by the second, and pays more the longer it has been ticking. Holding it at the bang costs everything that parcel paid you, plus 150. |
| Hide and Sneak | Find people where you searched: 150 each, up to 3. Never found: 250, and 250 more if you had told the truth. Each person your lie sent to the wrong place: 75, up to 4. |
| White Lie Elephant | Take treasure 300, take junk minus 150. Each person who takes your junk pays you 150, up to 4. If nobody takes your treasure you keep it, for 300. Your own box only pays you if you took one. |
| The Lie Detector | Each right call pays the caller, each wrong one the person in the chair, if they swore to something. A call is worth 600 in a full show with up to four players, and twice that on the second turn. With five or more everybody gets one turn, worth 900, and the last two count double. |

Fairness rules that are enforced by the server, not by trust:

- Not answering scores nothing, in every game: a phone left face down on the table ends the night on zero. Freezing in front of a door drops your bag.
- You cannot pick or heart your own lie, vote for your own joke, accuse yourself, or type the real answer as a lie.
- The odd one out in Wrong Memo is drawn at random, and is only told once the arguing starts.
- Your Read the Room guess is scored against everyone else's answers, never your own.
- The Rat's "pick" is a cover story and scores nothing.
- Ties are broken by players fooled, then by correct reads and answers. Still level means a shared place, and a shared win.
- Nobody is treated differently by name. The Prophecy is cosmetic.

## Hosting a game night

1. Open the site on the laptop that feeds the TV, open a room and choose **Trust Issues**.
2. Players scan the QR code, or go to the address on the TV and type the four-letter code. They pick a name and one of 32 characters, and they are in.
3. **Change the show** in the lobby decides what kind of night it is (see the table below). Then press **Start the show**.
4. The first time a game comes up, the TV explains it in three pictures. That only happens if somebody in the room hasn't played it, and it ends as soon as those people tap **Got it**. Anyone can switch the how-tos off for themselves in the lobby or while the show opens, and the host can switch them off for everybody.
5. Put the laptop down. Every reveal, title card and scoreboard has its own clock, shown as a ring on the Next button, and moves on by itself. Press **Space** to jump ahead, or **P** to hold a moment while people are still laughing.

Prefer to run it by hand? Set "Who moves it along?" to **I press Next**, and every reveal waits for Space.

| In "Change the show" | What it does |
| --- | --- |
| **Who's playing?** | **15 and up** is the usual game. **5 and up** has questions, decks and boxes of its own, a kinder host, and different settings to begin with: a short show, relaxed clocks, no Prophecy, and Wrong Memo, Straight Face and the Dilemma out of the hat. Each of those can be changed back, and anything you had already set by hand stays as it was. |
| **Which games?** | **Surprise us** draws a mix from the games you leave in the hat. **I'll pick** puts a number on every game, such as ten Fibs and five Hot Goods. You get exactly those, shuffled, with the same game twice in a row only when there are too few others to go in between. Up to 20 of one game and 60 rounds in all. |
| **How long?** | Short, full or long, for a mix. |
| **Rounds in a row** | From 1 to 5. Every time a game comes up it is played that many times before the next one, with a new question each time. A mix stays about as long as it was, with fewer different games in it. It always has at least two, so a short show grows from 6 rounds to 8 or 10 at four or five in a row. A picked list keeps its numbers: ten Fibs, three in a row, come as three, three, three and one. |
| **The rest** | Who moves it along, relaxed clocks (half as long again), the Prophecy, and whether new games are explained. |

| Key | Does |
| --- | --- |
| Space, Enter, → | Next (jumps ahead when the show runs itself) |
| S | Close the answers early (for example when someone has wandered off) |
| T | Add 15 seconds |
| P | Hold everything, or carry on |
| M | Mute or unmute |
| F | Full screen |
| H | How to play |
| Esc | Close a panel |

The menu lets the host give one player's phone the remote (so nobody is stuck at the laptop), remove a player, copy a link that moves the host controls to another device, switch the voice, the music or all sound off, and calm the animations.

Things that take care of themselves:

- **Phone died or refreshed:** the seat survives a refresh. On a different phone, open the join link and enter the same name to take the seat and score back (after the old phone has been silent for 20 seconds).
- **Laptop refreshed:** the TV picks up exactly where it was.
- **Latecomers** are dealt in from the next game, starting level with whoever is last.
- **More than ten people:** extras join the audience and watch along on their phones.
- **Laptop asleep or on another tab:** the show waits for the TV rather than running on without it.
- **Same name twice:** the second one becomes "Sam 2".
- The server remembers every question, deck and box that has been played, on any laptop. New shows take the ones nobody has seen yet, and only when a pile runs out do they go back to whatever was played longest ago.

## Run it on your own machine

Needs Node 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no database configured, rooms live in memory, which is all a single local process needs. To try several players on one computer, open phone pages in private windows, or add `?seat=2`, `?seat=3` to the `/play/CODE` address in ordinary tabs.

Phones on the same Wi-Fi can join a local game if you run the production build (`npm run build && npm run start`) and open the laptop's network address (for example `http://192.168.1.20:3000`) on the laptop itself, so that the QR code points at an address phones can reach.

## Deploy your own

The game needs two free services. Vercel runs the site. Supabase holds each room in Postgres and delivers the "something changed" pings that keep phones and TV in step.

### 1. Supabase (about three minutes)

1. Create a project at [supabase.com](https://supabase.com/dashboard). Any region near your players.
2. Open the SQL editor, paste the whole of [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) and run it. Then do the same with [`0002_seen.sql`](supabase/migrations/0002_seen.sql) and [`0003_houses.sql`](supabase/migrations/0003_houses.sql). The third is only for family sign-in. Until it has run, the site leaves the sign-in out and everything else works.
3. From **Project Settings → API Keys**, note three values: the project URL, the publishable key and the secret key.

### 2. Vercel (about three minutes)

1. Import this repository at [vercel.com/new](https://vercel.com/new). The defaults are right.
2. Add the environment variables below, then deploy.

| Variable | Value | Secret? |
| --- | --- | --- |
| `SUPABASE_URL` | `https://YOUR-PROJECT.supabase.co` | No |
| `SUPABASE_PUBLISHABLE_KEY` | The publishable key (`sb_publishable_…`). Phones use it only to listen for pings. | No |
| `SUPABASE_SECRET_KEY` | The secret key (`sb_secret_…`). Server only. | **Yes**, mark it Sensitive |
| `CRON_SECRET` | Any long random string. Protects the daily cleanup route. | Yes |
| `ELEVENLABS_API_KEY` | Optional. Records the host's voice, the music and the sound effects when the site builds. Never used while people play, and never sent to a browser. See [below](#voice-music-and-sound-effects). | **Yes**, mark it Sensitive |
| `TI_PUBLIC_URL` | Optional. Forces the address shown on the TV, for example a custom domain. | No |

The older Supabase key names (`SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`) are accepted too. See [`.env.example`](.env.example).

### 3. Deploy checklist

- [ ] The migrations ran without errors in the Supabase SQL editor.
- [ ] The four required variables are set for the Production environment, spelled exactly as above.
- [ ] The site was redeployed after the variables were added (variables only reach new deployments).
- [ ] `https://YOUR-SITE/api/health?deep=1` answers `"ok":true` with `"database":"ok"`, `"pings":"ok"` and, for family sign-in, `"houses":"ok"`.
- [ ] You open the game on the **production domain** (the short one, such as `your-project.vercel.app`). Vercel puts its long generated addresses behind a Vercel login. The TV always shows the public address, whichever one you opened.
- [ ] One phone on mobile data (Wi-Fi off) can join a room. That proves the public path.
- [ ] With a voice: `https://YOUR-SITE/audio/report.json` lists the clips and no problems.
- [ ] Optional: `npm run smoke -- --base https://YOUR-SITE` plays a whole game against the live site and reports whether every change was announced by a ping.

### Voice, music and sound effects

The host is Polly Graph, a lie detector with trust issues of her own. Her voice, eight music loops and twenty-one sound effects are made with [ElevenLabs](https://elevenlabs.io) **once, while the site builds**. After that they are ordinary MP3 files on your own site. Nothing is generated, and nothing is charged, while you play.

- Add `ELEVENLABS_API_KEY` in Vercel and redeploy. The key needs Text to Speech, Sound Effects and Music.
- The first build with a key takes a few minutes longer. Later builds reuse every clip that has not changed, so editing one line records one line.
- The whole script, every question read aloud and all the music come to roughly 75,000 ElevenLabs credits, once: about 25 for each of 2,900 clips.
- Without a key the game still works: Polly's lines appear as captions and the browser makes simple sound effects of its own.
- To change the voice, her lines or the music, see [`docs/CONTENT.md`](docs/CONTENT.md#the-host-the-music-and-the-sound-effects).

### Free-tier limits

Checked against the providers' pricing pages in December 2026. They change, so check again if something looks off.

**Supabase Free**

- Two active projects per account, 500 MB of database. A room is one small row and is deleted a few hours after the last move, so storage is a non-issue.
- **Projects pause after a week without activity.** The daily cleanup calls from Vercel count as activity and should keep it awake, but Supabase does not guarantee that. If the game ever says it has no database, open the Supabase dashboard and press Restore. Check `/api/health?deep=1` the day before a party.
- Realtime: 200 connections at once and 2 million messages a month. A ten-player game holds 11 connections and uses roughly 6,000 messages.

**Vercel Hobby**

- 1,000,000 function calls and 4 hours of active CPU a month. A full ten-player game makes at most about 9,000 small calls, so the allowance covers a hundred or so games a month.
- Hobby is for personal, non-commercial use.
- Scheduled jobs run at most once a day each, at some point within the chosen hour. The game schedules two, about twelve hours apart, which is all the cleanup needs.
- Runtime logs are kept for one hour.

## How it works

```
 Phones ──HTTPS──▶ Vercel functions ──HTTPS──▶ Supabase Postgres  (one row per room)
   ▲  ▲                   │
   │  └── their own view ◀┘  (the server decides what each screen may see)
   │
   └──── "something changed" ping ◀── Supabase Realtime ◀── Vercel function
```

- **The server is the only authority.** The whole game is one pure function, `reduce(state, actor, action)`, in `src/game/engine.ts`. Phones send intentions ("I pick option B"). The server checks them against the rules and the clock.
- **No server memory is relied on.** Each request loads the room, applies the action and saves it with a compare-and-swap on a version number. If two phones save at the same instant, one retries on the fresh state. Nothing is lost and nothing is applied twice.
- **Secrets never leave the server early.** Every screen fetches its own view, built by `src/game/view.ts`. A view contains the real answer, other players' lies or votes only once the game has revealed them (the Rat's phone is the one deliberate exception). That includes the host's laptop: it is not told which questions are coming, or even their ids. The tests in `tests/view.test.ts` check this field by field.
- **Pings carry no data.** Supabase Realtime broadcasts only "room X is now at version N" on a public channel. A screen that hears it re-fetches its own view. Listening in on the channel reveals nothing.
- **If pings stop, the game carries on.** Every screen also polls: every 5 seconds while pings flow (this doubles as the "I'm still here" heartbeat), every 1.5 seconds when the socket is down or pings go missing.
- **Retries are harmless.** Every action names the step it was aimed at. A repeat, or a tap that arrives after the step ended, is ignored.
- **Clocks belong to the server.** Phones correct for their own clock drift. When time runs out, whichever screen notices first tells the server, which checks its own clock.

### Security and abuse controls

- Room codes are four letters from a 20-letter alphabet with no vowels (no accidental words), drawn from a cryptographic random source. Guessing is rate limited: 40 different wrong codes per address per ten minutes, whichever way they are tried.
- Host and player tokens are 192 random bits. Only their SHA-256 hashes are stored. Host-only actions require the host token.
- The database tables have row level security on with no policies, and the SQL functions are executable by the server's key only. The browser key cannot read or write a row.
- Limits per address: 12 new rooms and 60 joins per ten minutes. Requests are size-capped and validated with zod. Names and lies are trimmed, length-limited and stripped of control characters.
- Rooms expire four hours after the last move and are deleted by a scheduled job that runs twice a day.
- Pages are marked `noindex`. No analytics, no personal data beyond the names people type. The only cookie is the sign-in to a house, which scripts can't read. Passphrases are stored as salted scrypt hashes.

## Tests

| Command | What it does |
| --- | --- |
| `npm test` | About 600 unit tests. The hub: a night in one room, seats, clocks, stand-ins, houses, and a check that no screen is sent what another player is hiding, for every game on the shelf. Trust Issues: scoring for every game, state transitions, rounds in a row, hand-picked shows, the two ages, hands-free clocks, ties, per-viewer secrecy, the room service under concurrency (ten lies at once, triple Next presses, retries, expiry), never repeating a question while there are new ones, whole games, and a check that every line Polly can say is on the recording list. |
| `npm run e2e` | Real Chrome windows play real games against the production build (`--only night` and so on runs one scenario): a night of several games in one room, four phones at a bar without a TV, signing in as a family, lost answers and clumsy fingers, a show that runs itself, joining by code and by link, duplicate names, picking characters, opting out of how-tos, changing the line-up, a show for 5 and up put together by hand, a phone refresh, a TV refresh, taking a seat back on a new phone, a latecomer, the host keys, a silent game that ends in a shared win, a full house of ten with an audience member, play again, removing a player, wrong codes. Needs `npm run build` first. Set `CHROME_PATH` to use an installed Chrome. |
| `npm run smoke -- --base URL` | Plays a whole game against a deployed site over public HTTPS and checks that changes are announced by pings. |
| `npm run balance` | Plays thousands of bot games to check the scoring: seat order does not matter, silence never wins, always backstabbing does not pay. |
| `npm run length` | Times whole hands-free shows for quick, normal and slow groups. |
| `npm run check` | Lint, typecheck, unit tests and a production build. |

## Adding your own questions

Content lives in `content/packs/*.json`, separate from the code. Copy `content/packs/_family-template.json`, rename it without the underscore, fill it in and run `npm run content`. The guide is in [`docs/CONTENT.md`](docs/CONTENT.md). Read the Room questions about your own family are the quickest way to make the game yours.

The starter packs for 15 and up have 248 Fib facts, 192 trivia questions, 233 Read the Room prompts (80 polls, 93 "who here", 60 ratings), 103 pairs of memos, 124 Straight Face setups, 34 sorting decks and 124 boxes. A full show uses one or two of most kinds, so with five players the first pile to run out is the boxes, after about 25 full shows. The five `kids-` packs are the separate set for 5 and up: 70 Fib facts, 84 trivia questions, 126 Read the Room prompts, 40 pairs of memos, 50 Straight Face setups, 18 sorting decks and 68 boxes. All of the Fib facts for 5 and up and 58 of their trivia questions name a source link to check them against. For 15 and up, 84 of the Fib facts and 72 of the trivia questions do.

## Project layout

```
content/packs/         question packs (JSON)
content/audio/         the host's voice and script, music and sound effect prompts (JSON)
docs/                  how to add a game, design notes, the content guide
e2e/                   browser tests, smoke test, screenshot tool
scripts/               content checker, audio recorder, balance and length studies
src/hub/               the shelf, the room, the shared screens, and the contract for a game
src/games/             one folder for each game on the shelf
src/game/              Trust Issues: engine, scoring, per-viewer views (no I/O, fully tested)
src/server/            rooms service, storage, tokens, rate limits, pings
src/app/api/           HTTP routes
src/audio/             what Polly says and when, and the list of clips to record
src/components/cast/   the 32 suspects, Polly and the Rat, drawn and animated in code
src/components/brand/  the Data-Roo kangaroo and the "A Data-Roo Game" lockup
src/components/host/   the TV
src/components/play/   the phone
src/client/            live room hook, sounds, local storage
supabase/migrations/   database schema
tests/                 unit tests and bots
```

## Known limitations

- Browsers block sound until someone clicks or presses a key on the TV page. Starting the room counts. After a refresh, sound comes back with the next click or key press. Everything you hear is also on screen, and M mutes it all.
- Polly never says the names people type, because those cannot be recorded ahead of time. She calls everyone by their character: "Big Dill. Doomed."
- The game is English only, and the trivia leans American. So does the spelling. The host, however, is British.
- One host screen drives the show. A second screen can open the same room to watch, but only the one that created the room (or one given the host link from the menu) has the controls.
- Rooms are deleted four hours after the last move. Scores are kept between evenings only for a house that is signed in on the TV.
- The audience watches but does not vote.

More on why the game is built this way: [`docs/DESIGN.md`](docs/DESIGN.md).
