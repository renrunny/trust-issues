/**
 * One whole game from the shelf in real browsers: a TV and a few phones, each
 * with a browser of its own, from the front page to the final scores and back.
 * With --pocket there is no TV, and the phones play alone.
 *
 *   npm run build && npx tsx e2e/table.ts --game hang-on
 *
 * The phones tap whatever they are offered, at random and at a human pace, so
 * this says nothing about how good a game is. It says that a game runs from
 * start to finish, that nothing crashes, and that a phone or TV that is
 * reloaded halfway finds its way back.
 *
 * Options
 *   --game     which game (required); drafts work too
 *   --players  how many phones (default 4)
 *   --options  the game's options as JSON, for a shorter match
 *   --minutes  give up after this long (default 15)
 *   --base     a running server to test (default: start one from the build)
 *   --shots    folder for a picture of every screen each few seconds
 *   --size     the TV's size (default 1280x720)
 *   --pocket   phones alone, without a TV
 *   --old      take away what the Safari of an old iPhone lacks (see old.ts)
 */

import { mkdirSync } from "node:fs";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright";
import { args, Client, startServer, freePort } from "./lib";
import { makeOld } from "./old";

const NAMES = ["Ana", "Bo", "Cy", "Dee", "Eli", "Flo", "Gus", "Hal", "Ida", "Jo", "Kit", "Lou"];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let failed = 0;
function check(name: string, ok: boolean, note = ""): void {
  if (!ok) failed++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${note ? `  (${note})` : ""}`);
}

const trouble = new Set<string>();
async function open(browser: Browser, label: string, options: BrowserContextOptions): Promise<Page> {
  const ctx = await browser.newContext(options);
  if ("old" in args()) await makeOld(ctx);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => trouble.add(`${label} crashed: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) trouble.add(`${label} logged: ${m.text().slice(0, 300)}`);
  });
  page.on("response", (res) => {
    if (res.url().includes("/api/") && res.status() >= 500) trouble.add(`${label}: ${new URL(res.url()).pathname} answered ${res.status()}`);
  });
  return page;
}

const stage = (page: Page, id: "tv" | "phone", name: string) => page.locator(`[data-testid="${id}"][data-stage="${name}"]`).first().waitFor({ timeout: 60_000 });
/** Any screen will do: the TV, or without one a phone. */
const over = (page: Page) => page.locator('[data-testid="tv"][data-over], [data-testid="phone"][data-over]').count();

/** Where a finger would land on something: the part of it that can be seen. Cards in the back row are half covered. */
function inSight(el: Element): { x: number; y: number } | undefined {
  const r = el.getBoundingClientRect();
  for (const y of [0.5, 0.15, 0.85, 0.3, 0.7])
    for (const x of [0.5, 0.2, 0.8]) {
      const top = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
      if (top && el.contains(top)) return { x: r.width * x, y: r.height * y };
    }
  return undefined;
}

