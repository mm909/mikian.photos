import { useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { SITE } from "../api";
import { BACKYARD, BACKYARD_DARK, cloudPath, foldPath, hillPath } from "../backyardScene";
import { pulled } from "../buzz";
import { copyLink } from "../files";
import { metersEnd, metersKick, useMetersEvent, type MetersLine, type MetersNow, type MetersView } from "../live/metersEvent";
import { C, F, fmtInt, isDark } from "../theme";
import { LinkChip, useScrollDir } from "../ui";
import { StringCounter } from "./StringCounter";

/* BACKYARD ROW, THE METERS EVENT, ROW DEV'S (owner, 2026-12-17: "I need it to be super easy for people to
 * join and see their meters live, like see their name on the screen. I need the friction removed as much
 * as possible ... an event where people can just join ... their meters count towards a total for the
 * room, but their individual effort is logged, and there's a live leaderboard"). Nobody joins: a rower
 * rows, as they always do, and is on it. So this is a card on the events tab and a page, and nothing to
 * sign up to.
 *
 *   THE CARD   the event's sky, its name, the total on the string counter, live.
 *   THE PAGE   "on the event screen we want to keep track of 3 things: our total number of meters rowed,
 *              who's rowing right now, and who's on the leaderboard, who's rowed the most." The counter
 *              is the head ("On the main screen it needs to have a counter. Also on the event page ...
 *              that should probably be part of the art"); then one button, the app's own + (no second
 *              way to log); ROWING NOW; the board, ten, and the rower's own line when outside it.
 *   BEFORE     when it starts, in this phone's own time. AFTER: the final total and the board.
 *
 * THE GROUND is ../backyardScene.ts: a blue sky, a few clouds, one green hill ("Windows XP background
 * screen type of color scheme and vibes"), drawn here; in the dark look, in grays. The yards format
 * (Backyard.tsx: the 10K on the hour, last one standing) is another thing and is not touched by this.
 *
 * Not on the store app, nor for anyone but an admin (live/metersEvent.ts devFor). */

const pal = () => (isDark() ? BACKYARD_DARK : BACKYARD);
/* The colour at the very top of the page, for the app's head over it (App.tsx topBg). */
export const backyardRowTop = (): string => pal().sky[0];

const INK = "#FFFFFF";
const SOFT = "rgba(255,255,255,0.86)";
const GREEN = "#9FE870";
const mono = (size: number, color: string, bold = false) => ({ fontFamily: bold ? F.monoBold : F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
const tidy = (s: string) => s.replace(/[  ]/g, " ");
const dayOf = (ms: number) => tidy(new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }));
const timeOf = (ms: number) => tidy(new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
const people = (n: number) => `${fmtInt(n)} ${n === 1 ? "rower" : "rowers"}`;

function useBox(): [{ w: number; h: number }, (e: LayoutChangeEvent) => void] {
  const [box, setBox] = useState({ w: 0, h: 0 });
  return [
    box,
    (e) => {
      const w = Math.round(e.nativeEvent.layout.width);
      const h = Math.round(e.nativeEvent.layout.height);
      if (w !== box.w || h !== box.h) setBox({ w, h });
    },
  ];
}

/* The sky, the clouds (each: left, top, width) and the hill, filling a w by h box. */
function Scene({ w, h, crest, clouds, uid }: { w: number; h: number; crest: number; clouds: [number, number, number][]; uid: string }) {
  if (!w || !h) return null;
  const k = pal();
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={`bySky${uid}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={k.sky[0]} />
            <Stop offset="0.55" stopColor={k.sky[1]} />
            <Stop offset="1" stopColor={k.sky[2]} />
          </LinearGradient>
          <LinearGradient id={`byHill${uid}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={k.hill[0]} />
            <Stop offset="1" stopColor={k.hill[1]} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#bySky${uid})`} />
        {clouds.map(([x, y, size], i) => (
          <Path key={i} d={cloudPath(x, y, size)} fill={k.cloud} opacity={k.cloudOpacity} />
        ))}
        <Path d={hillPath(w, h, crest)} fill={`url(#byHill${uid})`} />
        <Path d={foldPath(w, h, crest)} fill={k.fold} opacity={0.55} />
      </Svg>
    </View>
  );
}

/* Live, final, or the day it starts: the few words at the head of the card and the page. */
function StateWords({ v, size }: { v: MetersView; size: number }) {
  const words = v.state === "open" ? "Live" : v.state === "over" ? "Final" : dayOf(v.startsAt);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      {v.state === "open" ? <View style={{ width: size * 0.8, height: size * 0.8, borderRadius: size * 0.4, backgroundColor: isDark() ? INK : GREEN }} /> : null}
      <Text style={mono(size, INK, true)}>{words}</Text>
    </View>
  );
}

/* ---- the card, at the head of the events ------------------------------------ */

export function BackyardRowCard({ past, onPress }: { /* The events tab turned to what is over. */ past: boolean; onPress: () => void }) {
  const v = useMetersEvent();
  const [box, onLayout] = useBox();
  if (!v) return null;
  /* Among what is on and to come until a day after it ends; among the past ones once it is over. */
  if (past ? v.state !== "over" : v.state === "over" && v.endedAt !== null && v.now > v.endedAt + 86_400_000) return null;
  const before = v.state === "before";
  const sub = before ? "Every meter counts" : v.state === "open" && v.rowing.length ? `${people(v.rowers)} · ${v.rowing.length} rowing now` : people(v.rowers);
  const label = before ? `${v.name}. Starts ${dayOf(v.startsAt)}, ${timeOf(v.startsAt)}.` : `${v.name}. ${fmtInt(v.total)} meters. ${people(v.rowers)}.${v.state === "over" ? " Final." : ""}`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onLayout={onLayout} style={({ pressed }) => ({ marginBottom: 12, borderRadius: 16, overflow: "hidden", opacity: pressed ? 0.85 : 1, backgroundColor: pal().sky[1], borderWidth: isDark() ? 1.5 : 0, borderColor: "#F5F5F5" })}>
      {/* The words in the deep of the sky; the figures hang under them, their knots down at the grass; the
          clouds keep to the right, clear of both. */}
      <Scene w={box.w} h={box.h} crest={0.8} clouds={[[box.w - 118, 56, 92], [box.w - 50, 110, 64]]} uid="card" />
      <View style={{ padding: 16, paddingBottom: 20 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.black, fontSize: 24, lineHeight: 28, color: INK, textTransform: "uppercase" }}>{v.name}</Text>
          <View style={{ marginTop: 7, marginLeft: 8 }}>
            <StateWords v={v} size={10} />
          </View>
        </View>
        <Text numberOfLines={1} style={[mono(10, INK, true), { marginTop: 4 }]}>{`${v.rehearsal ? "Rehearsal · " : ""}${sub}`}</Text>
        {before ? (
          <View style={{ height: 84, justifyContent: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: 38, lineHeight: 42, color: INK }}>{timeOf(v.startsAt)}</Text>
          </View>
        ) : (
          <View style={{ height: 84, justifyContent: "flex-end", marginLeft: -4 }}>
            <StringCounter value={v.total} height={66} weight={8} maxWidth={Math.max(120, box.w - 28)} color={pal().string} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

/* ---- the page ---------------------------------------------------------------- */

function Head({ v }: { v: MetersView }) {
  const [box, onLayout] = useBox();
  const before = v.state === "before";
  return (
    <View>
      {/* A pull down shows more sky, not the page's white. */}
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: -600, height: 601, backgroundColor: pal().sky[0] }} />
      <View onLayout={onLayout} style={{ backgroundColor: pal().sky[1], overflow: "hidden", borderBottomWidth: isDark() ? 1.5 : 0, borderColor: "#F5F5F5" }}>
        {/* The clouds ride low, either side, between the figures' knots and the hill: nothing white is
            ever behind a white string or a white word. */}
        <Scene w={box.w} h={box.h} crest={box.h ? (box.h - 54) / box.h : 0.8} clouds={[[-18, box.h - 122, 112], [box.w - 104, box.h - 116, 124]]} uid="head" />
        <View style={{ paddingHorizontal: 20, paddingTop: 14 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <StateWords v={v} size={11} />
            <Text style={mono(11, INK, true)}>{before ? "" : v.rehearsal ? `Rehearsal · ${people(v.rowers)}` : people(v.rowers)}</Text>
          </View>
          <View style={{ height: 168, alignItems: "center", justifyContent: "center" }}>
            {before ? <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 68, color: INK }}>{timeOf(v.startsAt)}</Text> : <StringCounter value={v.total} height={128} maxWidth={Math.max(160, box.w - 32)} color={pal().string} />}
          </View>
          <Text style={[mono(11, INK, true), { textAlign: "center" }]}>{before ? "Every meter counts" : "Meters"}</Text>
          <View style={{ height: 88 }} />
        </View>
      </View>
    </View>
  );
}

const sectionHead = (title: string, right?: string) => (
  <View style={{ marginHorizontal: 20, marginTop: 30, paddingBottom: 9, borderBottomWidth: 1, borderColor: C.ink, flexDirection: "row", alignItems: "center" }}>
    <Text style={{ flex: 1, fontFamily: F.black, fontSize: 17, lineHeight: 18, color: C.ink, textTransform: "uppercase" }}>{title}</Text>
    {right ? <Text style={mono(10, C.gray)}>{right}</Text> : null}
  </View>
);

function Row({ left, num, name, meters, me, dot, live, onPress }: { left: string; num: string; name: string; meters: number; me: boolean; /* ROWING NOW's line: a dot where the place would be. */ dot?: boolean; /* The board's: this rower is rowing now. */ live?: boolean; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole={onPress ? "link" : undefined} accessibilityLabel={`${left ? `Place ${left}, ` : ""}rower ${num}, ${name}, ${fmtInt(meters)} meters`} disabled={!onPress} onPress={onPress} style={{ paddingHorizontal: 20, backgroundColor: me ? C.washMe : "transparent" }}>
      <View style={{ flexDirection: "row", alignItems: "center", columnGap: 10, minHeight: 44, paddingTop: 11, paddingBottom: 10, borderBottomWidth: 1, borderColor: C.line }}>
        {dot ? (
          <View style={{ width: 26, alignItems: "flex-start" }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.good }} />
          </View>
        ) : (
          <Text style={{ width: 26, fontFamily: me ? F.monoBold : F.mono, fontSize: 13, color: me ? C.accent : C.gray, fontVariant: ["tabular-nums"] }}>{left}</Text>
        )}
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>
          <Text style={{ fontFamily: me ? F.monoBold : F.mono, fontSize: 12, color: me ? C.accent : C.gray }}>{num} · </Text>
          {name}
        </Text>
        {live ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.good }} /> : null}
        <Text style={{ fontFamily: F.monoBold, fontSize: 14, color: C.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(meters)}</Text>
      </View>
    </Pressable>
  );
}

