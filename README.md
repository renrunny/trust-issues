# Trust Issues

A game show about lying to people you love. One laptop on the TV, everyone's phone as a private controller, no app and no accounts.

Three to ten players. A full game runs about 25 minutes, a short one about 12.

## The game in one minute

The TV asks the questions. Your phone is your secret controller. Every round is a different way of asking the same thing: who do you believe?

| Round | What you do | What it rewards |
| --- | --- | --- |
| **Fib** | A strange true fact has a blank. Everyone writes a fake answer, then hunts for the real one among the fakes. Hand a heart to the lie you liked best. | Clever lies, funny lies, a nose for the truth |
| **Read the Room** | Answer honestly, then guess what the room said. Polls, "who here would…" votes about each other, and 1 to 10 ratings. | Knowing your family |
| **Trust Fall** | You see only the category. Bet on whose brain you trust (your own counts), then everyone answers. | Knowing who knows things |
| **The Dilemma** | One secret choice each: play nice or stab. Three variants: The Pot, Lone Wolf, Pickpocket. | Nerve, and reading the table |
| **The Rat** (surprise) | Sometimes one player was secretly shown the real answer to a Fib. After the reveal an alarm goes off and the room votes on who it was. | Bluffing, and catching a bluff |
| **The Prophecy** | Before the game, everyone predicts who will finish last. The "doomed" player wears a badge all night. It never touches the scoring. | Bragging rights |

Points double in the second act and triple in the final, so the game is never over early. The full rule book, with every point value, is in the app at `/rules`.

### Scoring at a glance

| Round | Points (before the act multiplier) |
| --- | --- |
| Fib | Find the truth 500. Each player your lie fools 250. Each heart 50. |
| The Rat | Accuse the right player 200. Rat escapes (fewer than half the votes) 500. |
| Read the Room | Guess the top answer 400, the runner-up 150. Ratings: within 0.5 of the room's average 400, within 1 300, within 2 150. |
| Trust Fall | Right answer 400. The brain you backed is right 200 more. 50 per player who backed you, up to 4. |
| The Pot | All share 300 each. A few snatch: snatchers 700, sharers 100. Too many snatch: snatchers lose 200, sharers get 400. |
| Lone Wolf | Pick a number nobody else picks: 100 times the number, plus 300 for the highest lone number. |
| Pickpocket | Stay home 100. Rob alone: take 300. Two robbers on one victim: each loses 150, the victim gets 200. |

Fairness rules that are enforced by the server, not by trust:

- Not answering scores nothing, in every round.
- You cannot pick or heart your own lie, or type the real answer as a lie.
- Your Read the Room guess is scored against everyone else's answers, never your own.
- The Rat's "pick" is a cover story and scores nothing.
- Ties are broken by players fooled, then by correct reads and answers. Still level means a shared place, and a shared win.
- Nobody is treated differently by name. The Prophecy is cosmetic.

## Hosting a game night

1. Open the site on the laptop that feeds the TV and choose **Start a new room**.
2. Players scan the QR code, or go to the address on the TV and type the four-letter code. They pick a name and they are in.
3. Choose full or short, normal or relaxed clocks, Prophecy on or off. Press **Start the show**.
4. Reveals wait for you. Press **Space** (or Enter, or the right arrow) to move on.

| Key | Does |
| --- | --- |
| Space, Enter, → | Next |
| S | Skip the current step (for example when someone has wandered off) |
| T | Add 15 seconds |
| P | Pause or resume the clock |
| M | Mute or unmute |
| F | Full screen |
| H | How to play |
| Esc | Close a panel |

The menu lets the host give one player's phone the remote (so nobody is stuck at the laptop), remove a player, copy a link that moves the host controls to another device, switch sounds off and calm the animations.

Things that take care of themselves:

- **Phone died or refreshed:** the seat survives a refresh. On a different phone, open the join link and enter the same name to take the seat and score back (after the old phone has been silent for 20 seconds).
- **Laptop refreshed:** the TV picks up exactly where it was.
- **Latecomers** are dealt in from the next question, starting level with whoever is last.
- **More than ten people:** extras join the audience and watch along on their phones.
- **Same name twice:** the second one becomes "Sam 2".
- The TV remembers which questions it has shown, so the next game brings new ones.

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
2. Open the SQL editor, paste the whole of [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) and run it.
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
| `TI_PUBLIC_URL` | Optional. Forces the address shown on the TV, for example a custom domain. | No |

The older Supabase key names (`SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`) are accepted too. See [`.env.example`](.env.example).

### 3. Deploy checklist

