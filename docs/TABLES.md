# Classic games: rules as played here

The traditional games on the shelf: public-domain card, dice and tile games that have been played at kitchen tables
for a century or more. Names, wording and art are our own; no branded game is copied.

The split is always the same. **The TV is the table, the phone is your hand.** Anything everybody could see at a real
table is on the TV. Anything you would hold close to your chest is on your phone only.

Every one of them also plays without a TV: then the whole table is on every phone. What is different there stands under
"On phones alone" with each game; everything else is the same.

## House rules for every game

1. **You can always see whose turn it is and what just happened**, from the couch, in one line of plain words.
2. **A phone has everything its owner needs**, so nobody looks up and down for every card: your cards, what you must
   beat or follow, one button to do it.
3. **One tap picks, the button plays.** Illegal cards are dimmed, and tapping one says why.
4. **The game waits long enough to be watched.** A finished trick stays on the table before it is swept up. Computer
   players take a beat to think.
5. **Forced moves play themselves** where there is nothing to decide, and say so.
6. **A match fits an evening.** The default length of every game is 5 to 20 minutes with four people. Longer and
   shorter are one tap away.
7. **Nobody is out for long.** Being knocked out early is the worst thing about old games, so hands are short or a
   way back is built in.
8. **Computer players see only what a person in their seat would see.** They are given the same view as a phone.
9. **Every card is accounted for.** A test plays thousands of hands and counts the pack after every move.

## The games

### Hearts (3 to 6, best with 4)
- 52 cards, all dealt. With 3 players take out 2D; with 5, 2D and 2C; with 6, 2D, 2C, 3D and 3C.
- Before each hand pass three cards: left, right, across, then a hand with no passing. With 3, 5 or 6 players the
  cycle is left, right, no passing.
- The lowest club in play leads the first trick. Follow suit if you can. Highest card of the suit led takes the trick.
- Hearts can't be led until one has been thrown on another trick, unless you hold nothing else. No hearts and no queen
  of spades on the first trick, unless you hold nothing else.
- Each heart is 1 point, the queen of spades 13. Taking all 26 is shooting the moon: everyone else gets 26 instead.
- Lowest score wins. A match is four hands by default: left, right, across, keep
  (with 3, 5 or 6 players: left, right, keep, left). Or it ends after the hand in which
  somebody reaches 50 or 100 points, or after a single hand. Option: the jack of diamonds takes 10 points off (default off).
- On phones alone: 3 to 8, and three friends play without a computer player. With 7 take out 2D, 2C and 3D (seven cards
  each), with 8 also 3C (six each); the lowest club left still starts. They pass like 5 and 6 do. People sit side by side,
  so it is "one seat along" and "one seat back" instead of left and right.

### Spades (4 in partnerships)
- Partners sit across from each other, and computer players take the empty seats. Spades are always trumps. 13 tricks.
- Everybody bids how many tricks they'll take, from the left of the dealer. A bid of 0 is nil.
- Spades can't be led until one has been thrown on another suit, unless you hold nothing else.
- Partners add their bids. Make it: 10 a trick bid, 1 for each extra (a bag). Miss it: minus 10 a trick bid. Every tenth
  bag costs 100. Nil made: plus 100; nil broken: minus 100, and those tricks still help the partner.
- Match to 150 by default, about 20 minutes (or 250, 500, or a single hand). If both sides pass it in one hand the
  higher score wins. A side that falls to minus 200 loses.
- On phones alone: the same, always four seats. The trick that puts a bid out of reach stays up a little longer.

### Crazy Eights (2 to 7)
- 5 cards each (7 with 2 players). Two packs with 6 or more players. Match the suit or the rank of the top card.
  Eights are wild: name the next suit.
- Can't play: draw one. If it fits you may play it at once, otherwise the turn passes. You may also draw by choice.
  When the stock runs out the discards are shuffled, leaving the top card. If there is nothing to draw, you pass.
- House rules, three ways. "The usual ones": a two makes the next player draw two and lose the turn, unless they answer
  with a two of their own, which passes four along, and so on. A queen skips the next player. An ace turns the direction
  round (with 2 players it skips). "None" switches these off.
