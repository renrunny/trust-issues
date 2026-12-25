/**
 * Orders for the last round, about the people in the room. The board has three
 * of these with two names each: "What Ana would save from a flood first" next
 * to "What Bo would save from a flood first". So the question is not what the
 * thing is for but WHOSE it is, and an order only belongs here if that is worth
 * an argument: "Ana's pillow on a train" is just a pillow. Server only.
 *
 * Every one of these has to be fun to hear about yourself: habits, loves and
 * adventures anybody could have, and nothing that hurts if it is true.
 *
 * The part after "p-" is the order in orders.ts that is the same idea, if there
 * is one: a game that had that one doesn't get this one (see drawDeck).
 * `like` keeps two from sharing a board that the same object would answer.
 */

import { orders, type Order } from "./orders";

export const PEOPLE: readonly Order[] = orders({
  habits: [
    ["p-borrow", "What everybody borrows from {name}", "k"],
    ["p-neverthere", "What {name} is always looking for", "k"],
    ["p-putback", "What {name} never puts back", "k"],
    ["p-chore", "The chore {name} always ends up with", "k"],
    ["p-uses", "What {name} uses more than anybody else here", "k"],
    ["p-onlyuses", "What only {name} knows how to use", "k"],
    ["p-onlyfinds", "What only {name} can ever find", "k", "p-neverthere"],
    ["p-monday", "What {name} needs on a Monday morning"],
    ["p-rainy", "What {name} reaches for on a rainy day", "k"],
    ["p-lost", "What {name} would lose first on a trip", "k", "p-neverthere"],
    ["p-hotel", "What {name} would leave behind in a hotel", "k", "p-neverthere"],
    ["p-party", "What {name} brings to every party", "k"],
    ["p-hour", "What {name} could talk about for an hour"],
    ["p-collect", "What {name} could start a collection of", "k"],
    ["p-fixes", "Something {name} would fix, not replace", "", "p-keep"],
  ],
  loves: [
    ["p-fire", "What {name} would save from a flood first"],
    ["p-lend", "What {name} would never lend out", "k", "p-fire"],
    ["p-hide", "What {name} would hide from a pirate", "k", "p-fire"],
    ["p-keep", "The last thing {name} would ever throw out"],
    ["p-useful", "What {name} says could still be useful", "k", "p-keep"],
    ["p-without", "What {name} would miss after one day", "k", "p-uses"],
    ["p-twice", "Something {name} would happily buy twice"],
    ["p-yardsale", "What {name} would rescue from a yard sale", "k"],
    ["p-everyhome", "What {name} thinks every home needs", "", "p-latetv"],
    ["p-perfect", "The perfect present for {name}", "k"],
    ["p-polite", "A present {name} would pretend to love"],
    ["p-thanks", "A thank-you gift for {name}", "k", "p-perfect"],
    ["p-bribe", "A bribe that would work on {name}", "", "p-perfect"],
    ["p-wish", "What {name} would ask a genie for first", "k", "p-perfect"],
    ["p-ban", "What {name} would ban from this house", "k"],
  ],
  fame: [
    ["p-prize", "A prize {name} should have won by now", "k"],
    ["p-statue", "What the statue of {name} is holding", "k"],
    ["p-poster", "What {name} holds on the movie poster", "", "p-statue"],
    ["p-museum", "The star of the {name} museum", "k"],
    ["p-visitors", "What {name} would show every visitor", "k", "p-museum"],
    ["p-stamp", "The picture on the {name} stamp", "", "p-logo"],
    ["p-logo", "The logo of a company run by {name}"],
    ["p-award", "What {name} would thank in an award speech"],
    ["p-latetv", "What {name} could sell on TV at 3 a.m."],
    ["p-store", "What sells out first in {name}'s store", "k", "p-latetv"],
    ["p-kitchenthing", "The kitchen thing most like {name}", "k"],
  ],
  adventure: [
    ["p-island", "What {name} would take to a desert island", "k"],
    ["p-unpack", "What {name} would unpack first in a new home", "k"],
    ["p-capsule", "What {name} would put in a time capsule", "", "p-museum"],
    ["p-souvenir", "A souvenir from {name}'s world tour"],
    ["p-emergency", "What {name} grabs in an emergency", "k", "p-fire"],
    ["p-scary", "What {name} holds during a scary movie", "k"],
    ["p-charm", "A lucky charm for {name}", "k"],
    ["p-win", "What {name} would bring to win an argument", "k"],
    ["p-stranger", "What {name} would give a total stranger", "k"],
    ["p-alien", "How {name} would explain Earth to an alien", "k"],
    ["p-trustrobot", "The one job {name} would trust a robot with", "k", "p-chore"],
  ],
});
