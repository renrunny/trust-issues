/**
 * End-to-end test: real browsers playing real games.
 *
 * A TV page and several phone pages are opened in Chrome and driven the way
 * people would drive them: tapping buttons, typing lies, pressing Space on the
 * laptop. Extra seats are filled by bots over the API where a scenario needs a
 * crowd.
 *
 *   npm run build && npm run e2e
 *
 * By default the test starts its own copy of the production build on a spare
 * port, with rooms kept in memory. Pass --base to test a server that is
 * already running instead. Set CHROME_PATH to use an installed Chrome.
 *
 * Options
 *   --base     a running server to test (default: start one)
 *   --only     run a single scenario: night | bar | house | clumsy | hands | family | auto | chosen | silent | full | wrong
 *   --shots    folder for screenshots taken along the way (default: none)
 *   --headed   show the browser windows
 *   --old      take away what the Safari of an old iPhone lacks (see old.ts)
 */

import { mkdirSync } from "node:fs";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import type { ClientView } from "../src/game/types";
import { glass } from "./glass";
import { makeOld } from "./old";
import { args, Client, drive, freePort, hostOf, setupRoom, startServer, type Room } from "./lib";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */
/* Reporting                                                           */
/* ------------------------------------------------------------------ */

const results: { scenario: string; name: string; ok: boolean; note: string }[] = [];
let scenario = "";
function check(name: string, ok: boolean, note = ""): void {
  results.push({ scenario, name, ok, note });
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${note ? `  (${note})` : ""}`);
}

/** Anything a page logs as an error, any crash, any server error. */
const trouble: string[] = [];
/**
 * "Slow down" answers from the server, by scenario. Bots and held-down keys
 * can earn a few; screens played at a human pace should never see one.
 */
const throttled = new Map<string, number>();

interface Recorded {
  label: string;
  view: ClientView;
}
/** Every room view any screen received, for the secrecy check. */
const received: Recorded[] = [];

function watch(page: Page, label: string): void {
  page.on("pageerror", (e) => trouble.push(`[${label}] crashed: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    // Failed requests are judged by their status below, not by Chrome's log line.
    if (text.startsWith("Failed to load resource")) return;
    trouble.push(`[${label}] console error: ${text}`);
  });
  page.on("response", (res) => {
    const url = res.url();
    if (!url.includes("/api/")) return;
    const status = res.status();
    if (status >= 500) trouble.push(`[${label}] ${res.request().method()} ${new URL(url).pathname} answered ${status}`);
    if (status === 429) throttled.set(scenario, (throttled.get(scenario) ?? 0) + 1);
    if (status === 200 || status === 201) {
      void res
        .json()
        .then((body: { view?: ClientView }) => {
          if (body?.view) received.push({ label, view: body.view });
        })
        .catch(() => {});
    }
  });
}

/* ------------------------------------------------------------------ */
/* Screens                                                             */
/* ------------------------------------------------------------------ */

/** Every screen is an old iPhone, or a TV on an old Safari. */
const old = "old" in args();

interface Screen {
  label: string;
  ctx: BrowserContext;
  page: Page;
}

async function openTv(browser: Browser, label = "tv", calm = false, loud = false): Promise<Screen> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(
    ([motion, mute]) => {
      localStorage.setItem("ti:mute", mute);
      localStorage.setItem("ti:motion", motion);
    },
    [calm ? "reduced" : "full", loud ? "0" : "1"],
  );
  if (old) await makeOld(ctx);
  const page = await ctx.newPage();
  watch(page, label);
  return { label, ctx, page };
}

async function openPhone(browser: Browser, label: string): Promise<Screen> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  if (old) await makeOld(ctx);
  const page = await ctx.newPage();
  watch(page, label);
  return { label, ctx, page };
}

async function tvState(tv: Page): Promise<{ stage: string; seq: number; step: string }> {
  const el = tv.getByTestId("tv");
  await el.waitFor({ timeout: 15_000 });
  return el.evaluate((node) => {
    const d = (node as HTMLElement).dataset;
    return { stage: d.stage ?? "", seq: Number(d.seq ?? 0), step: d.step ?? "" };
  });
}

/**
 * True if any text in a view contains the answer as whole words. Punctuation is
 * ignored, so an id such as "fa-guinea-pig" counts as naming "guinea pig", while
 * a short answer such as "art" is not found inside "start". The question's own
 * prompt and category are public and are not searched.
 */
function mentions(value: unknown, answer: string): boolean {
  const words = (text: string) => ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
  const needle = words(answer);
  if (needle.trim() === "") return false;
  const walk = (v: unknown): boolean => {
    if (typeof v === "string") return words(v).includes(needle);
    if (Array.isArray(v)) return v.some(walk);
    if (v && typeof v === "object") return Object.entries(v).some(([key, x]) => key !== "prompt" && key !== "category" && walk(x));
    return false;
  };
  return walk(value);
}

async function phoneMe(page: Page): Promise<string> {
  return (await page.getByTestId("phone").getAttribute("data-me")) ?? "";
}

async function joinOnPhone(page: Page, base: string, code: string, name: string, via: "landing" | "link"): Promise<string> {
  if (via === "landing") {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByTestId("join-code").fill(code.toLowerCase());
    await page.getByTestId("join-go").click();
  } else {
    await page.goto(`${base}/play/${code}`, { waitUntil: "networkidle" });
  }
  await page.getByTestId("name-input").fill(name);
  await page.getByTestId("join-submit").click();
  await page.waitForFunction(() => !!document.querySelector('[data-testid="phone"]')?.getAttribute("data-me"), undefined, { timeout: 15_000 });
  return phoneMe(page);
}

let lieNo = 0;
const TAP_ONCE = ["prophecy-", "pick-", "heart-", "rat-", "trust-", "answer-", "dilemma-", "memo-", "face-", "guess-", "door-", "throw-", "seek-", "take-"];
/** Every kind of thing a phone was asked to do, so the test can tell which games it really played. */
const tapped = new Set<string>();

/** Does whatever this phone is being asked to do, the way a thumb would. Returns true if it tapped something. */
async function thumb(page: Page): Promise<boolean> {
  try {
    if (await page.getByTestId("locked").count()) return false;
    for (const [input, submit, text] of [
      ["lie-input", "lie-submit", "a likely story"],
      ["memo-input", "memo-submit", "my uncle"],
      ["joke-input", "joke-submit", "a joke, number"],
      ["pitch-input", "pitch-submit", "hardly used, number"],
    ]) {
      const box = page.getByTestId(input);
      if (!(await box.count())) continue;
      await box.fill(`${text} ${++lieNo}`);
      await page.getByTestId(submit).click({ timeout: 3000 });
      tapped.add(submit);
      return true;
    }
    if (await page.getByTestId("sort-item").count()) {
      // A quick thumb: a few cards per look.
      for (let i = 0; i < 4 && (await page.getByTestId("sort-item").count()); i++) {
        await page.getByTestId(`sort-${Math.round(Math.random())}`).click({ timeout: 3000 });
      }
      tapped.add("sort-");
      return true;
    }
    for (const [submit, prefixes] of [
      ["read-submit", ["own-", "guess-"]],
      ["hide-submit", ["hide-", "say-"]],
    ] as const) {
      if (!(await page.getByTestId(submit).count())) continue;
      for (const prefix of prefixes) {
        const options = page.locator(`[data-testid^="${prefix}"]:not([disabled]):not([data-testid$="-submit"])`);
        const n = await options.count();
        if (!n) return false;
        await options.nth(Math.floor(Math.random() * n)).click({ timeout: 3000 });
      }
      await page.getByTestId(submit).click({ timeout: 3000 });
      tapped.add(submit);
      return true;
    }
    for (const prefix of TAP_ONCE) {
      const options = page.locator(`[data-testid^="${prefix}"]:not([disabled])`);
      const n = await options.count();
      if (n) {
        await options.nth(Math.floor(Math.random() * n)).click({ timeout: 3000 });
        tapped.add(prefix);
        return true;
      }
    }
  } catch {
    // The screen changed under the thumb (the step ended). Look again next time round.
    return true;
  }
  return false;
}

/** Presses the TV's main button from the keyboard if it is ready. */
async function pressNext(tv: Page): Promise<boolean> {
  const next = tv.getByTestId("host-next");
  if ((await next.count()) && (await next.isEnabled().catch(() => false))) {
    await tv.keyboard.press("Space");
    return true;
  }
  return false;
}

