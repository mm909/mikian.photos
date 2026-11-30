import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { mono } from "../site";
import { C, F } from "../theme";
import { FLOORS, SHEETS, SHEET_H, SHEET_W, SPRITES } from "./atlas";
import { ActIcon, actCol } from "./Crawler";
import { diveCfg } from "./difficulty";
import { createCrawler } from "./game";
import { HUD, LOOKS, LOOK_IDS, LOOK_NAME, lookFor, rgba, type Look, type LookPick } from "./palette";
import { ACTS_BY_FLOOR, SKILL_NAME, ZONES, type Act } from "./tune";
import { LOOK_KEY } from "./useCrawler";

/* THE GAME TAB'S CRAWLER (owner, 2026-11-29: "since we've changed how this game looks, we should
 * change what the game tab looks like on my user"). The boat, its coins and its locker were the
 * old arcade's; the tab now shows the Row Crawler as it is: the hero standing in the first room of
 * the look picked, the looks to pick from (each a window onto its own floor, the same pick the
 * game keeps), and what a pull does, floor by floor. */

const NAME: Record<Act, string> = { none: "Nothing", star: SKILL_NAME.star, ward: SKILL_NAME.ward };

/* Where the hero stands on floor 1, in world pixels: the first room the game builds. */
function useStart(): { x: number; y: number } {
  return useMemo(() => {
    const c = createCrawler(diveCfg({}), 1);
    return { x: c.G.hero.x, y: c.G.hero.y };
  }, []);
}

/* A window `w` by `h` points onto floor 1 of `look`, centred on (x, y), `s` points a world pixel;
 * the hero stands in it when `hero`. */
function Window({ look, w, h, s, x, y, hero }: { look: Look; w: number; h: number; s: number; x: number; y: number; hero?: boolean }) {
  const cx = x - w / s / 2,
    cy = y - h / s / 2;
  const chunks = (FLOORS[look][0] ?? []).filter((ch) => !(ch.x + ch.w < cx || ch.y + ch.h < cy || ch.x > cx + w / s || ch.y > cy + h / s));
  const r = SPRITES["h|d|idle|0|0"];
  return (
    <View style={{ width: w, height: h, overflow: "hidden", backgroundColor: rgba(LOOKS[look].fog, 1) }}>
      {chunks.map((ch) => (
        <Image key={`${ch.x}-${ch.y}`} source={ch.src} fadeDuration={0} style={{ position: "absolute", left: Math.round((ch.x - cx) * s), top: Math.round((ch.y - cy) * s), width: ch.w * s, height: ch.h * s }} />
      ))}
      {hero && r ? (
        <View style={{ position: "absolute", left: Math.round((x - r[2] / 2 - cx) * s), top: Math.round((y - r[3] + 1 - cy) * s), width: r[2] * s, height: r[3] * s, overflow: "hidden" }}>
          <Image source={SHEETS[look]} fadeDuration={0} style={{ position: "absolute", left: -r[0] * s, top: -r[1] * s, width: SHEET_W * s, height: SHEET_H * s }} />
        </View>
      ) : null}
    </View>
  );
}

