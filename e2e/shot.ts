/**
 * Screenshot any moment of the game, on the TV and on phones.
 *
 * Bots play a fresh room up to the moment you name, then a real browser opens
 * the TV page and the phone pages and takes pictures.
 *
 *   npm run dev                                   (in another terminal)
 *   npx tsx e2e/shot.ts --until play:fib:pick --out /tmp/shots/fib-pick
 *
 * Options
 *   --base      server address                      (default http://localhost:3000)
 *   --until     the moment to stop at, see `target` in e2e/lib.ts   (default lobby)
 *   --players   how many bots                       (default 5)
 *   --answered  how many bots have already answered the open step   (default 0)
 *   --phone     which seats to photograph: "0", "0,2", "rat" or "none"   (default 0)
 *   --tv        "false" to skip the TV picture
 *   --out       path prefix for the files           (default ./shots/shot)
 *   --length    short | full | long                 (default full)
 *   --no-prophecy   skip the prophecy step
 *   --styles    only these games, e.g. "doors,sort"   (default all)
 *   --settings  any other settings as JSON, e.g. '{"ages":"kids","streak":3}'
 *   --auto      let the show run itself (otherwise it waits, which keeps pictures steady)
 *   --calm      take the pictures with reduced motion
 *   --cast      first character to hand out, e.g. 16   (default 0)
 *   --wait      ms to let entrances finish          (default 1500)
 *   --tries     new rooms to try if the moment doesn't come up (default 12)
 *
 * Set CHROME_PATH to use an installed Chrome instead of Playwright's download.
 */

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { chromium } from "playwright";
import { answer, args, Client, drive, hostOf, sessionOf, setupRoom, target, Unreached, type Room } from "./lib";
import type { ClientView, RoundKind, Settings } from "../src/game/types";

async function main() {
  const a = args();
  const base = a.base ?? "http://localhost:3000";
  const spec = a.until ?? "lobby";
  const players = Number(a.players ?? 5);
  const answered = Number(a.answered ?? 0);
  const out = a.out ?? "./shots/shot";
  const wait = Number(a.wait ?? 1500);
  let phones = a.phone === "none" || a.phone === "rat" ? [] : (a.phone ?? "0").split(",").map(Number);
  const client = new Client(base);

  let room: Room | null = null;
  let view: ClientView | null = null;
  const tries = Number(a.tries ?? 12);
  for (let i = 0; i < tries && !view; i++) {
    room = await setupRoom(client, players, {
      length: a.length === "short" || a.length === "long" ? a.length : "full",
      prophecy: a["no-prophecy"] ? false : true,
      auto: a.auto === "true",
      ...(a.styles ? { styles: a.styles.split(",") as RoundKind[] } : {}),
      ...(a.settings ? (JSON.parse(a.settings) as Partial<Settings>) : {}),
    });
    const first = Number(a.cast ?? 0);
    if (first) for (const [k, seat] of room.seats.entries()) await client.act(room.code, sessionOf(seat), { type: "avatar", index: first + k });
    try {
      view = await drive(client, room, target(spec));
    } catch (err) {
      if (!(err instanceof Unreached)) throw err;
    }
  }
  // A burning fuse won't wait for the photographer.
  if (room && view?.fuse) await client.act(room.code, hostOf(room), { type: "pause", seq: view.seq });
  if (!room || !view) throw new Error(`"${spec}" never came up in ${tries} games`);

  if (a.phone === "rat") {
    // Photograph whichever phone is secretly the Rat this round.
    const views = await Promise.all(room.seats.map((s) => client.view(room!.code, { who: s.id, token: s.token })));
    const idx = views.findIndex((v) => v.round?.kind === "fib" && v.round.my?.rat);
    if (idx < 0) throw new Error("no Rat in this round; aim --until at a round with one, e.g. play:fib:ratVote");
    phones = [idx];
  }

  if (answered > 0) {
    // The photographed phones stay unanswered, so their input screens are visible.
    const others = room.seats.filter((_, i) => !phones.includes(i)).slice(0, answered);
    await answer(client, room, others);
  }

  mkdirSync(dirname(out), { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
  const files: string[] = [];
  const motion = a.calm ? "reduced" : "full";
  try {
    if (a.tv !== "false") {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await ctx.addInitScript(
        ([code, token, m]) => {
          localStorage.setItem(`ti:host:${code}`, token);
          localStorage.setItem("ti:motion", m);
          localStorage.setItem("ti:mute", "1");
        },
        [room.code, room.hostToken, motion],
      );
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.error("[tv pageerror]", e.message));
      page.on("console", (m) => m.type() === "error" && console.error("[tv console]", m.text()));
      await page.goto(`${base}/host/${room.code}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(wait);
      const file = `${out}-tv.jpg`;
      await page.screenshot({ path: file, type: "jpeg", quality: 72 });
      files.push(file);
      await ctx.close();
    }
    for (const i of phones) {
      const seat = room.seats[i];
      if (!seat) continue;
      const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await ctx.addInitScript(
        ([code, json, m]) => {
          localStorage.setItem(`ti:seat:${code}`, json);
          localStorage.setItem("ti:motion", m);
        },
        [room.code, JSON.stringify(seat), motion],
      );
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.error(`[phone${i} pageerror]`, e.message));
      page.on("console", (m) => m.type() === "error" && console.error(`[phone${i} console]`, m.text()));
      await page.goto(`${base}/play/${room.code}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(wait);
      const file = `${out}-phone${i}.jpg`;
      await page.screenshot({ path: file, type: "jpeg", quality: 72, fullPage: a.full === "true" });
      files.push(file);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  console.log(JSON.stringify({ code: room.code, stage: view.stage, seq: view.seq, round: view.round ? `${view.round.kind}:${view.round.step}` : null, files }, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