- "They grow" (default): the first hand has only the eights. Whoever wins a hand picks one of three new rules, and it is
  in force from then on: sevens swap hands, fours go again, threes make everybody else draw, and so on. The list is in
  `src/games/crazy-eights/rules-list.ts`. The game keeps track, so nobody has to.
- Last card: whoever goes down to one card must have pressed "Last card!" by then. Until the next player moves, anyone
  can catch them, and it costs two cards. (Option, default on.)
- Out first takes the points left in everyone else's hand: eights 50, court cards 10, aces 1, the rest face value.
  A match is 4 hands by default (or 1, 3 or 5). Most points wins. A hand that is still going after 40 rounds is stopped,
  and the lowest hand wins it.
- On phones alone: 2 to 8. With 7 or 8 everybody gets 5 cards, from two packs. A new rule stays up until people have
  tapped "Carry on".

### Rummy (2 to 6)
- 10 cards each with 2 players, 7 with 3 or 4, 6 with 5 or 6.
- On your turn: draw the top of the stock or of the discards. Then lay down any sets (three or four of a rank) and runs
  (three or more in a row of a suit, ace low), add cards to anything on the table, and discard one. A card taken from
  the discards can't be thrown straight back.
- Out when the last card is laid or discarded. The others count what is left in their hands: courts 10, ace 1. The
  winner takes the total. Going out in one go, without having laid anything before, doubles it.
- The stock is made from the discards when it runs out. The second time that happens the hand ends, and the lowest hand
  wins the difference.
- A match is to 100 points by default (or 50, or 200, or a single hand).
- On phones alone: two people can play without a computer player. A card that fits on the table is pulled up for you, and
  the button says where it goes.

### Cheat (3 to 8)
- The whole pack is dealt. Aces first, then twos, and so on, one rank per turn, round and round. You must put down one to
  four cards face down and *say* they are that rank. (Two packs from 6 players: up to eight cards.)
- Everyone else then answers in secret, "I believe it" or "Cheat!", until all have or 8 seconds are up. It is never the
  first tap that counts: phones aren't equally fast. If anybody called, the cards are turned over on the TV: a lie, and
  the liar takes the whole pile; the truth, and everybody who called shares it out between them.
- A hand that drags on ends after 10 rounds of the table, and the fewest cards wins.
- First with no cards left, after surviving the last call, wins. The rest are placed by how many cards they hold.
- A match is 1 hand by default (or 3).
- On phones alone: from 3 seats, and 12 seconds to say whether you believe it. The phone of whoever just played says
  "Look innocent." and nothing else, because somebody sits next to it.

### Trapdoor (3 to 6, best with 4)
Our own cousin of Cheat, with the nerves of One More Door.
- A small pack: 6 aces, 6 kings, 6 queens and 2 jokers for up to 4 players, 6 jacks more for 5 or 6. Five cards each (4
  each with 6 players), the rest out of play. The TV names one rank for the round: "Tonight we're collecting queens."
- On your turn put down one to three cards face down and say they are all that rank. Jokers fit anything. The next player
  either believes you, by playing their own, or calls "Lie!". Whoever has no cards left is skipped. If only one player
  still has cards, they must call the last play.
- The cards are turned over. If they were all real the caller was wrong, otherwise the liar was caught. The one who was
  right gets 200 points. The other one steps on the trapdoor.
- Everybody's trapdoor has six boards, one of them rotten. Each time you step on it one safe board is used up, so the
  chance of falling goes 1 in 6, 1 in 5, 1 in 4 and so on; the TV shows the number. Survive: 50 points for your nerves.
  Fall: minus 400, and you get a fresh set of six boards. You are never out of the game.
- New cards for everybody after every call. Whoever stepped on the trapdoor starts the next round. 10 rounds by default
  (or 6, or 15). Most points wins.
- On phones alone: 3 to 8. With 7 or 8 players six tens join the pack, and everybody gets four cards. After the last round
  there is a list of who won and who got away with how many lies.