export function CrawlerCard({ width }: { width: number }) {
  const [pick, setPick] = useState<LookPick>("auto");
  useEffect(() => {
    AsyncStorage.getItem(LOOK_KEY)
      .then((v) => {
        if (v && (v === "auto" || (LOOK_IDS as string[]).includes(v))) setPick(v as LookPick);
      })
      .catch(() => null);
  }, []);
  const choose = (l: LookPick) => {
    setPick(l);
    AsyncStorage.setItem(LOOK_KEY, l).catch(() => null);
  };
  const at = useStart();
  const look = lookFor(pick, 0);
  const W = Math.max(200, width);
  const heroH = Math.round(Math.min(220, W * 0.56));
  const sw = Math.floor((W - 8 * (LOOK_IDS.length - 1)) / LOOK_IDS.length);
  const u = HUD[look];
  return (
    <View style={{ marginTop: 16 }}>
      {/* THE HERO in the first room, in the look picked (a look a floor: floor 1's, ink) */}
      <View style={{ borderWidth: 2, borderColor: C.ink, overflow: "hidden" }}>
        <Window look={look} w={W - 4} h={heroH} s={4} x={at.x} y={at.y - 4} hero />
        <View style={{ position: "absolute", left: 10, top: 8 }}>
          <Text style={{ fontFamily: F.black, fontSize: 22, letterSpacing: 1, color: u.title, textShadowColor: u.glow, textShadowRadius: 8 }}>ROW CRAWLER</Text>
          <Text style={{ fontFamily: F.bold, fontSize: 13, color: u.title, opacity: 0.85, textShadowColor: u.glow, textShadowRadius: 8 }}>{ZONES[0].n}</Text>
        </View>
      </View>
      {/* THE LOOKS: a window onto each one's floor; the one held is ringed */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 12 }}>
        <Text style={mono(11, true)}>The look</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="A look a floor" accessibilityState={{ selected: pick === "auto" }} onPress={() => choose("auto")} hitSlop={8}>
          <Text style={mono(11, pick === "auto", pick === "auto" ? C.accent : C.gray)}>{pick === "auto" ? "● A look a floor" : "○ A look a floor"}</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
        {LOOK_IDS.map((l) => {
          const on = pick === l;
          return (
            <Pressable key={l} accessibilityRole="button" accessibilityLabel={`Look: ${LOOK_NAME[l]}`} accessibilityState={{ selected: on }} onPress={() => choose(l)} style={({ pressed }) => ({ width: sw, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ borderWidth: on ? 3 : 1, borderColor: on ? C.accent : C.line, padding: on ? 0 : 2 }}>
                <Window look={l} w={sw - 6} h={sw - 6} s={2} x={at.x + 40} y={at.y + 30} />
              </View>
              <Text numberOfLines={1} style={[mono(9, on, on ? C.ink : C.gray, 0.08), { marginTop: 4 }]}>
                {LOOK_NAME[l]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {/* WHAT A PULL DOES: slower than target nothing, at target a shuriken, 2 s under it the
          shield from floor 2 (tune.ts); the dive's target is the rower's median 5K */}
      <Text style={[mono(11, true), { marginTop: 18 }]}>A pull, a turn</Text>
      {ACTS_BY_FLOOR.map((acts, f) => (
        <View key={f} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
          <Text style={[mono(10, true, C.gray), { width: 64 }]}>{f === 0 ? "Floor 1" : "Floor 2 on"}</Text>
          {acts.map((k) => {
            const col = actCol(k, "ink");
            const fresh = f > 0 && !ACTS_BY_FLOOR[f - 1].includes(k);
            return (
              <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 6, opacity: f > 0 && !fresh ? 0.45 : 1 }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: k === "none" ? C.gray : col, backgroundColor: k === "none" ? "transparent" : col }} />
                <View style={{ width: 22, height: 22 }}>
                  <ActIcon kind={k} u={HUD.ink} col={k === "none" ? C.gray : col} />
                </View>
                <Text style={mono(10, fresh, C.ink, 0.06)}>{NAME[k]}</Text>
              </View>
            );
          })}
        </View>
      ))}
      <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 8 }]}>Target: your median 5K pace · the shield 2 s under it</Text>
    </View>
  );
}

/* The game tab's mark: the shuriken. */
export function GameTabIcon({ color, size }: { color: string; size: number }) {
  const star = "M12 1.5l2.6 7.4 7.9.2-6.3 4.8 2.3 7.6L12 17l-6.5 4.5 2.3-7.6L1.5 9.1l7.9-.2Z";
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={star} stroke={color} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
      <Circle cx={12} cy={12} r={2.2} fill={color} />
    </Svg>
  );
}
