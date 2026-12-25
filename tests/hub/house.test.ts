/** Houses: signing in as a family, faces, and wins that last. Through the real services, with rooms in memory. */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { changePass, changePeople, createHouse, enterHouse, eraseHouse, facesFor, houseInfo, houseKey, houseRecords, joinAs, keepMe, leaveHouse, moveHouse, type Cookie } from "@/server/houses";
import * as rooms from "@/server/rooms";
import { ApiError } from "@/server/rooms";
import { MAX_PEOPLE } from "@/hub/room";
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

  it("turns down passphrases that anybody would try first", async () => {
    for (const pass of ["short", "123456", "aaaaaaa", "password", "The Smiths"]) expect(await failure(createHouse(IP, "The Smiths", pass)), pass).toBe("invalid");
  });

  it("can't be locked by a stranger who types nonsense", async () => {
    await createHouse(IP, "The Smiths", "purple walrus");
    for (let i = 0; i < 48; i++) await failure(enterHouse(`10.8.0.${i % 4}`, "The Smiths", `guess ${i}`));
    expect((await enterHouse(IP, "The Smiths", "purple walrus")).info.keeper).toBe(true);
  });

  it("changes its locks: a new passphrase signs out every other device", async () => {
    const { tv, code } = await home();
    const laptop = tokenOf((await enterHouse(IP, "The Smiths", "purple walrus")).cookie);
    const phone = tokenOf((await joinAs(code, IP, null, { name: "Ana", keep: true })).cookie);
    expect(await failure(changePass(phone, "green otter"))).toBe("forbidden");
    await changePass(tv, "green otter");
    expect(await houseInfo(tv)).toMatchObject({ keeper: true });
    expect(await houseInfo(laptop)).toBeNull();
    expect(await houseInfo(phone)).toBeNull();
    expect(await failure(enterHouse(IP, "The Smiths", "purple walrus"))).toBe("wrong");
    expect((await enterHouse(IP, "The Smiths", "green otter")).info.people).toHaveLength(1);
  });

  it("can be deleted for good, by somebody who knows the passphrase", async () => {
    const { tv, code } = await home();
    const phone = tokenOf((await joinAs(code, IP, null, { name: "Ana", keep: true })).cookie);
    expect(await failure(eraseHouse(IP, phone, "purple walrus"))).toBe("forbidden");
    expect(await failure(eraseHouse(IP, tv, "purple walru"))).toBe("wrong");
    await eraseHouse(IP, tv, "purple walrus");
    expect(await houseInfo(tv)).toBeNull();
    expect(await houseInfo(phone)).toBeNull();
    expect(await failure(enterHouse(IP, "The Smiths", "purple walrus"))).toBe("wrong");
    // The room that was open in it plays on, for guests.
    expect((await joinAs(code, IP, null, { name: "Bo", keep: true })).joined.room.people).toHaveLength(2);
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

  it("are taken along by nobody: removing a person ends their phone's sign-in", async () => {
    const { tv, code, hostToken } = await home();
    const { joined, cookie } = await joinAs(code, IP, null, { name: "Ana", keep: true });
    await joinAs(code, IP, null, { name: "Bo" });
    await play(code, hostToken, joined.token);
    const phone = tokenOf(cookie);
    const id = (await houseInfo(tv))!.people[0].id;
    await changePeople(tv, { do: "remove", id });
    expect(await houseInfo(phone)).toBeNull();
    const books = (await houseRecords(tv))!;
    expect(books.totals).toEqual([]);
    expect(JSON.stringify(books)).not.toContain("Ana");
  });

  it("leave somebody signed in at home when they play at a friend's", async () => {
    const mine = await home("House A");
    const theirs = await home("House B");
    const { cookie, joined } = await joinAs(theirs.code, IP, mine.tv, { name: "Visitor", keep: true });
    expect(cookie).toBeNull();
    expect(joined.room.people[0].kept).toBe(true);
    expect(await houseInfo(mine.tv)).toMatchObject({ name: "House A", keeper: true });
  });

  it("don't move in when there was no seat for them", async () => {
    const { tv, code } = await home();
    for (let i = 0; i < MAX_PEOPLE; i++) await joinAs(code, IP, null, { name: `Guest ${String.fromCharCode(97 + (i % 26))}${i}` });
    expect(await failure(joinAs(code, IP, null, { name: "Nora", keep: true }))).not.toBe("it worked");
    expect((await houseInfo(tv))!.people).toEqual([]);
    expect(await failure(joinAs(code, IP, null, { name: "Guest a0", keep: true }))).not.toBe("it worked");
    expect((await houseInfo(tv))!.people).toEqual([]);
  });

  it("are made once, even if the phone never hears that it worked", async () => {
    const { code } = await home();
    const ask = { name: "Zed", keep: true, attempt: "z".repeat(20) };
    const first = await joinAs(code, IP, null, ask);
    const second = await joinAs(code, IP, null, ask);
    expect(second.joined.playerId).toBe(first.joined.playerId);
    expect(second.joined.room.people.map((p) => p.name)).toEqual(["Zed"]);
    const faces = await facesFor(code, IP, tokenOf(second.cookie));
    expect(faces).toMatchObject({ people: [{ name: "Zed", here: true }] });
    expect(faces!.me).toBe(faces!.people[0].id);
    // The first answer's token was replaced by the second's.
    expect((await rooms.getScreen(code, first.joined.playerId, second.joined.token)).room.me.kind).toBe("player");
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

    await keepMe(code, IP, bo.token, null);
    books = (await houseRecords(tv))!;
    const boId = books.people.find((p) => p.name === "Bo")!.id;
    expect(books.totals.find((t) => t.profileId === boId)).toMatchObject({ played: 1, wins: 1, crowns: 3, best: 2, low: 2 });
    expect(ana.playerId).toBe("p1");
  });

  it("make up for a save that failed", async () => {
    const { tv, code, hostToken } = await home();
    const ana = (await joinAs(code, IP, null, { name: "Ana", keep: true })).joined;
    await joinAs(code, IP, null, { name: "Bo", keep: true });
    const store = (globalThis as unknown as { __tiStore: MemoryStore }).__tiStore;
    const real = store.saveResult.bind(store);
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    store.saveResult = async () => {
      throw new Error("the database is asleep");
    };
    await play(code, hostToken, ana.token);
    store.saveResult = real;
    quiet.mockRestore();
    expect((await houseRecords(tv))!.recent).toHaveLength(0);
    await rooms.hubAct(code, hostToken, { do: "shelf" });
    await play(code, hostToken, ana.token);
    expect((await houseRecords(tv))!.recent).toHaveLength(2);
  });

  it("stay in the house they were won in when the TV changes houses", async () => {
    const first = await home("House A");
    const ana = (await joinAs(first.code, IP, null, { name: "Ana", keep: true })).joined;
    await joinAs(first.code, IP, null, { name: "Bo" });
    await play(first.code, first.hostToken, ana.token);
    const second = await createHouse(IP, "House B", "purple walrus");
    await moveHouse(first.code, first.hostToken, second.house);
    await rooms.hubAct(first.code, first.hostToken, { do: "shelf" });
    await play(first.code, first.hostToken, ana.token);
    expect((await houseRecords(first.tv))!.recent).toHaveLength(1);
    expect((await houseRecords(tokenOf(second.cookie)))!.recent).toHaveLength(1);
  });

  it("are closed to anyone who isn't signed in", async () => {
    await home();
    expect(await houseRecords(null)).toBeNull();
    expect(await houseRecords("not-a-token")).toBeNull();
  });
});

