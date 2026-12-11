// Renders shots.html's sections to PNGs in ./1.1 (node store/render.mjs from mobile/).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 2000, height: 3000 }, deviceScaleFactor: 1 });
await p.goto("file://" + path.join(here, "shots.html"));
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(500);
for (const id of await p.$$eval("section", (s) => s.map((x) => x.id))) {
  const name = id.replace(/^s-/, "iphone-").replace(/^b-/, "");
  await p.locator(`#${id}`).screenshot({ path: path.join(here, "1.1", `${name}.png`) });
  console.log(name);
}
await b.close();
