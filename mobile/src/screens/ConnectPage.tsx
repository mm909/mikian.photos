import type { ReactNode } from "react";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import type { Erg } from "../erg/useErg";
import { ERG_STEPS, ErgStepArt } from "../ergSteps";
import { useLiveNow } from "../live/watch";
import { Logo } from "../logo";
import { useLogSwipe } from "../logSwipe";
import { MAX_W } from "../layout";
import { useSession } from "../session";
import { C, F, fmtInt, isDark } from "../theme";
import { useRaces } from "./Connected";
import { ErgLight, SlideSheet } from "./TelemetryBadge";

/* THE CONNECT PAGE: the plus, before a PM5 is connected (owner, 2026-12-16: "I think it's time to
 * retire this connect to your erg screen ... put that connect your erg in an info, like a Q&A box up
 * on the top right hand corner. And instead we focus this screen on the two choices: are you logging by
 * hand or are you connecting to your rower?"; "The goal of this screen is saying, yo, you have meters
 * to log. Are you going to be literally rowing, so you need to connect your rower? Or are you going to
 * be logging it by hand?"). Live for every rower; a disconnect lands here.
 *
 *   THE TELEMETRY CARD ("It should definitely be like an ad for telemetry ... how many people are
 *   currently rowing ... maybe something about the next race that's coming up. But what if there's not
 *   a race coming up?"): white on black, the ROW curve and TELEMETRY at its head, ROWING NOW big (every
 *   rower on a PM5 this minute, the feed's ROWING NOW: live/watch.ts useLiveNow), and under it the next
 *   race to join, or, with none, the rower's own meters this month — never a line made up to fill it.
 *   Its ? is how to connect a PM5, the three steps and their pictures, sliding up.
 *
 *   THE TWO CHOICES: CONNECT YOUR ROWER, in the blue (it acts), and LOG BY HAND. While the phone looks,
 *   the first is the list of monitors found (the dummies first, in ROW Dev), Stop at its corner.
 *
 *   RACES BEFORE A PM5 ("connect your erg, and then you can opt into a race"): the next race opens the
 *   races to browse; the only button here is Connect your rower, never Opt in. */
export function ConnectPage({ erg, tally, waiting, onByHand, onLeave, onRaces, below }: { erg: Erg; /* What was rowed on a found monitor (RowScreen useErgTallies). */ tally: (name: string) => string; /* Connected, the monitor's first word not in yet (RowScreen): Connecting, as the press. */ waiting: boolean; onByHand: () => void; /* The swipe and back: out of the log. */ onLeave: () => void; /* The races, to browse (RowScreen's sheet). */ onRaces?: () => void; /* What follows the two choices (rows not logged, the arcade's door). */ below?: ReactNode }) {
  const [help, setHelp] = useState(false);
  const swipe = useLogSwipe(onLeave);
  return (
    <View style={{ flex: 1 }} {...swipe}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 130, width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>
        <StatCard onHelp={() => setHelp(true)} onRaces={onRaces} />
        <ConnectChoice erg={erg} tally={tally} waiting={waiting} />
        {erg.error && erg.phase !== "live" ? <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 20, color: isDark() ? "#FF6B6B" : "#C62828", marginTop: 10 }}>{erg.error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={onByHand}
          disabled={erg.phase === "connecting" || waiting}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 12, minHeight: 72, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1, borderColor: C.line, opacity: erg.phase === "connecting" || waiting ? 0.4 : pressed ? 0.6 : 1 })}
        >
          <Text style={{ flex: 1, fontFamily: F.black, fontSize: 20, color: C.ink }}>Log by hand</Text>
          <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink }}>›</Text>
        </Pressable>
        {below}
      </ScrollView>
      {help ? <HowTo onClose={() => setHelp(false)} /> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- the telemetry card */

function StatCard({ onHelp, onRaces }: { onHelp: () => void; onRaces?: () => void }) {
  const { me } = useSession();
  const now = useLiveNow(true).length;
  const { races, off } = useRaces();
  const next = !off ? races?.[0] : undefined;
  const month = me.month?.label.split(" ")[0] ?? "";
  const mine = me.totals?.monthMeters;
  const K = { ink: "#F5F5F5", gray: "#8C8C8C", line: "#2a2a2a" };
  const lab = { fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.4, color: K.gray, textTransform: "uppercase" as const };
  const mins = next ? Math.max(1, Math.ceil((next.startsAt - Date.now()) / 60_000)) : 0;
  /* "starts in 3 min · 9 rowers", not "in 3 min · 9 in" (owner, 2026-12-16b: "the countdown text reads badly"). */
  const when = !next ? "" : mins <= 60 ? `starts in ${mins} min` : `starts at ${new Date(next.startsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  return (
    <View style={{ borderRadius: 14, backgroundColor: "#000000", padding: 16, borderWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Logo size={24} color="#FFFFFF" />
        <Text style={{ flex: 1, fontFamily: F.monoBold, fontSize: 10.5, letterSpacing: 1.8, color: "#FFFFFF" }}>TELEMETRY</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="How to connect your PM5" onPress={onHelp} hitSlop={10} style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 16, lineHeight: 20, color: "#FFFFFF" }}>?</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12, marginTop: 14 }}>
        <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 68, color: K.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(now)}</Text>
        <View style={{ paddingBottom: 12, flexDirection: "row", alignItems: "center", gap: 4 }}>
          {now > 0 ? <ErgLight lost={false} size={7} /> : null}
          <Text style={[lab, { color: K.ink }]}>Rowing now</Text>
        </View>
      </View>
      {next ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Next race, ${fmtInt(next.meters)} meters, ${when}. See the races`} disabled={!onRaces} onPress={onRaces} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ flex: 1 }}>
            <Text style={lab}>Next race</Text>
            <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 22, lineHeight: 28, color: K.ink, fontVariant: ["tabular-nums"] }}>
              {`${fmtInt(next.meters)} m`}
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.gray }}>{`  ${when}${next.joined.length ? ` · ${next.joined.length} ${next.joined.length === 1 ? "rower" : "rowers"}` : ""}`}</Text>
            </Text>
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 24, color: K.ink }}>›</Text>
        </Pressable>
      ) : mine !== undefined && month ? (
        <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: K.line }}>
          <Text style={lab}>{`You, ${month}`}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 22, lineHeight: 28, color: K.ink, fontVariant: ["tabular-nums"] }}>
            {`${fmtInt(mine)} m`}
            {me.totals?.monthSessions !== undefined ? <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.gray }}>{`  ${fmtInt(me.totals.monthSessions)} ${me.totals.monthSessions === 1 ? "row" : "rows"}`}</Text> : null}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/* ---------------------------------------------------------------- connect your rower */

