/* THE APP LANDING PAGE'S SCREENSHOTS, SHOT AGAIN FROM THE APP ITSELF.
 *
 * The weekly run, from the repository root:
 *   node scripts/landing-shots.mjs            look first: stage, compare, nothing in public/ changes
 *   node scripts/landing-shots.mjs --write    then copy the staged webps over public/row100k/app-landing/
 * Other flags: --only=board,bests   --url=http://localhost:8081 (an Expo web already running, started
 * with EXPO_PUBLIC_API=https://www.rowtember.com)   --row=<row id> (the row picture;
 * otherwise rower 001's latest 5,000 m with telemetry)   --month=2026-09 (the board's month; otherwise
 * the month we are in)   --keep (leave Expo running when this script started it).
 *
 * What it does: starts Expo web for mobile/ on a free port with EXPO_PUBLIC_API=https://www.rowtember.com
 * in THE CHILD PROCESS'S ENV, so every screen reads PRODUCTION, signed out; starts a headless Chrome of
 * its own (a temporary profile, --disable-web-security so the dev page may read the live API) and drives
 * it over the DevTools protocol (Node 22's WebSocket and fetch, no puppeteer); opens each screen through
 * the app's development-only ?shot= deep link (mobile/App.tsx), at 390 x 844 CSS px and device scale 2,
 * hides the floating tab bar and the scrollbars, and shoots. Python PIL turns each shot into a webp at
 * the old file's exact pixel size and draws an old | new PNG per picture and one contact sheet, all in
 * .landing-shots/<date>/ (git-ignored). Chrome is closed with Browser.close and the Expo it started is
 * stopped by its own process id; nothing is ever killed by name (the owner's own Chrome is running).
 *
 * IT NEVER WRITES A .env* FILE, and neither should anyone running it: an over-the-air app publish
 * bundles mobile/.env.local, and an EXPO_PUBLIC_API left there would point every phone at the wrong
 * server. The server is set in the Expo child's environment only.
 *
 * Rower 001 is the owner's own account; he cleared it for any picture (src/app/row100k/app/page.tsx).
 *
 * THE ANALYTICS PICTURES (owner, 2026-12-01: "we need more on the analytics after a row ... more of
 * our stat pages ... show them in a carousel ... vertical screens"): a-* off one row's analytics and
 * p-* off rower 001's stats tab. Each is shot in one tall window (390 x TALL) and cut to a phone's
 * screen at a heading, the app's own top bar laid over its head, so every one shows the bar. The p-*
 * read only public data. The a-* need the row's stroke record, which signed out the app never gets:
 *   node --env-file=<a .env with DATABASE_URL> scripts/landing-doc.mjs --row=<row id>   (read-only)
 *   node scripts/landing-shots.mjs --doc=.landing-shots/doc-<row id>.json --only=a-analytics,...
 * Without --doc the a-* are left out. Not shootable signed out at all: the ROWER TYPE quadrant and the
 * against-everyone cards of a row (the field's figures, api/row100k/app/field, are for a signed-in
 * rower); those are shot by hand from the app, or stay off the page.
 *
 * NOT SHOT HERE, and why (src/app/row100k/app/page.tsx says how they were made):
 *  - live-show, live-race, live-pace (.mp4 clips and their .webp posters): recorded off a row in
 *    progress on the live screens, which need a PM5 or a demo row played through; not a signed-out screen.
 *    The race is to be recorded again (owner, 2026-12-01: "we need to redo the race").
 *  - stk-* (stickers on his row photos) and poster-mine / poster-month: drawn 2026-11-28 against a LOCAL
 *    copy of the database through the share menu, which needs the rower signed in as himself.
 *  - coaching.webp: the COACHING block of a saved row's analytics (mobile/src/screens/Review.tsx),
 *    cropped. The stroke data behind it is sent only to the row's rower or an admin
 *    (api/row100k/app/row: `full`), so signed out the row page has no analytics to shoot. Shoot it by
 *    hand from the app signed in as rower 001: a 5,000 m row with telemetry, the block 360 CSS px wide
 *    from the "Coaching" eyebrow down, at device scale 2 (720 x 1368). Then cut to three items
 *    (owner, 2026-12-01): For a faster time, What's working, For the same speed on less effort, in
 *    that order, numbered 1 to 3 (720 x 864 as cut that day).
 *  - rankings.webp: in the folder, but the page does not use it.
 *  - icon.png: mobile/assets/icon.png, copied. */

