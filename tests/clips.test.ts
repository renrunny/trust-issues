import { beforeEach, describe, expect, it } from "vitest";
import { cleanJpeg, findClip, saveClip } from "@/server/clips";
import { createRoom, joinRoom } from "@/server/rooms";
import { MemoryStore } from "@/server/store/memory";

const clock = { now: 1_700_000_000_000 };
beforeEach(() => {
  (globalThis as unknown as { __tiStore?: unknown }).__tiStore = new MemoryStore(() => clock.now);
});

const segment = (marker: number, body: number[] | Buffer) => {
  const b = Buffer.from(body);
  return Buffer.concat([Buffer.from([0xff, marker, (b.length + 2) >> 8, (b.length + 2) & 255]), b]);
};
/** The outline of a JPEG: a header, a note with a secret in it, the size, and a scan. */
const jpeg = (w = 640, h = 480) =>
  Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    segment(0xe0, Buffer.from("JFIF\0")),
    segment(0xe1, Buffer.from("Exif: 12 Our Street")),
    segment(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 34, 0, 2, 17, 1, 3, 17, 1]),
    segment(0xda, [3, 1, 0, 2, 17, 3, 17, 0, 63, 0]),
    Buffer.alloc(200, 7),
    Buffer.from([0xff, 0xd9]),
  ]);

describe("pictures", () => {
  it("only lets a seated phone add one, and gives it back to the room it belongs to", async () => {
    const { code, hostToken } = await createRoom("10.0.0.1");
    const other = await createRoom("10.0.0.2");
    const mom = await joinRoom(code, "Mom", "10.0.0.1");
    const id = await saveClip(code, mom.token, jpeg());
    expect(id).toMatch(/^[a-z0-9]{24}$/);
    expect((await findClip(code, id))!.length).toBeGreaterThan(200);
    expect(await findClip(other.code, id)).toBeNull();
    for (const token of [null, hostToken, other.hostToken, "nobody-nobody-nobody"]) {
      await expect(saveClip(code, token, jpeg())).rejects.toMatchObject({ status: 403 });
    }
  });

  it("forgets them after two hours", async () => {
    const { code } = await createRoom("10.0.0.1");
    const mom = await joinRoom(code, "Mom", "10.0.0.1");
    const id = await saveClip(code, mom.token, jpeg());
    clock.now += 2 * 60 * 60 * 1000 + 1;
    expect(await findClip(code, id)).toBeNull();
  });

  it("never opens anything but a picture", async () => {
    const { code } = await createRoom("10.0.0.1");
    expect(await findClip(code, "../../x")).toBeNull();
    expect(await findClip(code, "")).toBeNull();
  });

  it("takes out what a phone writes into its photos", () => {
    const clean = cleanJpeg(jpeg())!;
    expect(jpeg().includes("Our Street")).toBe(true);
    expect(clean.includes("Our Street")).toBe(false);
    expect(clean.includes("JFIF")).toBe(true);
  });

  it("refuses what isn't a JPEG, or is a giant one", () => {
    expect(cleanJpeg(Buffer.from("<svg onload=alert(1)>".repeat(20)))).toBeNull();
    expect(cleanJpeg(jpeg(5000, 5000))).toBeNull();
    expect(cleanJpeg(jpeg().subarray(0, 40))).toBeNull();
    expect(cleanJpeg(Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(300, 0xff)]))).toBeNull();
  });
});
