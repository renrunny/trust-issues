import "server-only";
import { randomBytes } from "node:crypto";
import { ApiError, limit, whoIsIn } from "./rooms";
import { getStore } from "./store";
import type { SavedRoom } from "./store/types";

/**
 * Pictures taken during a game (C Is for Sofa). They hang off a room: one row
 * per picture beside the room's own, under "BCDF/clip/<id>", so they need no
 * table of their own, expire like rooms do and never travel in the room state,
 * which only holds the id.
 *
 * Only a seated phone can add one. Whoever has the id can look at it: ids are
 * 120 random bits and are only ever sent to the screens of that room, which is
 * what lets a plain <img> show one.
 */

/** A 640-pixel photo at the quality phones send is 40 to 80 KB. */
export const MAX_CLIP_BYTES = 200_000;
const MAX_SIDE = 1600;
/** Long enough for any game. After this it can't be opened any more; the nightly clean-up deletes it. */
const CLIP_TTL_SECONDS = 2 * 60 * 60;

export const CLIP_ID = /^[a-z0-9]{24}$/;

const rowOf = (code: string, id: string) => `${code}/clip/${id}`;

function newClipId(): string {
  const abc = "abcdefghijklmnopqrstuvwxyz234567";
  return Array.from(randomBytes(24), (b) => abc[b & 31]).join("");
}

/**
 * Checks that these bytes are a JPEG of a sensible size and returns it without
 * its notes: phones write the place and time of a photo into them.
 */
export function cleanJpeg(bytes: Buffer): Buffer | null {
  if (bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const kept: Buffer[] = [bytes.subarray(0, 2)];
  let sized = false;
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    const end = at + 2 + bytes.readUInt16BE(at + 2);
    if (end > bytes.length || end < at + 4) return null;
    // Start of frame: the size of the picture.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      const [h, w] = [bytes.readUInt16BE(at + 5), bytes.readUInt16BE(at + 7)];
      if (!h || !w || h > MAX_SIDE || w > MAX_SIDE) return null;
      sized = true;
    }
    // Start of scan: the picture itself, up to the end.
    if (marker === 0xda) return sized ? Buffer.concat([...kept, bytes.subarray(at)]) : null;
    const note = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!note) kept.push(bytes.subarray(at, end));
    at = end;
  }
  return null;
}

export async function saveClip(code: string, token: string | null, bytes: Buffer): Promise<string> {
  const who = await whoIsIn(code, token);
  if (who?.actor.kind !== "player") throw new ApiError(403, "not_seated", "Only phones in the game can send pictures.");
  const jpeg = cleanJpeg(bytes);
  if (!jpeg) throw new ApiError(400, "invalid", "That picture didn't work. Try another.");
  const store = getStore();
  await limit(store, `clip:${code}:${who.actor.id}`, 150, 3600, "pictures");
  const id = newClipId();
  // The row's shape is ours, not a room's. Nothing reads it but findClip.
  const saved = await store.create(rowOf(code, id), { clip: jpeg.toString("base64"), by: who.actor.id } as unknown as SavedRoom, CLIP_TTL_SECONDS);
  if (!saved) throw new ApiError(503, "busy", "That picture got lost. Try again.");
  return id;
}

export async function findClip(code: string, id: string): Promise<Buffer | null> {
  if (!CLIP_ID.test(id)) return null;
  const row = await getStore().fetch(rowOf(code, id));
  const clip = (row?.state as unknown as { clip?: unknown } | undefined)?.clip;
  return typeof clip === "string" ? Buffer.from(clip, "base64") : null;
}
