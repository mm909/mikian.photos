import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { API, api } from "../api";
import { fetchFile, shareFile, type Fetched } from "../files";
import { Chip, Eye, mono } from "../site";
import { C, F } from "../theme";
import { Waiting, sideways, useLoad, useModalHold, useScrollDir } from "../ui";
import { sheetLook, useWide } from "../layout";

/* THE POSTERS (owner, 2026-11-26: "need to bring over the poster utility
 * into the app. ... We want to bring the poster for the individual rower.
 * We want to bring the poster for Rowtember in general. We want to be able
 * to select time frames. We want to be able to change the color. We want
 * different aspect ratios. We don't need race day or top 10 at the moment.
 * The other poster I need is one for M2D."). Nothing is drawn in the app:
 * the site's own poster engine draws each sheet on the server
 * (/api/row100k/app/poster) and it comes here as a PNG, the way a sticker
 * does. Pick whose (You, the month by its plain name, M2D), the time frame, the
 * colour and the size; the preview is the file that is shared. SHARE hands
 * it to the share sheet; SAVE does the same with the full print file for a
 * wall size (150 ppi), which the share sheet saves to Photos or Files. */

export type PosterSubject = "rower" | "rowtember" | "m2d";
type Opt = { key: string; label: string };
type Options = {
  me: number | null;
  community: string;
  subjects: Opt[];
  /* `first`/`last`: the days an as-of may fall on (a server from before
   * 2026-11-28 sends neither, and the As of row stays hidden). */
  periods: (Opt & { first?: string; last?: string })[];
  current: string;
  /* The challenge's day, Pacific, and the M2D window. */
  today?: string;
  m2d?: { first: string; last: string };
  colors: (Opt & { swatch: string; ground: string })[];
  formats: (Opt & { kind: "print" | "instagram"; w: number; h: number })[];
};

const ask = (o: { subject: string; m: string; color: string; format: string; mine: boolean; full: boolean; asOf: string | null }) =>
  `subject=${o.subject}${o.subject === "m2d" ? (o.mine ? "" : "&mine=0") : `&m=${o.m}`}${o.asOf ? `&asOf=${o.asOf}` : ""}&color=${o.color}&format=${o.format}${o.full ? "&full=1" : ""}`;

/* Days as "YYYY-MM-DD", stepped on the UTC calendar (no clock involved). */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayPlus = (day: string, n: number) => {
  const [y, mo, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d + n)).toISOString().slice(0, 10);
};
const dayLabel = (day: string) => `${MON[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}, ${day.slice(0, 4)}`;
const nameOf = (q: string) => `row-poster-${q.replace(/[^a-z0-9]+/gi, "-")}.png`;

/* One file per ask, kept for the visit. */
const kept = new Map<string, Promise<Fetched>>();
function poster(q: string): Promise<Fetched> {
  let p = kept.get(q);
  if (!p) {
    p = fetchFile(`${API}/api/row100k/app/poster?${q}`, nameOf(q), 60_000);
    kept.set(q, p);
    p.catch(() => kept.delete(q));
  }
  return p;
}

