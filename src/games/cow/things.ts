/**
 * Everything that can be carried over the bridge, and what it weighs in pounds.
 *
 * SERVER ONLY. Import types from here in client.tsx, never values: the weights
 * are the whole secret of the game, and the rules send them once people are on
 * the bridge.
 *
 * Every weight is one we are sure of to within about a tenth, and `why`
 * defends it in one short sentence, because somebody on the couch will object.
 */

/**
 * What sticks out of the crate. Things travel in shipping crates, so that the
 * TV needs a dozen drawings and not 150, and so that nobody can guess a weight
 * from the size of a picture. The cow is the one that has to be seen as a cow.
 */
export type Look =
  | "ribbon" // the balloon dog: a ribbon going straight up, and a crate that would like to follow it
  | "feathers" // a beak and a wing
  | "paws" // two paws over the rim, a tail behind
  | "hooves" // four hooves through the bottom, ears on top
  | "giant" // four enormous feet, and the crate sits crooked
  | "flippers" // one wet flipper and a puddle
  | "wheels" // two wheels, and a crate that rolls a little too far
  | "furniture" // turned wooden legs
  | "music" // a horn or a neck, and one note when it's put down
  | "machine" // a cable with a plug, trailing
  | "food" // a checkered napkin
  | "treasure" // a velvet rope
  | "solid"; // nothing at all; the planks complain

export interface Thing {
  id: string;
  /** With its article, for "Dad: a grand piano". At most 30 characters. */
  name: string;
  pounds: number;
  /** One line for the TV when somebody says "no way". */
  why: string;
  look: Look;
  /** Most people guess this one badly wrong. The TV prefers to explain these. */
  odd?: true;
}

/** Something that is on the bridge before anybody else. */
export interface Passenger extends Thing {
  /** "There are nine reindeer", not "there is". */
  many?: true;
}

const t = (id: string, name: string, pounds: number, look: Look, why: string, odd?: true): Thing => ({ id, name, pounds, why, look, ...(odd ? { odd } : {}) });

