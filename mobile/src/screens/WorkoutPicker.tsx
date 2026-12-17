import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { C, F } from "../theme";
import { Btn } from "../ui";
import { LIMITS } from "../pm5/csafe";
import { DEFAULT_LASTS, clockWords, loadLasts, parseClock, saidTime, type Lasts, type Workout } from "../erg/workout";

/* WHAT ARE YOU ROWING (owner, 2026-12-14: "when we say just row, let's give them the option of like
 * free row, which is just row ... Or we can do 5K, 10K, 1 hour, 30 minutes. Set time ... set
 * distance, and then custom time, custom distance ... preset on whatever you put it at last time
 * ... 20 minutes ... 5K or whatever they put it on last time ... what if I wanted to row for 15
 * minutes and 30 seconds? ... 30 on, 30 off"). Four kinds across the top; under each, the last one
 * picked (or 5,000 m, 20:00, 30 s on / 30 s off × 8), three quick picks and Other. The button sends
 * it to the PM5 (erg/workout.ts sendWorkout).
 *
 * A DESIGN PASS (owner, 2026-12-16b: the picker is "a little programmer-y"): words, not codes. The
 * kinds are a rounded switch in plain type (no capitals in a typewriter face); the picks are tiles
 * that say a workout as a rower says it ("20 min", "1 hr", "8 × 30 s" over "30 s rest", not "20:00"
 * or "30/30 ×8"); Other opens its own box under the tiles; intervals are three lines, Work, Rest and
 * Rounds, each a − and a + round the number (the number can still be typed), Work in time or meters.
 *
 * `only`: the kinds offered (the race director's Set all offers distance alone). `onChange`: the
 * workout as it stands, for the screen holding it (the log screen reads the PM5 back against it).
 * `note`: drawn over the button (the PM5's read-back). `second`: a quiet button under it. */

type Kind = Workout["kind"];
const KINDS: { k: Kind; label: string }[] = [
  { k: "free", label: "Free" },
  { k: "distance", label: "Distance" },
  { k: "time", label: "Time" },
  { k: "intervals", label: "Intervals" },
];

/* A time as it is said (erg/workout.ts saidTime). */
export { saidTime };
const saidWork = (unit: "time" | "distance", v: number) => (unit === "distance" ? `${Math.round(v).toLocaleString("en-US")} m` : saidTime(v));

