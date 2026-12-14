import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { C, F } from "../theme";
import { LIMITS } from "../pm5/csafe";
import { DEFAULT_LASTS, clockWords, loadLasts, parseClock, workoutWords, type Lasts, type Workout } from "../erg/workout";

/* WHAT ARE YOU ROWING (owner, 2026-12-14: "when we say just row, let's give them the option of like
 * free row, which is just row ... Or we can do 5K, 10K, 1 hour, 30 minutes. Set time ... set
 * distance, and then custom time, custom distance ... preset on whatever you put it at last time
 * ... 20 minutes ... 5K or whatever they put it on last time ... what if I wanted to row for 15
 * minutes and 30 seconds? ... 30 on, 30 off"). Four kinds across the top; under each, the last one
 * picked (or 5,000 m, 20:00, 30 s on / 30 s off × 8), three quick picks and a box for anything
 * else. The button sends it to the PM5 (erg/workout.ts sendWorkout). Short: no line telling a
 * rower what a distance is.
 *
 * `only`: the kinds offered (the race director's Set all offers distance alone). */

type Kind = Workout["kind"];
const KINDS: { k: Kind; label: string }[] = [
  { k: "free", label: "Free" },
  { k: "distance", label: "Distance" },
  { k: "time", label: "Time" },
  { k: "intervals", label: "Intervals" },
];