async function shot(page: Page, dir: string | undefined, name: string): Promise<void> {
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.jpg`, type: "jpeg", quality: 70 });
}

/* ------------------------------------------------------------------ */
/* The hub: a night of several games                                   */
/* ------------------------------------------------------------------ */

const stageOf = (page: Page, id: "tv" | "phone", stage: string, more = "") => page.locator(`[data-testid="${id}"][data-stage="${stage}"]${more}`).first().waitFor({ timeout: 15_000 });

/** One room, three phones, several games: everybody joins once and stays. */
async function night(browser: Browser, base: string, shots?: string): Promise<void> {
  const api = new Client(base);
  const tv = await openTv(browser, "tv:night", true);
  await tv.page.goto(base, { waitUntil: "networkidle" });
  await tv.page.getByTestId("host-create").click();
  await tv.page.waitForURL(/\/host\/[A-Z]{4}/, { timeout: 15_000 });
  const code = new URL(tv.page.url()).pathname.split("/").pop()!;
  await stageOf(tv.page, "tv", "shelf");
  await sleep(400);
  if (await tv.page.getByTestId("ident").count()) await tv.page.keyboard.press("Space");
  const host = { who: "host", token: (await tv.page.evaluate((c) => localStorage.getItem(`ti:host:${c}`), code)) ?? "" };

  const phones: Screen[] = [];
  const ids: string[] = [];
  for (const [i, name] of ["Ana", "Bo", "Cy"].entries()) {
    const phone = await openPhone(browser, `phone:night:${name}`);
    ids.push(await joinOnPhone(phone.page, base, code, name, i ? "link" : "landing"));
    phones.push(phone);
  }
  const [ana, bo] = phones;
  const start = await api.room(code, host);
  check("everybody is in, and the first one in is in charge", start.people.length === 3 && start.people.filter((p) => p.lead).map((p) => p.id).join() === ids[0]);

  // A vote on a phone lands on the box on the TV.
  await bo.page.getByTestId("box-trust-issues").click();
  await bo.page.getByTestId("vote").click();
  await tv.page.locator('[data-testid="box-trust-issues"][aria-label*="Wanted by Bo"]').waitFor({ timeout: 10_000 });
  check("a vote on a phone shows up on the box on the TV", true);
  await shot(tv.page, shots, "night-shelf");
  await shot(bo.page, shots, "night-shelf-phone");

  // The sample game is never on the live shelf, so this one is asked for directly.
  const opened = await api.hub(code, { who: "host", token: host.token }, { do: "open", game: "lowball" });
  check("a game's box opens for the whole room", opened.status === 200);
  for (const p of phones) await stageOf(p.page, "phone", "box");
  await shot(tv.page, shots, "night-box");
  await shot(ana.page, shots, "night-box-phone");
  check("only the one in charge can start it", (await ana.page.getByTestId("phone-start").count()) === 1 && (await bo.page.getByTestId("phone-start").count()) === 0);
  await ana.page.getByTestId("phone-start").click();
  for (const p of phones) await stageOf(p.page, "phone", "table");
  await stageOf(tv.page, "tv", "table");

  /** Everyone picks a number until the game is over; the one in charge skips past the reveals. */
  const playOut = async () => {
    for (let i = 0; i < 60; i++) {
      if (await tv.page.locator('[data-testid="tv"][data-over]').count()) return true;
      for (const [k, p] of phones.entries()) {
        const choice = p.page.locator('[data-testid^="pick-"]:not([disabled])');
        const n = await choice.count().catch(() => 0);
        if (n) await choice.nth(Math.min(k, n - 1)).click({ timeout: 2000 }).catch(() => {});
      }
      await sleep(250);
      if (!(await phones[0].page.locator('[data-testid^="pick-"]:not([disabled])').count())) await tv.page.keyboard.press("s");
      await sleep(250);
    }
    return false;
  };
  await sleep(400);
  await shot(tv.page, shots, "night-game");
  await shot(ana.page, shots, "night-game-phone");
  check("a whole game is played on the phones", await playOut());
  for (const p of phones) await p.page.getByTestId("over").waitFor({ timeout: 10_000 });
  const after = await api.room(code, host);
  check("the winner gets crowns that count for the night", after.night.length === 1 && after.people.some((p) => p.crowns === 3));
  await shot(tv.page, shots, "night-over");
  await shot(bo.page, shots, "night-over-phone");

  // Again, from the phone. Then a phone is refreshed and a pause and a stop come from the phone too.
  await ana.page.getByTestId("phone-again").click();
  await tv.page.locator('[data-testid="tv"][data-stage="table"]:not([data-over])').waitFor({ timeout: 10_000 });
  await bo.page.reload({ waitUntil: "networkidle" });
  await stageOf(bo.page, "phone", "table");
  check("a refreshed phone is straight back in the game", (await phoneMe(bo.page)) === ids[1]);
  await ana.page.getByTestId("phone-menu").click();
  await ana.page.getByRole("button", { name: "Pause the game" }).click();
  await tv.page.getByText("Paused").first().waitFor({ timeout: 10_000 });
  check("whoever is in charge can pause from their phone", (await api.room(code, host)).table?.paused === true);
  await ana.page.getByTestId("phone-menu").click();
  await ana.page.getByRole("button", { name: "Stop this game" }).click();
  await ana.page.getByRole("button", { name: "Yes, stop" }).click();
  await stageOf(tv.page, "tv", "shelf");
  const stopped = await api.room(code, host);
  check("a stopped game counts for nobody", stopped.night.length === 1 && stopped.people.length === 3);

  // The show, with the same people, and back.
  await ana.page.getByTestId("box-trust-issues").click();
  await ana.page.getByTestId("open-box").click();
  await tv.page.getByTestId("host-start").waitFor({ timeout: 20_000 });
  const lobby = await api.view(code, host);
  check("Trust Issues opens with everyone already in it", lobby.stage === "lobby" && lobby.players.length === 3 && lobby.players.map((p) => p.name).join() === "Ana,Bo,Cy");
  await shot(tv.page, shots, "night-show");
  await tv.page.getByTestId("host-start").click();
  await tv.page.waitForFunction(() => document.querySelector('[data-testid="tv"]')?.getAttribute("data-stage") !== "lobby", undefined, { timeout: 15_000 });
  await tv.page.getByTestId("host-menu").click();
  await tv.page.getByRole("button", { name: "End game" }).click();
  await tv.page.getByTestId("menu-shelf").click();
  await stageOf(tv.page, "tv", "shelf");
  for (const p of phones) await stageOf(p.page, "phone", "shelf");
  const back = await api.room(code, host);
  check("and the show makes way for the shelf again, with the crowns still there", back.people.length === 3 && back.people.some((p) => p.crowns === 3));
  for (const p of [...phones, tv]) await p.ctx.close();
}

/** Runs in the page before anything else: notes every sound desk that is opened and every note that is played. */
const EARS = `(() => {
  const ears = (window.__ears = { desks: [], notes: 0 });
  const Real = window.AudioContext;
  if (!Real) return;
  window.AudioContext = class extends Real {
    constructor(...args) {
      super(...args);
      ears.desks.push(this);
    }
    createOscillator() {
      ears.notes++;
      return super.createOscillator();
    }
  };
})()`;
const heard = (page: Page): Promise<{ desks: string[]; notes: number }> => page.evaluate("({ desks: window.__ears.desks.map((d) => d.state), notes: window.__ears.notes })");

/** No TV: four phones at a bar, from the front door to the second game. */
async function bar(browser: Browser, base: string, shots?: string): Promise<void> {
  const api = new Client(base);
  const phones: Screen[] = [];
  for (const name of ["Ana", "Bo", "Cy", "Dee"]) phones.push(await openPhone(browser, `phone:bar:${name}`));
  const [ana, bo, cy, dee] = phones;
  for (const p of phones) await p.ctx.addInitScript(EARS);

  await ana.page.goto(base, { waitUntil: "networkidle" });
  let code: string;
  if (await ana.page.getByTestId("pocket-create").count()) {
    await shot(ana.page, shots, "bar-home");
    await ana.page.getByTestId("pocket-create").click();
    await ana.page.getByTestId("pocket-name").fill("Ana");
    await ana.page.getByTestId("pocket-open").click();
    await ana.page.waitForURL(/\/play\/[A-Z]{4}/, { timeout: 15_000 });
    code = new URL(ana.page.url()).pathname.split("/").pop()!;
  } else {
    // The front door only offers this once there is a finished game for it.
    code = (await api.createRoom(null, true)).code;
    await joinOnPhone(ana.page, base, code, "Ana", "link");
  }
  await ana.page.getByTestId("invite").waitFor({ timeout: 10_000 });
  check("somebody opens a room on their phone and gets a code to show around", (await ana.page.getByTestId("room-code").first().innerText()).replace(/\s/g, "") === code);
  await shot(ana.page, shots, "bar-invite");
  for (const [i, name] of ["Bo", "Cy", "Dee"].entries()) await joinOnPhone(phones[i + 1].page, base, code, name, i ? "link" : "landing");
  const mine = JSON.parse((await ana.page.evaluate((c) => localStorage.getItem(`ti:seat:${c}`), code)) ?? "null") as { id: string; token: string } | null;
  check("the phone that opened it has a seat it can come back to, and is in charge", mine?.id === "p1" && (await api.room(code, { who: mine.id, token: mine.token })).me.canDrive);

  await ana.page.getByTestId("company").waitFor({ timeout: 10_000 });
  // The sample game is never on the live shelf, so this one is asked for directly.
  await api.hub(code, { who: mine!.id, token: mine!.token }, { do: "open", game: "lowball" });
  for (const p of phones) await stageOf(p.page, "phone", "box");
  await ana.page.getByTestId("row-open").click();
  for (const id of ["p3", "p1", "p4"]) await ana.page.getByTestId(`row-${id}`).click();
  await shot(ana.page, shots, "bar-row");
  await ana.page.getByTestId("row-save").click();
  await bo.page.getByTestId("row").getByText("From left to right").waitFor({ timeout: 10_000 });
  const names = await bo.page.getByTestId("row").locator("li").allInnerTexts();
  check("the seats follow the order somebody tapped in", names.map((n) => n.trim()).join() === "Cy,Ana,Dee,Bo", names.join());
  // One of them wants to hear something. The others came for a quiet drink.
  const soundSwitch = async (to: boolean) => {
    await bo.page.getByTestId("phone-menu").click();
    const item = bo.page.getByTestId("menu-sound");
    const before = await item.getAttribute("aria-checked");
    if (to) await shot(bo.page, shots, "bar-menu");
    await item.click();
    await bo.page.locator(`[data-testid="menu-sound"][aria-checked="${to}"]`).waitFor({ timeout: 3_000 });
    await bo.page.getByTestId("phone-menu").click();
    return before === String(!to);
  };
  check("a phone at a bar starts out silent", (await soundSwitch(true)) && (await heard(ana.page)).desks.length === 0);
  await bo.page.waitForFunction("window.__ears.notes > 0", undefined, { timeout: 5_000 }).catch(() => {});
  const first = await heard(bo.page);
  check("switching the sound on is answered with a sound", first.desks.join() === "running" && first.notes > 0, JSON.stringify(first));
  check("only the one in charge can start", (await ana.page.getByTestId("phone-start").count()) === 1 && (await bo.page.getByTestId("phone-start").count()) === 0);
  await ana.page.getByTestId("phone-start").click();
  for (const p of phones) await stageOf(p.page, "phone", "table");
  await shot(ana.page, shots, "bar-game");

  // Nobody presses anything but their own cards: the phones keep the time between them.
  let last = false;
  for (let i = 0; i < 240 && !last; i++) {
    for (const p of phones) {
      const carry = p.page.getByTestId("carry-on");
      if ((await carry.count()) && (await carry.isEnabled().catch(() => false))) await carry.click({ timeout: 1000 }).catch(() => {});
      const choice = p.page.locator('[data-testid^="pick-"]:not([disabled])');
      const n = await choice.count().catch(() => 0);
      if (n) await choice.nth(phones.indexOf(p) % n).click({ timeout: 1000 }).catch(() => {});
    }
    last = (await ana.page.getByTestId("to-results").count()) + (await ana.page.getByTestId("over").count()) > 0;
    await sleep(200);
  }
  check("a whole game is played with nobody running it", last);
  for (const p of phones) await p.page.getByTestId("over").waitFor({ timeout: 20_000 });
  check("the last picture stays up for a moment, and the results follow on their own", true);
  const after = await heard(bo.page);
  check("that phone says when it is its owner's turn", after.notes > first.notes, `${first.notes} notes, then ${after.notes}`);
  const quiet = await Promise.all([ana, cy, dee].map((p) => heard(p.page)));
  check("and nobody else's phone made a sound all game", quiet.every((q) => q.desks.length === 0 && q.notes === 0), JSON.stringify(quiet));
  await shot(ana.page, shots, "bar-over");
  await bo.page.getByTestId("look-again").click();
  await bo.page.getByTestId("to-results").click();
  await bo.page.getByTestId("over").waitFor({ timeout: 5_000 });
  check("anybody can look at how it ended again", true);
  await bo.page.reload({ waitUntil: "networkidle" });
  await bo.page.getByTestId("over").waitFor({ timeout: 10_000 });
  await bo.page.getByTestId("over").tap({ position: { x: 5, y: 5 } });
  await bo.page.waitForFunction("window.__ears.desks.some((d) => d.state === 'running')", undefined, { timeout: 5_000 }).catch(() => {});
  check("a phone remembers that its sound is on, and wakes up at the first tap", (await heard(bo.page)).desks.join() === "running");
  await soundSwitch(false);
  await bo.page.waitForFunction("window.__ears.desks.every((d) => d.state === 'suspended')", undefined, { timeout: 5_000 }).catch(() => {});
  check("switched off, it lets go of the speaker", (await heard(bo.page)).desks.join() === "suspended");

  // The one in charge puts their phone away.
  await ana.ctx.close();
  await cy.page.getByTestId("take-charge").waitFor({ timeout: 45_000 });
  await shot(cy.page, shots, "bar-orphaned");
  await cy.page.getByTestId("take-charge").click();
  await cy.page.getByTestId("phone-again").waitFor({ timeout: 10_000 });
  await dee.page.getByTestId("take-charge").waitFor({ state: "detached", timeout: 10_000 });
  check("somebody else can take over when that phone goes dark", true);
  await cy.page.getByTestId("phone-again").click();
  await stageOf(cy.page, "phone", "table");
  check("and the evening goes on", true);
  for (const p of [bo, cy, dee]) await p.ctx.close();
}

/** Signing in as a family: faces to tap, and wins that last. */
async function house(browser: Browser, base: string, shots?: string): Promise<void> {
  const api = new Client(base);
  const tv = await openTv(browser, "tv:house", true);
  const name = `The Testers ${Date.now().toString(36)}`;
  await tv.page.goto(base, { waitUntil: "networkidle" });
  await tv.page.getByTestId("home-sign-in").click();
  await tv.page.getByTestId("house-mode-create").click();
  await tv.page.getByTestId("house-name").fill(name);
  await tv.page.getByTestId("house-pass").fill("purple walrus");
  await tv.page.getByTestId("house-submit").click();
  await tv.page.getByTestId("home-house").waitFor({ timeout: 10_000 });
  check("a family makes a house with a name and a passphrase", true);
  await tv.page.getByTestId("host-create").click();
  await tv.page.waitForURL(/\/host\/[A-Z]{4}/, { timeout: 15_000 });
  const code = new URL(tv.page.url()).pathname.split("/").pop()!;
  await stageOf(tv.page, "tv", "shelf");
  const host = { who: "host", token: (await tv.page.evaluate((c) => localStorage.getItem(`ti:host:${c}`), code)) ?? "" };

  // Nobody lives there yet, so the first two type their names. One of them wants to be remembered.
  const ana = await openPhone(browser, "phone:house:Ana");
  const anaId = await joinOnPhone(ana.page, base, code, "Ana", "link");
  const bo = await openPhone(browser, "phone:house:Bo");
  await bo.page.goto(`${base}/play/${code}`, { waitUntil: "networkidle" });
  const face = bo.page.locator(".face", { hasText: "Ana" });
  await face.waitFor({ timeout: 10_000 });
  check("somebody who asked to be remembered is a face to tap", true);
  await shot(bo.page, shots, "house-faces");
  await bo.page.getByTestId("someone-else").click();
  await bo.page.getByTestId("name-input").fill("Bo");
  await bo.page.getByTestId("keep-switch").click();
  await bo.page.getByTestId("join-submit").click();
  await stageOf(bo.page, "phone", "shelf");

  await api.hub(code, host, { do: "open", game: "lowball" });
  await api.hub(code, host, { do: "start" });
  await bo.page.getByTestId("pick-2").click();
  for (let i = 0; i < 30; i++) {
    const room = await api.room(code, host);
    if (room.table?.results) break;
    await api.hub(code, host, { do: "skip", step: room.table?.step ?? "" });
  }
  await bo.page.getByTestId("keep-wins").click();
  const kept = await (async () => {
    for (let i = 0; i < 20; i++) {
      if ((await api.room(code, host)).people.every((p) => p.kept)) return true;
      await sleep(250);
    }
    return false;
  })();
  check("a guest can keep their wins afterwards", kept);

  // Another night, another room: the phone knows who it is, and a second phone has to be sure.
  const tv2 = await tv.ctx.newPage();
  watch(tv2, "tv:house:2");
  await tv2.goto(base, { waitUntil: "networkidle" });
  await tv2.getByTestId("host-create").click();
  await tv2.waitForURL(/\/host\/[A-Z]{4}/, { timeout: 15_000 });
  const second = new URL(tv2.url()).pathname.split("/").pop()!;
  await ana.page.goto(`${base}/play/${second}`, { waitUntil: "networkidle" });
  await ana.page.locator(".face", { hasText: "Ana" }).click();
  await stageOf(ana.page, "phone", "shelf", ':not([data-me=""])');
  check("next time, one tap and you're in", (await phoneMe(ana.page)) !== "" && anaId !== "");
  const other = await openPhone(browser, "phone:house:other");
  await other.page.goto(`${base}/play/${second}`, { waitUntil: "networkidle" });
  await other.page.locator(".face", { hasText: "Ana" }).click();
  await other.page.getByTestId("take-over").waitFor({ timeout: 10_000 });
  check("nobody takes somebody else's seat by accident", true);

  await tv2.goto(`${base}/house`, { waitUntil: "networkidle" });
  await tv2.locator(".records").waitFor({ timeout: 10_000 });
  const text = await tv2.locator("main").innerText();
  check("the house page shows who lives there and what they won", /Ana/.test(text) && /Bo/.test(text) && /All-time standings/.test(text));
  await shot(tv2, shots, "house-records");

  const stranger = await openPhone(browser, "phone:stranger");
  await stranger.page.goto(`${base}/house`, { waitUntil: "networkidle" });
  await stranger.page.getByTestId("house-name").fill(name);
  await stranger.page.getByTestId("house-pass").fill("wrong guess");
  await stranger.page.getByTestId("house-submit").click();
  await stranger.page.getByRole("alert").waitFor({ timeout: 10_000 });
  check("a wrong passphrase gets nowhere", (await stranger.page.locator(".records").count()) === 0);
  for (const s of [tv, ana, bo, other, stranger]) await s.ctx.close();
}

/* ------------------------------------------------------------------ */
/* Scenario: clumsy fingers, lost answers, and a TV with no mouse      */
/* ------------------------------------------------------------------ */

async function clumsy(browser: Browser, base: string): Promise<void> {
  const api = new Client(base);
  const tv = await openTv(browser, "tv:clumsy", true);
  const t = tv.page;
  await t.goto(base, { waitUntil: "networkidle" });
  await t.getByTestId("host-create").click();
  await t.waitForURL(/\/host\/[A-Z]{4}/, { timeout: 15_000 });
  await stageOf(t, "tv", "shelf");
  await t.goBack();
  await t.getByTestId("host-create").waitFor({ timeout: 10_000 });
  await sleep(300);
  check("going back to the front page finds it ready for another room", await t.getByTestId("host-create").isEnabled());
  await t.getByTestId("host-create").click();
  await t.waitForURL(/\/host\/[A-Z]{4}/, { timeout: 15_000 });
  const code = new URL(t.url()).pathname.split("/").pop()!;
  await stageOf(t, "tv", "shelf");
  const host = { who: "host", token: (await t.evaluate((c) => localStorage.getItem(`ti:host:${c}`), code)) ?? "" };

  // The server hears Maya, but Maya's phone never hears back.
  const maya = await openPhone(browser, "phone:clumsy:Maya");
  await maya.page.goto(`${base}/play/${code}`, { waitUntil: "networkidle" });
  let lost = 0;
  await maya.page.route("**/join", async (route) => {
    if (lost++) return route.continue();
    await route.fetch();
    await route.abort();
  });
  await maya.page.getByTestId("name-input").fill("Maya");
  await maya.page.getByTestId("join-submit").click();
  await stageOf(maya.page, "phone", "shelf", ':not([data-me=""])');
  let room = await api.room(code, host);
  check("a join whose answer got lost still makes one person", lost === 2 && room.people.length === 1 && room.people[0].name === "Maya" && room.people[0].lead, room.people.map((p) => p.name).join(", "));
  for (const name of ["Bo", "Cy"]) await api.join(code, name);

  // Arrow keys and Enter only, from the shelf to the box and back.
  const focus = () => t.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid ?? document.activeElement?.tagName ?? "");
  /** Presses arrows until the wanted button has focus, trying each direction in turn. */
  const reach = async (id: string): Promise<boolean> => {
    for (const way of ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
      for (let i = 0; i < 9; i++) {
        if ((await focus()) === id) return true;
        await t.keyboard.press(way);
      }
    }
    return (await focus()) === id;
  };
  await api.hub(code, host, { do: "open", game: "lowball" });
  await stageOf(t, "tv", "box");
  check("arrows alone reach the menu from a game's page", await reach("host-menu"), await focus());
  await t.keyboard.press("Enter");
  await t.getByRole("dialog").waitFor({ timeout: 5000 });
  const inMenu = new Set<string>();
  for (const way of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowRight", "ArrowUp"]) {
    await t.keyboard.press(way);
    inMenu.add(await t.evaluate(() => (document.activeElement?.closest("[role=dialog]") ? (document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent ?? "") : "outside")));
  }
  check("arrows move about in the menu, and stay in it", inMenu.size >= 3 && !inMenu.has("outside"), [...inMenu].join(" | "));
  await t.keyboard.press("Escape");
  await t.getByRole("dialog").waitFor({ state: "detached", timeout: 5000 });
  await t.keyboard.press("Escape");
  check("Escape puts a game back on the shelf", await stageOf(t, "tv", "shelf").then(() => true, () => false));

  await api.hub(code, host, { do: "open", game: "lowball" });
  await stageOf(t, "tv", "box");
  const shuffle = t.getByRole("button", { name: "Shuffle" });
  await shuffle.focus();
  for (let i = 0; i < 3; i++) {
    await t.keyboard.press("Enter");
    await sleep(500);
  }
  check("pressing Enter again on Shuffle doesn't start the game", (await tvState(t)).stage === "box");

  // Quick taps over a slow connection.
  await t.route("**/action", async (route) => {
    await sleep(250);
    await route.continue();
  });
  const before = (await api.room(code, host)).box!.bots!.count;
  const more = t.getByRole("button", { name: "One more computer player" });
  for (let i = 0; i < 4; i++) await more.click({ delay: 20 });
  check("four quick taps show as four at once", (await t.getByTestId("bot-count").innerText()) === String(before + 4));
  await sleep(1500);
  check("and four is what the room ends up with", (await api.room(code, host)).box!.bots!.count === before + 4, `${before} and ${(await api.room(code, host)).box!.bots!.count}`);
  await t.unroute("**/action");

  // A sheet on the phone keeps its focus while the room moves on, and goes when its game goes.
  await maya.page.getByTestId("phone-menu").click();
  await maya.page.getByRole("button", { name: /^How to play/ }).click();
  const sheet = maya.page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Got it" }).focus();
  let kept = true;
  for (let i = 0; i < 6; i++) {
    await api.hub(code, host, { do: "shuffle" });
    await sleep(350);
    kept &&= await sheet.getByRole("button", { name: "Got it" }).evaluate((el) => el === document.activeElement);
  }
  check("a sheet on the phone keeps its place while the room changes", kept);
  await maya.page.keyboard.press("Tab");
  check("and Tab stays inside it", await sheet.evaluate((el) => el.contains(document.activeElement)));
  await api.hub(code, host, { do: "shelf" });
  await sheet.waitFor({ state: "detached", timeout: 8000 });
  await api.hub(code, host, { do: "open", game: "lowball" });
  await stageOf(maya.page, "phone", "box");
  await sleep(300);
  check("and doesn't come back with the next game", (await sheet.count()) === 0);

  // The TV's own menu must not be waiting behind Trust Issues.
  await t.getByTestId("host-menu").click();
  await t.getByRole("dialog").waitFor({ timeout: 5000 });
  await api.hub(code, host, { do: "open", game: "trust-issues" });
  await t.waitForFunction(() => document.querySelector("[data-testid=tv]")?.getAttribute("data-stage") === "lobby", undefined, { timeout: 10_000 });
  await api.hub(code, host, { do: "shelf" });
  await stageOf(t, "tv", "shelf");
  check("nor does the TV's menu after Trust Issues", (await t.getByRole("dialog").count()) === 0);

  // "Other games" pressed on a phone that has not yet heard of the next game.
  await api.hub(code, host, { do: "open", game: "lowball" });
  await stageOf(maya.page, "phone", "box");
  room = await api.room(code, host);
  const late = room.moment;
  await api.hub(code, host, { do: "start" });
  await api.req("POST", `/api/rooms/${code}/action`, { hub: { do: "shelf" }, at: late, tag: "late" }, host);
  check("a request meant for the last screen doesn't stop the game on this one", (await api.room(code, host)).stage === "table");
  for (const s of [tv, maya]) await s.ctx.close();
}

/* ------------------------------------------------------------------ */
/* Scenario: resting thumbs, late presses, dead Wi-Fi, a reloaded TV   */
/* ------------------------------------------------------------------ */

async function hands(browser: Browser, base: string): Promise<void> {
  await glass(browser, check);
  const api = new Client(base);
  const party = await setupRoom(api, ["Bo"]);
  const { code } = party;
  const host = hostOf(party);
  // Bo has no phone here, but isn't asleep either, or a computer would soon play for him.
  const awake = setInterval(() => void api.room(code, { who: party.seats[0].id, token: party.seats[0].token }).catch(() => {}), 4000);
  const phone = await openPhone(browser, "phone:hands");
  const p = phone.page;
  await api.hub(code, host, { do: "shelf" });
  const me = await joinOnPhone(p, base, code, "Maya", "link");
  await api.hub(code, host, { do: "open", game: "lowball" });
  await api.hub(code, host, { do: "start" });
  await stageOf(p, "phone", "table");
  await p.getByTestId("pick-2").waitFor();

  const cdp = await phone.ctx.newCDPSession(p);
  type Finger = { x: number; y: number; id: number };
  const down = (...fingers: Finger[]) => cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers });
  /** For Chrome, the ones named here are those that leave. None: all of them. */
  const up = (...fingers: Finger[]) => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: fingers });
  const middle = async (id: string) => {
    const box = (await p.getByTestId(id).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const mine = async () => {
    await sleep(900);
    return p.evaluate(() => /You picked (\d+)/.exec(document.body.innerText)?.[1] ?? null);
  };
  const step = async () => (await api.room(code, host)).table?.step;
  const skip = async () => void (await api.hub(code, host, { do: "skip", step: (await step()) ?? "" }));

  const thumb = { x: 6, y: 740, id: 1 };
  const finger = { ...(await middle("pick-2")), id: 2 };
  await down(thumb);
  await sleep(200);
  await down(thumb, finger);
  await sleep(60);
  await up(finger);
  check("a tap counts while a thumb rests on the glass", (await mine()) === "2", `picked ${await mine()}`);
  await up();
  await p.getByTestId("pick-4").tap();
  check("and an ordinary tap counts once, as ever", (await mine()) === "4");

  // The thumb comes down in round 1, and goes up in round 2.
  await down({ ...(await middle("pick-3")), id: 1 });
  await skip();
  await skip();
  await p.waitForFunction(() => document.querySelector("[data-testid=phone]")?.getAttribute("data-step") === "pick:2");
  await p.getByTestId("pick-3").waitFor();
  await sleep(1200);
  await up();
  check("a thumb left over from the last page doesn't answer this one", (await mine()) === null, `picked ${await mine()}`);
  await p.getByTestId("pick-3").tap();
  check("the next tap does", (await mine()) === "3");

  const before = await middle("pick-3");
  await phone.ctx.setOffline(true);
  await p.getByText("Reconnecting").waitFor({ timeout: 20_000 });
  const during = await middle("pick-3");
  check("losing the Wi-Fi moves no button", before.y === during.y, `${before.y} and ${during.y}`);
  /** Whether the middle of the question is what somebody sees there. */
  const readable = () =>
    p.evaluate(() => {
      const h1 = document.querySelector(".phone-main h1")!;
      const { left, top, width, height } = h1.getBoundingClientRect();
      return h1.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    });
  check("and leaves the question readable", await readable());
  await phone.ctx.setOffline(false);
  await p.getByText("Reconnecting").waitFor({ state: "detached", timeout: 20_000 });

  await api.hub(code, host, { do: "pause" });
  await sleep(1500);
  const paused = await middle("pick-3");
  await p.getByTestId("pick-4").tap();
  const note = p.locator(".game-refused");
  await note.waitFor({ timeout: 5000 });
  const header = (await p.locator(".phone-top").boundingBox())!;
  const said = (await note.boundingBox())!;
  check("the reason for a refused tap hangs just below the header", said.y >= header.y + header.height && said.y < header.y + header.height + 20, `${said.y} under ${header.y + header.height}`);
  const after = await middle("pick-3");
  // A chosen answer lies a little deeper than the others.
  check("and moves no button either", before.y === paused.y && Math.abs(paused.y - after.y) < 4, `${before.y}, ${paused.y} and ${after.y}`);
  await api.hub(code, host, { do: "resume" });
  await note.waitFor({ state: "detached", timeout: 5000 });

  // A TV that comes in on a running game, with its sound on.
  const loudTv = async (label: string, room: string, token: string) => {
    const it = await openTv(browser, label, false, true);
    await it.page.addInitScript(() => {
      const look = setInterval(() => {
        if (!document.querySelector("[data-testid=sound-hint]")) return;
        document.documentElement.dataset.hinted = "";
        clearInterval(look);
      }, 20);
    });
    await it.page.addInitScript(([c, key]) => localStorage.setItem(`ti:host:${c}`, key), [room, token]);
    return it;
  };
  const hinted = (page: Page) => page.waitForFunction(() => document.documentElement.dataset.hinted === "", undefined, { timeout: 5000 }).then(() => true, () => false);
  const tv = await loudTv("tv:hands", code, host.token);
  const t = tv.page;
  await t.goto(`${base}/host/${code}`, { waitUntil: "domcontentloaded" });
  // Hands off for a moment. To Chrome, every question from this test is as good as a click.
  await sleep(3000);
  await stageOf(t, "tv", "table");
  check("a reloaded TV shows the game at once, and not its box", (await t.locator(".hub-splash").count()) === 0);
  check("it says that it needs a click before it can be heard", await hinted(t));
  await t.mouse.click(640, 400);
  check("and is quiet about it after that", await t.getByTestId("sound-hint").waitFor({ state: "detached", timeout: 5000 }).then(() => true, () => false));

  await sleep(800);
  const was = await step();
  await t.keyboard.press("s");
  await t.waitForFunction((s) => document.querySelector("[data-testid=tv]")?.getAttribute("data-step") !== s, was);
  const next = await step();
  await t.keyboard.press("s");
  await sleep(500);
  check("Skip pressed twice in a row skips once", (await step()) === next, `${was}, ${next}, ${await step()}`);
  await sleep(500);
  await t.keyboard.press("s");
  await sleep(700);
  check("and a moment later it skips again", (await step()) !== next);
  check("the phone still belongs to the same person", (await p.getByTestId("phone").getAttribute("data-me")) === me);
  clearInterval(awake);

  // Trust Issues has headers of its own.
  const other = await setupRoom(api, ["Bo"]);
  const show = await loudTv("tv:show", other.code, hostOf(other).token);
  await show.page.goto(`${base}/host/${other.code}`, { waitUntil: "domcontentloaded" });
  await sleep(2000);
  check("Trust Issues says so too", await hinted(show.page));
  for (const s of [tv, show, phone]) await s.ctx.close();
}

/* ------------------------------------------------------------------ */
/* Scenario 1: a family game, entirely through the real screens        */
/* ------------------------------------------------------------------ */

async function family(browser: Browser, base: string, shots?: string): Promise<void> {
  const tv = await openTv(browser);
  await tv.page.goto(base, { waitUntil: "networkidle" });
  await tv.page.getByTestId("host-create").click();
  await tv.page.waitForURL(/\/host\/[A-Z]{4}/, { timeout: 15_000 });
  const code = new URL(tv.page.url()).pathname.split("/").pop()!;
  const ident = tv.page.getByTestId("ident");
  await ident.waitFor({ timeout: 5000 }).catch(() => {});
  const carded = (await ident.count()) > 0;
  await shot(tv.page, shots, "family-ident");
  await tv.page.keyboard.press("Space");
  await ident.waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
  check("a new room opens with the studio card, and any key skips it", carded && (await ident.count()) === 0);
  const shown = (await tv.page.getByTestId("room-code").innerText()).replace(/\s/g, "");
  check("the host creates a room from the home page", shown === code, `room ${code}`);
  const qr = await tv.page.locator(`[aria-label*="/play/${code}"]`).count();
  check("the shelf shows a QR code for the join link", qr > 0);

  const names = ["Ethan", "Maya", "Grandma Jo", "ethan"];
  const phones: Screen[] = [];
  const ids: string[] = [];
  for (let i = 0; i < names.length; i++) {
    const phone = await openPhone(browser, `phone:${names[i]}#${i}`);
    ids.push(await joinOnPhone(phone.page, base, code, names[i], i === 0 ? "landing" : "link"));
    phones.push(phone);
  }
  check("four phones join without accounts", new Set(ids).size === 4, ids.join(", "));
  await tv.page.getByTestId("box-trust-issues").click();
  await tv.page.waitForFunction(() => document.querySelectorAll('[data-testid^="player-"]').length >= 4, undefined, { timeout: 15_000 });
  const lobbyText = await tv.page.locator("body").innerText();
  check("a duplicate name gets a number", /ethan 2/i.test(lobbyText), "second Ethan shown as \"ethan 2\"");

  // Phones pick their characters. One that is taken can't be taken twice.
  const avatarOf = async (id: string) => (await new Client(base).view(code, null)).players.find((p) => p.id === id)?.avatar;
  const until = async (test: () => Promise<boolean>) => {
    for (let i = 0; i < 25; i++) {
      if (await test()) return true;
      await sleep(200);
    }
    return false;
  };
  await phones[0].page.getByTestId("avatar-20").waitFor({ timeout: 15_000 });
  const cast = await phones[0].page.locator('[data-testid^="avatar-"]').count();
  await phones[0].page.getByTestId("avatar-20").click();
  const picked = await until(async () => (await avatarOf(ids[0])) === 20);
  check("a player picks their own character from 32", cast === 32 && picked, `${cast} on offer`);
  const shut = await until(() => phones[1].page.getByTestId("avatar-20").isDisabled());
  check("a character somebody has is closed to everyone else", shut);
  await shot(phones[0].page, shots, "family-picker-phone");
  await shot(tv.page, shots, "family-lobby");

  // One player opts out of having new games explained.
  const wants = async (id: string) => (await new Client(base).view(code, null)).players.find((p) => p.id === id)?.howto;
  await phones[1].page.getByTestId("howto-switch").click();
  check("a player can opt out of the how-tos in the lobby", (await until(async () => (await wants(ids[1])) === false)) && (await wants(ids[0])) === true);

  // The short show, with the host pressing Next, chosen on the TV itself.
  const hostToken = await tv.page.evaluate((c) => localStorage.getItem(`ti:host:${c}`), code);
  const api = new Client(base);
  await tv.page.getByTestId("host-settings").click();
  const sheet = tv.page.getByRole("dialog", { name: "Tonight's show" });
  await sheet.waitFor({ timeout: 5000 });
  const setTo = async (label: RegExp, want: (v: ClientView) => boolean) => {
    await sheet.getByRole("radio", { name: label }).or(sheet.getByRole("button", { name: label })).first().click();
    for (let i = 0; i < 25; i++) {
      if (want(await api.view(code, { who: "host", token: hostToken ?? "" }))) return true;
      await sleep(200);
    }
    return false;
  };
  const short = await setTo(/short/i, (v) => v.settings.length === "short");
  const manual = await setTo(/press next/i, (v) => v.settings.auto === false);
  check("the host can choose a short show, and to press Next themselves", short && manual);
  // One game out of the hat, then back in.
  await sheet.getByTestId("style-doors").click();
  await sleep(700);
  const out = await api.view(code, { who: "host", token: hostToken ?? "" });
  await sheet.getByTestId("style-doors").click();
  await sleep(700);
  const back = await api.view(code, { who: "host", token: hostToken ?? "" });
  check("the host can take a game out of the hat and put it back", !out.settings.styles.includes("doors") && back.settings.styles.includes("doors"));
  await shot(tv.page, shots, "family-settings");
  await tv.page.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached", timeout: 5000 });

  await tv.page.keyboard.press("Enter");
  await tv.page.waitForFunction(() => document.querySelector('[data-testid="tv"]')?.getAttribute("data-stage") !== "lobby", undefined, { timeout: 15_000 });
  check("Enter on the laptop starts the show", true);

  const done = { howto: false, phoneRefresh: false, hostRefresh: false, reclaim: false, late: false };
  let questions = 0;
  let lastStage = "";
  let idleSince = Date.now();
  const deadline = Date.now() + 8 * 60_000;
  const stages = new Set<string>();

  while (Date.now() < deadline) {
    const state = await tvState(tv.page);
    stages.add(state.stage);
    if (state.stage === "done") break;
    if (state.stage === "intro" && lastStage !== "intro") questions++;
    lastStage = state.stage;
    const input = state.stage === "play" && state.step !== "" && state.step !== "reveal";

    // The first game is new to everyone. It is explained to those who want it, until they have all said "Got it".
    if (state.stage === "intro" && !done.howto) {
      done.howto = true;
      const strip = tv.page.locator(".howto-strip");
      await strip.waitFor({ timeout: 8000 }).catch(() => {});
      const explained = (await strip.count()) > 0;
      await sleep(1200);
      await shot(tv.page, shots, "family-howto");
      const optedOut = await phones[1].page.getByTestId("got-it").count();
      for (const phone of [phones[0], phones[2], phones[3]]) await phone.page.getByTestId("got-it").click({ timeout: 5000 }).catch(() => {});
      const moved = await until(async () => (await tvState(tv.page)).seq > state.seq);
      check("a new game is explained on the TV until everyone it is for has got it", explained && moved && optedOut === 0, `strip ${explained}, moved on ${moved}, asked the player who opted out ${optedOut > 0}`);
      idleSince = Date.now();
      continue;
    }

    // A phone is refreshed in the middle of a question and keeps its seat.
    if (input && questions >= 1 && !done.phoneRefresh) {
      done.phoneRefresh = true;
      await phones[1].page.reload({ waitUntil: "networkidle" });
      await phones[1].page.waitForFunction(() => !!document.querySelector('[data-testid="phone"]')?.getAttribute("data-me"), undefined, { timeout: 15_000 });
      check("a refreshed phone keeps its seat", (await phoneMe(phones[1].page)) === ids[1], `${names[1]} is still ${ids[1]}`);
    }

    // The host's laptop is refreshed and is still the host.
    if (input && questions >= 2 && !done.hostRefresh) {
      done.hostRefresh = true;
      await tv.page.reload({ waitUntil: "networkidle" });
      const after = await tvState(tv.page);
      const controls = await tv.page.getByTestId("host-skip").count();
      check("a refreshed TV is still the host, on the same step", controls > 0 && after.seq >= state.seq, `step ${state.seq} then ${after.seq}`);
    }

    // A phone dies. Its owner picks up another one and takes the seat back by name.
    if (input && questions >= 3 && !done.reclaim) {
      done.reclaim = true;

      // The other host keys: T adds time, H opens the rules, Esc closes them, M mutes.
      const clockSeconds = async () => {
        const label = (await tv.page.getByRole("timer").first().getAttribute("aria-label").catch(() => null)) ?? "";
        return Number(label.match(/(\d+) seconds/)?.[1] ?? NaN);
      };
      const before = await clockSeconds();
      await tv.page.keyboard.press("t");
      await tv.page
        .waitForFunction(
          (b) => Number(document.querySelector('[role="timer"]')?.getAttribute("aria-label")?.match(/(\d+) seconds/)?.[1] ?? NaN) >= b + 8,
          before,
          { timeout: 8000 },
        )
        .catch(() => {});
      const after = await clockSeconds();
      check("T adds time to the clock", after >= before + 8, `${before}s left, then ${after}s`);

      const howto = tv.page.getByRole("dialog", { name: "How to play" });
      await tv.page.keyboard.press("h");
      await howto.waitFor({ timeout: 5000 }).catch(() => {});
      const opened = (await howto.count()) > 0;
      await tv.page.keyboard.press("Escape");
      await howto.waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
      check("H opens the rules and Esc closes them", opened && (await howto.count()) === 0);

      const mutedNow = () => tv.page.evaluate(() => window.localStorage.getItem("ti:mute") === "1");
      const wasMuted = await mutedNow();
      await tv.page.keyboard.press("m");
      await sleep(300);
      const toggled = (await mutedNow()) !== wasMuted;
      await tv.page.keyboard.press("m");
      await sleep(300);
      check("M mutes and unmutes", toggled && (await mutedNow()) === wasMuted);

      await tv.page.keyboard.press("p");
      await tv.page.waitForFunction(() => /paused/i.test(document.body.innerText), undefined, { timeout: 8000 }).catch(() => {});
      const paused = /paused/i.test(await tv.page.locator("body").innerText());
      check("P pauses the clock", paused);
      await shot(tv.page, shots, "family-paused");
      await phones[2].ctx.close();
      console.log("        (waiting 22 s for the closed phone to count as gone)");
      await sleep(22_000);
      const spare = await openPhone(browser, "phone:Grandma Jo (new phone)");
      const id = await joinOnPhone(spare.page, base, code, "grandma jo", "link");
      check("a dead phone's seat is taken back by name on a new phone", id === ids[2], `${id} (was ${ids[2]})`);
      phones[2] = spare;
      await tv.page.keyboard.press("p");
      await sleep(600);
      idleSince = Date.now();
    }

    // Someone arrives late and is dealt in from the next question.
    if (done.reclaim && !done.late && state.stage === "play") {
      done.late = true;
      const late = await openPhone(browser, "phone:Zoe (late)");
      const id = await joinOnPhone(late.page, base, code, "Zoe", "link");
      const view = await api.view(code, null);
      const zoe = view.players.find((p) => p.id === id);
      check("a latecomer gets a seat without stopping the game", !!zoe && zoe.role === "player", `Zoe is ${id}, starting on ${zoe?.score ?? "?"} points`);
      phones.push(late);
    }

    let acted = false;
    for (const phone of phones) acted = (await thumb(phone.page)) || acted;
    acted = (await pressNext(tv.page)) || acted;
    if (acted) idleSince = Date.now();
    else if (Date.now() - idleSince > 6000) {
      // Nobody has anything to do and Next is not offered: the step is running on its clock. Skip it.
      await tv.page.keyboard.press("s");
      idleSince = Date.now();
    }
    await sleep(150);
  }

  const end = await tvState(tv.page);
  check("the game reaches the final scores", end.stage === "done", `stages seen: ${[...stages].join(", ")}`);
  check("every mid-game event was exercised", Object.values(done).every(Boolean), JSON.stringify(done));
  await sleep(1500);
  await shot(tv.page, shots, "family-done");
  await shot(phones[0].page, shots, "family-done-phone");

  // Nothing a phone received while lies were being written may contain the real answer,
  // except on the Rat's own phone, which is shown it on purpose.
  const truths = new Map<number, string>();
  for (const r of received) {
    const round = r.view.round;
    if (round?.kind !== "fib") continue;
    const beat = round.beats.find((b) => b.t === "fibTruth");
    if (beat && beat.t === "fibTruth") truths.set(r.view.progress.question, beat.text);
  }
  let checkedViews = 0;
  const leaks: string[] = [];
  for (const r of received) {
    const round = r.view.round;
    if (round?.kind !== "fib" || round.step !== "write") continue;
    const truth = truths.get(r.view.progress.question);
    if (!truth || round.my?.rat) continue;
    checkedViews++;
    if (mentions(r.view, truth)) leaks.push(`${r.label} saw "${truth}" early`);
  }
  check("no screen is sent the real answer while lies are being written", truths.size > 0 && leaks.length === 0, `${checkedViews} views checked across ${truths.size} Fib questions${leaks.length ? "; " + leaks.join("; ") : ""}`);

  for (const s of [tv, ...phones]) await s.ctx.close().catch(() => {});
}

