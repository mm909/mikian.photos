import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveViewer } from "@/lib/row100kViewer";
import { DEFAULT_MESSAGE, FORMAT_WORD, MESSAGE_FIELDS, RACE2, UNSET, WAVES_BY, capacityOf, clock, fillMessage, hours, keepAsks, placesIn, planWaves, waveOf } from "@/app/row100k/raceday2";
import { adminBoard, listEntries, recipients, sendToField } from "@/app/row100k/raceday2Data";

/* RACE DAY 2, THE OWNER'S CONSOLE (owner, 2026-12-09, of the app's
 * settings: "a special race day section" with "who's signed up, the waves,
 * letting me order who's going to be on what erg, showing me the 10 slots
 * that are available and who's signed up, showing me the double pairings",
 * "check off if people have signed waivers", "if they've rowed a 5K
 * before, I want to see what their best 5K time is", and "the ability to
 * send out"). Admin only, in every environment, like race day 1's console.
 *
 * GET   the four waves with every line in erg order, each rower's and
 *       partner's best 5K and waiver tick, the withdrawn, the last messages.
 * POST  { action: "order", wave, ids }      ergs 1.. in the order given
 *       { action: "waiver", id, who, on }   who: "rower" | "partner"
 *       { action: "move", id, wave }        to a wave of the same kind, or
 *                                           0 back to the kind's pool
 *       { action: "plan", format, confirm }  sets every wave of that kind
 *                                           (raceday2.ts planWaves: fill,
 *                                           then balance), ergs cleared
 *       { action: "withdraw" | "restore", id }
 *       { action: "delete", id, confirm: true }  a WITHDRAWN entry gone for good
 *                                           (owner, 2026-12-11: "let me delete
 *                                           people from the withdrawn section");
 *                                           a live entry is refused
 *       { action: "preview", text, wave }   who it would reach, nothing sent
 *       { action: "send", text, wave, people, confirm: true }
 *                                           sent; `people` must match the
 *                                           preview's count, so a field that
 *                                           grew between the two is asked
 *                                           about again. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

async function answer(extra: Record<string, unknown> = {}) {
  const board = await adminBoard();
  return NextResponse.json(
    {
      ok: true,
      race: { title: RACE2.title, when: RACE2.when, year: RACE2.year, venue: RACE2.venue, hours: hours(), slots: RACE2.slots, wavesBy: WAVES_BY },
      ...board,
      message: { draft: DEFAULT_MESSAGE, fields: MESSAGE_FIELDS },
      ...extra,
    },
    { headers: NO_STORE },
  );
}

export async function GET() {
  const viewer = await resolveViewer();
  if (!viewer.isAdmin) return no("Not found.", 404);
  try {
    return await answer();
  } catch (err) {
    console.error("raceday2 admin: read failed (table pushed?)", err);
    return no("That could not be read just now.", 503);
  }
}

const idOf = (v: unknown): string | null => (typeof v === "string" && /^[a-z0-9]{1,40}$/i.test(v) ? v : null);
const textOf = (v: unknown): string => (typeof v === "string" ? v.trim().slice(0, 600) : "");
const waveArg = (v: unknown): number | null => (v === null || v === undefined || v === "" || v === 0 ? null : waveOf(Number(v))?.n ?? -1);

export async function POST(req: Request) {
  const viewer = await resolveViewer();
  if (!viewer.isAdmin || !viewer.actor) return no("Not found.", 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.");
  const by = viewer.actor.email;
  try {
    const rows = await listEntries();
    const byId = (v: unknown) => {
      const id = idOf(v);
      return id ? (rows.find((e) => e.id === id) ?? null) : null;
    };

    switch (body.action) {
      case "order": {
        const w = waveOf(Number(body.wave));
        if (!w || !Array.isArray(body.ids)) return no("Which wave, in what order?");
        const inWave = rows.filter((e) => e.wave === w.n && !e.withdrewAt);
        const ids = (body.ids as unknown[]).map(idOf).filter((x): x is string => !!x && inWave.some((e) => e.id === x));
        await db.$transaction([
          db.rowRaceEntry.updateMany({ where: { race: RACE2.slug, wave: w.n }, data: { slot: null } }),
          ...ids.map((id, i) => db.rowRaceEntry.update({ where: { id }, data: { slot: i + 1 } })),
        ]);
        return answer();
      }
      case "waiver": {
        const e = byId(body.id);
        if (!e) return no("No such entry.", 404);
        const stamp = body.on === true ? new Date() : null;
        await db.rowRaceEntry.update({ where: { id: e.id }, data: body.who === "partner" ? { partnerWaiverAt: stamp } : { waiverAt: stamp } });
        return answer();
      }
      case "move": {
        const e = byId(body.id);
        if (!e) return no("Which entry?");
        if (Number(body.wave) === UNSET) {
          await db.rowRaceEntry.update({ where: { id: e.id }, data: { wave: UNSET, slot: null } });
          return answer();
        }
        const w = waveOf(Number(body.wave));
        if (!w) return no("Which wave?");
        if (w.format !== e.format) return no(`Wave ${w.n} is ${FORMAT_WORD[w.format].toLowerCase()}; this is a ${e.format}.`);
        const taken = rows.filter((x) => x.wave === w.n && !x.withdrewAt && x.id !== e.id).length;
        if (taken >= placesIn(w)) return no(`Wave ${w.n} is full.`, 409);
        await db.rowRaceEntry.update({ where: { id: e.id }, data: { wave: w.n, slot: null } });
        return answer();
      }
      case "plan": {
        const f = body.format === "double" ? "double" : body.format === "single" ? "single" : null;
        if (!f) return no("Plan which, singles or doubles?");
        if (body.confirm !== true) return no("Confirm first.");
        const live = rows.filter((e) => e.format === f && !e.withdrewAt);
        /* A racer's own ask (keepAsks, raceday2.ts) holds through the plan. */
        const plan = keepAsks(
          planWaves(
            f,
            live.map((e) => ({ id: e.id, gender: e.gender, createdAt: e.createdAt.getTime() })),
          ),
          live.map((e) => ({ id: e.id, gender: e.gender, note: e.note })),
        );
        await db.$transaction(live.map((e) => db.rowRaceEntry.update({ where: { id: e.id }, data: { wave: plan.get(e.id) ?? UNSET, slot: null } })));
        return answer();
      }
      case "withdraw":
      case "restore": {
        const e = byId(body.id);
        if (!e) return no("No such entry.", 404);
        if (body.action === "restore") {
          const inKind = rows.filter((x) => x.format === e.format && !x.withdrewAt).length;
          if (inKind >= capacityOf(e.format)) return no(`${FORMAT_WORD[e.format]} is full; take somebody out first.`, 409);
          const w = waveOf(e.wave);
          const taken = rows.filter((x) => x.wave === e.wave && !x.withdrewAt).length;
          if (w && taken >= placesIn(w)) {
            await db.rowRaceEntry.update({ where: { id: e.id }, data: { withdrewAt: null, wave: UNSET, slot: null } });
            return answer();
          }
        }
        await db.rowRaceEntry.update({ where: { id: e.id }, data: body.action === "withdraw" ? { withdrewAt: new Date(), slot: null } : { withdrewAt: null } });
        return answer();
      }
      case "delete": {
        const e = byId(body.id);
        if (!e) return no("No such entry.", 404);
        if (!e.withdrewAt) return no("Withdraw them first.", 409);
        if (body.confirm !== true) return no("Confirm the delete.");
        await db.rowRaceEntry.delete({ where: { id: e.id } });
        console.info(`raceday2 admin: ${by} deleted withdrawn entry ${e.id}`);
        return answer();
      }
      case "preview":
      case "send": {
        const text = textOf(body.text);
        if (text.length < 4) return no("Write the message first.");
        const wave = waveArg(body.wave);
        if (wave === -1) return no("No such wave.");
        const list = await recipients(wave);
        if (list.length === 0) return no("Nobody to send to.", 409);
        if (body.action === "preview") {
          const first = list[0];

          return NextResponse.json(
            {
              ok: true,
              preview: {
                people: list.length,
                withEmail: list.filter((p) => /.+@.+\..+/.test(p.email)).length,
                withAccount: list.filter((p) => p.userId).length,
                sample: { to: first.name, subject: waveOf(first.wave) ? `Race day 2: wave ${first.wave} at ${clock(waveOf(first.wave)!.at)}` : "Race day 2", body: fillMessage(text, first) },
              },
            },
            { headers: NO_STORE },
          );
        }
        if (body.confirm !== true) return no("Confirm first.");
        if (Number(body.people) !== list.length) return no(`The list changed: it is ${list.length} people now. Look again and confirm.`, 409);
        const sent = await sendToField({ text, wave, by });
        return answer({ sent });
      }
      default:
        return no("Unknown action.");
    }
  } catch (err) {
    console.error("raceday2 admin: write failed", err);
    return no("That did not save. Try again.", 503);
  }
}
