import { analyseSession } from "@/lib/pm5/analysis";
import { validateTelemetryDoc } from "@/lib/pm5/session";
import { createCanvas } from "@napi-rs/canvas";
import { loadFaces } from "./faces";
import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { accentOn, capsOn, paletteOf } from "@/lib/rowPalette";
import { siteSettings } from "@/lib/rowSettings";
import type { Viewer } from "@/lib/row100kViewer";
import { buildProfile } from "../r/[num]/profileData";
import { m2dShare } from "../m2d";
import { setCardAccent, setCardLifted } from "./accent";
import { stillGif, withoutShadows } from "./stickerGif";
import { RACE_CARD_IDS, RACE_TIME_CARD_IDS, availableCards, rowBibCard, rowLifetimeCard, type ShareCard, type ShareData, type ShareFonts } from "./cards";

/* A SHARE CARD, DRAWN ON THE SERVER (2026-11-20). The cards are canvases
 * (cards.ts), and until now only a browser drew them. The phone app has no
 * browser canvas, so the same draw functions run here on a canvas of the
 * server's (@napi-rs/canvas: Skia, the engine Chrome draws with) and the
 * answer is the PNG. One set of drawing code for the site's share dialog
 * and the app's stickers; nothing is drawn twice.
 *
 * The faces are the site's three, read off the font files beside this file
 * (the browser gets the same faces from next/font). The accent is the site
 * palette's, cut for the look, as RowSite.tsx hands it to the dialog.
 *
 * Race cards are left out: they load a venue mark with `new Image()`, which
 * is a browser thing. SERVER ONLY. */

/* The faces live in faces.ts, with no reads behind them, so a script that
 * only paints (scripts/month-gif.ts) need not load the profile code. */
export { loadFaces };

export const SERVER_FONTS: ShareFonts = { black: '"Archivo Black"', mono: '"Space Mono"' };

const NOT_HERE = new Set<string>([...RACE_CARD_IDS, ...RACE_TIME_CARD_IDS]);

/* The cards a payload can draw on the server, with the owner's OFF switches
 * honoured (rowSettings cards.off), as the site's picker honours them. */
export async function serverCards(data: ShareData): Promise<ShareCard[]> {
  const settings = await siteSettings();
  const off = new Set(settings.cardsOff);
  const list = availableCards(data).filter((c) => !NOT_HERE.has(c.id) && !off.has(c.id));
  /* THE BIB (owner, 2026-11-26: "a sticker that shows their name, their
   * bib number, and the row logo"): the app's own card (cards.ts
   * rowBibCard), first of the rower's set, after the M2D ones the deck
   * opens on while the Holiday Challenge runs. Its id is not m2d-, so the
   * app's row and profile viewers show it. An off switch for its id in
   * cards.off is honoured, as for every other card. */
  if (!off.has(rowBibCard.id)) {
    let at = 0;
    list.forEach((c, i) => {
      if (c.id.startsWith("m2d-")) at = i + 1;
    });
    list.splice(at, 0, rowBibCard);
  }
  /* ALL TIME (owner, 2026-11-29: "I need shareables for my lifetime
   * meters"): the app's own, like the bib, after the month total. */
  if (!off.has(rowLifetimeCard.id) && rowLifetimeCard.available?.(data) !== false) {
    const total = list.findIndex((c) => c.id === "rowtember-total");
    list.splice(total >= 0 ? total + 1 : list.length, 0, rowLifetimeCard);
  }
  return list;
}

export async function renderCardPng(card: ShareCard, data: ShareData): Promise<Buffer> {
  loadFaces();
  const settings = await siteSettings();
  const cut = accentOn(paletteOf(settings.palette), settings.look);
  /* Module state, set immediately before the synchronous draw. */
  setCardAccent(cut.accent, capsOn(cut.accent));
  const canvas = createCanvas(card.width, card.height);
  const ctx = canvas.getContext("2d");
  /* EVERY STICKER LIFTS OFF THE PHOTO AS THE BIB DOES (owner, 2026-11-27:
   * "the bib number 001 looks less flat than the 5,000 meters ... a
   * backdrop or like a shadow in the back probably looks good regardless"):
   * the card is drawn on its own, then laid down with the bib's shadow
   * (cards.ts rowBibCard: black at 55%, blur 16, down 3) cast from
   * everything it drew.
   *
   * EVERY ONE, THE STAMP INCLUDED (owner, 2026-11-29: "there's a difference
   * between how our logo looks when there's a drop shadow versus when
   * there's not ... it looks a lot better when there's a drop shadow"). The
   * cards that cast their own shadow (the bib, the club, the elite, lights
   * out, the boards, the daily lists) cast it on their type and not on the
   * ROW stamp, and were left unlifted so as not to shadow twice. Now their
   * own shadows are ignored (stickerGif.ts withoutShadows) and they are
   * lifted with the rest: one shadow, once, under everything, the stamp
   * too. */
  const flat = createCanvas(card.width, card.height);
  setCardLifted(true);
  try {
    card.draw(withoutShadows(flat.getContext("2d")) as unknown as CanvasRenderingContext2D, data, SERVER_FONTS);
  } finally {
    setCardLifted(false);
  }
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(flat, 0, 0);
  return canvas.toBuffer("image/png");
}

/* THE SAME STICKER AS A GIF (owner, 2026-11-29: the PNG copied out of the
 * app lost its clear ground in Instagram Edits; a GIF kept it). Drawn flat,
 * every soft shadow of its own ignored, and laid on the solid ink drop
 * (stickerGif.ts), since a GIF has no half-clear pixel to cast a soft one. */
