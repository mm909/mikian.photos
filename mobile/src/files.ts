import * as Clipboard from "expo-clipboard";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform, Share } from "react-native";
import { SAME_ORIGIN, loadToken } from "./api";
import { wholeSplit } from "./theme";

/* A PICTURE OR A VIDEO THE SITE MADE, fetched as the signed-in rower and
 * handed on. On a phone it is saved to the cache and given to the share
 * sheet (Instagram, Photos, Files, AirDrop). In a browser it goes to the
 * browser's own share sheet where there is one, and is downloaded where
 * there is not. The stickers and the reel overlays both come through here. */

export type Fetched = { uri: string; blob?: Blob };

/* A picture the site sent inside an answer, base64: made into the same
 * thing fetchFile hands back. */
export async function fromBase64(b64: string, name: string, mime: string): Promise<Fetched> {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (Platform.OS === "web") {
    const blob = new Blob([bytes], { type: mime });
    return { uri: URL.createObjectURL(blob), blob };
  }
  const dest = new File(Paths.cache, name);
  try {
    if (dest.exists) dest.delete();
  } catch {
    /* Written over below. */
  }
  dest.create();
  dest.write(bytes);
  return { uri: dest.uri };
}

/* `giveUpMs`: in a browser, stop waiting after this long and say so, so
 * a thing the site never finishes does not leave a button dead. */
export async function fetchFile(url: string, name: string, giveUpMs?: number): Promise<Fetched> {
  const t = await loadToken();
  const headers: Record<string, string> = t ? { authorization: `Bearer ${t}` } : {};
  if (Platform.OS === "web") {
    const stop = giveUpMs ? new AbortController() : null;
    const timer = stop ? setTimeout(() => stop.abort(), giveUpMs) : null;
    let res: Response;
    try {
      res = await fetch(url, { headers, credentials: SAME_ORIGIN ? "include" : "omit", signal: stop?.signal });
    } catch {
      throw new Error(stop?.signal.aborted ? "That took too long, so it was stopped. Try a shorter one." : "No connection. Check the signal and try again.");
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (!res.ok) {
      const said = await res.json().catch(() => null);
      throw new Error((said as { error?: string } | null)?.error ?? "That could not be made just now.");
    }
    const blob = await res.blob();
    return { uri: URL.createObjectURL(blob), blob };
  }
  const dest = new File(Paths.cache, name);
  try {
    if (dest.exists) dest.delete();
  } catch {
    /* A file that will not go is overwritten or fails below. */
  }
  const file = await File.downloadFileAsync(url, dest, { headers });
  return { uri: file.uri };
}

export async function shareFile(f: Fetched, name: string, mime: string, uti: string): Promise<"share" | "download" | "none"> {
  if (Platform.OS !== "web") {
    if (!(await Sharing.isAvailableAsync())) throw new Error("This phone has no share sheet to hand it to.");
    await Sharing.shareAsync(f.uri, { mimeType: mime, UTI: uti });
    return "share";
  }
  const file = f.blob ? new globalThis.File([f.blob], name, { type: mime }) : null;
  const nav = navigator as Navigator & { canShare?: (d: { files: unknown[] }) => boolean };
  if (file && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] } as ShareData);
      return "share";
    } catch {
      return "none";
    }
  }
  const a = document.createElement("a");
  a.href = f.uri;
  a.download = name;
  a.click();
  return "download";
}

/* A picture, onto the clipboard, to paste into a story or a message (owner,
 * 2026-11-21, of the stickers: "I need a share button and a copy button"). */
export async function copyImage(f: Fetched): Promise<void> {
  /* In a browser the PNG itself goes on, as it was fetched. */
  if (Platform.OS === "web" && f.blob && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": f.blob.type === "image/png" ? f.blob : new Blob([f.blob], { type: "image/png" }) })]);
    return;
  }
  let b64: string;
  if (f.blob) {
    const blob = f.blob;
    b64 = await new Promise<string>((done, fail) => {
      const r = new FileReader();
      r.onload = () => done(String(r.result).replace(/^data:[^,]*,/, ""));
      r.onerror = () => fail(new Error("That picture could not be read."));
      r.readAsDataURL(blob);
    });
  } else {
    b64 = await new File(f.uri).base64();
  }
  await Clipboard.setImageAsync(b64);
}

/* AN ADDRESS AND A LINE ABOUT IT, handed to the phone's share sheet (owner,
 * 2026-11-23: "we can have a share option. Like I can send this person the
 * row ... share a link"; then: "let's make a shareable link for a row, just
 * like we can for a profile"). A rower's page is /r/<number> on the site;
 * a row's own page is /r/<number>/<row> (src/app/row100k/r/[num]/[entry]),
 * which shows a visitor what the feed would show them and no more. In a
 * browser with no share sheet the two go on the clipboard. */
export const ROWER_URL = (num: number) => `https://www.rowtember.com/r/${num}`;
export const ROW_URL = (num: number, id: string) => `https://www.rowtember.com/r/${num}/${encodeURIComponent(id)}`;
/* SHARE THE ROW (owner, 2026-12-01: "the link to share the row shares like
 * the URL"): what was rowed, in a line, and the row's own page. One maker
 * for the feed's dots and held row, the row page's dots, and the link at
 * the top right of Shareables. */
export function shareRowLink(r: { name: string; metersStr: string; splitStr: string; rowerNumber: number; id: string }): Promise<unknown> {
  return shareLink(`${r.name} rowed ${r.metersStr} at ${wholeSplit(r.splitStr)} /500m.`, ROW_URL(r.rowerNumber, r.id)).catch(() => null);
}
/* COPY THE LINK (owner, 2026-12-01: "on the shareables on the top right ...
 * there should be a copy link button ... So if it was a row, that would copy
 * the link to the row. If that was a profile, then it should share a link to
 * the profile"): the bare address on the clipboard; where the clipboard
 * cannot be written, the share sheet (which has its own Copy). */
export async function copyLink(url: string, words = ""): Promise<"share" | "copy" | "none"> {
  try {
    await Clipboard.setStringAsync(url);
    return "copy";
  } catch {
    return shareLink(words, url).catch(() => "none" as const);
  }
}
/* With no words, the link alone (owner, 2026-12-11: "let's not have the text. Let's just have the
   link"). */
export async function shareLink(words: string, url: string): Promise<"share" | "copy" | "none"> {
  if (!words) {
    if (Platform.OS !== "web") {
      try {
        await Share.share(Platform.OS === "ios" ? { url } : { message: url });
        return "share";
      } catch {
        return "none";
      }
    }
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ url });
        return "share";
      } catch {
        return "none";
      }
    }
    await Clipboard.setStringAsync(url);
    return "copy";
  }
  if (Platform.OS !== "web") {
    try {
      await Share.share(Platform.OS === "ios" ? { message: words, url } : { message: `${words} ${url}` });
      return "share";
    } catch {
      return "none";
    }
  }
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share({ text: words, url });
      return "share";
    } catch {
      return "none";
    }
  }
  await Clipboard.setStringAsync(`${words} ${url}`);
  return "copy";
}

/* A link on the clipboard, as it is. */
export async function copyText(text: string): Promise<void> {
  await Clipboard.setStringAsync(text);
}
