# The party games' shared pieces

`docs/HUB.md` is the contract for every game. This folder is what our own original party games share on top of it. It holds no game and has no `meta.ts`, so the shelf ignores it.

| Import from | What |
| --- | --- |
| `@/party/rules` | Pure helpers for `rules.ts`: `zeros`, `pay`, `present`, `allIn`, `standings`, `names`, `clamp`, `fairTime`. |
| `@/party` | Client side only: the live clock, the synthesiser, a small band, and the TV and phone pieces below. |

`src/games/hang-on` is the game to copy from: rules with a "hands off" moment, a painted scene, arms drawn on the beat, and a phone that asks one thing.

## Rules: habits that prevent the usual accidents

- **The last tap must count.** The hub ends a step a blink early and turns away moves aimed at an older `step()`. So after every deadline, keep the *same* `step()` for one more second: change `phase` from `pick` to `lock` (the TV says "Hands off!", phones stop offering buttons), start `table.timer(1)`, keep accepting moves, and only then resolve. Everyone in early? Then go straight to `lock` with a shorter timer.
- **When everybody has answered**, don't snap shut if answers can still be changed: `table.timer(2.5)` once is enough to change your mind.
- **Live stretches** (a number climbing, a race, a song) run on `table.timer(30, { steady: true })`. Both screens get the time from `usePlayhead(table)`; rules get it from `table.clock.elapsed`. Never store `table.now` for this: a pause would break it.
- **Anything about timing is stamped on the phone**: send seconds from the playhead with the move and check it with `fairTime(claimed, table.clock.elapsed)`.
- Everything that will be revealed is worked out **once**, when the step ends, and stored. The TV then plays it as a show with `useBeats`; nothing is decided while it plays.
- `standIn: false` for all of these games: a phone that does nothing scores nothing, and nobody gets a made-up answer put in their mouth.
- Put running points in `scores(state)`, and update them when the TV has shown them (at the *end* of a reveal), not when the reveal starts.
- `waiting()` is who still has to do something. During a show it is empty.
- Hard cap everything. Skipping all the way through must end the game.

## Screens: the look

Flat shapes with thick dark outlines (`INK`, #22143f), few colours, big silhouettes, one joke at a time. The characters are the stars; the scenery is quiet. No glitter, no gradients on every surface, no emoji, no decorative stickers. Every scene must be readable from four metres: one `<Line>` of text says what is going on, nothing under 1.4rem.

- `Backdrop` (a full export of the client) paints the whole TV behind the hub's frame. The hub's title, code and player row sit on top of it, so keep the top 5rem and the bottom 7rem calm and dark enough for white text.
- `<Scene>` is the game's part of the TV with its own coordinates, 1216 x 528. `<At x y>` stands somebody on it. Move things with `useFrames` and refs (`place(x, y)`), not with state.
- `<Line>`, `<Say>`, `<Gain>`, `<Board>`, `<Rounds>`, `<CountUp>` for words and numbers.
- On phones: `<Ask>` for a question, `<Choice>` and `<PickSomeone>` for answers, `<Pad>` to press or hold, `<LookUp>` when the show is on the TV, `<Won>` afterwards. 48 points at least for anything you tap.
- When the game is over, `view` keeps being drawn above the hub's results bar: show the winner enjoying it, or the standings with `<Board>`.
- Calm mode (`table.calm`): fades instead of movement, no shaking, no flashing.

## Sound

`tone`, `hiss`, the instruments (`bell`, `marimba`, `tuba`, `brass`, `pluck`), `tune`, `drone` and the ready-made `fx` are made with Web Audio, so there is nothing to download. All take `at`, seconds from now. On the TV they go through the hub's mute button. A phone screen that makes noise calls `usePhoneSound()`, and a game that *depends* on phone sound starts with `<SoundCheck>`. A phone that can't be heard must still be able to play: say on its screen what the others hear.

Background music comes from a small band in `music.ts`: `useMusic(table, "lake", mood)` in the TV component. Songs: lake (surf), bossa, tiptoe (sneaky), kitchen (funky), oompah (small town parade), toytown (wind-up shop), walk (jazz), tango, night (almost nothing). Moods: `easy`, `tense` (muffled bass and a clock, for the seconds before a reveal), `soft` (for reading). Give your game one song, switch to `tense` when hands are off, and pass `null` where silence is funnier or people have to listen.

Everything a sound says must also be visible.
