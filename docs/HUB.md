# The hub: one room, many games

The site is a shelf of games. The TV opens one room for the night, phones join it once, and the same people stay in the same room while the games change. This page is the contract for adding a game. `src/hub/contract.ts` is the same thing in types, with a comment on every field; if the two ever disagree, the types win.

## Who owns what

| The hub (`src/hub`) | A game (`src/games/<id>`) |
| --- | --- |
| Room code, QR, joining, rejoining, signing in, characters | The rules, as pure functions over a JSON state |
| Who has a seat, who watches, computer players, stand-ins for sleeping phones | What each screen may see |
| The clock, pause, skip, extra time, relaxed pace | How long each moment gets, and what happens when time is up |
| Out-of-date and repeated moves, retries, rate limits, saving | Whether a move is legal |
| Shelf, box page, options, "how to play", play again, back to the shelf | Its TV screen, its phone screen, its box art |
| Tonight's scoreboard and lifetime records | Who won |

**Trust Issues is the exception.** It was here first and brings its own lobby, clock and finale, so the hub hands it the whole screen through an adapter. Its code stays in `src/game`, `src/components/host`, `src/components/play` and `content`. Mind the difference: `src/game` (Trust Issues) and `src/games` (everything on the shelf).

## Adding a game

Make one folder. Touch nothing outside it (and your tests). There is no list to add yourself to: `scripts/games.ts` scans `src/games/*/meta.ts` and writes the registry before dev, build, test and typecheck. Run `npm run games` by hand if you add a folder while `npm run dev` is running.

```
src/games/<id>/
  meta.ts      default export: GameMeta. What the shelf and the box page show. Safe to import anywhere, so no secrets.
  rules.ts     default export: defineRules<State, Move, View>({...}). Server only. Import questions and answers here.
  client.tsx   default export: defineClient<View, Move>({ Tv, Phone }), and Pocket to play without a TV. "use client". Loaded only when the game is opened.
  tile.tsx     default export: a component that draws the box art. Loaded with the shelf, so keep it to a small SVG.
  ...          anything else you need: engine.ts, bot.ts, css, content/*.json
tests/games/<id>.test.ts   your own tests
```

Use `import type` for types that `client.tsx` takes from `rules.ts`, or the rules (and the answers) end up in the phone's bundle. The build checks this.

`src/games/lowball` is a complete small game to copy from. It is a draft, so it only shows under `npm run dev`.

### The rules

```ts
export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [...]),       // zod; everything else is turned away for you
  start(table) { ... return state; },               // deal; table.seats, table.options, table.rng, table.now, table.seen
  move(state, me, move, table) { ... return state; }, // or: return refuse("You have to follow suit.")
  timeout(state, table) { ... return state; },      // time is up, or the host pressed Skip
  roster(state, table) { ... return state; },       // optional: someone left, or joined late
  view(state, me, table) { ... },                   // me is null for the TV, and for a second screen that watches along
  step(state) { return "trick:3:2"; },              // changes when old answers stop counting
  waiting(state) { return ["p2"]; },                // whose turn it is; [] during reveals
  results(state, seats) { return null; },           // or { places: [{ id, place, score }], headline }
  bot(view, me, rng, table) { ... return move; },   // a sensible move from that player's own view
});
```

What to rely on:

