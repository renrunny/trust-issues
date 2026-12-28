# The party games' shared pieces

`docs/HUB.md` is the contract for every game. This folder is what our own original party games share on top of it. It holds no game and has no `meta.ts`, so the shelf ignores it.

| Import from | What |
| --- | --- |
| `@/party/rules` | Pure helpers for `rules.ts`: `zeros`, `pay`, `present`, `allIn`, `standings`, `names`, `clamp`, `fairTime`. |
| `@/party` | Client side only: the live clock, the synthesiser, a small band, and the TV and phone pieces below. |
| `@/party/row` | Pure: the order on the stools. |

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

- `Backdrop` (a full export of the client) paints the whole TV behind the hub's frame. Build it from `<Place>` and `<Paint>`: they use the scene's coordinates and stay under the scene whatever the shape of the window, so nobody ends up standing in the trees on a 16:10 laptop. The hub's title, code and player row sit on top of it, so keep the top 5rem and the bottom 7rem calm and dark enough for white text.
- `<Scene>` is the game's part of the TV with its own coordinates, 1216 x 528. `<At x y>` stands somebody on it. Move things with `useFrames` and refs (`place(x, y)`), not with state.
- Everything that moves gets its own layer (`<Paint moves>`, `<At>`) and is moved with `style.transform` only. Changing a font size, a path or an attribute of a big drawing on every frame repaints the whole TV and an old laptop drops to ten frames a second. Size with `scale()`.
- `<Line>`, `<Say>`, `<Gain>`, `<Board>`, `<Rounds>`, `<CountUp>` for words and numbers, `<NameTag>` for names: it finds the size at which "Christopher" fits. `shortName` (from `@/party/rules`) turns "Aunt Theresa" into "Theresa" where there is no room.
- On phones: `<Ask>` for a question, `<Choice>` and `<PickSomeone>` for answers, `<Pad>` to press or hold (`drum` when every finger counts; `onUp(true)` when the phone took the finger away, for a call or the lock button, so don't count that as letting go), `<LookUp>` when the show is on the TV, `<Won>` afterwards. 48 points at least for anything you tap.
- An answer that can be changed goes through `useWish`: it shows the tap at once and makes sure that the last tap wins, also on bad Wi-Fi. Never send such a move directly.
- When the game is over, `view` keeps being drawn above the hub's results bar: show the winner enjoying it, or the standings with `<Board>`.
- Calm mode (`table.calm`): fades instead of movement, no shaking, no flashing.

## Without a TV

Games for phones alone (`docs/HUB.md`, "Without a TV") draw one `Pocket` screen. `pocket.tsx` has the pieces, `row.ts` knows who sits beside whom.

- `<PocketPlace colour>` paints behind the whole phone, the hub's bar included. `<PocketScene h>` is a stage from edge to edge, 390 units wide; without `h` it takes the room that is left and tells its children how high that is. `<At>`, `<Paint>`, `place()`, `useFrames` and `<NameTag>` work on it as they do on the TV.
- `<StoolRow>` is everybody in the order they sit, with a word or a number under each name. `<PocketBoard>` is the standings for eight. `<LayDown>` shows in which order to put the phones side by side.
- `rowOf`, `sidesOf` and `gapsOf` are for the rules too.
- One picture across several phones: every phone draws the same scene from the same plan and the same clock (`usePlayhead`), shifted by its place in the row. Phones are not equally wide and have edges, so let things cross a gap at full speed and never rest on one.
- `<Words w h most>` sets a sentence or two as large as they fit into a box and breaks the line where a sentence ends, so that the second half of a joke has a line to itself.
- What the neighbours must not see is shown only while a thumb is on it.
- A button that opens a sheet has its second tap swallowed for about 400 ms, or a double tap presses whatever lies under the thumb now.

## Sound

`tone`, `hiss`, the instruments (`bell`, `marimba`, `tuba`, `brass`, `pluck`), `tune`, `drone` and the ready-made `fx` are made with Web Audio, so there is nothing to download. All take `at`, seconds from now; use it for the notes of a tune, not for things seconds ahead: a pause can't call them back, a beat of `useBeats` can wait. A sound that goes on (an engine, a crowd) is `useDrone`, which stops by itself when the game is paused. On the TV they go through the hub's mute button. A phone screen that makes noise calls `usePhoneSound()` (only those: on an iPhone it stops whatever music that phone was playing), and a game that *depends* on phone sound starts with `<SoundCheck>`. A phone that can't be heard must still be able to play: say on its screen what the others hear.

Background music comes from a small band in `music.ts`: `useMusic(table, "lake", mood)` in the TV component. Songs: lake (surf), bossa, tiptoe (sneaky), kitchen (funky), oompah (small town parade), toytown (wind-up shop), walk (jazz), tango, night (almost nothing). Moods: `easy`, `tense` (muffled bass and a clock, for the seconds before a reveal), `soft` (for reading). Give your game one song, switch to `tense` when hands are off, and pass `null` where silence is funnier or people have to listen.

Everything a sound says must also be visible.

## What the first review taught us

An art director and a tester took Hang On To Me apart. What they found is worth checking in every game.

**The big moment**
- It is a scene with shots, not one pile of movement: anticipation, the hit, a held beat of about two seconds in which only the reactions move, then the points.
- Reveal in the order that builds. The piece that decides everything comes last, after an extra half second with the music gone.
- Words must not give away the picture. The line that tells what happened comes after it has happened.
- The thing that hits somebody has to touch them on screen, and nobody may react before it does.
- The disaster is the funniest result, so it gets a show of its own. A screen on which nothing changes for five seconds is broken.
- A success needs an event too, not five seconds of the same bobbing.

**True at a glance**
- Every sentence has to be true in every case: with nobody, with one, with everybody, with ties, with somebody who tapped nothing. Say "everybody" only when it was everybody. Never write out a number that a clock beside it contradicts.
- A special rule that matters now is said again now, on the phone, where the decision is made.
- Somebody who tapped nothing is still on screen and still looks good.

**Phones**
- Buttons stay where they are for as long as a thumb may be on its way: same buttons, same order, pressed instead of gone, a hint that keeps its height.
- A reason why something can't be tapped has to be readable. Grey out the picture, not the words.
- A tap in the last moment is either counted or answered, in every round, also in the late ones with extra rules.

**The rest**
- Names: "Grandma Jo", "Christopher" and "Aunt Theresa" at a table of four must be readable in full, on the TV and on the phone.
- Use the room there is. At four people the characters are big; at ten they are in two rows and still have names.
- Calm mode shows still pictures that fade into each other. Nothing travels across the screen. CSS transitions are off in it and CSS animations jump to their end, so everything rests in its base style: a real fade has to come from `useFrames` or `element.animate`.
- Whatever a reveal shows is already on the page before the hit, and `useFrames` switches it on by the clock. When React or a CSS transition does it, a slow laptop lifts the lid over an empty plate.
- Scenery must not jump, run backwards or show its seams between two steps. Between scenes: a short wipe or fade.
- The hub's bar already says who won. The last screen shows them enjoying it in the game's own world, with everybody else around them.
- Somebody can leave at any moment: `waiting()` and "everybody is in" must not count them.
