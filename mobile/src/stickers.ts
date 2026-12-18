import AsyncStorage from "@react-native-async-storage/async-storage";
import { API, api } from "./api";
import { copyImage, fetchFile, fromBase64, shareFile, type Fetched } from "./files";

/* THE STICKERS AND THE REEL OVERLAYS (owner, 2026-11-20: "the stickers are
 * the site's transparent cards"; "overlays and videos designed to be
 * stitched together in edits or another app"; "get them to work").
 *
 * Nothing is drawn in the app. A STICKER is one of the site's share cards,
 * drawn by the site's own card code on the server (/api/row100k/app/card)
 * and handed here as a PNG on a transparent ground: white type and the ROW
 * mark, to lay over a photo. A REEL OVERLAY is the site's reel painting
 * filmed on the server (/api/row100k/app/reel) into an MP4 on a ground to
 * key out. A card or a clip changed on the site is changed here. */

export type Sticker = { id: string; label: string; width: number; height: number; png?: string };
export type Deck = { rowerNumber?: number; cards: Sticker[] };

/* A DECK COMES WITH ITS ART (owner, 2026-11-22: "I should not be waiting
 * for anything there"). One request brings the list and every sticker
 * drawn; each is kept as if it had been fetched, so the viewer has nothing
 * left to ask for. A deck is kept five minutes, and all of them are let go
 * when a row is logged, which is the only thing that changes one. */
/* THE MONTH'S DECK (owner, 2026-11-28: "the month November 2026 with
 * everyone's meters ... on a shareable sticker"): not a rower's but the
 * month's, drawn by /api/row100k/app/month-cards. It goes everywhere a row's
 * deck goes under the key "month:2026-11" in place of a row id, so the
 * same tiles and viewer show it. Its figures move all day: kept a minute. */
const MONTH_DECK = "month:";
export const monthDeck = (monthKey: string): string => `${MONTH_DECK}${monthKey}`;
const monthOf = (key?: string): string | null => (key?.startsWith(MONTH_DECK) ? key.slice(MONTH_DECK.length) : null);
/* ANOTHER ROWER'S OWN DECK (owner, 2026-12-01: Shareables on someone else's profile shows their
 * stickers): "rower:142", drawn by /api/row100k/app/cards?num=142 where their page is open. */
const ROWER_DECK = "rower:";
export const rowerDeck = (num: number): string => `${ROWER_DECK}${num}`;
const rowerOf = (key?: string): string | null => (key?.startsWith(ROWER_DECK) ? key.slice(ROWER_DECK.length) : null);
const deckQuery = (key?: string): string => {
  const n = rowerOf(key);
  return n ? `&num=${n}` : key ? `&row=${key}` : "";
};

const decks = new Map<string, Promise<Deck>>();
export function deck(rowId?: string): Promise<Deck> {
  const key = rowId ?? "";
  const month = monthOf(rowId);
  let p = decks.get(key);
  if (!p) {
    p = api<Deck>(month ? `/api/row100k/app/month-cards?m=${month}&art=1` : `/api/row100k/app/cards?art=1${deckQuery(rowId)}`).then((d) => {
      for (const c of d.cards) {
        if (!c.png) continue;
        const png = c.png;
        delete c.png;
        seen.set(`card|${c.id}|${key}`, fromBase64(png, cardName(c.id, rowId), "image/png"));
      }
      return d;
    });
    decks.set(key, p);
    p.catch(() => decks.delete(key));
    setTimeout(
      () => {
        if (decks.get(key) !== p) return;
        decks.delete(key);
        if (month) for (const k of [...seen.keys()]) if (k.startsWith("card|") && k.endsWith(`|${key}`)) seen.delete(k);
      },
      month ? 60_000 : 300_000,
    );
  }
  return p;
}
export function forgetStickers(): void {
  decks.clear();
  for (const k of [...seen.keys()]) if (k.startsWith("card|")) seen.delete(k);
}