- **`state` is yours to change.** You get a private copy. Change it in place and return it, or return a new one. It is stored as JSON, so no `Map`, `Set`, `Date` or class instances.
- **Time.** Call `table.timer(20)` whenever a new clock should start and `table.timer(null)` to stop it. The hub counts down, asks at the right moment, and calls `timeout()`. Use it for reveals too: `table.timer(4)` and turn the page in `timeout()`. After `timeout()` the clock is stopped unless you start a new one. `table.timer(9, { hidden: true })` burns a fuse nobody can read: screens only learn `table.fuse`. `table.clock` tells rules how long the running clock has been going, pauses taken out.
- **Live timelines.** For a song or a race, `table.timer(42, { steady: true })`: never stretched, never extended, and the hub draws no countdown. Check a phone's own timestamp against `table.clock.elapsed`, not `table.now`.
- **Listening.** `table.timer(12, { quiet: true })` counts down on the TV without ticking aloud in the last five seconds, for a step in which the room has to hear something.
- **Pauses.** The hub holds every clock still, and nothing arrives while it does. If a stretch makes no sense from its middle (a count-in, a tune to recognise), add `rewind: (state, table) => seconds` and that much of the running clock is played again when the pause ends. Only for seconds in which nobody could do anything that your state remembers by its time.
- **Extra time and Skip.** The host's +15 seconds don't work on a steady clock, nor on one of four seconds or less while `waiting()` is empty, which is a breath after the last answer. A Skip in the first 0.7 seconds of a step is ignored, because it was meant for the step before (not while only computers are asked: there it hurries them along). If two phases share one `step()`, look after the second one yourself.
- **When the home Wi-Fi blocks live messages,** screens ask for news every second and a half. A game that gives phones only about a second to do or send something sets `pollMs` in its `meta.ts` (400 to 600), or that second passes without them.
- **Running points.** Add `scores: (s) => ({ p1: 12, ... })` and the hub shows them under each name on the TV and at the top of each phone. Leave out anything that is still a secret.
- **`timeout()` must always make progress.** Skip calls it too. Calling it again and again has to end the game, even if no phone ever answers.
- **Seats.** `table.seats` is everyone playing, in seat order, with `name`, `avatar`, `bot`, `connected` and `gone`. It is fixed for the game. Don't copy names into your state. Team games set `meta.teams`; seat 0 is on the first team, seat 1 on the second, and so on round the table, and the hub lets the host swap seats before starting.
- **Computer players.** Set `players.fillTo` and empty seats are filled up to that number. You never schedule them: whenever `waiting()` includes one, the hub calls your `bot()` after a human-looking pause and plays the move through `move()`. The same `bot()` stands in for someone who left or whose phone has been asleep for 20 seconds on their turn (7 seconds once the table knows it is asleep). Set `standIn: false` where that would be wrong (written answers, say).
- **`bot()` sees only a view.** If it can't decide from the view, the view is missing something.
- **Fingers.** Use plain `<button onClick>`. The hub makes them work the way hands do (`src/hub/client/useFingers.ts`): a tap counts while another thumb rests on the glass, a thumb that only lies on a button gives no answer, and one left over from the last step doesn't answer this one. Don't count fingers in a button of your own; `npm run e2e -- --only hands` plays every case with real touches. Pieces that follow fingers themselves need `touch-action: none` and no `onClick`.
- **Moves arrive clean.** The hub has checked the sender, the shape, the pause, the step and repeats. You check legality. A `refuse()` message is shown to the player, so write it to them.
- **Chance.** `table.rng()` only. Helpers: `shuffle`, `pickOne`, `randInt` in `@/game/rng`.
- **No repeats.** Draw questions in `start()` using `table.seen` (id to last played), and call `table.markSeen([...])` as each one goes up. Ids are per game, so they can't clash.
- **Everybody against the game.** Give everyone the same place and add `together: "won"` or `together: "lost"` to the results. Losing together pays one crown each and counts as nobody's win.
- **A last surprise.** If your last picture opens a curtain on the winner, add `after: 1.5` (seconds) to the results. The hub says who won only then, on the TV and on the phones.
- **House rule.** A phone that does nothing never comes out ahead for it. A game that nobody made a single move in is worth no crowns, whatever `results()` says.

### The screens

`Tv` gets `{ view, table }`, `Phone` gets `{ view, table, me, send, busy }`. The hub draws the frame around both: on the TV a top bar with the code and the clock, the row of players, and the host's buttons; on the phone a top bar with the player's character, score and menu. Your part of the TV is 76rem wide and 33rem high and must not scroll (1rem is 1/80 of the screen width, so it looks the same on every TV). If your game draws the players itself, round a card table say, set `seating: "own"` in `meta.ts`: the hub leaves out its row of players and you get 76rem by 40rem. If it draws the seconds itself, large, set `clock: "own"` too: the top bar leaves out its small clock, and the last five seconds still tick. Your part of the phone may scroll but shouldn't need to: design for 375 x 550 points.