export function BackyardRowScreen({ onRower, onRow, onScrollDir }: { onRower: (n: number) => void; /* The app's own + (App.tsx tapPlus): the one way to start a row. */ onRow: () => void; onScrollDir?: (down: boolean) => void }) {
  const dir = useScrollDir(onScrollDir);
  const v = useMetersEvent();
  const [pulling, setPulling] = useState(false);
  const refresh = pulled(() => {
    setPulling(true);
    void metersKick().finally(() => setPulling(false));
  });
  if (!v) return <View style={{ flex: 1, backgroundColor: C.paper }} />;
  const open = v.state === "open";
  const go = (l: MetersLine | MetersNow) => (l.sim ? undefined : () => onRower(l.n));
  return (
    <ScrollView {...dir} contentContainerStyle={{ paddingBottom: 132 }} refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={isDark() ? C.ink : "#FFFFFF"} />}>
      <Head v={v} />

      {open ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Row now" onPress={onRow} style={({ pressed }) => ({ marginHorizontal: 20, marginTop: 20, height: 56, borderRadius: 14, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 18, color: C.onAccent, textTransform: "uppercase", letterSpacing: 0.4 }}>Row now</Text>
        </Pressable>
      ) : null}

      {open ? (
        <>
          {sectionHead("Rowing now", v.rowing.length ? String(v.rowing.length) : undefined)}
          {v.rowing.length ? v.rowing.map((r) => <Row key={`${r.num}${r.name}`} left="" dot num={r.num} name={r.name} meters={r.m} me={r.me} onPress={go(r)} />) : <Text style={[mono(11, C.gray), { paddingHorizontal: 20, paddingVertical: 14 }]}>Nobody yet</Text>}
        </>
      ) : null}

      {v.state === "before" ? null : (
        <>
          {sectionHead("The board", "Meters")}
          {v.board.length ? v.board.map((l) => <Row key={`${l.num}${l.name}`} left={String(l.place)} num={l.num} name={l.name} meters={l.meters} me={l.me} live={l.rowing} onPress={go(l)} />) : <Text style={[mono(11, C.gray), { paddingHorizontal: 20, paddingVertical: 14 }]}>Nobody yet</Text>}
          {v.me ? (
            <View style={{ marginTop: 14 }}>
              <Row left={String(v.me.place)} num={v.me.num} name={v.me.name} meters={v.me.meters} me live={v.me.rowing} onPress={go(v.me)} />
            </View>
          ) : null}
        </>
      )}

      {v.admin ? <Admin v={v} /> : null}
    </ScrollView>
  );
}

