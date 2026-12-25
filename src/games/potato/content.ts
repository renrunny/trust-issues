/**
 * The contests and the museum's captions. Server only: a phone that had this
 * list could look up what is coming.
 *
 * Every contest can be settled by looking (or listening) within 20 seconds,
 * with things from any living room, by people of any age. Nothing is thrown,
 * nothing goes near fire, water or glass, and nobody's body is compared.
 *
 * Two more rules, learned from trying them out on paper: something has to
 * happen (a contest that is decided the moment the things are up is no
 * contest), and something has to end it (two sensible books can stay on two
 * heads until Tuesday, so either the task gets harder or the TV sees to it).
 */

import type { Kind } from "./museum";

/** What sort of contest it is. No two of the same in one game, and each has its own little demonstration on the TV. */
export type Family = "roll" | "slide" | "stand" | "balance" | "sound" | "look" | "shift" | "spin" | "clash" | "race" | "grip" | "air" | "job" | "silly";

/** What kind of object wins it. Also never twice in one game, so that no single thing is the answer to everything. */
export type Wants =
  | "round" | "slick" | "aim" | "tall" | "steady" | "flat" | "loud" | "busy" | "long"
  | "small" | "big" | "soft" | "light" | "heavy" | "grippy" | "charm";

/** Something to have ready before it starts. */
export type Prop =
  | "a shoe" | "two shoes" | "a shoe each" | "a sock" | "a sock each" | "a big book" | "a couch cushion"
  | "a blanket" | "a sheet of paper" | "a tissue" | "a chair" | "a table" | "a door";

export interface Contest {
  /** Stable: this is how a room remembers what it has already played. */
  id: string;
  family: Family;
  wants: Wants;
  /** Reads well on a museum label: "Potato. Rolls Farthest." */
  title: string;
  /** What to do and what wins, in one line. */
  how: string;
  needs?: Prop;
  /** One after the other, in the order on the TV. Without it: all at once. */
  turns?: true;
  /** A matter of taste. Nobody votes for themselves. Always the fifth contest, never announced. */
  silly?: true;
  /** Everybody moves, nobody has to think: good for the first one. */
  opener?: true;
  /** Needs nothing else, and any object has a chance: good for the last one, which nobody could prepare for. */
  blind?: true;
  /** Over quickly and without much noise. At most one of these in a game. */
  quiet?: true;
  /** What the TV asks for on top while it goes on, so that it doesn't go on forever. See callTimes(). */
  calls?: readonly [string, string, string];
}

