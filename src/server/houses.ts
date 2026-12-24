import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cleanName } from "@/game/text";
import { rateLimitsDisabled } from "./env";
import { ApiError, joinRoom, keepMember, limit, moveHouse, saveNight, whoIsIn, houseOf } from "./rooms";
import { getStore } from "./store";
import type { HouseRecords, HouseRow, ProfileRow, SessionRow } from "./store/types";
import { hashToken, ipKey, newToken } from "./tokens";

/**
 * Houses: signing in once as a family.
 *
 * One person makes a house with a name and a passphrase. The TV stays signed
 * in, so every room it opens belongs to the house, and phones in that room
 * pick a face instead of typing a name. Nobody has to: a TV that isn't signed
 * in opens a room for guests, and everything but the records works the same.
 *
 * Being in the room is what lets a phone say who it is. The code is on the TV
 * in the living room, and what it protects is a nickname and some crowns.
 *
 * So there are two kinds of sign-in. A keeper typed the passphrase: they decide
 * who lives here, and the rooms they open belong to the house. A phone that
 * tapped a face can look at the records and change its own name, no more, and
 * a new passphrase ends every one of those.
 */

const SESSION_SECONDS = 400 * 24 * 60 * 60;
const MAX_PROFILES = 24;

export interface Profile {
  id: string;
  name: string;
  avatar: number;
}

export interface HouseInfo {
  name: string;
  people: Profile[];
  /** Who this phone is, if it has said so. */
  me: string | null;
  /** Signed in with the passphrase, so it may change who lives here. */
  keeper: boolean;
}

/** A new secret for the browser's cookie, or null to clear it. */
export type Cookie = { token: string; maxAge: number } | { token: null };

const newId = () => randomBytes(9).toString("base64url");

/** "  The Smiths! " and "the smiths" open the same door. */
export function houseKey(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function tidyHouseName(raw: string): string {
  return raw.normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 30);
}

function derive(pass: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(pass.normalize("NFKC"), salt, 32, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

async function seal(pass: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("base64url")}.${(await derive(pass, salt)).toString("base64url")}`;
}

async function opens(pass: string, secret: string): Promise<boolean> {
  const [salt, key] = secret.split(".").map((x) => Buffer.from(x, "base64url"));
  if (!salt || !key || key.length !== 32) return false;
  return timingSafeEqual(await derive(pass, salt), key);
}

/** The first things anybody would try. */
const COMMON = new Set(
  "password passphrase password1 passw0rd qwerty qwertyuiop qwerty123 abc123 abcdef abcdefg iloveyou letmein welcome monkey dragon sunshine princess football baseball trustno1 superman batman pokemon minecraft family thefamily ourhouse family1 christmas changeme secret".split(" "),
);

function checkPass(pass: string, key: string): void {
  const plain = pass.trim().toLowerCase();
  if (plain.length < 6) throw new ApiError(400, "invalid", "Make the passphrase at least six characters long.");
  if (COMMON.has(plain) || /^\d{1,8}$/.test(plain) || /^(.)\1+$/u.test(plain) || houseKey(plain) === key) {
    throw new ApiError(400, "invalid", "That one is easy to guess. Two or three words together work well.");
  }
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

async function signIn(session: SessionRow): Promise<Cookie> {
  const token = newToken();
  await getStore().saveSession(hashToken(token), session, SESSION_SECONDS);
  return { token, maxAge: SESSION_SECONDS };
}

/** The house and person behind a cookie, or null. */
export async function sessionOf(token: string | null): Promise<(SessionRow & { house: HouseRow }) | null> {
  if (!token) return null;
  const store = getStore();
  const session = await store.findSession(hashToken(token));
  const house = session && (await store.findHouse({ id: session.houseId }));
  return session && house ? { ...session, house } : null;
}

async function describe(house: HouseRow, session: SessionRow): Promise<HouseInfo> {
  const people = await getStore().listProfiles(house.id);
  return { name: house.name, people, me: people.some((p) => p.id === session.profileId) ? session.profileId : null, keeper: session.profileId === null };
}

export async function houseInfo(token: string | null): Promise<HouseInfo | null> {
  const session = await sessionOf(token);
  return session && describe(session.house, session);
}

/* ------------------------------------------------------------------ */
/* Making a house and signing in                                       */
/* ------------------------------------------------------------------ */

export async function createHouse(ip: string, name: string, pass: string): Promise<{ cookie: Cookie; house: { id: string; name: string }; info: HouseInfo }> {
  const store = getStore();
  await limit(store, `house:${ipKey(ip)}`, 6, 3600, "new houses");
  const shown = tidyHouseName(name);
  const key = houseKey(shown);
  if (key.length < 2) throw new ApiError(400, "invalid", "Give the house a name of at least two letters.");
  checkPass(pass, key);
  const row: HouseRow = { id: newId(), key, name: shown, secret: await seal(pass) };
  if (!(await store.createHouse(row))) {
    throw new ApiError(409, "taken", `There is already a house called ${shown}. If it's yours, sign in instead. If not, add something to the name.`);
  }
  const session = { houseId: row.id, profileId: null };
  return { cookie: await signIn(session), house: { id: row.id, name: row.name }, info: await describe(row, session) };
}

