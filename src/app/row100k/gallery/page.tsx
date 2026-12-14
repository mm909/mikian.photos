import type { Metadata } from "next";
import { appOnly } from "../GetTheApp";
import { notFound } from "next/navigation";
import path from "path";
import { readdir } from "fs/promises";
import { getEffectiveActor } from "@/lib/permissions";
import { isRow100kAdmin } from "@/lib/row100k";
import { listGallery } from "../galleryList";
import { photoUrl, photosServable, thumbKey } from "../photoUrls";
import { archivo, archivoBlack, spaceMono, css } from "../theme";
import { RowBar } from "../RowBar";
import { RowFooter } from "../RowFooter";
import { Gallery } from "./Gallery";
import manifest from "./manifest.json";

export const dynamic = "force-dynamic";

/* RETIRED for now (owner, 2026-09-16: "we can retire the shirt page and
 * the gallery page for now"): the public URL 404s. Admins still get the
 * page, because the upload strip below is the ONLY way a gallery shot gets
 * published, and the posters (../poster/racePhoto.ts) and the race console
 * photo picker (/api/row100k/raceday/settings) keep reading the newest one —
 * the owner is shooting all month. Flip this one const to bring it back for
 * everyone. The listing (../galleryList.ts) and the sign and delete API
 * routes stay as they are. */
const RETIRED = true;

export const metadata: Metadata = {
  title: "The gallery — Rowtember",
  description: "The month in photos — Rowtember, shot by Mikian.",
};

/* Photos come from TWO places, merged into one grid:
 *
 * 1. R2, under row100k/gallery/ — the live batch. The admin upload control
 *    on this page presigns a PUT per file (see /api/row100k/gallery/sign),
 *    so new photos appear on the next page load with NO deploy. Newest
 *    upload first. The listing is the shared, tagged cache in
 *    ../galleryList.ts — the sign and delete routes revalidate it, so this
 *    page never lists the bucket on a plain visit.
 * 2. public/row100k/rowtember-profiles — the legacy batch that ships with
 *    deploys (camera JPGs batch-copied off the card; filename is the shot
 *    sequence, so higher number = shot later = shown first). Appended after
 *    the R2 set.
 *
 * The page is PUBLIC, like the rest of /row100k — only the upload strip is
 * admin-gated (the Uploader render below plus the 403 on the sign route).
 * Everything under public/ is world-readable at its URL once deployed, and
 * the R2 photos are served straight from the public CDN (../photoUrls.ts) —
 * all of it is published work, nothing private lives here.
 *
 * Deletable-ness follows the source: every R2 entry carries its bucket `key`
 * down to the client so the admin can unpublish it (see
 * /api/row100k/gallery/delete); legacy public/ entries get key: null, because
 * they ship inside the deploy and no runtime call can remove them.
 *
 * Thumbnails: an R2 upload may carry a small companion object at
 * thumbKey(mainKey) — "uuid.thumb.jpg" next to "uuid.jpg" (see
 * ../photoUrls.ts). Grid tiles render the thumb when one exists (decided in
 * the SAME cached listing — no extra requests) and the lightbox always gets
 * the full image. Legacy public/ photos have no thumbs and render full-size. */
const GALLERY_DIR = path.join(process.cwd(), "public", "row100k", "rowtember-profiles");

/* Gallery-only styles — scoped with a .gal- prefix; theme.ts stays untouched.
 * Rendered as the text child of a style tag, so no double quotes and no
 * angle brackets anywhere in the string (see the note in theme.ts).
 *
 * Owner-approved exception to the paper palette: the grid band is pure black,
 * Google-Photos style, full-bleed outside the 760px wrap. Tight 8px gutters
 * (6px on mobile), like the Google album reference. Every cell is a fixed
 * 4:5 frame — the owner exports at 1670x2088 — and every image renders
 * object-fit contain on a white tile, so nothing ever crops: a 4:5 photo
 * fills the cell exactly and any other shape letterboxes white. Thin white
 * border, no mat, no shadow, no radius, no hover motion. */
