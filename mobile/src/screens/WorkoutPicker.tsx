import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { C, F } from "../theme";
import { Btn } from "../ui";
import { LIMITS } from "../pm5/csafe";
import { DEFAULT_LASTS, clockWords, loadLasts, parseClock, type Lasts, type Workout } from "../erg/workout";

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
        <View style={{ flexDirection: "row", borderWidth: 1, borderColor: C.line, overflow: "hidden" }}>
          {kinds.map((x, i) => {
            const on = x.k === kind;
            return (
              <Pressable key={x.k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setKind(x.k)} style={{ flex: 1, height: 52, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.ink : "transparent", borderLeftWidth: i ? 1 : 0, borderColor: C.line }}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.2, color: on ? C.paper : C.ink, textTransform: "uppercase" }}>{x.label}</Text>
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
              custom={{ label: "Meters", value: String(m), clock: false, set: (t) => setMeters(Number(t.replace(/\D/g, "")) || 0) }}
            />
          </>
        ) : null}
        {kind === "time" ? (
          <>
            <Big text={clockWords(s)} />
            <Picks
              picks={[20 * 60, 30 * 60, 3600].map((x) => ({ label: clockWords(x), on: s === x, go: () => setSeconds(x) }))}
              custom={{ label: "Time", value: clockWords(s), clock: true, set: (t) => setSeconds(parseClock(t) ?? 0) }}
            />
          </>
        ) : null}
        {kind === "intervals" ? (
          <>
            <Big text={`${v.unit === "distance" ? `${v.work.toLocaleString("en-US")} m` : clockWords(v.work)} / ${clockWords(v.rest)}${v.count ? ` × ${v.count}` : ""}`} />
            <View style={{ flexDirection: "row", gap: 6, marginTop: 12 }}>
              {[
                { label: "30/30 ×8", to: { unit: "time" as const, work: 30, rest: 30, count: 8 } },
                { label: "60/60 ×10", to: { unit: "time" as const, work: 60, rest: 60, count: 10 } },
                { label: "500m ×6", to: { unit: "distance" as const, work: 500, rest: 60, count: 6 } },
              ].map((p) => (
                <Chip key={p.label} label={p.label} on={v.unit === p.to.unit && v.work === p.to.work && v.rest === p.to.rest && v.count === p.to.count} onPress={() => setIv(p.to)} />
              ))}
            </View>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>
              <Chip label="Time" on={v.unit === "time"} onPress={() => setIv({ ...v, unit: "time", work: v.unit === "time" ? v.work : 60 })} />
              <Chip label="Meters" on={v.unit === "distance"} onPress={() => setIv({ ...v, unit: "distance", work: v.unit === "distance" ? v.work : 500 })} />
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              <Field label="On" value={v.unit === "time" ? clockWords(v.work) : String(v.work)} clock={v.unit === "time"} set={(t) => setIv({ ...v, work: (v.unit === "time" ? parseClock(t) : Number(t.replace(/\D/g, ""))) ?? 0 })} />
              <Field label="Off" value={clockWords(v.rest)} clock set={(t) => setIv({ ...v, rest: Math.min(LIMITS.maxRestS, parseClock(t) ?? 0) })} />
              <Field label="Rounds" value={v.count ? String(v.count) : ""} placeholder="Open" set={(t) => setIv({ ...v, count: Math.min(LIMITS.maxIntervals, Number(t.replace(/\D/g, "")) || 0) })} />
            </View>
          </>
        ) : null}
      </View>

      <Btn label={busy ? "Setting your PM5" : cta} disabled={!ok || busy} onPress={() => onGo(w)} style={{ marginTop: 18 }} />
      {said ? <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.gray, marginTop: 8, textAlign: "center" }}>{said}</Text> : null}
    </View>
  );
}

/* One line at any width: the longer the words, the smaller (the web does not shrink text to fit). */
function Big({ text }: { text: string }) {
  const size = text.length > 13 ? 32 : text.length > 9 ? 40 : 48;
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: size, lineHeight: size + 6, color: C.ink, fontVariant: ["tabular-nums"] }}>
      {text}
    </Text>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ flex: 1, height: BOX_H, borderWidth: 1, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : "transparent", alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.monoBold, fontSize: 14, color: on ? C.paper : C.ink }}>{label}</Text>
    </Pressable>
  );
}

/* EVERY BOX THE SAME SIZE (owner, 2026-12-15: "The custom meters box and the 2K/5K/10K chips are different
   sizes → same size"), and big enough for a thumb. */
const BOX_H = 52;

/* TIME ON THE NUMBER PAD (owner, 2026-12-15: "meters uses the number pad, TIME uses the text keyboard →
   fix"): digits only, put in their places from the right as they are typed, as the log form takes a
   time ("2000" is 20:00, "130" is 1:30, "45" is 45 s). */
const digitsClock = (d: string): string => (d.length <= 2 ? d : d.length <= 4 ? `${d.slice(0, -2)}:${d.slice(-2)}` : `${d.slice(0, -4)}:${d.slice(-4, -2)}:${d.slice(-2)}`);
const clockOfDigits = (d: string): string => (d.length <= 2 ? `0:${d.padStart(2, "0")}` : digitsClock(d));

/* A box that keeps what is typed until it is left, then takes it. `clock`: a time, on the number pad. */
function Field({ label, value, placeholder, clock, bare, on, set }: { label: string; value: string; placeholder?: string; clock?: boolean; /* No label over it: the box sits in a row of picks, their size. */ bare?: boolean; on?: boolean; set: (t: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  const take = () => {
    if (text !== null && !(clock && !text.replace(/\D/g, ""))) set(clock ? clockOfDigits(text.replace(/\D/g, "")) : text);
    setText(null);
  };
  const shown = text === null ? value : clock ? digitsClock(text.replace(/\D/g, "")) : text;
  return (
    <View style={{ flex: 1 }}>
      {bare ? null : <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1.2, color: C.gray, textTransform: "uppercase", marginBottom: 4 }}>{label}</Text>}
      <TextInput
        accessibilityLabel={label}
        value={shown}
        placeholder={placeholder}
        placeholderTextColor={C.gray}
        keyboardType="number-pad"
        inputMode="numeric"
        returnKeyType="done"
        selectTextOnFocus
        onChangeText={(t) => setText(clock ? t.replace(/\D/g, "").slice(-6) : t)}
        onEndEditing={take}
        onBlur={take}
        style={{ height: BOX_H, borderWidth: 1, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : "transparent", paddingHorizontal: 8, fontFamily: F.bold, fontSize: 17, color: on ? C.paper : C.ink, fontVariant: ["tabular-nums"], textAlign: bare ? "center" : "left" }}
      />
    </View>
  );
}

function Picks({ picks, custom }: { picks: { label: string; on: boolean; go: () => void }[]; custom: { label: string; value: string; clock: boolean; set: (t: string) => void } }) {
  /* The box is the fourth pick: empty while a pick is on, the number in it (on) when it is another. */
  const other = !picks.some((p) => p.on);
  return (
    <View style={{ flexDirection: "row", gap: 6, marginTop: 12 }}>
      {picks.map((p) => (
        <Chip key={p.label} label={p.label} on={p.on} onPress={p.go} />
      ))}
      <Field bare label={custom.label} placeholder="Other" value={other ? custom.value : ""} on={other} clock={custom.clock} set={custom.set} />
    </View>
  );
}
