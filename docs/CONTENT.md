# Adding questions

Every question in Trust Issues lives in a JSON file under `content/packs/`, and everything the host says lives in `content/audio/`. The code never mentions a question. Add a file, run one command, redeploy, and your questions are in the game.

## The two-minute version

1. Copy `content/packs/_family-template.json` to `content/packs/family.json`. Files that start with an underscore are ignored, so the copy has to lose it.
2. Edit the questions. Keep every `id` unique.
3. Run `npm run content`. It checks every pack and tells you, in plain words, what is wrong and where.
4. Commit and push. Vercel redeploys on its own.

To check a single file while you write: `npx tsx scripts/check-pack.ts content/packs/family.json`.

## What a pack looks like

A pack is one object with a header and up to ten lists. Leave out any list you don't need.

```json
{
  "pack": { "id": "family", "name": "Our family pack", "description": "Optional.", "ages": "all" },
  "fib": [],
  "trivia": [],
  "polls": [],
  "who": [],
  "scales": [],
  "memos": [],
  "faces": [],
  "sorts": [],
  "gifts": [],
  "pitches": []
}
```

An `id` uses lowercase letters, digits and dashes, and must be unique across **all** packs. A prefix such as `fam-` keeps yours out of the way of the starter pack.

`ages` says who the pack is for. A show only ever draws from packs for the ages chosen in the lobby.

| `ages` | Used in |
| --- | --- |
| `"teens"` | Shows for 15 and up. This is what you get if you leave it out. |
| `"kids"` | Shows for 5 and up. |
| `"all"` | Both. Handy for family questions that a six-year-old can answer too. |

A pack can also belong to a time of year, with `"season": "christmas"`, `"new-year"` or `"halloween"` in its header. Its questions only turn up between 1 and 28 December, between 29 December and 2 January, or in the second half of October, and then for about half of the rounds, as long as there are ones that nobody has seen. The dates are in `SEASONS` in `src/game/constants.ts`. The host can switch it off in the lobby.

The packs that come with the game and start with `kids-` are for 5 and up. They keep to words a child knows, answers that can be typed with small thumbs, and facts that are fun for the adults in the room as well.

## The kinds of question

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

### Wrong Memo (`memos`): two questions that almost match

Everyone gets one question and one player secretly gets the other. The game picks which is which. After everyone has answered, the TV shows the common question and all the answers.

```json
{ "id": "fam-memo-late", "a": "Name something you'd bring to Grandma's house.", "b": "Name something you'd hide from Grandma." }
```

`a` and `b` are up to 110 characters each. The trick is the overlap: a good pair has a few answers that fit both, so the odd one out has a chance, and a few that only fit one, so the room has something to argue about. If every answer to `b` looks absurd next to `a`, it's over in a second. If they all fit, nobody can tell.

### Straight Face (`faces`): a setup for a punchline

```json
{ "id": "fam-face-toast", "prompt": "The worst way to begin a toast at a family wedding:" }
```

Just a `prompt`, up to 130 characters. Everyone finishes it, the room votes, and then has to work out who wrote the winner. Open setups work best. If only one answer is funny, everyone writes it.

### Sort Yourself Out (`sorts`): two piles

```json
{
  "id": "fam-sort-cousins",
  "title": "Cousin or pet?",
  "left": { "label": "Cousin", "emoji": "🧑" },
  "right": { "label": "Pet", "emoji": "🐶" },
  "items": [
    { "text": "Biscuit", "side": 1 },
    { "text": "Captain", "side": 0, "note": "Short for Captain Rodney James." }
  ]
}
```

| Field | Rules |
| --- | --- |
| `title` | Up to 44 characters. A question with two answers. |
| `left`, `right` | A `label` of up to 18 characters and one `emoji` each. |
| `items` | At least 20, so that no two games deal the same hand. A game uses 16. Each has a `text` of up to 26 characters and a `side`: `0` for left, `1` for right. |
| `note` | Optional, up to 110 characters. Shown if it turns out to be one of the things that fooled people. |

Aim for a rough balance between the two piles, and include several that sound like they belong on the other side.

### White Lie Elephant (`gifts` and `pitches`): what's in the boxes

```json
"gifts": [
  { "id": "fam-gift-casserole", "name": "Grandma's casserole dish, full", "emoji": "🥘", "good": true },
  { "id": "fam-gift-exercise-bike", "name": "The exercise bike nobody wants", "emoji": "🚲", "good": false }
],
"pitches": ["It's been in the family for years.", "You'd be doing me a favour."]
```

| Field | Rules |
| --- | --- |
| `name` | Up to 44 characters. Only its owner sees it until the boxes are opened. |
| `emoji` | One emoji, which sits in the open box. |
| `good` | `true` for treasure, `false` for junk. It should be obvious which it is. Keep the two roughly level. |
| `pitches` | Ready-made lines of up to 60 characters for people who can't think of one. Each has to work for treasure **and** for junk, or it gives the game away. |

### Questions phones ask their owner (`content/secrets.json`)

While people wait in the lobby, each phone asks its owner up to three quick questions about themselves. The answers come back in The Lie Detector, as they were or bent out of shape. These live in one file of their own, because they are not a game.

