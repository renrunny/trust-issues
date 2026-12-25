/**
 * What the judge says. The judge has been doing this for a very long time and
 * can't see the exhibits, only the people holding them, so no line may claim
 * to know what is in anybody's hands. Server only; views carry one finished line.
 *
 * {name} is whoever the moment is about, {names} all of them, or "some of you"
 * when that would be a list.
 *
 * Some lines are the rules of the moment, spoken. In those groups every line
 * has to say the rule, because a newcomer hears only one of them.
 */

export const JUDGE = {
  /** The first run of the game. Every line explains it. */
  fetchFirst: [
    "Fetch what your phone asks for. Then we guess what it asked.",
    "Fetch it fast. The others guess what you were asked for.",
    "Your phone wants something. Get it. We guess what it wanted.",
  ],
  fetch: [
    "More evidence. The court is not sure why.",
    "The court is still not convinced. Go again.",
    "Back to work. The kitchen has more.",
    "The shelf looks empty. The judge blames all of you.",
  ],
  fetchLast: [
    "This one is about you people. Every order has a name in it.",
    "Last round. Every order has somebody's name in it.",
    "Last round. Fetch for the person, not for the thing.",
  ],
  /** Everybody is sitting down again except for one. */
  lastOne: [
    "Everybody is back but {names}. The court taps its foot.",
    "Only {names} is still out there. Hurry.",
    "We are all looking at the door, {names}.",
    "{names}. We can hear you in there.",
  ],
  /** The clock has stopped. */
  allBack: ["Everybody is back. Sit down."],
  /** Everybody sits down and sees a board for the first time. */
  docketFirst: ["Be seated. Six orders. Some of them were yours.", "Six orders on the board. Now, who was asked for what?"],
  docket: [
    "Be seated. Let's see what you dragged in.",
    "Be seated. The court has already seen enough.",
    "All rise. Never mind. Sit down.",
    "Quiet, please. Some of us have been here since morning.",
    "The court will now look at things from your house.",
  ],
  /** Two names for every order. Every line says so, and that nobody was asked about themselves. */
  docketLast: ["Two names for every order. Nobody got their own.", "Same order, two names. Whose is it? Nobody got their own."],
  /** Two people do get their own, or there would be nothing to guess. */
  docketLastTwo: ["Two names for every order. It could be either of you.", "Same order, both your names. Whose is it?"],
  /** They may still come. */
  docketMissing: ["The court starts without {names}.", "{names}, the court is not waiting any longer.", "No sign of {names}. The court will manage."],
  docketNobody: ["Nobody brought anything. The court had an early lunch.", "No evidence at all. The judge would like to go home."],
  /** Somebody holds something up. Every line says the rule. */
  look: [
    "{names}, hold it up. No words, no acting.",
    "{names}, show the court. Keep still, say nothing.",
    "Up it goes, {names}. No words, no acting.",
    "{names}, lift the evidence. No words, no acting.",
    "Next. {names}, hold it up. Keep still, say nothing.",
    "{names}, let the thing speak. No acting.",
  ],
  lookPair: [
    "{names}, hold them up. No words, no acting.",
    "{names}, show the court. Keep still, say nothing.",
    "Two at once. {names}, no words, no acting.",
  ],
  /** They came back after the court had started, and that costs a point. */
  lookLate: ["Late evidence from {names}. That costs a point. Hold it up.", "{names} made it after all. Minus one point. Hold it up."],
  /** After the stamp, for somebody whom not everybody understood. */
  defend: [
    "Now explain yourself, {name}.",
    "{name}. Why.",
    "{name}. That? Really?",
    "{name}, the court is listening. It has no choice.",
    "In your own words, {name}. Few of them.",
    "{name}, talk us through it.",
    "The court would love to understand this, {name}.",
    "Go on, {name}. Make it make sense.",
  ],
  /** Not a single juror had it. */
  defendNobody: ["{name}, who did you think would get that?", "Help us, {name}. All of us.", "{name}, start from the beginning.", "{name}, the court needs to sit down for this."],
  /** One of two has to explain. It says who, and nothing about why. */
  defendPair: [
    "The court has questions for {name}.",
    "{name}, stay standing. Explain.",
    "{name}, the court picks you. Explain.",
    "The court would like to hear from {name}.",
  ],
  /** The first objection to an exhibit: {name} may ask one question. */
  sustained: ["Sustained. {name}, one question.", "Sustained. Ask, {name}.", "The court allows it. {name}, one question.", "Fair. One question, {name}."],
  /** All others. They come fast, so they are short. */
  overruled: [
    "Overruled.",
    "No.",
    "Overruled. Sit down.",
    "Noted. Overruled.",
    "Overruled, but nicely done.",
    "On what grounds? Never mind.",
    "The court is eating.",
    "Overruled. Louder next time.",
    "That is not a word here.",
    "Overruled. Everybody saw that.",
    "The court agrees. Overruled.",
  ],
  /** On the stamp: everybody had it, the only juror did, some did, nobody did. */
  everybody: [
    "Everybody got it. The court is suspicious.",
    "A perfect match. That never happens here.",
    "All correct. Somebody write down the date.",
    "The whole jury agrees. It feels strange.",
    "No doubt at all. The court is a little moved.",
    "All of you. No questions. Next.",
  ],
  /** With two people there is only one juror, and they had it. */
  onlyJuror: [
    "Correct. You two have met before.",
    "A match. The whole jury of one agrees.",
    "Correct. The court is starting to believe in you two.",
    "That is a match. The court suspects a rehearsal.",
    "Correct. Nobody was there to disagree.",
    "A match. It feels almost legal.",
  ],
  some: [
    "The jury is split. So is the judge.",
    "Some of you see it. The rest are honest.",
    "Close enough for this court.",
    "Half a case is still a case.",
    "The court has accepted worse.",
    "It will do. It will have to.",
    "Some believed it. The court envies them.",
    "Reasonable. For this room.",
  ],
  nobody: [
    "Nobody saw that coming. Not even the law.",
    "In thirty years, the court has never been this lost.",
    "Not one of you. The court is impressed.",
    "The judge will think about this at night.",
    "Zero. The stamp was embarrassed too.",
    "A bold choice. That is the legal term.",
  ],
  /** Two stamps at once. */
  pair: [
    "Two down. The court needs a glass of water.",
    "The court will need a bigger shelf.",
    "Both noted. Neither forgotten.",
    "That is two things the court can't unsee.",
    "Moving on, while we still can.",
  ],
  vote: [
    "Hold them all up. Which one is Exhibit A?",
    "Last look. Which one is Exhibit A?",
    "Everything up. Which one is Exhibit A?",
  ],
  /** Everybody has voted but them. */
  chase: ["{names}, the court needs your vote.", "The count is short. {names}, your phone.", "{names}. Vote. Then we can all go home."],
  winner: [
    "{names} brought Exhibit A. The court will keep it.",
    "Exhibit A, from {names}. Handle it with care.",
    "It goes on the shelf, {names}. You may visit.",
    "Exhibit A belongs to {names}. So does the blame.",
  ],
  tie: ["{names} both brought Exhibit A. The alphabet will cope.", "Two favorites, {names}. The court owns a second shelf."],
  crowd: ["That is a lot of Exhibit A. The court gives up."],
  /** All the votes went to people who didn't vote themselves. */
  unclaimed: ["{names} got the votes but didn't vote. No Exhibit A.", "Votes for {names}, none from {names}. No Exhibit A."],
  over: [
    "Court is adjourned. Please put everything back.",
    "Case closed. Somebody owes the kitchen an apology.",
    "That is all. I was never here.",
    "Court is adjourned. The shelf stays.",
  ],
} as const satisfies Record<string, readonly string[]>;

export type Occasion = keyof typeof JUDGE;
