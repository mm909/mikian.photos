import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { raceShort, raceWords, type HasWorkout } from "../erg/raceWorkout";
import { openBackyard, useBackyard, yardNow, yardsNear, type YardLine } from "../live/backyard";
import { openRaceRoom } from "../live/RaceBar";
import { useSession } from "../session";
import { C, F, fmtInt } from "../theme";
import { Avatar } from "../ui";
import { dist } from "./Lobbies";
import { RaceArt } from "./RaceArt";
import { leaderNow, raceLive, raceSoon, raceWhen, rowersOf, useLobbyList, useRaceExtras, type Race, type RaceExtra } from "./RaceCards";

/* RACES AMONG THE PICTURES (owner, 2026-12-17: "showing races in the search ... maybe that takes up 1 slot
 * or 2 slots or all 3, or ... a square of 4 ... or a square of 6"; "if a race is happening, I want there to be
 * an indicator in the story area"). ROW DEV'S.
 *
 * A tile's size is how much is going on in it: on the water first, then soon, then how many are in. The
 * shapes, in slots of the grid: 1; 2 side by side; 3, a full row; 4, two by two; 6, two full rows. Black on
 * the water, the blue before. */

export type Slots = 1 | 2 | 3 | 4 | 6;
export type Happening = { key: string; slots: Slots; live: boolean; race?: Race; yard?: YardLine };

const sizeOf = (r: Race): Slots => {
  const n = r.joined.length;
  if (raceLive(r)) return n >= 4 ? 6 : 4;
  if (raceSoon(r)) return n >= 3 ? 4 : 3;
  const day = r.startsAt - Date.now() < 86_400_000;
  return n >= 6 ? 3 : day || n >= 3 ? 2 : 1;
};
const MOST = 8;

/* What is on and to come, biggest first; nothing, and nothing asked, for anyone outside ROW Dev. */
export function useHappening(): Happening[] {
  const { me } = useSession();
  /* Everyone signed in (owner, 2026-12-17: "can go live"); the backyard rows are still only ROW Dev's (live/backyard.ts). */
  const dev = !!me.me;
  const { list } = useLobbyList(dev);
  const yards = useBackyard().list;
  return useMemo(() => {
    if (!dev) return [];
    const seen = new Set<string>();
    const races = list ? [...list.invites, ...list.mine, ...list.open].filter((r) => r.state !== "done" && !seen.has(r.id) && !!seen.add(r.id)) : [];
    const out: Happening[] = [
      ...yardsNear(yards, 7 * 86_400_000).map((y) => ({ key: `y:${y.id}`, slots: (y.state === "on" ? 6 : 3) as Slots, live: y.state === "on", yard: y })),
      ...races.map((r) => ({ key: `r:${r.id}`, slots: sizeOf(r), live: raceLive(r), race: r })),
    ];
    const at = (h: Happening) => h.race?.startsAt ?? h.yard?.startsAt ?? 0;
    return out.sort((a, b) => Number(b.live) - Number(a.live) || at(a) - at(b)).slice(0, MOST);
  }, [dev, list, yards]);
}

/* THE GRID, WITH THEM IN IT: rows of pictures, and every other row or so a block. `n` pictures stand beside a
   block that leaves slots free; the side it stands on turns about. */
export type GridLine<T> = { key: string; block?: Happening; left?: boolean; tiles: { t: T; i: number }[] };
export function linesOf<T extends { key: string }>(tiles: T[], blocks: Happening[], cols: number): GridLine<T>[] {
  const out: GridLine<T>[] = [];
  let i = 0;
  let b = 0;
  const take = (n: number) => {
    const got = tiles.slice(i, i + n).map((t, k) => ({ t, i: i + k }));
    i += n;
    return got;
  };
  /* A row of pictures, then the first block; two rows between them after that, so it is still a page of people. */
  let wait = 1;
  while (i < tiles.length || b < blocks.length) {
    if (wait <= 0 && b < blocks.length) {
      const h = blocks[b];
      const wide = h.slots === 3 || h.slots === 6 ? cols : Math.min(cols, h.slots === 1 ? 1 : 2);
      const beside = (cols - wide) * (h.slots === 4 ? 2 : 1);
      out.push({ key: h.key, block: h, left: b % 2 === 0, tiles: take(beside) });
      b++;
      wait = 2;
      continue;
    }
    const row = take(cols);
    /* The pictures ran out: the rest of the blocks, one under another. */
    if (!row.length) {
      wait = 0;
      continue;
    }
    out.push({ key: row[0].t.key, tiles: row });
    wait--;
  }
  return out;
}