const cardUrl = (id: string, rowId?: string) => {
  const month = monthOf(rowId);
  return month ? `${API}/api/row100k/app/month-cards?m=${month}&id=${encodeURIComponent(id)}` : `${API}/api/row100k/app/card?id=${encodeURIComponent(id)}${deckQuery(rowId)}`;
};
const cardName = (id: string, rowId?: string) => {
  const month = monthOf(rowId);
  return month ? `row-${month}-${id.replace(/^month-/, "")}.png` : `row-${id.replace(/^rowtember-/, "")}${rowerOf(rowId) ? `-${rowerOf(rowId)}` : rowId ? `-${rowId.slice(-6)}` : ""}.png`;
};

/* Fetched once and kept for the visit. */
const seen = new Map<string, Promise<Fetched>>();
function once(key: string, make: () => Promise<Fetched>): Promise<Fetched> {
  let p = seen.get(key);
  if (!p) {
    p = make();
    seen.set(key, p);
    p.catch(() => seen.delete(key));
  }
  return p;
}

const sticker = (id: string, rowId?: string) => once(`card|${id}|${rowId ?? ""}`, () => fetchFile(cardUrl(id, rowId), cardName(id, rowId)));
export const stickerUri = (id: string, rowId?: string) => sticker(id, rowId).then((f) => f.uri);

/* Hand a sticker to the share sheet, and tell the site, which keeps count
 * of what gets shared. */
export async function shareSticker(id: string, rowId: string | undefined, rowerNumber: number | undefined): Promise<"share" | "download" | "none"> {
  const did = await shareFile(await sticker(id, rowId), cardName(id, rowId), "image/png", "public.png");
  if (did !== "none") {
    api("/api/row100k/share-event", { body: { cardId: id, action: did, ...(rowerNumber ? { rowerNumber } : {}) } }).catch(() => null);
    forgetRanks();
  }
  return did;
}

/* COPY PUTS THE PICTURE ON THE CLIPBOARD, on every phone and in a browser
 * (owner, 2026-11-30: "When I hit copy on the shareables, it should just
 * copy it to my clipboard. If I want to save it, then I'll hit the share").
 * No share sheet. Until that day an iPhone's COPY handed a one-frame GIF of
 * the sticker to the share sheet, because an editor reading the clipboard's
 * picture back (Instagram Edits) can get it flattened; that GIF, and the
 * GIF button beside COPY, are gone the same day ("if we're going to have a
 * GIF as an option, it needs to actually work": it never moved). */
export async function copySticker(id: string, rowId: string | undefined, rowerNumber: number | undefined): Promise<"copy"> {
  await copyImage(await sticker(id, rowId));
  api("/api/row100k/share-event", { body: { cardId: id, action: "copy", ...(rowerNumber ? { rowerNumber } : {}) } }).catch(() => null);
  forgetRanks();
  return "copy";
}

/* ---- the owner's own --------------------------------------------------- */

/* THE POST-ROW PACK (owner, 2026-11-29: "I download the same shareables
 * every time, because I make a reel that looks the exact same every time
 * ... the row logo, the sticker after a row ... the meters up top ... the
 * pace ... the time ... Then I need my total meters for the month ... We
 * should call this just the post row sticker pack"; for him, not public).
 * The three he had saved after every row that month, read off his own
 * share history: the logo, this row, the month total. All three are drawn
 * first, then handed to the share sheet one after another (Save Image on
 * each): the build has no photo library module to save them in one go, and
 * one would need a store build. Each counts as a share, as any other. */
/* WHICH ONES IT TAKES IS HIS TO PICK (owner, 2026-11-30: "when I go to
 * download this pack ... give me a section here where I can select which
 * ones it's going to take, and that those are just the default"): the three
 * are what is ticked to begin with; `ids` is what is ticked when he presses. */
