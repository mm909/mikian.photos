import { NextResponse } from "next/server";
import { createCanvas } from "@napi-rs/canvas";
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

export async function GET(req: Request) {
  try {
    const viewer = await resolveViewer();
    if (!viewer.actor || !viewer.isAdmin) return NextResponse.json({ ok: false, error: "Not here." }, { status: 404, headers: NO_STORE });
    const q = new URL(req.url).searchParams;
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