export const CONTESTS: readonly Contest[] = [
  /* One push */
  { id: "roll-far", family: "roll", wants: "round", title: "Rolls Farthest", how: "Line up on the floor. One push each, all together. Farthest wins.", opener: true, blind: true },
  { id: "roll-shoe", family: "roll", wants: "aim", title: "Closest to the Shoe", how: "Put a shoe six steps away. One push each, all together. Closest to it wins.", needs: "a shoe", opener: true },
  { id: "roll-wall", family: "roll", wants: "aim", title: "Closest to the Wall", how: "One push each toward one wall, all together. Closest to it wins. Bounces count.", opener: true },
  { id: "roll-last", family: "roll", wants: "round", title: "Last One Rolling", how: "Line up on the floor. One push each, all together. The last one moving wins.", opener: true, blind: true },
  { id: "roll-ramp", family: "roll", wants: "round", title: "Farthest Off the Ramp", how: "Lean the book on the couch. Let go at the top, no pushing. Farthest wins.", needs: "a big book", turns: true, opener: true },
  { id: "roll-over", family: "roll", wants: "round", title: "Most Somersaults", how: "One push each. The room counts the flips out loud. Most wins, or too fast to count.", turns: true, blind: true },
  { id: "roll-behind", family: "roll", wants: "round", title: "Farthest Without Looking", how: "Backs to the room. Push it out behind you, all together. Farthest wins.", opener: true, blind: true },
  { id: "roll-goal", family: "roll", wants: "aim", title: "Farthest Through the Goal", how: "Two shoes, two steps apart, make a goal. One push each. Farthest through it wins.", needs: "two shoes", turns: true, opener: true },

  /* Flat side down */
  { id: "slide-far", family: "slide", wants: "slick", title: "Slides Farthest", how: "Flat side down, no rolling. One push each, all together. Farthest wins.", opener: true, blind: true },
  { id: "slide-edge", family: "slide", wants: "aim", title: "Closest to the Edge", how: "Slide it along the table. Closest to the far edge wins. Over the edge is out.", needs: "a table", turns: true, opener: true },
  { id: "slide-toe", family: "slide", wants: "slick", title: "Farthest by Toe", how: "Flat side down, no rolling. One nudge with a toe, all together. Farthest wins.", opener: true, blind: true },
  { id: "slide-flick", family: "slide", wants: "light", title: "Farthest by Flick", how: "Flat side down, no rolling. One flick of a finger, all together. Farthest wins.", opener: true, blind: true },
  { id: "slide-sock", family: "slide", wants: "flat", title: "Farthest With a Passenger", how: "Lay the sock on top. One push each. Farthest with the sock still on wins.", needs: "a sock", turns: true },
  { id: "slide-bump", family: "slide", wants: "heavy", title: "Shoves a Shoe Farthest", how: "One push each, straight into the shoe. Stand where the shoe stops. Farthest wins.", needs: "a shoe", turns: true, opener: true },

  /* Hands off */
  { id: "stand-tall", family: "stand", wants: "tall", title: "Stands Tallest", how: "Stand it on the floor any way you like, hands off. Tallest wins.", quiet: true },
  { id: "stand-stomp", family: "stand", wants: "steady", title: "Survives the Stomp", how: "Stand it on end, hands off. Everybody stomps three times. Tallest survivor wins.", opener: true, blind: true },
  { id: "stand-cushion", family: "stand", wants: "steady", title: "Tallest on a Cushion", how: "Stand it on the cushion, hands off, count to five. Tallest one still up wins.", needs: "a couch cushion" },
  { id: "stand-shoe", family: "stand", wants: "steady", title: "Tallest on a Shoe", how: "Balance it on top of the shoe, hands off, count to three. Tallest wins.", needs: "a shoe", turns: true },
  { id: "stand-flip", family: "stand", wants: "tall", title: "Tallest Upside Down", how: "Stand it upside down, hands off. The room decides which way is up. Tallest wins.", quiet: true },
  { id: "stand-paper", family: "stand", wants: "heavy", title: "Least Bothered", how: "Stand it on the paper. Whip the paper out. The one that moves least wins.", needs: "a sheet of paper", turns: true },
  { id: "stand-drum", family: "stand", wants: "steady", title: "Survives the Drum Roll", how: "Stand them on the table. Everybody drums on it, softly at first. The last one up wins.", needs: "a table", opener: true, calls: ["Louder.", "Both hands.", "Now the grand finale."] },

  /* On a person */
  { id: "bal-head", family: "balance", wants: "flat", title: "Longest on a Head", how: "On your head, hands off, stand up. Then do what the TV says. The last one on wins.", opener: true, blind: true, calls: ["Turn around once.", "Shake hands with somebody.", "Take a bow."] },
  { id: "bal-finger", family: "balance", wants: "steady", title: "Longest on One Finger", how: "On one fingertip, all together. The last one still up wins.", blind: true, calls: ["Close one eye.", "Turn around once.", "Switch fingers."] },
  { id: "bal-dance", family: "balance", wants: "grippy", title: "Survives the Dance", how: "On your shoulder, hands off. Everybody dances. The last one still on wins.", opener: true, blind: true, calls: ["Use your arms.", "Turn while you dance.", "Now the big finish."] },
  { id: "bal-walk", family: "balance", wants: "flat", title: "Longest on the Catwalk", how: "On your head, hands off. Walk the room, a little faster every lap. Last one on wins.", opener: true, blind: true, calls: ["Now the other way around.", "On tiptoe.", "Sideways."] },
  { id: "bal-foot", family: "balance", wants: "flat", title: "Longest on a Foot", how: "Sit down, balance it on one foot. Draw circles in the air. The last one on wins.", blind: true, calls: ["Bigger circles.", "The other direction.", "Now write your name."] },
  { id: "bal-wave", family: "balance", wants: "grippy", title: "Survives the Wave", how: "On the back of your hand. Wave slowly, then faster. The last one still on wins.", blind: true, calls: ["Faster.", "With the whole arm.", "Wave like somebody is leaving."] },
  { id: "bal-chin", family: "balance", wants: "soft", title: "Longest Under a Chin", how: "Hold it with your chin, no hands. Everybody sings. The last one held wins.", blind: true, calls: ["Sing louder.", "Look left, look right.", "Tell somebody what you had for lunch."] },
  { id: "bal-elbow", family: "balance", wants: "flat", title: "Longest on an Elbow", how: "Balance it on one elbow. Turn around slowly, then faster. The last one on wins.", blind: true, calls: ["Look at the ceiling.", "Wave with the other arm.", "Take a bow, elbow first."] },

  /* Listen */
  { id: "snd-tap", family: "sound", wants: "loud", title: "Loudest Tap", how: "Tap it once with one finger. Loudest wins.", turns: true, blind: true },
  { id: "snd-ring", family: "sound", wants: "loud", title: "Longest Ring", how: "Tap it once, then nobody breathes. The sound that lasts longest wins.", turns: true },
  { id: "snd-shake", family: "sound", wants: "loud", title: "Loudest Shake", how: "Shake it for three seconds. Loudest wins.", turns: true, blind: true },
  { id: "snd-scratch", family: "sound", wants: "loud", title: "Loudest Scratch", how: "One scratch with one fingernail. Loudest wins.", turns: true, blind: true },
  { id: "snd-squeeze", family: "sound", wants: "loud", title: "Loudest Squeeze", how: "One squeeze each. Loudest wins.", turns: true },
  { id: "snd-crowd", family: "sound", wants: "loud", title: "Heard Over Everybody", how: "Everybody makes noise with theirs at once. The one you hear over the rest wins.", opener: true, blind: true },

  /* Look closely */
  { id: "cnt-holes", family: "look", wants: "busy", title: "Most Holes", how: "Holes all the way through, counted out loud. First to twenty wins, or the most.", quiet: true },
  { id: "cnt-words", family: "look", wants: "busy", title: "Most Words on It", how: "Count the printed words out loud, all together. First to thirty wins, or the most.", quiet: true },
  { id: "size-dent", family: "look", wants: "heavy", title: "Deepest Dent", how: "All on the couch cushion, hands off. The one that sinks in most wins.", needs: "a couch cushion", quiet: true },
  { id: "hid-peek", family: "look", wants: "tall", title: "Sticks Out of a Shoe", how: "Stand it in the shoe, hands off. The one that sticks out highest wins.", needs: "a shoe", turns: true, quiet: true },

  /* Ten seconds of work */
  { id: "shf-long", family: "shift", wants: "long", title: "Gets the Longest", how: "Unroll it, unfold it, stretch it. Ten seconds. Longest wins.", blind: true },
  { id: "shf-small", family: "shift", wants: "soft", title: "Shrinks the Most", how: "Fold it, roll it, squash it. Ten seconds, then hands off. Whatever shrank most wins." },
  { id: "shf-floor", family: "shift", wants: "big", title: "Covers the Most Floor", how: "Open it, unfold it, spread it out. Ten seconds. Most floor covered wins.", blind: true },
  { id: "shf-pieces", family: "shift", wants: "busy", title: "Most Pieces", how: "Take it apart, bare hands, ten seconds. Most pieces wins. You put it back together." },
  { id: "shf-tall", family: "shift", wants: "tall", title: "Gets the Tallest", how: "Make it taller any way you can. Ten seconds, then hands off. Tallest wins.", blind: true },
  { id: "shf-back", family: "shift", wants: "soft", title: "Biggest Comeback", how: "Squeeze it, count to three, let go. The one that springs back most wins." },

  /* Round and round */
  { id: "spn-long", family: "spin", wants: "round", title: "Spins Longest", how: "On the floor. One spin each, all together. The last one turning wins.", opener: true, blind: true },
  { id: "spn-sock", family: "spin", wants: "steady", title: "Spins With a Sock On", how: "Lay the sock on top, then spin it. Most turns with the sock on wins.", needs: "a sock", turns: true },
  { id: "spn-up", family: "spin", wants: "steady", title: "Spins Standing Up", how: "Stand it on end and twist, all together. The last one still up and turning wins.", blind: true },
  { id: "spn-stray", family: "spin", wants: "round", title: "Strays the Farthest", how: "One spin each, no pushing, all together. The one that ends up farthest off wins.", opener: true, blind: true },
  { id: "spn-tv", family: "spin", wants: "aim", title: "Points at the TV", how: "Say which end is the front. One spin each, all together. Best aim at the TV wins.", opener: true, blind: true },

  /* Each other's problem */
  { id: "cls-king", family: "clash", wants: "heavy", title: "King of the Rug", how: "Push them in from all sides, all together. The one closest to the middle wins.", opener: true, blind: true },
  { id: "cls-sumo", family: "clash", wants: "grippy", title: "Last One on the Cushion", how: "All on one cushion. Flick the others off with one finger. The last one on wins.", needs: "a couch cushion", opener: true, calls: ["Two fingers.", "The other hand, too.", "No more mercy."] },
  { id: "cls-bowl", family: "clash", wants: "steady", title: "Survives the Sock", how: "Stand them close together. Roll the balled-up sock at them. The last one up wins.", needs: "a sock", opener: true, calls: ["Again, a bit faster.", "From the other side.", "Until only one is up."] },
  { id: "cls-nudge", family: "clash", wants: "heavy", title: "Hardest to Tip Over", how: "Stand it on end. Nudge your neighbor's, gently at first. The last one up wins.", blind: true, calls: ["A little harder.", "The neighbor on the other side.", "No more mercy."] },
  { id: "cls-bump", family: "clash", wants: "steady", title: "Bumper Car Champion", how: "Stand it on end, one finger on top. Bump the others over. The last one up wins.", opener: true, blind: true, calls: ["No hiding in the corner.", "Everybody to the middle.", "No more mercy."] },
  { id: "cls-pile", family: "clash", wants: "light", title: "Top of the Pile", how: "Everybody builds one pile, all at once, for five seconds. Hands off. Highest one wins.", opener: true, blind: true },

  /* First one home */
  { id: "race-knees", family: "race", wants: "soft", title: "Fastest Between Knees", how: "Hold it between your knees. To the wall and back, all together. First one home wins.", opener: true, blind: true },
  { id: "race-hand", family: "race", wants: "flat", title: "Fastest on a Hand", how: "On the back of your hand. To the wall and back. First one home with it on wins.", opener: true, blind: true },
  { id: "race-foot", family: "race", wants: "round", title: "Fastest by Foot", how: "Nudge it to the wall and back with one foot, all together. First one home wins.", opener: true, blind: true },
  { id: "race-back", family: "race", wants: "small", title: "Fastest Around the Back", how: "Pass it around your back ten times, all together. First one done wins.", opener: true, blind: true },
  { id: "race-tray", family: "race", wants: "big", title: "Fastest Shoe Delivery", how: "Lay your shoe on it, hands off the shoe. To the wall and back. First one home wins.", needs: "a shoe each" },
  { id: "race-sock", family: "race", wants: "long", title: "Fastest Broom", how: "Sweep your own sock to the wall with it, all together. First one there wins.", needs: "a sock each" },

  /* Hold on */
  { id: "grp-last", family: "grip", wants: "grippy", title: "Last One on the Slope", how: "All on one cushion. Somebody tips it slowly. The last one on wins.", needs: "a couch cushion", opener: true },
  { id: "grp-first", family: "grip", wants: "round", title: "First One Off the Slope", how: "All on one cushion. Somebody tips it slowly. The first one off wins.", needs: "a couch cushion", opener: true },
  { id: "grp-quake", family: "grip", wants: "heavy", title: "Survives the Earthquake", how: "All on one cushion. Somebody shakes it, gently at first. The last one on wins.", needs: "a couch cushion", opener: true, calls: ["Harder.", "Both hands.", "Harder than that."] },
  { id: "grp-train", family: "grip", wants: "steady", title: "Last One on the Train", how: "Stand them all on one cushion. Drag it around the room. The last one upright wins.", needs: "a couch cushion", opener: true, calls: ["Now a sharp turn.", "Full speed.", "Emergency brake."] },
  { id: "grp-blanket", family: "grip", wants: "flat", title: "Survives the Blanket", how: "All on one blanket. Everybody takes an edge and shakes. The last one on wins.", needs: "a blanket", opener: true, calls: ["Faster.", "Walk in a circle.", "Everything you've got."] },
  { id: "grp-chair", family: "grip", wants: "soft", title: "Hangs On Longest", how: "Hang it over the back of the chair, no knots. Shake the chair. Last one on wins.", needs: "a chair", calls: ["Shake harder.", "Harder than that.", "Until only one is left."] },
  { id: "grp-finger", family: "grip", wants: "grippy", title: "Dangles Longest", how: "Hang it from one finger, no gripping. Bounce your arm. The last one on wins.", blind: true, calls: ["Bounce higher.", "Turn around once.", "Point at the ceiling."] },

  /* Hot air */
  { id: "air-puff", family: "air", wants: "light", title: "Farthest on One Breath", how: "Line up on the floor. One big puff each, all together. Farthest wins.", opener: true, blind: true },
  { id: "air-fall", family: "air", wants: "light", title: "Falls the Slowest", how: "Over the couch, all at the same height. Let go on three. The last one to land wins.", opener: true },
  { id: "air-faint", family: "air", wants: "tall", title: "First to Faint", how: "Stand it on end. Everybody blows at their own. The first one flat wins." },
  { id: "air-fan", family: "air", wants: "big", title: "Makes the Most Wind", how: "Fan the tissue with it, three waves. Stand where the tissue lands. Farthest wins.", needs: "a tissue", turns: true },
  { id: "air-bounce", family: "air", wants: "round", title: "Bounces Highest", how: "Drop it from knee height, one after the other. Highest bounce wins.", turns: true, opener: true, blind: true },
  { id: "air-cushion", family: "air", wants: "light", title: "Farthest in a Storm", how: "On the floor. Fan it with the cushion, three waves, no touching. Farthest wins.", needs: "a couch cushion", turns: true, opener: true },

  /* Real work */
  { id: "job-shoe", family: "job", wants: "tall", title: "Holds Up a Shoe", how: "Put the shoe on top of it, hands off, count to three. The highest shoe wins.", needs: "a shoe", turns: true },
  { id: "job-cushion", family: "job", wants: "steady", title: "Holds Up a Cushion", how: "Put the cushion on top of it, hands off, count to three. Highest cushion wins.", needs: "a couch cushion", turns: true },
  { id: "job-bridge", family: "job", wants: "long", title: "Longest Bridge", how: "Lay it across the shoes. Pull them apart until it drops. The widest gap wins.", needs: "two shoes", turns: true },
  { id: "job-door", family: "job", wants: "heavy", title: "Best Doorstop", how: "Set it against the open door. One gentle push. The door that moves least wins.", needs: "a door", turns: true },
  { id: "job-hook", family: "job", wants: "long", title: "Picks Up a Sock", how: "Lift your own sock off the floor, touching it only with your object. First one wins.", needs: "a sock each" },
  { id: "job-sweep", family: "job", wants: "big", title: "Sweeps a Sock Farthest", how: "One sweep at the sock with your object. Stand where the sock stops. Farthest wins.", needs: "a sock", turns: true },

  /* A matter of taste, performed with something somebody else picked for you */
  { id: "sil-hat", family: "silly", wants: "charm", title: "Best Hat", how: "Wear it. Hold the pose for five seconds.", silly: true },
  { id: "sil-mustache", family: "silly", wants: "charm", title: "Best Mustache", how: "Hold it under your nose. Look important for five seconds.", silly: true },
  { id: "sil-violin", family: "silly", wants: "charm", title: "Best Violin", how: "Tuck it under your chin. Play something sad, all together.", silly: true },
  { id: "sil-car", family: "silly", wants: "charm", title: "Best Steering Wheel", how: "Everybody drives for five seconds. Include one sharp turn.", silly: true },
  { id: "sil-baby", family: "silly", wants: "charm", title: "Best Baby", how: "Rock it to sleep. Do not wake it.", silly: true },
  { id: "sil-gift", family: "silly", wants: "charm", title: "Worst Gift", how: "You just unwrapped it. Look grateful for five seconds.", silly: true },
  { id: "sil-guilty", family: "silly", wants: "charm", title: "Most Suspicious", how: "You were caught with it. Look innocent for five seconds.", silly: true },
  { id: "sil-sad", family: "silly", wants: "charm", title: "Had the Worst Week", how: "Hug it. Tell it that next week will be better.", silly: true },
  { id: "sil-waltz", family: "silly", wants: "charm", title: "Best Dance Partner", how: "Five seconds of slow dancing, all together. You lead.", silly: true },
  { id: "sil-rocket", family: "silly", wants: "charm", title: "Best Spaceship", how: "Fly it once around your head, all together. You make the noise.", silly: true },
  { id: "sil-remote", family: "silly", wants: "charm", title: "Best Remote Control", how: "Point it at the TV. Nothing happens. Stay calm for five seconds.", silly: true },
  { id: "sil-camera", family: "silly", wants: "charm", title: "Best Camera", how: "Everybody takes somebody's picture with it. Tell them how to pose.", silly: true },
  { id: "sil-ton", family: "silly", wants: "charm", title: "Looks the Heaviest", how: "Lift it as if it weighs a ton. Set it down with a groan.", silly: true },
  { id: "sil-umbrella", family: "silly", wants: "charm", title: "Best Umbrella", how: "It is pouring. Get under it and stay cheerful.", silly: true },
  { id: "sil-pillow", family: "silly", wants: "charm", title: "Best Pillow", how: "Put your head on it. Snore once, with feeling.", silly: true },
  { id: "sil-phone", family: "silly", wants: "charm", title: "Best Telephone", how: "Answer it. It is bad news.", turns: true, silly: true },
  { id: "sil-award", family: "silly", wants: "charm", title: "Best Microphone", how: "Accept an award with it. Thank one person in this room.", turns: true, silly: true },
  { id: "sil-pet", family: "silly", wants: "charm", title: "Best Pet", how: "Pet it gently and introduce it by name.", turns: true, silly: true },
  { id: "sil-spy", family: "silly", wants: "charm", title: "Best Telescope", how: "Look through it and report what you see.", turns: true, silly: true },
  { id: "sil-wand", family: "silly", wants: "charm", title: "Best Magic Wand", how: "Cast one spell on somebody. They have to play along.", turns: true, silly: true },
  { id: "sil-puppet", family: "silly", wants: "charm", title: "Best Puppet", how: "Give it a voice. One sentence each.", turns: true, silly: true },
  { id: "sil-trophy", family: "silly", wants: "charm", title: "Best Trophy", how: "Lift it with both hands. Try not to cry.", turns: true, silly: true },
  { id: "sil-waiter", family: "silly", wants: "charm", title: "Best Room Service", how: "Serve it to the person on your right. They pretend it is delicious.", turns: true, silly: true },
  { id: "sil-potato", family: "silly", wants: "charm", title: "Most Like a Potato", how: "One sentence each. Convince the room that it is a potato.", turns: true, silly: true },
];

