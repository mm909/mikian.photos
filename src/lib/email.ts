/**
 * Transactional email — Resend wrapper.
 *
 * Env vars:
 *   RESEND_API_KEY — required to actually send. When missing we log the
 *     intended payload and return ok=true, so local dev + Vercel previews
 *     don't 500 just because the key isn't provisioned.
 *   MAIL_FROM       — sender address, e.g. "Mikian.Photos <orders@mikian.photos>".
 *                     Defaults to onboarding@resend.dev which only works for
 *                     verified Resend accounts; production needs a real
 *                     domain-verified sender.
 *   MAIL_REPLY_TO   — optional reply-to, falls back to mikian.photos@gmail.com
 *                     so customers can email support directly.
 *
 * On send failure we log and swallow — payment must NOT roll back because
 * email is flaky. The order row is the source of truth; we surface
 * re-send buttons later from /admin if needed.
 */

import { Resend } from "resend";
import {
  renderReceiptHtml,
  renderReceiptText,
  type ReceiptInput,
} from "./receiptHtml";
import { formatOrderNumber } from "./orderId";

const DEFAULT_FROM = "Mikian.Photos <onboarding@resend.dev>";
const DEFAULT_REPLY_TO = "mikian.photos@gmail.com";

function fromAddr(): string {
  return process.env.MAIL_FROM || DEFAULT_FROM;
}

function replyTo(): string {
  return process.env.MAIL_REPLY_TO || DEFAULT_REPLY_TO;
}

/* The envelope every send here uses, for a page that shows a mail the way
 * it arrives (row100k/emails, 2026-09-27). Addresses only — never the key. */
export function mailEnvelope(): { from: string; replyTo: string; owner: string } {
  return { from: fromAddr(), replyTo: replyTo(), owner: process.env.OWNER_EMAIL || DEFAULT_REPLY_TO };
}

function getClient(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  return new Resend(key);
}

export type SendResult = { ok: true; id?: string } | { ok: false; error: string };

/**
 * Send a plain-text notification to the platform owner (e.g. a contact-form
 * submission). Returns ok=true when no Resend key is set (logs instead) so dev
 * doesn't 500. `replyToAddr` lets the owner reply straight to the sender.
 * `toOverride` routes the notification to a specific inbox instead of
 * OWNER_EMAIL (e.g. the /lasd26 crew call goes to the personal address).
 */
export async function sendOwnerNotification(
  subject: string,
  text: string,
  replyToAddr?: string,
  toOverride?: string | string[]
): Promise<SendResult> {
  const override = Array.isArray(toOverride)
    ? toOverride.length > 0
      ? toOverride
      : undefined
    : toOverride;
  const to = override || process.env.OWNER_EMAIL || "mikian.photos@gmail.com";
  const client = getClient();
  if (!client) {
    console.info(`[email] (no RESEND_API_KEY) owner notification "${subject}" → ${to}\n${text}`);
    return { ok: true };
  }
  try {
    const res = await client.emails.send({
      from: fromAddr(),
      to,
      replyTo: replyToAddr && replyToAddr.includes("@") ? replyToAddr : replyTo(),
      subject,
      text,
    });
    if (res.error) {
      return { ok: false, error: String(res.error.message ?? res.error) };
    }
    return { ok: true, id: res.data?.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function sendReceiptEmail(
  to: string,
  receipt: ReceiptInput
): Promise<SendResult> {
  const subject = `Your Mikian.Photos receipt — ${formatOrderNumber(receipt.orderNumber)}`;
  const html = renderReceiptHtml(receipt);
  const text = renderReceiptText(receipt);

  const client = getClient();
  if (!client) {
    console.info(
      `[email] RESEND_API_KEY not set — would send receipt for ${formatOrderNumber(receipt.orderNumber)} to ${to}\n` +
        `        from=${fromAddr()} subject="${subject}"`
    );
    return { ok: true };
  }

  // BCC the platform owner a copy of every receipt (their "a sale happened"
  // notification). Skip the bcc when the buyer IS the owner so they don't get
  // two copies of the same email.
  const owner = (process.env.OWNER_EMAIL || DEFAULT_REPLY_TO).toLowerCase().trim();
  const bcc = owner && owner !== to.toLowerCase().trim() ? [owner] : undefined;

  try {
    const res = await client.emails.send({
      from: fromAddr(),
      to,
      ...(bcc ? { bcc } : {}),
      replyTo: replyTo(),
      subject,
      html,
      text,
    });
    if (res.error) {
      console.warn("[email] Resend returned error:", res.error);
      return { ok: false, error: String(res.error.message ?? res.error) };
    }
    return { ok: true, id: res.data?.id };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn("[email] send failed:", msg);
    return { ok: false, error: msg };
  }
}

/**
 * A plain-text email to one person — the Rowtember shirt receipt and the
 * month-end settlement notes. Same transport, same from/reply-to, the owner
 * BCC-ed like a receipt (skipped when the owner IS the recipient), and the
 * same no-key behaviour: log the payload, return ok, never 500 the caller.
 * Pass `html` to send a formatted body alongside the text (the text stays
 * as the plain-text part for clients that want it).
 */
export async function sendPlainEmail(
  to: string,
  subject: string,
  text: string,
  html?: string,
  /* `bccOwner: false` leaves the owner off — the Secret Santa mails
   * (2026-11-29), where a BCC would tell him who has whom. */
  opts?: { bccOwner?: boolean }
): Promise<SendResult> {
  const client = getClient();
  if (!client) {
    console.info(`[email] (no RESEND_API_KEY) "${subject}" → ${to}${html ? " (+html)" : ""}\n${text}`);
    return { ok: true };
  }
  const owner = (process.env.OWNER_EMAIL || DEFAULT_REPLY_TO).toLowerCase().trim();
  const bcc = opts?.bccOwner !== false && owner && owner !== to.toLowerCase().trim() ? [owner] : undefined;
  try {
    const res = await client.emails.send({
      from: fromAddr(),
      to,
      ...(bcc ? { bcc } : {}),
      replyTo: replyTo(),
      subject,
      ...(html ? { html } : {}),
      text,
    });
    if (res.error) return { ok: false, error: String(res.error.message ?? res.error) };
    return { ok: true, id: res.data?.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/* THE SIGN-IN CODE (lib/emailCode.ts, 2026-12-12): six digits for the app's Sign in with email. */
export async function sendSignInCode(to: string, code: string): Promise<SendResult> {
  const client = getClient();
  const subject = `${code} is your ROW code`;
  const text = `${code}

Type this in the ROW app to sign in. It works for ten minutes.

If you didn't ask for it, you can ignore this email.`;
  if (!client) {
    console.info(`[email] (no RESEND_API_KEY) sign-in code → ${to}: ${code}`);
    return { ok: true };
  }
  try {
    const r = await client.emails.send({ from: fromAddr(), to, replyTo: replyTo(), subject, text });
    if (r.error) return { ok: false, error: r.error.message };
    return { ok: true, id: r.data?.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