/** Taps like a person who hasn't read the rules, until told to stop. Returns how many taps landed. */
async function thumbs(page: Page, going: () => boolean, patience: number): Promise<number> {
  let landed = 0;
  let last = "";
  let same = 0;
  /** What was tapped last, and what only opens a page of help. Nobody reads that more than once or twice. */
  let tapped: string | null = null;
  const help = new Set<string | null>();
  while (going()) {
    const before = landed;
    try {
      const area = page.locator(".game-area").first();
      const text = await area.innerText({ timeout: 1500 }).catch(() => "");
      same = text === last ? same + 1 : 0;
      last = text;
      // A sheet over the table ("What did I miss?", which card beats which) is read and closed again.
      const back = page.locator(".sheet > button.btn").last();
      if (await back.count()) {
        if (tapped) help.add(tapped);
        await back.click({ timeout: patience });
      }
      // What only looks out for a moment is hit where it is right now, without waiting for it to hold still. A game marks it with data-poke.
      else if (Math.random() < 0.6 && (await area.locator("[data-poke]:visible").count())) {
        const box = await area.locator("[data-poke]:visible").first().boundingBox({ timeout: 300 });
        if (box) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2).then(() => landed++);
      }
      // Nothing happens for a while: now and then somebody tries again.
      else if (same < 4 || Math.random() < 0.3) {
        // Half the time the big gold button, if there is one to press: whoever has picked something means to play it.
        // A game that paints its own says which one it is with data-go.
        const gold = area.locator('.btn-gold[data-testid]:not([disabled]), [data-go]:not([disabled]):not([aria-disabled="true"])');
        const sure = Math.random() < 0.5 && (await gold.count()) > 0;
        const buttons = sure ? gold : area.locator('[data-testid]:not([disabled]):not([aria-disabled="true"]):not([data-testid="cover"]), button[data-can]');
        const n = await buttons.count();
        // Some buttons are meant to be held, so now and then a thumb stays down.
        if (n) {
          const button = buttons.nth(Math.floor(Math.random() * n));
          tapped = await button.getAttribute("data-testid", { timeout: patience });
          if (help.has(tapped) && Math.random() < 0.95) {
            await sleep(200);
            continue;
          }
          const position = await button.evaluate(inSight, undefined, { timeout: patience });
          await button.click({ timeout: patience, delay: Math.random() < 0.2 ? 1200 : 40, position }).then(() => landed++);
        }
      }
    } catch {
      // The screen changed under the thumb. Look again next time round.
    }
    // Whoever has just picked something goes on with it. The others look up now and then.
    await sleep(landed > before ? 250 : 900 + Math.random() * 1200);
  }
  return landed;
}