import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const MOBILE = join(ROOT, "mobile");
const PUBLIC = join(ROOT, "public/row100k/app-landing");
const API = "https://www.rowtember.com";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const VIEW = { width: 390, height: 844, deviceScaleFactor: 2 };

/* THE PICTURES. name, the deep link (after ?), the file in public/row100k/app-landing, its pixel size
 * (the old file's; checked against it before writing), whether to hide the tab bar, and how long to let
 * the screen settle after the page loads. */
const SHOTS = [
  { name: "board", link: "shot=board", file: "board.webp", size: [780, 1688], hideTabs: true, wait: 6000 },
  { name: "feed", link: "shot=feed", file: "feed.webp", size: [780, 1688], hideTabs: true, wait: 8000 },
  { name: "bests", link: "shot=bests&num=1&best=fastest5000", file: "bests.webp", size: [780, 1688], hideTabs: true, wait: 6000 },
  { name: "row", link: "shot=row&id={ROW}", file: "row.webp", size: [780, 1688], hideTabs: true, wait: 7000 },
  { name: "profile", link: "shot=profile&num=1", file: "profile.webp", size: [780, 1688], hideTabs: true, wait: 15000 },
  /* `at`: the heading the screen is cut at (null: the top). `doc`: needs --doc. */
  { name: "a-analytics", link: "shot=row&id={ROW}", file: "a-analytics.webp", size: [780, 1688], hideTabs: true, wait: 9000, tall: true, at: "Analytics", doc: true },
  { name: "a-numbers", link: "shot=row&id={ROW}", file: "a-numbers.webp", size: [780, 1688], hideTabs: true, wait: 9000, tall: true, at: "The numbers", doc: true },
  { name: "a-steady", link: "shot=row&id={ROW}", file: "a-steady.webp", size: [780, 1688], hideTabs: true, wait: 9000, tall: true, at: "How steady", doc: true },
  { name: "a-rate", link: "shot=row&id={ROW}", file: "a-rate.webp", size: [780, 1688], hideTabs: true, wait: 9000, tall: true, at: "Rate and length", doc: true },
  { name: "a-splits", link: "shot=row&id={ROW}", file: "a-splits.webp", size: [780, 1688], hideTabs: true, wait: 9000, tall: true, at: "Splits", doc: true },
  { name: "p-stats", link: "shot=profile&num=1&sub=stats", file: "p-stats.webp", size: [780, 1688], hideTabs: true, wait: 15000, tall: true, at: null },
  { name: "p-bests", link: "shot=profile&num=1&sub=stats", file: "p-bests.webp", size: [780, 1688], hideTabs: true, wait: 15000, tall: true, at: "The bests" },
  { name: "p-steady", link: "shot=profile&num=1&sub=stats", file: "p-steady.webp", size: [780, 1688], hideTabs: true, wait: 15000, tall: true, at: "How steady" },
];
const TALL = 6000;
/* The app's top bar, in CSS px: laid over the head of every cut. */
const BAR = 54;

/* ---- flags ---- */
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (!m) throw new Error(`not a flag: ${a}`);
    return [m[1], m[2] ?? true];
  }),
);
const only = typeof args.only === "string" ? new Set(args.only.split(",").map((s) => s.trim())) : null;
const docFile = typeof args.doc === "string" ? resolve(args.doc) : null;
/* The doc is one row's: its row is the one the a-* show (doc-<row id>.json), unless --row says. */
if (docFile && typeof args.row !== "string") {
  const m = /doc-([^\\/]+)\.json$/.exec(docFile);
  if (m) args.row = m[1];
}
if (only && !docFile) for (const s of SHOTS) if (s.doc && only.has(s.name)) throw new Error(`${s.name} needs --doc (see the header)`);
const shots = SHOTS.filter((s) => (!only || only.has(s.name)) && (!s.doc || docFile));
if (only) for (const n of only) if (!SHOTS.some((s) => s.name === n)) throw new Error(`no picture named ${n}; the table has ${SHOTS.map((s) => s.name).join(", ")}`);
const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const OUT = join(ROOT, ".landing-shots", day);
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function freePort() {
  return new Promise((res, rej) => {
    const s = createServer();
    s.once("error", rej);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => res(port));
    });
  });
}
async function until(what, fn, ms) {
  const end = Date.now() + ms;
  for (;;) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {
      /* not yet */
    }
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(500);
  }
}