const byId = new Map(CONTESTS.map((c) => [c.id, c]));

export function contest(id: string): Contest {
  const c = byId.get(id);
  if (!c) throw new Error(`no contest called ${id}`);
  return c;
}

/** The curator's remark under each exhibit, by what the winner said it is. */
export const NOTES: Readonly<Record<Kind | "potato" | "remote", readonly string[]>> = {
  potato: ["The museum expected nothing less.", "Unpeeled. Unbothered.", "Side dish. Champion."],
  remote: ["A surprise to everybody, including the potato.", "The TV can no longer be turned off.", "It had waited years for this."],
  food: [
    "Please do not eat the exhibit.",
    "On display until it moves by itself.",
    "The museum has no fridge.",
    "Left the fridge to pursue a career.",
    "Best by Tuesday. Best today.",
    "Dinner will be one item short.",
  ],
  kitchen: [
    "Reported missing from the second drawer.",
    "Purpose unknown. Every kitchen has one.",
    "Still slightly sticky.",
    "Retired from soup at the top of its game.",
    "The drawer closes now. First time in years.",
    "Somebody will look for this at breakfast.",
  ],
  toy: [
    "Discovered barefoot, in the dark.",
    "Please do not play with the exhibit. We tried not to.",
    "Belongs to nobody, according to everybody.",
    "The instructions were lost on day one.",
    "Has been under the couch longer than the couch.",
    "Bedtime has been waived for the ceremony.",
  ],
  clothing: [
    "Machine washable. Not that it has been.",
    "The other one is still in the dryer.",
    "The owner is now slightly colder.",
    "It was almost in the laundry basket.",
    "Donated in the heat of the moment.",
    "One size fits this display case.",
  ],
  bathroom: [
    "The museum has washed its hands.",
    "Needed back by bedtime.",
    "Cleaner than the rest of the collection.",
    "The medicine cabinet has an opening.",
    "Its own shelf was damp. This is a promotion.",
    "The bathroom is now closed for research.",
  ],
  gadget: [
    "Nobody has read the manual.",
    "An update is available. It can wait.",
    "Turned off and on again. Still a champion.",
    "It was charging. It is not charging now.",
    "The right cable is in a box somewhere.",
    "Warranty void since about a minute ago.",
  ],
  decoration: [
    "It has its own dust. Please respect it.",
    "A present. Nobody remembers from whom.",
    "Never had to do anything before today.",
    "Its shelf at home looks wrong now.",
    "Finally, somebody noticed it.",
    "Chosen because it was the closest.",
  ],
  secret: [
    "The museum asked no questions.",
    "The museum has several questions.",
    "The curator looked under the cloth. Once.",
    "Identified. Not discussed.",
    "The family has requested privacy.",
    "Do not lift the cloth.",
  ],
};