- [ ] The migration ran without errors in the Supabase SQL editor.
- [ ] All four variables are set for the Production environment, spelled exactly as above.
- [ ] The site was redeployed after the variables were added (variables only reach new deployments).
- [ ] `https://YOUR-SITE/api/health?deep=1` answers `"ok":true` with `"database":"ok"` and `"pings":"ok"`.
- [ ] You open the game on the **production domain** (the short one, such as `your-project.vercel.app`). Vercel puts its long generated addresses behind a Vercel login. The TV always shows the public address, whichever one you opened.
- [ ] One phone on mobile data (Wi-Fi off) can join a room. That proves the public path.
- [ ] Optional: `npm run smoke -- --base https://YOUR-SITE` plays a whole game against the live site and reports whether every change was announced by a ping.

### Free-tier limits

Checked against the providers' pricing pages in December 2026. They change, so check again if something looks off.

**Supabase Free**

- Two active projects per account, 500 MB of database. A room is one small row and is deleted a few hours after the last move, so storage is a non-issue.
- **Projects pause after a week without activity.** The daily cleanup calls from Vercel count as activity and should keep it awake, but Supabase does not guarantee that. If the game ever says it has no database, open the Supabase dashboard and press Restore. Check `/api/health?deep=1` the day before a party.
- Realtime: 200 connections at once and 2 million messages a month. A ten-player game holds 11 connections and uses roughly 3,000 messages.

**Vercel Hobby**

- 1,000,000 function calls and 4 hours of active CPU a month. A full ten-player game makes roughly 6,500 small calls, so the allowance covers well over a hundred games a month.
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

- Room codes are four letters from a 20-letter alphabet with no vowels (no accidental words), drawn from a cryptographic random source. Guessing is rate limited: 20 wrong codes per address per ten minutes.
- Host and player tokens are 192 random bits. Only their SHA-256 hashes are stored. Host-only actions require the host token.
- The database tables have row level security on with no policies, and the SQL functions are executable by the server's key only. The browser key cannot read or write a row.
- Limits per address: 12 new rooms and 60 joins per ten minutes. Requests are size-capped and validated with zod. Names and lies are trimmed, length-limited and stripped of control characters.
- Rooms expire four hours after the last move and are deleted by a scheduled job that runs twice a day.
- Pages are marked `noindex`. No analytics, no cookies, no personal data beyond the names people type.

## Tests

| Command | What it does |
| --- | --- |
| `npm test` | 137 unit tests: scoring for every round, state transitions, timers, ties, per-viewer secrecy, the room service under concurrency (ten lies at once, triple Next presses, retries, expiry), and whole bot games. |
| `npm run e2e` | Real Chrome windows play real games against the production build: joining by code and by link, duplicate names, a phone refresh, a TV refresh, taking a seat back on a new phone, a latecomer, the host keys (pause, more time, rules, mute), a silent game that ends in a shared win, a full house with an audience member, play again, removing a player, wrong codes. Needs `npm run build` first. Set `CHROME_PATH` to use an installed Chrome. |
| `npm run smoke -- --base URL` | Plays a whole game against a deployed site over public HTTPS and checks that changes are announced by pings. |
| `npm run balance` | Plays thousands of bot games to check the scoring: seat order does not matter, silence never wins, always backstabbing does not pay. |
| `npm run check` | Lint, typecheck, unit tests and a production build. |

## Adding your own questions

Content lives in `content/packs/*.json`, separate from the code. Copy `content/packs/_family-template.json`, rename it without the underscore, fill it in and run `npm run content`. The guide is in [`docs/CONTENT.md`](docs/CONTENT.md). Read the Room questions about your own family are the quickest way to make the game yours.

The starter pack has 89 Fib facts, 80 trivia questions, 32 polls, 38 "who here" prompts and 22 ratings. A full game uses 3 Fibs, 3 trivia questions and 3 Read the Room prompts, so that is several evenings before anything repeats. Nearly every Fib fact and trivia answer names a source link to check it against (the dozen or so common-knowledge starter questions do not).

## Project layout

```
content/packs/         question packs (JSON)
docs/                  design notes and the content guide
e2e/                   browser tests, smoke test, screenshot tool
scripts/               content checker, balance study
src/game/              the rules: engine, scoring, per-viewer views (no I/O, fully tested)
src/server/            rooms service, storage, tokens, rate limits, pings
src/app/api/           HTTP routes
src/components/host/   the TV
src/components/play/   the phone
src/client/            live room hook, sounds, local storage
supabase/migrations/   database schema
tests/                 unit tests and bots
```

## Known limitations

- Sound cues are synthesised in the browser and need one click or key press on the TV page before the browser allows audio. Everything they announce is also shown on screen, and M mutes them.
- The game is English only, and the trivia leans American.
- One host screen drives the show. A second screen can open the same room to watch, but only the one that created the room (or one given the host link from the menu) has the controls.
- Rooms are deleted four hours after the last move. Scores are not kept between evenings.
- The audience watches but does not vote.

More on why the game is built this way: [`docs/DESIGN.md`](docs/DESIGN.md).
