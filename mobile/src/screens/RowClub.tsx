import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useLocker } from "../arcade/locker";
import { wear } from "../arcade/skins";
import { buzz } from "../buzz";
import { clubDo, clubRowing, readClub, useClub, useStrokesComing, ROWING_S } from "../club";
import type { Erg } from "../erg/useErg";
import { C, F, fmtInt } from "../theme";
import { Btn, Eyebrow } from "../ui";
import { ClubField, hullFor } from "./ClubField";
import { ClubWater, GO_MS, type SceneBoat, type SceneMode } from "./ClubWater";
import { colW } from "../layout";

/* ROW CLUB'S LOBBY (owner, 2026-11-28: "I should have an option to make a
 * row club lobby and then be able to start row club ... whenever I click
 * start row club, it'll give a 10-second timer or something, and then the
 * row starts").
 *
 * THE LOBBY IS WATER (his second read, the same day: "the row club didn't
 * really work like I had imagined it ... on my screen, there's like a bunch
 * of boats that are swimming around in the water. And then as people join
 * the lobby, it adds a boat in there. And if someone's rowing, they could
 * be like, rowing around, and if you're not rowing, you could be just
 * sitting there. And then when it starts, everyone's boats start doing the
 * 5K"; "I'm able to set a start time when we all start rowing"). The boats
 * are ClubWater.tsx: one a rower, paddling at their pace while their PM5
 * sends strokes (club.ts useClubWarmFeed), sitting while it does not.
 *
 * THE START. The host (an admin) presses START NOW (the ten second count)
 * or sets a start time today, which every phone counts down to on its own
 * clock. In the last twelve seconds the boats line up in lanes, the count
 * is on the water, at ROW they surge off, and a phone in the club opens
 * its row, whose first page is the club's field (ClubField.tsx).
 *
 * EVERYONE THEIR OWN PIECE (his third read, the same day: "let users finish
 * at their own pace ... either they're going to be on the just row setting
 * or they're going to set their own distance ... Everyone's going to be
 * doing their own thing, and that's okay. They'll just, their boat will
 * stop rowing whenever they're done"). The lobby has no distance: each
 * rower rows what their PM5 is set to, a just row, a distance or a time.
 * After the start the water here, and the first page of the row, is the
 * field: a lane a rower, each boat as far along as their own meters, the
 * water scrolling with them, and a boat whose piece is done stopped and
 * marked FINISHED. PRETEND ROWERS, the host's switch, paddle on and off in
 * the lobby and then row a 2K, a just row and a 5K, so it can be tried
 * alone. In development, an admin hosts, as in the first cut. */

/* The line-up starts this long before the start: the boats are in their
 * lanes as the ten second count begins. */
const LINEUP_S = 12;

/* The lobby's three pretend rowers (row100k/club.ts PRETEND), paddling on
 * and off while it waits. */
const PRETEND = [
  { key: "pretend-p1", name: "Pretend Rower A", pace: 112, spm: 26, hull: "hull-red" },
  { key: "pretend-p2", name: "Pretend Rower B", pace: 118, spm: 24, hull: "hull-yellow" },
  { key: "pretend-p3", name: "Pretend Rower C", pace: 125, spm: 22, hull: "hull-green" },
];

