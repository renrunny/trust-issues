/**
 * Things the house settles by itself: hold up your guess, then the biggest
 * hand gets up and counts them. Nothing about anybody's looks, age or wallet,
 * and nothing where everybody could simply hold up their own share (that
 * would be the right answer every time, and no fun at all).
 *
 * AWAY sends somebody running. HERE is in this room, where everybody else can
 * point and object.
 */

import type { RoomThing } from "./types";

type Row = [id: string, text: string, rule: string];

const HERE: Row[] = [
  ["pillows", "Every pillow and cushion in this room", "If it comes off the couch, it counts. So does the one behind you."],
  ["lights", "Every lamp and ceiling light in this room", "On or off. A string of lights is one."],
  ["cups", "Every cup, mug and glass in this room", "Empty ones too. Especially empty ones."],
  ["screens", "Everything with a screen in this room", "The TV, the laptop, the phones. Watches too, if they light up."],
  ["pictures", "Every picture in this room, hanging or standing", "Photos, paintings, posters. One frame is one picture."],
  ["legs", "Every table leg and chair leg in this room", "Only tables and chairs. The couch sits this one out."],
  ["openings", "Every door and window in this room", "Open or closed. Cabinets don't count."],
  ["shoes", "Every shoe in this room, on a foot or off it", "Each shoe is one. Slippers are shoes tonight."],
  ["plants", "Every plant in this room, real or pretending", "Christmas trees and flowers in a vase count as one each."],
  ["outlets", "Every outlet and light switch in this room", "One plate on the wall is one, however many holes it has."],
  ["cords", "Everything in this room with a cord on it", "Chargers too. Look behind the TV if you dare."],
  ["remotes", "Every remote and game controller in this room", "Check between the cushions."],
  ["soft", "Every blanket and stuffed animal in this room", "A coat on a chair is not a blanket. Nice try."],
  ["drawers", "Every drawer in this room", "Open one only if you're brave."],
  ["candles", "Every candle and vase in this room", "Lit or not, full or not."],
  ["table", "Every single thing on the nearest table", "A bowl of nuts is one thing. Nobody count the nuts."],
  ["buttons", "Every button on the nearest remote", "Read them out loud. The arrows count one each."],
  ["clocks", "Every clock, plate and bowl in this room", "A clock on a screen doesn't count."],
];

const AWAY: Row[] = [
  ["forks", "Every fork in the silverware drawer", "The ones in the drawer right now, big and small."],
  ["spoons", "Every spoon in the silverware drawer", "The ones in the drawer right now. Ladles live elsewhere."],
  ["mugs", "Every mug in the kitchen", "In the cabinet, in the sink, wherever they hide."],
  ["magnets", "Every single thing stuck to the fridge door", "Magnets and what they hold. Each one is one."],
  ["cabinets", "Every door and drawer in the kitchen", "Cabinets, drawers, the fridge. If it opens, it counts."],
  ["eggs", "Every egg and every apple in the kitchen", "If there are none, that is an answer."],
  ["frontshoes", "Every shoe by the front door", "Each shoe is one. Boots are shoes."],
  ["coats", "Every coat and jacket by the front door", "On a hook, on a hanger, on the floor."],
  ["doors", "Every door on this floor you could walk through", "Closets you can step into count. Cabinets don't."],
  ["toothbrushes", "Every toothbrush and towel in the nearest bathroom", "Hanging, folded or on the floor."],
  ["bottles", "Every bottle in the shower", "Shampoo, soap, the empty one nobody throws out."],
  ["fridgedoor", "Every jar and bottle in the fridge door", "Only the door. Every mustard counts, all four of them."],
  ["steps", "Every step from here to the front door", "Walk it normally, and count out loud."],
  ["cans", "Every can in the kitchen", "Soup, beans, soda. Full ones only."],
  ["chairs", "Every chair on this floor", "If it has a back and isn't a couch, it's a chair."],
  ["knobs", "Every knob and button on the stove", "Count them. Don't turn them."],
  ["spices", "Every spice jar in the kitchen", "Salt and pepper count. So does the one from another century."],
  ["bowls", "Every bowl in the kitchen", "Salad bowls, cereal bowls, the dog's."],
  ["lids", "Every lid in the kitchen that isn't on anything", "Pots and plastic boxes. What they belong to is another game."],
  ["rolls", "Every roll of toilet paper in the nearest bathroom", "The one that's in use counts. An empty tube doesn't."],
];

const rows = (all: Row[], away: boolean): RoomThing[] => all.map(([id, text, rule]) => ({ id: `room-${id}`, text, rule, away }));

export const THINGS: readonly RoomThing[] = [...rows(HERE, false), ...rows(AWAY, true)];
