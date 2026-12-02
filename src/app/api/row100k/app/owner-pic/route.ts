import { NextResponse } from "next/server";
import { createCanvas, type CanvasGradient } from "@napi-rs/canvas";
import { resolveViewer } from "@/lib/row100kViewer";
import { loadFaces } from "@/app/row100k/share/faces";

/* THE OWNER'S ANDROID TESTERS PICTURE, WITH THE COUNT HE SETS (owner,
 * 2026-11-30, of the picture under MINE in the app's shareables: "That 10
 * out of 12 needs to be editable"). GET ?n=10&of=12: the picture that was
 * the file public/row100k/owner/android-testers.png (the green head, the
 * count under it in white, on no ground), drawn here with the two numbers
 * asked for. An admin's only, as the MINE shelf is; anyone else gets a 404.
 * Nothing is read or written. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const W = 1080;
const H = 520;
const GREEN = "#3DDC84";

const whole = (raw: string | null, fallback: number) => {
  const n = Number(raw);
  return raw !== null && Number.isInteger(n) && n >= 0 && n <= 999 ? n : fallback;
};

function drawTesters(n: number, of: number): Buffer {
  loadFaces();
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  /* The head: a half disc, two antennae, two eyes. */
  ctx.strokeStyle = GREEN;
  ctx.fillStyle = GREEN;
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + s * 66, 80);
    ctx.lineTo(W / 2 + s * 102, 34);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(W / 2, 190, 130, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(W / 2 + s * 58, 135, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  /* The count, fitted to the width. */
  const words = `${n}/${of}`;
  let size = 250;
  ctx.font = `${size}px "Archivo Black"`;
  const wide = ctx.measureText(words).width;
  if (wide > W - 120) {
    size = Math.floor((size * (W - 120)) / wide);
    ctx.font = `${size}px "Archivo Black"`;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  /* A BLACK EDGE ON THE COUNT (owner, 2026-12-02: "Give me this sticker with
   * black outline on the text"): white alone vanished on a light photo.
   * Stroked first, round at the joins, so the fill sits on top of it. */
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = Math.max(8, Math.round(size * 0.07));
  ctx.lineJoin = "round";
  ctx.strokeText(words, W / 2, 456);
  ctx.fillText(words, W / 2, 456);
  return canvas.toBuffer("image/png");
}

/* THE SKICEMBER METERS STICKER, WITH THE METERS HE SETS (owner, 2026-12-02:
 * "Add that December sticker to the section of my stickers, and allow me to
 * edit the number there"). GET ?kind=ski&m=542: SKICEMBER in a white-to-ice
 * gradient over the meters in cream, both on a blue edge a few pixels down
 * and a soft shadow, on no ground, as the 328 M and 542 M files were drawn.
 * Archivo Black stands in for the Segoe UI Black those files used. No
 * address on it. */
const ICE_EDGE = "#2b7fb0";
function drawSki(m: number): Buffer {
  loadFaces();
  const S = 2;
  const wordPx = 150 * S;
  const numPx = 170 * S;
  const unitPx = 125 * S;
  const word = "SKICEMBER";
  const num = String(m);
  const probe = createCanvas(10, 10).getContext("2d");
  probe.font = `${wordPx}px "Archivo Black"`;
  const wordW = probe.measureText(word).width;
  probe.font = `${numPx}px "Archivo Black"`;
  const numW = probe.measureText(num).width;
  probe.font = `${unitPx}px "Archivo Black"`;
  const unitW = probe.measureText(" M").width;
  const pad = 40 * S;
  const cw = Math.ceil(Math.max(wordW, numW + unitW) + pad * 2);
  const wordBase = pad + wordPx * 0.8;
  const numBase = wordBase + 12 * S + numPx * 0.82;
  const ch = Math.ceil(numBase + pad);
  const canvas = createCanvas(cw, ch);
  const ctx = canvas.getContext("2d");
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const layer = (fill: string | CanvasGradient) => {
    ctx.font = `${wordPx}px "Archivo Black"`;
    ctx.fillStyle = fill;
    ctx.fillText(word, (cw - wordW) / 2, wordBase);
    const nx = (cw - numW - unitW) / 2;
    ctx.font = `${numPx}px "Archivo Black"`;
    ctx.fillStyle = fill === ICE_EDGE ? ICE_EDGE : "#f6ecd9";
    ctx.fillText(num, nx, numBase);
    ctx.font = `${unitPx}px "Archivo Black"`;
    ctx.fillText(" M", nx + numW, numBase);
  };
  /* The soft shadow and the blue edge: the same letters, 4 px down. */
  ctx.save();
  ctx.translate(0, 4 * S);
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 14 * S;
  ctx.shadowOffsetY = 2 * S;
  layer(ICE_EDGE);
  ctx.restore();
  const g = ctx.createLinearGradient(0, wordBase - wordPx * 0.75, 0, wordBase);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.45, "#dff4ff");
  g.addColorStop(1, "#7fd3f7");
  layer(g);
  return canvas.toBuffer("image/png");
}

export async function GET(req: Request) {
  try {
    const viewer = await resolveViewer();
    if (!viewer.actor || !viewer.isAdmin) return NextResponse.json({ ok: false, error: "Not here." }, { status: 404, headers: NO_STORE });
    const q = new URL(req.url).searchParams;
    if (q.get("kind") === "ski") {
      const raw = Number(q.get("m"));
      const m = Number.isInteger(raw) && raw >= 0 && raw <= 9_999_999 ? raw : 0;
      return new NextResponse(new Uint8Array(drawSki(m)), {
        headers: { "Content-Type": "image/png", "Content-Disposition": `inline; filename="skicember-${m}-m.png"`, ...NO_STORE },
      });
    }
    const n = whole(q.get("n"), 10);
    const of = whole(q.get("of"), 12);
    return new NextResponse(new Uint8Array(drawTesters(n, of)), {
      headers: { "Content-Type": "image/png", "Content-Disposition": `inline; filename="android-testers-${n}-of-${of}.png"`, ...NO_STORE },
    });
  } catch (err) {
    console.error("row app: failed to draw the testers picture", err);
    return NextResponse.json({ ok: false, error: "That could not be drawn just now." }, { status: 500, headers: NO_STORE });
  }
}