export function WorkoutPicker({ only, start, cta, busy, said, onGo }: { only?: Kind[]; start?: Partial<Lasts>; cta: string; busy?: boolean; said?: string; onGo: (w: Workout) => void }) {
  const [lasts, setLasts] = useState<Lasts>({ ...DEFAULT_LASTS, ...start });
  const kinds = KINDS.filter((x) => !only || only.includes(x.k));
  const [kind, setKind] = useState<Kind>(only?.[0] ?? start?.kind ?? "free");
  useEffect(() => {
    let alive = true;
    void loadLasts().then((l) => {
      if (!alive) return;
      setLasts({ ...l, ...start });
      if (!only) setKind(start?.kind ?? l.kind);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [meters, setMeters] = useState<number | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [iv, setIv] = useState<Lasts["intervals"] | null>(null);
  const m = meters ?? lasts.distance;
  const s = seconds ?? lasts.time;
  const v = iv ?? lasts.intervals;
  const w: Workout = kind === "free" ? { kind } : kind === "distance" ? { kind, meters: m } : kind === "time" ? { kind, seconds: s } : { kind, ...v };
  const ok = kind === "free" || (kind === "distance" ? m >= LIMITS.minM && m <= LIMITS.maxM : kind === "time" ? s >= LIMITS.minS && s <= LIMITS.maxS : v.work > 0 && v.count >= 0 && v.count <= LIMITS.maxIntervals);

  return (
    <View>
      {kinds.length > 1 ? (
        <View style={{ flexDirection: "row", borderWidth: 1, borderColor: C.line, borderRadius: 12, overflow: "hidden" }}>
          {kinds.map((x, i) => {
            const on = x.k === kind;
            return (
              <Pressable key={x.k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setKind(x.k)} style={{ flex: 1, height: 40, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.ink : "transparent", borderLeftWidth: i ? 1 : 0, borderColor: C.line }}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.2, color: on ? C.paper : C.ink, textTransform: "uppercase" }}>{x.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={{ minHeight: 150, marginTop: 18 }}>
        {kind === "free" ? <Big text="Just row" /> : null}
        {kind === "distance" ? (
          <>
            <Big text={`${m.toLocaleString("en-US")} m`} />
            <Picks
              picks={[2000, 5000, 10000].map((x) => ({ label: `${x / 1000}K`, on: m === x, go: () => setMeters(x) }))}
              custom={{ label: "Meters", value: String(m), keyboard: "number-pad", set: (t) => setMeters(Number(t.replace(/\D/g, "")) || 0) }}
            />
          </>
        ) : null}
        {kind === "time" ? (
          <>
            <Big text={clockWords(s)} />
            <Picks
              picks={[20 * 60, 30 * 60, 3600].map((x) => ({ label: clockWords(x), on: s === x, go: () => setSeconds(x) }))}
              custom={{ label: "m:ss", value: clockWords(s), keyboard: "numbers-and-punctuation", set: (t) => setSeconds(parseClock(t) ?? 0) }}
            />
          </>
        ) : null}
        {kind === "intervals" ? (
          <>
            <Big text={workoutWords(w)} small />
            <View style={{ flexDirection: "row", gap: 6, marginTop: 12 }}>
              {[
                { label: "30/30 × 8", to: { unit: "time" as const, work: 30, rest: 30, count: 8 } },
                { label: "1:00/1:00 × 10", to: { unit: "time" as const, work: 60, rest: 60, count: 10 } },
                { label: "500 m × 6", to: { unit: "distance" as const, work: 500, rest: 60, count: 6 } },
              ].map((p) => (
                <Chip key={p.label} label={p.label} on={v.unit === p.to.unit && v.work === p.to.work && v.rest === p.to.rest && v.count === p.to.count} onPress={() => setIv(p.to)} />
              ))}
            </View>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>
              <Chip label="Time" on={v.unit === "time"} onPress={() => setIv({ ...v, unit: "time", work: v.unit === "time" ? v.work : 60 })} />
              <Chip label="Meters" on={v.unit === "distance"} onPress={() => setIv({ ...v, unit: "distance", work: v.unit === "distance" ? v.work : 500 })} />
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              <Field label="On" value={v.unit === "time" ? clockWords(v.work) : String(v.work)} keyboard={v.unit === "time" ? "numbers-and-punctuation" : "number-pad"} set={(t) => setIv({ ...v, work: (v.unit === "time" ? parseClock(t) : Number(t.replace(/\D/g, ""))) ?? 0 })} />
              <Field label="Off" value={clockWords(v.rest)} keyboard="numbers-and-punctuation" set={(t) => setIv({ ...v, rest: Math.min(LIMITS.maxRestS, parseClock(t) ?? 0) })} />
              <Field label="Rounds" value={v.count ? String(v.count) : ""} placeholder="Open" keyboard="number-pad" set={(t) => setIv({ ...v, count: Math.min(LIMITS.maxIntervals, Number(t.replace(/\D/g, "")) || 0) })} />
            </View>
          </>
        ) : null}
      </View>

      <Pressable accessibilityRole="button" disabled={!ok || busy} onPress={() => onGo(w)} style={({ pressed }) => ({ marginTop: 18, height: 54, borderRadius: 14, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: !ok || busy ? 0.4 : pressed ? 0.8 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 17, letterSpacing: 0.5, color: C.onAccent, textTransform: "uppercase" }}>{busy ? "Setting your PM5" : cta}</Text>
      </Pressable>
      {said ? <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.gray, marginTop: 8, textAlign: "center" }}>{said}</Text> : null}
    </View>
  );
}

function Big({ text, small }: { text: string; small?: boolean }) {
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: small ? 30 : 48, lineHeight: small ? 36 : 54, color: C.ink, fontVariant: ["tabular-nums"] }}>
      {text}
    </Text>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ flex: 1, height: 38, borderRadius: 10, borderWidth: 1, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : "transparent", alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.monoBold, fontSize: 12, color: on ? C.paper : C.ink }}>{label}</Text>
    </Pressable>
  );
}

type Kb = "number-pad" | "numbers-and-punctuation";
/* A box that keeps what is typed until it is left, then takes it. */
function Field({ label, value, placeholder, keyboard, set }: { label: string; value: string; placeholder?: string; keyboard: Kb; set: (t: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1.2, color: C.gray, textTransform: "uppercase", marginBottom: 4 }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={text ?? value}
        placeholder={placeholder}
        placeholderTextColor={C.gray}
        keyboardType={keyboard}
        returnKeyType="done"
        selectTextOnFocus
        onChangeText={setText}
        onEndEditing={() => {
          if (text !== null) set(text);
          setText(null);
        }}
        onBlur={() => {
          if (text !== null) set(text);
          setText(null);
        }}
        style={{ height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, fontFamily: F.bold, fontSize: 17, color: C.ink, fontVariant: ["tabular-nums"] }}
      />
    </View>
  );
}

function Picks({ picks, custom }: { picks: { label: string; on: boolean; go: () => void }[]; custom: { label: string; value: string; keyboard: Kb; set: (t: string) => void } }) {
  return (
    <View style={{ flexDirection: "row", gap: 6, marginTop: 12, alignItems: "flex-end" }}>
      {picks.map((p) => (
        <Chip key={p.label} label={p.label} on={p.on} onPress={p.go} />
      ))}
      <View style={{ flex: 1.3 }}>
        <Field label={custom.label} value={custom.value} keyboard={custom.keyboard} set={custom.set} />
      </View>
    </View>
  );
}
