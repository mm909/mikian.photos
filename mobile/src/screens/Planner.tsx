import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { DEFAULT_STEP, dow, fmtK, freshPlan, hms, holidayOf, inRange, layOut, longDate, monthOf, parseDate, parseMeters, parseSplit, phoneToday, restSplit, revive, setDay, shortDate, showDate, splitClock, type MPlan, type PlanDay, type Rowed } from "../planner";
import { Chip, Ctl, Eye, Lead, Ledger, mono } from "../site";
import { C, F, fmtInt } from "../theme";
import { Sheet, Small } from "./Social";

/* THE PLANNER, the first of the UTILITIES in Settings (owner, 2026-11-28:
 * "for now, let's just put it in the settings, and we'll put like a
 * settings category for utilities, and this is one of the utilities ... a
 * planning utility").
 *
 * What it does, in his words:
 *   - a goal over a range: "a certain number of meters by a given day ... I
 *     want to do 200,000 meters between this time and this time"; the
 *     range defaults to this month, with the Holiday Challenge a press away
 *     ("from Thanksgiving to Christmas Eve, so it's not just the month").
 *   - "a calendar view of how many meters each [day]".
 *   - "allow them to put in a target pace ... the average pace per 500
 *     meters for the entire course": with one, every day says the meters
 *     and the time they take at it.
 *   - "it says 10K on Saturday, but I'm actually going to do a 5, or turn
 *     off a day altogether": a press on a day to come gives it a number of
 *     the rower's own, or turns it off; the open days spread again.
 *   - "assign meters in increments of X meters ... Or we could say split
 *     evenly": SPACING.
 * The days gone show what was rowed; those meters count toward the goal
 * first (api/row100k/app/plan, the rower's own rows by day). The math is
 * ../planner.ts.
 *
 * KEPT ON THE SITE (owner, 2026-11-28: "Let's save it on the site"):
 * api/row100k/app/plan, ?saved=1 to read, POST to keep, a moment after the
 * last change. A plan this phone kept before is read once, when the site
 * has none, and kept there.
 *
 * IN DEVELOPMENT (CLAUDE.md, new pages start in development): an admin's
 * only, in Settings and on the route, until the owner says it goes live. */

const KEY = "row.planner.";
const WEB_NO_RING = (Platform.OS === "web" ? { outlineStyle: "none" } : {}) as object;
const DOW = ["S", "M", "T", "W", "T", "F", "S"];

type Answer = { today: string; days: Record<string, Rowed> };