/* This phone's clock, every `ms`. */
function useNow(ms: number): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const clock = (s: number) => {
  const v = Math.max(0, Math.floor(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}` : `${m}:${String(v % 60).padStart(2, "0")}`;
};
/* A clock time on this phone, "7:05 PM". */
const timeOfDay = (ms: number) => {
  const d = new Date(ms);
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const STEP_MIN = 5;
/* The first five-minute mark at least two minutes out. */
const nextMark = (now: number) => {
  const d = new Date(now + 2 * 60_000);
  d.setSeconds(0, 0);
  d.setMinutes(Math.ceil(d.getMinutes() / STEP_MIN) * STEP_MIN);
  return d.getTime();
};
const endOfToday = (now: number) => {
  const d = new Date(now);
  d.setHours(23, 59, 0, 0);
  return d.getTime();
};

export function RowClubScreen({ erg, onRow }: { erg: Erg; onRow: () => void }) {
  const c = useClub();
  const l = c.lobby;
  const [pretend, setPretend] = useState(false);
  const [busy, setBusy] = useState(false);
  const win = useWindowDimensions();
  const locker = useLocker();
  const now = useNow(c.startAt !== null ? 200 : 1000);
  const since = c.startAt === null ? null : (now - c.startAt) / 1000;
  const [at, setAt] = useState(() => nextMark(Date.now()));
  useEffect(() => {
    readClub();
  }, []);
  const go = async (action: Parameters<typeof clubDo>[0], extra?: Record<string, unknown>) => {
    if (busy) return;
    setBusy(true);
    buzz.tap();
    await clubDo(action, extra);
    setBusy(false);
  };

  /* This phone's own boat is its monitor, this second; everyone else's is
   * what their phone last said. */
  const mine = useStrokesComing(erg);
  const myPaint = useMemo(() => wear(locker.equipped), [locker.equipped]);
  const boats: SceneBoat[] = !l
    ? []
    : [
        ...l.members.map((m, i) => {
          const key = m.key ?? `${m.numStr}.${m.name}.${i}`;
          const w = m.warm;
          const theirs = !!w && w.rowing && w.age < ROWING_S + 3 && w.pace > 0;
          return {
            key,
            name: m.name,
            numStr: m.numStr,
            me: m.me,
            rowing: m.me ? mine && erg.live.pace > 0 : theirs,
            pace: m.me ? erg.live.pace : (w?.pace ?? 0),
            spm: m.me ? erg.live.spm : (w?.spm ?? 0),
            paint: m.me ? myPaint : wear({ hull: hullFor(key) }),
          };
        }),
        ...(l.pretend
          ? PRETEND.map((p, i) => ({
              key: p.key,
              name: p.name,
              numStr: "",
              me: false,
              pretend: true,
              /* On and off, each to its own beat, so both can be seen. */
              rowing: Math.sin(now / 1000 / 9 + i * 2.1) > -0.25,
              pace: p.pace,
              spm: p.spm,
              paint: wear({ hull: p.hull }),
            }))
          : []),
      ];

  /* Which of the three moves, and when it began on this phone. A move this
   * screen did not see begin starts as it is seen. */
  const mode: SceneMode = since === null || since < -LINEUP_S ? "lobby" : since < 0 ? "lineup" : "go";
  const moved = useRef<{ mode: SceneMode; at: number; id: string }>({ mode: "lobby", at: 0, id: "" });
  if (moved.current.mode !== mode || moved.current.id !== (l?.id ?? "")) {
    const startAt = c.startAt ?? now;
    moved.current = { mode, id: l?.id ?? "", at: mode === "lineup" ? Math.max(startAt - LINEUP_S * 1000, Date.now()) : mode === "go" ? Math.max(startAt, Date.now() - 200) : Date.now() };
  }
  /* A row long under way when the screen opened. */
  const late = mode === "go" && since !== null && since > 4;
  /* Once the boats have surged off, the water is the field: everyone on
   * their own piece (ClubField.tsx), for the host watching as for a rower
   * who comes back to the lobby. */
  const fieldOn = mode === "go" && (late || Date.now() - moved.current.at > GO_MS + 300);
  const sawGo = mode === "go" && Date.now() - moved.current.at < 4000 && !late;
  const left = since === null ? null : -since;
  const big = left !== null && left <= 10 && left > 0 ? String(Math.ceil(left)) : left !== null && left <= 0 && left > -1.4 ? "ROW" : null;

  /* AT ROW, A PHONE IN THE CLUB OPENS ITS ROW: once a lobby, once its boats
   * have surged off. */
  const opened = useRef("");
  useEffect(() => {
    if (!l || !l.joined || mode !== "go" || !sawGo || opened.current === l.id) return;
    const wait = Math.max(0, moved.current.at + GO_MS - Date.now());
    const timer = setTimeout(() => {
      opened.current = l.id;
      onRow();
    }, wait);
    return () => clearTimeout(timer);
  }, [l?.id, l?.joined, mode, sawGo]);

  const big1 = { fontFamily: F.black, color: C.ink } as const;
  const mono = { fontFamily: F.monoBold, letterSpacing: 1.4, color: C.gray } as const;
  const sceneH = Math.round(Math.min(Math.max(boats.length * 58 + 40, 300), 520));
  const fieldH = Math.round(Math.min(Math.max(boats.length * 66 + 60, 300), 580));
  const limit = endOfToday(now);
  const canAt = at > now + 15_000 && at <= limit;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={{ padding: 18, paddingBottom: 12, gap: 4 }}>
        <Eyebrow>Row Club</Eyebrow>
        <Text style={[big1, { fontSize: 34, lineHeight: 38 }]}>{l ? l.title : "ROW CLUB"}</Text>
        {l ? (
          <Text style={[mono, { fontSize: 13 }]}>
            {l.meters > 0 ? `${fmtInt(l.meters)} M` : "YOUR OWN PIECE"} · {l.members.length} {l.members.length === 1 ? "ROWER" : "ROWERS"}
            {l.pretend ? " · PRETEND ROWERS ON" : ""}
          </Text>
        ) : null}
      </View>

      {c.error ? <Text style={{ fontFamily: F.bold, color: C.accent, paddingHorizontal: 18 }}>{c.error}</Text> : null}

      {!l ? (
        <View style={{ paddingHorizontal: 18 }}>
          {c.canHost ? (
            <View style={{ gap: 12 }}>
              <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.ink }}>Open a lobby. Everyone who joins gets a boat on the water; start the row for all of them at once, now or at a time you set. Each rower rows their own piece: a just row, a distance or a time.</Text>
              <Pressable accessibilityRole="switch" accessibilityState={{ checked: pretend }} onPress={() => setPretend((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 }}>
                <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: C.ink, backgroundColor: pretend ? C.ink : "transparent" }} />
                <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink, flex: 1 }}>Pretend rowers (three boats that paddle in the lobby, then row a 2K, a just row and a 5K, to try it alone)</Text>
              </Pressable>
              <Btn label={busy ? "OPENING…" : "OPEN A LOBBY"} disabled={busy} onPress={() => go("open", { pretend })} />
            </View>
          ) : (
            <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.gray }}>{c.read ? "No Row Club right now. When one opens, the plus at the top lights up." : "Looking…"}</Text>
          )}
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {fieldOn ? (
            l.joined ? (
              <ClubField erg={erg} width={colW(win.width)} height={fieldH} />
            ) : (
              <View style={{ height: 120, alignItems: "center", justifyContent: "center", backgroundColor: C.line }}>
                <Text style={[big1, { fontSize: 22, color: C.good }]}>THE ROW IS ON · {clock(since ?? 0)}</Text>
              </View>
            )
          ) : (
            <ClubWater boats={boats} width={colW(win.width)} height={sceneH} mode={mode} modeAt={moved.current.at} meters={l.meters} big={big} />
          )}

          <View style={{ paddingHorizontal: 18, gap: 14 }}>
            {since === null ? (
              <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.ink }}>
                Connect your PM5 and row easy to paddle your boat around. At the start, row whatever you like: just row, your own distance or a time. Your boat stops when you are done. {c.canHost ? "When everyone is in, start it now or set a time." : "The host starts it for everyone."}
              </Text>
            ) : since < 0 ? (
              <View style={{ gap: 2 }}>
                <Text style={[big1, { fontSize: 22, color: C.accent }]}>STARTS AT {timeOfDay(c.startAt ?? now)}</Text>
                <Text style={[mono, { fontSize: 13 }]}>IN {clock(-since + 0.999)} · ROW YOUR OWN PIECE</Text>
              </View>
            ) : (
              <Text style={[big1, { fontSize: 22, color: C.good }]}>LIVE · {clock(since)}</Text>
            )}

            {!l.joined ? <Btn label={busy ? "JOINING…" : "JOIN ROW CLUB"} disabled={busy} onPress={() => go("join")} /> : null}
            {l.joined ? <Btn label={since !== null && since >= 0 ? "GO TO YOUR ROW" : erg.phase === "live" ? "YOUR PM5" : "CONNECT YOUR PM5"} quiet={since === null || since < 0} onPress={onRow} /> : null}

            {c.canHost && since === null ? (
              <View style={{ gap: 10 }}>
                <Btn label={busy ? "STARTING…" : "START NOW"} disabled={busy} onPress={() => go("start")} />
                <Eyebrow>Or set a start time</Eyebrow>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Five minutes earlier" onPress={() => setAt((v) => Math.max(nextMark(Date.now()), v - STEP_MIN * 60_000))} hitSlop={8} style={{ width: 44, height: 44, borderRadius: 10, borderWidth: 2, borderColor: C.ink, alignItems: "center", justifyContent: "center" }}>
                    <Text style={[big1, { fontSize: 22, lineHeight: 26 }]}>−</Text>
                  </Pressable>
                  <Text style={[big1, { fontSize: 28, lineHeight: 34, minWidth: 140, textAlign: "center" }]}>{timeOfDay(at)}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Five minutes later" onPress={() => setAt((v) => Math.min(limit, v + STEP_MIN * 60_000))} hitSlop={8} style={{ width: 44, height: 44, borderRadius: 10, borderWidth: 2, borderColor: C.ink, alignItems: "center", justifyContent: "center" }}>
                    <Text style={[big1, { fontSize: 22, lineHeight: 26 }]}>+</Text>
                  </Pressable>
                </View>
                <Btn quiet label={canAt ? `START AT ${timeOfDay(at)}` : "PICK A LATER TIME"} disabled={busy || !canAt} onPress={() => go("start", { inS: (at - Date.now()) / 1000 })} />
              </View>
            ) : null}
            {c.canHost && since !== null && since < -LINEUP_S ? <Btn quiet label="TAKE THE START BACK" disabled={busy} onPress={() => go("unstart")} /> : null}

            {c.canHost ? (
              <View style={{ gap: 10, marginTop: 6 }}>
                <Btn quiet label={l.pretend ? "TURN PRETEND ROWERS OFF" : "TURN PRETEND ROWERS ON"} disabled={busy} onPress={() => go("pretend", { on: !l.pretend })} />
                <Btn quiet label="END ROW CLUB" disabled={busy} onPress={() => go("end")} />
              </View>
            ) : null}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

/* THE COUNT, OVER EVERYTHING (the spec: "it'll give a 10-second timer or
 * something, and then the row starts"), on every phone in the club,
 * whatever it is showing: the last ten seconds, ROW at the start, gone a
 * second and a half after. A knock each second, a longer one at ROW.
 * `hidden` while the lobby is in front, where the count is on the water
 * (ClubWater): the knocks still come. */
export function ClubCountdown({ hidden = false }: { hidden?: boolean }) {
  const c = useClub();
  const on = clubRowing(c);
  const now = useNow(on ? 200 : 60_000);
  const left = on && c.startAt !== null ? (c.startAt - now) / 1000 : null;
  const shown = left !== null && left <= c.countdown + 0.5 && left > -1.5;
  const n = left === null ? 0 : Math.ceil(left);
  useEffect(() => {
    if (!shown) return;
    if (n > 0) buzz.tick();
    else if (n === 0) buzz.done();
  }, [shown, n]);
  if (!shown || hidden) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.55)" }}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 14, letterSpacing: 2, color: "#FFFFFF" }}>ROW CLUB{c.lobby && c.lobby.meters > 0 ? ` · ${fmtInt(c.lobby.meters)} M` : " · YOUR OWN PIECE"}</Text>
      <Text style={{ fontFamily: F.black, fontSize: n > 0 ? 160 : 120, lineHeight: n > 0 ? 180 : 140, color: n > 0 ? "#FFFFFF" : C.good }}>{n > 0 ? n : "ROW"}</Text>
    </View>
  );
}
