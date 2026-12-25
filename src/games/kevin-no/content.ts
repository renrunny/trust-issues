/**
 * Every word and every field of Kevin, No. Server only: rules.ts sends each
 * screen the line of the moment, and nothing imports this from client.tsx.
 *
 * In the lines: {dog} is a player's name, {n} a number in words, {N} the same
 * with a capital, {thing} something that stands in the field.
 */

import type { FieldCard } from "./field";

export interface Text {
  id: string;
  text: string;
}

const number = (prefix: string, lines: readonly string[]): Text[] => lines.map((text, i) => ({ id: `${prefix}${i + 1}`, text }));

/* ------------------------------------------------------------------ */
/* Fields. The seed decides where everything stands; each one has been */
/* played by simulated dogs and looked at.                             */
/* ------------------------------------------------------------------ */

const fields = (scene: FieldCard["scene"], prefix: string, list: readonly (readonly [name: string, seed: number])[]): FieldCard[] =>
  list.map(([name, seed], i) => ({ id: `${prefix}${i + 1}`, name, scene, seed }));

export const FIELDS: readonly FieldCard[] = [
  ...fields("meadow", "m", [
    ["Nettle Corner", 2101],
    ["The Back Forty", 102],
    ["Soggy Bottom", 2103],
    ["Mostly Gravel", 2104],
    ["Thistle Do", 1105],
    ["The Long Way Round", 3106],
    ["Lower Upper Meadow", 107],
    ["Upper Lower Meadow", 4108],
    ["The Wet Corner", 3109],
    ["Gary's Old Place", 3110],
    ["The Disputed Acre", 5111],
    ["Field 7, Formerly 6", 4112],
    ["Mud, Mostly", 13113],
    ["Windy for No Reason", 3114],
    ["Not the Golf Course", 4115],
    ["Kevin's Favorite", 2116],
    ["Behind the Hill", 3117],
    ["The Gate Sticks", 3118],
    ["The Neighbor's, Probably", 1119],
    ["Dandelion Country", 2120],
    ["Former Parking Lot", 1121],
    ["Little Big Meadow", 1122],
    ["The Quiet One", 8123],
    ["Bee Meadow", 2124],
  ]),
  ...fields("wedding", "w", [
    ["The Hendersons' Big Day", 1201],
    ["Dana and Phil, Finally", 6202],
    ["Cousin Rhonda, Again", 10203],
    ["Meg and Also Greg", 5204],
    ["A Small Wedding for 200", 2205],
    ["Tina Said Yes", 5206],
    ["Weather Permitting", 1207],
    ["Carl and Carla", 1208],
    ["An Open-Air Mistake", 7209],
    ["The Rehearsal", 1210],
    ["Steve's Third Speech", 211],
    ["Something Borrowed", 1212],
    ["White Tent, Muddy Shoes", 12213],
    ["The Caterer's Bad Day", 9214],
    ["Bring a Jacket", 8215],
    ["Nobody Checked for Sheep", 3216],
    ["Everyone Brought a Salad", 6217],
    ["Dress Code: Boots", 11218],
    ["The Band Is Late", 13219],
    ["Vows Near Cows", 9220],
    ["Save the Date", 6221],
    ["The Cake Is Almost Level", 8222],
    ["Love on a Slope", 2223],
    ["Plus One Flock", 224],
  ]),
  ...fields("evening", "e", [
    ["Almost Dark Acre", 301],
    ["Last Light Meadow", 302],
    ["Where's My Hat Hill", 1303],
    ["Owl Corner", 4304],
    ["The Long Shadow", 6305],
    ["Supper's Getting Cold", 1306],
    ["Moth Meadow", 2307],
    ["Half Past Kevin", 5308],
    ["Five More Minutes", 7309],
    ["The Dim Field", 310],
    ["Cricket Country", 5311],
    ["Firefly Flats", 6312],
    ["Nearly Bedtime", 2313],
    ["Dusk, Sort Of", 5314],
    ["One Flashlight", 2315],
    ["Fog by Nine", 8316],
    ["The Sun Gave Up", 1317],
    ["Porch Light Meadow", 5318],
    ["Yawning Acre", 319],
    ["Low Visibility Lane", 2320],
    ["Everybody Looks Alike", 1321],
    ["Hatless Hollow", 1322],
    ["The Darker Half", 323],
    ["Count Them Again", 3324],
  ]),
];

/* ------------------------------------------------------------------ */
/* While the dogs are being placed                                     */
/* ------------------------------------------------------------------ */