export const POST_ROW_PACK: readonly string[] = ["rowtember-logo", "rowtember-row", "rowtember-total"];
export async function sharePostRowPack(rowId: string, rowerNumber: number | undefined, ids: readonly string[] = POST_ROW_PACK, step?: (n: number) => void): Promise<number> {
  await Promise.all(ids.map((id) => sticker(id, rowId)));
  let done = 0;
  for (const id of ids) {
    step?.(done);
    const did = await shareSticker(id, rowId, rowerNumber);
    if (did === "none") break;
    done += 1;
  }
  return done;
}

/* THE OWNER'S OWN PICTURES (owner, 2026-11-29: "I want this Google Play
 * Store one just in my stickers. Like there should probably be a sticker
 * page that's just like for me"): files on the site under /row100k/owner/
 * (public/), shown under MINE in the shareables, for an admin only. A new
 * one is a file there and a line here. */
export const OWNER_PICS: { file: string; label: string; ratio: number }[] = [{ file: "android-testers.png", label: "Android testers", ratio: 1080 / 520 }];
export const ownerPicUrl = (file: string) => `${API}/row100k/owner/${file}`;
export async function shareOwnerPic(file: string): Promise<"share" | "download" | "none"> {
  const f = await once(`owner|${file}`, () => fetchFile(ownerPicUrl(file), file));
  return shareFile(f, file, "image/png", "public.png");
}

/* RACE DAY 2'S CARDS, THE OWNER'S TEN (the site's /api/row100k/raceday2/board/card, which draws
 * ROW, ROW and the Strip, the date and the roster for an admin alone): race day's own Shareables
 * page (RaceDay.tsx BoardCards) and, in ROW Dev, the head of MINE (owner, 2026-12-17: "I need
 * those race day shareables to be put in the My section on the dev application"). The logos card
 * first (owner, 2026-12-11: "just row, the strip barbell, race day 2"). Drawn again at each
 * opening, never kept: the seats on them move. */
export const RACE_DAY_CARDS = [
  ["row", "ROW"],
  ["rowstrip", "ROW and the Strip"],
  ["logos", "Race day 2"],
  ["optin", "Opt in"],
  ["date", "Date and time"],
  ["seatsleft", "Seats left"],
  ["singles", "Singles left"],
  ["doubles", "Doubles left"],
  ["seats", "The sixty"],
  ["roster", "Roster"],
] as const;
export const raceDayCardName = (style: string) => `race-day-2-${style}.png`;
export const raceDayCard = (style: string) => fetchFile(`${API}/api/row100k/raceday2/board/card?style=${style}`, raceDayCardName(style), 60_000);

/* THE TESTERS PICTURE'S COUNT IS HIS TO SET (owner, 2026-11-30: "That 10
 * out of 12 needs to be editable"). The file had 10/12 painted in; the site
 * now draws the same picture with the two numbers asked for
 * (/api/row100k/app/owner-pic, an admin's), and the pair last set is kept
 * on the phone. A site from before the route: the file, which says 10/12. */
export type Testers = { n: number; of: number };
export const TESTERS_DEFAULT: Testers = { n: 10, of: 12 };
const TESTERS_KEY = "row.testers";
const okTesters = (t: unknown): t is Testers => !!t && typeof t === "object" && [(t as Testers).n, (t as Testers).of].every((v) => Number.isInteger(v) && v >= 0 && v <= 999);
export async function savedTesters(): Promise<Testers> {
  try {
    const t: unknown = JSON.parse((await AsyncStorage.getItem(TESTERS_KEY)) ?? "null");
    return okTesters(t) ? t : TESTERS_DEFAULT;
  } catch {
    return TESTERS_DEFAULT;
  }
}
export function keepTesters(t: Testers): void {
  if (okTesters(t)) AsyncStorage.setItem(TESTERS_KEY, JSON.stringify(t)).catch(() => null);
}
const testersName = (t: Testers) => `android-testers-${t.n}-of-${t.of}.png`;
const testersPic = (t: Testers) => once(`testers|${t.n}|${t.of}`, () => fetchFile(`${API}/api/row100k/app/owner-pic?n=${t.n}&of=${t.of}`, testersName(t)));
export const testersUri = (t: Testers) => testersPic(t).then((f) => f.uri);
export async function shareTesters(t: Testers): Promise<"share" | "download" | "none"> {
  return shareFile(await testersPic(t), testersName(t), "image/png", "public.png");
}

