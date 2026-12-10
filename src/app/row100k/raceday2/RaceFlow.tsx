"use client";

import { useState, type ReactNode } from "react";
import { GENDERS, SHIRTS, racerProblem, type RaceFormat, type Racer } from "../raceday2";
import type { Mine2, Race2State } from "../raceday2Data";
import { lockup, MARK_BOX, MARK_PATH, WORD_PATH, WORDMARK_INK } from "@/lib/rowWordmark";

/* RACE DAY 2, THE SIGN-UP AS AN APP'S SIGN-UP (owner, 2026-12-10). One
 * page at a time, each sliding in from the right as the last goes:
 *
 *   HOME     "race day 2 is happening here, when, and a singles or doubles
 *            option with one button to opt in". Back again with an entry,
 *            home is that entry: its wave (or the two it can be), share
 *            it, change it, back out, or race the other kind too ("they
 *            need to be able to sign up for another race. They need to be
 *            able to back out of the race").
 *   FORMAT   "are you racing as a singles or doubles?" Singles "just you";
 *            doubles "split with a partner any way you want. Hyrox style".
 *   YOU      name, email, birthday, gender, shirt, filled in from what we
 *            have; for a double the button is ADD YOUR PARTNER.
 *   PARTNER  the same five for them.
 *   NIGHT    the key things first: the two times their wave can be, when
 *            the time is set, the night as a timeline, twenty minutes
 *            early, where. CONFIRM ("I like opt-in at the beginning ... and
 *            then maybe it's just confirm").
 *   DONE     the shareable ("the last page here needs to be a shareable").
 *
 * Every write goes through /api/row100k/raceday2, the app's route too. */

type Step = "home" | "format" | "you" | "partner" | "night" | "done";
type Reply = Partial<Race2State> & { ok?: boolean; error?: string };

const API = "/api/row100k/raceday2";
const SIGN_IN = `/sign-in?callbackUrl=${encodeURIComponent("/raceday2?step=format")}`;
const MAPS = "https://www.google.com/maps/search/?api=1&query=The+Strip+Barbell+Las+Vegas";
const STRIP = "/row100k/partners/bw/strip-barbell-white.png";

const ORDER: Step[] = ["home", "format", "you", "partner", "night", "done"];