/* ---- the row the row and coaching pictures show ---- */
async function pickRow() {
  if (typeof args.row === "string") return args.row;
  const r = await fetch(`${API}/api/row100k/app/profile?num=1&m=all`).then((x) => x.json());
  const p = r.profile ?? r;
  const withTelemetry = new Set((p.ergRows ?? []).map((e) => e.entryId).filter(Boolean));
  const rows = p.logRows ?? [];
  const pick = rows.find((x) => x.meters === 5000 && withTelemetry.has(x.id)) ?? rows.find((x) => withTelemetry.has(x.id)) ?? rows[0];
  if (!pick) throw new Error("rower 001 has no rows to show");
  console.log(`row: ${pick.id} (${pick.title}, ${pick.dayStr}, ${pick.metersStr})`);
  return pick.id;
}

/* ---- the DevTools protocol, over one WebSocket ---- */
class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.wait = new Map();
    this.on = new Map();
    this.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.wait.has(m.id)) {
        const { res, rej } = this.wait.get(m.id);
        this.wait.delete(m.id);
        m.error ? rej(new Error(`${m.error.message}`)) : res(m.result);
      } else if (m.method && this.on.has(m.method)) {
        for (const f of this.on.get(m.method).splice(0)) f(m.params);
      }
    };
  }
  open() {
    return new Promise((res, rej) => {
      this.ws.onopen = res;
      this.ws.onerror = rej;
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => this.wait.set(id, { res, rej }));
  }
  once(method, ms = 120_000) {
    return new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error(`no ${method}`)), ms);
      if (!this.on.has(method)) this.on.set(method, []);
      this.on.get(method).push((p) => {
        clearTimeout(t);
        res(p);
      });
    });
  }
  async eval(expr) {
    const r = await this.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
}

/* What runs in the page before a shot: no floating tab bar, no scrollbars. The app's own bar is the
 * tablist holding the Feed and Stats tabs (a rower's page has a tablist of its own, which stays), and
 * what is hidden is the small floating box around it, never a whole page. */
const HIDE_TABS = `(() => {
  const bar = [...document.querySelectorAll('[role="tablist"]')].find((t) => t.querySelector('[aria-label="Feed"]') && t.querySelector('[aria-label="Stats"]'));
  let n = bar;
  while (n && n !== document.body) {
    const p = getComputedStyle(n).position;
    if ((p === "absolute" || p === "fixed") && n.getBoundingClientRect().height < 200) { n.style.visibility = "hidden"; return true; }
    n = n.parentElement;
  }
  if (bar) { bar.style.visibility = "hidden"; return true; }
  return false;
})()`;
const HIDE_SCROLLBARS = `(() => {
  const s = document.createElement("style");
  s.textContent = "*::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}*{scrollbar-width:none!important}";
  document.head.appendChild(s);
  return true;
})()`;

/* ---- the run ---- */
let expo = null;
let chrome = null;
let browser = null;
let profileDir = null;