/* THE SKICEMBER METERS, HIS TO SET (owner, 2026-12-02: "Add that December
 * sticker to the section of my stickers, and allow me to edit the number
 * there"). The site draws it (/api/row100k/app/owner-pic?kind=ski&m=), and
 * the meters last set are kept on the phone. */
export const SKI_DEFAULT = 542;
const SKI_KEY = "row.skiMeters";
const okSki = (m: unknown): m is number => Number.isInteger(m) && (m as number) >= 0 && (m as number) <= 9_999_999;
export async function savedSki(): Promise<number> {
  try {
    const m: unknown = JSON.parse((await AsyncStorage.getItem(SKI_KEY)) ?? "null");
    return okSki(m) ? m : SKI_DEFAULT;
  } catch {
    return SKI_DEFAULT;
  }
}
export function keepSki(m: number): void {
  if (okSki(m)) AsyncStorage.setItem(SKI_KEY, JSON.stringify(m)).catch(() => null);
}
const skiName = (m: number) => `skicember-${m}-m.png`;
const skiPic = (m: number) => once(`ski|${m}`, () => fetchFile(`${API}/api/row100k/app/owner-pic?kind=ski&m=${m}`, skiName(m)));
export const skiUri = (m: number) => skiPic(m).then((f) => f.uri);
export async function shareSki(m: number): Promise<"share" | "download" | "none"> {
  return shareFile(await skiPic(m), skiName(m), "image/png", "public.png");
}

/* ---- the recommender --------------------------------------------------- */

/* WHICH STICKERS, IN WHAT ORDER (owner, 2026-11-29: "the order of these
 * lists should be based off of how popular these things are ... it's a
 * recommendation engine"). The site ranks a deck's ids (/api/row100k/app/
 * stickers: the rower's own past uses first, then everyone's smoothed
 * copy/save rate, one least-seen sticker third to explore) and leaves out
 * the near-duplicates it hides. Kept five minutes for the same set, and let
 * go when anything is shared, so the next look follows. A failed ask keeps
 * the deck's own order. */
/* OUR GUESS FIRST, THEN USE (owner, 2026-11-29: "all of these sheets
 * should be ... ordered based off of ... first ... what do we think
 * they're going to use, and then 2 it's usage"). Tiers, best guess first;
 * inside a tier the recommender's order (usage) decides, and a sticker in
 * no tier comes after every tier, in that order too. A sheet shows only
 * its own kind (ShareMenu.tsx), so one list serves every chip:
 *
 *   1. this row: the row, the receipt, the splits; M2D: this row
 *   2. the meters: my month total, all time, today; M2D: my total;
 *      everyone's month (month-m); M2D: everyone's total
 *   3. the calendars: my month, everyone's month (the clear calendar)
 *   4. who I am: the bib, the pace, the stack; the month's rowers, the day
 *   5. the rest of each kind's variants (the $ and m twins, the marks, the
 *      solo figures, the calendar card, the boards)
 */
const PRIORITY: string[][] = [
  ["rowtember-row", "rowtember-receipt", "rowtember-splits", "m2d-row", "m2d-row-m", "m2d-receipt"],
  ["rowtember-total", "row-lifetime", "rowtember-today", "m2d-me", "m2d-me-m", "month-m", "m2d-all", "m2d-all-m"],
  ["rowtember-month", "month-calendar", "month-grid"],
  ["row-bib", "rowtember-pace", "rowtember-stack", "month-rowers", "month-day", "m2d-day", "month-to-go"],
];
const TIER = new Map<string, number>();
PRIORITY.forEach((t, i) => t.forEach((id) => TIER.set(id, i)));
/* WHAT YOU USE COMES FIRST (owner, 2026-11-29: "I download the same
 * shareables every time ... those should rise to the top ... at first it's
 * the user preferences, and then it defaults to everyone's"): the ones this
 * rower has shared, copied or saved before (`mine`, the site's, most-used
 * first) lead, ahead of the tiers; the tiers order the rest. */