Everything shared comes from `@/hub/kit`:

| From the kit | What it is |
| --- | --- |
| `useClock(table)` | `{ seconds, fraction, paused }`, ticking. Null seconds when no clock runs. |
| `<Avatar index mood ring dim>` `<PlayerTag avatar name>` | A player's face, with or without the name. Sizes with the font. |
| `<Character index mood>` | The whole character, for big moments. |
| `<Fit>` | Shrinks its content to fit, for the TV. |
| `<CardFace>` `<CardBack>` `<SuitSign>` | Playing cards. The pack is in `src/cards`; a hand for thumbs, a round table for the TV, dice and more are in `src/games/_shared` (see docs/TABLES.md). |
| `<Confetti>` | For winners. Respects reduced motion. |
| `cue("reveal")` | A sound on the TV. Names in `src/client/sound.ts`. |
| `cx`, `fmt`, `signed`, `listNames` | Small text helpers. |
| CSS classes | `btn btn-gold btn-mint btn-coral btn-ghost btn-lg btn-block`, `card`, `pill`, `field`, `stamp`, `animate-pop`, `animate-rise`, `stagger` and the colours, from `src/app/globals.css` |

Colour language, the same in every game: coral is danger, mint is right or "you're in", gold is points and winners. Your own accent is `meta.color`, available as `var(--game)`.

When `results()` answers, the game is over and the hub takes the ending from there. On the TV your screen stays up, a little smaller, above a bar with your headline, the crowns, Again and Something else, so leave your last picture standing and don't add buttons. Phones switch to the hub's own ending; your `Phone` is not drawn any more.

Rules for screens:

- The TV is the show. A phone asks for one thing at a time in big buttons (at least 48 points high), then sends people's eyes back up.
- Never put a secret on the TV, and never send one to a phone that shouldn't have it "but doesn't show it". `view()` decides that for each screen. `step()`, `waiting()`, `scores()`, `timer()` and `results()` go to every screen as they are, so a step label such as `pick:2:queen` gives the queen away.
- Motion that never stops uses `transform` and `opacity` only. `onAnimationIteration` never fires here (see `src/instrumentation-client.ts`), so count turns with a timer.
- Everything a sound or an animation says must also be readable. `table.calm` is true when someone asked for less motion.
- Text on the TV is at least 1.4rem.
- Old iPhones play too: a 6s, a 7 or a first SE stays on iOS 15 for ever. The build and the linter turn away what those can't read. In a style attribute, container units go through `cq("22cqw")` from `@/hub/kit`; everywhere else they work as they are. Colours made with `color-mix()` are replaced there by whichever of the two there is more of, and outlined letters get shadows for an outline (`scripts/color-mix.cjs`, `scripts/outlines.cjs`), but only in stylesheets: in a style attribute nothing may depend on either. `npm run e2e -- --old`, or `e2e/table.ts --game <id> --old`, plays with everything taken away that they lack.
- Give the main controls a `data-testid`, so that the browser tests can find them.

### Without a TV

A room can also be opened on a phone and played on phones alone: at a bar, on a train, in bed. `room.pocket` is set when the room is made and never changes. Such a room only offers games whose `meta.ts` says so:

```ts
pocket: true,                                   // same numbers as with a TV
pocket: { players: { max: 8 }, howto: [...] },  // other numbers, or words that don't speak of the TV
pocket: { only: true },                         // made for phones alone: never offered on a TV, and needs no Tv or Phone screen
pocket: { row: true },                          // it's about the person next to you, so the box page asks who sits where first
```

The front page offers "Just phones" as soon as one ready game says `pocket`. Whoever opens the room there is its first player and in charge; the others scan the code off that phone or get a link sent. If the phone in charge falls asleep, anybody else may take over.

