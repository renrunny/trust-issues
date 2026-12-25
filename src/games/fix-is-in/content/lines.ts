/**
 * Every line said over a race, a replay, or into somebody's ear.
 *
 * The voice is a county fair commentator who has seen all of this before and
 * was told to stay neutral. Dry, short, kind. Never an exclamation mark. A
 * ribbon is what the favorite wears, so nothing else is called one.
 *
 * What goes in the braces:
 *   {a} {b}    racers. Some have no feet, so nobody ever "loses a shoe". If a
 *              line names no person, the first {a} may come out as "Gran's
 *              Lefty", so it has to stand where that reads well.
 *   {who}      people, any number of them: "Ana" or "Ana and Bo". Only where
 *              the verb works for both.
 *   {one}      exactly one person. A line with {one} is skipped for two.
 *   {owner}    whoever picked the racer that got tripped, any number.
 *   {owner1}   the same, but exactly one.
 *   {blamer}   an owner who blamed somebody while the race was on.
 *   {wrong}    whom they blamed, if it was somebody else.
 *   {trick}    "a banana", "a pillow" or "a wrong-way sign".
 *   {spot}     "hedge", "hay bale" and so on; always "behind the {spot}".
 *   {mine} {their}  my racer, and the racer of the person I'm talking to.
 *   {fav}      the favorite, unless it belongs to either of the two talking.
 *
 * A line's place in its list is its id for "this family has heard this one".
 * Change the words if you like, but only ever add at the end.
 */

