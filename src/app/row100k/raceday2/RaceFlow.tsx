"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { GENDERS, SHIRTS, racerProblem, type RaceFormat, type Racer } from "../raceday2";
import type { Mine2, Race2State } from "../raceday2Data";
import { lockup, MARK_BOX, MARK_PATH, WORD_PATH, WORDMARK_INK } from "@/lib/rowWordmark";

/* RACE DAY 2, THE SIGN-UP AS AN APP'S SIGN-UP (owner, 2026-12-10). One
 * page at a time, each sliding in from the right as the last goes:
 *
 *   HOME     "race day 2 is happening here, when, and a singles or doubles
 *            option with one button to opt in": singles or doubles is
 *            picked right here, each with its places left out of twenty,
 *            then OPT IN (owner, later that day: "why don't we just have
 *            them select singles or doubles there and then click opt-in?";
 *            the page that asked it on its own is gone). Back again with an
 *            entry, home is that entry: its wave (or the two it can be),
 *            share it, change it, opt out, or opt in to the other kind
 *            ("they need to be able to sign up for another race").
 *   YOU      name, email, birthday, gender, shirt, filled in from what we
 *            have; for a double the button is ADD YOUR PARTNER.
 *   PARTNER  the same five for them.
 *   NIGHT    the key things first: the two times their wave can be, when
 *            the time is set, the night as a timeline, fifteen minutes
 *            early, where. CONFIRM ("I like opt-in at the beginning ... and
 *            then maybe it's just confirm").
 *   DONE     the shareable ("the last page here needs to be a shareable"),
 *            then the gym's waiver as a link: it is asked after the spot is
 *            confirmed, not before ("we'll hunt them down for the waiver
 *            afterwards, but we'll have them confirm their spot").
 *
 * Every write goes through /api/row100k/raceday2, the app's route too. */

type Step = "gate" | "home" | "you" | "partner" | "night" | "done";
type Reply = Partial<Race2State> & { ok?: boolean; error?: string };

const API = "/api/row100k/raceday2";
const signIn = (f: RaceFormat) => `/sign-in?callbackUrl=${encodeURIComponent(`/raceday2?step=you&format=${f}`)}`;
const STRIP = "/row100k/partners/bw/strip-barbell-white.png";
const DRAFT = "raceday2-draft";

const ORDER: Step[] = ["gate", "home", "you", "partner", "night", "done"];
/* The ROW app on the App Store (approved 2026-12-11; iPhone only for now). */
const APP_STORE = "https://apps.apple.com/app/id6838906689";

/* Back from signing in after OPT IN: on to "about you", in the kind they
 * picked, unless they already hold that kind. */