### President (3 to 8)
- The whole pack is dealt. Lead any one card, pair, three or four of a kind. Each next player beats it with the same
  number of cards of a higher rank, or passes. A pass is only for now: you may come back in if it comes round again.
  Three is lowest, two is highest, and suits don't matter. Everyone passes: the pile is swept and the last to play leads. Twos sweep the
  pile at once.
- First out is President, then Vice President, down to the last. From the second hand on, the last gives their two best
  cards to the President and gets any two back, and the one above gives their best to the Vice President and gets one
  back (with 3 players only the first swap, of one card).
- The holder of 3C leads the first hand; after that, the last does.
- Points for each hand: one for each player you beat. 4 hands by default (or 2, or 7). Most points wins.
- On phones alone: from 3 seats. Whoever comes last carries the broom.

### Thirty-One (2 to 8), the quick one
- One pack, three cards each, one card turned up beside the stock. Only one suit in your hand counts, the best one: ace
  11, court cards 10, the rest their number. Three of a kind counts 30 and a half.
- On your turn take the top of the stock or the turned-up card and throw one away (not the one you just took from the
  discards), or knock instead. After a knock everybody else gets one more turn, then all hands are shown.
- The lowest hand loses a life, and everybody who shares it does. If the knocker is lowest, alone or not, it costs them two.
- Exactly 31 is shown at once, whenever it happens, also straight from the deal: the hand is over and everybody else loses
  a life.
- When the stock runs out the discards are shuffled, leaving the top card.
- Everybody has three lives. By default the match ends after the hand in which somebody loses their last one, so nobody
  ever sits out, and most lives left wins; if lives are equal, the better total of all the hands shown decides.
  Option "one is left": the old way, where whoever is out watches the rest. If a hand would put everybody still in out at
  the same time, it doesn't count.
- The player to the left of the dealer starts, and the deal moves on.
- On phones alone: from 3 seats, and a knock stays up for 2.6 seconds instead of 1.6.

### Oh Heck (3 to 7)
- Hands get smaller: 7 cards, then 6, down to 1 (with 7 players: from 7 too). One card is turned up for trumps. Option
  "there and back": 1 up to 7 and down again. Option "quick": 5 down to 1.
- Everybody says how many tricks they'll take. By default all at once: secretly, then turned over together. Option "in
  turn": the dealer says it last and may not make the bids add up to the number of tricks, so somebody is always going to
  be wrong.
- Exactly right: 10 plus your tricks. Anything else: nothing.
- Grudge bets (option, default on): with your bid you may name one rival who you think will miss. 5 points if they do, 5
  off if they get it exactly right. Nobody finds out before the hand is over.

### Go Fish (2 to 6), 5 and up
- 7 cards each with 2 or 3 players, 5 with more. Ask one person for a rank you hold. They hand over all of theirs, and
  you go again. Nothing: go fish. Draw one, and if it is what you asked for, go again.
- Four of a kind is a book and goes on the table. An empty hand draws a new card. When the pond is empty and nobody has
  cards, most books wins.
- On phones alone: two people can play without a computer player. A question and what came of it are told in one line.

### Liar's Dice (2 to 8)
- Three dice each (option: five, the old way, about twice as long), rolled in secret. Bid how many dice of one number
  there are under all the cups together. The next player raises (more dice of any number, or the same number of dice
  with a higher face) or calls liar. Ones are wild and can't be bid (option, default on).
- Called: every cup is lifted. Fewer than the bid: the bidder loses a die. As many or more: the caller does. The loser
  starts the next round (if they are out, the next player still in does). Last one with dice wins; the others are placed
  by how late they were knocked out.
- Ghosts (option, default on): being knocked out early is what people dislike about this game, so whoever is out becomes
  a ghost. Whenever a bid is on the table a ghost may tap "true" or "a lie" on it, in secret, and change it until the
  call. Two right and the ghost is back with one die, or three if six or more started. Each player can come back once,
  and nobody comes back when only two are left.
- "Spot on" (option, default off): instead of calling liar, say that the bid is exactly right. If it is, you get a die
  back (never more than you started with); if not, you lose one.
- Phones say what a beginner needs: "You hold 2 fours. 9 dice are hidden."
- On phones alone: from 3 seats. Three seconds of "Liar!" before the cups go up, and then the dice stay up until people
  have tapped "Carry on" (14 seconds at least).