export const THINGS: readonly Thing[] = [
  // Things you can carry with one hand
  t("balloon-dog", "a balloon dog", 0.003, "ribbon", "One balloon and some breath. A nickel weighs more."),
  t("hamster", "a hamster", 0.3, "paws", "About five ounces, with empty cheeks."),
  t("bread", "a loaf of bread", 1.25, "food", "The standard loaf is 20 ounces."),
  t("basketball", "a basketball", 1.4, "solid", "A pro ball is 22 ounces. The air hardly counts."),
  t("eggs", "a dozen eggs", 1.5, "food", "A dozen large eggs is 24 ounces. That's what large means."),
  t("brick", "a brick", 4.5, "solid", "A standard red brick is four and a half pounds."),
  t("chihuahua", "a chihuahua", 5, "paws", "Show dogs may not go over six pounds. The attitude is extra."),
  t("skillet", "a cast iron skillet", 8, "solid", "The 12-inch one is 8 pounds, before the eggs."),
  t("oscar", "an Oscar", 8.5, "treasure", "Eight and a half pounds of bronze and gold."),
  t("milk", "a gallon of milk", 8.6, "food", "Milk is 8.6 pounds a gallon. You've carried one home."),
  t("cat", "a house cat", 10, "paws", "Ten pounds is average. At five in the morning it feels like more."),
  t("soda", "a 12-pack of soda", 10.2, "food", "Twelve cans at a bit over 13 ounces each."),
  t("syrup", "a gallon of maple syrup", 11, "food", "Syrup is 11 pounds a gallon. Milk is 8.6.", true),
  t("goose", "a goose", 11, "feathers", "A big Canada goose is about 11 pounds, all of it opinion."),
  t("turkey", "a Thanksgiving turkey", 16, "food", "The average one is 16 pounds, before the stuffing."),
  t("bowling-ball", "a bowling ball", 16, "solid", "The heaviest one allowed is 16 pounds. This is that one."),

  // Things you put down halfway up the stairs
  t("koala", "a koala", 20, "paws", "About 20 pounds. It slept through the weighing."),
  t("watermelon", "a picnic watermelon", 20, "food", "The big kind is 20 pounds, and most of it is water."),
  t("double-bass", "a double bass", 22, "music", "Only 22 pounds. The inside is nothing but air.", true),
  t("accordion", "an accordion", 24, "music", "About 24 pounds, and you wear it."),
  t("tuba", "a tuba", 25, "music", "About 25 pounds, and some people march with it."),
  t("beagle", "a beagle", 25, "paws", "About 25 pounds, if nobody leaves the cheese out."),
  t("mixer", "a stand mixer", 25, "machine", "About 25 pounds. That's why it never leaves the counter."),
  t("tire", "a car tire", 25, "solid", "About 25 pounds, without the wheel in it."),
  t("swan", "a swan", 25, "feathers", "About 25 pounds, and it can still fly."),
  t("cheeseburgers", "a hundred cheeseburgers", 26, "food", "A fast-food cheeseburger is a bit over four ounces, bun and all.", true),
  t("water", "a case of bottled water", 27, "food", "Twenty-four bottles, a little over a pound each."),
  t("gold-bar", "a gold bar", 27, "treasure", "The big bank kind is 27 pounds. Movie thieves make it look easy.", true),
  t("grill", "a charcoal grill", 32, "solid", "The classic round one is about 32 pounds, ashes not included."),
  t("typewriter", "an old office typewriter", 32, "machine", "About 32 pounds of steel, for writing letters."),
  t("microwave", "a microwave", 33, "machine", "About 33 pounds. The crumbs are extra."),
  t("stanley-cup", "the Stanley Cup", 34.5, "treasure", "34 and a half pounds, and the winners lift it over their heads.", true),
  t("cinder-block", "a cinder block", 35, "solid", "About 35 pounds. The holes are the light part."),
  t("propane", "a full propane tank", 37, "solid", "Seventeen pounds of tank and 20 of propane."),
  t("ten-speed", "a ten-speed bike from 1975", 39, "wheels", "Bikes were steel back then. This one is about 39 pounds.", true),
  t("dog-food", "a big bag of dog food", 40, "food", "It says 40 right on the bag."),
  t("car-battery", "a car battery", 40, "solid", "About 40 pounds, more than half of it lead."),
  t("water-jug", "an office water jug", 43, "solid", "Five gallons at 8.3 pounds each, plus the jug."),
  t("barbell", "an Olympic barbell", 45, "solid", "45 pounds, and nobody has put a weight on it yet."),
  t("flat-tv", "a 65-inch flat-screen TV", 50, "machine", "About 50 pounds. The old ones were three times that.", true),
  t("paper", "a box of printer paper", 50, "solid", "Ten packs at five pounds each."),
  t("hay", "a small bale of hay", 50, "food", "The kind you can throw onto a truck is about 50 pounds."),
  t("armor", "a suit of armor", 50, "treasure", "About 50 pounds. A fit knight could do a cartwheel in it.", true),
  t("pennies", "a hundred dollars in pennies", 55, "treasure", "Ten thousand pennies at two and a half grams each.", true),
  t("paint", "a big bucket of paint", 58, "solid", "Five gallons at more than 11 pounds each."),

  // Things you ask a friend for
  t("retriever", "a golden retriever", 70, "paws", "About 70 pounds, and it would like to sit on you."),
  t("penguin", "an emperor penguin", 75, "feathers", "About 75 pounds before the winter, and a lot less after."),
  t("canoe", "an aluminum canoe", 75, "solid", "The classic 17-footer is 75 pounds."),
  t("harp", "a concert harp", 80, "music", "About 80 pounds. Nobody ever offers to help the harpist."),
  t("parmesan", "a wheel of Parmesan", 85, "food", "One wheel is about 85 pounds and two years old."),
  t("toilet", "a toilet", 90, "solid", "About 90 pounds. Ask anybody who has replaced one."),
  t("footballs", "a hundred footballs", 92, "solid", "A football is just under a pound."),
  t("cement", "a bag of cement", 94, "solid", "Exactly 94 pounds. That's one cubic foot of it."),
  t("recliner", "a recliner", 100, "furniture", "About 100 pounds, plus whatever fell down the side."),
  t("wolf", "a gray wolf", 100, "paws", "A big male is about 100 pounds."),
  t("golf-balls", "a thousand golf balls", 101, "solid", "The rules of golf say 1.62 ounces a ball. The rest is multiplying.", true),
  t("segway", "a Segway", 105, "wheels", "About 105 pounds. Luckily it holds itself up."),
  t("capybara", "a capybara", 110, "paws", "About 110 pounds. Imagine a guinea pig that got promoted.", true),
  t("goat", "a goat", 135, "hooves", "About 135 pounds, including your hat."),
  t("dictionary", "a 20-volume dictionary", 138, "treasure", "The full Oxford English Dictionary is 138 pounds of words."),
  t("great-dane", "a Great Dane", 140, "paws", "About 140 pounds. It still thinks it's a lap dog."),
  t("komodo", "a Komodo dragon", 155, "paws", "About 155 pounds, with terrible breath."),
  t("keg", "a full keg of beer", 160, "solid", "160 pounds, and only 30 of that is keg."),
  t("tube-tv", "a 32-inch TV from 1999", 165, "machine", "165 pounds. It took two people and an argument.", true),
  t("washing-machine", "a washing machine", 170, "machine", "About 170 pounds. Many have a block of concrete inside."),
  t("sofa-bed", "a sofa bed", 180, "furniture", "Yes, a sofa bed is 180 pounds. Most of it is that one bar.", true),
  t("sheep", "a sheep", 180, "hooves", "About 180 pounds, some of it sweater."),
  t("moon-suit", "an Apollo moon suit", 180, "treasure", "180 pounds here, 30 on the moon."),
  t("kangaroo", "a big red kangaroo", 185, "paws", "About 185 pounds, and most of it is leg."),
  t("bowling-balls", "a dozen bowling balls", 192, "solid", "Twelve times 16 pounds."),
  t("swiss-cheese", "a full wheel of Swiss cheese", 200, "food", "About 200 pounds, holes included.", true),
  t("railroad-tie", "a railroad tie", 200, "solid", "About 200 pounds of solid oak."),
  t("porta-potty", "a porta-potty", 200, "solid", "About 200 pounds. That is an empty one."),

  // Things that need a truck
  t("baby-elephant", "a newborn elephant", 230, "giant", "About 230 pounds on its first day."),
  t("panda", "a giant panda", 250, "paws", "About 250 pounds, all of it bamboo."),
  t("ostrich", "an ostrich", 250, "feathers", "About 250 pounds, which is why it walks."),
  t("pinball", "a pinball machine", 275, "machine", "About 275 pounds, so that you can't tilt it. You can tilt it."),
  t("vespa", "a Vespa", 260, "wheels", "The small one is about 260 pounds."),
  t("pig", "a pig", 280, "hooves", "This one goes to market at about 280 pounds."),
  t("fridge", "a big refrigerator", 300, "machine", "About 300 pounds, not counting what's behind the mustard."),
  t("bathtub", "a cast iron bathtub", 320, "solid", "About 320 pounds, and nobody has let the water in yet."),
  t("llama", "a llama", 350, "hooves", "About 350 pounds. It already dislikes you."),
  t("gorilla", "a silverback gorilla", 375, "paws", "About 375 pounds, and it eats salad.", true),
  t("lion", "a lion", 420, "paws", "A grown male is about 420 pounds, plus hair."),
  t("pony", "a Shetland pony", 420, "hooves", "About 420 pounds on very short legs."),
  t("moon-buggy", "the moon buggy", 460, "wheels", "460 pounds here on Earth. They left it parked up there.", true),
  t("upright-piano", "an upright piano", 500, "music", "About 500 pounds, and it always lives upstairs."),
  t("tuna", "a bluefin tuna", 550, "flippers", "About 550 pounds. That is a lot of sandwiches.", true),
  t("v8", "a Chevy V8 engine", 575, "machine", "575 pounds, and that's only the engine."),
  t("grizzly", "a grizzly bear", 600, "paws", "About 600 pounds. We took its word for it."),
  t("syrup-barrel", "a barrel of maple syrup", 620, "food", "About 620 pounds. Thieves in Quebec once took thousands of them."),
  t("soda-machine", "a soda machine", 700, "machine", "About 700 pounds before anybody puts a can in it."),
  t("sea-lion", "a sea lion", 700, "flippers", "A big male is about 700 pounds, and loud."),
  t("jet-ski", "a jet ski", 750, "wheels", "About 750 pounds. That's what the trailer is for."),
  t("soup", "a thousand cans of soup", 780, "food", "Twelve and a half ounces each, with the can."),
  t("harley", "a big Harley", 830, "wheels", "A touring model is about 830 pounds. The jacket is separate."),
  t("golf-cart", "an electric golf cart", 1000, "wheels", "About 1,000 pounds, a third of it batteries."),
  t("grand-piano", "a concert grand piano", 990, "music", "990 pounds. The pianist gets there by taxi."),
  t("polar-bear", "a polar bear", 1000, "paws", "A grown male is about 1,000 pounds."),
  t("manatee", "a manatee", 1000, "flippers", "About 1,000 pounds of lettuce."),
  t("horse", "a horse", 1100, "hooves", "The average riding horse is about 1,100 pounds."),
  t("moose", "a moose", 1100, "hooves", "A bull is about 1,100 pounds, on borrowed legs."),
  t("camel", "a camel", 1100, "hooves", "About 1,100 pounds, and it is not in the mood."),

  // Things that need a permit
  t("cow", "a cow", 1500, "hooves", "Yes, a dairy cow is 1,500 pounds. She'd like you to step back.", true),
  t("phone-booth", "a red London phone booth", 1500, "solid", "Cast iron with a teak door: about 1,500 pounds.", true),
  t("waterbed", "a king-size waterbed", 1700, "furniture", "About 1,700 pounds with the water in. Landlords remember.", true),
  t("f1", "a Formula 1 car", 1700, "wheels", "About 1,700 pounds with the driver in it. A bison is more.", true),
  t("beetle", "an old VW Beetle", 1800, "wheels", "The classic one is about 1,800 pounds."),
  t("clydesdale", "a Clydesdale", 2000, "hooves", "About 2,000 pounds, before you hitch up the wagon."),
  t("feathers", "a ton of feathers", 2000, "feathers", "It's a ton. It's right there in the name."),
  t("bison", "a bison", 2000, "hooves", "A bull is about 2,000 pounds. Please stay in the car."),
  t("liberty-bell", "the Liberty Bell", 2080, "treasure", "2,080 pounds, crack included."),
  t("million", "a million one-dollar bills", 2200, "treasure", "Every bill weighs one gram. That adds up.", true),
  t("jelly-beans", "a million jelly beans", 2500, "food", "It's 400 to the pound, so 2,500 pounds."),
  t("giraffe", "a giraffe", 2600, "hooves", "A grown male is about 2,600 pounds, a lot of it neck."),
  t("mail-truck", "a mail truck", 2700, "wheels", "The boxy old ones are 2,700 pounds without the mail."),
  t("delorean", "a DeLorean", 2700, "wheels", "2,700 pounds of stainless steel, in any year."),
  t("pumpkin", "a world-record pumpkin", 3156, "food", "The record is 3,156 pounds. Somebody grew that on purpose.", true),
  t("civic", "a Honda Civic", 2900, "wheels", "About 2,900 pounds. Less if you vacuumed up the french fries."),
  t("hippo", "a hippo", 3300, "giant", "A grown male is about 3,300 pounds, and faster than you."),
  t("hot-tub", "a hot tub, filled", 4100, "solid", "The water alone is 3,300 pounds. Then there's the tub.", true),
  t("pickup", "a Ford F-150", 4700, "wheels", "About 4,700 pounds, before anybody asks it to help them move."),
  t("rhino", "a white rhino", 5000, "giant", "A big male is about 5,000 pounds, and he can't see you very well."),
  t("whale-tongue", "a blue whale's tongue", 6000, "flippers", "About three tons. Just the tongue.", true),

  // Things for the big bridge
  t("container", "an empty shipping container", 8200, "solid", "The 40-foot kind is about 8,200 pounds with nothing in it."),
  t("forklift", "a forklift", 9000, "wheels", "About 9,000 pounds, or it would tip over when it lifts.", true),
  t("tiny-house", "a tiny house", 10_000, "furniture", "About 10,000 pounds. Not that tiny."),
  t("monster-truck", "a monster truck", 12_000, "wheels", "About 12,000 pounds, and a fifth of that is tires."),
  t("david", "Michelangelo's David", 12_500, "treasure", "Seventeen feet of marble: 12,500 pounds."),
  t("elephant", "an African elephant", 13_000, "giant", "A grown bull is about 13,000 pounds. He'll remember you asked."),
  t("wienermobile", "the Wienermobile", 14_000, "wheels", "About 14,000 pounds. The bun is the heavy part."),
  t("routemaster", "a double-decker bus", 16_500, "wheels", "The classic red London one, with nobody on it."),
  t("t-rex", "a T. rex", 18_000, "giant", "About nine tons, if the bones are telling the truth."),
  t("steamroller", "a steamroller", 20_000, "wheels", "The classic one was sold as the ten-ton roller."),
  t("easter-head", "an Easter Island head", 28_000, "treasure", "The average one is 14 tons. There's a body under there, too."),
  t("big-ben", "Big Ben", 30_000, "music", "That's the bell, not the tower. The bell alone is 15 tons.", true),
  t("fire-truck", "a fire truck", 38_000, "wheels", "About 19 tons, with the water on board."),
  t("pool", "a backyard pool, full", 42_000, "solid", "5,000 gallons at 8.3 pounds each. More than a fire truck.", true),
  t("stonehenge", "a stone from Stonehenge", 50_000, "treasure", "The big ones are 25 tons, and somebody dragged them there."),
  t("cement-truck", "a loaded cement truck", 66_000, "wheels", "The concrete alone is 40,000 pounds. Then there's the truck."),
  t("eighteen-wheeler", "a loaded 18-wheeler", 80_000, "wheels", "80,000 pounds is as heavy as the law allows."),
  t("subway-car", "a New York subway car", 85_000, "wheels", "About 85,000 pounds. The smell weighs nothing."),
  t("jet", "an empty 737", 91_000, "wheels", "About 91,000 pounds before people and their carry-ons."),
];