export const byPriority = (order: string[], mine: string[] = []): string[] => {
  const at = new Map(order.map((id, i) => [id, i]));
  const own = new Map(mine.map((id, i) => [id, i]));
  const tier = (id: string) => (own.has(id) ? -1 : (TIER.get(id) ?? PRIORITY.length));
  return [...order].sort((a, b) => tier(a) - tier(b) || (own.get(a) ?? 0) - (own.get(b) ?? 0) || at.get(a)! - at.get(b)!);
};

const ranks = new Map<string, { at: number; p: Promise<string[]> }>();
export function rankStickers(ids: string[]): Promise<string[]> {
  if (!ids.length) return Promise.resolve([]);
  const key = ids.join(",");
  const had = ranks.get(key);
  if (had && Date.now() - had.at < 300_000) return had.p;
  const p = api<{ order?: string[]; mine?: string[] }>(`/api/row100k/app/stickers?ids=${encodeURIComponent(key)}`)
    .then((r) => {
      const known = new Set(ids);
      const order = (r.order ?? []).filter((id) => known.has(id));
      return byPriority(order.length ? order : ids, (r.mine ?? []).filter((id) => known.has(id)));
    })
    .catch(() => byPriority(ids));
  ranks.set(key, { at: Date.now(), p });
  return p;
}
export function forgetRanks(): void {
  ranks.clear();
}

/* AN IMPRESSION: a sticker put in front of the rower. Once a visit for the
 * same sticker of the same deck, gathered for a second and sent together. */
const shownOnce = new Set<string>();
let queue: string[] = [];
let queueWho: number | undefined;
let flush: ReturnType<typeof setTimeout> | null = null;
export function sawStickers(ids: string[], deckKey: string | undefined, rowerNumber: number | undefined): void {
  for (const id of ids) {
    const k = `${id}|${deckKey ?? ""}`;
    if (shownOnce.has(k)) continue;
    shownOnce.add(k);
    queue.push(id);
  }
  if (rowerNumber !== undefined) queueWho = rowerNumber;
  if (!queue.length || flush) return;
  flush = setTimeout(() => {
    const seen = [...new Set(queue)].slice(0, 24);
    const who = queueWho;
    queue = [];
    queueWho = undefined;
    flush = null;
    api("/api/row100k/app/stickers", { body: { seen, ...(who !== undefined ? { rowerNumber: who } : {}) } }).catch(() => null);
  }, 1200);
}

/* ---- reel overlays ----------------------------------------------------- */

export const CLIPS = [
  { id: "meters", label: "Meters" },
  { id: "clock", label: "Clock" },
  { id: "pace", label: "Pace" },
  { id: "stack", label: "All six" },
  { id: "stroke", label: "The stroke" },
  { id: "monitor", label: "The monitor" },
] as const;
export type ClipId = string;
export type Clip = { id: string; label: string };
export const GROUNDS = [
  { id: "green", label: "Green" },
  { id: "blue", label: "Blue" },
  { id: "black", label: "Black" },
] as const;
export type GroundId = (typeof GROUNDS)[number]["id"];
/* HOW LONG A REEL RUNS: ANY WHOLE SECOND FROM 1 TO 30, on a wheel (owner,
 * 2026-11-28: "I definitely need a time option. Like I actually need it to
 * go for 2 seconds ... probably not a slider, but like an input for how
 * long I want it to be. Maybe like a dial, like I'm setting an alarm on an
 * iPhone"). It was four chips, 1, 5, 10 and 15. The site takes the same
 * range (erg/reel/serverReel.ts reelLength). Five until one is picked;
 * the one picked is kept on the phone for every reel after it. */