### Ten Thousand (2 to 8)
- Six dice. After every roll set aside at least one die that scores, then bank or roll the rest. Nothing scores: bust, and
  the turn's points are gone. All six used: roll all six again.
- One 100, five 50. Three of a kind: 100 times the number, three ones 1,000. Each further one doubles it. A straight of
  six 1,500. Three pairs 1,500.
- First to 5,000 (default), 10,000 or 3,000 triggers one last turn for everyone else. Highest wins.
- Option "leftovers": after a bank the next player may roll the dice that were left and play on for those points as well.
- On phones alone: whoever is watching can shout "Roll!" or "Bank!" at the player with the dice. It is a bubble under their
  name, changes nothing, and is gone with the next roll. The pauses are shorter, because turns come round slowly. After the
  last turn there is a list with everybody's total, best turn and busts.

### Yacht (1 to 8), everybody at once
- The game of 1938 from which the famous one comes. Five dice, three rolls, keep what you like between them. Then fill
  one box: ones to sixes (sum of that number), full house (sum), four of a kind (sum of the four), little straight 1-5
  (30), big straight 2-6 (30), choice (sum), yacht (50).
- Everybody rolls on their own phone at the same time, so there is no waiting. 12 rounds, or 6 rounds with half the boxes
  chosen by each player. Highest total wins.
- On phones alone: 90 seconds a round instead of 75. What everybody rolled stays up until people have tapped "Carry on".
  Somebody alone plays alone, without a computer player.

### Dominoes (2 to 4)
- Double-six set. 7 tiles each with 2 players, 5 with 3 or 4. The highest double starts (or the heaviest tile). Match an open end. Can't:
  draw until you can (default) or just pass (block game, option). With an empty boneyard you pass.
- First out scores the dots in everyone else's hand. Everyone stuck: the lightest hand wins and scores the difference.
- "All fives" (option): every time the open ends add up to a multiple of five you score that number at once.
- A match is to 100 by default (or a single hand, or 200).
- On phones alone: 2 to 8. From 5 players on with the double-nine set: 55 tiles, five each, the rest to draw from. A hand
  pays much more then, so 100 points is often a single hand.

### Texas Hold'em (2 to 8), play chips only
- 1,000 chips each, two cards on your phone, five on the TV. No-limit betting: fold, check, call, raise. Blinds go up
  every few hands. All-ins make side pots.
- Out of chips? The Loan Shark hands you another 500, up to twice, and takes it off your total at the end. So nobody sits
  out.
- 10 hands by default (or 20, or until one player has everything). Most chips, less loans, wins.
- On phones alone: from 3 seats. Chips, loans and totals are counted in a step of their own before the end.

## Phones only

Ten more games a bar knows, only for rooms without a TV. The same house rules, and everybody holds the whole table in their hand.

### Cribbage (2 to 4, best with 2; one person gets a computer player)
- 52 cards, everybody for themselves. Two players get six cards each and lay two away; three or four get five and lay
  one away. With three, one card from the pack goes to the crib, so the crib is always four. The crib is the dealer's.
  Everybody lays away at once, in secret, and can change their mind until the last one has chosen.
- With three or four players everybody but the first dealer starts with three points ("three for last", from the old
  game with five cards), because the first crib is worth that much. With two, both start at nothing.
- A card is turned up. If it is a jack, the dealer takes two.
- Play from the dealer's left, adding up as you go, never over 31. 15 is two, 31 is two, a pair two, three of a kind
  six, four of a kind twelve, a run of three or more its length, in any order. When nobody can go on, the last one to
  play takes one (not on top of 31), and the count starts again. The very last card is one too.
- A player with nothing that fits says go without being asked, and a player's last card plays itself.
- Then the hands are counted, dealer's left first, the dealer's last, then the crib. Any cards that make 15 are two, a
  pair two, a run its length, a flush four or five (in the crib only five), the jack of the turned-up suit one.
- The first to reach 61 wins on the spot: in the play, on the turned-up jack or while hands are being counted. Option:
  121. Whoever has not got to 31 by then (91 in the long game) is skunked. It is said, and changes nothing.
