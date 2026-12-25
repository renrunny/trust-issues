/**
 * Facts with a number for an answer, from 12 to 47, because that is what one
 * family can hold up. All of them checked, and all of them things that stay
 * true: nothing that changes from year to year, nothing that is a matter of
 * opinion, and nothing only one generation has heard of.
 *
 * The stare only works if the whole couch is looking for the same number. So
 * most of these are level 1, which is all a normal game uses: known to
 * everybody, or worked out in one step. No counting letters and no adding up
 * digits, because people who do that look at the TV and not at each other.
 *
 * The answers lean towards the crooked ones (19, 23, 26, 31) that can't be
 * shared out evenly. See suits() in ../engine.ts.
 */

import type { Fact, Flavor } from "./types";

type Row = [id: string, text: string, n: number, level: 1 | 2, note?: string];

const LEGS: Row[] = [
  ["g-bears", "Legs on the Three Bears plus Goldilocks", 14, 1, "Twelve legs of bear, two of burglar."],
  ["g-snakes", "Legs on six snakes and seven chickens", 14, 1, "The snakes are no help."],
  ["g-milking", "Legs on three cows and a three-legged milking stool", 15, 1],
  ["g-pigs", "Legs on the Three Little Pigs plus the Big Bad Wolf", 16, 1],
  ["g-dwarfs", "Legs on Snow White plus all her dwarfs", 16, 1],
  ["g-zoo", "Legs on a horse, a spider and an ant, added up", 18, 1, "Four, eight and six."],
  ["g-muffet", "Legs on Little Miss Muffet and two spiders", 18, 1, "One spider was already too many."],
  ["g-stool", "Legs on four dogs and a three-legged stool", 19, 1],
  ["g-soccer", "Legs on a soccer team, on the field", 22, 1, "Eleven players, two legs each."],
  ["g-spiders", "Legs on three spiders", 24, 1],
  ["g-ladybugs", "Legs on four ladybugs and the leaf they're sitting on", 24, 1, "Six each. The leaf has none."],
  ["g-walker", "Legs on six dogs and the person walking them", 26, 1],
  ["g-ducks", "Legs on a mother duck and her twelve ducklings", 26, 1],
  ["g-cats", "Legs on seven cats and the person who feeds them", 30, 1],
  ["g-catstool", "Legs on seven cats, one of them asleep on a three-legged stool", 31, 1],
  ["g-ants", "Legs on five ants and the anteater behind them", 34, 1, "Six on each ant, four on the anteater."],
  ["g-sleigh", "Legs on Santa and his reindeer, back before Rudolph", 34, 1, "Eight reindeer, one Santa."],
  ["g-reindeer", "Legs on Santa's reindeer, Rudolph included", 36, 1, "Nine reindeer. Santa stays in the sleigh."],
  ["g-football", "Legs on a football field, both teams", 44, 1, "Twenty-two players."],
];

const WHEELS: Row[] = [
  ["w-training", "Wheels on six bicycles, one of them with training wheels", 14, 1, "Twelve, and two little ones."],
  ["w-unicycle", "Wheels on four cars and a unicycle", 17, 1],
  ["w-truck", "Wheels on a regular tractor-trailer", 18, 1, "It's in the nickname."],
  ["w-fourcars", "Wheels on four cars and a tricycle", 19, 1],
  ["w-fivecars", "Wheels on five cars and a tricycle", 23, 1],
  ["w-spares", "Tires on five cars, with a spare in every trunk", 25, 1],
  ["w-motorcycle", "Wheels on six cars and a motorcycle", 26, 1],
  ["w-tricycles", "Wheels on nine tricycles", 27, 1],
  ["w-flat", "Good tires on eight parked cars, if three tires are flat", 29, 1],
  ["w-wagons", "Wheels on eight red wagons and a unicycle", 33, 1],
  ["w-carts", "Wheels on nine shopping carts, one of them with a wheel missing", 35, 1, "You always get that one."],
];