/* ------------------------------------------------------------------ */
/* Scenario 2: the show runs itself                                    */
/* ------------------------------------------------------------------ */

/** Three phones play the newest games, and after Start nobody touches the TV. Goes as far as the third game. */
async function handsFree(browser: Browser, base: string, shots?: string): Promise<void> {
  const api = new Client(base);
  const styles = ["hot", "hide", "gift"] as const;
  const room = await setupRoom(api, ["Ethan", "Maya", "Sam"], { length: "short", prophecy: true, auto: true, styles: [...styles] });
  const tv = await openTv(browser, "tv:auto");
  await tv.ctx.addInitScript(([code, token]) => localStorage.setItem(`ti:host:${code}`, token), [room.code, room.hostToken]);
  await tv.page.goto(`${base}/host/${room.code}`, { waitUntil: "networkidle" });
  const phones: Screen[] = [];
  for (const seat of room.seats) {
    const phone = await openPhone(browser, `phone:auto:${seat.name}`);
    await phone.ctx.addInitScript(([code, json]) => localStorage.setItem(`ti:seat:${code}`, json), [room.code, JSON.stringify(seat)]);
    await phone.page.goto(`${base}/play/${room.code}`, { waitUntil: "networkidle" });
    phones.push(phone);
  }
  await tv.page.getByTestId("host-start").click();

  const started = Date.now();
  let intros = 0;
  let last = { stage: "", seq: -1 };
  let since = Date.now();
  let longest = 0;
  let longestAt = "";
  const beats = new Set<string>();
  while (Date.now() - started < 5 * 60_000 && intros < 4) {
    const state = await tvState(tv.page);
    if (state.seq !== last.seq) {
      const waited = Date.now() - since;
      if (last.seq >= 0 && waited > longest) {
        longest = waited;
        longestAt = last.stage;
      }
      since = Date.now();
      if (state.stage === "intro") intros++;
      if (state.step === "reveal") beats.add(`${state.seq}`);
      last = state;
    }
    for (const phone of phones) await thumb(phone.page);
    await sleep(200);
  }
  check(
    "with nobody touching the TV, the show runs itself through three whole games",
    intros >= 4,
    `${Math.round((Date.now() - started) / 1000)}s, ${beats.size} reveals, longest wait ${Math.round(longest / 1000)}s in ${longestAt}`,
  );

  check(
    "thumbs threw parcels, hid, searched, wrote sales pitches and took boxes",
    ["throw-", "hide-submit", "seek-", "pitch-submit", "take-"].every((t) => tapped.has(t)),
    [...tapped].join(", "),
  );

  // Space still skips ahead, and P still holds everything.
  const before = await tvState(tv.page);
  await tv.page.keyboard.press("p");
  await tv.page.waitForFunction(() => /paused/i.test(document.body.innerText), undefined, { timeout: 8000 }).catch(() => {});
  await sleep(16_000);
  const held = await tvState(tv.page);
  check("P holds a show that runs itself", held.seq === before.seq, `step ${before.seq} then ${held.seq}`);
  await shot(tv.page, shots, "auto-paused");
  await tv.page.keyboard.press("p");
  await sleep(500);
  await tv.page.keyboard.press("Space");
  await tv.page
    .waitForFunction((seq) => Number(document.querySelector('[data-testid="tv"]')?.getAttribute("data-seq")) > seq, held.seq, { timeout: 4000 })
    .catch(() => {});
  check("Space still skips ahead in a show that runs itself", (await tvState(tv.page)).seq > held.seq);
  for (const s of [tv, ...phones]) await s.ctx.close().catch(() => {});
}

