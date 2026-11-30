import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { ChevronIcon } from "../icons";
import { addDays, DEFAULT_STEP, digitsOfSplit, dow, fmtK, holidayOf, inRange, layOut, longDate, monthOf, parseSplit, phoneToday, restSplit, revive, setDay, shortDate, SPLIT_DIGITS, splitClock, splitOfDigits, type MPlan, type PlanDay, type Rowed } from "../planner";
import { Chip, Ctl, Eye, Lead, Ledger, mono } from "../site";
import { C, F, fmtInt } from "../theme";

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
 *     meters for the entire course".
 *   - "it says 10K on Saturday, but I'm actually going to do a 5, or turn
 *     off a day altogether".
 *   - "assign meters in increments of X meters ... Or we could say split
 *     evenly": SPACING.
 * The days gone show what was rowed; those meters count toward the goal
 * first (api/row100k/app/plan, the rower's own rows by day). The math is
 * ../planner.ts.
 *
 * THE SECOND PASS (owner, 2026-11-28):
 *   - "we need fewer numbers on the screen. I definitely don't need how long
 *     it's going to take me ... on today's, it should just say 10K": a day
 *     is ONE number, what was rowed on a day gone or on today once rowed,
 *     what is planned on a day to come; no times.
 *   - "If I did 10K today, then I probably don't have to do a 10K
 *     tomorrow": today's rows count and the days after spread again
 *     (planner.ts afterToday).
 *   - "my calendar here should probably go above us putting in the stuff
 *     for the goal": the calendar first.
 *   - "All these things where I'm putting in numbers should just be
 *     restricted to only putting in numbers": meters and the split on the
 *     number pad, digits only; the dates are stepped, never typed.
 *   - "Is there a way we can just do one click?": ONE TAP on a day to come
 *     makes its square the field, the number pad up; 0 or nothing turns
 *     the day off, a dash; one tap on a dash brings the day back.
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
  const [editing, setEditing] = useState<string | null>(null);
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

  /* The rower's own rows in the range, a moment after the dates stop
   * moving (each â—€ â–¶ is a new range). */
  const from = plan?.from;
  const to = plan?.to;
  useEffect(() => {
    if (!from || !to) return;
    let live = true;
    const t = setTimeout(() => {
      setReadErr("");
      api<Answer>(`/api/row100k/app/plan?from=${from}&to=${to}`).then(
        (a) => live && setRowed(a),
        (err) => live && setReadErr(err instanceof Error ? err.message : "Your rows could not be read."),
      );
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [from, to]);

  const laid = useMemo(() => (plan ? layOut(plan, today, rowed?.days ?? {}) : null), [plan, today, rowed]);
  if (!plan || !laid) return null;
  const split = parseSplit(plan.pace);
  const rest = split ? restSplit(plan.goal, split, rowed?.days ?? {}, plan.from, plan.to) : null;
  const daysOn = laid.days.filter((d) => d.plan > 0).length;
  const edit = (f: (p: MPlan) => MPlan) => setPlan((p) => (p ? f(p) : p));
  const [hFrom, hTo] = holidayOf(today);
  const [mFrom, mTo] = monthOf(today);
  const isHoliday = plan.from === hFrom && plan.to === hTo;
  const isMonth = plan.from === mFrom && plan.to === mTo;
  const setFrom = (d: string) => edit((p) => inRange({ ...p, from: d, to: p.to < d ? d : p.to }));
  const setTo = (d: string) => edit((p) => inRange({ ...p, to: d, from: p.from > d ? d : p.from }));
  const line = say(laid, plan);

  /* A day pressed: a dash comes back with the plan's number; any other day
   * to come opens in place. */
  const onDay = (d: PlanDay) => {
    if (d.off) edit((p) => setDay(p, d.day, null));
    else setEditing(d.day);
  };
  /* What was typed in the square: nothing or 0 is the day off; the number it
   * already had changes nothing; anything else is the rower's own. */
  const onTyped = (d: PlanDay, digits: string) => {
    /* Another square may have been tapped open as this one was left. */
    setEditing((e) => (e === d.day ? null : e));
    const m = Number(digits || "0");
    if (m === 0) edit((p) => setDay(p, d.day, "off"));
    else if (m !== d.plan) edit((p) => setDay(p, d.day, m));
  };

  return (
    <>
      <Eye style={{ marginTop: 0 }} left="Planner" right="In development Â· only you" />
      <Lead value={fmtInt(laid.left)} unit="m to go">
        {`${shortDate(plan.from)} â€“ ${shortDate(plan.to)} Â· ${daysOn} ${daysOn === 1 ? "day" : "days"} of rowing left`}
      </Lead>
      <View style={{ marginTop: 18 }}>
        <Ledger cells={[[fmtK(plan.goal), "Goal"], [fmtK(laid.rowed), "Rowed"]]} />
      </View>
      {saveErr ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{saveErr}</Text> : null}
      {readErr ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{readErr} The plan counts nothing rowed until they are.</Text> : null}

      {/* THE CALENDAR, first. */}
      <Eye left={`${shortDate(plan.from)} â€“ ${shortDate(plan.to)}`} right="Tap a day Â· 0 is off" />
      <Calendar days={laid.days} editing={editing} onDay={onDay} onTyped={onTyped} />
      {line ? <Text style={note()}>{line}</Text> : null}
      {Object.keys(plan.set).length || plan.off.length ? (
        <View style={{ marginTop: 16 }}>
          <Ctl label="Back to the plan" onPress={() => edit((p) => ({ ...p, set: {}, off: [] }))} />
        </View>
      ) : null}

      {/* THE GOAL AND THE RANGE. */}
      <Eye left="The goal" />
      <MetersField label="Meters" value={plan.goal} onCommit={(m) => edit((p) => ({ ...p, goal: m }))} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        <Chip label="This month" on={isMonth} onPress={() => edit((p) => inRange({ ...p, from: mFrom, to: mTo }))} />
        <Chip label="Holiday Challenge" on={isHoliday} onPress={() => edit((p) => inRange({ ...p, from: hFrom, to: hTo }))} />
      </View>
      <DateStep label="From" value={plan.from} onChange={setFrom} />
      <DateStep label="To" value={plan.to} onChange={setTo} />

      {/* THE PACE: optional, the average split for the whole goal. */}
      <Eye left="Target pace" right="Optional Â· per 500 m" />
      <PaceField value={plan.pace} onCommit={(v) => edit((p) => ({ ...p, pace: v }))} />
      {split && rest !== null ? <Text style={note()}>{rest < 60 ? "Out of reach on the rows so far." : `The rest at ${splitClock(rest)} to average it.`}</Text> : null}

      {/* SPACING. */}
      <Eye left="Spacing" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Chip label="Split evenly" on={plan.step === 0} onPress={() => edit((p) => ({ ...p, step: 0 }))} />
        <Chip label="In steps" on={plan.step > 0} onPress={() => edit((p) => ({ ...p, step: p.step > 0 ? p.step : DEFAULT_STEP }))} />
      </View>
      {plan.step > 0 ? <MetersField label="Steps of" value={plan.step} onCommit={(m) => edit((p) => ({ ...p, step: m }))} /> : null}
    </>
  );
}

const note = () => ({ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 10 }) as const;

/* What the spread could not do, in a line; nothing when it adds up. */
function say(laid: ReturnType<typeof layOut>, plan: MPlan): string {
  if (laid.left === 0) return "The goal is rowed.";
  if (laid.planned < laid.left) return `${fmtInt(laid.left - laid.planned)} m have no day. Tap a dash to bring one back.`;
  if (laid.planned > laid.left && plan.step === 0) return `Your days add up to ${fmtInt(laid.planned)} m, over the goal.`;
  return "";
}

/* A WEEK TO A LINE, Sunday first: the days before the range are blank. ONE
 * NUMBER A DAY: rowed on a day gone and on today once rowed (on the wash);
 * planned on a day to come, in the accent when it is the rower's own. A
 * dash is a day off, or a day gone with nothing rowed. Today is ringed. */
function Calendar({ days, editing, onDay, onTyped }: { days: PlanDay[]; editing: string | null; onDay: (d: PlanDay) => void; onTyped: (d: PlanDay, digits: string) => void }) {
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
          {w.map((d, j) => (d ? <Cell key={d.day} d={d} editing={editing === d.day} onPress={() => onDay(d)} onTyped={(t) => onTyped(d, t)} /> : <View key={j} style={{ flex: 1 }} />))}
        </View>
      ))}
    </View>
  );
}

