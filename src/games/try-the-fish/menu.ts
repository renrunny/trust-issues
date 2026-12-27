/**
 * Every dish on the menu, every question a guest can ask, and what the kitchen
 * says afterwards. Server only: import it from rules.ts and told.ts, never from
 * a screen.
 *
 * Any dish can be the old fish and any can be the chef's best, so each has a
 * line for both: `old` is read under OLD FISH, `best` under CHEF'S BEST. Every
 * line has to be true and make sense without anything else beside it.
 */

/** What it looks like on a plate. One drawing for each is enough. */
export type Kind = "fish" | "bird" | "meat" | "pasta" | "soup" | "salad" | "sandwich" | "pie" | "egg" | "potato" | "snack" | "sweet" | "pizza";

export interface Item {
  id: string;
  name: string;
  kind: Kind;
  old: string;
  best: string;
}

type Line = [id: string, name: string, old: string, best: string];

const of = (kind: Kind, lines: readonly Line[]): Item[] => lines.map(([id, name, old, best]) => ({ id, name, kind, old, best }));

export const ITEMS: readonly Item[] = [
  ...of("fish", [
    ["haddock", 'Haddock "Surprise"', "It has been a long week for the haddock.", "The surprise is that it's wonderful."],
    ["catch", "Catch of a Day", "Nobody wrote down which day.", "The day was today. The boat is still wet."],
    ["shrimp", "Shrimp, Several", "Several of them have been here since the opening.", "The chef lost count. That's good news for you."],
    ["salmon", "Salmon with Opinions", "Mostly about how long it has been waiting.", "Its opinion is butter. It's right."],
    ["fish-sticks", "Fish Sticks, Assembled", "Assembled under the previous owner.", "Assembled tonight, by somebody who cares."],
    ["trout", "Trout About Town", "It has been all over town. Twice.", "It came straight here. Smart trout."],
    ["crab-cakes", "Crab Cakes, No Candles", "The party was some time ago.", "The chef made a wish. It came true."],
    ["clams", "Clams, Not Talking", "They know what happened in that fridge.", "They opened up for the chef."],
    ["cod", "The Quiet Cod", "It has been quiet since Sunday.", "It's always the quiet ones."],
    ["halibut", "Halibut, Just Because", "Because it had to go to somebody.", "Because you deserve something nice."],
    ["lobster", "Lobster, Semi-Retired", "It should have stayed retired.", "One last job, and it was a masterpiece."],
  ]),
  ...of("bird", [
    ["duck", "Duck in a Mood", "It has been in that mood since Friday.", "The mood was excellent."],
    ["other-duck", "The Other Duck", "We never mention it. Now you know why.", "Everybody orders the first duck. Their loss."],
    ["probably", "Chicken, Probably", "It was probably fine on Wednesday.", "It's chicken. We checked. It's glorious."],
    ["half-chicken", "Half a Chicken", "The other half went out last week.", "The better half."],
    ["turkey", "Turkey, Off Season", "It was in season when it got here.", "It trained all year for this."],
    ["tenders", "Chicken Tenders for Adults", "They have grown up a lot in that freezer.", "Same as the kids' ones. That's the secret."],
    ["quail", "Quail with a View", "The view was the back of the fridge.", "Small bird. Huge evening."],
    ["wing-prayer", "A Wing and a Prayer", "It's mostly prayer by now.", "The prayer worked."],
    ["crossed", "Chicken That Crossed the Road", "The crossing took three weeks.", "This plate is why."],
    ["two-ways", "Chicken Two Ways", "Neither way helped.", "You'll want a third."],
  ]),
  ...of("meat", [
    ["meatloaf", "Meatloaf: The Sequel", "Shot back to back with the first one. Years ago.", "Better than the original. It never happens."],
    ["steak", "A Steak in the Business", "It has been with the business since day one.", "It just made partner."],
    ["ribs", "Ribs, Tickled", "Nobody in the kitchen is laughing.", "Eleven hours, low and slow. Somebody stayed up."],
    ["pot-roast", "Pot Roast from Memory", "The memory is fresh. The roast isn't.", "Grandma's memory. Never wrong once."],
    ["ham", "Ham, Unsupervised", "Nobody has looked in on it since Thursday.", "Left alone, it did everything right."],
    ["meatballs", "Two Meatballs, Dating", "They met a very long time ago.", "They bring out the best in each other."],
    ["brisket", "Brisket, Taking Its Time", "It was due out on Wednesday.", "Fourteen hours. It refused to be rushed."],
    ["pork-chop", "The Boss's Pork Chop", "The boss sent it back. Twice.", "The boss is still looking for it."],
    ["beef", "Beef with Everybody", "Even the fridge wanted it gone.", "It settled everything with butter."],
  ]),
  ...of("pasta", [
    ["lasagna", "Tuesday Lasagna", "We never said which Tuesday.", "Made an hour ago. The name just stuck."],
    ["spaghetti", "Spaghetti, Untangled", "It took since Saturday.", "Somebody did that by hand, with love."],
    ["mac", "Mac and Cheese and Cheese", "The second cheese wasn't there at first.", "Both cheeses showed up. Big night."],
    ["ravioli", "Ravioli, Undisclosed", "Even the kitchen won't say what's in there.", "It's lobster. Keep your voice down."],
    ["linguine", "Linguine with Regrets", "Most of them are the kitchen's.", "The only regret is the size of the plate."],
    ["ziti", "Baked Ziti, Half Awake", "It has been up since the weekend.", "It woke up in the oven, golden."],
    ["penne", "Penne for Your Thoughts", "It has had a long time to think.", "The chef's thoughts were garlic."],
    ["noodles", "Noodles, Loosely", "Loosely speaking, from this month.", "Loose, buttery, gone in a minute."],
    ["bow-ties", "Bow Ties, Black Tie Only", "The gala was last week.", "Dressed to the nines. In cream."],
  ]),
  ...of("soup", [
    ["yesterday", "Soup of Yesterday", "Yesterday was optimistic.", "Soup is always better the next day."],
    ["chili", "Chili with a Past", "The past caught up with it.", "Two county fairs, two ribbons. It never brags."],
    ["chowder", "Chowder, On and Off", "Mostly off.", "On. Very much on."],
    ["tomato", "Tomato Soup, Fancy Bowl", "The bowl is doing all the work.", "The soup is even fancier."],
    ["stew", "Stew for the Patient", "It has been more patient than you.", "Nine hours of work. You got it in a minute."],
    ["bean", "Bean Soup, No Questions", "You should have had questions.", "The only question is whether there's more."],
    ["onion", "Onion Soup, Emotional", "It has had a hard few weeks.", "The chef cried making it. Good tears."],
    ["broth", "Broth with Ambition", "The ambition left on Wednesday.", "It always wanted to be a soup. It made it."],
    ["fork-soup", "Soup, Served with a Fork", "We kept the spoon back for your own good.", "So thick that the fork stands up in it."],
  ]),
  ...of("salad", [
    ["caesar", "Caesar's Last Salad", "Even the lettuce saw it coming.", "Worth being betrayed for."],
    ["house", "House Salad, Wrong House", "The right house sent it back.", "The right house is furious."],
    ["technically", "Salad, Technically", "Technically it's compost.", "It's mostly bacon. That's the technicality."],
    ["kale", "Kale, by Popular Demand", "There was no demand. That's how it got old.", "For once in its life, the kale is the good one."],
    ["wedge", "A Wedge of Something", "It was lettuce when we started.", "Cold, crisp, blue cheese. No notes."],
    ["picnic", "Picnic Salad", "The picnic was a while ago. It rained.", "Somebody's aunt made it. She won't share the recipe."],
    ["beets", "Beets, Unplugged", "Somebody unplugged the fridge, too.", "Just beets and salt. Best show in town."],
    ["cobb", "Cobb Salad, No Corn", "People ask about the corn. Ask about the egg.", "Every row is straight. The chef used a ruler."],
    ["cucumber", "Cool as a Cucumber", "It lost its cool over the weekend.", "Ice cold. It didn't even blink."],
  ]),
  ...of("sandwich", [
    ["burger", "Burger with Baggage", "Some of that baggage is from last year.", "It worked through it. It's in a good place."],
    ["grilled-cheese", "Grilled Cheese, PhD", "It has been in there for nine years.", "Its thesis was butter."],
    ["club", "Club Sandwich, Members Only", "Founding member.", "You're in. Don't tell the others."],
    ["blt", "BLT, Hold the T", "We held the B and the L too long as well.", "No T, double B. Nobody has complained."],
    ["joseph", "Sloppy Joseph", "Sloppier by the day.", "Full name, clean collar, best behavior."],
    ["hot-dog", "Hot Dog, Room Temperature", "It was hot on Saturday.", "It's a very warm room."],
    ["sub", "The Substitute Sub", "The regular sub called in sick. Smart sub.", "Everybody likes it better than the regular one."],
    ["reuben", "Reuben, Back from Vacation", "Three weeks away. None of it refrigerated.", "Rested, toasted, glad to be here."],
    ["tuna-melt", "Tuna Meltdown", "It happened on Monday. We don't talk about it.", "It all came out in the pan. Beautiful."],
    ["wrong-cut", "Sandwich, Cut the Wrong Way", "That's the least of its problems.", "It turns out that was the right way."],
  ]),
  ...of("pie", [
    ["shepherd", "Shepherd's Pie, No Shepherd", "He left weeks ago. He left the pie.", "He left the recipe. What a guy."],
    ["pot-pie", "Chicken Pot Pie, Sealed", "It was sealed for a reason.", "Crack the top. Listen to that."],
    ["casserole", "Casserole, Ninth Draft", "All nine drafts are still in there.", "The ninth one is the one."],
    ["quiche", "Quiche, Eventually", "It was ready a long, long time ago.", "Worth the wait, and you barely waited."],
    ["unspecified", "Pie, Unspecified", "We stopped specifying on Monday.", "It's all of the good ones at once."],
    ["green-bean", "Green Bean Casserole, Unasked", "Nobody asked. For days.", "Crispy onions all the way down."],
    ["leftover", "Leftover Pie, First Edition", "First editions are very old. That's the point.", "Signed by the chef. In gravy."],
    ["potluck", "Potluck Pie", "The luck ran out on Thursday.", "Everybody brought their best one."],
  ]),
  ...of("egg", [
    ["omelet", "Omelet, As Is", "As is. No returns.", "Three eggs, one flip, no mistakes."],
    ["over-easy", "Eggs Over Easy-ish", "It wasn't easy. It also wasn't today.", "The chef made it look easy."],
    ["deviled", "Deviled Eggs, Reformed", "They went back to their old ways.", "They found paprika. They're new eggs."],
    ["breakfast", "Breakfast at 9 p.m.", "It was also here for breakfast.", "Right meal, wrong time, perfect bacon."],
    ["scrambling", "Eggs, Scrambling", "They panicked when the inspector came.", "They pulled it together at the last second."],
    ["brave-egg", "One Brave Egg", "It's brave because it knows.", "It went in alone and came out golden."],
    ["frittata", "Frittata, Forget It", "We did forget it. That's the problem.", "You won't forget it. We tried."],
    ["poached", "Poached Egg, Legally", "The paperwork is from last year.", "Fully licensed. Runny where it counts."],
  ]),
  ...of("potato", [
    ["baked", "Baked Potato, Fully Dressed", "It's hiding something under the sour cream.", "Butter, chives, bacon. The whole outfit."],
    ["fries", "Fries, Slightly Curly", "They were straight when they got here.", "Crisp, salty, and one surprise onion ring."],
    ["tots", "Tots in Formalwear", "They're dressed for their own funeral.", "Crispy little gentlemen."],
    ["mash", "Mashed Potatoes, Unmashed", "Nobody has touched them. For days.", "Crisp outside, soft inside. Never mash again."],
    ["scalloped", "Scalloped Potatoes, No Scallops", "There was one scallop. That was the problem.", "Cream, cheese, more cream. Nobody missed a scallop."],
    ["thrice", "Potato, Baked Three Times", "We keep hoping.", "Third time's the charm."],
    ["sweet-bitter", "Sweet Potato, Bitter", "It has been passed over too many times.", "It got over it. Brown sugar helped."],
    ["skins", "Potato Skins, Thick", "You'd be thick-skinned too, after a month here.", "Loaded, crisp, impossible to offend."],
    ["hash", "Hash Browns in Hiding", "We found them behind the freezer.", "New name, new town, same crispy edges."],
  ]),
  ...of("snack", [
    ["nachos", "Nachos for One (Large)", "They were for one. That one left on Thursday.", "Every chip has cheese. Every single chip."],
    ["wings", "Wings, Grounded", "They've been grounded for two weeks.", "Let out early for good behavior."],
    ["onion-rings", "Onion Rings, Engaged", "It was a very long engagement.", "They said yes. So will you."],
    ["pretzel", "Pretzel with Issues", "The main issue is its age.", "Warm, salted, fully at peace."],
    ["cheese-plate", "Cheese Plate, One Cheese", "The other three got out in time.", "It's the right cheese."],
    ["matinee", "Popcorn Shrimp, Matinee", "The matinee was yesterday.", "Standing ovation. Twice."],
    ["mozzarella", "Mozzarella Sticks Together", "It does. It has since Monday.", "That cheese pull went on for a full minute."],
    ["dip", "Chips, Dip at Your Own Risk", "You were warned. It's right there in the name.", "The risk is that you won't share."],
    ["pickles", "Pickles, Fried and Confused", "Pickled to last forever. They nearly have.", "Crunchy, salty, suddenly very sure of themselves."],
    ["platter", "Platter for the Table", "It was for a different table.", "The next table can't stop staring."],
    ["peanuts", "Peanuts, Chef's Way", "The chef's way is not to check the date.", "Warm, salted, gone before you can share."],
  ]),
  ...of("sweet", [
    ["cheesecake", "Humble Cheesecake", "It has a lot to be humble about.", "Best thing in the building. It won't say so."],
    ["apple-pie", "Apple Pie with an Alibi", "It says it was made today. Nobody saw it.", "The whole kitchen saw it leave the oven."],
    ["birthday", "Birthday Cake, Not Yours", "It was Kevin's. He turned six. He's seven now.", "No birthday needed. The chef just felt like it."],
    ["brownie", "Brownie, Middle Piece", "There's a reason nobody took the middle piece.", "The middle piece. You got the middle piece."],
    ["banana", "Banana Split Decision", "The banana has gone to the dark side.", "Three judges, three tens."],
    ["ice-cream", "Ice Cream, Relaxed", "It relaxed, froze, relaxed, and froze again.", "Soft, slow, in no hurry at all."],
    ["gelatin", "Gelatin, Nervous", "It should be nervous.", "Nervous for nothing. It was a triumph."],
    ["donut", "Day-Old Donut", "The sign has said that all week.", "It's ten minutes old. The sign is wrong."],
    ["pudding", "Pudding Under Protest", "The protest is in its second week.", "It gave in. It's vanilla. It's lovely."],
    ["fruit-cup", "Fruit Cup, Half Full", "The optimist who named it has left.", "All of it ripe, all on the same day."],
    ["carrot-cake", "Carrot Cake, Counts as Salad", "The carrot went first.", "The carrot is a formality. It's all frosting."],
    ["cobbler", "Peach Cobbler, Also Fixes Shoes", "The shoes came out better.", "The shoes can wait."],
  ]),
  ...of("pizza", [
    ["slice-missing", "Pizza, One Slice Missing", "Somebody tried it. They haven't been back.", "The chef couldn't help it. You'll see why."],
    ["flatbread", "Flatbread, Deflated", "It had dreams once. And yeast.", "Thin, crisp, gone in four bites."],
    ["pineapple", "Pineapple Pizza, Peace Talks", "Talks broke down on Wednesday.", "Both sides signed. Both sides had seconds."],
    ["nobody", "Pizza for Nobody in Particular", "It was for somebody. They never came.", "It was for you all along."],
    ["deep-dish", "Deep Dish, Shallow", "Deep down, it's old.", "Cheese all the way to the bottom."],
    ["calzone", "Calzone Under Pressure", "It cracked on Monday.", "It held. Golden all over."],
    ["overslept", "Breakfast Pizza, Overslept", "It overslept by several days.", "Well rested, egg on top, radiant."],
  ]),
];