/** The rules, one at a time, when they are first needed. By field and bark. */
export const TEACH = {
  "1:1": "Get them in the pen. Sheep run from a dog. Kevin runs to it.",
  "1:2": "Kevin only goes in if the nearest dog is in the pen. Worth ten.",
  "1:3": "The others walk in by themselves once they reach the straw.",
  "2:1": "It's a wedding. Whoever runs through the tent counts double.",
  "3:1": "Kevin lost his hat. Everything counts double from here.",
  /** Only if he has run to somebody: that phone shows his hat. */
  "3:2": "One of you can still see his hat. Speak up.",
  /** The last field has been counted, and Kevin has his hat back. */
  counted: "One bark left, and it's all about Kevin.",
  "3:4": "Just Kevin now. He runs from dog to dog. Lead him to the pen.",
  /** The same if he was in the pen a moment ago. */
  out: "Kevin got out. He runs from dog to dog. Lead him to the pen.",
  /** The second half of it, a few seconds later. */
  also: "The later he meets you, the more you get. No pen, no points.",
} as const;

/** While the others are still out there and he is not. */
export const HOME: readonly Text[] = number("home-", [
  "Kevin is in the pen. He's telling the hay how he did it.",
  "Kevin saved everybody a spot. The same spot.",
  "Kevin is in the pen, asking who else is coming.",
  "Kevin has rearranged the hay.",
  "Kevin is leaning on the gate. Somebody watch the gate.",
  "Kevin put himself in charge of the door.",
  "Kevin would like to go out again. No, Kevin.",
  "Kevin says the pen is smaller on the inside.",
  "Kevin is watching from the pen. He has notes.",
  "Kevin has been in there one minute. He's changed.",
  "Kevin introduced himself to the hay.",
  "Kevin is in. He wants to know if this is it.",
  "Kevin is cheering for both sides.",
  "Kevin is home. Get the others before he has an idea.",
  "Kevin says it's nice in there. Nobody asked.",
  "Kevin found the loose board. He's just looking at it.",
]);

export const KEVIN: readonly Text[] = number("k", [
  "Kevin has seen a bee.",
  "Kevin is looking at you. Yes, you.",
  "Kevin thinks this is a parade.",
  "Kevin is ready. Nobody asked for what.",
  "Kevin heard his name. He's thrilled.",
  "Kevin is pretending to be a dog.",
  "Kevin believes the clouds are his cousins.",
  "Kevin has a plan. It's the old plan.",
  "Kevin likes all of you the same, which is a lot.",
  "Kevin counted the sheep. He got to Kevin.",
  "Kevin reviewed the pen. Two stars.",
  "Kevin would like to meet the dogs.",
  "Kevin is standing very still. He calls it hiding.",
  "Kevin forgot what he was chewing.",
  "Kevin is practicing his bark.",
  "Kevin waved. Nobody waved back.",
  "Kevin thinks woof means hello.",
  "Kevin found a stick. He's not ready to talk about it.",
  "Kevin made friends with a fence post.",
  "Kevin was told. Kevin was told twice.",
  "Kevin is facing the wrong way on purpose.",
  "Kevin just remembered something. It's gone again.",
  "Kevin is not in trouble. Kevin is never in trouble.",
  "Kevin licked the gate. That was his morning.",
  "Kevin has three followers. He calls it a movement.",
  "Kevin isn't lost. The field is.",
  "Kevin would follow you anywhere but in.",
  "Kevin has opinions about the hay.",
  "Kevin is warming up. For what, he'll find out.",
  "Kevin keeps one ear open. It's the wrong ear.",
  "Kevin tried the pen once. It was full of sheep.",
  "Kevin thinks he's the shepherd.",
  "Kevin is on a break.",
  "Kevin hopes somebody will bark. Anybody.",
  "Kevin heard there would be snacks.",
  "Kevin knows a shortcut. He always knows a shortcut.",
  "Kevin is saying goodbye to a daisy.",
  "Kevin is winning, in his opinion.",
  "Kevin is right where he meant to be, he says.",
  "Kevin asked to see the other gate. There is no other gate.",
  "Kevin was going to come in. Then he wasn't.",
  "Kevin is racing a snail. It's close.",
  "Kevin thinks the others are running a race.",
  "Kevin has named the grass.",
  "Kevin put a daisy in his hat. Then he ate it.",
  "Kevin hears very well. He listens differently.",
  "Kevin is halfway through a thought.",
  "Kevin believes in you.",
  "Kevin left the group chat.",
  "Kevin is being very brave about a butterfly.",
  "Kevin asked for a window seat.",
  "Kevin is first in line for something else.",
  "Kevin said he'd be right back. That was Tuesday.",
  "Kevin is looking for the exit. It's the entrance.",
  "Kevin would run this place differently.",
  "Kevin ate the map.",
  "Kevin has decided not to decide.",
  "Kevin got dressed for this. Just the hat.",
  "Kevin wants to know who's a good dog.",
  "Kevin is keeping his options open.",
]);

