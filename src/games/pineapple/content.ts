/**
 * What there is to rule on. Every topic has a title that goes in front of "is"
 * ("The best pizza topping" is ...), and eight candidates that people argue
 * about: no obvious winner, no obvious loser, nothing that says something about
 * whoever picks it. Six of the eight are on the bar at a time (all eight with
 * two people), so a topic can come back different.
 *
 * "pop" is movies, shows, songs and characters that people from 21 to 65 know.
 * "life" is everything else. `set`: never two of these in one game. `easy`:
 * good as the first one of an evening, because everybody has an opinion before
 * they have finished reading. `always`: this one is on the bar every time.
 *
 * Server only.
 */

export type Kind = "pop" | "life";

export interface Topic {
  id: string;
  kind: Kind;
  title: string;
  cards: string[];
  set?: string;
  easy?: true;
  always?: string;
}

type More = Pick<Topic, "set" | "easy" | "always">;
const pop = (id: string, title: string, cards: string, more: More = {}): Topic => ({ id, kind: "pop", title, cards: cards.split(" | "), ...more });
const life = (id: string, title: string, cards: string, more: More = {}): Topic => ({ id, kind: "life", title, cards: cards.split(" | "), ...more });

export const TOPICS: readonly Topic[] = [
  /* ---------------------------------------------------------------- */
  /* Movies                                                            */
  /* ---------------------------------------------------------------- */
  pop("couch-movie", "The movie nobody can switch off", "Back to the Future | Jurassic Park | Forrest Gump | Titanic | The Shawshank Redemption | My Cousin Vinny | The Devil Wears Prada | Pretty Woman", { easy: true }),
  pop("xmas-movie", "The best Christmas movie", "Home Alone | Elf | Die Hard | It's a Wonderful Life | A Christmas Story | Love Actually | Christmas Vacation | The Muppet Christmas Carol", { set: "xmas", easy: true }),
  pop("eighties-movie", "The best movie of the eighties", "E.T. | Ghostbusters | The Breakfast Club | The Goonies | Ferris Bueller's Day Off | Dirty Dancing | Top Gun | The Princess Bride", { set: "decade" }),
  pop("nineties-movie", "The best movie of the nineties", "Pulp Fiction | The Matrix | Clueless | Home Alone | Jurassic Park | Forrest Gump | Mrs. Doubtfire | The Big Lebowski", { set: "decade" }),
  pop("romcom", "The best romantic comedy", "When Harry Met Sally | Pretty Woman | Notting Hill | You've Got Mail | 10 Things I Hate About You | The Proposal | My Big Fat Greek Wedding | Sleepless in Seattle"),
  pop("sports-movie", "The best sports movie", "Rocky | Rudy | Field of Dreams | A League of Their Own | Remember the Titans | The Mighty Ducks | Happy Gilmore | The Sandlot"),
  pop("sad-movie", "The movie that makes everybody cry", "Titanic | Old Yeller | Bambi | Up | Marley & Me | The Notebook | Steel Magnolias | E.T."),
  pop("quote-movie", "The best movie to quote all day", "The Big Lebowski | Anchorman | The Princess Bride | Airplane! | Mean Girls | Step Brothers | The Godfather | Caddyshack"),
  pop("scary-movie", "The best scary movie", "Jaws | The Shining | Scream | The Exorcist | Halloween | Psycho | The Blair Witch Project | Poltergeist"),
  pop("animated-movie", "The best animated movie", "The Lion King | Toy Story | Shrek | Finding Nemo | Beauty and the Beast | The Incredibles | Up | Aladdin", { easy: true }),
  pop("tom-hanks", "The best Tom Hanks movie", "Forrest Gump | Big | Cast Away | Toy Story | Apollo 13 | Saving Private Ryan | Splash | The Green Mile"),
  pop("musical", "The best musical", "Grease | Hamilton | Wicked | The Sound of Music | The Phantom of the Opera | Mamma Mia! | West Side Story | Les Misérables"),
  pop("movie-song", "The best song from a movie", "My Heart Will Go On | Eye of the Tiger | Ghostbusters | Footloose | Stayin' Alive | Over the Rainbow | Danger Zone | Let It Go", { set: "song" }),
  pop("movie-thing", "The best thing to own from a movie", "A lightsaber | The ruby slippers | The DeLorean | The invisibility cloak | The flying carpet | Mary Poppins's bag | The hoverboard | Wonka's golden ticket"),
  pop("movie-car", "The best car in a movie or show", "The DeLorean | The Batmobile | Herbie | KITT | The Ghostbusters car | James Bond's Aston Martin | The Mystery Machine | Lightning McQueen"),

  /* ---------------------------------------------------------------- */
  /* Who's who                                                         */
  /* ---------------------------------------------------------------- */
  pop("movie-villain", "The best movie villain", "Darth Vader | Hannibal Lecter | The Joker | The shark from Jaws | Cruella de Vil | Hans Gruber | The Wicked Witch | Miranda Priestly", { set: "villain" }),
  pop("animated-villain", "The best animated villain", "Ursula | Scar | Maleficent | Captain Hook | Gaston | Jafar | Lord Farquaad | The Evil Queen", { set: "villain" }),
  pop("sidekick", "The best sidekick", "Chewbacca | Donkey from Shrek | Samwise Gamgee | Robin | Goose from Top Gun | Garth from Wayne's World | Dory | Dr. Watson"),
  pop("dad", "The best dad in a movie or show", "Homer Simpson | Uncle Phil | Mufasa | Red Forman | Phil Dunphy | Clark Griswold | Danny Tanner | Atticus Finch", { set: "parent" }),
  pop("mom", "The best mom in a movie or show", "Marge Simpson | Morticia Addams | Carol Brady | Sarah Connor | Moira Rose | Lorelai Gilmore | Molly Weasley | Peggy Bundy", { set: "parent" }),
  pop("boss", "The best boss in a movie or show", "Michael Scott | Leslie Knope | Miranda Priestly | Ted Lasso | Mr. Burns | Captain Picard | Ron Swanson | Jack Donaghy"),
  pop("doctor", "The best made-up doctor", "Dr. House | Doogie Howser | Hawkeye Pierce | Dr. Dolittle | McDreamy | Doc Brown | Frasier Crane | Dr. Frankenstein"),
  pop("detective", "The best detective", "Sherlock Holmes | Columbo | Nancy Drew | Jessica Fletcher | Monk | Hercule Poirot | Olivia Benson | Scooby-Doo"),
  pop("couple", "The best couple in a movie or show", "Homer and Marge | Jim and Pam | Han and Leia | Gomez and Morticia | Ross and Rachel | Lucy and Ricky | Kermit and Miss Piggy | Jack and Rose"),
  pop("wizard", "The best wizard or witch", "Gandalf | Dumbledore | Merlin | Hermione Granger | Sabrina | The Wicked Witch | Samantha from Bewitched | The Wizard of Oz"),
  pop("robot", "The best robot", "R2-D2 | WALL-E | C-3PO | The Iron Giant | The Terminator | Rosey from The Jetsons | Optimus Prime | The Roomba"),
  pop("alien", "The best alien", "E.T. | ALF | Yoda | Spock | Chewbacca | Groot | Stitch | Marvin the Martian"),
  pop("monster", "The best monster", "Dracula | The Mummy | A werewolf | Frankenstein's monster | Godzilla | King Kong | A zombie | Cookie Monster", { easy: true }),
  pop("famous-dog", "The best famous dog", "Lassie | Snoopy | Scooby-Doo | Toto | Beethoven | Air Bud | Clifford | Benji", { set: "animal" }),
  pop("famous-cat", "The best famous cat", "Garfield | The Cheshire Cat | The Cat in the Hat | Sylvester | Puss in Boots | Hello Kitty | The Pink Panther | Grumpy Cat", { set: "animal" }),
  pop("superhero", "The best superhero", "Batman | Spider-Man | Superman | Wonder Woman | Wolverine | Iron Man | Black Panther | The Hulk", { set: "hero", easy: true }),
  pop("batman", "The best Batman", "Adam West | Michael Keaton | Val Kilmer | George Clooney | Christian Bale | Ben Affleck | Robert Pattinson | LEGO Batman", { set: "hero" }),
  pop("star-wars", "The best Star Wars character", "Han Solo | Darth Vader | R2-D2 | Yoda | Princess Leia | Chewbacca | Obi-Wan Kenobi | Grogu"),
  pop("muppet", "The best Muppet", "Kermit | Miss Piggy | Animal | Fozzie Bear | Gonzo | The Swedish Chef | Beaker | Statler and Waldorf", { set: "muppet" }),
  pop("sesame", "The best resident of Sesame Street", "Big Bird | Cookie Monster | Oscar the Grouch | Elmo | Bert | Ernie | The Count | Grover", { set: "muppet" }),
  pop("fairy-tale", "The best fairy tale", "Cinderella | Little Red Riding Hood | The Three Little Pigs | Goldilocks | Jack and the Beanstalk | Snow White | The Frog Prince | Hansel and Gretel"),
  pop("dinosaur", "The best dinosaur", "T. rex | Triceratops | Stegosaurus | Velociraptor | Brontosaurus | Pterodactyl | Dino from The Flintstones | Barney"),
  pop("cereal-mascot", "The best cereal mascot", "Tony the Tiger | Toucan Sam | Cap'n Crunch | The Trix Rabbit | Count Chocula | Lucky the Leprechaun | Snap, Crackle and Pop | The Honey Nut Cheerios bee", { set: "mascot" }),
  pop("ad-mascot", "The best mascot in advertising", "The Kool-Aid Man | The Energizer Bunny | The GEICO Gecko | Mr. Clean | The Pillsbury Doughboy | Chester Cheetah | The Aflac Duck | The Michelin Man", { set: "mascot" }),

  /* ---------------------------------------------------------------- */
  /* Television                                                        */
  /* ---------------------------------------------------------------- */
  pop("sitcom", "The best sitcom of all time", "Seinfeld | Friends | Cheers | The Office | The Golden Girls | I Love Lucy | Frasier | Schitt's Creek", { easy: true }),
  pop("theme-song", "The best TV theme song", "Cheers | Friends | The Jeffersons | The Golden Girls | The Fresh Prince of Bel-Air | Game of Thrones | Mission: Impossible | Gilligan's Island", { set: "song" }),
  pop("tv-friends", "The best TV friends to hang out with", "The gang from Friends | The Golden Girls | The gang from Seinfeld | The Stranger Things kids | The regulars at Cheers | The Big Bang Theory guys | The Scooby-Doo gang | The New Girl roommates"),
  pop("tv-bar", "The best bar in a movie or show", "Cheers | Moe's Tavern | The cantina in Star Wars | MacLaren's Pub | Paddy's Pub | The bar in Road House | Rick's in Casablanca | The Drunken Clam"),
  pop("game-show", "The best game show", "Jeopardy! | Wheel of Fortune | The Price Is Right | Family Feud | Press Your Luck | Deal or No Deal | Supermarket Sweep | Hollywood Squares"),
  pop("reality-show", "The best reality show", "Survivor | The Amazing Race | Top Chef | The Bachelor | Shark Tank | American Idol | RuPaul's Drag Race | Storage Wars"),
  pop("rainy-show", "The best show for a rainy Sunday", "Law & Order | House Hunters | Murder, She Wrote | Forensic Files | Antiques Roadshow | Planet Earth | Columbo | The Joy of Painting"),
  pop("saturday-cartoon", "The best Saturday morning cartoon", "Looney Tunes | Scooby-Doo | The Flintstones | SpongeBob SquarePants | Tom and Jerry | The Smurfs | Rugrats | The Jetsons"),
  pop("made-up-place", "The best made-up place to live", "Hogwarts | The Shire | Stars Hollow | Bikini Bottom | Narnia | Bedrock | Wakanda | The Emerald City"),
  pop("made-up-food", "The best food that isn't real", "The Krabby Patty | Butterbeer | Scooby Snacks | The Everlasting Gobstopper | Homer's pink donut | A brontosaurus burger | Green eggs and ham | Elvish travel bread"),

  /* ---------------------------------------------------------------- */
  /* Music                                                             */
  /* ---------------------------------------------------------------- */
  pop("road-music", "The best music for a long drive", "Fleetwood Mac | Queen | Tom Petty | ABBA | The Beatles | Journey | Johnny Cash | Taylor Swift", { set: "song" }),
  pop("dance-floor", "The song that fills a dance floor", "Dancing Queen | September | Billie Jean | Mr. Brightside | Uptown Funk | Shout | Yeah! | Love Shack", { set: "song" }),
  pop("karaoke", "The best karaoke song", "Don't Stop Believin' | Sweet Caroline | Livin' on a Prayer | I Will Survive | Bohemian Rhapsody | Total Eclipse of the Heart | Friends in Low Places | Islands in the Stream", { set: "song", easy: true }),
  pop("slow-dance", "The best song for a slow dance", "Unchained Melody | At Last | Wonderful Tonight | Endless Love | Can't Help Falling in Love | Let's Stay Together | The Lady in Red | My Girl", { set: "song" }),
  pop("one-hit", "The best one-hit wonder", "Come On Eileen | Macarena | Baby Got Back | Who Let the Dogs Out | 867-5309 | Mambo No. 5 | Stacy's Mom | Tubthumping", { set: "song" }),
  pop("earworm", "The song that stays in your head", "Baby Shark | It's a Small World | Y.M.C.A. | Macarena | Call Me Maybe | Don't Worry, Be Happy | The Final Countdown | Never Gonna Give You Up", { set: "song" }),
  pop("beatles", "The best Beatles song", "Hey Jude | Let It Be | Yesterday | Here Comes the Sun | Come Together | Twist and Shout | Yellow Submarine | All You Need Is Love", { set: "song" }),
  pop("holiday-song", "The best holiday song", "Jingle Bell Rock | White Christmas | Last Christmas | Silent Night | Feliz Navidad | The Chanukah Song | The Mariah Carey one | The one with the chipmunks", { set: "xmas" }),
  pop("voice", "The greatest singing voice", "Whitney Houston | Aretha Franklin | Freddie Mercury | Celine Dion | Elvis | Adele | Frank Sinatra | Dolly Parton"),
  pop("music-decade", "The best decade for music", "The fifties | The sixties | The seventies | The eighties | The nineties | The two thousands | The twenty-tens | This one", { easy: true }),
  pop("dance-move", "The best dance move", "The moonwalk | The robot | The Macarena | The sprinkler | The Electric Slide | The worm | The running man | Just swaying"),

  /* ---------------------------------------------------------------- */
  /* Games and toys                                                    */
  /* ---------------------------------------------------------------- */
  pop("board-game", "The best board game", "Monopoly | Scrabble | Clue | Risk | Catan | Trivial Pursuit | Sorry! | The Game of Life", { easy: true }),
  pop("video-game", "The best video game ever", "Tetris | Super Mario Bros. | Pac-Man | Mario Kart | The Legend of Zelda | Minecraft | Wii Sports | The Oregon Trail"),
  pop("toy", "The best toy ever made", "LEGO | Barbie | The Slinky | The Rubik's Cube | Play-Doh | The Etch A Sketch | Hot Wheels | The Super Soaker"),
  pop("olympics", "The best Olympic sport to watch", "Gymnastics | Figure skating | Curling | Swimming | Bobsled | Beach volleyball | Ski jumping | The 100-meter dash"),

  /* ---------------------------------------------------------------- */
  /* Food                                                              */
  /* ---------------------------------------------------------------- */
  life("pizza", "The best pizza topping", "Pineapple | Pepperoni | Mushrooms | Sausage | Olives | Anchovies | Onions | Extra cheese", { easy: true, always: "Pineapple" }),
  life("halloween-candy", "The best Halloween candy", "Reese's Peanut Butter Cups | Snickers | Kit Kat | Candy corn | Twix | Skittles | Sour Patch Kids | M&M's", { easy: true }),
  life("condiment", "The best condiment", "Ketchup | Mustard | Mayo | Ranch | Hot sauce | Barbecue sauce | Soy sauce | Gravy", { set: "sauce", easy: true }),
  life("hot-dog", "The best thing on a hot dog", "Mustard | Ketchup | Relish | Chili | Sauerkraut | Onions | Cheese | Nothing at all", { set: "sauce" }),
  life("chip-dip", "The best thing to dip a chip in", "Salsa | Guacamole | Queso | French onion dip | Ranch | Spinach dip | Hummus | Bean dip", { set: "sauce" }),
  life("breakfast", "The best breakfast", "Pancakes | Waffles | Bacon and eggs | Cereal | A bagel | Cold pizza | A breakfast burrito | Just coffee", { set: "breakfast", easy: true }),
  life("breakfast-buffet", "The best thing at a breakfast buffet", "The waffle maker | The bacon | The omelet station | Tiny muffins | The cereal dispenser | The juice machine | A third plate | The melon nobody takes", { set: "breakfast" }),
  life("toast-top", "The best thing to put on toast", "Butter | Jam | Peanut butter | Avocado | Cinnamon sugar | Nutella | Honey | An egg", { set: "breakfast" }),
  life("sandwich", "The best sandwich", "Grilled cheese | The BLT | Peanut butter and jelly | The Reuben | The club | The cheesesteak | The meatball sub | The tuna melt", { easy: true }),
  life("potato", "The best thing to do with a potato", "Fries | Tater tots | Mashed | Baked | Hash browns | Chips | Potato salad | Potato pancakes", { easy: true }),
  life("ice-cream", "The best ice cream flavor", "Vanilla | Chocolate | Mint chocolate chip | Cookie dough | Strawberry | Pistachio | Butter pecan | Cookies and cream", { set: "sweet", easy: true }),
  life("pie", "The best pie", "Apple | Pumpkin | Pecan | Key lime | Cherry | Lemon meringue | Banana cream | Chicken pot pie", { set: "sweet" }),
  life("cookie", "The best cookie", "Chocolate chip | Oatmeal raisin | Oreo | Thin Mint | Snickerdoodle | Peanut butter | Gingerbread | Fortune cookie", { set: "sweet" }),
  life("donut", "The best donut", "Glazed | Jelly | Boston cream | Old-fashioned | Chocolate with sprinkles | Maple bar | Apple fritter | Whatever's left at four", { set: "sweet" }),
  life("thanksgiving", "The best thing at Thanksgiving dinner", "Turkey | Stuffing | Mashed potatoes | Cranberry sauce | Pumpkin pie | Green bean casserole | Dinner rolls | Leftovers on Friday"),
  life("bar-food", "The best thing to eat at a bar", "Wings | Nachos | Fries | Peanuts | Mozzarella sticks | Onion rings | A soft pretzel | A pickled egg", { set: "bar", easy: true }),
  life("diner", "The best thing about a diner", "Pancakes at midnight | The patty melt | A milkshake | The pie case | Bottomless coffee | The corner booth | The twelve-page menu | Being called hon"),
  life("soup", "The best soup", "Chicken noodle | Tomato | Clam chowder | French onion | Ramen | Pho | Broccoli cheddar | Chili, if that's soup"),
  life("fruit", "The best fruit", "Strawberries | Mango | Watermelon | Banana | Apple | Pineapple | Grapes | A tomato, technically"),
  life("vegetable", "The most misunderstood vegetable", "Brussels sprouts | Broccoli | Cauliflower | Beets | Kale | Celery | Eggplant | Lima beans"),
  life("cheese", "The best cheese", "Cheddar | Mozzarella | Brie | American | Swiss | Parmesan | Blue cheese | String cheese"),
  life("pasta", "The best pasta shape", "Spaghetti | Penne | Elbow macaroni | Ravioli | Bow ties | Lasagna | Rigatoni | Fettuccine"),
  life("road-snack", "The best road trip snack", "Beef jerky | Sunflower seeds | Gummy worms | Cheez-Its | Trail mix | A gas station hot dog | Combos | Pringles", { set: "snack" }),
  life("bag-snack", "The best snack out of a bag", "Doritos | Lay's | Fritos | Cheetos | Pretzels | Tostitos | Funyuns | Popcorn", { set: "snack" }),
  life("soda", "The best soda", "Coke | Pepsi | Dr Pepper | Root beer | Ginger ale | Sprite | Mountain Dew | Orange soda", { set: "drink", easy: true }),
  life("coffee", "The best way to drink coffee", "Black | Iced | A latte | With too much sugar | In a diner | Cold, by accident | From somebody else's cup | Before anyone talks", { set: "drink" }),
  life("drive-through", "The best thing at a drive-through", "A Big Mac | The Whopper | Chicken nuggets | A Crunchwrap Supreme | A Wendy's Frosty | McDonald's fries | Curly fries | The wrong order, but better"),
  life("cookout", "The best side dish at a cookout", "Potato salad | Coleslaw | Corn on the cob | Baked beans | Mac and cheese | Deviled eggs | Watermelon | Chips and dip"),
  life("fair-food", "The best food at a fair", "Funnel cake | A corn dog | A turkey leg | Cotton candy | Fried Oreos | Kettle corn | A candy apple | Fresh lemonade"),

  /* ---------------------------------------------------------------- */
  /* At home                                                           */
  /* ---------------------------------------------------------------- */
  life("chore", "The worst household chore", "Folding laundry | Cleaning the oven | Scrubbing the toilet | Doing the dishes | Taking out the trash | Vacuuming | Cleaning out the fridge | The duvet cover", { easy: true }),
  life("gadget", "The most useless kitchen gadget", "The banana slicer | The avocado slicer | The egg slicer | The bread machine | The garlic press | The salad spinner | The fondue set | The melon baller", { set: "kitchen" }),
  life("appliance", "The best thing in a kitchen", "The microwave | The toaster | The air fryer | The slow cooker | The coffee maker | The dishwasher | The waffle iron | The fridge at midnight", { set: "kitchen" }),
  life("spot", "The best spot in the house", "The couch | The kitchen counter | The porch | The bathtub | Your side of the bed | In front of the fridge | The good chair | The garage"),
  life("comfy", "The most comfortable thing to wear", "Sweatpants | An old T-shirt | A hoodie | Fuzzy socks | A flannel shirt | Slippers | A bathrobe | Somebody else's sweater"),
  life("too-many", "The best thing to own too many of", "Books | Mugs | Throw pillows | Plants | Candles | Socks | Blankets | Cats"),
  life("hide", "The best place to hide", "Behind the curtain | Under the bed | Behind the couch | In the closet | Up a tree | In the bathtub | Under the laundry | In plain sight"),
  life("grandma", "The best thing at Grandma's house", "The candy dish | The good cookies | The old photos | The loud clock | The couch nobody sits on | The garden | The stories | A full freezer"),
  life("pet", "The best pet", "A dog | A cat | A goldfish | A rabbit | A parrot | A turtle | A horse | Somebody else's dog", { easy: true }),
  life("moment", "The best moment of the day", "The first sip of coffee | A hot shower | Lunch | The afternoon nap | Taking your shoes off | Dinner | Sunset | Getting into bed"),

  /* ---------------------------------------------------------------- */
  /* Out and about                                                     */
  /* ---------------------------------------------------------------- */
  life("bar-seat", "The best seat at a bar", "The corner | The far end | Right in the middle | By the taps | Near the kitchen | Under the TV | A booth | The stool that wobbles", { set: "bar", easy: true }),
  life("bar-game", "The best thing to play in a bar", "Darts | Pool | Pinball | Shuffleboard | Foosball | Trivia | The jukebox | Skee-Ball", { set: "bar" }),
  life("plane-seat", "The best seat on a plane", "Window, up front | Aisle, up front | Window, over the wing | The exit row | Aisle, near the restroom | Middle, both armrests | The very last row | The pilot's"),
  life("theater", "The best thing about a movie theater", "The popcorn | The trailers | Reclining seats | The air conditioning | Candy you snuck in | An empty row | A giant soda | Nobody can call you"),
  life("hotel", "The best thing about a hotel", "The tiny shampoos | Free breakfast | The pool | The robe | Blackout curtains | The ice machine | Somebody makes the bed | Jumping on the bed", { easy: true }),
  life("ride", "The best ride in an amusement park", "The roller coaster | The log flume | Bumper cars | The Ferris wheel | The teacups | The haunted house | The carousel | The bench in the shade"),
  life("beach", "The best thing to do at the beach", "Nothing | Reading | Building a sandcastle | Looking for shells | Jumping waves | Napping | Burying somebody in sand | Eating a sandy sandwich"),
  life("camping", "The best thing about camping", "S'mores | The campfire | The stars | Ghost stories | Coffee at sunrise | No phone signal | Fishing | Your own bed afterward"),
  life("backyard", "The best backyard game", "Cornhole | Horseshoes | Croquet | Frisbee | Badminton | Bocce | Giant Jenga | Running through a sprinkler"),
  life("road-job", "The best job on a road trip", "Driver | DJ | Navigator | Head of snacks | The one who sleeps | License plate counter | In charge of the heat | Looking out the window"),
  life("food-city", "The best American city to eat in", "New Orleans | New York | Chicago | San Francisco | Los Angeles | Philadelphia | Austin | Nashville"),
  life("costco", "The best reason to go to Costco", "The hot dog | Free samples | The rotisserie chicken | A year of paper towels | The giant muffins | A kayak you didn't need | The pizza | The parking lot drama", { set: "store" }),
  life("ikea", "The best thing about IKEA", "The meatballs | The tiny pencils | The fake apartments | The big blue bag | The names of things | The candles | Finding the exit | One screw left over", { set: "store" }),

  /* ---------------------------------------------------------------- */
  /* Everything else                                                   */
  /* ---------------------------------------------------------------- */
  life("weekday", "The best day of the week", "Monday | Tuesday | Wednesday | Thursday | Friday | Saturday | Sunday | Any Monday off", { set: "calendar", easy: true }),
  life("month", "The best month", "October | December | June | July | May | September | April | August", { set: "calendar", easy: true }),
  life("holiday", "The best holiday", "Christmas | Thanksgiving | Halloween | The Fourth of July | New Year's Eve | Your own birthday | Labor Day | Groundhog Day", { set: "calendar" }),
  life("weather", "The best weather", "First warm day of spring | A thunderstorm | Fresh snow | A crisp fall day | A hot summer night | Rain on a Sunday | Fog | Sunny with a breeze"),
  life("snow-day", "The best thing to do on a snow day", "Sledding | Staying in bed | Building a snowman | Hot chocolate | Movies in pajamas | A snowball fight | Making soup | Watching others shovel"),
  life("sound", "The most annoying sound", "A smoke detector at 3 a.m. | A car alarm | A leaf blower | Nails on a chalkboard | A mosquito in the dark | Your own alarm clock | Somebody else's ringtone | A dripping faucet"),
  life("smell", "The best smell", "Fresh bread | Coffee | Rain on a hot street | Bacon | Cut grass | A campfire | Old books | Gasoline"),
  life("satisfying", "The most satisfying little thing", "Popping bubble wrap | The cold side of the pillow | Parking in one go | A jar that finally opens | Fresh sheets | Crossing it off the list | Pressure washing | Hitting every green light"),
  life("disaster", "The worst little disaster", "Stepping on a LEGO | A wet sock | Stubbing your toe | No toilet paper left | Phone at one percent | Biting your tongue | Losing the end of the tape | Lid off, blender on"),
  life("tiny-power", "The best tiny superpower", "Always finding parking | The fast line, every time | Only ripe avocados | Never losing your keys | Remembering every name | Folding a fitted sheet | Waking up without an alarm | Untangling anything", { set: "power" }),
  life("superpower", "The best superpower", "Flying | Being invisible | Stopping time | Reading minds | Teleporting | Super strength | Talking to animals | Never getting tired", { set: "power", easy: true }),
  life("animal", "The best animal to be for a day", "An eagle | A dolphin | A house cat | An otter | A sloth | A golden retriever | A bear in winter | An octopus", { set: "animal" }),
  life("planet", "The best planet", "Earth | Saturn | Mars | Jupiter | Venus | Neptune | Mercury | Pluto, no matter what"),
  life("invention", "The greatest invention", "Indoor plumbing | The wheel | Air conditioning | Pizza delivery | Duct tape | Eyeglasses | Sliced bread | The remote control"),
  life("number", "The best number", "Three | Seven | Eleven | Thirteen | Twenty-one | Forty-two | One hundred | Zero"),
  life("coat", "The best thing to find in an old coat", "A twenty | A movie ticket | The key you replaced | A love note | Your other glove | Half a candy bar | Your good sunglasses | A shopping list"),
  life("text", "The best text to get", "Your package is here | I'm outside | Meeting canceled | Dinner's ready | You were right | Look what the dog did | No rush | I got us tickets", { set: "words" }),
  life("two-words", "The best two words in English", "Snow day | Free refills | You're right | Long weekend | Window seat | Extra cheese | Free parking | Early dismissal", { set: "words" }),
  life("little-lie", "The most popular little lie", "I'm five minutes away | I'm fine | I've read the terms | I love it, thank you | Just one more episode | I never got your text | I was about to call you | I'm not even tired", { set: "excuse" }),
  life("late", "The best excuse for being late", "Traffic | Parking | The dog got out | My phone died | I overslept | The wrong address | I couldn't find my keys | I was here the whole time", { set: "excuse" }),
  life("cancel", "The best reason to cancel plans", "Already in pajamas | It's raining | An early meeting | The dog looked sad | A very good book | The couch | A slight headache | They canceled first", { set: "excuse" }),
  life("goodbye", "The best way to leave a party", "Telling nobody | Hugging everybody | Slapping your knees | An hour at the door | Blaming the dog | Blaming the babysitter | With leftovers | Dead last"),
  life("school", "The best part of school", "Recess | Art | Gym | Lunch | Science | History | Music | The last bell", { set: "school" }),
  life("school-supply", "The best school supply", "The big box of crayons | Scented markers | A Trapper Keeper | Gel pens | A brand-new notebook | The four-color pen | Glue you can peel off | Safety scissors", { set: "school" }),
  life("kid-job", "The best job to want as a kid", "Astronaut | Firefighter | Ballerina | Veterinarian | Dinosaur expert | Race car driver | Ice cream truck driver | Pirate"),
  life("free-thing", "The best thing to get for free", "Samples | Refills | Shipping | Parking | An upgrade | A hotel pen | Dessert | A tote bag"),
];

const BY_ID: Readonly<Record<string, Topic>> = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
/** A topic by its id, or the pizza if somebody has deleted it in the middle of a game. */
export const topic = (id: string): Topic => BY_ID[id] ?? BY_ID.pizza;