export function WorkoutPicker({ only, start, cta, busy, said, onGo, onChange, note, second }: { only?: Kind[]; start?: Partial<Lasts>; cta: string; busy?: boolean; said?: string; onGo: (w: Workout) => void; onChange?: (w: Workout) => void; note?: ReactNode; second?: { label: string; onPress: () => void } }) {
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
  /* The holder hears of each change, once per workout. */
  const key = JSON.stringify(w);
  const told = useRef("");
  useEffect(() => {
    if (!onChange || told.current === key) return;
    told.current = key;
    onChange(w);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <View>
      {kinds.length > 1 ? (
        <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: 4, borderRadius: 14, backgroundColor: C.tint, borderWidth: 1, borderColor: C.line }}>
          {kinds.map((x) => {
            const on = x.k === kind;
            return (
              <Pressable key={x.k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setKind(x.k)} style={({ pressed }) => ({ flex: 1, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.ink : "transparent", opacity: pressed && !on ? 0.6 : 1 })}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.bold, fontSize: 15, color: on ? C.paper : C.ink }}>{x.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={{ marginTop: kinds.length > 1 ? 18 : 0 }}>
        {kind === "free" ? <Big text="Just row" /> : null}
        {kind === "distance" ? (
          <>
            <Big text={`${m.toLocaleString("en-US")} m`} />
            <Picks
              picks={[2000, 5000, 10000].map((x) => ({ label: `${x / 1000}K`, on: m === x, go: () => setMeters(x) }))}
              other={{ label: "Meters", value: String(m), clock: false, set: (t) => setMeters(Number(t.replace(/\D/g, "")) || 0) }}
            />
          </>
        ) : null}
        {kind === "time" ? (
          <>
            <Big text={saidTime(s)} />
            <Picks
              picks={[20 * 60, 30 * 60, 3600].map((x) => ({ label: saidTime(x), on: s === x, go: () => setSeconds(x) }))}
              other={{ label: "Time", value: clockWords(s), clock: true, set: (t) => setSeconds(parseClock(t) ?? 0) }}
            />
          </>
        ) : null}
        {kind === "intervals" ? (
          <>
            <Big text={`${v.count ? `${v.count} × ` : ""}${saidWork(v.unit, v.work)}`} sub={`${saidTime(v.rest)} rest`} />
            <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
              {[
                { to: { unit: "time" as const, work: 30, rest: 30, count: 8 } },
                { to: { unit: "time" as const, work: 60, rest: 60, count: 10 } },
                { to: { unit: "distance" as const, work: 500, rest: 60, count: 6 } },
              ].map((p) => (
                <Tile key={`${p.to.unit}${p.to.work}`} label={`${p.to.count} × ${saidWork(p.to.unit, p.to.work)}`} sub={`${saidTime(p.to.rest)} rest`} on={v.unit === p.to.unit && v.work === p.to.work && v.rest === p.to.rest && v.count === p.to.count} onPress={() => setIv(p.to)} />
              ))}
            </View>
            <View style={{ marginTop: 12, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14 }}>
              {/* TIME OR METERS, ONE CONTROL (owner, 2026-12-16c: "Time/Meters for interval work → one control,
                  somewhere better; Work as clean as Rest and Rounds"): a line of its own at the top of the box,
                  in the same grammar as the three under it; Work is then a word and its number, as Rest is. */}
              <Line label="Work in">
                <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: 3, borderRadius: 12, backgroundColor: C.tint, borderWidth: 1, borderColor: C.line }}>
                  {(["time", "distance"] as const).map((u) => {
                    const on = v.unit === u;
                    return (
                      <Pressable key={u} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setIv({ ...v, unit: u, work: v.unit === u ? v.work : u === "time" ? 60 : 500 })} style={({ pressed }) => ({ flex: 1, height: 38, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.ink : "transparent", opacity: pressed && !on ? 0.6 : 1 })}>
                        <Text style={{ fontFamily: F.bold, fontSize: 15, color: on ? C.paper : C.ink }}>{u === "time" ? "Time" : "Meters"}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Line>
              <Line label="Work" rule>
                <Stepper
                  label="Work"
                  shown={saidWork(v.unit, v.work)}
                  value={v.unit === "time" ? clockWords(v.work) : String(v.work)}
                  clock={v.unit === "time"}
                  less={() => setIv({ ...v, work: Math.max(v.unit === "time" ? LIMITS.minIntervalS : LIMITS.minIntervalM, v.work - stepOf(v.unit, v.work, -1)) })}
                  more={() => setIv({ ...v, work: v.work + stepOf(v.unit, v.work, 1) })}
                  set={(t) => setIv({ ...v, work: (v.unit === "time" ? parseClock(t) : Number(t.replace(/\D/g, ""))) ?? 0 })}
                />
              </Line>
              <Line label="Rest" rule>
                <Stepper
                  label="Rest"
                  shown={saidTime(v.rest)}
                  value={clockWords(v.rest)}
                  clock
                  less={() => setIv({ ...v, rest: Math.max(0, v.rest - stepOf("time", v.rest, -1)) })}
                  more={() => setIv({ ...v, rest: Math.min(LIMITS.maxRestS, v.rest + stepOf("time", v.rest, 1)) })}
                  set={(t) => setIv({ ...v, rest: Math.min(LIMITS.maxRestS, parseClock(t) ?? 0) })}
                />
              </Line>
              <Line label="Rounds" rule>
                <Stepper
                  label="Rounds"
                  shown={v.count ? String(v.count) : "Open"}
                  value={v.count ? String(v.count) : ""}
                  less={() => setIv({ ...v, count: Math.max(0, v.count - 1) })}
                  more={() => setIv({ ...v, count: Math.min(LIMITS.maxIntervals, v.count + 1) })}
                  set={(t) => setIv({ ...v, count: Math.min(LIMITS.maxIntervals, Number(t.replace(/\D/g, "")) || 0) })}
                />
              </Line>
            </View>
          </>
        ) : null}
      </View>

      {note ? <View style={{ marginTop: 18 }}>{note}</View> : null}
      <Btn label={busy ? "Sending" : cta} disabled={!ok || busy} onPress={() => onGo(w)} style={{ marginTop: note ? 12 : 20, minHeight: 58, borderRadius: 12 }} />
      {second ? <Btn label={second.label} quiet onPress={second.onPress} style={{ marginTop: 10, borderRadius: 12 }} /> : null}
      {said ? <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.gray, marginTop: 8, textAlign: "center" }}>{said}</Text> : null}
    </View>
  );
}

/* How far a − or a + moves a number: finer where it is small. */
function stepOf(unit: "time" | "distance", v: number, dir: 1 | -1): number {
  const at = dir < 0 ? v - 1 : v;
  if (unit === "distance") return at < 500 ? 50 : at < 2000 ? 100 : 250;
  return at < 60 ? 5 : at < 300 ? 15 : at < 1200 ? 30 : 60;
}

/* The workout, big: one line at any width (the web does not shrink text to fit), what it means under. */
function Big({ text, sub }: { text: string; sub?: string }) {
  const size = text.length > 13 ? 34 : text.length > 9 ? 42 : 50;
  return (
    <View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: size, lineHeight: size + 6, color: C.ink, fontVariant: ["tabular-nums"] }}>
        {text}
      </Text>
      {sub ? <Text style={{ fontFamily: F.sans, fontSize: 16, color: C.gray, marginTop: 2 }}>{sub}</Text> : null}
    </View>
  );
}

/* A pick: a rounded tile, its workout in plain words; on, it is filled. */
const TILE_H = 58;
function Tile({ label, sub, on, onPress }: { label: string; sub?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => ({ flex: 1, minHeight: TILE_H, borderRadius: 12, borderWidth: 1, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : C.paper, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, paddingVertical: 8, opacity: pressed && !on ? 0.6 : 1 })}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: sub ? 15 : 18, color: on ? C.paper : C.ink, fontVariant: ["tabular-nums"] }}>{label}</Text>
      {sub ? <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.sans, fontSize: 12, color: on ? C.paper : C.gray, opacity: on ? 0.8 : 1, marginTop: 2 }}>{sub}</Text> : null}
    </Pressable>
  );
}