const cellBox = (d: PlanDay, done: boolean) => ({ flex: 1, minHeight: 52, paddingVertical: 6, alignItems: "center", borderWidth: d.when === "today" ? 2 : 0, borderColor: C.ink, backgroundColor: done && d.rowed ? C.wash : undefined }) as const;

function Cell({ d, editing, onPress, onTyped }: { d: PlanDay; editing: boolean; onPress: () => void; onTyped: (digits: string) => void }) {
  const done = d.when === "past" || (d.when === "today" && d.rowed > 0);
  const big = done ? (d.rowed ? fmtK(d.rowed) : "â€”") : d.off ? "â€”" : d.plan ? fmtK(d.plan) : "REST";
  const color = done ? (d.rowed ? C.ink : C.gray) : d.off || !d.plan ? C.gray : d.own ? C.accent : C.ink;
  const date = <Text style={mono(9, false, C.gray, 0.05)}>{Number(d.day.slice(8, 10))}</Text>;
  if (editing) return <EditCell d={d} date={date} onTyped={onTyped} />;
  const label = `${longDate(d.day)}. ${done ? (d.rowed ? `Rowed ${fmtInt(d.rowed)} meters` : "Nothing rowed") : d.off ? "Off. Tap to bring it back" : `${fmtInt(d.plan)} meters${d.own ? ", your own number" : ""}. Tap to change it`}`;
  return (
    <Pressable accessibilityRole={done ? "text" : "button"} accessibilityLabel={label} disabled={done} onPress={onPress} style={({ pressed }) => [cellBox(d, done), { opacity: pressed ? 0.6 : 1 }]}>
      {date}
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: big.length > 4 ? 12 : 14, color, marginTop: 3, fontVariant: ["tabular-nums"] }}>
        {big}
      </Text>
    </Pressable>
  );
}