function stopExpo() {
  if (!expo || expo.exitCode !== null || args.keep) return;
  /* by its own process id, the tree under it (npx -> node -> metro) */
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(expo.pid), "/T", "/F"], { stdio: "ignore" });
  else process.kill(-expo.pid, "SIGTERM");
}
async function stopChrome() {
  if (browser) {
    await browser.send("Browser.close").catch(() => null);
    browser = null;
  }
  if (chrome) await until("Chrome to close", () => chrome.exitCode !== null, 15_000).catch(() => console.warn("Chrome did not close by itself"));
  if (profileDir) rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
async function cleanUp() {
  await stopChrome().catch(() => null);
  stopExpo();
}
process.on("SIGINT", async () => {
  await cleanUp();
  process.exit(130);
});

async function startExpo() {
  if (typeof args.url === "string") return args.url.replace(/\/+$/, "");
  if (!existsSync(join(MOBILE, "node_modules", "expo"))) throw new Error("mobile/node_modules has no expo: run npm install in mobile/ first");
  const port = await freePort();
  console.log(`expo web: http://localhost:${port} (reading ${API})`);
  /* EXPO_PUBLIC_API here, in the child's env; never in a file. CI=1 keeps Expo from asking anything. */
  const env = { ...process.env, EXPO_PUBLIC_API: API, CI: "1", BROWSER: "none", EXPO_NO_TELEMETRY: "1" };
  expo = spawn(`npx expo start --port ${port}`, { cwd: MOBILE, env, shell: true, stdio: ["ignore", "pipe", "pipe"], detached: process.platform !== "win32" });
  let log = "";
  const keepLog = (d) => {
    log = (log + d).slice(-4000);
  };
  expo.stdout.on("data", keepLog);
  expo.stderr.on("data", keepLog);
  const url = `http://localhost:${port}`;
  await until("Expo to serve", async () => {
    if (expo.exitCode !== null) throw Object.assign(new Error(`Expo stopped:\n${log}`), { fatal: true });
    return (await fetch(url)).ok;
  }, 180_000).catch((e) => {
    throw new Error(`${e.message}\n${log}`);
  });
  return url;
}

async function startChrome() {
  const port = await freePort();
  profileDir = mkdtempSync(join(tmpdir(), "landing-shots-chrome-"));
  chrome = spawn(CHROME, [`--headless=new`, `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`, "--no-first-run", "--disable-gpu", "--disable-web-security", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
  const ver = await until("Chrome's DevTools", async () => (await fetch(`http://127.0.0.1:${port}/json/version`)).json(), 30_000);
  browser = new Cdp(ver.webSocketDebuggerUrl);
  await browser.open();
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const pg = pages.find((p) => p.type === "page");
  const page = new Cdp(pg.webSocketDebuggerUrl);
  await page.open();
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Emulation.setDeviceMetricsOverride", { ...VIEW, mobile: true });
  /* The row's stroke record, there before the app reads its ?shot= link (mobile/App.tsx shotNav). */
  if (docFile) await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__SHOT_DOC = ${readFileSync(docFile, "utf8")};` });
  return page;
}

async function go(page, url) {
  const loaded = page.once("Page.loadEventFired", 240_000);
  await page.send("Page.navigate", { url });
  await loaded;
}

async function shoot(page, base, s, row) {
  const link = s.link.replace("{ROW}", encodeURIComponent(row));
  await page.send("Emulation.setDeviceMetricsOverride", { ...VIEW, height: s.tall ? TALL : VIEW.height, mobile: true });
  await go(page, `${base}/?${link}`);
  await until("the app to draw", () => page.eval(`!!document.querySelector('[role="tablist"]')`), 120_000);
  await sleep(s.wait);
  /* the pictures in view, loaded (a few seconds at most) */
  await until("images", () => page.eval(`[...document.images].every((i) => i.complete)`), 10_000).catch(() => console.warn(`  ${s.name}: some images still loading`));
  await page.eval(HIDE_SCROLLBARS);
  if (s.hideTabs && !(await page.eval(HIDE_TABS))) console.warn(`  ${s.name}: no tab bar found to hide`);
  await sleep(400);
  /* A cut: where its heading sits, the one actually on top at that spot (the screens under a page
   * are laid out too). The cut starts a little above it, under the top bar. */
  let cut = null;
  if (s.tall) {
    const y = s.at === null ? BAR : await page.eval(`(() => {
      const want = ${JSON.stringify(String(s.at).toLowerCase())};
      let best = null;
      let inView = null;
      for (const e of document.querySelectorAll("div,span")) {
        if ((e.textContent || "").trim().toLowerCase() !== want) continue;
        const r = e.getBoundingClientRect();
        if (!r.height || r.left < 0 || r.left >= innerWidth) continue;
        if (inView === null || r.top < inView) inView = r.top;
        const top = document.elementFromPoint(r.left + 2, r.top + r.height / 2);
        if (!top || !(e.contains(top) || top.contains(e))) continue;
        if (best === null || r.top < best) best = r.top;
      }
      /* A swiped column (a rower's tabs) can sit under a layer that takes the touches. */
      return best ?? inView;
    })()`);
    if (y === null) throw new Error(`no heading "${s.at}" on the screen`);
    cut = { y: Math.max(BAR, Math.round(y) - 14), bar: BAR, h: VIEW.height, scale: VIEW.deviceScaleFactor };
  }
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  /* the words on the screen beside the picture, to read when a shot looks wrong */
  writeFileSync(join(OUT, `${s.name}.txt`), String(await page.eval(`document.body.innerText`)));
  const raw = join(OUT, `${s.name}.raw.png`);
  writeFileSync(raw, Buffer.from(shot.data, "base64"));
  return { raw, cut };
}

/* Python PIL: each raw shot to a webp at the old file's size, old | new per picture, one contact sheet. */
const PY = String.raw`
import json, sys
from PIL import Image, ImageDraw, ImageOps
m = json.load(open(sys.argv[1], encoding="utf-8"))
pairs = []
for s in m["shots"]:
    new = Image.open(s["raw"]).convert("RGB")
    c = s.get("cut")
    if c:
        k = c["scale"]; bar = c["bar"] * k; y = c["y"] * k; h = c["h"] * k
        out = Image.new("RGB", (new.width, h), "white")
        out.paste(new.crop((0, y, new.width, y + h - bar)), (0, bar))
        out.paste(new.crop((0, 0, new.width, bar)), (0, 0))
        new = out
    old = Image.open(s["old"]).convert("RGB") if s["old"] else None
    size = tuple(old.size) if old else tuple(s["size"])
    if old and size != tuple(s["size"]):
        print("note: %s is %sx%s, the table says %sx%s; the old size wins" % (s["name"], size[0], size[1], s["size"][0], s["size"][1]))
    new = ImageOps.fit(new, size, Image.LANCZOS)
    new.save(s["webp"], "WEBP", quality=82, method=6)
    lab = 44
    sbs = Image.new("RGB", (size[0] * 2 + 24, size[1] + lab), "white")
    d = ImageDraw.Draw(sbs)
    d.text((8, 12), "OLD  " + s["file"], fill="black")
    d.text((size[0] + 32, 12), "NEW  " + m["day"], fill="black")
    if old: sbs.paste(old, (0, lab))
    sbs.paste(new, (size[0] + 24, lab))
    sbs.save(s["sbs"])
    pairs.append(sbs)
    print("wrote", s["webp"])
if pairs:
    h = 900
    th = [p.resize((max(1, int(p.width * h / p.height)), h), Image.LANCZOS) for p in pairs]
    cols = 3
    rows = [th[i:i + cols] for i in range(0, len(th), cols)]
    W = max(sum(t.width for t in r) + 30 * (len(r) - 1) for r in rows)
    sheet = Image.new("RGB", (W + 40, len(rows) * (h + 30) + 10), (235, 235, 235))
    y = 20
    for r in rows:
        x = 20
        for t in r:
            sheet.paste(t, (x, y)); x += t.width + 30
        y += h + 30
    sheet.save(m["sheet"])
    print("contact sheet:", m["sheet"])
`;

try {
  const row = shots.some((s) => s.link.includes("{ROW}")) ? await pickRow() : "";
  if (typeof args.month === "string") {
    for (const s of shots) if (s.name === "board") s.link += `&month=${encodeURIComponent(args.month)}`;
  }
  const base = await startExpo();
  const page = await startChrome();
  /* the first open builds the bundle; give it its time once */
  console.log("building the web bundle...");
  await go(page, `${base}/?shot=board`);
  await until("the first bundle", () => page.eval(`!!document.querySelector('[role="tablist"]')`), 300_000);
  const done = [];
  for (const s of shots) {
    console.log(`shooting ${s.name}`);
    try {
      const { raw, cut } = await shoot(page, base, s, row);
      const old = join(PUBLIC, s.file);
      done.push({ ...s, raw, cut, old: existsSync(old) ? old : null, webp: join(OUT, s.file), sbs: join(OUT, `${s.name}.compare.png`) });
    } catch (e) {
      console.error(`  ${s.name} FAILED: ${e.message}`);
    }
  }
  await cleanUp();
  const manifest = join(OUT, "manifest.json");
  writeFileSync(manifest, JSON.stringify({ day, shots: done, sheet: join(OUT, "contact-sheet.png") }, null, 2));
  const py = spawnSync("python", ["-c", PY, manifest], { cwd: OUT, stdio: "inherit" });
  if (py.status !== 0) throw new Error("Python PIL failed (pip install pillow)");
  if (args.write) {
    for (const s of done) {
      copyFileSync(s.webp, join(PUBLIC, s.file));
      console.log(`copied ${s.file} -> public/row100k/app-landing/`);
    }
  } else {
    console.log(`\nStaged in ${OUT}. Nothing in public/ changed; look at the compare PNGs, then run again with --write.`);
  }
  if (done.length < shots.length) process.exitCode = 1;
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await cleanUp();
}
