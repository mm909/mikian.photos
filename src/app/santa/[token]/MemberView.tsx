"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WANTS_MAX } from "@/lib/santa";
import { Wants } from "../Wants";

export type MemberPerson = { id: string; name: string; wants: string; isMe: boolean; isGiftee: boolean };

export type MemberViewProps = {
  token: string;
  groupName: string;
  myName: string;
  myWants: string;
  giftee: { name: string; wants: string } | null;
  people: MemberPerson[];
  /** Mocked data (the screenshot preview): nothing is posted. */
  offline?: boolean;
};

type Status = "idle" | "dirty" | "saving" | "saved" | "error";

/* The member's page body: who they have, their own list (saves itself),
 * everyone's lists. Owner, 2026-11-29: "you need to be able to fill out
 * your wants, see who you have, and also see everyone else's wants. But I
 * think it should be pretty simple." */
export function MemberView(p: MemberViewProps) {
  const [text, setText] = useState(p.myWants);
  const [status, setStatus] = useState<Status>("idle");
  const [err, setErr] = useState("");
  const saved = useRef(p.myWants);
  const latest = useRef(p.myWants);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef(false);

  const save = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const value = latest.current;
    if (value === saved.current) {
      setStatus((s) => (s === "dirty" ? "saved" : s));
      return;
    }
    if (inflight.current) {
      /* One save at a time; try again just after this one lands. */
      timer.current = setTimeout(save, 400);
      return;
    }
    if (p.offline) {
      saved.current = value;
      setStatus("saved");
      return;
    }
    inflight.current = true;
    setStatus("saving");
    try {
      const res = await fetch("/api/santa/wants", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: p.token, wants: value }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) throw new Error(j.error || "Couldn't save — try again.");
      saved.current = value;
      setErr("");
      setStatus(latest.current === value ? "saved" : "dirty");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save — try again.");
      setStatus("error");
    } finally {
      inflight.current = false;
    }
    if (latest.current !== saved.current && !timer.current) timer.current = setTimeout(save, 900);
  }, [p.offline, p.token]);

  const onChange = (v: string) => {
    const value = v.slice(0, WANTS_MAX);
    setText(value);
    latest.current = value;
    setStatus("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, 900);
  };

  /* Leaving with an unsaved change: one last save on the way out. */
  useEffect(() => {
    const flush = () => {
      if (p.offline || latest.current === saved.current) return;
      try {
        navigator.sendBeacon(
          "/api/santa/wants",
          new Blob([JSON.stringify({ token: p.token, wants: latest.current })], { type: "application/json" })
        );
      } catch {
        /* nothing more to do */
      }
    };
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [p.offline, p.token]);

  const first = p.myName.split(" ")[0] || p.myName;
  const gifteeFirst = p.giftee ? p.giftee.name.split(" ")[0] || p.giftee.name : "";

  return (
    <>
      <p className="santa-kicker">Secret Santa · {p.groupName}</p>
      <h1>Hi {first}</h1>

      <section className="santa-card santa-have" aria-label="Who you have">
        {p.giftee ? (
          <>
            <p className="santa-label">You have</p>
            <p className="santa-name">{p.giftee.name}</p>
            <Wants text={p.giftee.wants} empty={`Nothing on ${gifteeFirst}’s list yet — check back.`} />
          </>
        ) : (
          <>
            <p className="santa-label">You have</p>
            <p className="santa-empty" style={{ marginTop: 6 }}>
              Names haven’t been drawn yet. Start your list below in the meantime.
            </p>
          </>
        )}
      </section>

      <h2>Your list</h2>
      <label htmlFor="santa-wants" className="santa-sub" style={{ display: "block", margin: "0 0 8px", fontSize: 15 }}>
        Anything you’d like — ideas, sizes, links, things you love.
      </label>
      <textarea
        id="santa-wants"
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onBlur={save}
        placeholder={"Wool socks (size 10)\nA good mystery novel\nAnything for the garden"}
        maxLength={WANTS_MAX}
      />
      <div className="santa-hint" aria-live="polite">
        <span>
          {status === "saving" && "Saving…"}
          {status === "saved" && <span className="santa-saved">Saved</span>}
          {status === "error" && <span className="santa-err">{err}</span>}
        </span>
        {text.length > WANTS_MAX - 400 && (
          <span>
            {text.length}/{WANTS_MAX}
          </span>
        )}
      </div>

      <h2>Everyone’s lists</h2>
      <section className="santa-card" style={{ marginTop: 0 }}>
        {p.people.map((m) => (
          <div className="santa-person" key={m.id}>
            <p className="santa-name">
              {m.name}
              {m.isMe && <span className="santa-tag santa-tag-you">You</span>}
              {m.isGiftee && <span className="santa-tag santa-tag-them">Your person</span>}
            </p>
            <Wants text={m.isMe ? text : m.wants} empty="Nothing yet." />
          </div>
        ))}
      </section>

      <p className="santa-foot">This page is yours — keep the link to yourself. Merry Christmas.</p>
    </>
  );
}
