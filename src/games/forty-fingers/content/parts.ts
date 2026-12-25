/**
 * Small facts for adding up: "A spider's legs plus the planets." Everybody
 * knows these, so that the only hard thing left is the family. The few that
 * only somebody at the table knows are marked 2, and only come out with
 * "Harder questions" on.
 */

import type { Part } from "./types";

type Row = [id: string, text: string, n: number, family: string, level?: 2];

const ROWS: Row[] = [
  // The one that costs a second of thought and is worth it.
  ["snake", "a snake's legs", 0, "legs"],
  ["unicorn", "a unicorn's horns", 1, "head"],

  ["bicycle", "the wheels on a bicycle", 2, "wheels"],
  ["chicken", "a chicken's legs", 2, "legs"],

  ["stooges", "the Stooges", 3, "people", 2],
  ["pigs", "the Little Pigs", 3, "tale"],
  ["mice", "the Blind Mice", 3, "tale"],
  ["bears", "Goldilocks's bears", 3, "tale"],
  ["tricycle", "the wheels on a tricycle", 3, "wheels"],
  ["triangle", "the sides of a triangle", 3, "shape"],
  ["strikes", "the strikes in a strikeout", 3, "sport"],
  ["bowlingball", "the holes in a bowling ball", 3, "sport"],
  ["fieldgoal", "the points for a field goal in football", 3, "sport", 2],
  ["yard", "the feet in a yard", 3, "measure"],
  ["hens", "the French hens", 3, "song"],

  ["cow", "a cow's legs", 4, "legs"],
  ["car", "the wheels on a car", 4, "wheels"],
  ["skateboard", "the wheels on a skateboard", 4, "wheels"],
  ["square", "the corners of a square", 4, "shape"],
  ["beatles", "the Beatles", 4, "people"],
  ["goldengirls", "the Golden Girls", 4, "people", 2],
  ["turtles", "the Ninja Turtles", 4, "people"],
  ["teletubbies", "the Teletubbies", 4, "people", 2],
  ["rushmore", "the faces on Mount Rushmore", 4, "people"],
  ["barbershop", "a barbershop quartet", 4, "people", 2],
  ["seasons", "the seasons", 4, "time"],
  ["clover", "the leaves on a lucky clover", 4, "nature"],
  ["violin", "a violin's strings", 4, "music"],
  ["ukulele", "a ukulele's strings", 4, "music"],
  ["aces", "the aces in a deck", 4, "game"],
  ["ghosts", "the ghosts in Pac-Man", 4, "game"],
  ["balls", "the balls in a walk", 4, "sport", 2],
  ["bases", "the bases on a baseball field with home plate", 4, "sport"],
  ["quarters", "the quarters in a dollar", 4, "coins"],
  ["birds", "the calling birds", 4, "song"],

  ["olympics", "the Olympic rings", 5, "sport"],
  ["hoops", "a basketball team on the court", 5, "sport"],
  ["foot", "the toes on one foot", 5, "body"],
  ["starfish", "a starfish's arms", 5, "nature"],
  ["pentagon", "the sides of the Pentagon", 5, "shape"],
  ["lakes", "the Great Lakes", 5, "world"],
  ["spice", "the Spice Girls", 5, "people", 2],
  ["simpsons", "the Simpsons without the pets", 5, "people"],
  ["poker", "the cards in a poker hand", 5, "game"],
  ["limerick", "the lines in a limerick", 5, "words"],
  ["vowels", "the vowels without Y", 5, "words"],
  ["goldrings", "the golden rings in the Christmas song", 5, "song"],
  ["nickel", "the cents in a nickel", 5, "coins"],

  ["ant", "an ant's legs", 6, "legs"],
  ["guitar", "a guitar's strings", 6, "music"],
  ["cube", "the sides of a die", 6, "shape"],
  ["snowflake", "the points on a snowflake", 6, "nature"],
  ["touchdown", "the points for a touchdown without the kick", 6, "sport"],
  ["friends", "the friends on “Friends”", 6, "people"],
  ["brady", "the Brady kids", 6, "people", 2],
  ["wedges", "the wedges in Trivial Pursuit", 6, "game", 2],
  ["sixpack", "a six-pack", 6, "food"],
  ["geese", "the geese a-laying", 6, "song"],

  ["week", "the days of the week", 7, "time"],
  ["dwarfs", "Snow White's dwarfs", 7, "tale"],
  ["rainbow", "the colors of the rainbow", 7, "nature"],
  ["castaways", "the castaways on Gilligan's Island", 7, "people", 2],
  ["vontrapp", "the von Trapp children", 7, "people", 2],
  ["potters", "the Harry Potter books", 7, "words"],
  ["wonders", "the wonders of the ancient world", 7, "world", 2],
  ["tiles", "the tiles on your Scrabble rack", 7, "game"],
  ["swans", "the swans a-swimming", 7, "song"],

  ["spider", "a spider's legs", 8, "legs"],
  ["octopus", "an octopus's arms", 8, "nature"],
  ["planets", "the planets without Pluto", 8, "world"],
  ["stopsign", "the sides of a stop sign", 8, "shape"],
  ["pawns", "one player's pawns in chess", 8, "game"],
  ["maids", "the maids a-milking", 8, "song"],

  ["reindeer", "Santa's reindeer with Rudolph", 9, "tale"],
  ["cat", "a cat's lives", 9, "nature"],
  ["baseball", "a baseball team in the field", 9, "sport"],
  ["innings", "the innings in a baseball game", 9, "sport"],
  ["tictactoe", "the squares in tic-tac-toe", 9, "game"],
  ["ladies", "the ladies dancing", 9, "song"],

  ["pins", "the pins in a bowling lane", 10, "sport"],
  ["dimes", "the dimes in a dollar", 10, "coins"],
  ["lords", "the lords a-leaping", 10, "song"],
  ["toes", "the toes on two feet", 10, "body"],
  ["decade", "the years in a decade", 10, "time"],

  ["soccer", "a soccer team on the field", 11, "sport"],
  ["mississippi", "the letters in “Mississippi”", 11, "words"],
  ["colonel", "the Colonel's herbs and spices", 11, "food", 2],
  ["pipers", "the pipers piping", 11, "song"],

  ["eggs", "a dozen eggs", 12, "food"],
  ["months", "the months of the year", 12, "time"],
  ["inches", "the inches in a foot", 12, "measure"],
  ["dice", "the best you can roll with two dice", 12, "game"],
  ["cinderella", "the hour Cinderella has to be home", 12, "tale"],
  ["zodiac", "the signs of the zodiac", 12, "world"],
  ["drummers", "the drummers drumming", 12, "song"],
];

export const PARTS: readonly Part[] = ROWS.map(([id, text, n, family, level]) => ({ id: `plus-${id}`, text, n, family, level: level ?? 1 }));