async function main() {
  const a = args();
  if (!a.game) throw new Error("Which game? For example --game hang-on");
  const players = Number(a.players ?? 4);
  const pocket = "pocket" in a;
  const [width, height] = (a.size ?? "1280x720").split("x").map(Number);
  if (a.shots) mkdirSync(a.shots, { recursive: true });
  const server = a.base ? { base: a.base.replace(/\/+$/, ""), stop: () => {} } : await startServer(await freePort());
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const api = new Client(server.base);
  try {
    console.log(`\n${a.game}, ${players} phones${pocket ? ", no TV" : ""}`);
    let tv: Page | null = null;
    let made: { code: string; hostToken: string };
    if (pocket) made = await api.createRoom(null, true);
    else {
      tv = await open(browser, "TV", { viewport: { width, height } });
      await tv.goto(server.base, { waitUntil: "networkidle" });
      await tv.getByTestId("host-create").click();
      await tv.waitForURL(/\/host\/[A-Z]{4}/, { timeout: 60_000 });
      const code = new URL(tv.url()).pathname.split("/").pop()!;
      await stage(tv, "tv", "shelf");
      made = { code, hostToken: (await tv.evaluate((c) => localStorage.getItem(`ti:host:${c}`), code)) ?? "" };
    }
    const { code } = made;
    const host = { who: "host", token: made.hostToken };

    const phones: Page[] = [];
    for (let i = 0; i < players; i++) {
      const page = await open(browser, `${NAMES[i]}'s phone`, { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await page.goto(`${server.base}/play/${code}`, { waitUntil: "networkidle" });
      await page.getByTestId("name-input").fill(NAMES[i]);
      await page.getByTestId("join-submit").click();
      await page.waitForFunction(() => !!document.querySelector('[data-testid="phone"]')?.getAttribute("data-me"), undefined, { timeout: 60_000 });
      phones.push(page);
    }
    check("everybody joined with a phone of their own", (await api.room(code, host)).people.length === players);

    // From the shelf where it is on it; a draft is asked for directly.
    const box = phones[0].getByTestId(`box-${a.game}`);
    if (await box.count()) {
      await box.click();
      await phones[0].getByTestId("open-box").click();
      check("the game is on the shelf, and its box opens from a phone", true);
    } else await api.hub(code, host, { do: "open", game: a.game });
    for (const p of phones) await stage(p, "phone", "box");
    for (const [key, value] of Object.entries(JSON.parse(a.options ?? "{}") as Record<string, string | number | boolean>)) await api.hub(code, host, { do: "option", key, value });
    await phones[0].getByTestId("phone-start").click({ timeout: 60_000 });
    // A game about your neighbour first asks who sits where.
    const save = phones[0].getByTestId("row-save");
    if (pocket && (await save.waitFor({ timeout: 2000 }).then(() => true, () => false))) {
      for (const p of (await api.room(code, host)).people) await phones[0].getByTestId(`row-${p.id}`).click();
      await save.click();
      await save.waitFor({ state: "detached" });
      check("Start asks who sits where, and everybody can be tapped in", true);
      await phones[0].getByTestId("phone-start").click();
    }
    if (tv) await stage(tv, "tv", "table");
    for (const p of phones) await stage(p, "phone", "table");
    /** Where to see that the game is over. */
    const eye = tv ?? phones[0];

    const began = Date.now();
    const limit = Number(a.minutes ?? 15) * 60_000;
    let going = true;
    // Many phones on one machine are slow to hold still, and a tap that gives up too soon looks like a game nobody plays.
    const all = phones.map((p) => thumbs(p, () => going, players > 5 ? 4000 : 1500));
    const reloads = [
      { at: 25_000, who: phones[phones.length - 1], id: "phone" as const, name: "a phone that is reloaded is straight back in the game" },
      tv
        ? { at: 50_000, who: tv, id: "tv" as const, name: "a TV that is reloaded is straight back in the game" }
        : { at: 50_000, who: phones[0], id: "phone" as const, name: "and so is the phone of whoever is in charge" },
    ];
    let shot = 0;
    while (!(await over(eye)) && Date.now() - began < limit) {
      const due = reloads[0];
      if (due && Date.now() - began > due.at) {
        reloads.shift();
        await due.who.reload({ waitUntil: "domcontentloaded" });
        await stage(due.who, due.id, "table");
        check(due.name, true);
      }
      if (a.shots && Date.now() - began > shot * 5000) {
        const at = String(Math.round((Date.now() - began) / 1000)).padStart(4, "0");
        shot++;
        await tv?.screenshot({ path: `${a.shots}/tv-${at}.png` });
        await phones[shot % players].screenshot({ path: `${a.shots}/phone-${at}.png` });
      }
      await sleep(500);
    }
    going = false;
    const taps = await Promise.all(all);
    const seconds = Math.round((Date.now() - began) / 1000);
    check("the game was played to the end", (await over(eye)) > 0, `${seconds} s`);
    check("every phone could tap", taps.every((n) => n > 0), taps.join(", "));
    for (const p of phones) await p.getByTestId("over").first().waitFor({ timeout: 60_000 });
    check("every phone shows the result", true);
    await sleep(3000);
    if (a.shots) {
      await tv?.screenshot({ path: `${a.shots}/tv-over.png` });
      await phones[0].screenshot({ path: `${a.shots}/phone-over.png` });
    }
    const night = (await api.room(code, host)).night;
    check("it counts for the night", night.length === 1, night[0] ? JSON.stringify(night[0]).slice(0, 160) : "");
    await phones[0].getByTestId("phone-shelf").first().click();
    if (tv) await stage(tv, "tv", "shelf");
    else await stage(phones[0], "phone", "shelf");
    check("and everybody is back at the shelf", (await api.room(code, host)).people.length === players);
    check("no page crashed, logged an error, or got a server error", trouble.size === 0, [...trouble].join(" | ").slice(0, 900));
  } finally {
    await browser.close();
    server.stop();
  }
  console.log(failed ? `\n${failed} failed` : "\nAll good");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  if (trouble.size) console.error([...trouble].join("\n"));
  process.exit(1);
});