Read those numbers with `pocketMeta(meta)` or `metaFor(meta, pocket)` from `@/hub/facts`, and the games a room can choose from with `shelfFor(pocket)` from `@/games/registry`.

The screen is one more part of the client: `defineClient({ Tv, Phone, Pocket })`. `Pocket` is drawn instead of `Phone`, in the same place, and gets the same props plus `tv`: what `view(state, null)` would have sent the TV. That is public already, so the rules need no changes. What differs from a couch:

- **The phone is the whole show.** It says what just happened, whose turn it is and how everybody stands, and it still fits on 375 x 550 without scrolling while somebody has to act.
- **At most eight people**, side by side in the order they sit. Somebody taps them in from left to right on the box page (`{ do: "order", ids }`) and it holds for the night; `room.row` is that order and `room.rowSet` says whether anybody has done it. `table.seats` follows it, so the next seat is the person next to you. Newcomers sit down at the right end, and nobody inherits the chair of somebody who left. A row has two ends: the last seat and the first are only neighbours if your game says so.
- **The bar at the top is low** (48px): the time left, your score and the menu. Everything the TV's keyboard does is in that menu.
- **The last picture stays.** When `results()` answers, `Pocket` is still drawn, with `table.over` set, for `results.after` seconds or 2.6, whichever is longer. Then the places follow by themselves, and "See how it ended" brings the picture back. So draw a last picture that explains itself, with nothing to tap.
- **`table.pocket`** is true in the rules and on the screens, for a picture that needs more time or a line that says "look up".
- **Pictures wait for people.** A step of seven seconds or more in which nobody is asked anything (the scores after a hand) lasts twice as long, and the hub puts a "Carry on" button under the game. When everybody has tapped it, `timeout()` is called at once. With five or six phones awake it doesn't wait for the last one, with seven or eight not for the last two: somebody is always talking. Don't draw a button of your own for that, and leave 4.5rem for it.
- **Phones lie on the bar.** A sleeping one gets 45 seconds on its turn instead of 20 before the computer plays for it.
- **No sound**, unless somebody turns it on. "Sound on this phone" is in the menu, off at first, and each phone remembers its own. Everything that goes through `src/client/sound.ts` or `src/party/audio.ts` obeys it, and `canSound()` says whether this phone can be heard. While it is off, `usePhoneSound()` leaves the speaker alone, because waking it stops the music on an iPhone. While it is on, the hub plays a short pop when it is that person's turn. Nothing may depend on hearing anything.

### Checks

`npm test` finds every game on the shelf and plays it: hundreds of whole games with `bot()` at every table size, games where nobody ever answers, games where people leave, join late and send nonsense, and a comparison that shows nothing on anybody else's screen, step label and clock included, changes when one player answers differently. Your game has to pass before it goes on the shelf. `npm run check` runs everything.

To see your game: `npm run dev`, then open `/lab/<id>`. It opens a real room with a real TV and real phones, all on one page (development only). `?start=1` deals straight away, `?players=6` seats six, `?show=6` draws all six, and `?pocket=1` plays on phones alone. Each phone is also a page of its own, `/play/CODE?seat=2`, if you want it in a separate window.

Set `status: "draft"` until it is good. Drafts are never shown on the live site.

## How a room works

A room is one JSON document (`src/hub/room.ts`), stored and saved exactly as Trust Issues always has: load, change, compare-and-swap, ping. It is on the shelf, on a game's box page, in a game, or at the end of one.

- **The TV is the host.** Whoever is at the laptop picks the game. The first person to join is also in charge from their phone, and can pass that on. Everyone else can vote for what to play next; votes show up on the boxes.
- **One table at a time.** Opening a game makes a table with seats. Closing it keeps the people and tonight's results.
- **Too many people?** Those over the limit watch, and get a seat first in the next game.
- **Old rooms keep working.** Rooms saved before the hub existed are wrapped the first time they are loaded.

## The name

The name, the headline, the tagline and the wordmark live in `src/hub/brand.tsx` and nowhere else. Change them there.
