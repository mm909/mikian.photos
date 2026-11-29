"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { END_MS, LATE_LOGS_THROUGH, LOG_CLOSE_MS, fmtDay, fmtRowerNumber, nowMs } from "@/lib/row100k";
import { fileName, freeCanvas, ladder, previewTarget, render, toPdf, toPng } from "../poster/engine";
import { FORMATS, INSTAGRAM_KEYS, PRINT_KEYS, isFormatKey } from "../poster/formats";
import { communityLayout, rowerLayout, TOP_TEN_BOARDS, topTenMenLayout, topTenWomenLayout, type TopTenBoard } from "../poster/layouts";
import { POSTER_STOCKS, WATER } from "../poster/paint";
import { RACE_ARTWORKS, RACE_GROUNDS, raceFileName, renderRaceDay } from "../poster/raceGround";
import { PeriodSelect } from "../PeriodSelect";
import { useRowSite } from "../RowSite";
import type {
  CommunityPoster,
  FontBox,
  PosterAssets,
  PosterData,
  PosterFonts,
  PosterFormatKey,
  PosterGround,
  PosterLayoutLog,
  PosterPpi,
  PosterRenderTarget,
  PosterRosterRower,
  PosterStock,
  RaceArtwork,
  RaceDayPoster,
  RowerPoster,
} from "../poster/types";

/* THE POSTER STUDIO (SPEC.md §11). Pick the subject — Rowtember, or one
 * rower — pick the format, watch the preview, then SHARE, DOWNLOAD PNG or
 * DOWNLOAD PDF. The server has already gathered everything into a
 * serialisable payload (poster/data.ts); this component only draws.
 *
 * Two canvases, never mounted: the preview (about a thousand pixels wide,
 * drawn at once on every change) and the full-res render, which follows
 * after a 300 ms debounce and whose blobs are KEPT — SHARE has to build
 * its File synchronously inside the tap (the retired post pack's rule),
 * or iOS refuses the share sheet. Only one full-res canvas is alive at a
 * time and it is freed the moment it has been encoded.
 *
 * PUBLIC since 2026-09-16 (owner: "make the posters public. Only the
 * racer's copy"): anyone may draw any rower's poster off the public
 * board; Rowtember and race day are admin-only subjects (`rowerOnly`).
 * Every print renders at formats.ts PRINT_PPI — the 150 / 300 chip and
 * the four hand-out sizes came off the same day.
 *
 * Fonts: next/font hashes the family names, so the real names — and the
 * line boxes those families make — are read off three laid-out probes
 * (readFonts + boxOf under the .po- prefix), and every face is
 * loaded through document.fonts.load with the poster's glyph set before
 * the first draw: the unicode-range subsets load lazily and the metric
 * override fallbacks report "loaded" too, so fonts.check is not proof. */

const BEAR = "/row100k/partners/grizzly-bear.png";
const WORDMARK = "/row100k/partners/grizzly-wordmark.png";
const FORMAT_KEY = "row100k.poster.format";
const BLEED_IN = 0.125;
/* The glyphs a poster can carry that a lazily-subset face may not have
 * loaded yet: digits and punctuation, the arrows, a run of accented
 * capitals; every name in the payload is appended at load time. */
const GLYPHS = "0123456789 ,.:/%#·—…→←‘’ AÁÉÍÓÚÑÖØÜ ÆŒ ROWTEMBER";

/* The race's own words, for the face loader: every glyph a race day frame
 * can set has to be loaded before the first one is drawn.
 *
 * THEY COME OFF THE PAYLOAD, not off currentRace(). This file used to hold a
 * module-level `const RACE = currentRace()` and build its own race day
 * payload from it — which in a "use client" file can never see the settings
 * row, so the studio drew the deploy-time doors and no photograph however
 * the console was set (review, 2026-09-11). The server builds the payload
 * now (poster/raceData.ts) and the studio only draws what it is handed. */
const raceWords = (d: RaceDayPoster | null | undefined): string =>
  d
    ? [
        ...d.race.head,
        d.race.piece,
        d.race.venue,
        /* No town in the list any more: the house block says the room and
         * stops (owner, 2026-09-11, taking Las Vegas off race day). */
        d.race.room,
        "SIGN UP",
        ...d.race.roles.map((r) => r.label),
        /* THE FIELD sets every name on the start list in Archivo 700 and
         * the wave eyebrows in mono (poster/raceField.ts, 2026-09-16), so
         * an accented name has to be in the sample too. */
        ...(d.field ? [d.field.counts, ...d.field.waves.map((w) => w.label), ...d.field.list.map((r) => r.name)] : []),
      ].join(" ")
    : "";

/* The overlay preview sits on a chequer, not on the studio's cream: a
 * transparent PNG has to LOOK transparent while it is being judged. Inline
 * so no style tag carries it (theme.ts's quoting rule). It is what shows
 * when the race has no photograph to sit on, and what the backdrop chip
 * switches back to. */
const CHEQUER = {
  backgroundImage:
    "repeating-conic-gradient(#e6e5df 0% 25%, #fbfbf8 0% 50%)",
  backgroundSize: "20px 20px",
} as const;

/* THE PHOTOGRAPH BEHIND AN OVERLAY (owner, 2026-09-11: he picks the shot,
 * and "have it be black and white most likely"). The overlay export is a
 * transparent PNG and stays one — the picture belongs to the wall, not to
 * the file — so the chosen shot is laid UNDER the preview here, cropped
 * like Instagram would crop it and desaturated when he asked for black and
 * white. What he judges is what he will post; what he downloads is still a
 * hole. Inline, like the chequer, so no style tag carries it. */
const BEHIND = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "cover",
} as const;

const PROBE_SIZE = 100;

/* boxOf (the retired post pack's idiom): the probe is one line at PROBE_SIZE with
 * line-height:normal, so its height IS the normal line height, and the
 * zero-sized strut inside sits on the baseline. */