/** Field 3, once somebody has seen which one ran the wrong way. */
export const HATLESS: readonly Text[] = number("h", [
  "One of these is Kevin. He isn't saying.",
  "Kevin looks like everybody else now. He hates it.",
  "Nobody move. Kevin moved.",
  "Somewhere in there is Kevin, minus a hat.",
  "Keep your eye on him. The other him.",
  "That's not Kevin. That might be Kevin.",
  "They're all Kevin until a dog barks.",
  "His ears are cold. That's your only clue.",
  "If one of them waves, that's him.",
  "Look for the happy one.",
  "The hat is still missing. So is Kevin, in a way.",
  "One Kevin, no hat, good luck.",
  "He was right there a second ago.",
  "Somebody was watching Kevin. Right?",
  "Kevin is enjoying the privacy.",
  "Point at Kevin. Now compare.",
  "The one on the left. No, the other left.",
  "Kevin could be anyone. He always said so.",
  "Does that one look guilty to you?",
  "Kevin has never been this quiet. Enjoy it.",
  "Everybody knows which one is Kevin. Everybody disagrees.",
  "Somebody saw which way he went. Speak up.",
  "They all swear they're not Kevin.",
  "One hat. He had one hat.",
  "If you lost him, say so now.",
  "Kevin is closer than you think. Or farther.",
  "Don't call his name. They'll all look.",
  "One of them is humming. Find him.",
  "Nobody told Kevin he's undercover.",
  "Remember where he was. That was the whole job.",
  "The sheep know. They won't tell.",
  "Look for the one coming toward you.",
  "One of them is thinking about snacks. That's him.",
  "Three of them are smiling. One means it.",
  "Ask them all. Kevin will say no.",
  "He's in there, being himself.",
]);

/* ------------------------------------------------------------------ */
/* After the bark: what Kevin did, or what he makes of the others      */
/* ------------------------------------------------------------------ */

/**
 * What a bark is remembered for, the most important first. Every line is told
 * from where Kevin stands, so every line has him in it. The last three belong
 * to the last bark.
 */
export const DIDS = ["asleep", "clear", "in", "no", "guest", "crowdAt", "crowd", "escape", "wedding", "big", "closer", "farther", "beside", "homeSome", "homeNone", "lastIn", "lastNo", "lastDeaf"] as const;
export type Did = (typeof DIDS)[number];

