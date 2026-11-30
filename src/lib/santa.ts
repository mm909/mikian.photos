/* No Node imports here: the member page's client code reads the limits
 * below, so this file runs in a browser too. Randomness is Web Crypto,
 * which Node has as globalThis.crypto. */

/** A uniform integer in [0, n), from Web Crypto (rejection, no modulo bias). */
function randomInt(n: number): number {
  const lim = Math.floor(0x100000000 / n) * n;
  const a = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(a);
  while (a[0] >= lim);
  return a[0] % n;
}

/* SECRET SANTA (owner, 2026-11-29, by voice: "I need a Secret Santa
 * application. Really simple. I'm going to give it a list of email
 * addresses and names, and then I want the email sent out with here's who
 * you have and a link to go fill out what you want"). For his family.
 *
 * The pages live at /santa on this site for now. The owner wants the app on
 * its own domain, which is not set up yet: every link the app hands out is
 * built off SANTA_BASE_URL below, never off the request's host, so pointing
 * a domain at it later is a change here plus a host rewrite in
 * src/middleware.ts (see the TODO there) — nothing in the pages moves. */

/** Where the links in the emails point. Override with the SANTA_BASE_URL
 * env var once the Secret Santa domain is set up. No trailing slash. */
export const SANTA_BASE_URL = (process.env.SANTA_BASE_URL || "https://mikianmusser.com").replace(/\/+$/, "");

/** The path the member pages sit at on SANTA_BASE_URL. When the own domain
 * is pointed here with a rewrite of / onto /santa, set SANTA_PATH_PREFIX to
 * "" so the links read https://<domain>/<token>. */
export const SANTA_PATH_PREFIX = process.env.SANTA_PATH_PREFIX ?? "/santa";

export function memberLink(token: string): string {
  return `${SANTA_BASE_URL}${SANTA_PATH_PREFIX}/${token}`;
}

/** A long random url-safe key: 24 bytes → 32 base64url characters. */
export function newToken(): string {
  const b = new Uint8Array(24);
  globalThis.crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Tokens are exactly what newToken makes; anything else is a 404 without a
 * database read. */
export function isTokenShape(t: string): boolean {
  return /^[A-Za-z0-9_-]{32}$/.test(t);
}

export const NAME_MAX = 60;
export const EMAIL_MAX = 200;
export const WANTS_MAX = 4000;
export const GROUP_NAME_MAX = 80;

export function cleanName(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, NAME_MAX) : "";
}

export function cleanEmail(v: unknown): string {
  return typeof v === "string" ? v.trim().toLowerCase().slice(0, EMAIL_MAX) : "";
}

export function isEmail(e: string): boolean {
  return /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(e);
}

export type ParsedLine = { name: string; email: string };
export type ParseResult = { people: ParsedLine[]; errors: string[] };

/**
 * The pasted list: one person per line, "Name, email". Also takes
 * "Name <email>", "email, Name" and a tab between the two, since a list
 * copied out of a spreadsheet or a contacts app comes several ways. Blank
 * lines are skipped; a repeated email is an error.
 */
export function parsePeople(text: string): ParseResult {
  const people: ParsedLine[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    let name = "";
    let email = "";
    const angle = line.match(/^(.*?)<\s*([^>]+?)\s*>\s*$/);
    if (angle) {
      name = angle[1];
      email = angle[2];
    } else {
      const parts = line.split(/[,\t;]/).map((p) => p.trim()).filter(Boolean);
      const at = parts.findIndex((p) => p.includes("@"));
      if (at >= 0) {
        email = parts[at];
        name = parts.filter((_, j) => j !== at).join(" ");
      }
    }
    const n = cleanName(name.replace(/^["']|["']$/g, ""));
    const e = cleanEmail(email);
    if (!n || !isEmail(e)) {
      errors.push(`Line ${i + 1}: "${line}" — expected "Name, email"`);
      return;
    }
    if (seen.has(e)) {
      errors.push(`Line ${i + 1}: ${e} is on the list twice`);
      return;
    }
    seen.add(e);
    people.push({ name: n, email: e });
  });
  return { people, errors };
}

/**
 * The draw: a random derangement — a shuffle in which nobody lands on
 * themselves. Returns `to` where ids[i] gives to to[i]. Rejection sampling
 * (shuffle, retry on any fixed point) is uniform over all derangements and
 * takes about e ≈ 2.7 shuffles on average; a single big cycle is NOT
 * required, so two people can have each other in a group of four. Needs at
 * least two people. `rand(n)` is a uniform integer in [0, n), crypto by
 * default; tests pass their own.
 */
export function derange<T>(ids: readonly T[], rand: (n: number) => number = (n) => randomInt(n)): T[] {
  if (ids.length < 2) throw new Error("A draw needs at least two people.");
  for (;;) {
    const p = ids.slice();
    for (let i = p.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [p[i], p[j]] = [p[j], p[i]];
    }
    if (p.every((v, i) => v !== ids[i])) return p;
  }
}

/** The email each person gets: who they have and their link. */
export function santaEmail(opts: { name: string; giftTo: string; groupName: string; link: string }): {
  subject: string;
  text: string;
  html: string;
} {
  const first = opts.name.split(" ")[0] || opts.name;
  const subject = `Secret Santa: you have ${opts.giftTo}`;
  const text =
    `Hi ${first},\n\n` +
    `Names are drawn for ${opts.groupName}. You have ${opts.giftTo}.\n\n` +
    `Here is your page — write down what you'd like, see ${opts.giftTo}'s list, and everyone else's:\n` +
    `${opts.link}\n\n` +
    `Keep it secret. Merry Christmas!\n`;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const html =
    `<div style="font-family:Georgia,'Times New Roman',serif;color:#2b2118;font-size:17px;line-height:1.5;max-width:480px">` +
    `<p>Hi ${esc(first)},</p>` +
    `<p>Names are drawn for ${esc(opts.groupName)}. You have <strong>${esc(opts.giftTo)}</strong>.</p>` +
    `<p>Here is your page — write down what you'd like, see ${esc(opts.giftTo)}'s list, and everyone else's:</p>` +
    `<p><a href="${esc(opts.link)}" style="display:inline-block;background:#8e2a21;color:#fbf6ec;padding:10px 18px;border-radius:6px;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:15px">Open my Secret Santa page</a></p>` +
    `<p style="font-size:13px;color:#6b5d4f">${esc(opts.link)}</p>` +
    `<p>Keep it secret. Merry Christmas!</p>` +
    `</div>`;
  return { subject, text, html };
}
