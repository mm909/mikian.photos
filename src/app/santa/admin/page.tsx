import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { loadAdminState, type AdminState } from "@/lib/santaAdmin";
import { santaAdminAllowed } from "@/lib/santaGate";
import { PAPER, css, fraunces } from "../theme";
import { AdminClient } from "./AdminClient";

/* /santa/admin — the owner runs Secret Santa here (owner, 2026-11-29):
 * paste "Name, email" lines, fix the list, draw, then send the emails.
 * Owner-only in production, open on a local dev server (santaGate.ts, the
 * CLAUDE.md development gate); robots off. It never shows who has whom
 * unless he clicks "reveal pairs" — he is in the draw too. */

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: PAPER };

export const metadata: Metadata = {
  title: "Secret Santa — admin",
  robots: { index: false, follow: false },
};

export default async function SantaAdminPage({ searchParams }: { searchParams: { g?: string } }) {
  if (!(await santaAdminAllowed())) notFound();

  let state: AdminState = { groups: [], group: null };
  let unreadable = false;
  try {
    state = await loadAdminState(searchParams.g ?? null);
  } catch (err) {
    console.error("santa admin: failed to read the tables (pushed?)", err);
    unreadable = true;
  }

  return (
    <main className={`santa ${fraunces.variable}`}>
      <style>{css}</style>
      <div className="santa-wrap santa-wide">
        <p className="santa-kicker">Secret Santa · admin</p>
        <h1>Secret Santa</h1>
        {unreadable ? (
          <p className="santa-err" style={{ marginTop: 16 }}>
            The Secret Santa tables can’t be read yet — they arrive with the next production deploy.
          </p>
        ) : (
          <AdminClient initial={state} />
        )}
      </div>
    </main>
  );
}