const BODY: Row[] = [
  ["b-ears", "Ears in an elevator with seven people in it", 14, 1],
  ["b-thumbs", "Thumbs on a baseball team, all nine in the field", 18, 1],
  ["b-toes", "Fingers and toes on one person", 20, 1],
  ["b-baby", "Baby teeth in a full set", 20, 2, "Ten up, ten down."],
  ["b-elbows", "Elbows at a dinner table for eleven", 22, 1, "Off the table, please."],
  ["b-chromosomes", "Pairs of chromosomes in a human being", 23, 2],
  ["b-ribs", "Ribs in a human being, both sides", 24, 2, "Twelve pairs."],
  ["b-handful", "Fingers on two people and one more hand", 25, 1],
  ["b-sock", "Bare toes on three people, if one sock is still on", 25, 1],
  ["b-foot", "Bones in one human foot", 26, 2],
  ["b-hand", "Bones in one human hand, wrist included", 27, 2],
  ["b-teeth", "Teeth in a full grown-up set, wisdom teeth included", 32, 1],
  ["b-dance", "Feet on a dance floor with seventeen people", 34, 1, "Most of them the left kind."],
  ["b-cyclops", "Eyes on eighteen people and a cyclops", 37, 1],
  ["b-celsius", "Normal body temperature, for people who use Celsius", 37, 2, "The same as 98.6 over here."],
];

const ANIMAL: Row[] = [
  ["a-starfish", "Arms on three starfish", 15, 1, "Five each, the usual kind."],
  ["a-cicada", "Years the most patient cicadas stay underground", 17, 2, "Then they come up and scream about it."],
  ["a-metdog", "Lives two cats have left, after one of them met the dog", 17, 1, "Eighteen, minus that one."],
  ["a-cattoes", "Toes on an ordinary cat", 18, 2, "Five on each front paw, four on each back one."],
  ["a-egg", "Days a chicken egg takes to hatch", 21, 2],
  ["a-dogyears", "A three-year-old dog, in old-fashioned dog years", 21, 1],
  ["a-lives", "Lives that three cats have between them", 27, 1, "Nine each."],
  ["a-olddog", "A five-year-old dog, in old-fashioned dog years", 35, 1],
  ["a-arms", "Arms on four octopuses and a starfish", 37, 1, "Eight on each octopus, five on the starfish."],
];

const SONG: Row[] = [
  ["s-fifth", "Presents that arrive on just the fifth day, in “The Twelve Days of Christmas”", 15, 1, "5 rings, 4 birds, 3 hens, 2 doves, 1 partridge."],
  ["s-chest", "Men on the dead man's chest, in the pirate song", 15, 2, "Yo ho ho."],
  ["s-birthday", "Words in “Happy Birthday to You”, all four lines, sung to Bob", 16, 1, "Four a line, and Bob is one of them."],
  ["s-tons", "Tons you load in the old Tennessee Ernie Ford song", 16, 2, "Another day older and deeper in debt."],
  ["s-quartet", "Strings in a string quartet, all together", 16, 1, "Four instruments, four strings each."],
  ["s-drumsticks", "Drumsticks for nine drummers, after one stick flew into the crowd", 17, 1],
  ["s-queen", "How old the Dancing Queen is, in the ABBA song", 17, 2, "Young and sweet, only seventeen."],
  ["s-row", "Words in “Row, Row, Row Your Boat”, one time through", 18, 2, "“Merrily” is four of them."],
  ["s-sixth", "Presents that arrive on just the sixth day, in “The Twelve Days of Christmas”", 21, 2, "6 geese, 5 rings, 4 birds, 3 hens, 2 doves, 1 partridge."],
  ["s-deep", "The name of the Adele album with “Rolling in the Deep” on it", 21, 2],
  ["s-guitars", "Strings on three guitars and a violin", 22, 1, "Six on each guitar, four on the violin."],
  ["s-swift", "How old Taylor Swift is feeling, in the song", 22, 2],
  ["s-blackbirds", "Blackbirds baked in a pie", 24, 2, "Four and twenty."],
  ["s-jacques", "Words in “Are You Sleeping, Brother John”, one time through", 24, 2],
  ["s-hello", "The name of the Adele album with “Hello” on it", 25, 2],
  ["s-drummers", "Drummers drumming, pipers piping and lords a-leaping, added up", 33, 2, "Twelve, eleven and ten."],
  ["s-lp", "Turns a minute an old LP makes, leaving off the last bit", 33, 2, "And a third."],
  ["s-chicago", "“25 or 6 to 4”, the Chicago song, all three numbers added up", 35, 1],
  ["s-black", "Black keys on a piano", 36, 2],
  ["s-single", "Turns a minute an old seven-inch single makes", 45, 2],
];