export const LINES: Readonly<Record<Did, readonly Text[]>> = {
  /** Nobody placed a dog. */
  asleep: number("asleep-", [
    "Nobody barked. Kevin checked twice.",
    "Not one woof. Kevin is worried about you.",
    "It's quiet out there. Too quiet for Kevin.",
    "The dogs are all asleep. Kevin tucked them in.",
    "Kevin waited for a bark. Kevin is still waiting.",
  ]),
  /** The whole flock is in, and so is he. */
  clear: number("clear-", [
    "All of them. Even Kevin.",
    "The field is empty. Kevin turned off the lights.",
    "Twenty sheep and Kevin. Close the gate.",
    "Everybody's in. Kevin is taking the credit.",
    "That's all of them. Kevin says you're welcome.",
    "Nobody left out there. Not even Kevin.",
  ]),
  in: number("in-", [
    "Kevin, yes.",
    "Kevin is in. He thinks he found it himself.",
    "Kevin is in. Nobody breathe.",
    "Kevin is in the pen. Write down the date.",
    "Kevin is in. He's already asking when it opens.",
    "Kevin is in. The gate can't believe it either.",
    "Somebody called, and Kevin came.",
    "Kevin walked in like he owns the place.",
    "Kevin is in. He waved on the way.",
    "Well called, {dog}. Kevin is in.",
    "{dog} asked nicely. Kevin is in.",
    "Kevin came all this way to see {dog}.",
    "Kevin has seen a gate. Kevin went through it. Big day.",
    "Kevin is in. He was going there anyway, he says.",
  ]),
  /** He was on his way, and then he heard somebody else. */
  no: number("no-", [
    "Kevin, no.",
    "Kevin, no. The gate is behind you.",
    "Kevin, no. You were doing so well.",
    "Kevin, no. We talked about this.",
    "Kevin, no. Not {dog}.",
    "Kevin, no. {dog} wasn't calling you.",
    "Kevin, no. Come back.",
    "Kevin, no. Other way. The other other way.",
    "Kevin, no. He heard {dog}, and that was that.",
    "Kevin has seen a gate. Kevin does not believe in gates.",
    "Kevin, no. Look at him go.",
    "Kevin, no. {dog}, stop being so popular.",
    "Kevin, no. That was the whole plan.",
    "Kevin, no. He can't hear you. He can hear {dog}.",
  ]),
  /** He went through the marquee himself. */
  guest: number("guest-", [
    "Kevin went to the wedding. Kevin cried.",
    "Kevin has met the bride. They were both surprised.",
    "Kevin gave a speech at the wedding. It was short.",
    "Kevin went through the wedding. He's wearing some of it.",
    "Kevin was not on the list. Kevin went in anyway.",
    "Kevin caught the bouquet. Kevin ate the bouquet.",
    "They offered Kevin chicken or fish. He took the curtain.",
    "Kevin said I do. Nobody had asked him yet.",
  ]),
  /** Several dogs in one place, next to something. */
  crowdAt: number("crowdAt-", [
    "{N} dogs at the {thing}. Kevin thinks it's a party.",
    "{N} dogs, one {thing}. Kevin counted twice.",
    "{N} dogs at the {thing}. Kevin would like to live there.",
    "Somebody said {thing}. {N} dogs heard {thing}. So did Kevin.",
    "No more room at the {thing}. Kevin asked about standing room.",
    "There's room for one dog at the {thing}. Kevin counted {n}.",
    "Nobody will steal that {thing} now. Kevin feels very safe.",
    "{N} dogs like that {thing}. Kevin wants to know why.",
    "Kevin didn't know the {thing} needed {n} dogs.",
    "{N} dogs at the {thing}. Kevin asked who's watching the sheep.",
  ]),
  crowd: number("crowd-", [
    "{N} dogs in one spot. Kevin assumed there was cake.",
    "{N} dogs had the same idea. Kevin respects that.",
    "That's {n} dogs in a space for one. Kevin measured.",
    "{N} dogs, shoulder to shoulder. Kevin wants in the middle.",
    "Somebody said over here. {N} dogs came. Kevin applauded.",
    "{N} dogs. Kevin didn't know you were that close.",
    "Kevin heard one very big dog. It was {n} of them.",
    "{N} dogs barked as one. Kevin was moved. Slightly.",
  ]),
  /** One dog sent a crowd the wrong way. */
  escape: number("escape-", [
    "{dog} sent {n} sheep to the next county. Kevin waved.",
    "{N} sheep left because of {dog}. Kevin would never.",
    "{dog} herded {n} sheep the wrong way. Kevin took notes.",
    "{N} sheep are mad at {dog}. Kevin isn't. Kevin never is.",
    "Good bark, {dog}. Kevin liked it. {N} sheep did not.",
    "{N} sheep took {dog} personally. Kevin took it as hello.",
    "{dog} barked. {N} sheep left. Kevin heard a song.",
    "{N} sheep ran from {dog}. Kevin doesn't see the problem.",
    "{dog} made some room for Kevin. {N} sheep of room.",
    "{N} sheep are leaving. Kevin asked {dog} what was said.",
  ]),
  wedding: number("wedding-", [
    "{N} sheep went to the wedding. Kevin says it wasn't him.",
    "The bride just met {n} sheep. Kevin offered to introduce them.",
    "{N} uninvited guests. Kevin says they're with him.",
    "{N} sheep cut through the wedding. Kevin asked about the cake.",
    "The seating plan has changed. Kevin wants the aisle.",
    "{N} sheep are dressed better than Kevin now.",
    "They'll want those decorations back. Kevin told them no.",
    "Speak now or hold your peace. {N} sheep spoke. Kevin hummed.",
  ]),
  /** Five or more in one bark, and he wasn't one of them. */
  big: number("big-", [
    "{N} went in at once. Kevin said after you.",
    "{N} sheep in. Kevin cheered from outside.",
    "{N} sheep, one bark. Kevin says he could do that.",
    "{N} at once. Kevin is happy for them.",
    "{N} more home. Kevin waved goodbye to each one.",
    "A whole crowd went in. Kevin asked what the line was for.",
    "{N} in. Kevin has more room now. Kevin likes room.",
    "The gate has never been this busy. Kevin watched it all.",
    "{N} sheep smelled the hay. Kevin smelled adventure.",
    "That's how it's supposed to look. Kevin looked elsewhere.",
  ]),
  /** He came closer to the gate. */
  closer: number("closer-", [
    "Kevin is getting closer. Don't tell him.",
    "Kevin is closer. He thinks the pen is coming to him.",
    "Kevin came to {dog}. Keep going. He hasn't noticed.",
    "Kevin is on his way. He doesn't know where to.",
    "Kevin is closer. So is the gate. Nobody mention it.",
    "Kevin followed {dog}. It's going suspiciously well.",
    "Kevin heard {dog}. Kevin came running. Good Kevin.",
    "Kevin is closer. Act natural.",
    "Kevin went the right way by accident.",
    "Kevin thinks {dog} is taking him somewhere nice.",
    "Right direction, Kevin. Nobody say gate.",
    "Kevin is closer. He calls it sightseeing.",
    "Kevin is making progress. He'd be upset to hear it.",
    "Kevin likes {dog}. That may just work.",
  ]),
  /** He went further away, but not from anywhere good. */
  farther: number("farther-", [
    "Kevin went the other way. He had a reason. He forgot it.",
    "Kevin is farther away now. He sends his love.",
    "Kevin went to see {dog}. The pen is over there, {dog}.",
    "Kevin would follow {dog} anywhere. He just did.",
    "Kevin is leaving. {dog} asked him to, sort of.",
    "Kevin is exploring. The pen is not on the list.",
    "Wrong way, Kevin. Kevin disagrees.",
    "Kevin and {dog} are having a lovely time over there.",
    "Kevin ran toward {dog}. The gate took it well.",
    "Kevin found a better spot. It's worse.",
    "Kevin went with {dog}. No further questions.",
    "Kevin is in charge of that corner now.",
  ]),
  /** He may have run a long way or not at all, but he is no nearer to the gate and no farther from it. */
  beside: number("beside-", [
    "Kevin went to say hi to {dog}. That was all.",
    "Kevin found {dog}. Kevin is done for today.",
    "Kevin and {dog} had a nice chat. The gate waited.",
    "Kevin came to {dog} and sat down. Good talk.",
    "Kevin is sitting with {dog}. The pen didn't come up.",
    "Kevin thought about the pen. Then {dog} barked.",
    "Kevin is no closer and no farther. He calls that balance.",
    "Kevin has met {dog}. They're friends now.",
    "Kevin did something. We're looking into it.",
    "The gate is still over there. Kevin is still over here.",
    "Kevin heard a dog. Then he forgot what it said.",
    "Nothing to report from Kevin. He reported it anyway.",
  ]),
  /** He is in the pen already, and others joined him. */
  homeSome: number("homeSome-", [
    "{N} more in. Kevin shook every hoof.",
    "Kevin greeted {n} of the others. He has a system.",
    "{N} in. Kevin is giving the tour.",
    "{N} more. Kevin says he was here first.",
    "Kevin counted {n} more. He got a different number.",
    "{N} in. Kevin showed them where the hay is.",
    "{N} in. Kevin would like a word about the noise.",
    "{N} more for the pen. Kevin moved over. A little.",
    "{N} in. Kevin explained the gate to them.",
    "Kevin welcomed {n} more. He used the same joke.",
  ]),
  homeNone: number("homeNone-", [
    "Nobody came. Kevin blames the signs.",
    "Kevin practiced his welcome speech. Nobody needed it.",
    "No new sheep. Kevin is reading the hay.",
    "Kevin waited at the gate. Nobody showed.",
    "Nobody in. Kevin offered to go look. No, Kevin.",
    "Kevin called the others. He did it wrong.",
  ]),
  /** The last bark. He went from dog to dog, and the last one was in the pen. */
  lastIn: number("lastIn-", [
    "Kevin is home. He said goodnight to everybody on the way.",
    "Kevin, yes. Kevin, finally.",
    "Kevin is home. Lock it. Lock it now.",
    "Dog to dog to bed. Kevin is home.",
    "Kevin made it. He thinks it was a parade.",
    "Kevin is home. Somebody hang up his hat.",
    "Kevin got home all by himself. Don't mention the dogs.",
    "Kevin is in the pen on purpose. Nobody touch anything.",
    "He followed the dogs. He found the pen. That's our Kevin.",
    "Kevin is home. The others are pretending to be asleep.",
  ]),
  /** He stopped at somebody and heard nobody new from there. */
  lastNo: number("lastNo-", [
    "Kevin got as far as {dog}. Then nobody called.",
    "Kevin is with {dog}. That's as far as the barking went.",
    "Kevin stopped at {dog}. He'll sleep there, thanks.",
    "Kevin, no. The pen was the whole point.",
    "Kevin did his part. He ran to every dog he could hear.",
    "Kevin made it to {dog}. {dog} is not a pen.",
    "Kevin, no. There was a gap. Kevin found it.",
    "Kevin is camping next to {dog} tonight. No tent.",
    "Kevin listened for one more dog. He's still listening.",
    "There was a pen. There was {dog}. Kevin chose {dog}.",
    "Kevin, no. Goodnight anyway.",
    "Kevin asked {dog} for directions. That was a mistake.",
  ]),
  /** Not one dog close enough to him. */
  lastDeaf: number("lastDeaf-", [
    "Kevin heard nothing. Kevin is still out there.",
    "There was barking. None of it was near Kevin.",
    "Kevin is standing right where you left him.",
    "Kevin listened hard. The dogs were too far away.",
    "Kevin thinks you all went home without him.",
  ]),
};

