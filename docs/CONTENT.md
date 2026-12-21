# Adding questions

Every question in Trust Issues lives in a JSON file under `content/packs/`. The code never mentions a question. Add a file, run one command, redeploy, and your questions are in the game.

## The two-minute version

1. Copy `content/packs/_family-template.json` to `content/packs/family.json`. Files that start with an underscore are ignored, so the copy has to lose it.
2. Edit the questions. Keep every `id` unique.
3. Run `npm run content`. It checks every pack and tells you, in plain words, what is wrong and where.
4. Commit and push. Vercel redeploys on its own.

To check a single file while you write: `npx tsx scripts/check-pack.ts content/packs/family.json`.

## What a pack looks like

A pack is one object with a header and up to five lists. Leave out any list you don't need.

```json
{
  "pack": { "id": "family", "name": "Our family pack", "description": "Optional." },
  "fib": [],
  "trivia": [],
  "polls": [],
  "who": [],
  "scales": []
}
```

An `id` uses lowercase letters, digits and dashes, and must be unique across **all** packs. A prefix such as `fam-` keeps yours out of the way of the starter pack.

## The five kinds of question

### Fib (`fib`): a true fact with a blank

Players write fake answers, then hunt for the real one.

```json
{
  "id": "fam-fib-first-car",
  "category": "Family History",
  "prompt": "Grandpa's first car was a ____ that he bought for forty dollars.",
  "truth": "milk truck",
  "accept": ["milk van", "a milk truck"],
  "decoys": ["hearse", "golf cart", "tractor", "police car"],
  "note": "He drove it to his own wedding.",
  "source": "Ask Grandpa."
}
```

| Field | Rules |
| --- | --- |
| `category` | Up to 30 characters. Shown on the TV as a label above the question. |
| `prompt` | Up to 190 characters, with exactly one blank written as four underscores: `____`. |
| `truth` | Up to 40 characters, the same limit players have for their lies. |
| `accept` | Optional. Other spellings of the truth. A player who types the truth, or one of these, as their "lie" is asked to try again. |
| `decoys` | At least three plausible fakes, up to 40 characters each. The game uses them when the room is small or someone doesn't write a lie, so that there are always enough choices. None may match the truth. |
| `note` | Optional, up to 200 characters. A line the TV shows after the reveal. This is where the joke or the "wait, really?" goes. |
| `source` | Optional. Where you checked the fact. Never shown in the game. |

What makes a good one: the truth should be short, concrete and surprising, and the blank should be a thing you could plausibly fake. "The national animal of Scotland is the ____" works because a wrong answer sounds as likely as the right one. Avoid blanks that are numbers or years (every lie looks the same) and facts that half the room already knows.

Family facts are the best Fibs you will ever play. Nobody can look them up and everyone has an opinion.

### Trust Fall (`trivia`): multiple choice

Players see only the category, bet on whose brain they trust, then everyone answers.

```json
{
  "id": "fam-tf-dog",
  "category": "Family Pets",
  "question": "What was the name of the family's first dog?",
  "options": ["Biscuit", "Captain", "Mabel", "Dog"],
  "answer": 0,
  "note": "Captain was the cat."
}
```

| Field | Rules |
| --- | --- |
| `category` | Up to 30 characters. It is the only thing players see when they place their bet, so make it say something: "80s Movies" beats "Entertainment". |
| `question` | Up to 170 characters. |
| `options` | Exactly four, up to 44 characters each, all different. |
| `answer` | The position of the right option, counting from 0. So `0` is the first option and `3` is the last. |
| `note`, `source` | Optional, as for Fib. |

The round rewards knowing who knows what, so vary the categories. A room should be able to say "that one is obviously for Aunt Carol".

### Read the Room: polls (`polls`)

Everyone answers honestly, then predicts the room's most popular answer.

```json
{
  "id": "fam-poll-trip",
  "prompt": "Where should the next family trip be?",
  "options": ["A beach", "A cabin in the mountains", "A big city", "Nowhere. Stay home."]
}
```

`prompt` up to 140 characters. Three to five `options`, up to 44 characters each. There is no right answer and no survey data: the ranking is whatever this room says tonight. Good polls split the room. If one option is obviously going to win, the prediction is too easy.

### Read the Room: who here (`who`)

Everyone votes for a player, then predicts who the room picked.

```json
{ "id": "fam-who-story", "prompt": "Who here tells the same story at every single gathering?" }
```

Just a `prompt`, up to 140 characters. The game supplies the players as the options. Keep these affectionate. The reveal names a person on the TV in front of their family, so "most likely to get lost" lands better than anything that would sting.

### Read the Room: ratings (`scales`)

Everyone rates something from 1 to 10, then predicts the room's average.

```json
{ "id": "fam-scale-competitive", "prompt": "How competitive is this family?", "low": "Just for fun", "high": "Blood sport" }
```

`prompt` up to 140 characters. `low` and `high` label the two ends of the slider, up to 28 characters each.

## How many questions a game uses

| Kind | Full game | Short game |
| --- | --- | --- |
| Fib | 3 | 2 |
| Trust Fall | 3 | 1 |
| Poll | 1 | 1 poll or 1 who here |
| Who here | 1 | (see left) |
| Rating | 1 | 0 |

The Dilemma and the Rat need no content. Questions are drawn at random from every pack together. The TV remembers what it has shown and avoids repeats in later games on the same laptop, and starts over once a kind runs out.

There is no setting to play one pack on its own. If you want an evening of nothing but family questions, move the starter files out of `content/packs/` (or put an underscore in front of their names) and make sure what is left has at least the numbers in the table above.

## Common mistakes the checker catches

- A missing or doubled blank in a Fib prompt.
- A decoy that is the same as the truth, or two identical decoys or options.
- An `id` that another pack already uses.
- Text over the length limit. The limits exist so that everything fits on a phone and reads from a couch.
- Broken JSON, usually a missing comma or a trailing one after the last item.

## Writing questions that play well

- **Read it out loud.** The host will. If it is a mouthful, shorten it.
- **Short answers.** Lies and truths share a 40-character limit so that every choice fits on a phone screen.
- **Check your facts.** A Fib whose "truth" is wrong starts an argument that the game cannot settle. Put where you checked it in `source`.
- **Mix easy and odd.** The game is meant for people who are not great at trivia. A question that one person in the room is sure of is ideal for Trust Fall, because the rest can bet on them.
- **Keep it kind.** This is a game about lying to people you love, in that order of importance.