const byId = new Map(ITEMS.map((x) => [x.id, x]));

export function item(id: string): Item {
  const x = byId.get(id);
  if (!x) throw new Error(`No such dish: ${id}`);
  return x;
}

/** Read under a dish that is neither, by the guest and by the waiter, who hoped for something else. So never "you", and never good news. */
export const FINE: readonly string[] = [
  "It was eaten. That's the whole review.",
  "Halfway between the best and the old fish.",
  "Perfectly adequate. We'll put that on a sign.",
  "Nobody will write a song about it.",
  "It promised nothing, and it kept its word.",
  "The chef shrugged when it went out.",
  "It tasted like a Wednesday.",
  "It needed something. Nobody will ever know what.",
  "Three stars. We won't say out of how many.",
  "It will be forgotten by the time the bill comes.",
  "No complaints. No second helping, either.",
  "It did its job and went home.",
  "It wasn't the old fish. It wasn't much else, either.",
  "It was food, and it was on time.",
  "It has a cousin who is famous.",
  "The parsley was nice.",
];

/**
 * What the guest asks, on the menu between the two of them. The waiter has to
 * say something, and the guest gets to watch. They work for any three dishes,
 * whichever of them is old, and none of them depends on it.
 */
export const QUESTIONS: readonly (readonly string[])[] = [
  // To warm up.
  [
    "What's good tonight?",
    "What would you have?",
    "What did the last table order?",
    "Which one is the chef proud of?",
    "Which one would you serve the mayor?",
    "Can you describe each one in one word?",
    "Which one looks best on the way to the table?",
    "What should nobody leave without trying?",
    "Which one goes with peanuts?",
    "Which one would you have for breakfast?",
    "I'm hungry and I trust you. What am I having?",
    "Which one do the regulars get?",
    "Which one is better than it sounds?",
    "What's the top one like, really?",
    "Can you sell me the one in the middle?",
    "Say something nice about the bottom one.",
  ],
  // By now somebody has been had.
  [
    "Which one came in today?",
    "Which one has been here the longest?",
    "Which one would you hide from the inspector?",
    "Rank them for me, best to worst.",
    "Which one won't the chef eat?",
    "Say all three names. Slowly.",
    "Talk me out of the one in the middle.",
    "What's wrong with the top one?",
    "Which one are you hoping I pick?",
    "What did you have on your break?",
    "Which one comes back to the kitchen half eaten?",
    "If we shared one, which one?",
    "Which one would you feed your boss?",
    "Tell me one lie about one of them.",
    "Which one would you not order on a first date?",
    "Which one should come with a warning?",
    "Which one would a dog walk away from?",
    "What aren't you telling me about the bottom one?",
    "Which one do you have to get rid of tonight?",
  ],
  // The last round.
  [
    "Look at me. Which one is the old fish?",
    "Which one will you laugh about on the way home?",
    "If I order the top one, are we still friends?",
    "Point at the one I should have. Don't think.",
    "I'm about to order the bottom one. Any last words?",
    "Swear on your tip. Which one is safe?",
    "Promise me that the middle one is fine.",
    "What am I about to regret?",
    "Straight face. Now say all three names.",
    "Be honest for once. Which one?",
    "Which one did you just look at?",
    "Don't say it. Just look at the chef's best.",
    "Which one would you eat to save me?",
    "I'll point at all three. Blink at the old one.",
    "One of these ruins my evening. Which one?",
  ],
];