- The deal moves to the left. If the clock runs out, the game says that it plays for you and chooses a sensible card.

### Gin Rummy (2; one person gets a computer player)
- 52 cards, ten each, aces low, picture cards count 10. One card is turned up.
- The turned-up card is offered to the player who didn't deal, then to the dealer. If neither wants it, the first one
  gets a card from the stock.
- On your turn take the top of the stock or of the discards, then throw one. The card you just took from the discards
  can't go straight back.
- Sets of three or four of a kind and runs of three or more in one suit are safe. Everything else is loose. The hand
  sorts itself so that as little as possible is loose.
- With 10 or less loose after your throw you may knock. Nobody has to, not even with nothing loose.
- The other one lays loose cards off on the knocker's sets and runs, done for them in the best way. The knocker wins
  the difference. If the other one has as few or fewer, they win the difference and 10 more.
- Nothing loose is gin: all the other one's loose points and 25 on top, and nothing is laid off.
- Two cards left in the stock and nobody has knocked: the hand is void and the same player deals again. Otherwise the
  deal alternates.
- First to 50 at the end of a hand wins. Options: 25 or 100. If the clock runs out, the game takes the turn for you.

### Blackjack (1 to 8, against the dealer)
- Everybody starts with 100 chips and bets at the same time, in secret: 5, 10, 25, 50 or everything. A bet can be
  changed until the last one is in. Whoever has only one possible bet has it placed for them.
- One pack for up to four players, two from five, shuffled fresh every round. Two cards each; the dealer shows one of
  two. Court cards 10, ace 1 or 11.
- Everybody plays their own hand at the same time, in secret, from cards set aside for them, so what one player does
  never changes anybody else's cards or the dealer's.
- Hit, stand, double (twice the bet and exactly one more card; on any first two cards, also after a split) or split a
  pair of equal rank, once. Doubling and splitting need the chips. 21 and over 21 end a hand by themselves; 21 after a
  split is no blackjack.
- Then all hands are open, and the dealer draws card by card up to 16 and stands on every 17. If no bet hangs on it
  any more the dealer doesn't draw.
- A win pays the bet, blackjack pays 3 to 2 rounded up, a draw gives the bet back. A dealer's blackjack beats
  everything but a blackjack, and only takes the first bet: what a double or a split put on top comes back. No
  insurance.
- Out of chips: the house lends 50 at the start of the next round, twice at most. After that you play a free bet of 5
  that costs nothing and wins real chips, but can't be doubled or split.
- 10 rounds by default (or 5, or 20). Chips less loans count, most wins. Alone you win if you leave with more than
  100.

### Ship, Captain, Crew (1 to 8)
- Everybody pays a coin into the pot, 2 in the last round, and then rolls at the same time on their own phone, unseen
  by the others. Five dice, up to three rolls.
- You need a six (the ship), then a five (the captain), then a four (the crew), in that order; several in one roll are
  fine. They are set aside by themselves.
- The other two dice are the cargo, and it only counts with all three aboard. As long as somebody is missing, all dice
  that aren't aboard are rolled again and you can't stop.
- With a full crew and rolls left: stop, or roll either cargo die again, or both. The new cargo counts, better or
  worse. The third roll and a cargo of 12 end your round by themselves.
- When the last one is done, all rolls are shown. The best cargo takes the pot. If it is shared, or nobody has a full
  crew, the pot stays for the next round.
- After the last round a pot that stayed is rolled for again, by those who tied (or by everybody who rolled if nobody
  had a crew), until somebody takes it.
- 15 rounds by default (or 7, or 25). Most coins wins, equal coins share it.

### Cuckoo (2 to 8, best with 5)
- One card each from a full pack. King high, ace low, suits don't count.
- From the dealer's left everybody keeps their card or swaps it with the next player still in, who can't refuse.
  Unless they hold a king: "Cuckoo!", nothing is swapped, and the king lies open from then on and keeps itself on its
  owner's turn. A king can't be swapped away by its owner either.
- The dealer goes last and may swap with the top of the pack. The old card is laid away face down. A king from the
  pack is shown and doesn't count: the dealer keeps the old card.