export const REEL_MIN_S = 1;
export const REEL_MAX_S = 30;
export const REEL_DEFAULT_S = 5;
const LEN_KEY = "row.reelLength";
let lenKept: number | null = null;
const okLen = (n: number) => Number.isInteger(n) && n >= REEL_MIN_S && n <= REEL_MAX_S;
/* The length last picked, as known now (the default before it is read). */
export const reelLengthNow = (): number => lenKept ?? REEL_DEFAULT_S;
export async function savedReelLength(): Promise<number> {
  if (lenKept === null) {
    const raw = await AsyncStorage.getItem(LEN_KEY).catch(() => null);
    const n = Number(raw);
    lenKept = raw && okLen(n) ? n : REEL_DEFAULT_S;
  }
  return lenKept;
}
export function keepReelLength(n: number): void {
  if (!okLen(n)) return;
  lenKept = n;
  AsyncStorage.setItem(LEN_KEY, String(n)).catch(() => null);
}
/* The frames a second the phone's film is made at, as the site makes it
 * (serverReel.ts reelFps): 20, fewer past 22 s so no film is over 450. */
export const filmFps = (len: number): number => Math.max(10, Math.min(20, Math.floor(450 / Math.max(1, len))));

/* WHERE A SET OF CLIPS IS FILMED (2026-11-26). A row's reel overlays are
 * filmed off its recording (/api/row100k/app/reel); the M2D count-ups
 * (/api/row100k/app/m2d-reel) off the rower's M2D meters. Both take the
 * same clip, ground, length, still, strip and gif asks, so one strip of
 * tiles and one viewer serve both. `key` keeps their files apart. */
export type ReelSource = { key: string; tag: string; clips: readonly Clip[]; url: (clip: ClipId, bg: string, len: number, still: boolean) => string };
/* A ROW'S OWN COUNT-UPS (owner, 2026-11-28: "the normal row reels should
 * still get ... reels for like their numbers counting up ... a M2D reel
 * should be specific just to M2D"). Filmed off the logged row's meters and
 * seconds (/api/row100k/app/row-reel), so every row has them, a typed one
 * with no recording too; the two with a time only on a timed row. They sit
 * in the row's own REELS after the recording's clips. */
export const COUNT_CLIPS = [
  { id: "up-m", label: "Meters" },
  { id: "up-mt", label: "Meters + time" },
  { id: "up-split", label: "Split" },
] as const;
const COUNT_IDS = new Set<string>(COUNT_CLIPS.map((c) => c.id));
/* `recorded`: the row has a PM5 recording (the row's canReel), so the six
 * clips filmed off it come first. `timed`: the row has a time. The meters
 * and seconds are in the key, so a row edited since is filmed afresh. */
export const rowReels = (rowId: string, o: { recorded: boolean; timed: boolean; meters?: number | null; seconds?: number | null } = { recorded: true, timed: true }): ReelSource => ({
  key: `${rowId}|${o.meters ?? ""}|${o.seconds ?? ""}`,
  tag: rowId.slice(-6),
  clips: [...(o.recorded ? CLIPS : []), ...COUNT_CLIPS.filter((c) => o.timed || c.id === "up-m")],
  url: (clip, bg, len, still) =>
    `${API}/api/row100k/app/${COUNT_IDS.has(clip) ? "row-reel" : "reel"}?row=${rowId}&clip=${clip}&bg=${bg}&len=${len}${still ? "&still=1" : ""}`,
});
/* THE M2D COUNT-UPS (owner, 2026-11-26: "I definitely need an animated
 * meters rolling up for my total meters rowed during M2D ... an animation
 * for a reel for animating the money and meters going up for M2D"). */
export const M2D_REELS: ReelSource = {
  key: "m2d",
  tag: "m2d",
  clips: [
    { id: "me-m", label: "My meters" },
    { id: "me-both", label: "My $ + meters" },
    { id: "all-m", label: "Everyone's meters" },
    { id: "all-both", label: "Everyone's $ + m" },
  ],
  url: (clip, bg, len, still) => `${API}/api/row100k/app/m2d-reel?clip=${clip}&bg=${bg}&len=${len}${still ? "&still=1" : ""}`,
};
/* THE MONTH'S COUNT-UPS (owner, 2026-11-28: "can the ones you give me be
 * a GIF that's the meters rolling up"): everyone's meters that month
 * rolling up, filmed by /api/row100k/app/month-reel off the board's total. */