const SCREEN: Row[] = [
  ["v-jury", "“12 Angry Men” plus the judge", 13, 1],
  ["v-ninetofive", "“9 to 5”, both numbers added up", 14, 1, "What a way to make a living."],
  ["v-brides", "People getting married in “Seven Brides for Seven Brothers”", 14, 1],
  ["v-puppies", "Puppies Pongo and Perdita have by themselves, before it gets to 101", 15, 2],
  ["v-rocky", "Rounds Rocky lasts in the first movie", 15, 2, "All of them. He still loses."],
  ["v-million", "Questions between you and the prize on the first “Who Wants to Be a Millionaire”", 15, 2],
  ["v-seven", "“The Magnificent Seven” plus “The Hateful Eight”", 15, 1],
  ["v-mouse", "Fingers on Mickey and Minnie Mouse, thumbs included", 16, 2, "Four on each glove."],
  ["v-grow", "“Sixteen Candles”, plus one to grow on", 17, 1],
  ["v-rated", "An R-rated movie: under what age do you need a parent along", 17, 1],
  ["v-jump", "The Jump Street that made Johnny Depp famous", 21, 2],
  ["v-houston", "“Apollo 13” plus “10 Things I Hate About You”", 23, 1],
  ["v-turtles", "Fingers on all four Ninja Turtles, thumbs included", 24, 2, "Three on each hand."],
  ["v-bauer", "Hours in one of Jack Bauer's very bad days", 24, 1],
  ["v-deal", "Briefcases on “Deal or No Deal”", 26, 2],
  ["v-dresses", "Dresses in the movie where Katherine Heigl is always the bridesmaid", 27, 2],
  ["v-zombie", "The zombie movie: how many “Days Later”?", 28, 2],
  ["v-jeopardy", "Clues on the board when a game of “Jeopardy!” starts", 30, 2, "Six categories, five clues each."],
  ["v-rock", "The “Rock” where Tina Fey works", 30, 2],
  ["v-sixteen", "“I Am ... Going on ...”, both numbers added up", 33, 2, "Sixteen and seventeen."],
  ["v-miracle", "The street with the miracle on it, in the Christmas movie", 34, 2],
  ["v-ocean", "“Ocean's Eleven”, “Twelve” and “Thirteen”, added up", 36, 1],
  ["v-steps", "The “Steps” in the old Hitchcock movie", 39, 2],
  ["v-survivor", "Days in a season of “Survivor”, back when it was long", 39, 2],
  ["v-simpsons", "Fingers on all five Simpsons, thumbs included", 40, 2, "Four on each hand."],
  ["v-broadway", "The Broadway street with its own musical", 42, 2],
  ["v-thirteen", "“13 Going on 30”, both numbers added up", 43, 1],
];

const BOOK: Row[] = [
  ["k-madeline", "Little girls in two straight lines, in the “Madeline” books", 12, 2, "The smallest one was Madeline."],
  ["k-tales", "Snow White's dwarfs, Goldilocks's bears and the little pigs, added up", 13, 1, "Seven, three and three."],
  ["k-hobbit", "Dwarves who turn up for supper in “The Hobbit”", 13, 2],
  ["k-quidditch", "Players in a game of quidditch, both teams", 14, 2, "Seven a side."],
  ["k-sonnet", "Lines in a sonnet", 14, 2],
  ["k-caterpillar", "Pieces of fruit the Very Hungry Caterpillar eats, Monday to Friday", 15, 1, "1 apple, 2 pears, 3 plums, 4 strawberries, 5 oranges."],
  ["k-haiku", "Syllables in a haiku", 17, 1, "Five, seven, five."],
  ["k-winkle", "Years Rip Van Winkle slept", 20, 2],
  ["k-rings", "Rings of power in “The Lord of the Rings”, all of them", 20, 2, "Three, seven, nine and the One."],
  ["k-potter", "Books on the shelf if three kids each own the whole Harry Potter series", 21, 1, "Seven each."],
  ["k-consonants", "Letters in the alphabet that aren't A, E, I, O or U", 21, 1],
  ["k-catch", "The “Catch” you can't get out of", 22, 2],
  ["k-noabc", "Letters left in the alphabet if somebody takes the A, the B and the C", 23, 1],
  ["k-greek", "Letters in the Greek alphabet", 24, 2],
  ["k-abc", "Letters in the alphabet", 26, 1],
  ["k-thieves", "Thieves who ran into Ali Baba", 40, 2],
  ["k-answer", "The answer to life, the universe and everything", 42, 2, "Says the computer in “The Hitchhiker's Guide to the Galaxy”."],
];