const RED = "#ff3b30";
const mono = (size: number, color: string) => ({ fontFamily: F.monoBold, fontSize: size, letterSpacing: size * 0.08, color, textTransform: "uppercase" as const });

export function RaceTile({ h, x, w, height }: { h: Happening; x?: RaceExtra; w: number; height: number }): ReactNode {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), h.live ? 1000 : 30_000);
    return () => clearInterval(t);
  }, [h.live]);
  const big = h.slots === 4 || h.slots === 6;
  const r = h.race;
  const y = h.yard;
  const at = y ? yardNow(y, Date.now()) : null;
  const live = y ? at!.state === "on" : raceLive(r!);
  /* White on black on the water; before it, the accent and whatever reads on it (white in the dark look). */
  const INK = live ? "#FFFFFF" : C.onAccent;
  const small = h.slots === 1;
  const piece = y ? dist(y.meters) : h.slots <= 2 ? raceShort(r as HasWorkout) : raceWords(r as HasWorkout);
  const when = y ? (live ? `Yard ${at!.n} of ${y.yards}` : new Date(y.startsAt).toLocaleDateString([], { weekday: "short", hour: "numeric" })) : live ? "Live" : small ? raceWhen(r!).replace(" · ", "\n") : raceWhen(r!);
  const title = y ? (small ? y.title : `Every ${y.everyMin === 60 ? "hour" : `${y.everyMin} min`} · ${y.title}`) : r!.title;
  const n = y ? y.rowers : r!.joined.length;
  const lead = r && live ? leaderNow(x, r.meters) : null;
  const faces = x?.faces ?? [];
  const size = small ? 25 : h.slots === 2 ? 34 : h.slots === 3 ? 38 : h.slots === 4 ? 46 : 60;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${live ? "Live now" : "Race"}: ${piece}, ${title}, ${when}, ${rowersOf(n)}`}
      onPress={() => (y ? openBackyard(y.id) : openRaceRoom(r!))}
      style={({ pressed }) => ({ width: w, height, backgroundColor: live ? "#000000" : C.accent, padding: small ? 9 : 14, justifyContent: "space-between", overflow: "hidden", opacity: pressed ? 0.85 : 1 })}
    >
      {/* Its own picture behind the words (RaceArt.tsx): a race to come only; one on the water has its race. */}
      {live ? null : <RaceArt id={h.key} w={w} h={height} ink={INK} opacity={0.22} />}
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
        <Text numberOfLines={small ? 2 : 1} style={[mono(small ? 9 : 11, INK), { flexShrink: 1 }]}>
          {live ? <Text style={{ color: RED }}>● </Text> : null}
          {when}
        </Text>
        {small || h.slots === 2 ? null : <Text style={[mono(11, INK), { opacity: 0.8 }]}>{rowersOf(n)}</Text>}
      </View>
      <View>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontFamily: F.black, fontSize: size, lineHeight: size * 1.12, color: INK, fontVariant: ["tabular-nums"] }}>{piece}</Text>
        <Text numberOfLines={small ? 2 : 1} style={{ fontFamily: F.bold, fontSize: small ? 12 : 15, lineHeight: small ? 15 : 19, color: INK }}>{title}</Text>
        {h.slots === 2 ? <Text style={[mono(10, INK), { marginTop: 4, opacity: 0.8 }]}>{rowersOf(n)}</Text> : null}
      </View>
      {big ? (
        <View>
          {live && (lead !== null || y) ? (
            <>
              <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: INK, fontVariant: ["tabular-nums"] }}>{y ? `${fmtInt(y.together)} m together` : `${x?.leader?.name ?? ""} · ${fmtInt(lead ?? 0)} m`}</Text>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: "#333333", marginTop: 8, overflow: "hidden" }}>
                <View style={{ width: `${Math.max(2, Math.min(100, y ? (at!.since / (y.everyMin * 60)) * 100 : ((lead ?? 0) / Math.max(1, r!.meters)) * 100))}%`, height: 8, borderRadius: 4, backgroundColor: INK }} />
              </View>
            </>
          ) : null}
          {faces.length ? (
            <View style={{ flexDirection: "row", marginTop: 10 }}>
              {faces.slice(0, h.slots === 6 ? 8 : 4).map((f, i) => (
                <View key={i} style={{ marginLeft: i ? -8 : 0, borderRadius: 18, borderWidth: 2, borderColor: live ? "#000000" : C.accent }}>
                  <Avatar uri={f.avatar} name={f.name} num={f.num || null} size={30} />
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}
/* The leaders and faces of the races among them: every five seconds while one is on the water. */
export const useHappeningExtras = (all: Happening[]) => useRaceExtras(all.flatMap((h) => (h.race ? [h.race.id] : [])), all.some((h) => h.live));
