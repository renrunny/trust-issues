"use client";
import { notFound } from "next/navigation";
import { Moment, Stage } from "@/games/_shared/Tv";
import { CardFace } from "@/components/cards/CardFace";
import { Stack, TableTop, TrickPile, type TableSeat } from "@/games/_shared/Table";

const NAMES = ["Ethan", "Maya", "Grandma Jo", "Uncle Rob", "Priya", "Sam", "Lucía", "Big Tony"];
const CARDS = ["QS", "KH", "TD", "7C", "JD", "AS", "2H", "9S"];

/** The TV table with every number of seats. Only in development. */
export default function TableLab() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main style={{ fontSize: "1rem" }}>
      <section style={{ height: "40rem", padding: "0 2rem", marginBottom: "2rem", position: "relative" }}>
        <Stage table={{ who: (id: string) => ({ id, name: "Maya", avatar: 7 }), calm: false } as never} news={[{ n: 1, text: "{p1} says three sevens." }]}>
          <TableTop seats={NAMES.slice(0, 4).map((name, i) => ({ id: `p${i}`, name, avatar: i * 3 + 1, cards: 9 }))} />
          <Moment table={{ who: (id: string) => ({ id, name: "Maya", avatar: 7 }), calm: false } as never} who="p1" mood="shock" tone="coral" title="A lie!" sub="Maya said three sevens. Maya takes all 14 cards.">
            <span className="flex gap-3 text-[6rem]">
              <CardFace card="7H" /> <CardFace card="2C" /> <CardFace card="JD" />
            </span>
          </Moment>
        </Stage>
      </section>
      {[2, 3, 4, 5, 6, 7, 8].map((n) => {
        const seats: TableSeat[] = NAMES.slice(0, n).map((name, i) => ({
          id: `p${i}`,
          name,
          avatar: i * 3 + 1,
          sub: i % 2 ? "3 tricks" : "bid 4, has 2",
          cards: 13 - i,
          active: i === 1,
          badge: i === 0 ? "Dealer" : undefined,
          says: i === 2 ? "Got any sevens?" : undefined,
        }));
        return (
          <section key={n} style={{ height: "34rem", padding: "0 2rem", marginBottom: "2rem" }}>
            <TableTop seats={seats} tone={n % 2 ? "#ff5470" : "#34e8ad"}>
              {n === 3 ? (
                <div className="flex gap-10">
                  <Stack back count={30} label="30 left" />
                  <Stack top="8H" count={6} label="hearts" />
                </div>
              ) : (
                <TrickPile plays={seats.map((s, i) => ({ seat: s.id, card: CARDS[i] }))} order={seats.map((s) => s.id)} winner="p1" />
              )}
            </TableTop>
          </section>
        );
      })}
    </main>
  );
}
