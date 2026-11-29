import { readFileSync } from "node:fs";
import path from "node:path";
import { GlobalFonts } from "@napi-rs/canvas";

/* THE SITE'S FACES ON THE SERVER'S CANVAS (moved out of serverCard.ts
 * 2026-11-28, unchanged): the share cards, the reels filmed on the server
 * (erg/reel/serverReel.ts) and the month shareables (row100k/monthShare.ts)
 * draw in them. Read off the font files beside this file. SERVER ONLY. */
const FONT_DIR = path.join(process.cwd(), "src", "app", "row100k", "share", "fonts");
const FACES: [string, string][] = [
  ["ArchivoBlack-Regular.ttf", "Archivo Black"],
  ["SpaceMono-Regular.ttf", "Space Mono"],
  ["SpaceMono-Bold.ttf", "Space Mono"],
  ["Archivo-Regular.ttf", "Archivo"],
  ["Archivo-Bold.ttf", "Archivo"],
];
let facesIn = false;
export function loadFaces(): void {
  if (facesIn) return;
  for (const [file, family] of FACES) GlobalFonts.register(readFileSync(path.join(FONT_DIR, file)), family);
  facesIn = true;
}