const SPORT: Row[] = [
  ["p-strikes", "Strikes in a perfect game of bowling", 12, 2],
  ["p-hockey", "Players on the ice in hockey, both teams, goalies too", 12, 2],
  ["p-quit", "Holes of golf you miss if you quit after the fifth", 13, 1, "Eighteen, minus the bad ones."],
  ["p-referees", "Players on a basketball court, both teams, plus three referees", 13, 1],
  ["p-bag", "Golf clubs one player may carry in the bag", 14, 2],
  ["p-quarter", "Minutes in one quarter of pro football", 15, 1],
  ["p-freethrow", "Feet from the free throw line to the backboard", 15, 2],
  ["p-madness", "Teams left in March Madness when it gets sweet", 16, 2],
  ["p-pins", "Bowling pins left on two lanes after you hit three", 17, 1, "Ten on each lane, and there's always next time."],
  ["p-plate", "Inches across home plate", 17, 2],
  ["p-holes", "Holes on a full golf course", 18, 1],
  ["p-hoop", "Inches across a basketball hoop", 18, 2, "Two balls almost fit side by side."],
  ["p-nicklaus", "Major championships Jack Nicklaus won", 18, 2],
  ["p-bar", "The “hole” on a golf course where they serve drinks", 19, 2],
  ["p-period", "Minutes in one period of hockey", 20, 2],
  ["p-touchdowns", "Three touchdowns with the extra points", 21, 1, "Seven each."],
  ["p-cornhole", "Points it takes to win at cornhole", 21, 2],
  ["p-redcard", "Players left on a soccer field after one red card", 21, 1, "Eleven a side, minus the one yelling."],
  ["p-field", "Players on a football field, both teams", 22, 1],
  ["p-gold", "Gold medals Michael Phelps won at the Olympics", 23, 2],
  ["p-shotclock", "Seconds on the NBA shot clock", 24, 2],
  ["p-set", "Fewest points it takes to win a set of tennis", 24, 2, "Six games, four points each."],
  ["p-laps", "Laps of the track in the 10,000 meters", 25, 2],
  ["p-threes", "Points for eight three-pointers and a free throw", 25, 1],
  ["p-marathon", "Miles in a marathon, leaving off the last bit", 26, 1, "The last bit is the bad bit."],
  ["p-perfect", "Batters a pitcher has to get out for a perfect game", 27, 1, "Three an inning, nine innings."],
  ["p-ninyards", "The whole nine yards, in feet", 27, 1],
  ["p-medals", "Olympic medals Michael Phelps won, all colors", 28, 2],
  ["p-tennis", "What comes after fifteen in tennis", 30, 1],
  ["p-firstdown", "Feet you need for a first down", 30, 1, "Ten yards."],
  ["p-lengths", "Lengths of the big pool in the Olympic 1,500 meters", 30, 2, "The pool is 50 meters long."],
  ["p-strikeouts", "Strikes it takes to strike out eleven batters", 33, 1],
  ["p-rings", "Rings on seven Olympic flags", 35, 1, "Five on each."],
  ["p-half", "Minutes in one half of a soccer game", 45, 1],
];

const JERSEY: Row[] = [
  ["j-brady", "Tom Brady's jersey number", 12, 2],
  ["j-jordan", "Michael Jordan's jersey number, the famous one", 23, 2],
  ["j-kobe", "Kobe Bryant's jersey number, the second one", 24, 2],
  ["j-curry", "Steph Curry's jersey number", 30, 2],
  ["j-magic", "Magic Johnson's jersey number, for the Lakers", 32, 2],
  ["j-bird", "Larry Bird's jersey number", 33, 2],
  ["j-robinson", "Jackie Robinson's jersey number", 42, 2, "Retired by every team in baseball."],
  ["j-aaron", "Hank Aaron's jersey number", 44, 2],
];