function boxOf(probe: HTMLElement | null): FontBox | undefined {
  if (!probe) return undefined;
  const strut = probe.querySelector(".po-strut");
  if (!strut) return undefined;
  const line = probe.getBoundingClientRect();
  const base = strut.getBoundingClientRect();
  const lh = line.height / PROBE_SIZE;
  const baseline = (base.bottom - line.top) / PROBE_SIZE;
  if (!(lh > 0) || !(baseline > 0) || baseline > lh) return undefined;
  return { lh, baseline };
}

/* saveBlob: object URL, a download anchor, click, revoke later. */
function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/* loadImage: once per URL, never rejects. The marks are same-origin; the
 * race photograph is not — it comes off R2 — so CORS is armed BEFORE src,
 * or the canvas it is drawn into is tainted and toPng throws a
 * SecurityError. A bucket that
 * refuses the CORS fetch fails the load, which resolves null and costs the
 * picture rather than the studio. */
const imgCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(url: string): Promise<HTMLImageElement | null> {
  const cached = imgCache.get(url);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(url) && !url.startsWith(window.location.origin)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  imgCache.set(url, pending);
  return pending;
}

const mb = (blob: Blob): string => `${(blob.size / 1_048_576).toFixed(1)} MB`;

/* RowerSearch.fold / search / SHOWN — the roster idiom, copied so the
 * picker ranks names exactly the way the profile's nameplate search does. */