describe("room codes", () => {
  it("can't be found by trying them all", async () => {
    const { code, hostToken } = await rooms.createRoom(IP);
    const thief = "10.66.0.1";
    const wrong = [..."BCDFGHJKLMNPQRSTVWXZ"].flatMap((a) => ["BB", "CC", "DD"].map((x) => `${a}${x}Z`)).filter((c) => c !== code);
    const answers: string[] = [];
    for (const [i, c] of wrong.slice(0, 45).entries()) {
      // Through every door there is, with a new made-up token each time.
      const fake = `made-up-token-number-${i}`;
      answers.push(await failure([() => rooms.getScreen(c, null, null, thief), () => rooms.hubAct(c, fake, { do: "tick" }, thief), () => facesFor(c, thief, null), () => joinAs(c, thief, null, { name: "x" })][i % 4]()));
    }
    expect(answers[0]).toBe("not_found");
    expect(answers.at(-1)).toBe("rate_limited");
    // From here on the right one looks like all the others.
    expect(await failure(rooms.getScreen(code, null, null, thief))).toBe("rate_limited");
    expect(await failure(rooms.hubAct(code, "made-up-token-number-x", { do: "tick" }, thief))).toBe("rate_limited");
    expect(await failure(facesFor(code, thief, null))).toBe("rate_limited");
    expect(await failure(joinAs(code, thief, null, { name: "x" }))).toBe("rate_limited");
    // Whoever is in a room plays on, at that address too.
    expect((await rooms.getScreen(code, "host", hostToken, thief)).room.code).toBe(code);
  });

  it("aren't used up by a phone left open on last night's room", async () => {
    const { code } = await rooms.createRoom(IP);
    const old = code === "BBBB" ? "CCCC" : "BBBB";
    for (let i = 0; i < 90; i++) expect(await failure(rooms.getScreen(old, "p1", "last-nights-token-abc", IP))).toBe("not_found");
    expect((await joinAs(code, IP, null, { name: "Ana" })).joined.playerId).toBe("p1");
  });
});