export async function enterHouse(ip: string, name: string, pass: string): Promise<{ cookie: Cookie; house: { id: string; name: string }; info: HouseInfo }> {
  const store = getStore();
  const key = houseKey(name);
  await limit(store, `enter:${ipKey(ip)}`, 12, 600, "tries");
  // Only wrong tries count against the house itself, and it takes many addresses to use them up,
  // so that nobody can keep a family out by typing nonsense.
  if (!rateLimitsDisabled() && (await store.rateSpent(`wrong:${key}`, WRONG_PASSES))) throw new ApiError(429, "rate_limited", "Too many tries. Give it ten minutes and try again.");
  const row = key ? await store.findHouse({ key }) : null;
  // The same work and the same answer whether the house or the passphrase is wrong.
  const right = await opens(pass, row?.secret ?? DUMMY);
  if (!row || !right) {
    await store.rateLimit(`wrong:${key}`, WRONG_PASSES, 600);
    throw new ApiError(403, "wrong", "That house name and passphrase don't go together.");
  }
  const session = { houseId: row.id, profileId: null };
  return { cookie: await signIn(session), house: { id: row.id, name: row.name }, info: await describe(row, session) };
}

const WRONG_PASSES = 150;
const DUMMY = `${Buffer.alloc(16).toString("base64url")}.${Buffer.alloc(32).toString("base64url")}`;

/** A new passphrase, which signs out every other device. Phones just tap their face again next time. */
export async function changePass(token: string | null, pass: string): Promise<HouseInfo> {
  const session = await keeperOf(token);
  checkPass(pass, session.house.key);
  await getStore().changeSecret(session.houseId, await seal(pass), hashToken(token!));
  return describe(session.house, session);
}

/** Deletes the house with everybody in it. Takes the passphrase once more, because nothing brings it back. */
export async function eraseHouse(ip: string, token: string | null, pass: string): Promise<Cookie> {
  const store = getStore();
  const session = await keeperOf(token);
  await limit(store, `enter:${ipKey(ip)}`, 12, 600, "tries");
  if (!(await opens(pass, session.house.secret))) throw new ApiError(403, "wrong", "That isn't the passphrase.");
  await store.dropHouse(session.houseId);
  return { token: null };
}

async function keeperOf(token: string | null): Promise<SessionRow & { house: HouseRow }> {
  const session = await sessionOf(token);
  if (!session) throw new ApiError(403, "signed_out", "Sign in to your house first.");
  if (session.profileId !== null) throw new ApiError(403, "forbidden", "Sign in with the passphrase to do that.");
  return session;
}

