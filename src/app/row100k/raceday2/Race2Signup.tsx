"use client";

import { useState } from "react";
import type { Mine2, WaveOpen } from "../raceday2Data";

/* THE SIGN-UP ON THE SITE (owner, 2026-12-09: "Build a landing page for
 * people to sign up for race day 2, sign up for singles, sign up for
 * doubles ... They're going to be able to select the time frame, so
 * they'll know when"). The four waves are the choice: each shows its time,
 * whether it is singles or doubles and its ten places as ten marks, filled
 * as they go. Press one and the form under it asks only what that wave
 * needs — a name, and for a double the partner's name and, if they want
 * the wave note too, their address. Signed in, the place is theirs at
 * once; the answer redraws the page from what the route says. */

type Formats = Record<"single" | "double", { word: string; line: string }>;
type Reply = { ok?: boolean; error?: string; waves?: WaveOpen[]; mine?: Mine2 | null };

const PATH = "/raceday2";
const SIGN_IN = `/sign-in?callbackUrl=${encodeURIComponent(PATH)}`;

export function Race2Signup({ waves: w0, mine: m0, open, signedIn, name: n0, formats, waiverUrl }: { waves: WaveOpen[]; mine: Mine2 | null; open: boolean; signedIn: boolean; name: string; formats: Formats; waiverUrl: string }) {
  const [waves, setWaves] = useState(w0);
  const [mine, setMine] = useState(m0);
  const [pick, setPick] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(m0?.asPartner ? n0 : (m0?.name ?? n0));
  const [partnerName, setPartnerName] = useState(m0 && !m0.asPartner ? m0.partnerName : "");
  const [partnerEmail, setPartnerEmail] = useState(m0 && !m0.asPartner ? m0.partnerEmail : "");
  const [waiver, setWaiver] = useState(m0?.waiver ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/row100k/raceday2", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = (await res.json().catch(() => ({}))) as Reply;
      if (!res.ok || !j.ok) {
        setError(j.error || "That did not save. Try again.");
        if (j.waves) setWaves(j.waves);
        return;
      }
      if (j.waves) setWaves(j.waves);
      setMine(j.mine ?? null);
      setPick(null);
      setEditing(false);
    } catch {
      setError("No connection. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const choosing = !mine || editing;
  const chosen = waves.find((w) => w.n === pick) ?? null;

  return (
    <div className="r2">
      {mine && !editing ? (
        <div className="r2-mine">
          <p className="mono r2-eye">{mine.asPartner ? `${mine.by} signed you up` : "You are in"}</p>
          <p className="r2-mine-time">
            {mine.time} <span>wave {mine.wave}</span>
          </p>
          <p className="r2-mine-line">
            {formats[mine.format].word}
            {mine.format === "double" && mine.partnerName ? ` with ${mine.partnerName}` : ""}. Be in the door by {mine.arrive}.
          </p>
          {!mine.waiver ? (
            <p className="r2-mine-line">
              The gym&rsquo;s waiver is still to sign:{" "}
              <a href={waiverUrl} target="_blank" rel="noreferrer">
                sign it here
              </a>
              .
            </p>
          ) : null}
          {!mine.asPartner && open ? (
            <div className="r2-acts">
              <button type="button" className="r2-ghost" onClick={() => { setEditing(true); setPick(mine.wave); }}>
                Change
              </button>
              <button type="button" className="r2-ghost" disabled={busy} onClick={() => { if (window.confirm("Give up your place?")) void send({ action: "withdraw" }); }}>
                Withdraw
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {choosing ? (
        <>
          <div className="r2-waves" role="radiogroup" aria-label="Pick a wave">
            {waves.map((w) => {
              const left = w.places - w.taken + (mine && !mine.asPartner && mine.wave === w.n ? 1 : 0);
              const full = left <= 0;
              const on = pick === w.n;
              return (
                <button key={w.n} type="button" role="radio" aria-checked={on} disabled={full || !open} className={`r2-wave${on ? " on" : ""}${full ? " full" : ""}`} onClick={() => setPick(w.n)}>
                  <span className="mono r2-wave-n">Wave {w.n}</span>
                  <span className="r2-wave-time">{w.time}</span>
                  <span className="r2-wave-kind">{formats[w.format].word}</span>
                  <span className="r2-wave-line">{formats[w.format].line}</span>
                  <span className="r2-dots" aria-hidden>
                    {Array.from({ length: w.places }, (_, i) => (
                      <i key={i} className={i < w.taken ? "t" : ""} />
                    ))}
                  </span>
                  <span className="mono r2-left">{full ? "Full" : `${left} of ${w.places} ${w.format === "double" ? "pairs" : "places"} left`}</span>
                </button>
              );
            })}
          </div>

          {!open ? <p className="mono r2-note">Sign-up is closed.</p> : null}

          {chosen && open ? (
            signedIn ? (
              <form
                className="r2-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send({ action: "enter", wave: chosen.n, name, partnerName, partnerEmail, waiver });
                }}
              >
                <p className="mono r2-eye">
                  Wave {chosen.n} · {chosen.time} · {formats[chosen.format].word}
                </p>
                <label>
                  <span className="mono">Your name</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required autoComplete="name" />
                </label>
                {chosen.format === "double" ? (
                  <>
                    <label>
                      <span className="mono">Your partner</span>
                      <input value={partnerName} onChange={(e) => setPartnerName(e.target.value)} maxLength={40} required />
                    </label>
                    <label>
                      <span className="mono">Their email, for the wave note</span>
                      <input type="email" value={partnerEmail} onChange={(e) => setPartnerEmail(e.target.value)} maxLength={120} />
                    </label>
                  </>
                ) : null}
                <label className="r2-tick">
                  <input type="checkbox" checked={waiver} onChange={(e) => setWaiver(e.target.checked)} />
                  <span>
                    I have signed the gym&rsquo;s{" "}
                    <a href={waiverUrl} target="_blank" rel="noreferrer">
                      waiver
                    </a>
                  </span>
                </label>
                <div className="r2-acts">
                  <button type="submit" className="r2-go" disabled={busy}>
                    {busy ? "Saving" : mine ? "Save" : chosen.format === "double" ? "Sign us up" : "Sign me up"}
                  </button>
                  {editing ? (
                    <button type="button" className="r2-ghost" onClick={() => { setEditing(false); setPick(null); setError(""); }}>
                      Cancel
                    </button>
                  ) : null}
                </div>
              </form>
            ) : (
              <div className="r2-form">
                <a className="r2-go" href={SIGN_IN}>
                  Sign in to sign up
                </a>
              </div>
            )
          ) : null}
        </>
      ) : null}
      {error ? <p className="mono r2-err">{error}</p> : null}
    </div>
  );
}