/* THE SQUARE AS THE FIELD: the number pad up at once, the meters it has
 * chosen so the first digit types over them; left, it is taken. */
function EditCell({ d, date, onTyped }: { d: PlanDay; date: ReactNode; onTyped: (digits: string) => void }) {
  const [digits, setDigits] = useState(d.plan ? String(d.plan) : "");
  const left = useRef(false);
  const leave = () => {
    if (left.current) return;
    left.current = true;
    onTyped(digits);
  };
  return (
    <View style={[cellBox(d, false), { borderWidth: 2, borderColor: C.accent }]}>
      {date}
      <TextInput
        accessibilityLabel={`Meters on ${longDate(d.day)}. 0 turns the day off`}
        autoFocus
        selectTextOnFocus
        keyboardType="number-pad"
        returnKeyType="done"
        maxLength={6}
        value={digits}
        onChangeText={(t) => setDigits(t.replace(/\D/g, "").replace(/^0+(?=\d)/, ""))}
        onBlur={leave}
        onSubmitEditing={leave}
        style={[{ width: "100%", textAlign: "center", padding: 0, marginTop: 3, fontFamily: F.black, fontSize: 12, color: C.accent, fontVariant: ["tabular-nums"] }, WEB_NO_RING]}
      />
    </View>
  );
}

