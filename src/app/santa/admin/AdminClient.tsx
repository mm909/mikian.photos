"use client";

import { useState } from "react";
import type { AdminMember, AdminState } from "@/lib/santaAdmin";

type Result = { id: string; name: string; ok: boolean; error?: string };
type Answer = { ok: boolean; error?: string; state?: AdminState; results?: Result[]; pairs?: { from: string; to: string }[] };

async function call(body: Record<string, unknown>): Promise<Answer> {
  const res = await fetch("/api/santa/admin", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = (await res.json().catch(() => ({ ok: false, error: `Error ${res.status}` }))) as Answer;
  if (!res.ok && !j.error) j.error = `Error ${res.status}`;
  return j;
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";

const LINES_HINT = "Mom, mom@example.com\nDad, dad@example.com\nSam, sam@example.com";

/* The Secret Santa admin, client half. Owner, 2026-11-29. Every action
 * posts to /api/santa/admin and takes the fresh state back. Sending is two
 * clicks: the button opens a confirm that names every address. */
export function AdminClient({ initial }: { initial: AdminState }) {
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [creating, setCreating] = useState(initial.groups.length === 0);
  const [newName, setNewName] = useState(`Christmas ${new Date().getFullYear()}`);
  const [newLines, setNewLines] = useState("");
  const [addLines, setAddLines] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string; email: string } | null>(null);
  const [confirmSend, setConfirmSend] = useState(false);
  const [confirmResend, setConfirmResend] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pairs, setPairs] = useState<{ from: string; to: string }[] | null>(null);
  const [askReveal, setAskReveal] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const g = state.group;
  const unsent = g ? g.members.filter((m) => !m.emailedAt) : [];
  const emailed = g ? g.members.length - unsent.length : 0;

  const run = async (body: Record<string, unknown>, after?: (a: Answer) => void) => {
    setBusy(true);
    setErr("");
    setNote("");
    try {
      const a = await call(body);
      if (!a.ok) {
        setErr(a.error || "Something went wrong.");
        return;
      }
      if (a.state) setState(a.state);
      after?.(a);
    } catch {
      setErr("Couldn’t reach the server — try again.");
    } finally {
      setBusy(false);
    }
  };

  const reportSends = (a: Answer) => {
    const r = a.results ?? [];
    const failed = r.filter((x) => !x.ok);
    if (!r.length) setNote("Nobody left to email.");
    else if (failed.length) setErr(`Sent ${r.length - failed.length} of ${r.length}. Failed: ${failed.map((f) => `${f.name} (${f.error})`).join(", ")}`);
    else setNote(`Sent ${r.length} ${r.length === 1 ? "email" : "emails"}.`);
  };

  const selectGroup = (id: string) => {
    setPairs(null);
    setAskReveal(false);
    setConfirmSend(false);
    setConfirmDelete(false);
    setEditing(null);
    setCreating(false);
    run({ action: "state", groupId: id });
  };

  const copy = async (m: AdminMember) => {
    try {
      await navigator.clipboard.writeText(m.link);
      setCopied(m.id);
      setTimeout(() => setCopied((c) => (c === m.id ? null : c)), 1500);
    } catch {
      window.prompt("Copy this link", m.link);
    }
  };

  return (
    <>
      {state.groups.length > 0 && (
        <div className="santa-groups">
          {state.groups.map((x) => (
            <button
              key={x.id}
              type="button"
              className={`santa-chip ${g?.id === x.id && !creating ? "santa-chip-on" : ""}`}
              onClick={() => selectGroup(x.id)}
              disabled={busy}
            >
              {x.name} · {x.count}
            </button>
          ))}
          <button type="button" className={`santa-chip ${creating ? "santa-chip-on" : ""}`} onClick={() => setCreating(true)}>
            + New group
          </button>
        </div>
      )}

      {err && (
        <p className="santa-err" style={{ whiteSpace: "pre-wrap", marginTop: 16 }} role="alert">
          {err}
        </p>
      )}
      {note && <p className="santa-saved" style={{ marginTop: 16 }}>{note}</p>}

      {creating && (
        <section className="santa-card">
          <h2 style={{ marginTop: 0 }}>New group</h2>
          <label className="santa-sub" style={{ display: "block", margin: "8px 0 4px", fontSize: 14 }}>
            Name
          </label>
          <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={80} />
          <label className="santa-sub" style={{ display: "block", margin: "14px 0 4px", fontSize: 14 }}>
            People — one per line, “Name, email”
          </label>
          <textarea value={newLines} onChange={(e) => setNewLines(e.target.value)} placeholder={LINES_HINT} />
          <div className="santa-row" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="santa-btn santa-btn-pine"
              disabled={busy || !newName.trim() || !newLines.trim()}
              onClick={() =>
                run({ action: "create", name: newName, lines: newLines }, () => {
                  setCreating(false);
                  setNewLines("");
                })
              }
            >
              Create group
            </button>
            {state.groups.length > 0 && (
              <button type="button" className="santa-link" onClick={() => setCreating(false)}>
                Cancel
              </button>
            )}
          </div>
        </section>
      )}

      {g && !creating && (
        <section className="santa-card">
          <h2 style={{ marginTop: 0 }}>{g.name}</h2>
          <p className="santa-sub">
            {g.members.length} people ·{" "}
            {g.drawnAt ? `names drawn ${when(g.drawnAt)}` : "names not drawn"} · {emailed} of {g.members.length} emailed
          </p>

          <table className="santa-table" style={{ marginTop: 14 }}>
            <thead>
              <tr>
                <th>Person</th>
                <th>List</th>
                <th>Email</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {g.members.map((m) =>
                editing?.id === m.id ? (
                  <tr key={m.id}>
                    <td colSpan={4}>
                      <div className="santa-row">
                        <input type="text" style={{ flex: "1 1 160px" }} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                        <input type="email" style={{ flex: "2 1 220px" }} value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
                        <button
                          type="button"
                          className="santa-btn santa-btn-small santa-btn-pine"
                          disabled={busy}
                          onClick={() => run({ action: "edit", memberId: m.id, name: editing.name, email: editing.email }, () => setEditing(null))}
                        >
                          Save
                        </button>
                        <button type="button" className="santa-link" onClick={() => setEditing(null)}>
                          Cancel
                        </button>
                      </div>
                      {g.sent && editing.email.trim().toLowerCase() !== m.email && (
                        <p className="santa-sub" style={{ fontSize: 13 }}>
                          A new address shows as not emailed — resend it after saving.
                        </p>
                      )}
                    </td>
                  </tr>
                ) : (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.name}</strong>
                      <div className="santa-mono">{m.email}</div>
                      <div className="santa-row" style={{ gap: 8, marginTop: 2 }}>
                        <button type="button" className="santa-link" style={{ fontSize: 13 }} onClick={() => copy(m)}>
                          {copied === m.id ? "Copied" : "Copy link"}
                        </button>
                        <a className="santa-link" style={{ fontSize: 13 }} href={m.link} target="_blank" rel="noopener noreferrer">
                          Open
                        </a>
                      </div>
                    </td>
                    <td>{m.hasWants ? <span className="santa-ok">List filled in</span> : <span className="santa-no">No list yet</span>}</td>
                    <td>{m.emailedAt ? <span className="santa-ok">Emailed {when(m.emailedAt)}</span> : <span className="santa-no">Not emailed</span>}</td>
                    <td>
                      <div className="santa-row" style={{ gap: 8 }}>
                        <button type="button" className="santa-link" style={{ fontSize: 13 }} onClick={() => setEditing({ id: m.id, name: m.name, email: m.email })}>
                          Edit
                        </button>
                        {!g.sent && (
                          <button type="button" className="santa-link" style={{ fontSize: 13 }} disabled={busy} onClick={() => run({ action: "remove", memberId: m.id })}>
                            Remove
                          </button>
                        )}
                        {g.sent && g.drawnAt && confirmResend !== m.id && (
                          <button type="button" className="santa-link" style={{ fontSize: 13 }} onClick={() => setConfirmResend(m.id)}>
                            {m.emailedAt ? "Resend" : "Send"}
                          </button>
                        )}
                      </div>
                      {confirmResend === m.id && (
                        <div className="santa-confirm" style={{ padding: 10, marginTop: 6 }}>
                          <p style={{ margin: "0 0 8px", fontSize: 14 }}>Email {m.email} their Secret Santa now?</p>
                          <div className="santa-row" style={{ gap: 8 }}>
                            <button
                              type="button"
                              className="santa-btn santa-btn-small santa-btn-red"
                              disabled={busy}
                              onClick={() => run({ action: "resend", memberId: m.id }, (a) => { setConfirmResend(null); reportSends(a); })}
                            >
                              Yes, send
                            </button>
                            <button type="button" className="santa-link" style={{ fontSize: 13 }} onClick={() => setConfirmResend(null)}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>

          {!g.sent && (
            <div style={{ marginTop: 18 }}>
              <label className="santa-sub" style={{ display: "block", margin: "0 0 4px", fontSize: 14 }}>
                Add people — “Name, email”, one per line{g.drawnAt ? " (clears the draw)" : ""}
              </label>
              <textarea style={{ minHeight: 70 }} value={addLines} onChange={(e) => setAddLines(e.target.value)} placeholder="Grandma, grandma@example.com" />
              <button
                type="button"
                className="santa-btn santa-btn-small"
                style={{ marginTop: 8 }}
                disabled={busy || !addLines.trim()}
                onClick={() => run({ action: "add", groupId: g.id, lines: addLines }, () => setAddLines(""))}
              >
                Add
              </button>
            </div>
          )}

          <hr className="santa-rule" />

          <div className="santa-row">
            {!g.sent && (
              <button
                type="button"
                className={`santa-btn ${g.drawnAt ? "" : "santa-btn-pine"}`}
                disabled={busy || g.members.length < 2}
                onClick={() => run({ action: "draw", groupId: g.id }, () => { setPairs(null); setNote("Names drawn."); })}
              >
                {g.drawnAt ? "Re-draw names" : "Draw names"}
              </button>
            )}
            {g.drawnAt && unsent.length > 0 && !confirmSend && (
              <button type="button" className="santa-btn santa-btn-red" disabled={busy} onClick={() => setConfirmSend(true)}>
                Send {unsent.length} {unsent.length === 1 ? "email" : "emails"}…
              </button>
            )}
          </div>
          {!g.drawnAt && g.members.length >= 2 && (
            <p className="santa-sub" style={{ fontSize: 14 }}>Nobody draws themselves. You can re-draw as often as you like until the emails go out.</p>
          )}

          {confirmSend && g.drawnAt && (
            <div className="santa-confirm">
              <p style={{ margin: "0 0 8px" }}>
                <strong>
                  Send {unsent.length} {unsent.length === 1 ? "email" : "emails"} now?
                </strong>{" "}
                Each person gets who they have and their link. After this the draw is final.
              </p>
              <ul style={{ margin: "0 0 12px", paddingLeft: 20, fontSize: 14 }}>
                {unsent.map((m) => (
                  <li key={m.id}>
                    {m.name} — {m.email}
                  </li>
                ))}
              </ul>
              <div className="santa-row">
                <button
                  type="button"
                  className="santa-btn santa-btn-red"
                  disabled={busy}
                  onClick={() => run({ action: "send", groupId: g.id }, (a) => { setConfirmSend(false); reportSends(a); })}
                >
                  {busy ? "Sending…" : `Yes, send ${unsent.length}`}
                </button>
                <button type="button" className="santa-link" disabled={busy} onClick={() => setConfirmSend(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {g.drawnAt && (
            <div style={{ marginTop: 22 }}>
              {pairs ? (
                <>
                  <ul style={{ margin: "0 0 8px", paddingLeft: 20, fontSize: 15 }}>
                    {pairs.map((p) => (
                      <li key={p.from}>
                        {p.from} → <strong>{p.to}</strong>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="santa-link" style={{ fontSize: 13 }} onClick={() => setPairs(null)}>
                    Hide pairs
                  </button>
                </>
              ) : askReveal ? (
                <p style={{ fontSize: 14, margin: 0 }}>
                  This shows who has whom — including who has you.{" "}
                  <button
                    type="button"
                    className="santa-link"
                    disabled={busy}
                    onClick={() => run({ action: "pairs", groupId: g.id }, (a) => { setPairs(a.pairs ?? []); setAskReveal(false); })}
                  >
                    Show me
                  </button>{" "}
                  ·{" "}
                  <button type="button" className="santa-link" onClick={() => setAskReveal(false)}>
                    Never mind
                  </button>
                </p>
              ) : (
                <button type="button" className="santa-link" style={{ fontSize: 13, color: "var(--mute)" }} onClick={() => setAskReveal(true)}>
                  Reveal pairs
                </button>
              )}
            </div>
          )}

          {!g.sent && (
            <div style={{ marginTop: 22 }}>
              {confirmDelete ? (
                <p style={{ fontSize: 14, margin: 0 }}>
                  Delete {g.name} and everyone’s lists in it?{" "}
                  <button
                    type="button"
                    className="santa-link"
                    style={{ color: "var(--red)" }}
                    disabled={busy}
                    onClick={() => run({ action: "deleteGroup", groupId: g.id }, (a) => { setConfirmDelete(false); if (!a.state?.groups.length) setCreating(true); })}
                  >
                    Delete
                  </button>{" "}
                  ·{" "}
                  <button type="button" className="santa-link" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </button>
                </p>
              ) : (
                <button type="button" className="santa-link" style={{ fontSize: 13, color: "var(--mute)" }} onClick={() => setConfirmDelete(true)}>
                  Delete group
                </button>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
