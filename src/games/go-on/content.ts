/**
 * What people are asked to talk about. Everybody has an opinion on all of it,
 * nobody has to be ashamed of any of it, and a ten-year-old can answer too.
 *
 * Three shelves, so that the couch always chooses between three different
 * kinds of trouble: something to complain about, something to explain and
 * something to wonder about. The fourth shelf is about the people in the room
 * and opens in the second round.
 *
 * Ids are for good: rooms remember them so that nobody gets the same subject
 * twice. Change the words if you like, but never reuse an id. Retired ones:
 * parallel, hot-dog, snooze, p-lifeguard.
 */

export type Shelf = "complain" | "explain" | "wonder" | "person";

export interface Subject {
  id: string;
  shelf: Shelf;
  /** "{name}" stands for somebody on the couch. */
  text: string;
}

type Row = readonly [id: string, text: string];

const COMPLAIN: readonly Row[] = [
  ["dishwasher", "What do other people get wrong about loading a dishwasher?"],
  ["thermostat", "Who should be allowed to touch the thermostat, and who should not?"],
  ["towels", "What is the right way to fold a towel, and why do people resist it?"],
  ["fridge", "What is always at the back of the fridge, and whose fault is it?"],
  ["roll", "Toilet paper: over or under, and what do we do about the others?"],
  ["leftovers", "What are the rules for eating leftovers that somebody else brought home?"],
  ["speakerphone", "What should happen to people who use speakerphone in a waiting room?"],
  ["cart", "What goes through your mind when you see a shopping cart left in a parking space?"],
  ["movie", "What is the right amount of talking during a movie?"],
  ["group-text", "What is wrong with the average group text?"],
  ["microwave", "Why do people stop the microwave with one second left and walk away?"],
  ["scissors", "Where do all the good scissors go?"],
  ["charger", "What happens to phone chargers in a house with more than one person?"],
  ["boarding", "How would you fix the way people get on an airplane?"],
  ["self-checkout", "What is your honest opinion of the self-checkout?"],
  ["four-way", "What goes wrong at a four-way stop?"],
  ["phone-menu", "What is wrong with reading a restaurant menu on your phone?"],
  ["wrapping", "What do people get wrong about wrapping a present?"],
  ["potluck", "What should nobody ever bring to a potluck?"],
  ["noise", "Which everyday noise should be against the law?"],
  ["alarms", "What is going on with people who set six alarms?"],
  ["umbrella", "How should a person carry an umbrella on a crowded sidewalk?"],
  ["sandwich-cut", "How should a sandwich be cut, and what is wrong with the other way?"],
  ["hotel-shower", "What is the problem with hotel showers?"],
  ["pillows", "How many throw pillows are too many, and what are they for?"],
  ["leaf-blower", "What would you like to say to a person with a leaf blower at seven in the morning?"],
  ["last-cookie", "What is the correct thing to do with the last cookie on the plate?"],
  ["remote", "Who should hold the remote, and what are the duties of that office?"],
  ["goodbye", "Why does it take people so long to say goodbye at a front door?"],
  ["wind-chimes", "What is the trouble with wind chimes?"],
  ["elevator", "What do people do in elevators that they should not do?"],
  ["back-in-place", "Why is it so hard to put a thing back where it was?"],
  ["password", "What do you say to a website that wants a capital, a number and a symbol?"],
  ["parking", "What can you tell about a person from the way they park?"],
];

const EXPLAIN: readonly Row[] = [
  ["fitted-sheet", "How do you fold a fitted sheet? From the beginning, please."],
  ["sandwich", "How do you build a proper sandwich, from the bottom up?"],
  ["trunk", "How do you pack the trunk of a car for a week away?"],
  ["nap", "What goes into a truly great nap?"],
  ["eggs", "What is the secret to scrambled eggs?"],
  ["flat-pack", "How do you put furniture together without losing a friend?"],
  ["campfire", "How do you build a campfire that really lights?"],
  ["cat", "How do you get a cat to do anything at all?"],
  ["one-trip", "How do you get all the groceries in from the car in one trip?"],
  ["gas-station", "What is your strategy in the snack aisle of a gas station?"],
  ["watermelon", "How do you pick a good watermelon from the outside?"],
  ["lights", "How do you untangle a string of lights and stay calm?"],
  ["escape", "How do you politely get out of a long conversation?"],
  ["buffet", "What is the right way to take on a buffet?"],
  ["pancakes", "What can go wrong with a pancake, and how do you prevent it?"],
  ["lawn", "What is the proper way to mow a lawn?"],
  ["grill", "What are the rules around a barbecue grill, and who makes them?"],
  ["hide-present", "Where do you hide a present in a house full of people?"],
  ["ketchup", "How do you get the last of the ketchup out of the bottle?"],
  ["wake-up", "How do you wake somebody up without starting a fight?"],
  ["comforter", "How do you get a comforter into a duvet cover and come out alive?"],
  ["popcorn", "How do you make popcorn the right way?"],
  ["board-game", "How do you explain a board game to people who aren't listening?"],
  ["forgot-name", "What do you do when you have forgotten somebody's name?"],
  ["directions", "How do you get from here to the grocery store? Leave nothing out."],
  ["snowman", "What are the stages of building a good snowman?"],
  ["spider", "What is the procedure when there is a spider in the bathtub?"],
  ["tent", "How do you put up a tent, and at what point does the arguing start?"],
  ["chips", "How do you open a bag of chips in a quiet room?"],
  ["groceries", "In what order do you put groceries in a bag, and why?"],
  ["houseplant", "How do you keep a houseplant alive?"],
  ["car-seats", "What is the perfect seating plan for a long car ride?"],
  ["hiccups", "What really works against hiccups?"],
  ["hotel-room", "What do you do in the first ten minutes in a hotel room?"],
  ["couch-car", "How do you move a couch in a car that is smaller than the couch?"],
];