```json
[
  { "id": "s-tv", "ages": "all", "kind": "yesno", "ask": "Have you ever been on TV?", "yes": "{name} has been on TV.", "no": "{name} has never been on TV." },
  { "id": "s-alarms", "ages": "teens", "kind": "count", "ask": "How many alarms are saved in your phone?", "max": 60, "say": "Alarms saved in {name}'s phone: {n}." },
  { "id": "s-decade", "ages": "teens", "kind": "pick", "ask": "You have to move to another decade. Which one?", "options": ["The 1920s", "The 1960s", "The 1980s"], "say": "If {name} had to move to another decade, it would be this one: {x}." }
]
```

The best ones are things the family doesn't already know, could argue about, and would laugh at either way. Word a count so that it also works for the number 1. Check the file with `npx tsx scripts/check-secrets.ts content/secrets.json`.

## How many questions a show uses

| Kind | Full show | Short show |
| --- | --- | --- |
| Fib | 2 | 1 |
| Read the Room | 1 or 2, each a different kind | 0 or 1 |
| Trust Fall, Wrong Memo, Straight Face | 1 or 2 each | 0 or 1 each |
| Sort Yourself Out | 1 | 0 or 1 |
| White Lie Elephant | 1, with a box per player | 0 or 1 |
| One More Door, Hot Goods, Hide and Sneak | 1 or 2 each, no content needed | 0 or 1 each |
| The Dilemma | 1, no content needed | 0 or 1 |
| The Lie Detector | 1, always last. Borrows Fib facts for people it knows too little about | 1 |

That is with all eleven games switched on. Switching games off in the lobby makes the others come round more often.

**Repeats.** Questions are drawn at random from every pack together, but anything that has never been played goes first. The server keeps the list (the `ti_seen` table), so it doesn't matter which laptop or which room played it. Once everything of a kind has been played, the ones from longest ago come back first. New questions you add therefore turn up quickly. To start afresh, empty the `ti_seen` table in the Supabase dashboard.

There is no setting to play one pack on its own. If you want an evening of nothing but family questions, move the starter files out of `content/packs/` (or put an underscore in front of their names) and make sure there is at least one of every kind you leave switched on, and preferably as many as the table above.

## Common mistakes the checker catches

- A missing or doubled blank in a Fib prompt.
- A decoy that is the same as the truth, or two identical decoys or options.
- An `id` that another pack already uses.
- Text over the length limit. The limits exist so that everything fits on a phone and reads from a couch.
- Broken JSON, usually a missing comma or a trailing one after the last item.

## The host, the music and the sound effects

These live in `content/audio/` and are recorded with ElevenLabs while the site builds (see the README). A clip is recorded once and then reused until the text, the voice or the prompt behind it changes, so editing one line costs one line.

**`host.json`: what Polly says.**

- `voice` is the ElevenLabs voice: a `name` for your own reference, the voice's `id`, the `model`, and `stability` from 0 (all over the place) to 1 (steady). To change the voice, paste another voice ID from your ElevenLabs library. Every line is then recorded again.
- `lines` has a list for each moment. With more than one line in a list, the game rotates through them. Add as many as you like, but keep at least one.
- `kids` has gentler versions of some of those lists, under the same names. In a show for 5 and up they are used instead of the ones in `lines`, so if you rewrite a line that is in both, rewrite it twice.
- `cast.join` is the greeting for each character, in the same order as `src/components/cast/members.tsx`. The other entries in `cast` are recorded once per character, with `{alias}` replaced by the character's name.
- Words in `[square brackets]` are stage directions, such as `[whispers]`, `[sighs]` or `[deadpan]`. They are acted out, never spoken, and never shown in captions.
- Keep lines short. A reveal stays on screen for 5 to 14 seconds, a repeat title card for 7, and only 5 when another round of the same game follows (the `intro.again` lines). The length of every recorded line is in `/audio/report.json` on your site.

Questions are read aloud as well. Those recordings come from the packs by themselves, so a new question gets a voice on the next deploy.

**`effects.json` and `music.json`: everything else you hear.** Each entry has a `prompt` that describes the sound, a length in `seconds` and a `gain` (its volume, from 0 to 1). Change a prompt and the next deploy records a new version. Music loops, so ask for something steady without a big ending.

To hear changes before you deploy, run `ELEVENLABS_API_KEY=… npm run audio` and then `npm run dev`.

## Writing questions that play well

- **Read it out loud.** The host will. If it is a mouthful, shorten it.
- **Leave room for the voice.** Polly reads the question aloud while people think. Unusual abbreviations and symbols trip her up, so write "ten percent" and not "10%".
- **Short answers.** Lies and truths share a 40-character limit so that every choice fits on a phone screen.
- **Check your facts.** A Fib whose "truth" is wrong starts an argument that the game cannot settle. Put where you checked it in `source`.
- **Mix easy and odd.** The game is meant for people who are not great at trivia. A question that one person in the room is sure of is ideal for Trust Fall, because the rest can bet on them.
- **Keep it kind.** This is a game about lying to people you love, in that order of importance.
