# Euchre

Four chairs, two teams, phones as hands, the TV as the table. It plugs into the hub like every other game: see [HUB.md](HUB.md).

## The rules it plays

24 cards, nines to aces. Partners sit across from each other. The first black jack deals.

| What | Here |
| --- | --- |
| Playing to | 10 (5 or 15 on the box) |
| Three or four tricks | 1 point |
| All five | 2 |
| All five, alone | 4 |
| Euchred | 2 for the other side |
| Everyone passes twice | The dealer has to name a suit ("stick the dealer", on by default). Off: a new deal |
| The last hand | Only the winner's points count. There is no win by two |

House rules on the box, all off by default:

- **Farmer's hand:** three nines or tens may be swapped for the three spare cards, once a hand.
- **Order your partner, go alone:** telling your own partner to pick it up means playing without them.
- **No suit, no call:** you need a card of the suit you call. The left bower doesn't count, because it isn't trump until the call is made.
- **Defend alone:** one defender may take on a loner. Stopping them is worth 4.

When somebody goes alone, the player to the dealer's left leads as always, or the next one round if that chair is sitting out.

## Where things are

| File | What it does |
| --- | --- |
| `src/games/euchre/cards.ts` | Suits, bowers, who beats whom, what may be played |
| `src/games/euchre/engine.ts` | The rules, seat against seat. No clock, no names, no hub |
| `src/games/euchre/view.ts` | What one seat may know. The only place that decides it, for phones and computer players alike |
| `src/games/euchre/rules.ts` | Fits the engine to the hub: clocks, who is who, results |
| `src/games/euchre/bot.ts`, `solver.ts` | Computer players and the Hint button |
| `src/games/euchre/words.ts` | Every sentence that TV and phone share |
| `src/games/euchre/Tv.tsx`, `Phone.tsx`, `Room.tsx`, `sounds.ts` | What you see and hear |
| `src/games/euchre/pocket.tsx` | The whole table on every phone, for rooms without a TV |

How long things stay on the TV is in `MOMENT` in `rules.ts`, and on phones alone in `POCKET_MOMENT`. The rules are the same.

## Computer players

They get the same view as a phone in their chair, so they can't peek. **Easygoing** plays by rules of thumb, forgets what has been played and slips up now and then. **Solid** does the same without the slips. **Card shark** deals the cards it can't see many times over, in ways that fit what everybody has called and played, and takes the move that wins most often.

To see how a change to them turns out:

```
npx tsx scripts/euchre-arena.ts --games 400 --a sharp --b normal
```

## Trying it

`npm run dev`, then `/lab/euchre?start=1&players=2` shows a TV and phones side by side.

Tests: `npx vitest run tests/euchre` for the rules, the views, the clock and the computer players, and `GAME=euchre npx vitest run tests/hub/games.test.ts` for the checks every game has to pass.