export async function leaveHouse(token: string | null): Promise<Cookie> {
  if (token) await getStore().dropSession(hashToken(token));
  return { token: null };
}

/* ------------------------------------------------------------------ */
/* Who lives here                                                      */
/* ------------------------------------------------------------------ */

function namesake(people: readonly Profile[], name: string, except?: string): Profile | undefined {
  return people.find((p) => p.id !== except && p.name.toLowerCase() === name.toLowerCase());
}

/** The tidied name, if somebody by that name can still move in. */
async function roomToMoveIn(houseId: string, rawName: string): Promise<string> {
  const name = cleanName(rawName);
  if (!name) throw new ApiError(400, "invalid", "Type a name first.");
  const people = await getStore().listProfiles(houseId);
  if (people.length >= MAX_PROFILES) throw new ApiError(400, "full", `A house holds ${MAX_PROFILES} people.`);
  if (namesake(people, name)) throw new ApiError(409, "taken", `There is already a ${name} here. If that's you, tap your face. If not, add a letter.`);
  return name;
}

async function addProfile(houseId: string, rawName: string, avatar: number): Promise<Profile> {
  const profile: ProfileRow = { id: newId(), name: await roomToMoveIn(houseId, rawName), avatar };
  await getStore().saveProfile(houseId, profile);
  return profile;
}

export async function changePeople(
  token: string | null,
  ask: { do: "add"; name: string; avatar: number } | { do: "edit"; id: string; name: string; avatar: number } | { do: "remove"; id: string },
): Promise<HouseInfo> {
  const session = await sessionOf(token);
  if (!session) throw new ApiError(403, "signed_out", "Sign in to your house first.");
  const store = getStore();
  const keeper = session.profileId === null;
  // A phone may change its own person; the rest takes the passphrase.
  if (!keeper && !(ask.do === "edit" && ask.id === session.profileId)) throw new ApiError(403, "forbidden", "Do that where the house is signed in, on the TV.");
  if (ask.do === "add") await addProfile(session.houseId, ask.name, ask.avatar);
  else {
    const people = await store.listProfiles(session.houseId);
    if (!people.some((p) => p.id === ask.id)) throw new ApiError(404, "not_found", "They aren't in this house.");
    if (ask.do === "remove") await store.removeProfile(session.houseId, ask.id);
    else {
      const name = cleanName(ask.name);
      if (!name) throw new ApiError(400, "invalid", "Type a name first.");
      if (namesake(people, name, ask.id)) throw new ApiError(409, "taken", `There is already a ${name} here.`);
      await store.saveProfile(session.houseId, { id: ask.id, name, avatar: ask.avatar });
    }
  }
  return describe(session.house, session);
}

export async function houseRecords(token: string | null): Promise<(HouseRecords & { house: string; people: Profile[] }) | null> {
  const session = await sessionOf(token);
  if (!session) return null;
  const store = getStore();
  const [records, people] = await Promise.all([store.records(session.houseId), store.listProfiles(session.houseId)]);
  return { ...records, house: session.house.name, people };
}

/* ------------------------------------------------------------------ */
/* Houses and rooms                                                    */
/* ------------------------------------------------------------------ */

/** The faces on a room's join screen. Null when the TV isn't signed in. */
export async function facesFor(code: string, ip: string, token: string | null): Promise<{ house: string; people: (Profile & { here: boolean })[]; me: string | null } | null> {
  const found = await houseOf(code, ip);
  if (!found) throw new ApiError(404, "not_found", "This game has ended or the code is wrong.");
  if (!found.house) return null;
  const [people, session] = await Promise.all([getStore().listProfiles(found.house.id), sessionOf(token)]);
  return {
    house: found.house.name,
    people: people.map((p) => ({ ...p, here: found.here.includes(p.id) })),
    me: session?.houseId === found.house.id ? session.profileId : null,
  };
}