const field = () => ({ borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderCurve: "continuous", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: F.sans, fontSize: 16, color: C.ink, fontVariant: ["tabular-nums"] }) as const;
const labelStyle = () => [mono(10, false, C.gray, 0.14), { marginTop: 18, marginBottom: 6 }];

/* METERS ON THE NUMBER PAD: digits only, shown with their commas; taken
 * when the field is left, the last good one back when it is empty or 0. */
function MetersField({ label, value, onCommit }: { label: string; value: number; onCommit: (m: number) => void }) {
  const [digits, setDigits] = useState(String(value));
  useEffect(() => setDigits(String(value)), [value]);
  const done = () => {
    const m = Number(digits || "0");
    if (m > 0 && m !== value) onCommit(m);
    else setDigits(String(value));
  };
  return (
    <>
      <Text style={labelStyle()}>{label}</Text>
      <TextInput accessibilityLabel={`${label}, in meters`} value={digits ? fmtInt(Number(digits)) : ""} onChangeText={(t) => setDigits(t.replace(/\D/g, "").replace(/^0+/, "").slice(0, 7))} onBlur={done} onSubmitEditing={done} keyboardType="number-pad" returnKeyType="done" placeholder="200,000" placeholderTextColor={C.gray} style={[field(), WEB_NO_RING]} />
    </>
  );
}

/* A DAY, STEPPED: never typed. The two squares move it a day: the chip's
 * square and ink rule with the app's own chevron (owner, 2026-11-29, of the
 * â—€ â–¶ glyphs they replace: "some weird iPhone left or right buttons"). */
function DateStep({ label, value, onChange }: { label: string; value: string; onChange: (d: string) => void }) {
  const arrow = (n: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${n < 0 ? "a day earlier" : "a day later"}`} hitSlop={6} onPress={() => onChange(addDays(value, n))} style={({ pressed }) => ({ width: 40, height: 40, borderWidth: 2, borderColor: C.ink, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? C.ink : "transparent" })}>
      {({ pressed }) => <ChevronIcon right={n > 0} size={20} color={pressed ? C.paper : C.ink} />}
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginTop: 14, borderBottomWidth: 1, borderColor: C.line, paddingBottom: 8 }}>
      <Text style={[mono(10, false, C.gray, 0.14), { width: 48 }]}>{label}</Text>
      <View style={{ flex: 1 }} />
      {arrow(-1)}
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.bold, fontSize: 16, color: C.ink, minWidth: 124, textAlign: "center", fontVariant: ["tabular-nums"] }}>
        {longDate(value)}
      </Text>
      {arrow(1)}
    </View>
  );
}

/* THE SPLIT ON THE NUMBER PAD, filled from the right: "200" is 2:00.
 * Emptied, there is no target; one that is not a split goes back. */
function PaceField({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [digits, setDigits] = useState(digitsOfSplit(value));
  useEffect(() => setDigits(digitsOfSplit(value)), [value]);
  const type = (text: string) => {
    let d = text.replace(/\D/g, "").replace(/^0+/, "").slice(0, SPLIT_DIGITS);
    /* A colon rubbed out takes the digit before it with it. */
    if (d === digits && text.length < splitOfDigits(digits).length) d = d.slice(0, -1);
    setDigits(d);
  };
  const done = () => {
    if (!digits) return value ? onCommit("") : undefined;
    const v = splitOfDigits(digits);
    if (digits.length === SPLIT_DIGITS && parseSplit(v) !== null) {
      if (v !== value) onCommit(v);
    } else setDigits(digitsOfSplit(value));
  };
  return (
    <TextInput accessibilityLabel="Target average split per 500 meters. Type the digits: 200 is 2:00" value={splitOfDigits(digits)} onChangeText={type} onBlur={done} onSubmitEditing={done} keyboardType="number-pad" returnKeyType="done" maxLength={SPLIT_DIGITS + 1} placeholder="2:00" placeholderTextColor={C.gray} style={[field(), WEB_NO_RING]} />
  );
}