export function PlannerPage({ rower }: { rower: number }) {
  const store = KEY + rower;
  const [plan, setPlan] = useState<MPlan | null>(null);
  const [rowed, setRowed] = useState<Answer | null>(null);
  const [readErr, setReadErr] = useState("");
  const [day, setOpen] = useState<PlanDay | null>(null);
  const today = rowed?.today ?? phoneToday();

  /* The saved plan, as the page opens; every change after is kept as it
   * happens. */
  const [saveErr, setSaveErr] = useState("");
  const loaded = useRef(false);
  useEffect(() => {
    let live = true;
    loaded.current = false;
    (async () => {
      let raw: string | null = null;
      try {
        const a = await api<{ plan: unknown }>("/api/row100k/app/plan?saved=1");
        if (a.plan) raw = JSON.stringify(a.plan);
      } catch {
        raw = null;
      }
      if (!raw) raw = await AsyncStorage.getItem(store).catch(() => null);
      if (!live) return;
      setPlan(revive(raw, phoneToday()));
      loaded.current = true;
    })();
    return () => {
      live = false;
    };
  }, [store]);
  useEffect(() => {
    if (!plan || !loaded.current) return;
    const t = setTimeout(() => {
      api("/api/row100k/app/plan", { body: { plan } }).then(
        () => setSaveErr(""),
        (err: unknown) => setSaveErr(err instanceof Error ? err.message : "The plan could not be kept."),
      );
    }, 800);
    return () => clearTimeout(t);
  }, [plan]);

  /* The rower's own rows in the range. */
  const from = plan?.from;
  const to = plan?.to;
  useEffect(() => {
    if (!from || !to) return;
    let live = true;
    setReadErr("");
    api<Answer>(`/api/row100k/app/plan?from=${from}&to=${to}`).then(
      (a) => live && setRowed(a),
      (err) => live && setReadErr(err instanceof Error ? err.message : "Your rows could not be read."),
    );
    return () => {
      live = false;
    };
  }, [from, to]);

  const laid = useMemo(() => (plan ? layOut(plan, today, rowed?.days ?? {}) : null), [plan, today, rowed]);
  if (!plan || !laid) return null;
  const split = parseSplit(plan.pace);
  const rest = split ? restSplit(plan.goal, split, rowed?.days ?? {}, plan.from, plan.to) : null;
  const ahead = laid.days.filter((d) => d.when !== "past");
  const daysOn = ahead.filter((d) => d.plan > 0).length;
  const edit = (f: (p: MPlan) => MPlan) => setPlan((p) => (p ? f(p) : p));
  const [hFrom, hTo] = holidayOf(today);
  const [mFrom, mTo] = monthOf(today);
  const isHoliday = plan.from === hFrom && plan.to === hTo;
  const isMonth = plan.from === mFrom && plan.to === mTo;

  return (
    <>
      <Eye style={{ marginTop: 0 }} left="Planner" right="In development · only you" />
      <Lead value={fmtInt(laid.left)} unit="m to go">
        {`${shortDate(plan.from)} – ${shortDate(plan.to)} · ${daysOn} ${daysOn === 1 ? "day" : "days"} of rowing left`}
      </Lead>
      <View style={{ marginTop: 18 }}>
        <Ledger cells={[[fmtK(plan.goal), "Goal"], [fmtK(laid.rowed), "Rowed"], [split ? hms((laid.planned / 500) * split) : String(ahead.length), split ? "Time to go" : "Days left"]]} />
      </View>
      {saveErr ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{saveErr}</Text> : null}
      {readErr ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{readErr} The plan counts nothing rowed until they are.</Text> : null}

      {/* THE GOAL AND THE RANGE. */}
      <Eye left="The goal" />
      <MetersField label="Meters" value={plan.goal} onCommit={(m) => edit((p) => ({ ...p, goal: m > 0 ? m : p.goal }))} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        <Chip label="This month" on={isMonth} onPress={() => edit((p) => inRange({ ...p, from: mFrom, to: mTo }))} />
        <Chip label="Holiday Challenge" on={isHoliday} onPress={() => edit((p) => inRange({ ...p, from: hFrom, to: hTo }))} />
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <DateField label="From" value={plan.from} onCommit={(d) => edit((p) => inRange({ ...p, from: d, to: p.to < d ? d : p.to }))} />
        </View>
        <View style={{ flex: 1 }}>
          <DateField label="To" value={plan.to} onCommit={(d) => edit((p) => inRange({ ...p, to: d, from: p.from > d ? d : p.from }))} />
        </View>
      </View>

      {/* THE PACE: optional, the average split for the whole goal. */}
      <Eye left="Target pace" right="Optional · per 500 m" />
      <PaceField value={plan.pace} onCommit={(v) => edit((p) => ({ ...p, pace: v }))} />
      {split ? (
        <Text style={note()}>
          {`At ${splitClock(split)} the whole goal is ${hms((plan.goal / 500) * split)} of rowing.`}
          {rest !== null ? (rest < 60 ? " The time rowed so far puts that average out of reach." : ` To average it, the rest at ${splitClock(rest)}.`) : ""}
        </Text>
      ) : null}

      {/* SPACING. */}
      <Eye left="Spacing" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Chip label="Split evenly" on={plan.step === 0} onPress={() => edit((p) => ({ ...p, step: 0 }))} />
        <Chip label="In steps" on={plan.step > 0} onPress={() => edit((p) => ({ ...p, step: p.step > 0 ? p.step : DEFAULT_STEP }))} />
      </View>
      {plan.step > 0 ? <MetersField label="Every day a number of" value={plan.step} onCommit={(m) => edit((p) => ({ ...p, step: m > 0 ? m : p.step }))} /> : null}

      {/* THE CALENDAR. */}
      <Eye left={`${shortDate(plan.from)} – ${shortDate(plan.to)}`} right="Press a day to change it" />
      <Calendar days={laid.days} split={split} onDay={(d) => d.when !== "past" && setOpen(d)} />
      <Text style={note()}>{say(laid, plan)}</Text>
      {Object.keys(plan.set).length || plan.off.length ? (
        <View style={{ marginTop: 16 }}>
          <Ctl label="Back to the plan on every day" onPress={() => edit((p) => ({ ...p, set: {}, off: [] }))} />
        </View>
      ) : null}

      {day ? <DaySheet d={day} split={split} onClose={() => setOpen(null)} onSet={(m) => { edit((p) => setDay(p, day.day, m)); setOpen(null); }} /> : null}
    </>
  );
}