export async function renderCardGif(card: ShareCard, data: ShareData): Promise<Buffer> {
  loadFaces();
  const settings = await siteSettings();
  const cut = accentOn(paletteOf(settings.palette), settings.look);
  setCardAccent(cut.accent, capsOn(cut.accent));
  const flat = createCanvas(card.width, card.height);
  setCardLifted(true);
  try {
    card.draw(withoutShadows(flat.getContext("2d")) as unknown as CanvasRenderingContext2D, data, SERVER_FONTS);
  } finally {
    setCardLifted(false);
  }
  return stillGif(flat);
}

/* WHAT A VIEWER MAY SHARE. The site mounts a share surface on a rower's
 * page for the rower and for an admin, nobody else, so the same two get a
 * payload here. With `rowId` the payload is that row's (its month, and the
 * row itself for THIS ROW); without, the viewer's own current month.
 * Null means no: not signed in, not theirs, or no such row. */
/* WHY THE STICKERS WERE SLOW (owner, 2026-11-22: "why do our shareables
 * take so long to load?"): the app asks for the list and then for each
 * sticker as its own picture, and every one of those requests worked out
 * the rower's whole profile again before drawing. Now the numbers behind a
 * rower's deck are worked out once and kept for a minute, so the list and
 * all its pictures share one read. Per server instance; a miss only costs
 * what it used to. */
const DECK_TTL_MS = 60_000;
const decks = new Map<string, { at: number; data: Promise<ShareData | null> }>();
export function shareDataFor(viewer: Viewer, rowId: string | null, forNum: number | null = null): Promise<ShareData | null> {
  if (!viewer.actor) return Promise.resolve(null);
  const key = `${viewer.actor.photographerId}|${rowId ?? ""}|${forNum ?? ""}`;
  const hit = decks.get(key);
  if (hit && Date.now() - hit.at < DECK_TTL_MS) return hit.data;
  const data = readShareData(viewer, rowId, forNum);
  decks.set(key, { at: Date.now(), data });
  data.catch(() => decks.delete(key));
  if (decks.size > 200) for (const [k, v] of decks) if (Date.now() - v.at >= DECK_TTL_MS) decks.delete(k);
  return data;
}

/* ANOTHER ROWER'S STICKERS (owner, 2026-12-01, of Shareables on someone else's profile: "Yes,
 * build it"): `forNum` asks for that rower's month deck, for any signed-in viewer, but only where
 * their page is open to that viewer (not private to them, not blocked either way) and the board
 * is not hiding them right now (lights out); a row's own deck stays the rower's and an admin's. */
async function readShareData(viewer: Viewer, rowId: string | null, forNum: number | null = null): Promise<ShareData | null> {
  if (!viewer.actor) return null;
  let num = viewer.me?.rowerNumber ?? null;
  const other = !rowId && forNum !== null && forNum !== num;
  if (!rowId && forNum !== null) num = forNum;
  let month: string | undefined;
  /* Whose meters the M2D stickers count (2026-11-25). */
  let pid: string | null = viewer.myParticipantId;
  if (rowId) {
    const entry = await db.rowEntry.findFirst({
      where: { id: rowId, challenge: CHALLENGE },
      select: { day: true, participant: { select: { id: true, rowerNumber: true } } },
    });
    if (!entry) return null;
    if (!viewer.isAdmin && entry.participant.id !== viewer.myParticipantId) return null;
    num = entry.participant.rowerNumber;
    pid = entry.participant.id;
    month = entry.day.slice(0, 7);
  }
  if (!num) return null;
  const built = await buildProfile(num, month);
  if (!built) return null;
  if (!built.view.isMe && !viewer.isAdmin && !(other && built.rel.access === "open" && !built.view.masked)) return null;
  if (other) pid = built.view.rower.id;
  const row = rowId ? built.view.rows.find((r) => r.id === rowId) : undefined;
  /* A row off a connected erg brings its averages and its 500 m splits,
   * for the receipt and the splits stickers. A recording that cannot be
   * read costs those two extras and nothing else. */
  let erg: { watts: number | null; spm: number | null } | null = null;
  let splits: { endMeters: number; seconds: number }[] = [];
  if (row) {
    try {
      const t = await db.rowTelemetry.findFirst({ where: { entryId: row.id }, select: { avgWatts: true, avgSpm: true, data: true } });
      if (t) {
        erg = { watts: t.avgWatts, spm: t.avgSpm };
        const doc = validateTelemetryDoc(t.data);
        if (typeof doc !== "string") splits = analyseSession({ doc, history: [] }).splits.filter((s) => s.seconds > 0).map((s) => ({ endMeters: Math.round(s.endMeters / 10) * 10, seconds: s.seconds }));
      }
    } catch (err) {
      console.error("row app: recording unreadable for a row's stickers", err);
    }
  }
  /* THE M2D FIGURES for the dollar stickers (row100k/m2d.ts), once the
   * Holiday Challenge is open. A miss costs those three stickers only. */
  let m2d: ShareData["m2d"] = null;
  try {
    m2d = await m2dShare(pid, row ? { day: row.day, meters: row.meters } : null);
  } catch (err) {
    console.error("row app: M2D figures unreadable for the stickers", err);
  }
  return { ...built.view.shareData, m2d, lifetime: { meters: built.lifetime.meters }, row: row ?{ day: row.day, meters: row.meters, seconds: row.seconds, title: row.title, erg, splits } : null };
}