/* ------------------------------------------------------------------ */
/* Scenario 3: a show put together by hand                             */
/* ------------------------------------------------------------------ */

/** The host picks the ages, the games and how many of each on the TV, and gets exactly that. */
async function chosen(browser: Browser, base: string, shots?: string): Promise<void> {
  const api = new Client(base);
  const room = await setupRoom(api, ["Ethan", "Maya", "Sam", "Priya"]);
  const now = () => api.view(room.code, hostOf(room));
  const tv = await openTv(browser, "tv:chosen", true);
  await tv.ctx.addInitScript(([code, token]) => localStorage.setItem(`ti:host:${code}`, token), [room.code, room.hostToken]);
  await tv.page.goto(`${base}/host/${room.code}`, { waitUntil: "networkidle" });
  const phone = await openPhone(browser, "phone:chosen");
  await phone.ctx.addInitScript(([code, json]) => localStorage.setItem(`ti:seat:${code}`, json), [room.code, JSON.stringify(room.seats[0])]);
  await phone.page.goto(`${base}/play/${room.code}`, { waitUntil: "networkidle" });

  await tv.page.getByTestId("host-settings").click();
  const sheet = tv.page.getByRole("dialog", { name: "Tonight's show" });
  const press = (name: string | RegExp) => sheet.getByRole("button", { name, exact: true }).click();
  await press(/^5 and up/i);
  await sleep(900);
  const kids = (await now()).settings;
  check(
    "choosing 5 and up brings the kids' settings along",
    kids.ages === "kids" && kids.length === "short" && kids.pace === "relaxed" && !kids.prophecy && !kids.styles.includes("dilemma"),
    `${kids.length}, ${kids.pace}, ${kids.styles.length} games`,
  );
  await shot(tv.page, shots, "chosen-kids");

  await press(/i'll pick/i);
  await press("Nothing");
  check("with no games picked, the sheet says what is missing", /at least one game/i.test(await sheet.getByTestId("show-total").innerText()));
  await tv.page.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached", timeout: 5000 });
  check("and there is no starting a show without a game in it", await tv.page.getByTestId("host-start").isDisabled());

  // As fast as a finger goes, and then straight to Start, with the last taps still on their way.
  await tv.page.getByTestId("host-settings").click();
  for (const [kind, taps] of [["sort", 5], ["read", 4]] as const) for (let i = 0; i < taps; i++) await sheet.getByTestId(`more-${kind}`).click();
  await sheet.getByTestId("less-sort").click();
  await press("2");
  await press(/i press next/i);
  check("the count and the total keep up with the taps", (await sheet.getByTestId("count-sort").innerText()) === "4" && /9 rounds/.test(await sheet.getByTestId("show-total").innerText()));
  await shot(tv.page, shots, "chosen-picks");
  await tv.page.keyboard.press("Escape");
  await tv.page.keyboard.press("Enter");
  await tv.page.waitForFunction(() => document.querySelector('[data-testid="tv"]')?.getAttribute("data-stage") !== "lobby", undefined, { timeout: 15_000 });
  const { settings } = await now();
  check("a show started right after the last tap has everything in it", JSON.stringify(settings.amounts) === JSON.stringify({ read: 4, sort: 4 }) && settings.streak === 2 && !settings.auto, JSON.stringify(settings.amounts));

  const order: string[] = [];
  let at = 0;
  const says = { row: false, second: false, phone: false };
  await drive(api, room, (v) => v.stage === "done", {
    pace: 120,
    onView: (v) => {
      if (v.stage !== "intro" || !v.intro || v.intro.kind === "board") return;
      if (v.progress.question === at) return;
      at = v.progress.question;
      order.push(v.intro.kind);
    },
    before: async (v) => {
      if (v.stage !== "intro") return;
      // Let the screens catch up with the bots.
      await tv.page.waitForFunction((seq) => Number(document.querySelector('[data-testid="tv"]')?.getAttribute("data-seq")) >= seq, v.seq, { timeout: 5000 });
      const text = await tv.page.locator("body").innerText();
      if (/2 rounds in a row/i.test(text)) says.row = true;
      if (/2 of 2 in a row/i.test(text)) {
        if (says.second) return;
        says.second = true;
        says.phone = await phone.page.getByText(/2 of 2 in a row/i).waitFor({ timeout: 5000 }).then(() => true, () => false);
        await shot(tv.page, shots, "chosen-second-round");
        await shot(phone.page, shots, "chosen-second-round-phone");
      }
    },
  });
  const count = (kind: string) => order.filter((k) => k === kind).length;
  const ending = order.pop();
  const pairs = order.filter((_, i) => i % 2 === 0).every((k, i) => order[i * 2 + 1] === k);
  check("the show plays what was picked, two in a row, and then the closing act", ending === "detector" && order.length === 8 && count("sort") === 4 && count("read") === 4 && pairs, [...order, ending].join(", "));
  check("the TV and the phones say which round of the run it is", says.row && says.second && says.phone, JSON.stringify(says));
  for (const s of [tv, phone]) await s.ctx.close().catch(() => {});
}

/* ------------------------------------------------------------------ */
/* Scenario 4: nobody answers anything                                 */
/* ------------------------------------------------------------------ */

async function silent(browser: Browser, base: string, shots?: string): Promise<void> {
  const api = new Client(base);
  const room = await setupRoom(api, ["Ethan", "Maya", "Sam"], { length: "short", prophecy: true, auto: false });
  const tv = await openTv(browser, "tv:silent", true);
  await tv.ctx.addInitScript(([code, token]) => localStorage.setItem(`ti:host:${code}`, token), [room.code, room.hostToken]);
  await tv.page.goto(`${base}/host/${room.code}`, { waitUntil: "networkidle" });
  await tv.page.getByTestId("host-start").click();

  const deadline = Date.now() + 4 * 60_000;
  let shotWinner = false;
  while (Date.now() < deadline) {
    const state = await tvState(tv.page);
    if (state.stage === "done") break;
    if (state.stage === "finale" && !shotWinner && /champion|winner|wins/i.test(await tv.page.locator("body").innerText())) {
      shotWinner = true;
      await sleep(1200);
      await shot(tv.page, shots, "silent-winner");
    }
    if (!(await pressNext(tv.page))) await tv.page.keyboard.press("s");
    await sleep(120);
  }
  const end = await tvState(tv.page);
  check("a game where nobody answers still runs to the end, by keyboard alone", end.stage === "done");
  const view = await api.view(room.code, hostOf(room));
  const scores = view.players.filter((p) => p.role === "player").map((p) => p.score);
  check("staying silent earns nothing", scores.every((s) => s === 0), `scores: ${scores.join(", ")}`);
  check("a three-way tie is shared, not broken at random", view.players.filter((p) => p.role === "player").every((p) => p.rank === 1), `ranks: ${view.players.map((p) => p.rank).join(", ")}`);
  await sleep(1200);
  await shot(tv.page, shots, "silent-done");
  await tv.ctx.close();
}

/* ------------------------------------------------------------------ */
/* Scenario 5: a full house, a watcher, a whole long game, play again   */
/* ------------------------------------------------------------------ */

async function fullHouse(browser: Browser, base: string, shots?: string): Promise<void> {
  const api = new Client(base);
  const room: Room = await setupRoom(api, 10, { length: "full", prophecy: true, auto: false });
  const tv = await openTv(browser, "tv:full", true);
  await tv.ctx.addInitScript(([code, token]) => localStorage.setItem(`ti:host:${code}`, token), [room.code, room.hostToken]);
  await tv.page.goto(`${base}/host/${room.code}`, { waitUntil: "networkidle" });

  const watcher = await openPhone(browser, "phone:eleventh");
  const watcherId = await joinOnPhone(watcher.page, base, room.code, "Eleven", "link");
  const lobby = await api.view(room.code, hostOf(room));
  const eleventh = lobby.players.find((p) => p.id === watcherId);
  check("the eleventh person joins as audience", eleventh?.role === "audience", `role: ${eleventh?.role}`);
  await shot(watcher.page, shots, "full-audience-phone");
  await shot(tv.page, shots, "full-lobby");

  // One seat is a real phone screen that never answers (someone who wandered off);
  // the other nine are bots. The host skips whatever the idle seat leaves open.
  const seat = room.seats[0];
  const phone = await openPhone(browser, `phone:${seat.name}`);
  await phone.ctx.addInitScript(([code, json]) => localStorage.setItem(`ti:seat:${code}`, json), [room.code, JSON.stringify(seat)]);
  await phone.page.goto(`${base}/play/${room.code}`, { waitUntil: "networkidle" });
  check("a stored seat opens straight into the game", (await phoneMe(phone.page)) === seat.id);

  const bots = room.seats.slice(1);
  const botRoom: Room = { ...room, seats: bots };
  let steps = 0;
  const kinds = new Set<string>();
  const subs = new Set<string>();
  const started = Date.now();
  const final = await drive(api, botRoom, (v) => v.stage === "done", {
    pace: 100,
    onView: (v) => {
      steps++;
      if (v.round) {
        kinds.add(v.round.kind);
        const sub = (v.round as { sub?: string }).sub;
        if (sub) subs.add(`${v.round.kind}.${sub}`);
      }
    },
  });
  check("a ten-player full game plays to the end with a TV and a phone watching", final.stage === "done", `${steps} steps in ${Math.round((Date.now() - started) / 1000)}s; rounds: ${[...kinds].join(", ")}; ${[...subs].join(", ")}`);
  await tv.page.waitForFunction(() => document.querySelector('[data-testid="tv"]')?.getAttribute("data-stage") === "done", undefined, { timeout: 20_000 });
  await sleep(1500);
  await shot(tv.page, shots, "full-done");
  await shot(phone.page, shots, "full-done-phone");

  await tv.page.getByTestId("host-again").click();
  await tv.page.waitForFunction(() => document.querySelector('[data-testid="tv"]')?.getAttribute("data-stage") === "lobby", undefined, { timeout: 15_000 });
  const again = await api.view(room.code, hostOf(room));
  check(
    "Play again returns everyone to the lobby with scores cleared",
    again.stage === "lobby" && again.players.filter((p) => p.role === "player").length === 10 && again.players.every((p) => p.score === 0),
    `game number ${again.gameNo}`,
  );

  // The host removes a player; that phone is sent back to the join screen.
  const kick = await api.act(room.code, hostOf(room), { type: "kick", pid: seat.id });
  check("the host can remove a player", kick.status === 200);
  await phone.page.getByTestId("name-input").waitFor({ timeout: 20_000 }).catch(() => {});
  check("a removed player's phone returns to the join screen", (await phone.page.getByTestId("name-input").count()) > 0);
  await shot(phone.page, shots, "full-kicked-phone");

  for (const s of [tv, watcher, phone]) await s.ctx.close().catch(() => {});
}

/* ------------------------------------------------------------------ */
/* Scenario 6: wrong turns                                             */
/* ------------------------------------------------------------------ */

async function wrongTurns(browser: Browser, base: string, shots?: string): Promise<void> {
  const phone = await openPhone(browser, "phone:lost");
  await phone.page.goto(`${base}/play/ZZZZ`, { waitUntil: "networkidle" });
  await sleep(800);
  const text = await phone.page.locator("body").innerText();
  check("a wrong room code on a phone gets a clear message and a way back", /code|ended|no game/i.test(text) && (await phone.page.locator('a[href="/"]').count()) > 0, text.replace(/\s+/g, " ").slice(0, 90));
  await shot(phone.page, shots, "wrong-code-phone");

  await phone.page.goto(`${base}/play/12`, { waitUntil: "networkidle" });
  await sleep(500);
  check("a malformed code doesn't crash the page", (await phone.page.locator("body").innerText()).length > 0);

  const tv = await openTv(browser, "tv:lost", true);
  await tv.page.goto(`${base}/host/ZZZZ`, { waitUntil: "networkidle" });
  await sleep(800);
  const tvText = await tv.page.locator("body").innerText();
  check("a wrong room code on the TV gets a clear message", /code|ended|no game|room/i.test(tvText), tvText.replace(/\s+/g, " ").slice(0, 90));
  await shot(tv.page, shots, "wrong-code-tv");

  // A second screen opens the TV page without the host's key: it may watch, not drive.
  const api = new Client(base);
  const room = await setupRoom(api, 3);
  await tv.page.goto(`${base}/host/${room.code}`, { waitUntil: "networkidle" });
  await sleep(800);
  check("a TV page without the host's key can watch but has no Start button", (await tv.page.getByTestId("host-start").count()) === 0 && (await tv.page.getByTestId("room-code").count()) > 0);
  await shot(tv.page, shots, "spectator-tv");

  const rules = await phone.page.goto(`${base}/rules`, { waitUntil: "networkidle" });
  check("the rules page loads", rules?.status() === 200 && /Fib/i.test(await phone.page.locator("body").innerText()));
  await shot(phone.page, shots, "rules-phone");

  await phone.ctx.close();
  await tv.ctx.close();
}

/* ------------------------------------------------------------------ */
/* Runner                                                              */
/* ------------------------------------------------------------------ */

async function main() {
  const a = args();
  const server = a.base ? { base: a.base.replace(/\/+$/, ""), stop: () => {} } : await startServer(a.port ? Number(a.port) : await freePort());
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, headless: !a.headed, args: ["--no-sandbox"] });
  const scenarios: Record<string, [string, (b: Browser, base: string, shots?: string) => Promise<void>]> = {
    night: ["A night of several games in one room", night],
    bar: ["Four phones at a bar, and no TV", bar],
    house: ["Signing in as a family", house],
    clumsy: ["Clumsy fingers, lost answers, and a TV with no mouse", clumsy],
    hands: ["Phones held by hands, and a TV that was reloaded", hands],
    family: ["A family game through the real screens", family],
    auto: ["The show runs itself", handsFree],
    chosen: ["A show put together by hand", chosen],
    silent: ["Nobody answers anything", silent],
    full: ["A full house, a whole long game, then again", fullHouse],
    wrong: ["Wrong turns", wrongTurns],
  };
  const started = Date.now();
  try {
    for (const [key, [title, run]] of Object.entries(scenarios)) {
      if (a.only && a.only !== key) continue;
      scenario = title;
      console.log(`\n${title}`);
      try {
        await run(browser, server.base, a.shots);
      } catch (err) {
        check("the scenario ran to completion", false, err instanceof Error ? err.message.split("\n")[0] : String(err));
      }
    }
  } finally {
    await browser.close();
    server.stop();
  }

  scenario = "Across every screen";
  console.log(`\n${scenario}`);
  check("no page crashed, logged an error, or got a server error", trouble.length === 0, trouble.length ? `${trouble.length} problems` : `${received.length} room views received`);
  for (const line of trouble.slice(0, 20)) console.log(`        ${line}`);
  const humanPace = scenarios.family[0];
  const elsewhere = [...throttled].filter(([name]) => name !== humanPace).reduce((sum, [, n]) => sum + n, 0);
  if (!a.only || a.only === "family") {
    check("screens played at a human pace were never told to slow down", !throttled.get(humanPace), `${throttled.get(humanPace) ?? 0} in the family game; ${elsewhere} in the bot-speed scenarios`);
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed in ${Math.round((Date.now() - started) / 1000)}s`);
  for (const f of failed) console.log(`  FAILED: ${f.scenario}: ${f.name}${f.note ? ` (${f.note})` : ""}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