const note = () => ({ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 10 }) as const;

/* What the spread could not do, in a line. */
function say(laid: ReturnType<typeof layOut>, plan: MPlan): string {
  if (laid.left === 0) return "The goal is rowed.";
  if (laid.planned < laid.left) return `${fmtInt(laid.left - laid.planned)} m have no day to go on: turn a day back on, or raise a number of your own.`;
  if (laid.planned > laid.left) return plan.step > 0 ? `In steps of ${fmtInt(plan.step)} m the days add up to ${fmtInt(laid.planned)} m, a little over the goal.` : `Your own numbers add up to ${fmtInt(laid.planned)} m, over the goal.`;
  return `The days to come add up to the ${fmtInt(laid.left)} m left.`;
}

/* A WEEK TO A LINE, Sunday first: the days before the range are blank. A
 * day gone shows what was rowed; a day to come what the plan has, in the
 * blue when it is the rower's own, OFF when it is off, and its time at the
 * target pace under it. Today is ringed in ink. */
function Calendar({ days, split, onDay }: { days: PlanDay[]; split: number | null; onDay: (d: PlanDay) => void }) {
  if (!days.length) return null;
  const cells: (PlanDay | null)[] = [...Array.from({ length: dow(days[0].day) }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks: (PlanDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return (
    <View>
      <View style={{ flexDirection: "row" }}>
        {DOW.map((w, i) => (
          <Text key={i} style={[mono(9, false, C.gray), { flex: 1, textAlign: "center", marginBottom: 6 }]}>
            {w}
          </Text>
        ))}
      </View>
      {weeks.map((w, i) => (
        <View key={i} style={{ flexDirection: "row", borderTopWidth: 1, borderColor: C.line }}>
          {w.map((d, j) => (d ? <Cell key={d.day} d={d} split={split} onPress={() => onDay(d)} /> : <View key={j} style={{ flex: 1 }} />))}
        </View>
      ))}
    </View>
  );
}

function Cell({ d, split, onPress }: { d: PlanDay; split: number | null; onPress: () => void }) {
  const past = d.when === "past";
  const big = past ? (d.rowed ? fmtK(d.rowed) : "—") : d.off ? "OFF" : d.plan ? fmtK(d.plan) : "REST";
  const color = past ? (d.rowed ? C.ink : C.gray) : d.off || !d.plan ? C.gray : d.own ? C.accent : C.ink;
  const label = `${longDate(d.day)}. ${past ? (d.rowed ? `Rowed ${fmtInt(d.rowed)} meters` : "Nothing rowed") : d.off ? "Off" : `${fmtInt(d.plan)} meters${d.own ? ", your own number" : ""}${d.rowed ? `, ${fmtInt(d.rowed)} rowed` : ""}`}`;
  return (
    <Pressable
      accessibilityRole={past ? "text" : "button"}
      accessibilityLabel={label}
      disabled={past}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, minHeight: 58, paddingVertical: 6, alignItems: "center", borderWidth: d.when === "today" ? 2 : 0, borderColor: C.ink, opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={mono(9, false, C.gray, 0.05)}>{Number(d.day.slice(8, 10))}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: big.length > 4 ? F.bold : F.black, fontSize: big.length > 4 ? 11 : 14, color, marginTop: 3, fontVariant: ["tabular-nums"] }}>
        {big}
      </Text>
      {!past && split && d.plan ? (
        <Text numberOfLines={1} adjustsFontSizeToFit style={[mono(8, false, C.gray, 0.02), { marginTop: 2 }]}>
          {hms((d.plan / 500) * split)}
        </Text>
      ) : null}
      {d.when === "today" && d.rowed ? (
        <Text numberOfLines={1} style={[mono(8, false, C.gray, 0.02), { marginTop: 2 }]}>
          {`+${fmtK(d.rowed)}`}
        </Text>
      ) : null}
    </Pressable>
  );
}

/* A DAY TO COME, pressed: a number of the rower's own, the day off, or
 * back to what the plan gives it. */
function DaySheet({ d, split, onClose, onSet }: { d: PlanDay; split: number | null; onClose: () => void; onSet: (m: number | "off" | null) => void }) {
  const [text, setText] = useState(d.plan ? String(d.plan) : "");
  const typed = parseMeters(text);
  return (
    <Sheet title={longDate(d.day)} right={d.off ? "Off" : `${fmtInt(d.plan)} m${split && d.plan ? ` · ${hms((d.plan / 500) * split)}` : ""}`} onClose={onClose}>
      <Text style={[mono(10, false, C.gray, 0.14), { marginTop: 14, marginBottom: 6 }]}>Meters this day</Text>
      <TextInput accessibilityLabel="Meters this day" value={text} onChangeText={setText} keyboardType="number-pad" placeholder="5000" placeholderTextColor={C.gray} onSubmitEditing={() => typed !== null && onSet(typed)} style={[field(), WEB_NO_RING]} />
      {split && typed ? <Text style={note()}>{`${hms((typed / 500) * split)} at ${splitClock(split)}.`}</Text> : null}
      {d.rowed ? <Text style={note()}>{`${fmtInt(d.rowed)} m rowed today already count toward the goal.`}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        {d.own || d.off ? <Small label="Back to the plan" onPress={() => onSet(null)} /> : null}
        {!d.off ? <Small label="Turn the day off" onPress={() => onSet("off")} /> : null}
        <Small label="Set" fill disabled={typed === null} onPress={() => typed !== null && onSet(typed)} />
      </View>
    </Sheet>
  );
}

const field = () => ({ borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderCurve: "continuous", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: F.sans, fontSize: 16, color: C.ink }) as const;
const labelStyle = () => [mono(10, false, C.gray, 0.14), { marginTop: 18, marginBottom: 6 }];

/* A field that keeps what is typed until it is left, then takes it, or
 * puts the last good one back. */
function useCommitted<T>(value: T, show: (v: T) => string): [string, (t: string) => void] {
  const [text, setText] = useState(show(value));
  useEffect(() => setText(show(value)), [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return [text, setText];
}

function MetersField({ label, value, onCommit }: { label: string; value: number; onCommit: (m: number) => void }) {
  const [text, setText] = useCommitted(value, (v) => fmtInt(v));
  const done = () => {
    const m = parseMeters(text);
    if (m === null || m <= 0) setText(fmtInt(value));
    else if (m === value) setText(fmtInt(value));
    else onCommit(m);
  };
  return (
    <>
      <Text style={labelStyle()}>{label}</Text>
      <TextInput accessibilityLabel={label} value={text} onChangeText={setText} onBlur={done} onSubmitEditing={done} keyboardType="numbers-and-punctuation" placeholder="200,000" placeholderTextColor={C.gray} style={[field(), WEB_NO_RING]} />
    </>
  );
}

function DateField({ label, value, onCommit }: { label: string; value: string; onCommit: (d: string) => void }) {
  const [text, setText] = useCommitted(value, showDate);
  const done = () => {
    const d = parseDate(text);
    if (!d || d === value) setText(showDate(value));
    else onCommit(d);
  };
  return (
    <>
      <Text style={labelStyle()}>{label}</Text>
      <TextInput accessibilityLabel={`${label}, month, day, year`} value={text} onChangeText={setText} onBlur={done} onSubmitEditing={done} keyboardType="numbers-and-punctuation" placeholder="MM/DD/YYYY" placeholderTextColor={C.gray} style={[field(), WEB_NO_RING]} />
    </>
  );
}

function PaceField({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [text, setText] = useCommitted(value, (v) => v);
  const done = () => {
    const t = text.trim();
    if (t === "" || parseSplit(t) !== null) onCommit(t);
    else setText(value);
  };
  return (
    <TextInput accessibilityLabel="Target average split per 500 meters" value={text} onChangeText={setText} onBlur={done} onSubmitEditing={done} keyboardType="numbers-and-punctuation" placeholder="2:00.0" placeholderTextColor={C.gray} style={[field(), WEB_NO_RING]} />
  );
}