function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
const SHOWN = 8;
type Hit = { rower: PosterRosterRower; score: number };
function search(roster: PosterRosterRower[], query: string): Hit[] {
  const q = fold(query);
  if (!q) return [];
  const digits = /^[0-9]+$/.test(q);
  const hits: Hit[] = [];
  for (const rower of roster) {
    const pad = fmtRowerNumber(rower.rowerNumber);
    const name = fold(rower.displayName);
    let score: number | null = null;
    if (digits) {
      if (Number(q) === rower.rowerNumber) score = 0;
      else if (pad.startsWith(q)) score = 1;
      else if (pad.includes(q)) score = 4;
    }
    const at = name.indexOf(q);
    if (at >= 0) {
      const wordStart = at === 0 || /[\s\-.']/.test(name.charAt(at - 1));
      const byName = wordStart ? 2 : 3;
      if (score === null || byName < score) score = byName;
    }
    if (score !== null) hits.push({ rower, score });
  }
  hits.sort((a, b) => a.score - b.score || a.rower.rowerNumber - b.rower.rowerNumber);
  return hits;
}

type Files = { png: Blob; pdf: Blob | null; target: PosterRenderTarget };

type Subject = "community" | "rower" | "raceday" | "top10";

export type PosterStudioProps = {
  community: CommunityPoster | null;
  rower: RowerPoster | null;
  /* RACE DAY is a server read: the race as the console has it, the field
   * count and the photograph (poster/raceData.ts). Without it there is no
   * race day chip — the studio never assembles this payload itself, because
   * a client cannot see the settings row and would draw the wrong race. */
  raceday?: RaceDayPoster | null;
  /* Which subject to open on; race day is client state, not a route. */
  initialSubject?: Subject;
  /* The picker's roster; null on the rower's own page (no picker). */
  roster: PosterRosterRower[] | null;
  /* Race day only: which ground to open on (the dev fixture's ?ground=). */
  initialGround?: PosterGround;
  /* The paper subjects only: which stock to open on (the fixture's
   * ?stock=). */
  initialStock?: PosterStock;
  /* The subject is fixed (the rower's own page): no SUBJECT chips. */
  fixed?: boolean;
  /* The public studio (owner, 2026-09-16: "only the racer's copy"): one
   * rower is the only subject, so the Rowtember and race day chips are not
   * offered. The page never fetches those payloads for a non-admin either;
   * this only hides the chips. The dev fixture and an admin leave it off. */
  rowerOnly?: boolean;
  /* The dev fixture: the layout log and the payload under the preview. */
  dev?: boolean;
  /* Dev: the ppi the ladder must refuse (?noprobe=150) so the fallback
   * path is exercised on a desktop that can allocate anything. */
  refusePpi?: PosterPpi | null;
  /* Where the SUBJECT chips go. The rower href gets the number appended;
   * the community href carries ?subject=rowtember because a joined
   * viewer's no-query default is their own rower (posters/page.tsx). */
  hrefs?: { community: string; rowerPrefix: string };
  initialFormat?: PosterFormatKey;
  /* THE TIME FRAME (owner, 2026-10-01: "select the time frame for the
   * posters — a specific month or all time"): the period the payloads
   * were drawn over, every month so far and all time as chips, and this
   * month's key (the page's no-query default). A route, like the subject:
   * the sheet is a server read. Absent on the dev fixture. */
  period?: { key: string; label: string; options: { key: string; label: string }[]; current: string };
};

export function PosterStudio({
  community,
  rower,
  raceday,
  initialSubject,
  initialGround,
  initialStock,
  roster,
  fixed,
  rowerOnly,
  dev,
  refusePpi,
  hrefs = { community: "/posters?subject=rowtember", rowerPrefix: "/posters?r=" },
  initialFormat,
  period,
}: PosterStudioProps) {
  const router = useRouter();
  /* Rowtember and a rower are ROUTES (the payload is a server read); race
   * day is a CHIP, because its payload does not depend on which rower is
   * picked — but it is still a server read, so a page that hands the studio
   * none offers no race day at all rather than drawing one out of the code
   * defaults (review, 2026-09-11). */
  const [raceOn, setRaceOn] = useState(initialSubject === "raceday" && raceday != null);
  /* THE TOP TEN (owner, 2026-09-21): the Rowtember payload under the
   * topTen layout. A chip, not a route, like race day; it opens on the
   * black stock because that is what was asked for. */
  const [topOn, setTopOn] = useState(initialSubject === "top10" && community != null);
  /* WHICH BOARD (owner, 2026-09-22: "one shareable per board"): the men's
   * ten or the women's ten, a chip row under the subject like race day's
   * bill/field. */
  const [topBoard, setTopBoard] = useState<TopTenBoard>("M");
  const [ground, setGround] = useState<PosterGround>(initialGround ?? "ink");
  /* WHICH RACE DAY ARTWORK (owner, 2026-09-16: "a poster showing what
   * racers are coming to race day"): the bill, or the field — the start
   * list. Page-local like the ground; the bill is the right open state. */
  const [artwork, setArtwork] = useState<RaceArtwork>("bill");
  /* WHICH STOCK the paper sheets print on (owner, 2026-09-12: "we also need
   * black and white shareable versions of all the posters to match the race
   * day aesthetic"). Plain state, deliberately NOT sessionStorage: the
   * format chip is remembered because re-picking 24×36 every visit is
   * friction, but the stock is a per-artefact choice and cream is the right
   * thing to open on. Race day is never offered one — it is the thing being
   * matched. */
  const [stock, setStock] = useState<PosterStock>(initialStock ?? (initialSubject === "top10" ? "bw" : "cream"));
  /* ROWTEMBER BLUE (owner, 2026-11-02: "Allow me to select the 'rowtember
   * blue' color on the posters for ROWTEMBER"): the September blue the
   * sheet shipped in, back as a chip past the stock row's dot. Plain state
   * like the stock — a per-artefact choice, and the site's own colour is
   * the right thing to open on. Cream only (the bw stock has no accent),
   * and not offered at all when the site's accent IS the blue: two chips
   * that print the same sheet would be a lie. */
  const [blue, setBlue] = useState(false);
  const siteBlue = useRowSite().palette.accentOnPaper.toLowerCase() === WATER.toLowerCase();
  /* The overlay is judged over the real photograph by default; the chequer
   * is one chip away, because the transparency has to be judged too. */
  const [onPhoto, setOnPhoto] = useState(true);
  const race = raceOn ? (raceday ?? null) : null;
  /* The field is drawn only when the list could be read: a failed read
   * still renders the bill and the field chip is disabled. */
  const fieldOn = race !== null && (artwork === "field" || artwork === "waves") && race.field !== null;
  /* Which artwork is actually drawn: the waves only once the console has
   * assigned a wave (the chip is disabled until then), else the field or
   * the bill as before. */
  const drawnArt: RaceArtwork = !fieldOn
    ? "bill"
    : artwork === "waves" && (race?.field?.waves.length ?? 0) > 0
      ? "waves"
      : "field";
  /* The PAYLOAD decides, not the chip: without a race day payload there is
   * nothing to draw as an ad, so the studio stays on the sheet it has. */
  const subject: Subject = race ? "raceday" : topOn && community ? "top10" : rower ? "rower" : "community";
  const data: PosterData | null = race ? null : subject === "top10" ? community : rower ? rower : community;
  /* Whatever is being drawn — the null check every effect below wants. */
  const drawing: PosterData | RaceDayPoster | null = race ?? data;
  /* What render() is handed: the blue only on a cream sheet with the chip
   * on; undefined otherwise, so the site's accent stands (paint.ts). */
  const accent = stock === "cream" && blue && !siteBlue ? WATER : undefined;

  const blackProbe = useRef<HTMLDivElement | null>(null);
  const monoProbe = useRef<HTMLDivElement | null>(null);
  const archivoProbe = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);

  const [formatKey, setFormatKey] = useState<PosterFormatKey>(initialFormat ?? "24x36");
  const format = FORMATS[formatKey];
  /* BLEED, default OFF (owner, 2026-09-16: he did not know what it was, so
   * the printing notes under the buttons say when to turn it on). There is
   * no ppi state any more — every print is formats.ts PRINT_PPI. */
  const [bleed, setBleed] = useState(false);
  const [fonts, setFonts] = useState<PosterFonts | null>(null);
  const [assets, setAssets] = useState<PosterAssets | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [log, setLog] = useState<PosterLayoutLog | null>(null);
  const [files, setFiles] = useState<Files | null>(null);
  const filesRef = useRef<Files | null>(null);
  const [status, setStatus] = useState<string>("WAITING FOR FONTS");
  const [rendering, setRendering] = useState(true);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [handheld, setHandheld] = useState(false);
  const seq = useRef(0);

  // The remembered format, read after mount so the server markup matches.
  useEffect(() => {
    if (initialFormat) return;
    try {
      const saved = window.sessionStorage.getItem(FORMAT_KEY);
      // A key the studio no longer offers (a remembered "letter") fails
      // isFormatKey and the default stands.
      if (isFormatKey(saved)) setFormatKey(saved);
    } catch {
      /* private mode, blocked storage — the default stands */
    }
  }, [initialFormat]);

  useEffect(() => {
    setCanShareFiles(typeof navigator.canShare === "function");
    try {
      setHandheld(window.matchMedia("(pointer: coarse)").matches);
    } catch {
      setHandheld(false);
    }
  }, []);

  /* The fonts and the marks, once. */
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await document.fonts.ready;
      } catch {
        /* older browsers paint in the fallback family */
      }
      const read = (): PosterFonts => ({
        black: blackProbe.current ? window.getComputedStyle(blackProbe.current).fontFamily : "sans-serif",
        mono: monoProbe.current ? window.getComputedStyle(monoProbe.current).fontFamily : "monospace",
        archivo: archivoProbe.current
          ? window.getComputedStyle(archivoProbe.current).fontFamily
          : "sans-serif",
        box: {
          black: boxOf(blackProbe.current),
          mono: boxOf(monoProbe.current),
          archivo: boxOf(archivoProbe.current),
        },
      });
      const f = read();
      // Every face and weight, with every glyph the sheet can carry.
      const names: string[] = [];
      for (const d of [community, rower]) {
        if (!d) continue;
        if (d.kind === "community") {
          for (const r of [...d.standings.men, ...d.standings.women, ...d.standings.overall]) names.push(r.name);
          for (const r of d.club.roll) names.push(r.name);
          for (const rec of d.records) for (const l of rec.lines) names.push(l.holder.name);
        } else {
          names.push(d.rower.name);
          for (const l of d.log) names.push(l.title);
        }
      }
      // Race day's own words are drawn from the same three faces; its
      // mark is an image, but SIGN UP, the venue and the room are type.
      const sample = `${GLYPHS} ${raceWords(raceday)} ${names.join(" ")}`;
      const loads = [
        `400 100px ${f.black}`,
        `400 100px ${f.mono}`,
        `700 100px ${f.mono}`,
        `400 100px ${f.archivo}`,
        `600 100px ${f.archivo}`,
        `700 100px ${f.archivo}`,
      ].map((spec) => document.fonts.load(spec, sample).catch(() => []));
      await Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, 8000))]);
      const venueMark = raceday?.race.venueMark?.src ?? null;
      const sponsorMark = raceday?.race.sponsorMark?.src ?? null;
      const photoUrl = raceday?.photo.url ?? null;
      const [bear, wordmark, venue, sponsor, photo] = await Promise.all([
        loadImage(data?.partner?.bear ?? BEAR),
        loadImage(data?.partner?.wordmark ?? WORDMARK),
        // The host's mark, keyed white on transparent, same-origin like the
        // rest. A null here is not fatal: the host module keeps its block
        // and sets the gym's name in type instead.
        venueMark ? loadImage(venueMark) : Promise.resolve(null),
        // The room sponsor's mark, the same way; null means the host's
        // mark stands alone, as it did before there was a sponsor.
        sponsorMark ? loadImage(sponsorMark) : Promise.resolve(null),
        // The owner's picture, off R2 and through CORS. A null is what the
        // photo ground falls back to the solid ad on, and the notes say so.
        photoUrl ? loadImage(photoUrl) : Promise.resolve(null),
      ]);
      // The partners in mono, for the top-ten sheet: a white and an ink
      // mark each. Same-origin, never fatal — a missing one is skipped.
      const bwMarks = await Promise.all(
        (["grizzly-bear", "grizzly-wordmark", "lvss", "strip-barbell"] as const).flatMap((n) => [
          loadImage(`/row100k/partners/bw/${n}-white.png`),
          loadImage(`/row100k/partners/bw/${n}-ink.png`),
        ]),
      );
      const bw = {
        grizzlyBearWhite: bwMarks[0],
        grizzlyBearInk: bwMarks[1],
        grizzlyWordWhite: bwMarks[2],
        grizzlyWordInk: bwMarks[3],
        lvssWhite: bwMarks[4],
        lvssInk: bwMarks[5],
        venueWhite: bwMarks[6],
        venueInk: bwMarks[7],
      };
      if (cancelled) return;
      // Re-read after the loads: the line boxes belong to the real faces.
      setFonts(read());
      setAssets({ bear, wordmark, venue, sponsor, photo, bw });
    })();
    return () => {
      cancelled = true;
    };
    // The payload names only matter on first load; the subject is fixed per page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* THE RENDER: the preview at once, the full-res after a debounce. */
  useEffect(() => {
    if (!fonts || !assets || !drawing) return;
    const my = ++seq.current;
    const stale = () => seq.current !== my;
    // One draw for both passes. Race day brings its own pipeline because
    // its ground is ink or nothing at all, never the engine's cream.
    const drawOn = (t: PosterRenderTarget) =>
      race
        ? renderRaceDay({
            target: t,
            data: race,
            fonts,
            assets,
            // The start list is ink only; the ground chips are hidden while
            // it is up, and the ground they last held does not reach it.
            ground: fieldOn ? "ink" : ground,
            artwork: drawnArt,
          })
        : subject === "top10"
          ? render({
              target: t,
              layout: topBoard === "M" ? topTenMenLayout : topTenWomenLayout,
              data: data as CommunityPoster,
              fonts,
              assets,
              stock,
              accent,
            })
          : subject === "rower"
          ? render({ target: t, layout: rowerLayout, data: data as RowerPoster, fonts, assets, stock, accent })
          : render({
              target: t,
              layout: communityLayout,
              data: data as CommunityPoster,
              fonts,
              assets,
              stock,
              accent,
            });

    // The preview, drawn immediately.
    try {
      const css = frameRef.current?.clientWidth || 720;
      const pt = previewTarget(format, Math.min(1000, Math.max(320, css)), window.devicePixelRatio || 1);
      const drawn = drawOn(pt);
      setLog(drawn.log);
      void toPng(drawn.canvas)
        .then((blob) => {
          freeCanvas(drawn.canvas);
          if (stale()) return;
          const url = URL.createObjectURL(blob);
          if (previewRef.current) URL.revokeObjectURL(previewRef.current);
          previewRef.current = url;
          setPreview(url);
        })
        .catch((err) => {
          freeCanvas(drawn.canvas);
          console.error("row100k/poster: preview encode failed", err);
        });
    } catch (err) {
      console.error("row100k/poster: preview failed", err);
      setStatus("THE PREVIEW COULD NOT BE DRAWN");
    }

    setFiles(null);
    filesRef.current = null;
    setRendering(true);
    setStatus("RENDERING …");
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          // A print renders at PRINT_PPI (the ladder's null); the probe
          // steps down only when the device cannot allocate that canvas.
          const target = await ladder(format, null, bleed ? BLEED_IN : 0, refusePpi ? [refusePpi] : []);
          if (stale()) return;
          setStatus(`RENDERING ${target.pxW} × ${target.pxH} …`);
          // Let the status paint before the main thread goes under. A
          // background tab never fires requestAnimationFrame, so a timer
          // stands in for it there — the render must not wait for a tab
          // to be looked at.
          await new Promise<void>((r) => {
            let done = false;
            const go = () => {
              if (done) return;
              done = true;
              setTimeout(r, 0);
            };
            requestAnimationFrame(go);
            setTimeout(go, 120);
          });
          if (stale()) return;
          const drawn = drawOn(target);
          let png: Blob;
          let pdf: Blob | null = null;
          try {
            png = await toPng(drawn.canvas);
            // No PDF for a transparent overlay: a PDF carries the canvas as
            // a JPEG and a JPEG has no alpha, so the window would print
            // solid black. The overlay is a PNG and says so.
            if (format.kind === "print" && !(race && !fieldOn && ground === "overlay"))
              pdf = await toPdf(drawn.canvas, target);
          } finally {
            freeCanvas(drawn.canvas);
          }
          if (stale()) return;
          const out = { png, pdf, target };
          filesRef.current = out;
          setFiles(out);
          setRendering(false);
          // The dev fixture's verification hook: the last files and the
          // layout log, readable from the Browser pane (SPEC.md §13.5).
          if (dev) {
            (window as unknown as { __rowtemberPoster?: unknown }).__rowtemberPoster = {
              format: format.key,
              subject,
              ground: race ? ground : null,
              target,
              png,
              pdf,
              log: drawn.log,
            };
          }
          const size = `${target.pxW} × ${target.pxH}`;
          const p = target.ppi ? ` · ${target.ppi} PPI` : "";
          setStatus(`READY · ${size}${p} · ${mb(png)} PNG${pdf ? ` · ${mb(pdf)} PDF` : ""}`);
        } catch (err) {
          if (stale()) return;
          console.error("row100k/poster: render failed", err);
          setRendering(false);
          setStatus("THE POSTER COULD NOT BE RENDERED ON THIS DEVICE");
        }
      })();
    }, 300);
    return () => window.clearTimeout(timer);
    // The two data casts follow `subject`, which the layouts are picked by.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fonts, assets, data, race, ground, fieldOn, drawnArt, stock, accent, subject, topBoard, format, bleed, refusePpi]);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  const pickFormat = (key: PosterFormatKey) => {
    setFormatKey(key);
    try {
      window.sessionStorage.setItem(FORMAT_KEY, key);
    } catch {
      /* nothing to remember with */
    }
  };

  /* Race day stems its files off the race itself — raceday-2026-09-27-story
   * -overlay.png — the way the other two stem off the year and the rower. */
  const nameFor = (ext: "png" | "pdf", target: PosterRenderTarget): string => {
    const opts = { bleed: target.bleedIn > 0 };
    if (race) return raceFileName(race, format, ext, { ground, artwork: drawnArt, ...opts });
    // The stock leads the suffixes, so -bw is the first thing after the
    // format and two letters he would type into a search box; the blue
    // says so too, or the two cream accents would save over each other.
    return data ? fileName(data, format, ext, { stock, blue: accent !== undefined, ...opts }) : `rowtember.${ext}`;
  };

  /* SHARE hands over the PNG only — Instagram's sheet takes images; the
   * PDF is DOWNLOAD. The File is built synchronously from a blob that
   * already exists, inside the tap. */
  const share = async () => {
    const out = filesRef.current;
    if (!out || !drawing) return;
    const name = nameFor("png", out.target);
    const file = new File([out.png], name, { type: "image/png" });
    const title = race
      ? `${race.race.head.join(" ")} · ${race.race.date}${drawnArt === "bill" ? "" : ` · the ${drawnArt}`}`
      : data?.kind === "rower"
        ? `Rower ${fmtRowerNumber(data.rower.rowerNumber)} · poster`
        : `Rowtember ${data?.year ?? ""} · poster`;
    const payload = { files: [file], title };
    if (typeof navigator.canShare === "function" && navigator.canShare(payload)) {
      try {
        await navigator.share(payload);
        setStatus(`SHARED ${name.toUpperCase()}`);
        return;
      } catch (err) {
        // A dismissed sheet is a choice, not a failure.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    saveBlob(out.png, name);
    setStatus(`SAVED ${name.toUpperCase()}`);
  };

  const downloadPng = () => {
    const out = filesRef.current;
    if (!out || !drawing) return;
    const name = nameFor("png", out.target);
    saveBlob(out.png, name);
    setStatus(`SAVED ${name.toUpperCase()}`);
  };

  const downloadPdf = () => {
    const out = filesRef.current;
    if (!out?.pdf || !drawing) return;
    const name = nameFor("pdf", out.target);
    saveBlob(out.pdf, name);
    setStatus(`SAVED ${name.toUpperCase()}`);
  };

  /* ---- the roster picker (RowerSearch idiom, panel under the chips) ---- */
  // Open from the start when there is nobody to draw yet (the public
  // studio, signed out or not joined): the picker IS the page then.
  const [open, setOpen] = useState(!fixed && drawing === null);
  const [q, setQ] = useState("");
  const chipRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLInputElement>(null);
  const close = () => {
    setOpen(false);
    chipRef.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    boxRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOpen(false);
      chipRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const hits = useMemo(() => (open && roster ? search(roster, q) : []), [open, roster, q]);
  const shown = hits.slice(0, SHOWN);
  const more = hits.length - shown.length;
  const typed = q.trim() !== "";
  const go = (num: number) => {
    setOpen(false);
    router.push(`${hrefs.rowerPrefix}${num}`);
  };
  const onEnter = (e: ReactKeyEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || hits.length !== 1) return;
    e.preventDefault();
    go(hits[0].rower.rowerNumber);
  };

  /* ---- what the sheet says about itself ---- */
  const masked = data ? (data.kind === "community" ? data.blackout.active : data.masked) : false;
  // Neither ground applies while the field is up: it is ink only.
  const overlay = subject === "raceday" && !fieldOn && ground === "overlay";
  const flattened = subject === "raceday" && !fieldOn && ground === "photo";
  /* A PAPER sheet on the black stock. Race day is already black and has no
   * stock of its own, so it is excluded rather than folded in. */
  const bwSheet = subject !== "raceday" && stock === "bw";
  /* A paper sheet printed in the blue; race day has no accent to swap. */
  const blueSheet = subject !== "raceday" && accent !== undefined;
  // Null when the bucket cannot be read or the race has no gallery behind
  // it; the photo ground is not offered at all then.
  const photo = race?.photo.url ? race.photo : null;
  const onPicture = overlay && onPhoto && photo !== null;
  // The picture is in the payload but the browser could not fetch it (a
  // bucket that refuses CORS, a key that has been deleted): raceGround.ts
  // has drawn the solid ad instead, and that has to be said out loud.
  const photoFailed = flattened && photo !== null && assets !== null && !assets.photo;
  const now = nowMs();
  const lateLogs = now >= END_MS && now < LOG_CLOSE_MS;
  const fellBack = files?.target.fellBack ?? false;
  const shareIsPrimary = canShareFiles && handheld;
  const tallFrame = format.h / format.w > 1.3;

  /* The SUBJECT row: the rower chip and its roster panel for everyone; the
   * Rowtember and race day chips for an admin. Built before the empty
   * state below because the pick-a-rower page is this row and one line. */
  /* The community chip is the period's plain name (owner, 2026-11-28:
   * September and November, never Rowtember for a month): "November",
   * "Everyone" for all time or a page with no period. */
  const everyoneWord = period && period.key !== "all" ? period.label.split(" ")[0] : "Everyone";
  const subjectRow = fixed ? null : (
    <>
      <p className="po-eye">Subject</p>
      <div className="po-subject">
        <div className="tabs" role="group" aria-label="Subject" style={{ marginBottom: 0 }}>
          {!rowerOnly ? (
            <Link
              className={subject === "community" ? "on" : undefined}
              href={hrefs.community}
              onClick={() => {
                setRaceOn(false);
                setTopOn(false);
              }}
            >
              {everyoneWord}
            </Link>
          ) : null}
          <button
            ref={chipRef}
            type="button"
            className={subject === "rower" ? "on" : undefined}
            aria-pressed={subject === "rower"}
            aria-expanded={open}
            onClick={() => {
              setRaceOn(false);
              setTopOn(false);
              if (open) close();
              else {
                setQ("");
                setOpen(true);
              }
            }}
          >
            {rower ? `${fmtRowerNumber(rower.rower.rowerNumber)} · ${rower.rower.name} ▾` : "A rower ▾"}
          </button>
          {/* The ad, not a summary. It is a chip and not a route — the
              payload does not depend on which rower is picked — but it
              IS a server read (the settings row and the photograph), so
              a page that handed the studio none offers no ad. Admin
              only, like Rowtember. */}
          {!rowerOnly ? (
            <button
              type="button"
              className={subject === "raceday" ? "on" : undefined}
              aria-pressed={subject === "raceday"}
              disabled={!raceday}
              title={raceday ? undefined : "The race day payload could not be read"}
              onClick={() => {
                setOpen(false);
                setTopOn(false);
                setRaceOn(true);
              }}
            >
              Race day
            </button>
          ) : null}
          {/* THE TOP TEN (owner, 2026-09-21): the Rowtember payload as one
              list, on the black stock by default. Admin only, like
              Rowtember, and disabled when that payload could not be read. */}
          {!rowerOnly ? (
            <button
              type="button"
              className={subject === "top10" ? "on" : undefined}
              aria-pressed={subject === "top10"}
              disabled={!community}
              title={community ? undefined : "The Rowtember payload could not be read"}
              onClick={() => {
                setOpen(false);
                setRaceOn(false);
                setTopOn(true);
                setStock("bw");
              }}
            >
              Top ten
            </button>
          ) : null}
        </div>
        {open ? <div className="pf-find-overlay" onClick={close} aria-hidden="true" /> : null}
        <div className="pf-find" role="search" aria-label="Find a rower" hidden={!open}>
          <input
            ref={boxRef}
            type="text"
            className="pf-find-in"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onEnter}
            placeholder="NAME OR NUMBER"
            aria-label="Find a rower by name or number"
            autoComplete="off"
            spellCheck={false}
          />
          {!roster || roster.length === 0 ? (
            <p className="pf-find-note">THE ROSTER COULD NOT BE READ.</p>
          ) : typed && shown.length === 0 ? (
            <p className="pf-find-note">NOBODY BY THAT NAME OR NUMBER.</p>
          ) : shown.length === 0 ? null : (
            <ul className="pf-find-list">
              {shown.map(({ rower: r }) => (
                <li key={r.rowerNumber}>
                  <Link
                    className="pf-find-row"
                    href={`${hrefs.rowerPrefix}${r.rowerNumber}`}
                    onClick={() => setOpen(false)}
                  >
                    <span className="n">{fmtRowerNumber(r.rowerNumber)}</span>
                    <span className="nm">{r.displayName}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {more > 0 ? <p className="pf-find-more">{more} MORE — KEEP TYPING</p> : null}
        </div>
      </div>
    </>
  );

  /* THE TIME FRAME (owner, 2026-10-01): the month word, the one the
   * rankings page wears — a tap drops the months so far and ALL TIME
   * (PeriodSelect.tsx; "not one button per time frame ... a little drop
   * down"). Each line keeps the subject — ?r=N for a rower, ?subject= for
   * Rowtember and the top ten — and carries ?m= for any period but this
   * month. Race day is an ad with no period, so the word is not offered
   * there. */
  const periodQuery: Record<string, string> =
    subject === "rower" && rower
      ? { r: String(rower.rower.rowerNumber) }
      : subject === "top10"
        ? { subject: "top10" }
        : subject === "community"
          ? { subject: "rowtember" }
          : {};
  const periodRow =
    period && subject !== "raceday" ? (
      <div className="po-group po-period">
        <p className="po-eye">Time frame</p>
        <p className="po-period-word">
          <PeriodSelect options={period.options} value={period.key} base="/posters" current={period.current} query={periodQuery} />
        </p>
      </div>
    ) : null;

  if (!drawing) {
    // PICK A ROWER (owner, 2026-09-16): the public studio with nobody
    // chosen — signed out, or signed in and not joined. The subject row
    // with its picker open is the whole page.
    return (
      <>
        {subjectRow}
        <p className="po-first">
          {roster && roster.length > 0
            ? "PICK A ROWER — ANY NAME OR NUMBER ON THE ROSTER"
            : "NOTHING TO DRAW — THE PAYLOAD IS EMPTY"}
        </p>
      </>
    );
  }

  return (
    <>
      <div ref={blackProbe} aria-hidden className="po-probe blk">
        Hxg
        <i className="po-strut" />
      </div>
      <div ref={monoProbe} aria-hidden className="po-probe mn">
        Hxg
        <i className="po-strut" />
      </div>
      <div ref={archivoProbe} aria-hidden className="po-probe arc">
        Hxg
        <i className="po-strut" />
      </div>

      {subjectRow}
      {periodRow}

      <div className="po-groups">
        <div className="po-group">
          <p className="po-eye">Print</p>
          <div className="tabs" role="group" aria-label="Print formats">
            {PRINT_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                className={formatKey === key ? "on" : undefined}
                aria-pressed={formatKey === key}
                onClick={() => pickFormat(key)}
              >
                {FORMATS[key].label}
              </button>
            ))}
          </div>
        </div>
        <div className="po-group">
          <p className="po-eye">Instagram</p>
          <div className="tabs" role="group" aria-label="Instagram formats">
            {INSTAGRAM_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                className={formatKey === key ? "on" : undefined}
                aria-pressed={formatKey === key}
                onClick={() => pickFormat(key)}
              >
                {FORMATS[key].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {subject === "top10" ? (
        /* MEN / WOMEN (owner, 2026-09-22: "one shareable per board"). */
        <div className="st-sub po-opts" role="group" aria-label="Board">
          {TOP_TEN_BOARDS.map((b) => (
            <button
              key={b.key}
              type="button"
              className={topBoard === b.key ? "on" : undefined}
              aria-pressed={topBoard === b.key}
              onClick={() => setTopBoard(b.key)}
            >
              {b.label}
            </button>
          ))}
        </div>
      ) : null}

      {subject === "raceday" && race ? (
        /* THE BILL / THE FIELD (owner, 2026-09-16: "a poster showing what
           racers are coming to race day"). The same slot and idiom as the
           ground row under it. The field is offered only when the start
           list could be read; the bill still draws without it. */
        <div className="st-sub po-opts" role="group" aria-label="Artwork">
          {RACE_ARTWORKS.map((a) => (
            <button
              key={a.key}
              type="button"
              className={drawnArt === a.key ? "on" : undefined}
              aria-pressed={drawnArt === a.key}
              disabled={(a.key !== "bill" && !race.field) || (a.key === "waves" && !race.field?.waves.length)}
              title={
                a.key !== "bill" && !race.field
                  ? "The field could not be read"
                  : a.key === "waves" && !race.field?.waves.length
                    ? "No waves assigned yet"
                    : undefined
              }
              onClick={() => setArtwork(a.key)}
            >
              {a.label}
            </button>
          ))}
        </div>
      ) : null}

      {subject === "raceday" && !fieldOn ? (
        <div className="st-sub po-opts" role="group" aria-label="Ground">
          {/* ON THE PHOTO is only a ground when there IS a photograph: with
              no picture to draw it would be the solid ad under another
              name. The row is off while THE FIELD is up: a start list is
              ink only. */}
          {RACE_GROUNDS.filter((g) => g.key !== "photo" || photo).map((g) => (
            <button
              key={g.key}
              type="button"
              className={ground === g.key ? "on" : undefined}
              aria-pressed={ground === g.key}
              onClick={() => setGround(g.key)}
            >
              {g.label}
            </button>
          ))}
          {/* The bleed chip's idiom: the same row, past a dot. Only an
              overlay has anything behind it, and only when the race has a
              photograph to put there. */}
          {overlay && photo ? (
            <>
              <span className="po-sep" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                className={onPhoto ? "on" : undefined}
                aria-pressed={onPhoto}
                onClick={() => setOnPhoto((v) => !v)}
              >
                Behind {onPhoto ? "the photo" : "the chequer"}
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      {subject !== "raceday" ? (
        /* THE STOCK, in the exact slot and idiom race day's GROUND row
           occupies. Sentence case here, uppercased by the CSS, to match
           "Solid ad / On the photo / Overlay". Race day has no stock row at
           all: a cream race day ad would invent an idiom he closed on
           2026-09-11. */
        <div className="st-sub po-opts" role="group" aria-label="Stock">
          {POSTER_STOCKS.map((s) => (
            <button
              key={s.key}
              type="button"
              className={stock === s.key ? "on" : undefined}
              aria-pressed={stock === s.key}
              onClick={() => setStock(s.key)}
            >
              {s.label}
            </button>
          ))}
          {/* ROWTEMBER BLUE (owner, 2026-11-02), the bleed chip's idiom:
              the same row, past a dot. Only a cream sheet has an accent to
              swap, and the chip is not offered when the site's own accent
              is already the blue. */}
          {stock === "cream" && !siteBlue ? (
            <>
              <span className="po-sep" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                className={blue ? "on" : undefined}
                aria-pressed={blue}
                onClick={() => setBlue((v) => !v)}
              >
                Rowtember blue
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      {format.kind === "print" ? (
        /* BLEED alone since 2026-09-16: the 150 / 300 ppi chips came off
           (formats.ts PRINT_PPI). What bleed is and when to turn it on is
           the printing notes block under the buttons. */
        <div className="st-sub po-opts" role="group" aria-label="Print options">
          <button
            type="button"
            className={bleed ? "on" : undefined}
            aria-pressed={bleed}
            onClick={() => setBleed((v) => !v)}
          >
            Bleed {bleed ? "on" : "off"}
          </button>
        </div>
      ) : null}

      <div
        ref={frameRef}
        /* THE FRAME FLIPS WITH THE SHEET: cream under a cream poster, ink
           under a black one, so the preview is never a black sheet in a
           cream halo while its blob encodes, and the frame's own border
           never vanishes into the artwork. Race day draws its own black and
           keeps the cream frame it has always had. */
        className={bwSheet ? "po-frame bw" : "po-frame"}
        style={{
          aspectRatio: `${format.w} / ${format.h}`,
          width: tallFrame ? `min(100%, calc(60vh * ${(format.w / format.h).toFixed(4)}))` : "100%",
          ...(overlay && !onPicture ? CHEQUER : null),
        }}
      >
        {onPicture && photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="po-behind"
            src={photo.url ?? ""}
            alt=""
            aria-hidden="true"
            /* THE SAME CORS MODE AS THE CANVAS LOAD, and it is not
               decoration: this tag and loadImage() fetch the same URL, and a
               plain <img> caches a response with no CORS headers on it. The
               crossOrigin load then reuses that entry and FAILS — which is
               exactly what happened flipping Overlay → On the photo in one
               session: the picture vanished out of the drawn ad and the
               frame fell back to the solid one. Both requests ask the same
               way, so there is one cache entry and it works for both. */
            crossOrigin="anonymous"
            style={{ ...BEHIND, ...(photo.bw ? { filter: "grayscale(1)" } : null) }}
          />
        ) : null}
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt={`${subject === "rower" ? "Rower" : subject === "raceday" ? "Race day" : everyoneWord} poster preview, ${format.label}`}
            style={onPicture ? { position: "relative" } : undefined}
          />
        ) : (
          <span className="po-wait">{fonts ? "Drawing" : "Waiting for fonts"}</span>
        )}
      </div>
      <p className="po-status" aria-live="polite">
        {status}
      </p>
      <ul className="po-notes">
        {format.kind === "print" ? <li>Print borderless or trim to size</li> : null}
        {bwSheet ? <li>Black and white — the same sheet on black stock, made to share</li> : null}
        {blueSheet ? (
          <li>Rowtember blue — the September blue the sheet shipped in, not the site&apos;s colour</li>
        ) : null}
        {/* THE ONE RISK IN THIS JOB NO CODE CAN FIX, and the studio is the
            only place he meets it before he pays: a 24×36 at full black
            coverage costs differently at a shop, bands on a consumer inkjet
            and bronzes on matte stock. */}
        {bwSheet && format.kind === "print" ? (
          <li>A black sheet is full ink coverage — print borderless on a press, not an inkjet</li>
        ) : null}
        {fellBack && files ? (
          <li>Rendered at {files.target.ppi} ppi — this device could not allocate the 150 ppi canvas</li>
        ) : null}
        {masked ? <li>Lights out — this poster prints with blocks</li> : null}
        {lateLogs ? <li>Late logs through {fmtDay(LATE_LOGS_THROUGH)} — the poster reads final</li> : null}
        {/* The one thing that blocks posting rather than building: the mark
            is OUR key of the gym logo, not a file they gave us. */}
        {race ? <li>Show {race.race.venue} these frames before anything is posted</li> : null}
        {/* What the start list is and is not: names, numbers, brackets,
            waves and lanes — no meters, no times — and who is counted but
            not listed. The list is public data; the reminder is that the
            frame prints as many as fit and says how many it did not. */}
        {drawnArt === "field" && race?.field ? (
          <li>The field — the racers A to Z, nothing else: no waves, no counts, no meters, no times</li>
        ) : null}
        {drawnArt === "waves" && race?.field ? (
          <li>The waves — every racer under their wave and its start time; no meters, no times</li>
        ) : null}
        {overlay ? <li>Overlay — PNG only, a PDF has no alpha</li> : null}
        {overlay ? <li>Put the subject in the open band and keep other brands out of it</li> : null}
        {/* THE PICTURE IS A PREVIEW ON AN OVERLAY. The file that downloads
            is a hole, so neither the pick nor the black and white switch is
            in it — saying so here is what stops a grey preview being
            approved and a colour post going out (review, 2026-09-11). */}
        {onPicture ? (
          <li>
            Behind — the race photo{photo?.bw ? ", black and white" : ""}; a preview of what you lay
            this over. The file is transparent, so the pick and the switch are not in it — On the
            photo is
          </li>
        ) : null}
        {flattened && photo ? (
          <li>On the photo — the picture is IN this file{photo.bw ? ", black and white" : ""}</li>
        ) : null}
        {photoFailed ? (
          <li>The race photo could not be loaded — the solid ad was drawn instead</li>
        ) : null}
        {overlay && !photo ? <li>No race photo yet — the gallery is empty or unreachable</li> : null}
      </ul>
      {race ? (
        <div className="po-log">
          <div>
            <span className="k">The caption — post it with the file</span>
          </div>
          <pre>{race.caption}</pre>
        </div>
      ) : null}

      <div className="po-acts">
        {canShareFiles ? (
          <button
            type="button"
            className={shareIsPrimary ? "po-btn primary" : "po-btn"}
            onClick={() => void share()}
            disabled={rendering || !files}
          >
            Share
          </button>
        ) : null}
        <button
          type="button"
          className={shareIsPrimary ? "po-btn" : "po-btn primary"}
          onClick={downloadPng}
          disabled={rendering || !files}
        >
          Download PNG
        </button>
        {format.kind === "print" && !overlay ? (
          <button type="button" className="po-btn" onClick={downloadPdf} disabled={rendering || !files?.pdf}>
            Download PDF
          </button>
        ) : null}
      </div>

      {format.kind === "print" ? (
        /* PRINTING NOTES (owner, 2026-09-16: "I also don't know what bleed
           on/off is — what should it be if I am printing. Include that in
           some copy down below"). JSX text, not a style string, so the
           quoting rule does not apply here. */
        <div className="po-print">
          <p className="po-eye">Printing notes</p>
          <p>
            Bleed adds an eighth of an inch (0.125 in) of the paper ground on every edge, so a print
            shop that trims to size never leaves a white sliver. Turn it ON when sending to a print
            shop or an online poster printer that asks for bleed (most do). Leave it OFF when printing
            at home or framing behind a mat.
          </p>
          <p>The PDF is the file to hand a printer. The PNG is for screens.</p>
          <p>
            Everything renders at 150 ppi — already sharper than a wall poster needs at any viewing
            distance, and 300 ppi would be a canvas a phone cannot allocate.
          </p>
        </div>
      ) : null}

      {dev && log ? (
        <div className="po-log">
          <div>
            <span className="k">plan </span>
            {log.plan}
            <span className="k"> · slack </span>
            <span className={log.slack < 0 ? "neg" : undefined}>{log.slack}</span>
            {log.dropped.length ? (
              <>
                <span className="k"> · dropped </span>
                {log.dropped.join(", ")}
              </>
            ) : null}
            {log.shrinks.length ? (
              <>
                <span className="k"> · shrinks </span>
                {log.shrinks.join(" → ")}
              </>
            ) : null}
          </div>
          {log.rows.map((r) => (
            <div key={r.id}>
              <span className="k">{r.id} </span>
              {r.h}
              <span className="k"> · </span>
              {r.slots.join(" | ")}
            </div>
          ))}
          <details>
            <summary>The payload</summary>
            <pre>{JSON.stringify(drawing, null, 1)}</pre>
          </details>
        </div>
      ) : null}
    </>
  );
}