const GAME: Row[] = [
  ["m-yahtzee", "Boxes to fill in one game of Yahtzee", 13, 2],
  ["m-racks", "Scrabble tiles on two full racks", 14, 1, "Seven each."],
  ["m-pool", "Numbered balls on a pool table", 15, 1],
  ["m-scrabble", "Squares along one side of a Scrabble board", 15, 2],
  ["m-bingo-b", "Highest number under the B on a bingo card", 15, 2],
  ["m-chess", "Chess pieces each player starts with", 16, 1],
  ["m-battleship", "Hits it takes to sink a whole Battleship fleet", 17, 2, "Five, four, three, three and two."],
  ["m-threedice", "The most you can roll with three dice", 18, 1],
  ["m-darts", "Highest number around the edge of a dartboard", 20, 2],
  ["m-qz", "Scrabble points on the Q and the Z, added up", 20, 2],
  ["m-questions", "Questions you get in “animal, vegetable or mineral”", 20, 1],
  ["m-die", "Dots on a die, all six sides", 21, 1],
  ["m-clue", "Suspects, weapons and rooms in the game of Clue, added up", 21, 2, "Six, six and nine."],
  ["m-domino", "Dots on two dominoes, the double six and the double five", 22, 1],
  ["m-streets", "Streets you can buy in Monopoly, railroads not included", 22, 2],
  ["m-checkers", "Checkers on the board when the game starts", 24, 1, "Twelve each."],
  ["m-twister", "Spots on a classic Twister mat", 24, 2, "Four rows of six."],
  ["m-backgammon", "Long triangles on a backgammon board", 24, 2],
  ["m-bingo", "Squares on a bingo card, the free one included", 25, 1],
  ["m-bull", "Points for the green ring around a dartboard's bullseye", 25, 2],
  ["m-fullhouse", "Points for a full house in Yahtzee", 25, 2],
  ["m-rubik", "Little cubes you can see on the outside of a Rubik's Cube", 26, 2, "27, minus the one in the middle."],
  ["m-stickers", "Stickers on three sides of a Rubik's Cube", 27, 1],
  ["m-dominoes", "Dominoes in a box of double sixes", 28, 2],
  ["m-tetris", "Little squares in all seven Tetris pieces, added up", 28, 1, "Four in each."],
  ["m-fivedice", "The best roll in Yahtzee, all dots added up", 30, 1, "Five sixes."],
  ["m-squares", "Black squares on a chessboard", 32, 1],
  ["m-uno", "Cards you deal in Uno for five people", 35, 1, "Seven each."],
  ["m-bonus", "The bonus for a good top half in Yahtzee", 35, 2],
  ["m-roulette", "Highest number on a roulette wheel", 36, 2],
  ["m-spaces", "Spaces around a Monopoly board", 40, 2, "Ten a side."],
  ["m-connect", "Slots in a Connect Four board", 42, 2, "Seven across, six down."],
  ["m-risk", "Territories on the board in Risk", 42, 2],
  ["m-dice", "Dots on a pair of dice, every side", 42, 1],
];

const CARDS: Row[] = [
  ["c-faces", "Jacks, queens and kings in a deck of cards", 12, 1],
  ["c-suit", "Hearts in a deck of cards", 13, 1],
  ["c-blackjack", "The number you want in blackjack", 21, 1],
  ["c-busted", "A king, a queen and a three in blackjack, added up", 23, 1, "Busted."],
  ["c-euchre", "Cards in a euchre deck, nines through aces", 24, 2, "Six in each suit."],
  ["c-dogate", "Half a deck of cards, minus the one the dog ate", 25, 1],
  ["c-red", "Red cards in a deck, no jokers", 26, 1],
  ["c-hearts", "Penalty points in one hand of Hearts", 26, 2, "Thirteen hearts, and thirteen for the queen of spades."],
  ["c-solitaire", "Cards in the seven piles when you deal solitaire", 28, 2, "One, two, three, up to seven."],
  ["c-cribbage", "The best hand there is in cribbage", 29, 2],
  ["c-heartless", "Cards left in a deck after you take out all the hearts", 39, 1],
];

