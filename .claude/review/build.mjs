// THE REVIEW FEED'S BUILD: node .claude/review/build.mjs
// Reads entries/*.json, checks them, writes feed.json (what index.html draws), and prints the next free
// figure, decision and question numbers. See README.md.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, "entries");
const KINDS = new Set(["review", "live", "note"]);
const errors = [];
const entries = [];
for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  let e;
  try {
    e = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
  } catch (err) {
    errors.push(`${name}: not JSON (${err.message})`);
    continue;
  }
  const id = name.replace(/\.json$/, "");
  if (e.id !== id) errors.push(`${name}: "id" must be "${id}"`);
  if (!/^[a-z0-9-]+$/.test(id)) errors.push(`${name}: the name is lower-case letters, digits and hyphens`);
  if (!e.at || Number.isNaN(Date.parse(e.at))) errors.push(`${name}: "at" must be a date and time (2026-12-16T17:40:00-08:00)`);
  if (!KINDS.has(e.kind)) errors.push(`${name}: "kind" is review, live or note`);
  for (const k of ["title", "topic", "chat"]) if (!e[k] || typeof e[k] !== "string") errors.push(`${name}: "${k}" is missing`);
  for (const f of e.figures ?? []) {
    if (!Number.isInteger(f.n)) errors.push(`${name}: a figure has no whole number`);
    if (!f.img || !fs.existsSync(path.join(here, f.img))) errors.push(`${name}: Fig. ${f.n}: no image at ${f.img}`);
  }
  entries.push(e);
}

// One number, once: a figure, a decision and a question each have their own run.
const runs = { Fig: "figures", D: "decisions", Q: "questions" };
const next = {};
for (const [label, key] of Object.entries(runs)) {
  const seen = new Map();
  for (const e of entries)
    for (const x of e[key] ?? []) {
      if (seen.has(x.n)) errors.push(`${label} ${x.n} is used twice: ${seen.get(x.n)} and ${e.id}`);
      seen.set(x.n, e.id);
    }
  next[label] = Math.max(0, ...seen.keys()) + 1;
}
// Figures are also taken on sheets outside the feed: the register has the last word.
try {
  const reg = fs.readFileSync(path.join(here, "..", "FIGURES.md"), "utf8").match(/Next free number: \*\*(\d+)\*\*/);
  if (reg) next.Fig = Math.max(next.Fig, Number(reg[1]));
} catch {
  /* no register beside the feed */
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
entries.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || (a.id < b.id ? 1 : -1));
fs.writeFileSync(path.join(here, "feed.json"), JSON.stringify({ built: new Date().toISOString(), entries }, null, 1) + "\n");
console.log(`${entries.length} entries -> feed.json`);
console.log(`next free: Fig. ${next.Fig} · D${next.D} · Q${next.Q}`);
