/**
 * The racers: whoever in the cast nobody at the table is playing tonight.
 *
 * `cast` is the index into the cast (src/components/cast/members.tsx); the
 * names are repeated here so that the rules don't have to load the drawings.
 * tests/games/fix-is-in.test.ts checks that the two agree.
 *
 * Bios are what the paddock board says under a racer. At most 46 letters. The
 * place in the list is the id for "this family has read this one": change the
 * words if you like, but only add at the end.
 */

export interface Racer {
  cast: number;
  name: string;
  bios: readonly string[];
}

/** Does the talking whenever nobody is playing as him, and therefore never runs. */
export const COMMENTATORS = [26, 13, 27] as const;

export const RACERS: readonly Racer[] = [
  { cast: 0, name: "Big Dill", bios: ["Trained in a jar. Excellent lungs.", "Runs cold. Bring a napkin.", "Says it's a big deal. Says it a lot."] },
  { cast: 1, name: "Boo Dunnit", bios: ["Goes through walls. Rarely on purpose.", "Has never touched the ground. Or a medal.", "Disappears when it matters."] },
  { cast: 2, name: "Crusty", bios: ["Jumps up at the bell. Any bell.", "Always lands butter side down.", "Best before noon."] },
  { cast: 3, name: "Spike", bios: ["Needs one drink a month.", "Hugs by appointment only.", "Nobody ever gave this one a pat on the back."] },
  { cast: 4, name: "Shady Earl", bios: ["Tips over when things get serious.", "Won't run without a saucer.", "Full of tea and other people's secrets."] },
  { cast: 5, name: "Luna Tick", bios: ["Only properly awake after dark.", "Comes and goes. Mostly goes.", "Runs in phases."] },
  { cast: 6, name: "Benedict", bios: ["Trains gently. Very gently.", "One crack away from breakfast.", "Tips the hat to everyone. Loses two seconds."] },
  { cast: 7, name: "Cloudia", bios: ["Drifts, then thunders.", "Brings her own weather.", "Has rained out three picnics this week."] },
  { cast: 8, name: "The Pit", bios: ["Ripe for nine minutes. Could be these.", "Hard on the inside. Fine everywhere else.", "Goes well with chips. Not with others."] },
  { cast: 9, name: "Connie Cone", bios: ["Has stopped more traffic than anyone here.", "Stands still beautifully. This is running.", "On loan from the highway department."] },
  { cast: 10, name: "Lefty", bios: ["Still looking for Righty.", "Missing from the laundry since March.", "Very good at turning left. Only left."] },
  { cast: 11, name: "Fun Gus", bios: ["Trains in the dark. Won't say why.", "Fun at parties. Damp at breakfast.", "Popped up overnight."] },
  { cast: 12, name: "Wicked", bios: ["Starts bright. Ends in a puddle.", "Please keep away from the curtains.", "Smells faintly of vanilla and trouble."] },
  { cast: 13, name: "Stool Pigeon", bios: ["Knows who did it. Will talk for bread.", "Could fly. Prefers to make a point.", "Stops for crumbs. All crumbs."] },
  { cast: 14, name: "Glazey", bios: ["Rolls downhill. Regrets uphill.", "There's a hole in the training plan.", "Leaves a trail. It's icing."] },
  { cast: 15, name: "The Big Cheese", bios: ["Owns the track, if you ask. Don't ask.", "Has an alibi with a few holes in it.", "Doesn't sweat. Glistens."] },
  { cast: 16, name: "Red Herring", bios: ["Don't look here. Look over there.", "Has nothing to do with anything.", "Probably not important."] },
  { cast: 17, name: "Cat Burglar", bios: ["Lands well. Leaves by the window.", "Didn't come in through the gate.", "Carries a bag. Don't ask about the bag."] },
  { cast: 18, name: "Mugshot", bios: ["Can't start before the first coffee.", "Runs hot, then lukewarm, then forgotten.", "Better than yesterday. Still a Monday."] },
  { cast: 19, name: "Squid Pro Quo", bios: ["Does you a favor. Keeps the receipt.", "Many arms, one tie, no comment.", "Leaves in a cloud of ink."] },
  { cast: 20, name: "Loan Shark", bios: ["Lends you a lead. Wants it back.", "Circles once before passing.", "Dressed for a meeting. This isn't one."] },
  { cast: 21, name: "Sitting Duck", bios: ["Trained in the tub.", "An easy target, and at peace with it.", "Squeaks when passed."] },
  { cast: 22, name: "Hissy Fit", bios: ["Takes losing well. No, sorry. Badly.", "Has never cleared a hurdle. Goes under.", "Arrived in a basket."] },
  { cast: 23, name: "Bad Apple", bios: ["Has a passenger. The passenger steers.", "Fell far from the tree and kept running.", "Can spoil a whole race."] },
  { cast: 24, name: "Banana Split", bios: ["Has a complicated history with peels.", "Drops things on the track. Can't help it.", "Splits under pressure."] },
  { cast: 25, name: "Cry Baby", bios: ["Everyone else cries. This one starts it.", "Has layers. They all want to go home.", "Emotional at the start. And the end. And now."] },
  { cast: 26, name: "Common Tater", bios: ["Usually does the talking.", "Has a headset and opinions.", "Knows this track from a chair."] },
  { cast: 27, name: "Count Down", bios: ["Never late. Never lets you forget it.", "Wound up since this morning.", "Goes off at seven, wherever that is."] },
  { cast: 28, name: "Miss Fortune", bios: ["Knows who wins. Won't say.", "Sees a trip in your future. And a fall.", "Lucky numbers: 4, 11, and not last."] },
  { cast: 29, name: "Cold Shoulder", bios: ["Not speaking to anyone in this race.", "Quick, because of the sun.", "Drips on the finish line. Calls it style."] },
  { cast: 30, name: "Dicey", bios: ["Anything can happen. Usually a three.", "Wins one in six. Don't ask about the rest.", "Made of corners. Hates corners."] },
  { cast: 31, name: "Paige Turner", bios: ["Skips straight to the last page.", "Slow in the middle. Good ending.", "Can't be put down. Has been tripped."] },
];
