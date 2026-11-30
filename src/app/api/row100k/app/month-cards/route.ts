import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { resolveViewer } from "@/lib/row100kViewer";
import { monthStatsKept, shareMonth } from "@/app/row100k/monthStats";
import { monthStickers, renderMonthSticker, renderMonthStickerGif, type MonthSticker } from "@/app/row100k/monthShare";
import { availableCards } from "@/app/row100k/share/cards";
import { renderCardGif, renderCardPng } from "@/app/row100k/share/serverCard";

/* THE MONTH'S STICKERS for the phone app (owner, 2026-11-28: "the month
 * November 2026 with everyone's meters ... on a shareable sticker ... some
 * shareables for the month stats ... put those in the app"). GET
 *   ?m=2026-11   which month; nothing is this month
 *   &art=1       the deck, every sticker's PNG along with it (base64), as
 *                the row deck sends them (api/row100k/app/cards)
 *   &id=<card>   one sticker, as a PNG
 *   &gif=1       with &id, that sticker as a one-frame GIF on a solid ink
 *                drop (share/stickerGif.ts; owner, 2026-11-29)
 *
 * Any signed-in rower: the figures are the board's, read as the public
 * reads it (row100k/monthStats.ts), so while the blackout hides anyone's
 * meters there is no total and no meters sticker. White on clear. No
 * address, no handle. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
/* A month sticker's PNG: the month's own drawing, or, for the month grids,
 * the share card it names (never another card in its place). */
async function stickerPng(c: MonthSticker, gif = false): Promise<Buffer> {
  if (!c.share) return gif ? renderMonthStickerGif(c) : renderMonthSticker(c);
  const { card: id, data } = c.share;
  const card = availableCards(data).find((x) => x.id === id);
  if (!card) throw new Error(`The share card ${id} cannot draw this month.`);
  return gif ? renderCardGif(card, data) : renderCardPng(card, data);
}

const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

export async function GET(req: Request) {
  const viewer = await resolveViewer();
  if (!viewer.actor) return no("Sign in first.", 401);
  try {
    const q = new URL(req.url).searchParams;
    const month = shareMonth(q.get("m"));
    if (!month) return no("There are no shareables for that month.", 400);
    const rl = await rateLimit({ key: `row-app-month-cards:${viewer.actor.photographerId}`, limit: 240, windowSec: 3600 });
    if (!rl.ok) return no("Too many shareables at once. Try again in a bit.", 429);

    const stats = await monthStatsKept(month);
    const cards = monthStickers(stats);
    const id = q.get("id");
    if (id) {
      const card = cards.find((c) => c.id === id);
      if (!card) return no("No such shareable.", 404);
      const gif = q.get("gif") === "1";
      return new NextResponse(new Uint8Array(await stickerPng(card, gif)), {
        headers: { "Content-Type": gif ? "image/gif" : "image/png", "Content-Disposition": `inline; filename="${month.key}-${card.id}.${gif ? "gif" : "png"}"`, "Cache-Control": "private, max-age=60" },
      });
    }
    const art = q.get("art") === "1";
    return NextResponse.json(
      {
        ok: true,
        month: { key: stats.key, label: stats.label, title: stats.title, live: stats.live, meters: stats.meters, rowers: stats.rowers },
        cards: await Promise.all(
          cards.map(async (c) => {
            let png: string | undefined;
            if (art)
              try {
                png = (await stickerPng(c)).toString("base64");
              } catch (err) {
                console.error(`row app: failed to draw the month sticker ${c.id}`, err);
              }
            return { id: c.id, label: c.label, width: c.width, height: c.height, ...(png ? { png } : {}) };
          }),
        ),
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    console.error("row app: failed to make the month's stickers", err);
    return no("The month's shareables could not be made just now.", 500);
  }
}