export const LINES = {
  /* ---------------------------------------------------------------- */
  /* The race. At most 60 letters, braces included.                     */
  /* ---------------------------------------------------------------- */

  start: [
    "And they're off. Some of them in the right direction.",
    "They're off. Please keep your hands where we can see them.",
    "The gate is open. So far, everybody has noticed.",
    "They're running. That was the hard part.",
    "And off they go, as discussed.",
    "They're off. The snack stand has gone quiet.",
    "And they're off. I have a good feeling and no evidence.",
    "They're moving. If you see a banana, say something.",
    "Here we go. It's a fair race until further notice.",
    "They're off. The hedges look busy today.",
    "And they're running. The referee is at lunch.",
    "Off they go. All of them upright, which won't last.",
    "There's the bell. Everybody took it personally.",
    "They're off, and some of them already wish they weren't.",
  ],

  /** Somebody gets away best. */
  early: [
    "{a} leads early. That has never helped anybody.",
    "It's {a} out in front, and already looking back.",
    "Early lead for {a}. Everyone in the hedges took note.",
    "{a} goes ahead. Enjoy the view while it's there.",
    "Good start from {a}. Suspiciously good.",
    "{a} in the lead. I've seen how this story ends.",
    "{a} out front, running like the oven was left on.",
    "First place, {a}. It's a nice place. People visit.",
    "{a} leads, and {one} is trying to look relaxed.",
    "{a} in front. Don't get up yet, {who}.",
    "{a} has the lead. So far nobody has asked for it back.",
    "{a} sets the pace. It's a pace, all right.",
    "It's {a} first, which is a brave place to stand.",
  ],

  banana: [
    "{a} has met a banana. The banana won.",
    "{a} is down. There isn't a banana tree for miles.",
    "{a} is on the ground, next to some fruit.",
    "Fruit on the track. {a} found it first.",
    "Somebody dropped a banana exactly where {a} was going.",
    "Down goes {a}. Down goes {one}, in spirit.",
    "{a} skids, spins, and sits. A banana was involved.",
    "{a} takes a seat. The banana was saving it.",
    "A banana for {a}. There was no card with it.",
    "{a} has lost an argument with a banana.",
    "Bad news for {who}. It's yellow.",
    "{a} looks at the banana. The banana looks at {a}.",
    "{a} is down. I saw a white glove. I'll say no more.",
    "{a} leaves the ground. {a} returns to the ground.",
    "A peel. A pause. A very long look from {who}.",
    "{a} goes sideways. The banana stays where it was.",
    "Banana on the track. {a} has volunteered to remove it.",
    "That peel wasn't there this morning. {a} is there now.",
    "{a} slips. In fairness, that was a lovely banana.",
    "The peel has been taken in for questioning. {a} sits.",
    "One banana, {a}, zero witnesses.",
    "{a} has slipped on somebody's lunch.",
  ],

  nap: [
    "{a} has been handed a pillow, and has accepted it.",
    "{a} is asleep. In the middle of a race. In public.",
    "{a} is taking a nap. It looks like a good one.",
    "{a} is down, and snoring in tune.",
    "Quiet, please. {a} is asleep.",
    "{a} has gone to bed. The race hasn't.",
    "That's a pillow. That's {a} on top of it.",
    "{a} would like five more minutes.",
    "{a} is out cold, and very cozy.",
    "It's hard to nap at that speed. {a} managed.",
    "{a} has pulled over for the night.",
    "Someone tucked {a} in. It was almost kind.",
    "{a} is asleep. Somebody sang. I heard it.",
    "{a} is resting. {one} is not.",
    "Nap time for {a}. It wasn't on the schedule.",
    "That pillow didn't walk there by itself. {a} is asleep.",
    "{a} sleeps like somebody with nothing to win.",
    "If you're just joining us, {a} is asleep.",
    "{a} is horizontal. The others see an opportunity.",
    "Shouting won't help, {who}. {a} is dreaming.",
    "{a} is asleep, and somebody has fluffed that pillow.",
    "{a} is counting sheep. The sheep are ahead.",
  ],

  wrong: [
    "{a} has followed a sign. The sign was wrong.",
    "{a} took a left. There is no left.",
    "That arrow was pointing the other way a minute ago.",
    "{a} is heading for the petting zoo.",
    "{a} is lost. The track is a straight line.",
    "{a} is making great time in the wrong direction.",
    "Somebody turned a sign around. {a} trusted it.",
    "{a} is asking a cow for directions.",
    "{a} has gone to look at the tractors.",
    "{a} is behind the pie tent. The race is not.",
    "Wrong turn for {a}. The sign denies everything.",
    "{a} is taking the scenic route. It has no finish line.",
    "We've lost {a}. No, there. By the ducks.",
    "{a} is recalculating.",
    "{a} has found a shortcut to the parking lot.",
    "There goes {a}, confident and mistaken.",
    "{a} was doing well until the sign got involved.",
    "{a} is now leading a different race.",
    "The arrow said left. {a} is very polite.",
    "{a} will be back once somebody explains the fence.",
    "Turn around, {a}. {who} would like that too.",
    "{a} is touring the fair. The race goes on.",
  ],

  /** The mud did it, and nobody else. */
  slip: [
    "{a} slips in the mud. That one really was the mud.",
    "{a} is down. No crime this time. Just weather.",
    "The mud got {a}. We won't need the tape for that.",
    "{a} sits down in a puddle. Blame the sky.",
    "Mud one, {a} nothing.",
    "{a} slips all alone. It's almost refreshing.",
    "That was a puddle, {who}. Put the finger down.",
    "That was honest mud. {a} is in it.",
    "An accident. A real one. {a} seems surprised too.",
    "{a} slides. Everybody in the hedge says it wasn't them.",
  ],

  /** Back on the track after a mishap. */
  up: [
    "{a} is up again and won't be discussing it.",
    "{a} is back, and taking names.",
    "{a} is up. The mood is different now.",
    "{a} carries on as if nothing happened. It did.",
    "{a} is running again. Slightly dented.",
    "{a} is back. Never left, if anyone asks.",
    "Up gets {a}. You can breathe now, {who}.",
    "{a} is moving again, with less trust in the world.",
    "{a} gets up, looks at the hedge, and runs on.",
    "{a} is on the way again. The dignity will follow.",
    "{a} is back in it, by a generous definition of 'in.'",
    "{a} returns. The others were hoping not.",
  ],

  /** Back on the track after following the wrong sign. */
  back: [
    "{a} is back from the parking lot.",
    "{a} has found the race again. It had moved on.",
    "{a} returns, with a balloon.",
    "{a} is back on the track and blaming the map.",
    "{a} is back. It was nice out there, apparently.",
    "Welcome back, {a}. It's still a straight line.",
    "{a} rejoins the race, now with a corn dog.",
    "{a} is back, and won't say where from.",
    "{a} has returned. The cow was very helpful.",
    "And here's {a} again, coming from the wrong side.",
  ],

  /** {a} takes the lead from {b}. */
  pass: [
    "{a} goes past {b}. No eye contact.",
    "{a} takes the lead from {b}, who wasn't using it.",
    "New leader. {a}, by about one nose.",
    "{b} had the lead. {a} has it now. That's how it works.",
    "{a} goes in front. {b} has noticed.",
    "It's {a}. It was {b}. Keep up.",
    "{b} blinked. {a} leads.",
    "{a} leads, and {b} pretends that was the plan.",
    "{a} in front, and {one} is on the edge of the couch.",
    "The lead goes to {a}. {b} can visit it on weekends.",
    "{a} passes {b}, politely, on the outside.",
    "{a} takes over. {b} goes back to being second.",
    "{a} out in front now, where the trouble is.",
    "That's {a} past {b}. One of them enjoyed it.",
    "{a} has the lead. It's been everywhere today.",
    "{b} drops the lead. {a} was standing right there.",
    "A new name at the front, and the name is {a}.",
    "{a} passes. {b} looks for somebody to report it to.",
    "{a} goes by like the bus {b} was waiting for.",
    "Change at the front. {a} for {b}. No refunds.",
    "{a} leads. {b} had plans for that lead.",
    "{a} steals the lead. The legal kind of stealing.",
    "{a} gets by. {b} was busy being ahead.",
    "{a} leads. Look innocent, {who}.",
  ],

  /** {a} was well ahead and isn't anymore. */
  melt: [
    "{a} had a lead. It was lovely. It's gone.",
    "The lead {a} had is melting, and it isn't even warm.",
    "{a} is slowing down so that everybody gets a turn.",
    "What {a} had there turns out to be a loan.",
    "{a} was miles ahead. Miles aren't what they were.",
    "The gap {a} built is now open to the public.",
    "{a} is running out of lead and ideas.",
    "Somebody tell {a} the others are still running.",
    "That was a good lead. Say goodbye to it, {who}.",
    "{a} is being caught by absolutely everyone.",
  ],

  rocket: [
    "A rocket from the judges for {a}. Please stand back.",
    "That's a rocket. That's {a} attached to it.",
    "The judges give {a} a rocket. No lesson, just the rocket.",
    "{a} gets the rocket. The instructions are on fire.",
    "Last place comes with a rocket. {a} has opened it.",
    "There goes {a}, faster than {a} would like.",
    "{a} now has an engine. The others have questions.",
    "Something behind {a} is burning. It's supposed to.",
    "You wanted a miracle, {who}. We had a rocket.",
    "{a} was last. {a} is now also loud.",
    "The judges believe in second chances. {a} got a hot one.",
    "{a} has a rocket and no steering.",
  ],

  /** {a} is at the back. */
  last: [
    "{a} is last, but very consistent about it.",
    "At the back, {a}, having a nice time.",
    "{a} is saving energy. All of it.",
    "{a} is in no hurry, which is a bold choice here.",
    "{a} is still with us, somewhere behind the tent.",
    "{a} is at the back, where the scenery is.",
    "{a} is waiting for everyone else to get tired.",
    "Don't count {a} out. I did, but you shouldn't.",
    "{a} is last. Technically that's one of the places.",
    "{a} is studying the others from behind.",
    "{a} has fallen behind and brought a snack.",
    "Further back, {a} is running a race of one.",
    "Clap for {a}, {who}. It can't hurt.",
  ],

  /** {a} and {b} have been level for a while. */
  neck: [
    "{a} and {b}, side by side, both refusing to look.",
    "Nothing between {a} and {b} but hard feelings.",
    "{a}. {b}. {a}. {b}. I'll need a moment.",
    "You could put a sandwich between {a} and {b}. A thin one.",
    "{a} and {b} are now sharing a shadow.",
    "{a} and {b}, level. Neither of them enjoys it.",
    "{a} and {b} are close enough to argue.",
    "{a} level with {b}. Somebody will be rude soon.",
    "{a} or {b}. Pick one and shout.",
    "{a} and {b} would both like this lane, please.",
    "{a} by a whisker. {b} by the other whisker.",
    "{a} and {b}. Same speed, different excuses.",
  ],

  /** Not far to go. {a} leads. */
  stretch: [
    "The finish is in sight. {a} has seen it first.",
    "Last stretch. {a} leads, and can hear breathing.",
    "Nearly home. If you're going to shout, shout now.",
    "They can see the finish line. The finish line can see them.",
    "Final stretch. {a} would like it to be shorter.",
    "Home stretch. Everybody suddenly cares.",
    "Not far now. {a} in front, with company.",
    "The line is right there. It has been there all along.",
    "Last few yards. Nobody is being polite anymore.",
    "Here's the finish. {a} has first claim, for now.",
    "This is where {one} stops blinking.",
    "{a} can smell the finish line. It smells like popcorn.",
  ],

  /** The leaders reach the wet part of the second course. */
  mud: [
    "Into the mud they go. It's deeper than it looked.",
    "Here's the mud. Yesterday this was a road.",
    "They've reached the wet part. Nobody brought boots.",
    "The mud. Everyone slows down and regrets something.",
    "That brown patch is not chocolate. They know now.",
    "Everybody is wading. It still counts as running.",
    "Here come the puddles. One of them has a duck in it.",
    "Mud, as promised. The rain did good work.",
  ],

  /** The leaders reach the downhill part of the third course. */
  hill: [
    "Downhill now. Nobody is fully in charge of this.",
    "Here's the hill. Brakes were never discussed.",
    "They're going downhill, in the dark, on purpose.",
    "Downhill. The track is doing most of the running.",
    "This is the steep part. I just heard a 'whoa.'",
    "Over the top they go. It's all gravity from here.",
    "Downhill in the dark. What could anyone trip over?",
    "The hill. Everyone just got faster and less sure.",
  ],

  /** A racer nobody picked is doing well. */
  unpicked: [
    "Nobody picked {a}. {a} is aware of that.",
    "{a} is up there without a single fan. Brave.",
    "That's {a}, running for personal reasons.",
    "{a} is doing well. None of you believed. I have a list.",
    "Look at {a} go. Nobody here will benefit.",
    "If {a} wins this, it's going to be very quiet.",
    "{a} would like to thank no one.",
    "{a}, unpicked and unbothered.",
    "{a} is near the front, which helps nobody in this room.",
    "{a} is running well for somebody nobody invited.",
  ],

  /** For when nothing much is happening, which is when you should worry. */
  color: [
    "Somebody in the hedge just sneezed.",
    "I'm told all the signs are correct. I'm told a lot.",
    "Somebody has bought every banana at the fair.",
    "That hay bale was two yards to the left before.",
    "Nobody on the couch is making eye contact.",
    "The hedge just said 'shh.'",
    "I've been asked not to mention the hedge.",
    "The popcorn stand is closed. Someone is still in it.",
    "If the person next to you is smiling, ask why.",
    "The barrel by the fence is breathing.",
    "The safety inspector is here, eating a corn dog.",
    "Everything is fine. I wrote that down beforehand.",
    "The lost and found has eleven banana peels.",
    "The tent just moved. Tents don't do that.",
    "It's a clean race. I was asked to read that out.",
    "The referee has found a bench.",
    "A cow has wandered in. It has a better seat than I do.",
    "Today's race is brought to you by hay.",
    "There are more gloves out there than I'd expect.",
    "I count nine pillows on this track. We own two.",
    "Somebody just whispered 'now.' I didn't like it.",
    "The pie contest has been moved away from the track.",
  ],

  /** Two over the line at once, and nobody knows yet. {a} and {b} in no particular order. */
  photo: [
    "Too close to call. I'm not going to call it.",
    "That's a photo. Somebody get the photo.",
    "{a} and {b} together. We'll need the picture.",
    "I blinked. Nobody tell them I blinked.",
    "Could be {a}. Could be {b}. Give me a minute.",
    "Nobody move. We're developing the photo.",
    "Both of them think they won. One is mistaken.",
    "It's down to the photo. The photo is thinking.",
    "Hold your shouting, please. Keep it warm.",
    "We have a finish. We don't have an answer.",
    "{a}. {b}. One of them. Hang on.",
    "Everybody stop celebrating until we know who.",
  ],

  /** The photo is in: {a} beat {b}. */
  called: [
    "It's {a}. By a nose. Possibly a borrowed nose.",
    "It's {a}, by a crumb.",
    "It's {a}. {b} would like to see that photo again.",
    "The photo says {a}. The photo has no feelings.",
    "{a}, by the width of a napkin.",
    "{a} wins it by one eyebrow.",
    "We looked twice, and both times it was {a}.",
    "{a} takes it. {b} takes it badly.",
    "{a}, by less than anybody is comfortable with.",
    "First, {a}. Second, {b}. Third, a lot of noise.",
    "It's {a}. Get off the cushions, {who}.",
    "{a}. {b} was also there, for the record.",
  ],

  /** A clear win. */
  win: [
    "{a} is home. No photo needed. We took one anyway.",
    "It's {a}. {one} will now be unbearable.",
    "{a} wins, with time for a short speech.",
    "{a}. A popular win, in at least one chair.",
    "{a} crosses first. {b} gets a handshake.",
    "{a} is home first. Nobody touch the evidence.",
    "{a} wins. Congratulations, {who}, whatever you did.",
    "It's {a}. I can hear the judges clearing their throats.",
    "{a} wins by enough to be rude about it.",
    "{a}, over the line and straight to the snacks.",
    "{a} did it. I have a few questions.",
    "{a} wins, and nobody saw anything. Of course not.",
    "{a} first. The finish line never had a chance.",
    "That's {a}. {b} is already asking about a replay.",
  ],

  /** The winner had been on the ground, and not because of the mud. */
  comeback: [
    "{a} was on the ground, and {a} has won. Explain that.",
    "Somebody went to a lot of trouble for nothing. It's {a}.",
    "{a} wins, with grass stains.",
    "They tripped {a}, and {a} won anyway. Awkward.",
    "{a} got up and won. Some hedge feels very silly.",
    "Not even a crime could stop {a}.",
    "{a} wins. Whoever did that can sit down now.",
    "Fast, then flat, then first. {a}.",
    "{a} stopped for a rest and still won.",
    "First, {a}, with a bit of hedge still attached.",
    "{a} wins. The ground was only a visit.",
    "{a} fell, got up, and beat all of them. Annoying.",
  ],

  /** The winner had the rocket. */
  blast: [
    "{a} wins, still smoking slightly.",
    "{a} and the rocket win it. The rocket was steering.",
    "Last, then loud, then first. {a}.",
    "{a} wins. The rocket takes a bow.",
    "From last to first. {a} would like to thank the fuse.",
    "The rocket wins, with {a} along for the company.",
    "{a} wins, and is still going. Somebody open a gate.",
    "{a} wins. We'll need a new hedge.",
    "One win for {a}, and one for fireworks.",
    "{a} arrives first, and slightly toasted.",
    "{a} wins it on fumes. Real ones.",
    "The rocket knew the way. {a} wins.",
    "{a} wins. The finish line is on fire. It's fine.",
    "First, {a}. Second, the smell.",
  ],

  /** Nobody had picked the winner. */
  upset: [
    "{a} wins. Nobody picked {a}. Nobody gets the big prize.",
    "It's {a}, to the sound of complete silence.",
    "{a} wins. Please check if anybody clapped.",
    "Well. {a}. Not one of you.",
    "{a} has beaten everybody, including all of you.",
    "{a} wins it alone, and will be celebrating alone.",
    "First, {a}. Fans in the room, zero.",
    "{a} did this for {a}. You all had your chance.",
    "{a} wins. Look at your phones and think about it.",
    "The winner is {a}. Anyone. Anyone at all.",
  ],

  /* ---------------------------------------------------------------- */
  /* The replay. The culprit's name is on a sign by then.               */
  /* ---------------------------------------------------------------- */

  objection: [
    "There has been an objection.",
    "The judges would like a word.",
    "Let's see that again. Slowly.",
    "We had a camera in the hedge.",
    "Nobody leave. We have footage.",
    "We've found the tape. Somebody should sit down.",
    "The hedge has agreed to talk.",
    "For those who said 'it wasn't me.'",
    "Slow motion, please. And the good camera.",
    "Before anybody celebrates, a short film.",
    "One moment. Somebody left a camera running.",
    "And now, what the hedge saw.",
    "This part was not in the program.",
    "Hold your applause. We have the tape.",
    "Let's back up. No, farther than that.",
  ],

  /** One culprit, nothing special about it. */
  caught: [
    "{one}, with {trick}, behind the {spot}.",
    "{owner}, meet {one}.",
    "Good evening, {one}.",
    "{one}, everybody.",
    "That's {one}, being very quiet behind the {spot}.",
    "{one} brought {trick} from home.",
    "It was {one}. Stay in your seat, {owner}.",
    "{one}. We're surprised. Not very.",
    "That's {one}'s glove, {one}'s arm, and {one}'s face.",
    "{one} did this, then asked if everyone was okay.",
    "{one}. This will come up again at dinner.",
    "{one} thought that {spot} was bigger.",
    "Behind the {spot}, {one}, looking proud.",
    "{one}. The camera was on the whole time.",
    "{one} has a hobby, and this is it.",
    "And there's {one}, who said nothing all race.",
    "{one} would like to explain. Later.",
    "That's {one}. No further questions.",
    "{one}. And {a} has a family.",
    "{owner}, it was {one}. The rest of us will wait.",
    "Somebody say hello to {one}.",
    "{one}, caught in excellent lighting.",
    "{one} waved at the camera. That was a mistake.",
    "So. {one}. Do you want to tell {owner}, or should we?",
  ],

  /** The victim was the favorite. */
  favorite: [
    "{a} was the favorite. {one} took that personally.",
    "The whole room thought about it. {one} did it.",
    "{one} did everybody a favor. Not you, {owner}.",
    "{one} looked at the favorite and saw a problem.",
    "Thank {one}, if you like. {owner} won't.",
    "Being the favorite has a price. This is {one}.",
    "Everyone hoped somebody else would do it. {one} did.",
    "The favorite, and what {one} thinks of favorites.",
  ],

  /** The victim belonged to whoever was ahead on points. */
  leader: [
    "{owner1} was winning. {one} noticed.",
    "{one} has been checking the scores.",
    "It's lonely at the top, {owner}. Here's {one}.",
    "{one} did the math, and then did this.",
    "{owner1} is in first place. That's the whole motive.",
    "Nothing personal, {owner}. {one} can count, that's all.",
    "This is what {one} thinks of the standings.",
  ],

  /** The owner of the victim had tripped the culprit's racer before. */
  revenge: [
    "{owner} started it. {one} finished it.",
    "{one} has not forgotten the last time.",
    "{one} sends this back to {owner}, with interest.",
    "Now you're even, {owner}. {one} kept count.",
    "What goes around is {one}, behind the {spot}.",
    "{owner}, remember what you did? {one} does.",
    "{one} waited a whole race for this.",
  ],

  /** The culprit has done this to the same person before. */
  again: [
    "{one}. Again.",
    "{owner}, it's {one}. Again. Maybe you two should talk.",
    "Same {one} as last time.",
    "{one} has a type. It's {owner}.",
    "You'll never guess, {owner}. You will. It's {one}.",
    "{one}, back by nobody's request.",
  ],

  /** The culprit's own racer went on to win. */
  profit: [
    "{one} did this, and then won. Make a note.",
    "I'm sure it's a coincidence that {one} won.",
    "{one} cleared the road, and then used it.",
    "And who won the race? That's right. {one}.",
    "{one} calls this strategy.",
    "It wasn't luck, then. It was {one}.",
  ],

  /** The victim won anyway. */
  useless: [
    "{one} did all this, and {a} won anyway.",
    "All that work, {one}, and {a} still won.",
    "{one} tripped the winner. The winner barely noticed.",
    "{one} spent {trick} on this and wants it back.",
    "A great deal of effort from {one}. No result.",
    "{one} did what could be done. It wasn't enough.",
  ],

  /** The phone had just handed the culprit a promise to make to {owner1}. True whether or not it was read out loud. */
  broke: [
    "{one} had a promise and {trick}, and used one of them.",
    "{one} had a kind word for {owner1}. And then this.",
    "{owner1}, that was the deal. This is {one}.",
    "{one} promised. The tape doesn't do promises.",
    "About that promise, {one}.",
    "{one} gave {owner1} a promise. It lasted a minute.",
    "Step one, a promise. Step two, {trick}. Classic {one}.",
    "{one} and {owner1} had an understanding. {one} didn't.",
    "{owner1}, never trust {one} near a {spot}.",
    "{one} said {owner1} was safe. {one} says a lot of things.",
    "That was {one}'s word. This is {one}'s glove.",
    "Nice promise, {one}. We all enjoyed it.",
  ],

  /** Nobody had picked the victim. */
  stray: [
    "Nobody had picked {a}. {one} did it anyway.",
    "{a} had no fans, and now has one enemy. {one}.",
    "{one} tripped a complete stranger.",
    "This helped nobody at all. Well done, {one}.",
    "{one}. Why? {a} wasn't even with anyone.",
    "{a} asked for nothing. {one} brought {trick}.",
  ],

  /** The owner blamed somebody during the race, and was wrong. */
  wronged: [
    "{blamer} blamed {wrong}. It was {one}.",
    "{wrong} is owed an apology. {one} is not.",
    "{blamer} was so sure about {wrong}. Hello, {one}.",
    "Sorry, {wrong}. It was {one} all along.",
    "{blamer} pointed at {wrong}. {one} let that happen.",
    "{one} did it, and watched {wrong} take the blame.",
    "Close, {blamer}. Not {wrong}. {one}.",
    "It was {one}. {wrong} can stop looking hurt now.",
    "Wrong person, {blamer}. Say sorry to {wrong}.",
    "{wrong} was blamed for this. {one} said nothing.",
  ],

  /** The owner blamed somebody during the race, and was right. */
  nailed: [
    "{blamer} said it was {one}. It was {one}.",
    "Correct, {blamer}. It was {one}.",
    "{blamer} called it. {one} has gone quiet.",
    "No surprise for {blamer}. It was {one}.",
    "{one} was blamed for this. Fair enough.",
    "Yes, {blamer}, it was {one}. You can stop pointing.",
    "{blamer} knows {one} far too well.",
    "{one} did it, and {blamer} didn't need the tape.",
  ],

  /** Two or more after the same racer. */
  pair: [
    "Same {spot}, same idea. {who}.",
    "{who}, behind one {spot}. It only counts once.",
    "{who} bumped into each other back there.",
    "It was crowded behind the {spot}. {who}.",
    "Not a gang. Just bad planning. {who}.",
    "{who}. Nobody had told anybody.",
    "You're popular, {owner}. Ask {who}.",
    "{who}. One of you would have been plenty.",
    "{who} had the same plan, and got in each other's way.",
    "Excuse me. Excuse me. Sorry. {who}.",
    "{who} should really talk more.",
    "One {spot}. {who}. No room for anybody else.",
  ],

  /** The last picture: who touched nothing. */
  clean: [
    "{who} did nothing. We checked twice.",
    "{who} stayed clean. We're not sure how to feel.",
    "Not guilty, for once: {who}.",
    "{who} sat still the whole race. Suspicious.",
    "And {who}, who behaved. Odd.",
    "Clean hands: {who}. Take a picture, it's rare.",
    "Nothing on {who}. We kept looking.",
    "{who} saw everything and touched nothing.",
    "No footage of {who} at all. Very clever or very good.",
    "{who} kept both hands in both pockets.",
  ],

  /** Won without touching anybody. The board says what it pays, so no numbers here. */
  halo: [
    "{who} won it clean. That pays extra, and there's a halo.",
    "An honest win for {who}. They exist.",
    "{who} won without touching anyone. That pays extra.",
    "A clean win for {who}. The hedge is speechless.",
    "{who} just ran a race. Imagine that.",
    "{one} won and has nothing to hide. Unbearable.",
    "{who} won, with both hands visible the whole time.",
    "First place, clean hands. {who}, please teach the others.",
  ],

  /** Everybody chose nobody. */
  allclean: [
    "We checked every hedge. Nobody did anything. Who are you?",
    "No crimes today. The hedge is disappointed.",
    "Everyone behaved. We apologize for the inconvenience.",
    "All clean. The bananas went home unused.",
    "Not one of you. I didn't think you had it in you.",
  ],

  /** Every one of them chose somebody to trip. */
  guilty: [
    "Clean hands: none. The sink is over there.",
    "That's all of you, then.",
    "No halos today. We'll put them back in the box.",
    "Nobody was clean. I'd like that on the record.",
    "Not one innocent person on that couch.",
    "Remember this next time somebody says 'trust me.'",
    "And that was everybody. Lovely family.",
  ],

  /** Nobody chose clean hands, but somebody never chose at all. */
  late: [
    "No halos today. Somebody never made up their mind.",
    "Clean hands: none. Somebody forgot to choose.",
    "No clean hands. Forgetting to choose isn't the same.",
    "One of you ran out of time. That's not a clean record.",
    "Too slow to cheat isn't the same as honest.",
  ],

  /** No tricks, but no clean hands either. */
  blank: ["We watched the whole tape. It's mostly grass.", "Nothing on the tape. Somebody forgot to cheat.", "No footage. Not even a banana."],

  /* ---------------------------------------------------------------- */
  /* The paddock                                                        */
  /* ---------------------------------------------------------------- */

  /** Instead of a bio, for whoever won the last race. At most 46 letters. */
  champion: ["Won the last one. Mentions it often.", "Won last time. There were questions.", "Still has the crown on. Slept in it.", "Reigning champion, for about two minutes.", "Won last time. Everybody remembers. Everybody.", "Back again, and walking differently.", "Won last time. Brought the photo.", "Won last time. Asks to be called Champ.", "The one to beat. Or to trip."],

  /**
   * Something to say out loud, on one phone, while there's time for deals.
   * {mine} is my racer, {their} is the other person's. At most 76 letters.
   */
  /** To whoever has the favorite. */
  threaten: [
    "Nice racer. Be a shame if something happened to it.",
    "The favorite. How lovely for you. How dangerous.",
    "I'd keep an eye on {their}, if I were you.",
    "Everyone is looking at you. I'm just the one saying it.",
    "I have {trick} and no plans.",
    "Somebody is going to get {their}. I'd hate to say who.",
    "Enjoy being the favorite. It lasts about ten seconds.",
    "What would you give me to leave {their} alone?",
    "Is {their} insured?",
    "I'm not saying it will be me. I'm not saying anything.",
    "How attached are you to {their}?",
    "{their} looks tired already. I could help with that.",
    "I counted the people who want to trip {their}. I ran out of fingers.",
    "Say something nice about me. Quickly.",
  ],

  /** To somebody else's racer in general. */
  bargain: [
    "I leave {their} alone, you leave {mine} alone. Deal?",
    "You take care of {fav}, I'll take somebody else.",
    "Look at me and say you won't touch {mine}.",
    "If {mine} falls over, I'll know it was you.",
    "If we both go for the same one, it only counts once. So who's yours?",
    "Who are you going for? I won't tell anybody.",
    "I have a very good memory. Just mentioning it.",
    "Promise me. Right now. With witnesses.",
    "Whatever you're planning, plan it for somebody else.",
    "I'm keeping my hands clean this time. Are you?",
    "I saw that smile. What was that smile?",
    "Let's all behave this time. You first.",
  ],

  /** To somebody whose racer I could trip. Whoever does it anyway hears about it in the replay, see "broke". */
  promise: [
    "Nothing will happen to {their}. You have my word.",
    "I'm not touching {their}. Write that down.",
    "{their} is safe with me. Ask anybody.",
    "You and me, no tricks. Shake on it.",
    "If somebody goes after {their}, it won't be me.",
    "Pinky promise. Not {their}. Give me your pinky.",
    "Of all the people here, you can trust me.",
    "I already have somebody else in mind. You can relax.",
    "Look at this face. Would this face trip {their}?",
    "I'll leave {their} alone. You don't even have to ask.",
    "Cross my heart, {their} is getting home in one piece.",
    "You were nice to me today. {their} is off my list.",
    "I swear on the last cookie, it won't be me.",
    "I'd sooner trip {mine} than {their}.",
    "{their} can sleep well tonight. That came out wrong.",
    "I like {their}. I'd be sad if anything happened. Honestly.",
    "I'm telling you this as a friend. It won't be me.",
    "Whatever happens to {their}, remember I was against it.",
    "You have nothing to worry about. Not from this side.",
    "I'll make you a deal. I do nothing, and you thank me later.",
    "If I touch {their}, the dishes are on me tonight.",
    "Trip {their}? Me? I can barely work this phone.",
    "I was raised better than that. {their} is safe.",
    "Let the record show I have no interest in {their}.",
    "I've changed. {their} has nothing to fear.",
    "You'd know if I was lying. Look. Nothing.",
  ],

  /** To somebody on the same racer. */
  ally: [
    "We're on the same side. Act like it.",
    "You take one, I'll take another. Don't bump into me.",
    "{mine} is ours. So who's our problem?",
    "Good taste. Now, who are we tripping?",
    "Same racer. Finally, somebody I can trust. Can I?",
    "One of us should get {fav}. I vote you.",
    "We win together. We never speak of how.",
    "If {mine} wins, we both get paid. So behave.",
    "You keep a lookout. I'll do the rest.",
    "Don't look at me. They'll know we're working together.",
    "We have two tricks between us. Let's use them on different racers.",
    "If they ask, we've never met.",
    "One of us should look shocked later. You're better at it.",
    "High five. Quietly. They're watching.",
    "If this goes wrong, it was your idea.",
  ],

  /** From whoever has the favorite. */
  plead: [
    "I'm the favorite. Please be normal about it.",
    "Go for anybody but me and I'll owe you one.",
    "Look around. There are far more dangerous people here.",
    "I know it's going to be you. Just don't.",
    "You wouldn't. You would. Please don't.",
    "Everybody expects it to be you. Prove them wrong.",
    "If {mine} goes down, I'm looking at you first.",
    "I didn't ask to be the favorite. Keep that in mind.",
    "You've always been my favorite. Let's keep it that way.",
    "Leave {mine} alone and I'll laugh at all your jokes.",
    "Whatever they offered you, I'll match it.",
    "Being the favorite is harder than it looks. Have mercy.",
    "Look me in the eye and tell me {mine} is safe.",
    "Think about how you'd feel. Then do it to somebody else.",
    "Everybody is coming for me. You could be the nice one.",
    "I would never do this to you. Not this race.",
  ],

  /** From somebody without a racer. */
  spite: ["I have no racer and nothing to lose. Be nice.", "I forgot to pick. Now it's everybody's problem.", "I've got {trick} and a free evening."],
} as const satisfies Record<string, readonly string[]>;

export type Topic = keyof typeof LINES;

/** The topics that one phone gives its owner to say out loud. */
export const SAY_TOPICS = ["threaten", "bargain", "promise", "ally", "plead", "spite"] as const satisfies readonly Topic[];

/** The topics that are said over a running race. */
export const RACE_TOPICS = ["start", "early", "banana", "nap", "wrong", "slip", "up", "back", "pass", "melt", "rocket", "last", "neck", "stretch", "mud", "hill", "unpicked", "color", "photo", "called", "win", "comeback", "blast", "upset"] as const satisfies readonly Topic[];

export const TRICK_WORDS = { banana: "a banana", nap: "a pillow", wrong: "a wrong-way sign" } as const;
export const SPOT_WORDS = { hedge: "hedge", hay: "hay bale", popcorn: "popcorn stand", barrel: "barrel", tent: "tent" } as const;