const galleryCss = `
.row100k .gal-band{background:#000;padding:12px 12px 48px}
.row100k .gal-admin{max-width:1800px;margin:0 auto 12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:12px}
.row100k .gal-add{appearance:none;-webkit-appearance:none;background:none;border:2px solid #fff;border-radius:0;color:#fff;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;padding:8px 14px;margin:0;cursor:pointer}
.row100k .gal-add:disabled{opacity:.5;cursor:default}
.row100k .gal-progress{font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8a8a85;margin:0}
.row100k .gal-errs{max-width:1800px;margin:-4px auto 12px;padding:0;list-style:none;text-align:right}
.row100k .gal-errs li{font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#d9a0a0;margin:0 0 4px}
.row100k .gal-empty{font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8a8a85;text-align:center;margin:48px 0;padding:0}
.row100k .gal-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;max-width:1800px;margin:0 auto}
.row100k .gal-tile{display:block;appearance:none;-webkit-appearance:none;margin:0;padding:0;width:100%;aspect-ratio:4/5;border:2px solid #fff;border-radius:0;background:#fff;overflow:hidden;cursor:pointer}
.row100k .gal-tile img{display:block;width:100%;height:100%;object-fit:contain}
@media (max-width:1279px){.row100k .gal-grid{grid-template-columns:repeat(4,1fr)}}
@media (max-width:899px){.row100k .gal-grid{grid-template-columns:repeat(3,1fr)}}
@media (max-width:599px){.row100k .gal-grid{grid-template-columns:repeat(2,1fr);gap:6px}.row100k .gal-band{padding:8px 6px 36px}}
.row100k .gal-tile:focus,.row100k .gal-add:focus{outline:none}
.row100k .gal-tile:focus-visible,.row100k .gal-add:focus-visible{outline:2px solid #fff;outline-offset:2px}
.row100k .gal-del{position:fixed;z-index:1001;left:16px;bottom:14px;display:flex;flex-direction:column;align-items:flex-start;gap:8px}
.row100k .gal-del-row{display:flex;align-items:center;gap:8px}
.row100k .gal-del-btn{appearance:none;-webkit-appearance:none;background:none;border:2px solid #b3400f;border-radius:0;color:#e0703f;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;padding:8px 12px;margin:0;cursor:pointer}
.row100k .gal-del-btn:hover{color:#fff;background:#b3400f}
.row100k .gal-del-btn.is-sure{background:#b3400f;color:#fff}
.row100k .gal-del-keep{appearance:none;-webkit-appearance:none;background:none;border:2px solid #fff;border-radius:0;color:#fff;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;padding:8px 12px;margin:0;cursor:pointer}
.row100k .gal-del-btn:disabled,.row100k .gal-del-keep:disabled{opacity:.5;cursor:default}
.row100k .gal-del-err{font-family:var(--row-mono),monospace;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#d9a0a0;margin:0;max-width:60vw}
.row100k .gal-del-btn:focus,.row100k .gal-del-keep:focus{outline:none}
.row100k .gal-del-btn:focus-visible,.row100k .gal-del-keep:focus-visible{outline:2px solid #fff;outline-offset:2px}
@media (max-width:599px){.row100k .gal-del{left:10px;bottom:44px}}
`;

/* The month in photos, newest first. Public, like the rest of /row100k —
 * the actor lookup below only decides whether the admin upload strip
 * renders. */
export default async function GalleryPage() {
  /* In the app now (GetTheApp.tsx appOnly, owner 2026-12-13). */
  const gate = await appOnly();
  if (gate) return gate;
  let admin = false;
  try {
    const actor = await getEffectiveActor();
    admin = !!actor && isRow100kAdmin(actor.email, actor.roles);
  } catch {
    /* no session backend in some local setups — the page is public anyway */
  }
  // While retired, only admins get through (see the RETIRED note above).
  if (RETIRED && !admin) notFound();

  // Source (a): the live R2 batch, newest upload first, on public CDN URLs.
  // The cached listing already folded the .thumb. companions onto their
  // mains (hasThumb) — no per-photo existence checks. Fails soft to just the
  // public batch — a listing hiccup should never blank the page.
  let r2Photos: { src: string; full: string; key: string | null }[] = [];
  try {
    if (photosServable()) {
      const mains = await listGallery();
      r2Photos = await Promise.all(
        mains.map(async (o) => {
          const [full, thumb] = await Promise.all([
            photoUrl(o.key),
            o.hasThumb ? photoUrl(thumbKey(o.key)) : Promise.resolve(null),
          ]);
          return { src: thumb ?? full, full, key: o.key };
        })
      );
    }
  } catch (err) {
    console.error("row100k gallery: R2 listing failed", err);
    r2Photos = [];
  }

  // Source (b): the legacy public/ batch. Local dev reads the folder live;
  // production (Vercel) has no public/ on the serverless filesystem, so the
  // readdir throws and we fall back to the manifest that `prebuild`
  // snapshotted at deploy time (scripts/gallery-manifest.mjs). This batch
  // only changes with a deploy — new photos go through the R2 upload above.
  let files: string[];
  try {
    files = (await readdir(GALLERY_DIR)).filter((f) => /\.jpe?g$/i.test(f));
  } catch {
    files = [...manifest];
  }

  // Newest first: descending by camera sequence. Numeric-aware so a future
  // 5-digit sequence (IMG_10234) never sorts under a 4-digit one.
  files.sort((a, b) => b.localeCompare(a, "en", { numeric: true }));

  // Legacy public/ items have no thumbs — the grid keeps their full image —
  // and no bucket key, which is what makes them undeletable in the viewer.
  const merged = [
    ...r2Photos,
    ...files.map((f) => {
      const full = `/rowtember-profiles/${encodeURIComponent(f)}`;
      return { src: full, full, key: null };
    }),
  ];
  const photos = merged.map((p, i) => ({ ...p, alt: `Rowtember — photo ${i + 1}` }));

  return (
    <div className={`row100k ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <style>{galleryCss}</style>

      <RowBar active="gallery" sticky={false} />

      <div className="gal-band">
        <Gallery photos={photos} admin={admin} />
      </div>

      <RowFooter />
    </div>
  );
}