const DATE: Row[] = [
  ["d-friday", "The date you don't want to see on a Friday", 13, 1],
  ["d-valentine", "The date of Valentine's Day, in February", 14, 1],
  ["d-ides", "The date Julius Caesar was told to watch out for, in March", 15, 2, "The Ides. He went out anyway."],
  ["d-patrick", "The date of St. Patrick's Day, in March", 17, 1],
  ["d-juneteenth", "The date of Juneteenth", 19, 1, "It's in the name."],
  ["d-earth", "The date of Earth Day, in April", 22, 2],
  ["d-xmaseve", "The date of Christmas Eve, in December", 24, 1],
  ["d-xmas", "The date of Christmas Day, in December", 25, 1],
  ["d-feb", "Days in February, most years", 28, 1],
  ["d-leap", "Days in February in a leap year", 29, 1],
  ["d-sept", "Days hath September", 30, 1],
  ["d-halloween", "The date of Halloween, in October", 31, 1],
  ["d-march", "Days in March", 31, 1],
  ["d-newyear", "The date of New Year's Eve, in December", 31, 1],
];

const TIME: Row[] = [
  ["t-fortnight", "Days in a fortnight", 14, 2, "Fourteen nights. Hence the name."],
  ["t-weekends", "Days off in seven regular weekends", 14, 1],
  ["t-fame", "Minutes of fame everybody gets", 15, 2],
  ["t-army", "Five in the afternoon, the way the army says it: how many hundred hours", 17, 1],
  ["t-yearandhalf", "Months in a year and a half", 18, 1],
  ["t-early", "Hours until midnight if you get up at five in the morning", 19, 1],
  ["t-elevenpm", "The hour on a 24-hour clock at eleven at night", 23, 1],
  ["t-day", "Hours in a day", 24, 1],
  ["t-silver", "Years of marriage at a silver anniversary", 25, 2],
  ["t-bigfive", "Minutes past the hour when the big hand is on the five", 25, 1],
  ["t-halfyear", "Weeks in half a year", 26, 1],
  ["t-halfminute", "Seconds in half a minute", 30, 1],
  ["t-allday", "“24/7”, both numbers added up", 31, 1],
  ["t-bighand", "Minutes past the hour when the big hand is on the seven", 35, 1],
  ["t-dayandhalf", "Hours in a day and a half", 36, 1],
  ["t-benny", "How old Jack Benny always said he was", 39, 2, "For about forty years."],
  ["t-ruby", "Years of marriage at a ruby anniversary", 40, 2],
  ["t-week", "Hours in a nine-to-five work week", 40, 1, "Eight a day, lunch included."],
  ["t-winks", "Winks in a nap", 40, 2],
  ["t-ninehand", "Minutes past the hour when the big hand is on the nine", 45, 1],
];

const KITCHEN: Row[] = [
  ["f-baker", "Rolls in a baker's dozen", 13, 1],
  ["f-sandwiches", "Slices of bread in seven sandwiches", 14, 1],
  ["f-candles", "Candles on two cakes, one for a seven-year-old and one for an eight-year-old", 15, 1],
  ["f-pound", "Ounces in a pound", 16, 1],
  ["f-gallon", "Cups in a gallon", 16, 2, "Four quarts, four cups each."],
  ["f-spoons", "Tablespoons in a cup", 16, 2],
  ["f-dozenhalf", "Eggs in a dozen and a half", 18, 1],
  ["f-omelet", "Eggs left out of two dozen after a three-egg omelet", 21, 1],
  ["f-donuts", "Donuts in two dozen, after somebody ate one in the car", 23, 1, "Nobody saw anything."],
  ["f-cans", "Cans of soda in four six-packs, plus the one that's open already", 25, 1],
  ["f-chopsticks", "Chopsticks for thirteen people", 26, 1],
  ["f-table", "Knives, forks and spoons for nine people, one of each", 27, 1],
  ["f-cookies", "Cookies left out of three dozen after Santa took seven", 29, 1, "It was a long night."],
  ["f-pizza", "Slices in four pizzas cut in eight, after the dog got one", 31, 1],
  ["f-flavors", "Flavors on the sign at Baskin-Robbins", 31, 1],
  ["f-quart", "Fluid ounces in a quart", 32, 2],
  ["f-cones", "Scoops of ice cream when eleven people order a triple", 33, 1],
  ["f-eggs", "Eggs in three cartons of a dozen", 36, 1],
];

const COINS: Row[] = [
  ["n-nickels", "Nickels in a dollar", 20, 1],
  ["n-quarter", "Cents in a quarter", 25, 1],
  ["n-laundry", "Quarters in eight dollars, after the washing machine ate one", 31, 1],
  ["n-each", "One of each: a penny, a nickel, a dime and a quarter, in cents", 41, 1],
];