export const monthReels = (monthKey: string): ReelSource => ({
  key: `month:${monthKey}`,
  tag: monthKey,
  clips: [
    { id: "m", label: "The month's meters" },
    { id: "m-rowers", label: "Meters + rowers" },
    { id: "calendar", label: "The month calendar" },
  ],
  url: (clip, bg, len, still) => `${API}/api/row100k/app/month-reel?m=${monthKey}&clip=${clip}&bg=${bg}&len=${len}${still ? "&still=1" : ""}`,
});
/* The M2D figures move all month, and the month's all day: a tile or a
 * film of them is kept a minute, not the visit, so the count a rower
 * shares is today's. */
const fresh = (src: ReelSource) => (src.key === "m2d" || src.key.startsWith("month:") ? `|${Math.floor(Date.now() / 60_000)}` : "");

/* What a clip ends on, on ink, for the tile. */
export const reelStillUri = (src: ReelSource, clip: ClipId) => once(`still|${src.key}|${clip}${fresh(src)}`, () => fetchFile(src.url(clip, "ink", 10, true), `reel-${clip}-${src.tag}.png`)).then((f) => f.uri);

/* THE CLIP, MOVING: fifty small frames on one picture (the site's
 * REEL_STRIP, which these numbers repeat), for the preview that plays when
 * a clip is opened. Spread over the length picked (2026-11-28, with the
 * wheel), so the preview runs as long as the film will: a cell every
 * len/50 seconds. Fetched once a length and kept. */
export const STRIP = { frames: 50, cols: 10, rows: 5, fps: 10 } as const;
export const reelStripUri = (src: ReelSource, clip: ClipId, len: number) =>
  once(`strip|${src.key}|${clip}|${len}${fresh(src)}`, () => fetchFile(`${src.url(clip, "ink", len, false)}&strip=1`, `reel-${clip}-${src.tag}-${len}s-strip.jpg`)).then((f) => f.uri);

/* FILM A CLIP, THEN SHARE IT, as two steps (2026-11-22, after the owner
 * pressed FILM and the button stayed grey: "I clicked filming and
 * nothing's happening"). The site takes a while to film; a browser only
 * opens its share sheet on a press, and a press that is twenty seconds old
 * no longer counts. So the film is made and shown, and SHARE is its own
 * press. A film that has not come back in ninety seconds is given up on,
 * with a sentence. */
const reelName = (src: ReelSource, clip: ClipId, bg: GroundId, len: number) => `row-${clip}-${bg}-${len}s-${src.tag}.mp4`;
export const filmReel = (src: ReelSource, clip: ClipId, bg: GroundId, len: number): Promise<Fetched> =>
  once(`reel|${src.key}|${clip}|${bg}|${len}${fresh(src)}`, () => fetchFile(`${src.url(clip, bg, len, false)}&format=phone`, reelName(src, clip, bg, len), 90_000));
export const shareFilm = (f: Fetched, src: ReelSource, clip: ClipId, bg: GroundId, len: number): Promise<"share" | "download" | "none"> => shareFile(f, reelName(src, clip, bg, len), "video/mp4", "public.mpeg-4");

/* THE CLIP WITH NOTHING BEHIND IT (owner, 2026-11-22, of keying the green
 * out in his editor: "if we can get the same thing, but with the
 * transparent background, that I don't have to do this ... copy these and
 * paste them onto an Instagram story"). The site paints the same clip on
 * no ground at all and sends an animated GIF, cropped to the drawing. It
 * goes to the share sheet as the films do; COPY there puts it on the
 * clipboard. The app cannot put a moving GIF on the clipboard itself: the
 * clipboard module in the build takes a still picture only. */
