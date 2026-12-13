import { createHmac, randomInt, timingSafeEqual } from "crypto";

/* SIGN IN WITH AN EMAIL CODE (owner, 2026-12-12: a rower whose first account was made with
 * another email "only [has] one option to log in on the app and that's Apple log in ... I don't
 * think it is possible to log in with like a Yahoo account"; "if there's any way we can reduce the
 * number of duplicates"). Any address, Google's or not: the app asks for an email, we send six
 * digits, the rower types them back, and they are in as the account that already has that email,
 * or a new one. Nothing is stored: the app holds a TICKET, the email, when it runs out and a
 * keyed hash of the code, signed with NEXTAUTH_SECRET. Ten minutes; guesses are rate-limited per
 * email by the route. */

const TEN_MIN = 10 * 60_000;
const secret = () => {
  const s = process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("NEXTAUTH_SECRET missing");
  return s;
};
const mac = (s: string) => createHmac("sha256", secret()).update(s).digest("base64url");

export const cleanEmail = (raw: unknown): string | null => {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200 ? e : null;
};

export function newCode(email: string): { code: string; ticket: string } {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const exp = Date.now() + TEN_MIN;
  const body = Buffer.from(JSON.stringify({ e: email, x: exp, h: mac(`code|${email}|${exp}|${code}`) })).toString("base64url");
  return { code, ticket: `${body}.${mac(`ticket|${body}`)}` };
}

/* The email the ticket was made for, when the code matches and it has not run out. */
export function checkCode(ticket: unknown, code: unknown): { email: string } | { error: string } {
  if (typeof ticket !== "string" || typeof code !== "string") return { error: "Type the code from the email." };
  const [body, sig] = ticket.split(".");
  if (!body || !sig || !same(sig, mac(`ticket|${body}`))) return { error: "Ask for a new code." };
  let t: { e: string; x: number; h: string };
  try {
    t = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return { error: "Ask for a new code." };
  }
  if (Date.now() > t.x) return { error: "That code ran out. Ask for a new one." };
  const c = code.replace(/\D/g, "");
  if (c.length !== 6 || !same(t.h, mac(`code|${t.e}|${t.x}|${c}`))) return { error: "That code isn't right." };
  return { email: t.e };
}

/* The address a ticket names, read without checking it: what the guesses are counted against. */
export function ticketEmail(ticket: unknown): string {
  try {
    return String(JSON.parse(Buffer.from(String(ticket).split(".")[0] ?? "", "base64url").toString("utf8")).e ?? "").slice(0, 200);
  } catch {
    return "";
  }
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
