/** Houses: signing in as a family, faces, and wins that last. Through the real services, with rooms in memory. */

import { beforeEach, describe, expect, it } from "vitest";
import { changePeople, createHouse, enterHouse, facesFor, houseInfo, houseKey, houseRecords, joinAs, keepMe, leaveHouse, moveHouse, type Cookie } from "@/server/houses";
import * as rooms from "@/server/rooms";
import { ApiError } from "@/server/rooms";
import { MemoryStore } from "@/server/store/memory";

const IP = "10.0.0.1";
const clock = { now: 1_700_000_000_000 };
beforeEach(() => {
  (globalThis as unknown as { __tiStore?: unknown }).__tiStore = new MemoryStore(() => clock.now, 0);
});

const tokenOf = (c: Cookie | null) => (c && c.token) ?? null;
async function failure(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (err) {
    if (err instanceof ApiError) return err.code;
    throw err;
  }
  return "it worked";
}

/** A house with a TV signed in and a room open in it. */
async function home(name = "The Smiths") {
  const made = await createHouse(IP, name, "purple walrus");
  const tv = tokenOf(made.cookie)!;
  const { code, hostToken } = await rooms.createRoom(IP);
  await moveHouse(code, hostToken, made.house);
  return { tv, code, hostToken, house: made.house };
}

/** Plays the sample game with one real move, so that `winner` wins. */
async function play(code: string, hostToken: string, winnerToken: string) {
  await rooms.hubAct(code, hostToken, { do: "open", game: "lowball" });
  await rooms.hubAct(code, hostToken, { do: "start" });
  let room = (await rooms.getScreen(code, "host", hostToken)).room;
  await rooms.moveAct(code, winnerToken, { move: { type: "pick", n: 2 }, step: room.table!.step, tag: "m1" });
  for (let i = 0; i < 80; i++) {
    room = (await rooms.getScreen(code, "host", hostToken)).room;
    if (room.table!.results) return;
    await rooms.hubAct(code, hostToken, { do: "skip", step: room.table!.step });
  }
  throw new Error("never ended");
}

describe("a house", () => {
  it("opens for its name and passphrase, however the name is typed", async () => {
    const { house } = await createHouse(IP, "The  Smith's!", "purple walrus");
    expect(house.name).toBe("The Smith's!");
    expect((await enterHouse(IP, " the smiths ", "purple walrus")).house.id).toBe(house.id);
    expect(houseKey("Los Muñoz")).toBe(houseKey("los munoz"));
  });

  it("stays shut otherwise, and doesn't say which half was wrong", async () => {
    await createHouse(IP, "The Smiths", "purple walrus");
    expect(await failure(enterHouse(IP, "The Smiths", "purple walru"))).toBe("wrong");
    expect(await failure(enterHouse(IP, "The Joneses", "purple walrus"))).toBe("wrong");
    expect(await failure(createHouse(IP, "the smiths", "something else"))).toBe("taken");
  });

  it("gives up on somebody who keeps guessing", async () => {
    await createHouse(IP, "The Smiths", "purple walrus");
    const codes: string[] = [];
    for (let i = 0; i < 14; i++) codes.push(await failure(enterHouse("10.9.9.9", "The Smiths", `guess ${i}`)));
    expect(codes.at(-1)).not.toBe("wrong");
  });

  it("forgets a browser that signs out", async () => {
    const { tv } = await home();
    expect(await houseInfo(tv)).toMatchObject({ name: "The Smiths", keeper: true });
    await leaveHouse(tv);
    expect(await houseInfo(tv)).toBeNull();
  });
});

describe("faces", () => {
  it("lets people in with a tap, and phones remember who they are", async () => {
    const { tv, code } = await home();
    const info = await changePeople(tv, { do: "add", name: "Ana", avatar: 4 });
    const ana = info.people[0];
    const { joined, cookie } = await joinAs(code, IP, null, { name: "whatever", profile: ana.id });
    expect(joined.room.people[0]).toMatchObject({ name: "Ana", avatar: 4, kept: true });
    const phone = tokenOf(cookie);
    expect(await facesFor(code, IP, phone)).toMatchObject({ me: ana.id, people: [{ name: "Ana", here: true }] });
    // Knowing who you are is not the same as knowing the passphrase.
    expect(await houseInfo(phone)).toMatchObject({ keeper: false });
    expect(await failure(changePeople(phone, { do: "add", name: "Eve", avatar: 1 }))).toBe("forbidden");
    expect(await failure(changePeople(phone, { do: "remove", id: ana.id }))).toBe("forbidden");
    expect((await changePeople(phone, { do: "edit", id: ana.id, name: "Anna", avatar: 5 })).people[0].name).toBe("Anna");
  });

  it("don't cross from one house into another", async () => {
    const a = await home("House A");
    const b = await home("House B");
    const bob = (await changePeople(b.tv, { do: "add", name: "Bob", avatar: 1 })).people[0];
    expect(await failure(joinAs(a.code, IP, null, { name: "x", profile: bob.id }))).toBe("not_found");
    expect(await failure(changePeople(a.tv, { do: "remove", id: bob.id }))).toBe("not_found");
    expect((await houseInfo(b.tv))!.people).toHaveLength(1);
  });

  it("aren't shown in a room that belongs to no house", async () => {
    const { code } = await rooms.createRoom(IP);
    expect(await facesFor(code, IP, null)).toBeNull();
    expect((await joinAs(code, IP, null, { name: "Ana", keep: true })).cookie).toBeNull();
  });
});

describe("records", () => {
  it("add up what people of the house win, and take in a guest who keeps their wins", async () => {
    const { tv, code, hostToken } = await home();
    const ana = (await joinAs(code, IP, null, { name: "Ana", keep: true })).joined;
    const bo = (await joinAs(code, IP, null, { name: "Bo" })).joined;
    await play(code, hostToken, bo.token);
    let books = (await houseRecords(tv))!;
    expect(books.people.map((p) => p.name)).toEqual(["Ana"]);
    expect(books.totals).toMatchObject([{ played: 1, wins: 0, crowns: 1 }]);
    expect(books.recent[0]).toMatchObject({ gameId: "lowball", winners: ["Bo"] });

    await keepMe(code, bo.token);
    books = (await houseRecords(tv))!;
    const boId = books.people.find((p) => p.name === "Bo")!.id;
    expect(books.totals.find((t) => t.profileId === boId)).toMatchObject({ played: 1, wins: 1, crowns: 3, best: 2, low: 2 });
    expect(ana.playerId).toBe("p1");
  });

  it("are closed to anyone who isn't signed in", async () => {
    await home();
    expect(await houseRecords(null)).toBeNull();
    expect(await houseRecords("not-a-token")).toBeNull();
  });
});
