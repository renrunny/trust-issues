"use client";

import { readRaw } from "@/client/storage";

/** Where a picture of this room can be seen: goes straight into an <img src>. */
export const clipUrl = (code: string, id: string): string => `/api/rooms/${code}/clips/${id}`;

/**
 * Makes a picture small enough to send, from the camera's <video> or from a
 * file. Drawing it again also leaves behind what a phone writes into its
 * photos, such as the place.
 */
export async function shrinkPhoto(from: HTMLVideoElement | Blob, side = 640): Promise<Blob | null> {
  try {
    const source = from instanceof Blob ? await createImageBitmap(from) : from;
    const [w, h] = source instanceof HTMLVideoElement ? [source.videoWidth, source.videoHeight] : [source.width, source.height];
    if (!w || !h) return null;
    const scale = Math.min(1, side / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
    return await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.6));
  } catch {
    return null;
  }
}

/** Sends a shrunken photo from this phone. Gives its id, or null if it didn't arrive. */
export async function uploadClip(code: string, photo: Blob): Promise<string | null> {
  // The same seat the play page uses, `?seat=2` included.
  const ns = new URLSearchParams(window.location.search).get("seat") ?? "";
  const seat = JSON.parse(readRaw(`ti:seat:${code}${ns ? `:${ns}` : ""}`) ?? "null") as { id: string; token: string } | null;
  if (!seat) return null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`/api/rooms/${code}/clips`, {
        method: "POST",
        body: photo,
        headers: { "Content-Type": "image/jpeg", "x-ti-token": seat.token, "x-ti-who": seat.id },
        signal: AbortSignal.timeout(12_000),
      });
      if (res.ok) return ((await res.json()) as { id: string }).id;
      if (res.status < 500) return null;
    } catch {
      // The network hiccuped: try again.
    }
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  return null;
}