/** Only true if he got to the dog, instead of stopping halfway out of breath. */
export const MET: readonly string[] = ["closer-3", "farther-3", "farther-8", "farther-11", "beside-1", "beside-2", "beside-3", "beside-4", "beside-5", "beside-8"];

/* ------------------------------------------------------------------ */
/* The end of a field: Kevin's verdict                                 */
/* ------------------------------------------------------------------ */

/** Is he in, and are twelve or more of the others? In the last field only: is he home for the night? */
export const MOODS = ["inMany", "inFew", "outMany", "outFew", "nightIn", "nightOut"] as const;
export type Mood = (typeof MOODS)[number];

/** Said after "Kevin's verdict:". */
export const ENDINGS: Readonly<Record<Mood, readonly Text[]>> = {
  inMany: number("inMany-", [
    "nice pen. Too much fence.",
    "five stars. Would be herded again.",
    "the grass was getting boring.",
    "good hay, good company, bad door.",
    "crowded. He loves it.",
    "he has one suggestion. It's cake.",
    "he let you win.",
    "it was his idea. Ask anyone. Ask him.",
    "warm in here. He may stay. He may not.",
    "a perfect day. He did most of it.",
  ]),
  inFew: number("inFew-", [
    "plenty of room. He took all of it.",
    "plenty of seats left.",
    "the rest will follow. He's sure of it.",
    "a quiet place. He'll fix that.",
    "more hay for Kevin.",
    "he expected a bigger party.",
    "he came for the company. He is the company.",
    "he found it. How hard can it be?",
  ]),
  outMany: number("outMany-", [
    "a lovely pen. For other people.",
    "he can see it from here. That's enough.",
    "most of them left. He won.",
    "finally, some room.",
    "he'll come in tomorrow. He said that yesterday.",
    "the gate looked at him funny.",
    "more grass for Kevin.",
    "best hide and seek he ever played.",
    "fresh air beats hay.",
    "a lot of them went in there. Suspicious.",
  ]),
  outFew: number("outFew-", [
    "best day yet. No changes.",
    "he'd do this again right now.",
    "nice bit of exercise for everybody.",
    "he liked the barking. More of that.",
    "that was a game? He loved it.",
    "the pen should come to him.",
    "he knew it was a trap.",
    "great turnout. Everybody was standing somewhere.",
  ]),
  nightIn: number("nightIn-", [
    "he'd like a later bedtime.",
    "good field. Good dogs. Good night.",
    "same time tomorrow.",
    "he's keeping the hat on.",
    "best dogs he ever ran at.",
    "he forgives the gate.",
    "he was never lost. You were.",
    "the hay is fine. It's fine. Good night.",
  ]),
  nightOut: number("nightOut-", [
    "the stars are nice out here.",
    "he'll be right along. Go ahead without him.",
    "leave the gate open. Or don't.",
    "he's the night shift now.",
    "nobody asked him twice.",
    "he can hear you from here. He likes that.",
    "this is his field now.",
    "he'll see you at breakfast.",
  ]),
};