/* TIME ON THE NUMBER PAD (owner, 2026-12-15: "meters uses the number pad, TIME uses the text keyboard →
   fix"): digits only, put in their places from the right as they are typed, as the log form takes a
   time ("2000" is 20:00, "130" is 1:30, "45" is 45 s). */
const digitsClock = (d: string): string => (d.length <= 2 ? d : d.length <= 4 ? `${d.slice(0, -2)}:${d.slice(-2)}` : `${d.slice(0, -4)}:${d.slice(-4, -2)}:${d.slice(-2)}`);
const clockOfDigits = (d: string): string => (d.length <= 2 ? `0:${d.padStart(2, "0")}` : digitsClock(d));

/* A box that keeps what is typed until it is left, then takes it. `clock`: a time, on the number pad.
   `shown`: what it says while nobody is typing in it ("1 min", not "1:00"). */
function Field({ label, value, shown: idle, placeholder, clock, big, focus, set, onDone }: { label: string; value: string; shown?: string; placeholder?: string; clock?: boolean; big?: boolean; focus?: boolean; set: (t: string) => void; onDone?: () => void }) {
  const [text, setText] = useState<string | null>(null);
  const take = () => {
    if (text !== null && text.replace(/\D/g, "")) set(clock ? clockOfDigits(text.replace(/\D/g, "")) : text);
    setText(null);
    onDone?.();
  };
  const shown = text === null ? (idle ?? value) : clock ? digitsClock(text.replace(/\D/g, "")) : text;
  return (
    <TextInput
      accessibilityLabel={label}
      value={shown}
      placeholder={placeholder}
      placeholderTextColor={C.gray}
      keyboardType="number-pad"
      inputMode="numeric"
      returnKeyType="done"
      selectTextOnFocus
      autoFocus={focus}
      onFocus={() => setText("")}
      onChangeText={(t) => setText(clock ? t.replace(/\D/g, "").slice(-6) : t)}
      onEndEditing={take}
      onBlur={take}
      style={{ flex: 1, minWidth: 0, height: big ? TILE_H : 40, borderRadius: big ? 12 : 8, borderWidth: big ? 1 : 0, borderColor: C.ink, paddingHorizontal: big ? 16 : 4, fontFamily: big ? F.black : F.bold, fontSize: big ? 22 : 18, color: C.ink, fontVariant: ["tabular-nums"], textAlign: "center" }}
    />
  );
}

/* Three picks and Other. Other is on when the workout is none of the three; pressed, its box opens
   under the tiles, the keypad up. */
function Picks({ picks, other }: { picks: { label: string; on: boolean; go: () => void }[]; other: { label: string; value: string; clock: boolean; set: (t: string) => void } }) {
  const isOther = !picks.some((p) => p.on);
  const [typing, setTyping] = useState(false);
  return (
    <>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
        {picks.map((p) => (
          <Tile
            key={p.label}
            label={p.label}
            on={p.on && !typing}
            onPress={() => {
              setTyping(false);
              p.go();
            }}
          />
        ))}
        <Tile label="Other" on={isOther || typing} onPress={() => setTyping(true)} />
      </View>
      {typing ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.gray, width: 60 }}>{other.label}</Text>
          <Field big focus label={other.label} value={isOther ? other.value : ""} placeholder={other.clock ? "m:ss" : "meters"} clock={other.clock} set={other.set} onDone={() => setTyping(false)} />
        </View>
      ) : null}
    </>
  );
}

/* One line of the intervals: its word at the left, what it holds at the right. */
function Line({ label, rule, children }: { label: string; rule?: boolean; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 64, borderTopWidth: rule ? 1 : 0, borderColor: C.line }}>
      <Text style={{ width: 84, fontFamily: F.bold, fontSize: 16, color: C.ink }}>{label}</Text>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

/* − the number + : the number in the middle can be typed as well. */
function Stepper({ label, shown, value, clock, less, more, set }: { label: string; shown: string; value: string; clock?: boolean; less: () => void; more: () => void; set: (t: string) => void }) {
  const btn = (word: string, sign: string, go: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${word}`} onPress={go} hitSlop={6} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: C.ink }}>{sign}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      {btn("less", "−", less)}
      <Field label={label} value={value} shown={shown} clock={clock} set={set} />
      {btn("more", "+", more)}
    </View>
  );
}