export function RaceFlow({ initial, start }: { initial: Race2State; start: "format" | null }) {
  const [s, setS] = useState(initial);
  const [step, setStep] = useState<Step>(start ?? "home");
  const [dir, setDir] = useState<1 | -1>(1);
  const [format, setFormat] = useState<RaceFormat>("single");
  const [me, setMe] = useState<Racer>(initial.prefill);
  const [partner, setPartner] = useState<Racer>({ name: "", email: "", birthday: "", gender: "", shirt: "" });
  const [waiver, setWaiver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [shareOf, setShareOf] = useState<RaceFormat>("single");

  const go = (to: Step) => {
    setErr("");
    setDir(ORDER.indexOf(to) >= ORDER.indexOf(step) ? 1 : -1);
    setStep(to);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  const back = () => {
    if (step === "format" || step === "done") return go("home");
    if (step === "you") return go(s.mine.some((m) => m.format === format && !m.asPartner) ? "home" : "format");
    if (step === "partner") return go("you");
    if (step === "night") return go(format === "double" ? "partner" : "you");
  };

  const send = async (body: Record<string, unknown>): Promise<boolean> => {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = (await res.json().catch(() => ({}))) as Reply;
      if (!res.ok || !j.ok) {
        setErr(j.error || "That did not save. Try again.");
        return false;
      }
      setS((o) => ({ ...o, ...(j as Race2State) }));
      return true;
    } catch {
      setErr("No connection. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  /* Start (or change) an entry of a kind: the form starts from the entry,
   * else from what we know of them. */
  const begin = (f: RaceFormat) => {
    const had = s.mine.find((m) => m.format === f && !m.asPartner);
    setFormat(f);
    setMe(had ? had.me : { ...s.prefill, ...(s.mine[0] && !s.mine[0].asPartner ? { ...s.mine[0].me } : {}) });
    setPartner(had?.partner ?? { name: "", email: "", birthday: "", gender: "", shirt: "" });
    setWaiver(had?.waiver ?? s.mine.some((m) => m.waiver));
    go("you");
  };

  const kind = s.kinds[format];
  const own = (f: RaceFormat) => s.mine.find((m) => m.format === f) ?? null;

  let page: ReactNode = null;
  if (step === "home") {
    page = s.mine.length ? (
      <Home s={s} busy={busy} onShare={(f) => { setShareOf(f); go("done"); }} onEdit={begin} onAlso={begin} onWithdraw={(f) => send({ action: "withdraw", format: f })} />
    ) : (
      <Intro s={s} onOptIn={() => (s.signedIn ? go("format") : window.location.assign(SIGN_IN))} />
    );
  } else if (step === "format") {
    page = (
      <>
        <Head eye="Step 1" title="How are you racing?" />
        <div className="r2-kinds">
          {(["single", "double"] as RaceFormat[]).map((f) => {
            const k = s.kinds[f];
            const left = k.places - k.taken;
            const mine = own(f);
            const off = !!mine || left <= 0 || !s.open;
            return (
              <button key={f} type="button" className="r2-kind" disabled={off} onClick={() => begin(f)}>
                <span className="r2-kind-top">
                  <span className="r2-kind-word">{k.word}</span>
                  {f === "double" ? <span className="r2-new">New</span> : null}
                </span>
                <span className="r2-kind-line">{k.line}</span>
                <span className="r2-kind-meta">
                  <span>{k.choices}</span>
                  <span>{mine ? "Opted in" : left <= 0 ? "Full" : `${left} of ${k.places} ${f === "double" ? "pairs" : "places"} left`}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="r2-fine">Both are 5,000 meters. You can race both: they are on different waves.</p>
      </>
    );
  } else if (step === "you") {
    page = (
      <>
        <Head eye={`${kind.word} · Step 2`} title="About you" />
        <RacerForm p={me} set={setMe} who="you" />
        <Bottom>
          <Big
            label={format === "double" ? "Add your partner" : "Continue"}
            onClick={() => {
              const bad = racerProblem(me, "you");
              if (bad) return setErr(bad);
              go(format === "double" ? "partner" : "night");
            }}
          />
        </Bottom>
      </>
    );
  } else if (step === "partner") {
    page = (
      <>
        <Head eye="Doubles · Step 3" title="Your partner" sub="They row with you on the night: one erg, the two of you, the 5,000 split any way you like." />
        <RacerForm p={partner} set={setPartner} who="partner" />
        <Bottom>
          <Big
            label="Continue"
            onClick={() => {
              const bad = racerProblem(partner, "partner");
              if (bad) return setErr(bad);
              if (partner.email.trim().toLowerCase() === me.email.trim().toLowerCase()) return setErr("Your partner's email is your own.");
              go("night");
            }}
          />
        </Bottom>
      </>
    );
  } else if (step === "night") {
    const had = own(format);
    page = (
      <>
        <Head eye={`${kind.word} · ${format === "double" ? "Step 4" : "Step 3"}`} title="The night" />
        <Night s={s} format={format} />
        <label className="r2-tick">
          <input type="checkbox" checked={waiver} onChange={(e) => setWaiver(e.target.checked)} />
          <span>
            {format === "double" ? "We have" : "I have"} signed the gym&rsquo;s{" "}
            <a href={s.race.waiver} target="_blank" rel="noreferrer">
              waiver
            </a>
          </span>
        </label>
        <Bottom>
          <Big
            label={busy ? "Saving" : had ? "Save changes" : format === "double" ? "Confirm our spot" : "Confirm my spot"}
            disabled={busy}
            onClick={async () => {
              const ok = await send({ action: "enter", format, me, partner: format === "double" ? partner : undefined, waiver });
              if (ok) {
                setShareOf(format);
                go("done");
              }
            }}
          />
        </Bottom>
      </>
    );
  } else if (step === "done") {
    const m = own(shareOf);
    page = <Done s={s} m={m} format={shareOf} onHome={() => go("home")} />;
  }

  const steps = format === "double" ? ["format", "you", "partner", "night"] : ["format", "you", "night"];
  const at = steps.indexOf(step);

  return (
    <div className="r2-app">
      <header className="r2-bar">
        {step !== "home" ? (
          <button type="button" className="r2-back" onClick={back} aria-label="Back">
            ←
          </button>
        ) : (
          <a className="r2-back" href="/" aria-label="Home">
            ×
          </a>
        )}
        <RowLogo />
        <span className="r2-back" aria-hidden />
      </header>
      {at >= 0 ? (
        <div className="r2-prog" aria-label={`Step ${at + 1} of ${steps.length}`}>
          {steps.map((x, i) => (
            <i key={x} className={i <= at ? "on" : ""} />
          ))}
        </div>
      ) : null}
      <main key={step} className={`r2-page ${dir > 0 ? "fwd" : "bwd"}`}>
        {page}
        {err ? <p className="r2-err" role="alert">{err}</p> : null}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------- the pages */

function Intro({ s, onOptIn }: { s: Race2State; onOptIn: () => void }) {
  const r = s.race;
  return (
    <>
      <div className="r2-hero">
        <p className="r2-eye">{r.when}</p>
        <h1 className="r2-h1">
          Race
          <br />
          day 2
        </h1>
        <p className="r2-meta">
          {r.hours} · {r.meters.toLocaleString("en-US")} m
        </p>
      </div>
      <div className="r2-venue">
        <img src={STRIP} alt={r.venue} width={1170} height={466} />
        <span>Inside the Engine Room · Las Vegas</span>
      </div>
      <div className="r2-pair">
        <div>
          <b>Singles</b>
          <span>Just you.</span>
        </div>
        <div>
          <b>
            Doubles <em>New</em>
          </b>
          <span>Bring a partner.</span>
        </div>
      </div>
      <Bottom>
        {s.open ? <Big label="Opt in" onClick={onOptIn} /> : <p className="r2-fine">Sign-up is closed.</p>}
        <p className="r2-fine center">Twenty singles, twenty pairs. Waves set by {r.wavesBy.split(", ")[1]}.</p>
      </Bottom>
    </>
  );
}

function Home({ s, busy, onShare, onEdit, onAlso, onWithdraw }: { s: Race2State; busy: boolean; onShare: (f: RaceFormat) => void; onEdit: (f: RaceFormat) => void; onAlso: (f: RaceFormat) => void; onWithdraw: (f: RaceFormat) => void }) {
  const [leaving, setLeaving] = useState<RaceFormat | null>(null);
  const r = s.race;
  const other = (["single", "double"] as RaceFormat[]).find((f) => !s.mine.some((m) => m.format === f)) ?? null;
  const otherLeft = other ? s.kinds[other].places - s.kinds[other].taken : 0;
  return (
    <>
      <div className="r2-hero small">
        <p className="r2-eye">{r.when}</p>
        <h1 className="r2-h1">
          Race
          <br />
          day 2
        </h1>
      </div>
      {s.mine.map((m) => (
        <section key={m.id} className="r2-entry">
          <p className="r2-eye">{m.asPartner ? `${m.by} opted you in` : "Opted in"}</p>
          <p className="r2-entry-kind">{s.kinds[m.format].word}</p>
          <WaveLine m={m} wavesBy={r.wavesBy} />
          {m.partner ? <p className="r2-entry-line">With {m.partner.name}.</p> : null}
          {!m.waiver ? (
            <p className="r2-entry-line">
              The gym&rsquo;s waiver is still to sign:{" "}
              <a href={r.waiver} target="_blank" rel="noreferrer">
                sign it here
              </a>
              .
            </p>
          ) : null}
          <div className="r2-acts">
            <button type="button" className="r2-ghost" onClick={() => onShare(m.format)}>
              Share
            </button>
            {!m.asPartner && s.open ? (
              <>
                <button type="button" className="r2-ghost" onClick={() => onEdit(m.format)}>
                  Change
                </button>
                {leaving === m.format ? (
                  <button type="button" className="r2-ghost warn" disabled={busy} onClick={() => onWithdraw(m.format)}>
                    {busy ? "Backing out" : "Yes, back out"}
                  </button>
                ) : (
                  <button type="button" className="r2-ghost" onClick={() => setLeaving(m.format)}>
                    Back out
                  </button>
                )}
              </>
            ) : null}
          </div>
        </section>
      ))}
      {other && s.open && otherLeft > 0 ? (
        <button type="button" className="r2-also" onClick={() => onAlso(other)}>
          <span>
            <b>Race {s.kinds[other].word.toLowerCase()} too</b>
            <span>{s.kinds[other].line}</span>
          </span>
          <span aria-hidden>→</span>
        </button>
      ) : null}
      <p className="r2-fine center">
        {r.venue} · {r.hours}
      </p>
    </>
  );
}

function WaveLine({ m, wavesBy }: { m: Mine2; wavesBy: string }) {
  return m.wave ? (
    <>
      <p className="r2-entry-time">{m.time}</p>
      <p className="r2-entry-line">
        Wave {m.wave}. Be in the door by {m.arrive}.
      </p>
    </>
  ) : (
    <>
      <p className="r2-entry-time">{m.choices}</p>
      <p className="r2-entry-line">Your wave is one of these. You&rsquo;ll have your time by {wavesBy}.</p>
    </>
  );
}

function Night({ s, format }: { s: Race2State; format: RaceFormat }) {
  const r = s.race;
  const k = s.kinds[format];
  return (
    <>
      <div className="r2-wavebox">
        <p className="r2-eye">Your wave</p>
        <p className="r2-wave-big">{k.choices}</p>
        <p className="r2-wave-sub">We set the waves once they fill. You&rsquo;ll have your time by {r.wavesBy}.</p>
      </div>
      <ol className="r2-time">
        {r.timeline.map((t) => (
          <li key={t.at + t.what} className={t.format === format ? "on" : t.format ? "off" : ""}>
            <span className="r2-time-at">{t.at}</span>
            <span className="r2-time-dot" aria-hidden />
            <span className="r2-time-what">{t.what}</span>
          </li>
        ))}
      </ol>
      <ul className="r2-facts">
        <li>
          <b>{r.arriveMin} minutes early.</b> Be there twenty minutes before your wave.
        </li>
        <li>
          <b>{r.meters.toLocaleString("en-US")} meters.</b> {format === "double" ? "Split it any way you like, Hyrox style. You both need to be there." : "Just you, start to finish."}
        </li>
        <li>
          <b>{r.venue}.</b> Inside the Engine Room, Las Vegas.{" "}
          <a href={MAPS} target="_blank" rel="noreferrer">
            Directions
          </a>
        </li>
      </ul>
    </>
  );
}

function Done({ s, m, format, onHome }: { s: Race2State; m: Mine2 | null; format: RaceFormat; onHome: () => void }) {
  const [style, setStyle] = useState<"plain" | "iris">("plain");
  const [note, setNote] = useState("");
  const src = `${API}/card?style=${style}&format=${format}`;
  const name = `race-day-2-${format === "double" ? "doubles" : "singles"}.png`;
  const share = async () => {
    setNote("");
    try {
      const blob = await (await fetch(src)).blob();
      const file = new File([blob], name, { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file] });
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setNote("Saved to your downloads.");
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setNote("That did not work. Hold the picture to save it.");
    }
  };
  const both = format === "double";
  return (
    <>
      <Head eye={m && m.wave ? `Wave ${m.wave} · ${m.time}` : `Waves set by ${s.race.wavesBy.split(", ")[1]}`} title="Opted in." sub="Post it. Bring somebody." />
      <div className="r2-card">
        <img src={src} alt={`Race day 2, ${both ? "doubles" : "singles"}: the card to share`} />
      </div>
      <div className="r2-seg small" role="radiogroup" aria-label="The card">
        {(
          [
            ["plain", "Plain"],
            ["iris", "Iris"],
          ] as const
        ).map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={style === v} className={style === v ? "on" : ""} onClick={() => setStyle(v)}>
            {l}
          </button>
        ))}
      </div>
      <Bottom>
        <Big label="Share" onClick={share} />
        <button type="button" className="r2-link" onClick={onHome}>
          Done
        </button>
        {note ? <p className="r2-fine center">{note}</p> : null}
      </Bottom>
    </>
  );
}

/* ------------------------------------------------------------- the parts */

function RacerForm({ p, set, who }: { p: Racer; set: (p: Racer) => void; who: "you" | "partner" }) {
  const up = (k: keyof Racer, v: string) => set({ ...p, [k]: v });
  const id = (k: string) => `r2-${who}-${k}`;
  return (
    <div className="r2-form">
      <label htmlFor={id("name")}>{who === "you" ? "Your name" : "Their name"}</label>
      <input id={id("name")} value={p.name} onChange={(e) => up("name", e.target.value)} maxLength={60} autoComplete={who === "you" ? "name" : "off"} placeholder="First and last" />
      <label htmlFor={id("email")}>Email</label>
      <input id={id("email")} type="email" inputMode="email" value={p.email} onChange={(e) => up("email", e.target.value)} maxLength={120} autoComplete={who === "you" ? "email" : "off"} placeholder={who === "you" ? "you@example.com" : "For their wave time"} />
      <label htmlFor={id("birthday")}>Birthday</label>
      <input id={id("birthday")} type="date" value={p.birthday} onChange={(e) => up("birthday", e.target.value)} autoComplete={who === "you" ? "bday" : "off"} />
      <span className="r2-label">Gender</span>
      <div className="r2-seg" role="radiogroup" aria-label="Gender">
        {GENDERS.map((g) => (
          <button key={g.v} type="button" role="radio" aria-checked={p.gender === g.v} className={p.gender === g.v ? "on" : ""} onClick={() => up("gender", g.v)}>
            {g.label}
          </button>
        ))}
      </div>
      <span className="r2-label">Shirt size</span>
      <div className="r2-seg scroll" role="radiogroup" aria-label="Shirt size">
        {SHIRTS.map((z) => (
          <button key={z} type="button" role="radio" aria-checked={p.shirt === z} className={p.shirt === z ? "on" : ""} onClick={() => up("shirt", z)}>
            {z}
          </button>
        ))}
      </div>
    </div>
  );
}

function Head({ eye, title, sub }: { eye: string; title: string; sub?: string }) {
  return (
    <div className="r2-head">
      <p className="r2-eye">{eye}</p>
      <h2 className="r2-h2">{title}</h2>
      {sub ? <p className="r2-sub">{sub}</p> : null}
    </div>
  );
}

function Bottom({ children }: { children: ReactNode }) {
  return <div className="r2-bottom">{children}</div>;
}

function Big({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="r2-big" onClick={onClick} disabled={disabled}>
      {label}
    </button>
  );
}

/* ROW on black: the curve in the lighter blue, the word white (CLAUDE.md,
 * "The logo is ROW"). */
function RowLogo() {
  const l = lockup(20);
  return (
    <svg className="r2-logo" viewBox={`0 0 ${l.width.toFixed(2)} ${l.height.toFixed(2)}`} role="img" aria-label="Row">
      <svg x={l.mark.x} y={l.mark.y.toFixed(2)} width={l.mark.w.toFixed(2)} height={l.mark.h.toFixed(2)} viewBox={`${MARK_BOX.x} ${MARK_BOX.y} ${MARK_BOX.w} ${MARK_BOX.h}`}>
        <path d={MARK_PATH} fill="none" stroke={WORDMARK_INK.mark} strokeWidth={l.mark.stroke} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <path d={WORD_PATH} fill="#F5F5F5" transform={`translate(${l.word.x.toFixed(2)} ${l.word.y.toFixed(2)}) scale(${l.word.s.toFixed(6)})`} />
    </svg>
  );
}