function ConnectChoice({ erg, tally, waiting }: { erg: Erg; tally: (name: string) => string; waiting: boolean }) {
  const scanning = erg.phase === "scanning";
  const connecting = erg.phase === "connecting" || waiting;
  if (!scanning && !connecting) {
    return (
      <Pressable accessibilityRole="button" onPress={erg.connect} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 16, marginTop: 16, minHeight: 92, paddingHorizontal: 18, borderRadius: 14, backgroundColor: C.accent, opacity: pressed ? 0.8 : 1 })}>
        <Logo size={44} color={C.onAccent} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: C.onAccent }}>Connect your rower</Text>
          <Text style={{ fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.4, color: C.onAccent, opacity: 0.8, marginTop: 4 }}>CONCEPT2 PM5 · TELEMETRY</Text>
        </View>
        <Text style={{ fontFamily: F.black, fontSize: 24, color: C.onAccent }}>›</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ marginTop: 16, borderRadius: 14, borderWidth: 2, borderColor: C.accent, paddingHorizontal: 16, paddingTop: 14, paddingBottom: erg.found.length ? 4 : 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <ActivityIndicator color={C.accent} />
        <Text style={{ flex: 1, fontFamily: F.black, fontSize: 19, color: C.ink }}>{connecting ? "Connecting" : erg.found.length ? "Tap your PM5" : "Looking for your PM5"}</Text>
        {scanning ? (
          <Pressable accessibilityRole="button" onPress={erg.discard} hitSlop={10}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.6, color: C.gray }}>STOP</Text>
          </Pressable>
        ) : null}
      </View>
      {/* WHAT MAKES A PM5 SHOW UP (owner, 2026-11-29): a monitor talks to one app at a time. */}
      {scanning && !erg.found.length ? <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 19, color: C.gray, marginTop: 8 }}>Not showing? Press Connect on the PM5, and close ErgData.</Text> : null}
      {connecting && erg.name ? <Text style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: 1.2, color: C.gray, marginTop: 6 }}>{erg.name.toUpperCase()}</Text> : null}
      {scanning
        ? erg.found.map((d, i) => (
            <Pressable key={d.id} accessibilityRole="button" onPress={() => erg.pick(d)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: i || erg.found.length ? 1 : 0, borderColor: C.line, marginTop: i ? 0 : 12, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontFamily: F.bold, color: C.ink }}>{d.name}</Text>
                {tally(d.name) ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 3 }}>{tally(d.name)}</Text> : null}
              </View>
              <Text style={{ fontFamily: F.black, fontSize: 20, color: C.accent }}>›</Text>
            </Pressable>
          ))
        : null}
    </View>
  );
}

/* ---------------------------------------------------------------- the ? */

/* How to connect a PM5: the three steps and their pictures (ergSteps.tsx), sliding up. */
const STEPS = ERG_STEPS.map((s, i) => (i === 1 ? "Tap Connect your rower, then your PM5." : s));
function HowTo({ onClose }: { onClose: () => void }) {
  return (
    <SlideSheet onClose={onClose}>
      {(close) => (
        <>
          <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.ink, marginBottom: 6 }}>
            Connect your <Text style={{ color: C.accent }}>PM5</Text>
          </Text>
          {STEPS.map((line, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
              <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.accent, width: 22 }}>{i + 1}</Text>
              <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 17, lineHeight: 22, color: C.ink }}>{line}</Text>
              <ErgStepArt step={i as 0 | 1 | 2} height={66} />
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={() => close()} style={({ pressed }) => ({ marginTop: 18, height: 52, borderRadius: 12, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.8, color: C.ink }}>GOT IT</Text>
          </Pressable>
        </>
      )}
    </SlideSheet>
  );
}