- After a swap both know what the other one has. Their phones remember it, also when the card moves on.
- All cards are turned over. The lowest loses a life, and everybody who shares it does. If that would put everybody
  out at once, the hand doesn't count.
- Five lives with four players: seven with two, six with three, four with five, three from six on. The deal moves on
  to the next player still in.
- The match ends with the hand in which somebody loses their last life. Most lives left wins; with equal lives, the
  higher total of all cards shown in the match, and if that is equal too the win is shared.
- Option: until one is left. Then whoever lasted longer is placed higher.

### Buck Euchre (2 to 8), everybody for themselves
- Five cards each and one turned up, whose suit is trumps. The pack grows with the table: nines and up for 2 to 4
  players, eights for 5, sevens for 6, sixes for 7, fours for 8. The jack of trumps is the best card; the other jack
  of its colour is a trump too and second best.
- In or out? Everybody decides at once, in secret, and may change it until the last one has answered. Then all of it
  is turned over together. "Dirty clubs" (option, default on): when a club is turned up nobody is asked, everybody is
  in.
- Only one stays in: 3 off for them and the next hand is dealt. If nobody does, the dealer has to, is then alone, and
  so takes the 3.
- A dealer who is in may take the turned-up card and put one of theirs away unseen, or leave it.
- The first of those who are in, from the dealer's left, leads. Follow suit if you can. The last card of a hand plays
  itself.
- Every trick takes 1 off. In without a single trick is bucked: 5 on top. Out: nothing changes.
- Everybody starts from 21 with two players, 15 with three, 10 with four or five, 7 with six or more (or 10, 15 or 21
  for all). At 0 or below after a hand you win; if several are, the lowest does, and equal ones share it.
- The match ends at the latest after a fixed number of hands in which everybody has dealt equally often, and then the
  lowest wins. By default: 16 hands with 2 players, 9 with 3, 8 with 4, 10 with 5, 6 with 6, 7 with 7, 8 with 8. The
  last hand is announced.

### Palace (2 to 8)
- Nine cards each: three face down, three face up on top of them, three to hold. Two packs from 6 players.
- First everybody may swap between their hand and their face-up cards, all at once. Nothing is shown until the last
  one is ready. The lowest card in a hand starts (twos and tens count as highest); of equals, the first from the
  dealer's left.
- Play one or more cards of one rank, as high as the pile or higher, and draw back up to three while there is a stock.
- Twos and tens go on anything. After a two anything goes. A ten burns the pile, and so do four or more of a rank
  lying on each other, twos included. Whoever burned it goes again.
- Nothing fits: you take the whole pile, by itself, and the next player starts a new one. You can't take it by choice.
- Hand and stock empty: play the face-up cards, then the face-down ones, blind and one at a time. One that doesn't fit
  goes into your hand with the pile. The very last one turns itself over after 3 seconds, unless its owner taps it
  first.
- First out wins. It goes on until three are out, or until one is left with 2 to 4 players. The others are placed by
  how many cards they hold, and equal ones share a place. Options: stop when one is out, or play until one is left.
- Option "low sevens" (default off): on a seven only a seven or lower goes, twos and tens aside.
- After 60 rounds of the table the cards are counted.

### Golf (2 to 8)
- Six cards each in two rows of three, face down, and one open card beside the stock. One pack, two from 5 players.
  Everybody picks two cards at the same time, in secret, and may change them until the last one is ready; then all are
  turned up together.
- On your turn take the top of the stock (only you see it) or the open discard. Put it in place of any of your cards,
  seen or unseen; the old one goes on the discards. A card from the stock may be thrown away instead, and then you
  must turn up one of yours. A card from the discards has to go down.
- King 0, ace 1, two is minus 2, jack and queen 10, the rest their number. Two of the same rank in a column count
  nothing, twos included.
- Once somebody has all six open, everybody else gets one more turn. Then the rest is turned up and counted. If nobody
  gets there in 12 rounds, the hole ends anyway.
- When the stock runs out the discards are shuffled, leaving the top card. The player to the left of the dealer
  starts, and the deal moves on.
