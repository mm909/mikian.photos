import { Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { api, type Achievement } from "../api";
import { Eye, mono } from "../site";
import { C, F } from "../theme";
import { useLoad } from "../ui";
import { subName } from "./badges";

/* A ROW'S ACHIEVEMENTS, on the row page (owner, 2026-11-29: "I like how on
 * Strava, like you get those achievements whenever you go on a run ...
 * collecting X number of sub 25Ks ... Fastest, obviously"; "start building
 * achievements on every row").
 *
 * What this row earned the day it was rowed, against the rower's own rows
 * before it: a best (gold, silver, bronze, as Strava's), the longest row,
 * one more of a collection ("your 7th 5K under 25:00"), a milestone it
 * made true. Read from GET /api/row100k/app/achievements
 * (lib/rowAchievements.ts). Nothing shows while it reads, when it fails, or
 * when the row earned nothing. */
export function RowAchievements({ num, entry }: { num: number; entry: string }) {
  const path = `/api/row100k/app/achievements?num=${num}&entry=${encodeURIComponent(entry)}`;
  const { data } = useLoad(() => api<{ achievements: Achievement[] }>(path), [path], path);
  const list = data?.achievements ?? [];
  if (!list.length) return null;
  return (
    <View>
      <Eye left="Achievements" right={<Text style={mono(10, true, C.gray, 0.12)}>{list.length}</Text>} style={{ marginTop: 30 }} />
      {list.map((a) => (
        <View key={a.key} accessible accessibilityLabel={`${titleOf(a)}. ${a.line}`} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 9 }}>
          <Trophy a={a} size={40} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>
              {titleOf(a)}
            </Text>
            <Text numberOfLines={2} style={[mono(10, false, C.gray, 0.04), { marginTop: 3 }]}>
              {a.line}
            </Text>
          </View>
          {a.kind === "under" && a.count ? (
            <View style={{ minWidth: 40, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, borderCurve: "continuous", backgroundColor: a.round ? C.ink : C.tint, alignItems: "center" }}>
              <Text style={{ fontFamily: F.black, fontSize: 15, color: a.round ? C.paper : C.ink, fontVariant: ["tabular-nums"] }}>{a.count}</Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/* A collection's short name: "5K under 20:00" is "Sub-20 5K" (badges.tsx). */
const titleOf = (a: Achievement) => (a.kind === "under" ? subName(a.name) : a.name);

/* Gold, silver and bronze for a best, as Strava's; ink for the rest. */
const PODIUM = ["#D4A017", "#A7A9AC", "#B87333"];

/* AN ACHIEVEMENT'S PICTURE: a round plate with a cup for a best, a ruler
 * for the longest row, a stopwatch for a row under a time (owner,
 * 2026-11-30, of the three bars it was: "the icon needs to be something
 * different. Like it's just a boring stack of stuff"), a star for a
 * milestone. */
export function Trophy({ a, size }: { a: Achievement; size: number }) {
  const plate = a.kind === "best" ? PODIUM[(a.rank ?? 1) - 1] ?? C.ink : C.ink;
  const fg = C.paper;
  const g = { stroke: fg, strokeWidth: 2.2, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Circle cx={24} cy={24} r={23} fill={plate} />
      {a.kind === "best" ? (
        <>
          <Path d="M16 13 H32 V20 C32 25 28.5 28 24 28 C19.5 28 16 25 16 20 Z" {...g} />
          <Path d="M16 16 H12.5 C12.5 20 14 22 16.5 22.5 M32 16 H35.5 C35.5 20 34 22 31.5 22.5" {...g} />
          <Path d="M24 28 V33 M18.5 35.5 H29.5" {...g} />
        </>
      ) : a.kind === "longest" ? (
        <>
          <Path d="M11 30 L30 11 L37 18 L18 37 Z" {...g} />
          <Path d="M17 24 L20 27 M21 20 L23 22 M25 16 L28 19" {...g} />
        </>
      ) : a.kind === "under" ? (
        <>
          <Circle cx={24} cy={26.5} r={10} {...g} />
          <Path d="M20.5 11.5 H27.5 M24 11.5 V16.5 M32.6 17.4 L34.6 15.4" {...g} />
          <Path d="M24 26.5 L28 21.5" {...g} />
        </>
      ) : (
        <Path d="M24 11 L27.6 19.2 L36.4 19.9 L29.7 25.7 L31.8 34.4 L24 29.7 L16.2 34.4 L18.3 25.7 L11.6 19.9 L20.4 19.2 Z" {...g} />
      )}
    </Svg>
  );
}