/* THE ADMIN'S: the stream overlay's address for OBS, and the end. Ending is asked twice; a rehearsal's
   end ends only the rehearsal (the site checks which one this phone was looking at). */
function Admin({ v }: { v: MetersView }) {
  const [copied, setCopied] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  if (!v.admin) return null;
  const url = `${SITE}${v.admin.overlay}`;
  const act = (end: boolean) => {
    setBusy(true);
    setSaid("");
    metersEnd(end, v.rehearsal)
      .catch((e: unknown) => setSaid(e instanceof Error ? e.message : "That did not save."))
      .finally(() => {
        setBusy(false);
        setSure(false);
      });
  };
  return (
    <View style={{ marginHorizontal: 20, marginTop: 40, paddingTop: 14, borderTopWidth: 1, borderColor: C.line, gap: 12 }}>
      <Text style={mono(10, C.gray)}>{v.rehearsal ? "Admin · rehearsal" : "Admin"}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>Stream overlay</Text>
        <LinkChip label={copied ? "Copied" : "Copy"} mark="" onPress={() => void copyLink(url).then(() => setCopied(true))} />
        <LinkChip label="Open" onPress={() => void Linking.openURL(url).catch(() => null)} />
      </View>
      {v.admin.end ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>{sure ? "End it for everyone?" : "End the event"}</Text>
          {sure ? <LinkChip label="No" mark="" tone="quiet" disabled={busy} onPress={() => setSure(false)} /> : null}
          <LinkChip label={sure ? "Yes, end it" : "End"} mark="" disabled={busy} onPress={() => (sure ? act(true) : setSure(true))} />
        </View>
      ) : null}
      {v.admin.reopen ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>Ended</Text>
          <LinkChip label="Open it again" mark="" disabled={busy} onPress={() => act(false)} />
        </View>
      ) : null}
      {said ? <Text style={mono(10, C.ink, true)}>{said}</Text> : null}
    </View>
  );
}