const g = (id: string, name: string, pounds: number, look: Look, why: string, many?: true): Passenger => ({ id, name, pounds, why, look, ...(many ? { many } : {}) });

/**
 * Already on the bridge on crossings 3 and 5. Named, never weighed in advance.
 * The id is "g-" and then what it is made of, so that nobody meets a polar bear
 * on the bridge after having carried one.
 */
export const PASSENGERS: readonly Passenger[] = [
  g("g-turkey", "twenty turkeys", 320, "feathers", "Twenty turkeys at 16 pounds each.", true),
  g("g-goose", "thirty geese", 330, "feathers", "Thirty geese at 11 pounds. The noise is extra.", true),
  g("g-retriever", "six golden retrievers", 420, "paws", "Six dogs at 70 pounds each, all very pleased to see you.", true),
  g("g-sofa-bed", "two sofa beds", 360, "furniture", "Two at 180 pounds. Somebody is moving out.", true),
  g("g-bathtub", "a bathtub full of water", 650, "solid", "320 pounds of iron tub and 40 gallons of water."),
  g("g-penguin", "ten emperor penguins", 750, "feathers", "Ten penguins at 75 pounds each.", true),
  g("g-gorilla", "two gorillas", 750, "paws", "Two silverbacks at 375 pounds each.", true),
  g("g-harley", "a big Harley", 830, "wheels", "A touring model is about 830 pounds."),
  g("g-upright-piano", "two upright pianos", 1000, "music", "Two pianos at 500 pounds each, slightly out of tune.", true),
  g("g-polar-bear", "a polar bear", 1000, "paws", "A grown male is about 1,000 pounds."),
  g("g-horse", "a horse", 1100, "hooves", "The average riding horse is about 1,100 pounds."),
  g("g-panda", "five giant pandas", 1250, "paws", "Five pandas at 250 pounds each.", true),
  g("g-cow", "a cow", 1500, "hooves", "A dairy cow is 1,500 pounds. Nobody knows who brought her."),
  g("g-moose", "two moose", 2200, "hooves", "Two bulls at 1,100 pounds each.", true),
  g("g-reindeer", "nine reindeer", 2700, "hooves", "Nine reindeer at about 300 pounds. One is mostly nose.", true),
  g("g-hippo", "a hippo", 3300, "giant", "A grown male is about 3,300 pounds."),
];

const byId = new Map<string, Thing>([...THINGS, ...PASSENGERS].map((x) => [x.id, x]));

export function thing(id: string): Thing {
  const x = byId.get(id);
  if (!x) throw new Error(`There is no thing called ${id}.`);
  return x;
}

/** What something is made of: "g-cow" and "cow" are the same animal. */
export const kin = (id: string): string => id.replace(/^g-/, "");