/** Joining a room, with or without saying who you are in its house. */
export async function joinAs(
  code: string,
  ip: string,
  token: string | null,
  ask: { name: string; avatar?: number; profile?: string; takeOver?: boolean; keep?: boolean; attempt?: string },
): Promise<{ joined: Awaited<ReturnType<typeof joinRoom>>; cookie: Cookie | null }> {
  const found = ask.profile || ask.keep ? await houseOf(code, ip, ask.attempt) : null;
  const house = found?.house ?? null;
  if (!house) return { joined: await joinRoom(code, ask.name, ip, { avatar: ask.avatar, attempt: ask.attempt }), cookie: null };

  if (ask.profile) {
    const person = (await getStore().listProfiles(house.id)).find((p) => p.id === ask.profile);
    if (!person) throw new ApiError(404, "not_found", "They aren't in this house any more. Type your name instead.");
    const joined = await joinRoom(code, person.name, ip, { avatar: person.avatar, profileId: person.id, takeOver: ask.takeOver, attempt: ask.attempt });
    return { joined, cookie: await stamp(token, house.id, person.id) };
  }

  // The first try worked and only its answer got lost. They live here by now.
  if (found?.added) {
    const joined = await joinRoom(code, ask.name, ip, { attempt: ask.attempt });
    return { joined, cookie: await stamp(token, house.id, found.added) };
  }

  // Better to hear "that name is taken" now than once they sit in the room under it.
  await roomToMoveIn(house.id, ask.name);
  const joined = await joinRoom(code, ask.name, ip, { avatar: ask.avatar, attempt: ask.attempt });
  // They're in. If moving in goes wrong after all, they play as a guest and can keep their wins later.
  try {
    const { person, screen } = await moveIn(code, joined.token, house.id, joined.room.people.find((p) => p.id === joined.playerId)!);
    return { joined: { ...joined, ...screen }, cookie: await stamp(token, house.id, person.id) };
  } catch (err) {
    if (!(err instanceof ApiError)) console.error("[house] could not add somebody:", err);
    return { joined, cookie: null };
  }
}

/**
 * The sign-in a phone gets for saying who it is, or null to leave the browser
 * as it is. Whoever typed a passphrase stays signed in where they typed it: on
 * the TV somebody is trying a phone's page on, or at home while at a friend's.
 */
async function stamp(token: string | null, houseId: string, profileId: string): Promise<Cookie | null> {
  const session = await sessionOf(token);
  if (session && (session.profileId === null || (session.houseId === houseId && session.profileId === profileId))) return null;
  return signIn({ houseId, profileId });
}

/** Somebody in the room becomes one of the house, with what they have won tonight. */
async function moveIn(code: string, roomToken: string | null, houseId: string, who: { name: string; avatar: number }) {
  // Enough for any party, and it stops one guest from filling the house with nonsense.
  await limit(getStore(), `movein:${code}`, 16, 43_200, "new people for one night");
  const person = await addProfile(houseId, who.name, who.avatar);
  const { claim, room, view, version } = await keepMember(code, roomToken, person.id);
  await saveNight(code);
  await getStore().claimResults(houseId, claim.night, claim.name, person.id);
  return { person, screen: { room, view, version } };
}

/** "Keep my wins": a guest becomes one of the house. */
export async function keepMe(code: string, ip: string, roomToken: string | null, token: string | null): Promise<{ cookie: Cookie | null }> {
  const who = await whoIsIn(code, roomToken, ip);
  if (!who || who.actor.kind !== "player") throw new ApiError(403, "forbidden", "You're not in this room. Join again with the code.");
  if (!who.houseId) throw new ApiError(409, "no_house", "Nobody is signed in on the TV, so there's nowhere to keep them.");
  const id = who.profileId ?? (await moveIn(code, roomToken, who.houseId, who)).person.id;
  return { cookie: await stamp(token, who.houseId, id) };
}

export { moveHouse };