const gifName = (src: ReelSource, clip: ClipId, len: number) => `row-${clip}-clear-${len}s-${src.tag}.gif`;
export const gifReel = (src: ReelSource, clip: ClipId, len: number): Promise<Fetched> =>
  once(`gif|${src.key}|${clip}|${len}${fresh(src)}`, () => fetchFile(`${src.url(clip, "green", len, false)}&gif=1`, gifName(src, clip, len), 90_000));
export const shareGif = (f: Fetched, src: ReelSource, clip: ClipId, len: number): Promise<"share" | "download" | "none"> => shareFile(f, gifName(src, clip, len), "image/gif", "com.compuserve.gif");

/* ---- the print ---------------------------------------------------------- */

/* THE ROW AS A PRINT (owner, 2026-12-03, of the printmaker poster: "We
 * should surface this in the app as a shareable for a row. I don't think it
 * works very well as a transparent background, but maybe it does. Let's try
 * both"). Every stroke's force curve cut as a line over a plate of the
 * row's power, drawn by the site from the PM5 recording
 * (/api/row100k/app/print?id=<recording>&ground=cream|clear). */
/* IRIS was the flywheel (owner, 2026-12-03: "this iris. I think that's what
 * we should call it"); RANGE comes in three versions while he picks (`v`). */
/* RING is the iris alone, square, nothing else on it (owner, 2026-12-03:
 * "a shareable of just the iris ... that can be a sticker"); RISE is the iris
 * over the range ("we can have the combined option there as well"). */
export type PrintStyle = "print" | "splits" | "iris" | "ring" | "range" | "rise";
/* CREAM or CLEAR; the name is gone (owner, 2026-12-03: "we don't need the
 * version with the name on it"). */
export type PrintLook = "cream" | "clear";
/* THE BUILDER (owner, 2026-12-03: "How can we have a builder for this ...
 * how can we swap in and out certain things here?"): the iris's middle, the
 * numbers under the picture (any of m t p d: meters, time, pace, date), and
 * the brand, the mark alone on a sticker or ROW and FOR YOURSELF AND OTHERS
 * on a poster. The site reads them as &hub= &show= &brand=. */
export type PrintHub = "meters" | "strokes" | "none";
export type PrintBrand = "mark" | "poster" | "none";
export type PrintBuild = { hub: PrintHub; show: string; brand: PrintBrand };
const buildQuery = (b: PrintBuild) => `&hub=${b.hub}&show=${b.show || "-"}&brand=${b.brand}`;
const buildTag = (b: PrintBuild) => `${b.hub[0]}${b.show || "x"}${b.brand[0]}`;
const printName = (id: string, st: PrintStyle, l: PrintLook, v: number, b: PrintBuild) => `row-${st}${st === "range" ? v : ""}-${id.slice(-6)}-${buildTag(b)}${l === "clear" ? "-clear" : ""}.png`;
const printQuery = (st: PrintStyle, l: PrintLook, v: number, b: PrintBuild) => `style=${st}${st === "range" ? `&v=${v}` : ""}&ground=${l}${buildQuery(b)}`;
const printPic = (id: string, st: PrintStyle, l: PrintLook, v: number, b: PrintBuild) =>
  once(`print|${id}|${st}|${v}|${l}|${buildTag(b)}`, () => fetchFile(`${API}/api/row100k/app/print?id=${encodeURIComponent(id)}&${printQuery(st, l, v, b)}`, printName(id, st, l, v, b), 60_000));
export const printUri = (id: string, st: PrintStyle, l: PrintLook, v: number, b: PrintBuild) => printPic(id, st, l, v, b).then((f) => f.uri);
export async function sharePrint(id: string, st: PrintStyle, l: PrintLook, v: number, b: PrintBuild): Promise<"share" | "download" | "none"> {
  return shareFile(await printPic(id, st, l, v, b), printName(id, st, l, v, b), "image/png", "public.png");
}
export async function copyPrint(id: string, st: PrintStyle, l: PrintLook, v: number, b: PrintBuild): Promise<"copy"> {
  await copyImage(await printPic(id, st, l, v, b));
  return "copy";
}
