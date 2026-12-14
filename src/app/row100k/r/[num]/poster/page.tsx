import type { Metadata } from "next";
import { appOnly } from "../../../GetTheApp";
import { forcedBlackout } from "@/lib/blackoutRules";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CHALLENGE, FIRST_DAY_TAG, START_MS, fmtRowerNumber, nowMs } from "@/lib/row100k";
import { barProps, resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono, css } from "../../../theme";
import { RowBar } from "../../../RowBar";
import { RowFooter } from "../../../RowFooter";
import { rowerPosterData } from "../../../poster/data";
import { poCss } from "../../../poster/studioCss";
import type { RowerPoster } from "../../../poster/types";
import { PosterStudio } from "../../../posters/PosterStudio";

export const dynamic = "force-dynamic";

/* A ROWER'S POSTER (SPEC.md §11): the same studio with the subject fixed.
 * PUBLIC since 2026-09-16 (owner: "make the posters public. Only the
 * racer's copy") — it was admin-only before that. The payload is the
 * public-board one (poster/data.ts): one of the elite gets blocks on their
 * own poster, because the poster leaves the site; an admin's test blackout
 * forces the window the way it does everywhere. */

function parseNum(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 999999 ? n : null;
}

export async function generateMetadata({ params }: { params: { num: string } }): Promise<Metadata> {
  const num = parseNum(params.num);
  let name: string | null = null;
  if (num) {
    try {
      const p = await db.rowParticipant.findUnique({
        where: { challenge_rowerNumber: { challenge: CHALLENGE, rowerNumber: num } },
        select: { displayName: true },
      });
      name = p?.displayName ?? null;
    } catch {
      name = null;
    }
  }
  return {
    title: num && name ? `Rower ${fmtRowerNumber(num)} · ${name} — poster` : "Rower — poster",
    robots: { index: false, follow: false },
  };
}

export default async function RowerPosterPage({ params }: { params: { num: string } }) {
  const num = parseNum(params.num);
  if (!num) notFound();
  /* In the app now (GetTheApp.tsx appOnly, owner 2026-12-13). */
  const gate = await appOnly(num);
  if (gate) return gate;
  const viewer = await resolveViewer();

  const before = nowMs() < START_MS;
  let rower: RowerPoster | null = null;
  if (!before) {
    rower = await rowerPosterData(num, { forceBlackout: forcedBlackout(viewer.preview) }).catch((err: unknown) => {
      console.error(`row100k/r/${num}/poster: payload failed`, err);
      return null;
    });
    if (!rower) notFound();
  }

  return (
    <div className={`row100k ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <style>{poCss}</style>

      <RowBar {...barProps(viewer)} />

      <section>
        <div className="wrap">
          <div className="sec-head">
            <h2>
              {rower ? `${fmtRowerNumber(rower.rower.rowerNumber)} ${rower.rower.name}` : "The poster"}
            </h2>
            {/* No descriptor on the right (owner, 2026-09-25: remove the
                commentary ONE ROWER · PRINT OR INSTAGRAM). */}
          </div>
          {before || !rower ? (
            <p className="po-first">FIRST STROKE {FIRST_DAY_TAG}</p>
          ) : (
            <PosterStudio rower={rower} community={null} roster={null} fixed />
          )}
        </div>
      </section>

      <RowFooter />
    </div>
  );
}