/** Numbers out of names and sayings. */
const NAMES: Row[] = [
  ["x-buddy", "“10-4, good buddy”, both numbers added up", 14, 1],
  ["x-motels", "Motel 6 plus Super 8", 14, 1, "One bad night at each."],
  ["x-sodas", "7UP plus V8", 15, 1, "Not in one glass, please."],
  ["x-eleven", "7-Eleven, both numbers added up", 18, 1],
  ["x-slots", "Three lucky sevens on a slot machine, added up", 21, 1],
  ["x-wd", "The number on the blue and yellow can that stops the squeaking", 40, 2, "WD-40. They got it right on the fortieth try."],
];

const HISTORY: Row[] = [
  ["h-moon", "Apollo astronauts who walked on the Moon", 12, 2, "Six landings, two each time."],
  ["h-stripes", "Stripes on the American flag", 13, 1],
  ["h-colonies", "Colonies that started the United States", 13, 1],
  ["h-apollo", "The Apollo mission that had a problem", 13, 1],
  ["h-lincoln", "Abraham Lincoln, counting presidents from Washington on", 16, 2],
  ["h-rushmore", "Faces on Mount Rushmore plus stripes on the American flag", 17, 1, "Four and thirteen."],
  ["h-score", "Years in one score, as in “four score and seven”", 20, 1],
  ["h-salute", "Guns in the big military salute", 21, 2],
  ["h-kennedy", "John F. Kennedy, counting presidents from Washington on", 35, 2],
  ["h-flags", "Stripes on three American flags", 39, 1],
];

const THING: Row[] = [
  ["o-hotel", "The floor a lot of hotels pretend they don't have", 13, 1],
  ["o-gloves", "Gloves in seven pairs, minus the one that's still on the bus", 13, 1],
  ["o-swift", "Taylor Swift's lucky number", 13, 2],
  ["o-rainbows", "Colors in a double rainbow, if you count them both", 14, 1, "Seven, and the same seven again."],
  ["o-carbon", "The carbon in carbon dating: carbon what?", 14, 2],
  ["o-ph", "The top of the pH scale", 14, 2, "Drain cleaner lives up there."],
  ["o-phone", "Digits in a phone number with area code, plus a five-digit zip code", 15, 1, "Ten and five."],
  ["o-sweet", "The birthday they call sweet", 16, 1],
  ["o-signs", "Sides on two stop signs and a yield sign", 19, 1, "Eight, eight and three."],
  ["o-scissors", "Blades on eleven pairs of scissors", 22, 1],
  ["o-socks", "Socks in twelve pairs, after the dryer ate one", 23, 1, "It always eats one."],
  ["o-birthday", "People it takes before two of them probably share a birthday", 23, 2, "Sounds low. It's true."],
  ["o-rulers", "Inches on two school rulers, end to end", 24, 1],
  ["o-karat", "Karats in pure gold", 24, 2],
  ["o-lego", "Bumps on three classic Lego bricks, two by four", 24, 1],
  ["o-cube", "Corners, edges and sides of a cube, all added up", 26, 2, "Eight, twelve and six."],
  ["o-monocle", "Lenses in fourteen pairs of glasses and a monocle", 29, 1],
  ["o-freezing", "The temperature where water freezes, in Fahrenheit", 32, 1],
  ["o-snowmen", "Twigs for the arms of seventeen snowmen", 34, 1],
  ["o-yard", "Inches in a yard", 36, 1],
  ["o-shoes", "Shoes in nineteen pairs, after the puppy got one", 37, 1],
];

const ALL: [Flavor, Row[]][] = [
  ["legs", LEGS],
  ["wheels", WHEELS],
  ["body", BODY],
  ["animal", ANIMAL],
  ["song", SONG],
  ["screen", SCREEN],
  ["book", BOOK],
  ["sport", SPORT],
  ["jersey", JERSEY],
  ["game", GAME],
  ["cards", CARDS],
  ["date", DATE],
  ["time", TIME],
  ["kitchen", KITCHEN],
  ["coins", COINS],
  ["names", NAMES],
  ["history", HISTORY],
  ["thing", THING],
];

export const FACTS: readonly Fact[] = ALL.flatMap(([flavor, rows]) => rows.map(([id, text, n, level, note]) => ({ id, text, n, level, flavor, ...(note ? { note } : {}) })));