- Four holes with up to four people, three with five or six, two with more (or 1, 4 or 9 for any table), with the
  scores added up. The lowest total wins, equal totals share the place. Option: turn clock.

### Ninety-Nine (2 to 8)
- One pack, three cards each. On your turn play one onto the count and get a new card by itself. The count starts at 0
  and may never go over 99.
- Two to eight count their number, jack and queen 10, an ace 1 or 11 as you like. Four adds nothing and turns the
  direction round, nine adds nothing, ten takes ten off (never below 0), a king makes it 99 at once.
- With two players left a four means you go again.
- If nothing you hold fits, you lose a life. Your three cards are shown, and so is who left you there. New hand, new
  count, and the deal moves on. The player to the left of the dealer starts.
- A single card that fits is not played for you, because that would tell the table the other two are useless; the
  phone says which one it is.
- When the stock runs out the cards played are shuffled, leaving the top card.
- Three lives. By default the match ends with the hand in which somebody loses their last one; most lives left wins.
  With equal lives it is whoever left more people stuck, and if that is equal too they share it. Option "One is left":
  whoever is out watches, and places follow how long people lasted. Option: turn clock.

### Blind Man's Bluff (2 to 8)
- 30 chips each, one chip ante, one card each from one pack. You see everybody's card except your own.
- One round of betting from the dealer's left: check or bet 2, then call, raise by 2 (three raises at most) or fold.
  If only one player is left it is over at once, and they take the whole pot.
- Then everybody sees their own card. The highest of those still in takes the pot, ace high, suits don't count. Equal
  cards share it, and an odd chip stays for the next pot.
- Whoever folded the best card at the table (alone or shared) pays 2 more into the next pot, or what they have left.
- Short of chips: you may call with what you have and can win only what you matched. Chips that nobody could match go
  back, and the table says so. With one chip you can only check, and that happens by itself.
- No chips left: the house lends 10, once, taken off at the end. After that you watch, and see all the cards. If only
  one player has chips, the match ends early.
- 10 hands by default (or 6, or 15). After the last hand there is no next pot, so penalties and odd chips go to
  whoever won it. Most chips, less the loan, wins; equal scores share. Option: turn clock; it answers for you but
  never bets or raises.

## The screens

Everything these games share is in `src/games/_shared`. Oh Heck (`src/games/oh-heck/client.tsx` and `tile.tsx`) is the
one to copy from.

**On the TV** (`Tv.tsx`, `Table.tsx`, `Die.tsx`)

| Piece | What it does |
| --- | --- |
| `<Stage table news left right sheet>` | The whole screen: a strip with facts left and right and the newest line of commentary in the middle, and the floor below it. Plays the sounds of new lines. `sheet` takes over the whole screen between hands. |
| `<Fact label>` | One fact for the strip: "Hand 2 of 7". |
| `<RoundTable table about>` | The felt with everybody round it. `about(seat)` adds what this game knows: `sub`, `cards`, `badge`, `says`, `tone`, `mood`, `dim`. The middle is for the game. |
| `<TrickPile>` `<Stack>` | A trick, each card in front of its player; a pile, face up or face down. |
| `<Moment title sub who tone>` | A big moment over the table: "A lie!", "Bust!", "Shot the moon". Two or three a hand at most. |
| `<ScoreSheet>` | The scores after a hand, best first, with the totals counting up. |
| `<Die>` `<Domino>` `<Chip>` | Dice, tiles, chips. Sizes with the font. |

**On the phones** (`Phone.tsx`, `Hand.tsx`), always top to bottom: whose turn it is, what you are answering, your cards,
the buttons.

| Piece | What it does |
| --- | --- |
| `<PhoneScreen actions>` | The frame, with the buttons at the bottom. |
| `<Turn mine title>` | The line at the top: gold when it is your turn. |
| `<Hand cards picked playable onTap onBlocked>` | Your cards. Dimmed ones call `onBlocked`, so that you can say why. |
| `useWhy()` and `<Why>` | That reason, for a few seconds, just above the hand. |
| `usePicked(hand, max)` | Which cards are pulled up. |
| `<MiniTrick>` `<Facts>` | What is on the table, small, so that nobody has to look up for it. |
| `<NumberPicker>` `<SuitPicker>` `<Stepper>` | Bids, suits, amounts. |
| `<Rest title sub>` | Between hands. |