export function RaceFlow({ initial, start }: { initial: Race2State; start: RaceFormat | null }) {
  const resume = start && !initial.mine.some((m) => m.format === start && !m.asPartner) ? start : null;
  const [s, setS] = useState(initial);
  /* THE APP OR THE WEB, FIRST (owner, 2026-12-11: "the first page that they go to sign up for race
     day should have a prompt to download app or sign up online ... the app is only for iOS at the
     moment"): a visitor with no entry starts on that choice; one already in starts on their entry. */
  const [step, setStep] = useState<Step>(resume ? "you" : initial.mine.length ? "home" : "gate");
  const [dir, setDir] = useState<1 | -1>(1);
  const [format, setFormat] = useState<RaceFormat>(resume ?? "single");
  /* THEIR OWN, NOBODY ELSE'S (owner, 2026-12-11: "We shouldn't be auto-filling anything"; then
     2026-12-12: "We can bring the auto fill back if they are signed in. I was just worried we were
     auto filling in my info"): a new entry starts from the signed-in rower's own account and
     profile (initial.prefill, empty when signed out); the browser's own autofill stays off. */
  const [me, setMe] = useState<Racer>({ name: "", email: "", birthday: "", gender: "", shirt: "" });
  const [partner, setPartner] = useState<Racer>({ name: "", email: "", birthday: "", gender: "", shirt: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [shareOf, setShareOf] = useState<RaceFormat>("single");
  /* NO × INSIDE INSTAGRAM'S BROWSER (owner, 2026-12-11: from his Instagram bio, × went to the main
   * site, and after closing the browser and tapping the link again he landed on the main site, not
   * here). Instagram's browser seems to bring back the last page it showed rather than load the
   * link again, so the page is never left from inside it: its own close button is right there.
   * Instagram and Facebook name themselves in the user agent. Read after the first draw, so the
   * server's page and the browser's agree. */
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    setInApp(/Instagram|FBAN|FBAV|FB_IAB/i.test(navigator.userAgent));
  }, []);

  /* A refresh in the middle of the form comes back to the same page with
   * what was typed (owner, 2026-12-10: "when I refreshed the page, it
   * didn't save any of the info"). Kept in this tab only, and dropped once
   * the spot is confirmed. */
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null") as { step: Step; format: RaceFormat; me: Racer; partner: Racer } | null;
      if (saved && (saved.step === "you" || saved.step === "partner" || saved.step === "night")) {
        setFormat(saved.format);
        setMe(saved.me);
        setPartner(saved.partner);
        setStep(saved.step);
      }
    } catch {
      /* nothing kept */
    }
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    try {
      if (step === "you" || step === "partner" || step === "night") sessionStorage.setItem(DRAFT, JSON.stringify({ step, format, me, partner }));
      else sessionStorage.removeItem(DRAFT);
    } catch {
      /* private mode: nothing kept */
    }
  }, [step, format, me, partner]);

  const go = (to: Step) => {
    setErr("");
    setDir(ORDER.indexOf(to) >= ORDER.indexOf(step) ? 1 : -1);
    setStep(to);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  const back = () => {
    if (step === "home" && !s.mine.length) return go("gate");
    if (step === "you" || step === "done") return go("home");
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
    setMe(had ? had.me : s.signedIn ? s.prefill : { name: "", email: "", birthday: "", gender: "", shirt: "" });
    setPartner(had?.partner ?? { name: "", email: "", birthday: "", gender: "", shirt: "" });
    go("you");
  };

  const kind = s.kinds[format];
  const own = (f: RaceFormat) => s.mine.find((m) => m.format === f) ?? null;

  let page: ReactNode = null;
  if (step === "gate") {
    page = <Gate s={s} onWeb={() => go("home")} />;
  } else if (step === "home") {
    page = s.mine.length ? (
      <Home s={s} busy={busy} onShare={(f) => { setShareOf(f); go("done"); }} onEdit={begin} onAlso={begin} onWithdraw={(f) => send({ action: "withdraw", format: f })} />
    ) : (
      <Intro s={s} onOptIn={(f) => (s.signedIn ? begin(f) : window.location.assign(signIn(f)))} />
    );
  } else if (step === "you") {
    page = (
      <>
        <Head eye={`${kind.word} · Step 1`} title="About you" />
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
        <Head eye="Doubles · Step 2" title="Your partner" sub="5,000 meters on one erg, split any way you like." />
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
        <Head eye={`${kind.word} · ${format === "double" ? "Step 3" : "Step 2"}`} title="The night" />
        {/* Who is being signed up, before CONFIRM (owner, 2026-12-10: "on
            step 3 for doubles, we should probably put their names on the
            screen ... Just the 2 names"). */}
        {format === "double" ? (
          <div className="r2-team">
            <p className="r2-eye">Your team</p>
            <p className="r2-team-names">
              {me.name.trim()}
              <br />& {partner.name.trim()}
            </p>
          </div>
        ) : null}
        <Night s={s} format={format} />
        <Bottom>
          <Big
            label={busy ? "Saving" : had ? "Save changes" : format === "double" ? "Confirm our spot" : "Confirm my spot"}
            disabled={busy}
            onClick={async () => {
              const ok = await send({ action: "enter", format, me, partner: format === "double" ? partner : undefined, waiver: had?.waiver ?? false });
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

  const steps = format === "double" ? ["you", "partner", "night"] : ["you", "night"];
  const at = steps.indexOf(step);

  return (
    <div className="r2-app">
      <header className="r2-bar">
        {step !== "gate" && !(step === "home" && s.mine.length) ? (
          <button type="button" className="r2-back" onClick={back} aria-label="Back">
            ←
          </button>
        ) : inApp ? (
          <span className="r2-back" aria-hidden />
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

function Gate({ s, onWeb }: { s: Race2State; onWeb: () => void }) {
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
      {/* PLACES LEFT, AS NUMBERS AND SQUARES (owner, 2026-12-12: "I like the button verbiage on
          number 2 ... we split up doubles and singles, but I like the squares on C. We should have
          the numbers plus the squares"): singles and doubles side by side, each its places left out
          of all of them, and one square a place, a taken place dim. No words between the buttons. */}
      {s.open ? (
        <div className="r2-avail">
          {(["single", "double"] as RaceFormat[]).map((f) => {
            const k = s.kinds[f];
            const n = Math.max(0, k.places - k.taken);
            return (
              <div key={f} className="r2-avail-k">
                <p>{k.word}</p>
                <b>
                  {n}
                  <i>{n <= 0 ? "full" : `of ${k.places} left`}</i>
                </b>
                <span className="r2-sq" aria-hidden="true">
                  {Array.from({ length: k.places }, (_, i) => (
                    <em key={i} className={i < k.places - n ? "t" : ""} />
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
      <Bottom>
        {s.open ? (
          <div className="r2-gate">
            {/* OPT IN, NOT SIGN UP (owner, 2026-12-12), and the stores themselves in place of "The
                ROW app, for iPhone": Google Play greyed out until it is out, as on the app page. */}
            <div className="r2-stores">
              <a className="r2-st" href={APP_STORE}>
                <small>Opt in on the</small>
                <b>App Store</b>
              </a>
              <span className="r2-st off" aria-disabled="true">
                <small>Opt in on</small>
                <b>Google Play</b>
              </span>
            </div>
            <button type="button" className="r2-big ghost" onClick={onWeb}>
              Opt in online
            </button>
          </div>
        ) : (
          <p className="r2-fine center">Sign-up is closed.</p>
        )}
      </Bottom>
    </>
  );
}

function Intro({ s, onOptIn }: { s: Race2State; onOptIn: (f: RaceFormat) => void }) {
  const r = s.race;
  const [pick, setPick] = useState<RaceFormat | null>(null);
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
      <div className="r2-pair" role="radiogroup" aria-label="Singles or doubles">
        {(["single", "double"] as RaceFormat[]).map((f) => {
          const k = s.kinds[f];
          const left = Math.max(0, k.places - k.taken);
          return (
            <button key={f} type="button" role="radio" aria-checked={pick === f} className={pick === f ? "on" : ""} disabled={left <= 0 || !s.open} onClick={() => setPick(f)}>
              <b>
                {k.word} {f === "double" ? <em>New</em> : null}
              </b>
              <span>{f === "double" ? "Bring a partner." : "Just you."}</span>
              <i>{left <= 0 ? "Full" : `${left} of ${k.places} left`}</i>
            </button>
          );
        })}
      </div>
      {/* Who's racing is for those who are in (owner, 2026-12-11: "make sure that we can't see who's
          racing until we opt in ... maybe say opt in to see who's racing"). */}
      <p className="r2-fine center">Opt in to see who&rsquo;s racing.</p>
      <Bottom>{s.open ? <Big label="Opt in" disabled={!pick} onClick={() => pick && onOptIn(pick)} /> : <p className="r2-fine center">Sign-up is closed.</p>}</Bottom>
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
        <p className="r2-eye sub">
          {r.venue} · {r.hours}
        </p>
        <div className="r2-hero-row">
          <h1 className="r2-h1">
            Race
            <br />
            day 2
          </h1>
          {/* Their own iris (owner, 2026-12-10: "On the right, maybe we
              should put an iris there"). */}
          <img className="r2-hero-iris" src={`${API}/card?style=mark&format=${s.mine[0].format}`} alt="" width={480} height={480} />
        </div>
      </div>
      {s.mine.map((m) => (
        <section key={m.id} className="r2-entry">
          <p className="r2-eye">{m.asPartner ? `${m.by} opted you in` : "Opted in"}</p>
          <p className="r2-entry-kind">{s.kinds[m.format].word}</p>
          <WaveLine m={m} wavesBy={r.wavesBy} />
          {m.partner ? <p className="r2-entry-line">With {m.partner.name}.</p> : null}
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
                    {busy ? "Opting out" : "Yes, opt out"}
                  </button>
                ) : (
                  <button type="button" className="r2-ghost" onClick={() => setLeaving(m.format)}>
                    Opt out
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
            <b>Opt in to {s.kinds[other].word.toLowerCase()}</b>
            <span>{`${s.kinds[other].line} ${otherLeft} of ${s.kinds[other].places} left.`}</span>
          </span>
          <span aria-hidden>→</span>
        </button>
      ) : null}
      <a className="r2-whos" href="/raceday2/racers">
        See who&rsquo;s racing
      </a>
      {s.mine.some((m) => !m.waiver) ? <Waiver url={r.waiver} center /> : null}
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
      <p className="r2-entry-line">Start times sent out by {wavesBy}.</p>
    </>
  );
}

function Night({ s, format }: { s: Race2State; format: RaceFormat }) {
  const r = s.race;
  const k = s.kinds[format];
  return (
    <>
      <div className="r2-wavebox">
        <p className="r2-eye">Start times</p>
        <p className="r2-wave-big">{k.choices}</p>
        <p className="r2-wave-sub">Start times sent out by {r.wavesBy}.</p>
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
          <b>{r.arriveMin} minutes early.</b> Be there {r.arriveMin} minutes before your wave.
        </li>
        <li>
          <b>{r.meters.toLocaleString("en-US")} meters.</b> {format === "double" ? "Split it any way you like." : "Just you, start to finish."}
        </li>
        <li>
          <b>{r.venue}.</b> Inside the Engine Room, Las Vegas.
        </li>
      </ul>
    </>
  );
}

/* Three cards, the plain one in the middle and showing first (owner,
 * 2026-12-10: "the main sticker be the current main one ... the one on the
 * right can be the one with the iris ... on the left should just be the
 * logos and race day 2"). */
const STYLES = [
  ["logos", "Logos"],
  ["plain", "Plain"],
  ["iris", "Iris"],
] as const;
const FIRST = 1;

/* OPTED IN, and the cards: swiped left and right (owner, 2026-12-10: "the
 * shareables should be swipeable"), SHARE on the left for the phone's share
 * sheet and COPY on the right for the clipboard ("let's put the copy button
 * on the right-hand side and share button on the left-hand side"). What a
 * press did shows in the button's own words for two seconds and nowhere
 * else, so nothing on the page moves ("You can just put copied in the
 * button text and then change it back to copy ... I don't like text
 * jittering"). The gym's waiver is on the page DONE goes to, not here. */
function Done({ s, m, format, onHome }: { s: Race2State; m: Mine2 | null; format: RaceFormat; onHome: () => void }) {
  const [at, setAt] = useState(FIRST);
  const [said, setSaid] = useState<{ copy?: string; share?: string }>({});
  const strip = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (k: "copy" | "share", v: string) => {
    if (timer.current) clearTimeout(timer.current);
    setSaid({ [k]: v });
    timer.current = setTimeout(() => setSaid({}), 2000);
  };
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  /* Opens on the middle card. */
  useEffect(() => {
    const el = strip.current;
    if (el) el.scrollLeft = FIRST * el.clientWidth;
  }, [format]);
  const style = STYLES[at][0];
  const src = (v: string) => `${API}/card?style=${v}&format=${format}`;
  const name = `race-day-2-${format === "double" ? "doubles" : "singles"}-${style}.png`;
  const png = async () => {
    const res = await fetch(src(style));
    if (!res.ok) throw new Error("card");
    return res.blob();
  };
  const to = (i: number) => {
    const el = strip.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };
  const share = async () => {
    try {
      const blob = await png();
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
      say("share", "Saved");
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) say("share", "Try again");
    }
  };
  const copy = async () => {
    try {
      /* The promise goes in as it is, so Safari still counts the tap. */
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png() })]);
      say("copy", "Copied");
    } catch {
      say("copy", "Can't copy");
    }
  };
  return (
    <>
      <Head eye={m && m.wave ? `Wave ${m.wave} · ${m.time}` : `Start times by ${s.race.wavesBy.split(", ")[1]}`} title="Opted in." />
      <div
        className="r2-cards"
        ref={strip}
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
          if (i !== at) setAt(Math.max(0, Math.min(STYLES.length - 1, i)));
        }}
      >
        {STYLES.map(([v, l]) => (
          <div key={v} className="r2-card">
            <img src={src(v)} alt={`Race day 2, ${format === "double" ? "doubles" : "singles"}: the ${l.toLowerCase()} card`} />
          </div>
        ))}
      </div>
      <div className="r2-dots" role="tablist" aria-label="The card">
        {STYLES.map(([v, l], i) => (
          <button key={v} type="button" role="tab" aria-selected={at === i} aria-label={l} className={at === i ? "on" : ""} onClick={() => to(i)} />
        ))}
      </div>
      <Bottom>
        <div className="r2-two">
          <Big label={said.share ?? "Share"} onClick={share} />
          <button type="button" className="r2-big ghost" onClick={copy}>
            {said.copy ?? "Copy"}
          </button>
        </div>
        <button type="button" className="r2-link" onClick={onHome}>
          Done
        </button>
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
      <input id={id("name")} value={p.name} onChange={(e) => up("name", e.target.value)} maxLength={60} autoComplete="off" placeholder="First and last" />
      <label htmlFor={id("email")}>Email</label>
      <input id={id("email")} type="email" inputMode="email" value={p.email} onChange={(e) => up("email", e.target.value)} maxLength={120} autoComplete="off" placeholder={who === "you" ? "you@example.com" : "For their wave time"} />
      <label htmlFor={id("birthday")}>Birthday</label>
      <input id={id("birthday")} type="date" value={p.birthday} onChange={(e) => up("birthday", e.target.value)} autoComplete="off" />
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

/* The gym's waiver, after the spot is confirmed (owner, 2026-12-10: "maybe
 * we just have a link to sign the waiver at the bottom"). Signed on the
 * gym's own system; the owner ticks it off in the console. */
function Waiver({ url, center }: { url: string; center?: boolean }) {
  return (
    <a className={`r2-waiver${center ? " center" : ""}`} href={url} target="_blank" rel="noreferrer">
      Sign the gym&rsquo;s waiver →
    </a>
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
export function RowLogo() {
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
