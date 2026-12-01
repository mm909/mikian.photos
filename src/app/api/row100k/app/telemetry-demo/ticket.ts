import { createHmac, timingSafeEqual } from "node:crypto";

/* A PASS TO THE TELEMETRY DEMO, ten minutes long. The app's own sign-in is
 * a bearer token the phone's browser sheet does not carry, so an admin's
 * app asks for a pass (../telemetry-ticket) and opens the demo with it; the
 * pass is the expiry and a signature over it, nothing about the account. */
const LIFE_MS = 10 * 60 * 1000;
const key = () => process.env.NEXTAUTH_SECRET ?? "";
const sign = (exp: number) => createHmac("sha256", key()).update(`telemetry-demo:${exp}`).digest("base64url");

export function newTicket(now = Date.now()): string {
  const exp = now + LIFE_MS;
  return `${exp}.${sign(exp)}`;
}

export function ticketOk(k: string | null, now = Date.now()): boolean {
  if (!k || !key()) return false;
  const [e, sig] = k.split(".");
  const exp = Number(e);
  if (!Number.isFinite(exp) || exp < now || exp > now + LIFE_MS + 60_000 || !sig) return false;
  const want = Buffer.from(sign(exp));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}