export function PostersScreen({ start, onScrollDir }: { start?: PosterSubject; onScrollDir?: (down: boolean) => void }) {
  const dir = useScrollDir(onScrollDir);
  const { data: o, error, reload } = useLoad(() => api<Options>("/api/row100k/app/poster?options=1"), []);
  const [subject, setSubject] = useState<PosterSubject | null>(start ?? null);
  const [m, setM] = useState<string | null>(null);
  const [color, setColor] = useState("cream");
  const [format, setFormat] = useState("story");
  const [mine, setMine] = useState(true);
  /* AS OF (owner, 2026-11-28: "On the posters, let me do a generate as of
   * date. By default, we have it as of today."): null is today — or, for a
   * time frame that is over, its last day, the FINAL sheet. */
  const [asOf, setAsOf] = useState<string | null>(null);
  const [uri, setUri] = useState("");
  const [bad, setBad] = useState("");
  const [busy, setBusy] = useState<"" | "share" | "save">("");
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState(false);

  /* You first for a rower; the month's poster for anyone who has not joined. */
  const subj: PosterSubject = subject ?? (o?.me ? "rower" : "rowtember");
  const period = m ?? o?.current ?? "";
  const fmt = o?.formats.find((f) => f.key === format) ?? o?.formats[0];

  /* The days this sheet may be dated: the time frame's first through the
   * earlier of its last and today. `top` is what null means. A pick that
   * falls outside after a change of time frame reads as null. */
  const span = subj === "m2d" ? o?.m2d : o?.periods.find((p) => p.key === period);
  const today = o?.today;
  const first = span?.first;
  const top = today && span?.last ? (span.last < today ? span.last : today) : undefined;
  const canAsOf = !!(first && top && first < top);
  const day = canAsOf && asOf && asOf >= first! && asOf < top! ? asOf : null;
  const over = !!(today && top && top < today);

  const q = o ? ask({ subject: subj, m: period, color, format, mine, full: false, asOf: day }) : "";

  useEffect(() => {
    if (!q) return;
    let live = true;
    setUri("");
    setBad("");
    poster(q)
      .then((f) => live && setUri(f.uri))
      .catch((err: unknown) => live && setBad(err instanceof Error ? err.message : "That poster could not be drawn just now."));
    return () => {
      live = false;
    };
  }, [q]);

  if (!o) return <Waiting error={error} onRetry={reload} />;

  const run = async (what: "share" | "save") => {
    setBusy(what);
    setNote("");
    try {
      const full = what === "save" && fmt?.kind === "print";
      const fq = full ? ask({ subject: subj, m: period, color, format, mine, full: true, asOf: day }) : q;
      const did = await shareFile(await poster(fq), nameOf(fq), "image/png", "public.png");
      if (did === "download") setNote("Saved to your downloads.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That did not work.");
    }
    setBusy("");
  };

  const row = (opts: Opt[], on: string, pick: (k: string) => void) => (
    <ScrollView horizontal {...sideways} showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
      {opts.map((x) => (
        <Chip key={x.key} label={x.label} on={x.key === on} onPress={() => pick(x.key)} />
      ))}
    </ScrollView>
  );
  const pill = (label: string, what: "share" | "save", fill: boolean) => (
    <Pressable accessibilityRole="button" disabled={busy !== "" || !uri} onPress={() => run(what)} style={({ pressed }) => ({ flex: 1, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: fill ? C.accent : "transparent", borderWidth: fill ? 0 : 2, borderColor: C.ink, opacity: busy !== "" || !uri ? 0.5 : pressed ? 0.7 : 1 })}>
      <Text style={mono(12, true, fill ? C.onAccent : C.ink, 0.14)}>{busy === what ? "Working" : label}</Text>
    </Pressable>
  );
  const ratio = fmt ? fmt.w / fmt.h : 9 / 16;

  return (
    <ScrollView {...dir} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 132 }}>
      {/* THE PREVIEW: the file itself, at the frame's own shape. */}
      <View style={{ alignItems: "center", marginTop: 8 }}>
        <View style={{ width: ratio < 0.7 ? "72%" : "100%", aspectRatio: ratio, backgroundColor: o.colors.find((c) => c.key === color)?.ground ?? C.pale, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.line }}>
          {uri ? (
            <Image source={{ uri }} resizeMode="contain" accessibilityLabel="The poster" accessibilityIgnoresInvertColors style={{ width: "100%", height: "100%" }} />
          ) : bad ? (
            <Text style={[mono(10, false, C.gray), { textAlign: "center", paddingHorizontal: 16 }]}>{bad}</Text>
          ) : (
            <ActivityIndicator color={C.gray} />
          )}
        </View>
      </View>
      <Text style={[mono(11, false, C.gray, 0.12), { textAlign: "center", marginTop: 10, minHeight: 16 }]}>{note}</Text>
      <View style={{ flexDirection: "row", gap: 12, marginTop: 6 }}>
        {pill("Share", "share", false)}
        {pill(fmt?.kind === "print" ? "Save print size" : "Save", "save", true)}
      </View>

      <Eye left="Poster" right="Whose" />
      {row(o.subjects, subj, (k) => setSubject(k as PosterSubject))}
      {subj === "m2d" && o.me ? (
        <View style={{ marginTop: 10 }}>
          {row(
            [
              { key: "mine", label: "With my meters" },
              { key: "all", label: "Everyone" },
            ],
            mine ? "mine" : "all",
            (k) => setMine(k === "mine"),
          )}
        </View>
      ) : null}

      {/* The time frame: each month, newest first, and all time. M2D is its
          own window, Nov 26 - Dec 24, and has none to pick. */}
      {subj === "m2d" ? null : (
        <>
          <Eye left="Time frame" />
          {row(o.periods, period, setM)}
        </>
      )}

      {/* AS OF: today by default (a finished time frame's last day), the
          day before, or any day back to the time frame's first with the
          arrows. The server draws the sheet with that day's rows only. */}
      {canAsOf ? (
        <>
          <Eye left="As of" right={day ? dayLabel(day) : over ? "Final" : "Today"} />
          {row(
            [
              { key: "top", label: over ? `Last day · ${dayLabel(top!).replace(/, \d{4}$/, "")}` : "Today" },
              ...(!over && dayPlus(today!, -1) >= first! ? [{ key: dayPlus(today!, -1), label: "Yesterday" }] : []),
            ],
            day ?? "top",
            (k) => setAsOf(k === "top" ? null : k),
          )}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, borderWidth: 1, borderColor: C.line, borderRadius: 25, height: 50 }}>
            {(() => {
              const shown = day ?? top!;
              const back = shown > first!;
              const fwd = !!day;
              const step = (n: number) => {
                const next = dayPlus(shown, n);
                setAsOf(next >= top! ? null : next < first! ? first! : next);
              };
              const arrow = (label: string, on: boolean, n: number, hint: string) => (
                <Pressable accessibilityRole="button" accessibilityLabel={hint} disabled={!on} onPress={() => step(n)} hitSlop={8} style={({ pressed }) => ({ width: 64, height: 50, alignItems: "center", justifyContent: "center", opacity: !on ? 0.25 : pressed ? 0.6 : 1 })}>
                  <Text style={mono(16, true, C.ink)}>{label}</Text>
                </Pressable>
              );
              return (
                <>
                  {arrow("◀", back, -1, "A day earlier")}
                  {/* THE DAY OPENS A CALENDAR (owner, 2026-11-28: "The date
                      picker for the posters doesn't allow me to pick a
                      date. It's I have to tap left and right. It doesn't
                      open up a date picker."): the arrows stay. */}
                  <Pressable accessibilityRole="button" accessibilityLabel={`${dayLabel(shown)}. Pick a day`} onPress={() => setPicking(true)} hitSlop={8} style={({ pressed }) => ({ flex: 1, height: 50, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
                    <Text style={[mono(12, true, C.ink, 0.12), { textDecorationLine: "underline" }]}>{dayLabel(shown).toUpperCase()}</Text>
                  </Pressable>
                  {arrow("▶", fwd, 1, "A day later")}
                </>
              );
            })()}
          </View>
        </>
      ) : null}

      {picking && canAsOf ? (
        <DaySheet
          first={first!}
          last={top!}
          value={day ?? top!}
          onPick={(d) => {
            setAsOf(d >= top! ? null : d);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}

      <Eye left="Color" />
      <ScrollView horizontal {...sideways} showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
        {o.colors.map((c) => {
          const on = c.key === color;
          return (
            <Pressable key={c.key} accessibilityRole="button" accessibilityLabel={c.label} accessibilityState={{ selected: on }} onPress={() => setColor(c.key)} style={{ alignItems: "center", width: 74 }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, borderWidth: on ? 3 : 1, borderColor: on ? C.ink : C.line, backgroundColor: c.ground, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.swatch }} />
              </View>
              <Text numberOfLines={1} style={[mono(9, on, on ? C.ink : C.gray, 0.08), { marginTop: 6 }]}>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Eye left="Size" right="Phone · print" />
      {row(o.formats, fmt?.key ?? format, setFormat)}
    </ScrollView>
  );
}

/* THE CALENDAR SHEET for the As of day: a month at a time, the days from
 * `first` through `last` pressable and the rest grey, the day on the
 * poster filled. Pure JS (no date-picker module in the app). */
const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function DaySheet({ first, last, value, onPick, onClose }: { first: string; last: string; value: string; onPick: (d: string) => void; onClose: () => void }) {
  useModalHold();
  const [ym, setYm] = useState(value.slice(0, 7));
  const y = Number(ym.slice(0, 4));
  const mo = Number(ym.slice(5, 7));
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const lead = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay();
  const shift = (n: number) => setYm(new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7));
  const canBack = ym > first.slice(0, 7);
  const canFwd = ym < last.slice(0, 7);
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: days }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  const nav = (label: string, on: boolean, n: number, hint: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={hint} disabled={!on} onPress={() => shift(n)} hitSlop={8} style={({ pressed }) => ({ width: 48, height: 44, alignItems: "center", justifyContent: "center", opacity: !on ? 0.25 : pressed ? 0.6 : 1 })}>
      <Text style={mono(16, true, C.ink)}>{label}</Text>
    </Pressable>
  );
  /* On an iPad, a card in the middle (src/layout.ts). */
  const wide = useWide();
  const look = sheetLook(wide, 512);
  return (
    <Modal visible transparent animationType={wide ? "fade" : "slide"} onRequestClose={onClose}>
      <View style={look.frame}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.35)" }} />
      <View style={[{ width: "100%", backgroundColor: C.paper, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 16, paddingTop: 10, paddingBottom: wide ? 16 : Platform.OS === "ios" ? 40 : 24 }, look.card]}>
        <View style={{ width: "100%", maxWidth: 480, alignSelf: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            {nav("◀", canBack, -1, "The month before")}
            <Text style={{ fontFamily: F.black, fontSize: 17, color: C.ink, textTransform: "uppercase" }}>{`${LONG[mo - 1]} ${y}`}</Text>
            {nav("▶", canFwd, 1, "The month after")}
          </View>
          <View style={{ flexDirection: "row", marginTop: 6 }}>
            {LETTERS.map((l, i) => (
              <Text key={i} style={[mono(10, false, C.gray), { flex: 1, textAlign: "center" }]}>
                {l}
              </Text>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 6 }}>
            {cells.map((d, i) => {
              if (!d) return <View key={`b${i}`} style={{ width: `${100 / 7}%`, height: 44 }} />;
              const on = d >= first && d <= last;
              const picked = d === value;
              return (
                <Pressable key={d} accessibilityRole="button" accessibilityLabel={dayLabel(d)} accessibilityState={{ disabled: !on, selected: picked }} disabled={!on} onPress={() => onPick(d)} style={{ width: `${100 / 7}%`, height: 44, alignItems: "center", justifyContent: "center" }}>
                  {({ pressed }) => (
                    <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: picked ? C.ink : pressed ? C.pale : "transparent" }}>
                      <Text style={{ fontFamily: picked ? F.monoBold : F.mono, fontSize: 14, color: picked ? C.paper : on ? C.ink : C.line, fontVariant: ["tabular-nums"] }}>{Number(d.slice(8, 10))}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
      </View>
    </Modal>
  );
}
