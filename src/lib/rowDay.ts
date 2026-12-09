/* THE ROWER'S OWN DAY (owner, 2026-12-09, of a rower in the UK whose early
 * rows were landing on the day before: "make sure their month is their
 * month ... it should be their time zone that's in effect. So if she does
 * it before 8 a.m. in the UK, it should land on their day, not the
 * previous day"; and "make sure that whenever someone submits a row, it's
 * from their time zone, right? Like it's according to their month, their
 * time zone." And of the boards: "We should let the month boundaries
 * change. That's totally fine.")
 *
 * A row is filed under the calendar day where the rower is, read in their
 * IANA time zone ("Europe/London"), which the phone and the browser say on
 * every row they send (the app's `x-row-tz` header, the site's form `tz`).
 * A zone that is missing or unknown falls back to Pacific, the clock every
 * row was filed on before this. Pure, no database: the site's client form
 * reads it too. The rower's remembered zone is lib/rowZone.ts. */

export const PACIFIC_ZONE = "America/Los_Angeles";

const FORMATS = new Map<string, Intl.DateTimeFormat>();

function formatFor(zone: string): Intl.DateTimeFormat | null {
  const had = FORMATS.get(zone);
  if (had) return had;
  try {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
    if (FORMATS.size < 500) FORMATS.set(zone, f);
    return f;
  } catch {
    return null;
  }
}

/* A zone name the runtime knows, or null. Only the shape of an IANA name
 * ("Europe/London", "America/Argentina/Buenos_Aires", "UTC", "Etc/GMT+5")
 * is let through, and only when Intl takes it. */
export function cleanZone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const z = raw.trim();
  if (!z || z.length > 64 || !/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(z)) return null;
  return formatFor(z) ? z : null;
}

/* "2026-12-09": the day it is at `atMs` in `zone`, Pacific when the zone is
 * missing or unknown. */
export function dayIn(atMs: number, zone?: string | null): string {
  const f = (zone && formatFor(zone)) || (formatFor(PACIFIC_ZONE) as Intl.DateTimeFormat);
  /* en-CA prints 2026-12-09; a runtime that pads differently is read part by part. */
  const parts = f.formatToParts(new Date(atMs));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month").padStart(2, "0")}-${get("day").padStart(2, "0")}`;
}

/* The zone this browser or phone is in, or null where the runtime cannot say. */
export function hereZone(): string | null {
  try {
    return cleanZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return null;
  }
}