**Without a TV** (`Pocket.tsx`, `pocket.css`): two to eight people side by side at a bar, and the whole table on every
phone. Always the same from top to bottom. `src/games/oh-heck/pocket.tsx` is the one to copy from.

| Piece | What it does |
| --- | --- |
| `<PocketTable table news mine rail ask why hand actions moment sheet missed>` | The whole screen. `children` is the middle of the table. `mine` (usually `me.waiting`) makes the edge of the phone glow. `ask` is the one line above the hand: `view.prompt`, or `whoIsUp(table, me.id)`. `why` (from `useWhy`) takes its place while it is there. |
| `<Rail table me about plays winner done front>` | Everybody, in the order they sit. `about(seat)` adds what this game knows: `sub` (seven characters at most with eight players), `mark`, `badge` (one letter), `cards`, `says`, `dim`, `tone`, `front`. `plays` lays the cards of a trick in front of whoever played them, so a trick needs no place of its own. `front="card"` keeps that place free. With `onPick` the faces are buttons: ask her, bet against him. |
| `<PocketHand>` `<Secret covered>` | The hand, or anything else only its owner may see. It turns face down when the phone is put down flat, and with the button beside `ask`. Everything secret goes in one of these two, and `useCover()` tells you when a button may not say "Play the ace of spades" either. |
| `<PocketFacts>` | Two to four facts in the middle: "Hand 1 of 7", "To win 7". |
| `<PocketMoment>` | The big moments, over the middle only. |
| `<PocketScores>` | Between hands, as `sheet`. Takes the rows of a `<ScoreSheet>`; three columns of your own at most. `totalLabel` when the last column isn't a total. |
| `<LastTrick>` | For `missed`, the sheet behind the line of news: "What did I miss?" |

- `useCover`, `Secret` and the hand need nothing from you: turning over works by itself.
- **The hub's ending takes over the moment `results()` answers**, and there is no TV that keeps the last picture up. So
  the last hand has to be seen before that: in a step of its own of 7 seconds or more (`table.pocket` tells the rules).
  The hub then adds "Carry on" and doubles the time.
- **Buttons keep their place** while others play (`visibility: hidden`), so that the hand doesn't jump every turn.
- **Words don't speak of the TV**: not in a prompt, not in a refusal, not in the how-to. The shared tests read them.
- See it with `npx tsx --conditions=react-server e2e/pocket.ts --game <id> --players 8 --long --size 375x553`: the
  computer plays, each kind of moment is photographed, and whatever is cut off, too small or needs scrolling is listed.

What a good screen does here:

1. **Say it once.** The strip says what just happened, a plate says how someone is doing, the middle shows the cards. The
   same fact is not in two places.
2. **The table is the picture.** No boxes inside boxes and no captions that explain the drawing. If something needs a
   paragraph, the drawing isn't good enough yet.
3. **A phone never scrolls while it is your turn**, at 375 x 667 with the longest hand you normally hold.
4. **Buttons say what they do**: "Play the queen of spades", "Draw a card", "Call it!".
5. **Long names, eight players and two players all look right.** So does somebody who has just come back to their phone.
6. **Box art is one joke**, told with the cast and the cards, that reads at 130 pixels wide.

What goes wrong in the real room, though the screen looked right on its own:

- **The shared styles are in a css layer** (`tables` in `tables.css`), so a game's own css always wins, whichever of the
  two loaded last. Styles for the hub's `.btn` can't go in there.
- **The hub's phone column only has a minimum height.** `height: 100%` and `cqh` don't resolve in it, and the clock takes
  another 29 pixels. Check a phone in a real room, 375 pixels wide and 638 high.
- **`scores()` goes to every phone at once.** If the TV is still telling who won, leave the new points out until it has
  (see Trapdoor and Hold'em).
- **A loop that never ends may only move or fade**, alone on its element. `tests/motion.test.ts` checks it.
- **Nothing that matters starts invisible.** A phone that wakes up halfway through an animation may not paint it.