const WONDER: readonly Row[] = [
  ["gravel", "What is there to say about gravel?"],
  ["gift-shop", "If this house were a museum, what would they sell in the gift shop?"],
  ["raccoons", "What do you think raccoons say about us?"],
  ["neighbor", "Which animal would make the best neighbor?"],
  ["vegetable", "What is the most underrated vegetable, and who is holding it back?"],
  ["toy", "What was the best toy you ever had, and where is it now?"],
  ["smell", "What is the best smell in the world, and where do you find it?"],
  ["street", "If you could name a street, what would you call it, and why?"],
  ["kitchen-tool", "What is the greatest invention in the kitchen?"],
  ["stick", "Which food should come on a stick, and which never should?"],
  ["bench", "What makes a good bench?"],
  ["bees", "What is your history with bees?"],
  ["barn", "What would you do with a very large, very empty barn?"],
  ["best-seat", "What is the best seat in any room, and how do you get it?"],
  ["breakfast", "What would breakfast be like if you were in charge of it?"],
  ["weather", "What is the best kind of weather, and what do people see in the others?"],
  ["stain", "What is the story behind a dent or a stain in your house?"],
  ["dogs", "What do dogs really understand, and what are they just being polite about?"],
  ["small-victory", "Which small victory makes your whole day?"],
  ["eighth-day", "If the week had an eighth day, what would it be for?"],
  ["house-sound", "What is the most beautiful sound in a house?"],
  ["school", "What would you teach if you had your own school and nobody to stop you?"],
  ["ducks", "What is the truth about ducks?"],
  ["outdoor-meal", "What is the best meal you ever had outdoors?"],
  ["thrown-away", "What does everybody throw away that is still perfectly good?"],
  ["time-machine", "What would you do with a time machine and only one afternoon?"],
  ["saturday", "What happens on a perfect Saturday, hour by hour?"],
  ["found", "What is the best thing you ever found?"],
  ["junk-drawer", "What is in the junk drawer, and why can none of it leave?"],
  ["ghosts", "What do ghosts do all day?"],
  ["vehicle", "What is the greatest vehicle ever built? It doesn't have to be a car."],
  ["furniture-talk", "If your furniture could talk, which piece would have a complaint?"],
  ["power-outage", "The power is out until morning. What is your plan?"],
  ["goose", "What is going on in the mind of a goose?"],
  ["hardware-store", "What is the most exciting part of a hardware store?"],
  ["moon", "What do you know about the moon?"],
  ["one-chore", "If you could only keep one chore, which one would it be?"],
];

const PERSON: readonly Row[] = [
  ["p-best", "What does {name} do better than anybody else in this room?"],
  ["p-car", "What should a person know before a long car ride with {name}?"],
  ["p-cooking", "If {name} had a cooking show, what would it be like?"],
  ["p-statue", "If there were a statue of {name}, what would it be doing?"],
  ["p-no-phone", "What would {name} do with a whole day and no phone?"],
  ["p-island", "What would {name} pack for a desert island?"],
  ["p-planet", "How would you explain {name} to a visitor from another planet?"],
  ["p-airline", "What would it be like to fly with an airline run by {name}?"],
  ["p-appliance", "If {name} were a kitchen appliance, which one, and why?"],
  ["p-hero", "What kind of superhero would {name} be, and who would design the cape?"],
  ["p-weather", "What would the weather report be like if {name} did it?"],
  ["p-crossing", "What kind of crossing guard would {name} be?"],
  ["p-store", "If {name} opened a store, what would it sell?"],
  ["p-tour", "What happens on a guided tour with {name}?"],
  ["p-locked", "How would {name} get out of a locked room?"],
  ["p-hotel", "What are the house rules in a hotel run by {name}?"],
  ["p-song", "If {name} had a theme song, how would it go, and when would it play?"],
  ["p-goat", "What would {name} do first after winning a goat?"],
  ["p-team", "What is the best thing about having {name} on your team?"],
  ["p-dog", "How would {name} train a very stubborn dog?"],
  ["p-book", "If {name} wrote a book, what would it be called, and how would it end?"],
  ["p-sell", "What could {name} sell you that you don't need?"],
  ["p-thinking", "What do you think is going through {name}'s head right now?"],
  ["p-holiday", "If there were a National {name} Day, how would people celebrate it?"],
];

const shelf = (shelf: Shelf, rows: readonly Row[]): Subject[] => rows.map(([id, text]) => ({ id, shelf, text }));

export const SUBJECTS: readonly Subject[] = [...shelf("complain", COMPLAIN), ...shelf("explain", EXPLAIN), ...shelf("wonder", WONDER), ...shelf("person", PERSON)];

const byId = new Map(SUBJECTS.map((s) => [s.id, s]));

/** The words of a subject. `name` is whoever it is about, for the ones that are about somebody. */
export function textOf(id: string, name = "Somebody"): string {
  return (byId.get(id)?.text ?? "What would you like to talk about?").replaceAll("{name}", name);
}
