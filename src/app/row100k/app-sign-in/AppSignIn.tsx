"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { lockup, MARK_BOX, MARK_PATH, WORD_PATH } from "@/lib/rowWordmark";

/* The splash, as a page (app-sign-in/page.tsx): the ROW lockup, every
 * meter rowed, METERS ROWED, and Sign in with Google. Colours are fixed
 * here, not the site's look or palette: it is the app's splash on the
 * website's cream, whatever the site is wearing. */

/* White, the app's own look since 2026-11-22 (owner: "we need the black and white"). */
const PAPER = "#FFFFFF";
const INK = "#16181b";
const WATER = "#0077B6";

/* THE COUNT, AS THE APP DRAWS IT (mobile/src/splash.tsx zeroed): as many
 * places as the total and one more, commas, so it rolls like a meter;
 * 8,375,716 counts 00,000,000 → 08,375,716. */
function zeroed(n: number, total: number): string {
  const width = String(Math.max(0, Math.round(total))).length + 1;
  return String(Math.max(0, n)).padStart(width, "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

const COUNT_MS = 1800;

/* From all zeros to the total over COUNT_MS, eased, then on at the rate of
 * the last seven days, as the app's first touch does (Intro.tsx
 * useLifetime). Zeros on the first frame, server and client alike. */
function useCount(total: number | null, perSec: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (total === null) return;
    const rate = perSec > 0 ? perSec : 1.5;
    const t0 = Date.now();
    const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      const dt = Date.now() - t0;
      const live = total + (dt / 1000) * rate;
      const k = still ? 1 : Math.min(1, dt / COUNT_MS);
      setN(Math.floor(live * (1 - Math.pow(1 - k, 3))));
    };
    tick();
    const id = setInterval(tick, 33);
    return () => clearInterval(id);
  }, [total, perSec]);
  return n;
}

function Lockup({ cap }: { cap: number }) {
  const l = lockup(cap);
  return (
    <svg className="as-logo" width={l.width.toFixed(2)} height={l.height.toFixed(2)} viewBox={`0 0 ${l.width.toFixed(2)} ${l.height.toFixed(2)}`} role="img" aria-label="Row">
      <svg x={l.mark.x} y={l.mark.y.toFixed(2)} width={l.mark.w.toFixed(2)} height={l.mark.h.toFixed(2)} viewBox={`${MARK_BOX.x} ${MARK_BOX.y} ${MARK_BOX.w} ${MARK_BOX.h}`}>
        <path d={MARK_PATH} fill="none" stroke={WATER} strokeWidth={l.mark.stroke} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <path d={WORD_PATH} fill={INK} transform={`translate(${l.word.x.toFixed(2)} ${l.word.y.toFixed(2)}) scale(${l.word.s.toFixed(6)})`} />
    </svg>
  );
}

/* Google's own G, as the app's button draws it (Account.tsx GoogleBtn). */
function GoogleG() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

const pageCss = `
html,body{background:${PAPER}}
.as{position:fixed;inset:0;overflow:auto;background:${PAPER};color:${INK};display:flex;flex-direction:column;align-items:center;padding:max(24px,env(safe-area-inset-top)) 24px max(28px,env(safe-area-inset-bottom))}
.as-mid{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;max-width:420px}
.as-logo{display:block;max-width:100%;height:auto}
.as-n{margin:28px 0 0;font-family:var(--row-archivo-black),sans-serif;font-size:clamp(34px,12vw,52px);line-height:1.1;color:${WATER};font-variant-numeric:tabular-nums;white-space:nowrap;text-align:center}
.as-lead{opacity:.3}
.as-unit{margin:6px 0 0;font-family:var(--row-mono),monospace;font-weight:700;font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:${INK}}
.as-foot{width:100%;max-width:420px}
.as-err{margin:0 0 14px;text-align:center;font-family:var(--row-mono),monospace;font-size:12px;letter-spacing:.06em;line-height:1.5;text-transform:uppercase;color:${INK}}
.as-go{width:100%;height:64px;border-radius:18px;border:1px solid #747775;background:#fff;display:flex;align-items:center;justify-content:center;gap:12px;cursor:pointer;font-family:var(--row-archivo),sans-serif;font-weight:700;font-size:19px;color:#1F1F1F;-webkit-tap-highlight-color:transparent}
.as-go:active,.as-go:disabled{opacity:.7}
`;

export function AppSignIn({ total, perSec, callbackUrl, failed }: { total: number | null; perSec: number; callbackUrl: string; failed: boolean }) {
  const n = useCount(total, perSec);
  const [busy, setBusy] = useState(!failed);
  /* STRAIGHT TO GOOGLE'S ACCOUNT CHOOSER (owner, 2026-12-13: "when we click login with Google, it
     brings up a page, and we have to click the sign with Google again. Can we skip that page and
     just go right to the selecting of emails?"). The app's own Google button already asked; this
     page asks Google at once and is only seen for the moment that takes. The button stays for a
     sign-in that came back failed, and if Google could not be reached. */
  useEffect(() => {
    if (failed) return;
    void signIn("google", { callbackUrl }, { prompt: "select_account" }).catch(() => setBusy(false));
  }, [failed, callbackUrl]);
  const s = zeroed(n, Math.max(total ?? 0, 1_000_000));
  const lead = s.match(/^[0,]*(?=\d)/)?.[0] ?? "";
  return (
    <main className="as">
      <style>{pageCss}</style>
      <div className="as-mid">
        <Lockup cap={44} />
        {total !== null ? (
          <>
            <p className="as-n" aria-label={`${Math.round(n).toLocaleString("en-US")} meters rowed`}>
              <span className="as-lead">{lead}</span>
              {s.slice(lead.length)}
            </p>
            <p className="as-unit">Meters rowed</p>
          </>
        ) : null}
      </div>
      <div className="as-foot">
        {failed ? <p className="as-err">Google sign-in didn&rsquo;t finish. Try again.</p> : null}
        <button
          type="button"
          className="as-go"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            /* Google's account chooser every time, never the last account by itself (owner,
               2026-12-11: "Allow them to select which account they're going to use"). */
            void signIn("google", { callbackUrl }, { prompt: "select_account" }).catch(() => setBusy(false));
          }}
        >
          <GoogleG />
          Sign in with Google
        </button>
      </div>
    </main>
  );
}
