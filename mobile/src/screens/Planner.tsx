import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { buzz } from "../buzz";
import { ChevronIcon } from "../icons";
import { activeOf, addDays, DEFAULT_STEP, digitsOfSplit, dow, fmtK, freshPlan, inRange, keepBook, layOut, longDate, MAX_PLANS, parseSplit, phoneToday, planName, rangeOf, restSplit, reviveBook, setDay, shortDate, SPLIT_DIGITS, splitClock, splitOfDigits, type Book, type MPlan, type PlanDay, type RangeKind, type Rowed } from "../planner";
import { Chip, Ctl, Eye, Lead, Ledger, mono } from "../site";
import { C, F, fmtInt } from "../theme";
import { HOLD_MS } from "../ui";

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
 *
 * THE THIRD PASS (owner, 2026-12-09, using it):
 *   - "this planner should be to plan the number of meters I need to hit
 *     every single day to reach a certain meter goal."
 *   - "I need to be able to turn off days easier ... maybe there should be
 *     like a holding down effect that lets me edit the number or
 *     something, but by default ... tapping it turns it on and off": a TAP
 *     on a day to come turns it OFF, or back ON, and the meters spread
 *     again over the days left on; a HOLD opens its number on the pad (0
 *     still turns it off). One hint line over the calendar says so.
 *   - "the to and the from date is like on 2 different lines. This
 *     probably could be side by side": FROM and TO side by side, the goal
 *     and the pace side by side, the spacing on one line; one head over
 *     the settings, not four.
 *   - "if I select the holiday challenge, then these dates are already set,
 *     right?": yes; a chip (Month, Holiday Challenge, 7 days) sets the
 *     dates and they read as set, no arrows; OWN DATES brings the arrows
 *     for "my own time frame".
 *   - "What if I have a couple of different plans?": a book of plans, one
 *     at work, a chip each under the head, named by goal and range, never
 *     typed (planner.ts Book).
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
const RANGES: [Exclude<RangeKind, "own">, string][] = [
  ["month", "Month"],
  ["holiday", "Holiday Challenge"],
  ["week", "7 days"],
];

type Answer = { today: string; days: Record<string, Rowed> };

const parse = (raw: string | null): unknown => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export function PlannerPage({ rower }: { rower: number }) {
  const store = KEY + rower;
  const [book, setBook] = useState<Book | null>(null);
  const [rowed, setRowed] = useState<Answer | null>(null);
  const [readErr, setReadErr] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const today = rowed?.today ?? phoneToday();
  const plan = book ? activeOf(book) : null;

  /* The saved book, as the page opens; every change after is kept as it
   * happens. */
  const [saveErr, setSaveErr] = useState("");
  const loaded = useRef(false);
  useEffect(() => {
    let live = true;
    loaded.current = false;
    (async () => {
      let raw: unknown = null;
      try {
        const a = await api<{ plan: unknown }>("/api/row100k/app/plan?saved=1");
        raw = a.plan ?? null;
      } catch {
        raw = null;
      }
      if (!raw) raw = parse(await AsyncStorage.getItem(store).catch(() => null));
      if (!live) return;
      setBook(reviveBook(raw, phoneToday()));
      loaded.current = true;
    })();
    return () => {
      live = false;
    };
  }, [store]);
  useEffect(() => {
    if (!book || !loaded.current) return;
    const t = setTimeout(() => {
      api("/api/row100k/app/plan", { body: { plan: keepBook(book) } }).then(
        () => setSaveErr(""),
        (err: unknown) => setSaveErr(err instanceof Error ? err.message : "The plan could not be kept."),
      );
    }, 800);
    return () => clearTimeout(t);
  }, [book]);

  /* The rower's own rows in the range, a moment after the dates stop
   * moving (each arrow is a new range). */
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
  if (!book || !plan || !laid) return null;
  const split = parseSplit(plan.pace);
  const rest = split ? restSplit(plan.goal, split, rowed?.days ?? {}, plan.from, plan.to) : null;
  const daysOn = laid.days.filter((d) => d.plan > 0).length;
  const edit = (f: (p: MPlan) => MPlan) => setBook((b) => (b ? { ...b, plans: b.plans.map((p) => (p.id === b.active ? f(p) : p)) } : b));
  const own = plan.range === "own";
  const pick = (k: Exclude<RangeKind, "own">) => {
    const [f, t] = rangeOf(k, today);
    edit((p) => inRange({ ...p, range: k, from: f, to: t }));
  };
  const setFrom = (d: string) => edit((p) => inRange({ ...p, range: "own", from: d, to: p.to < d ? d : p.to }));
  const setTo = (d: string) => edit((p) => inRange({ ...p, range: "own", to: d, from: p.from > d ? d : p.from }));
  const line = say(laid, plan);

  /* THE BOOK: a plan picked, a new one, the one at work let go. */
  const open = (id: string) => {
    setEditing(null);
    setSure(false);
    setBook((b) => (b ? { ...b, active: id } : b));
  };
  const add = () => {
    const p = freshPlan(today);
    setEditing(null);
    setSure(false);
    setBook((b) => (b && b.plans.length < MAX_PLANS ? { active: p.id, plans: [...b.plans, p] } : b));
  };
  const drop = () => {
    if (!sure) return setSure(true);
    setSure(false);
    setEditing(null);
    setBook((b) => {
      if (!b || b.plans.length < 2) return b;
      const plans = b.plans.filter((p) => p.id !== b.active);
      return { active: plans[0].id, plans };
    });
  };

  /* A TAP turns a day to come off, or back on; the open days spread again. */
  const onDay = (d: PlanDay) => {
    buzz.tick();
    edit((p) => setDay(p, d.day, d.off ? null : "off"));
  };
  /* A HOLD opens its number in place. */
  const onHold = (d: PlanDay) => {
    buzz.tap();
    setEditing(d.day);
  };
  /* What was typed in the square: nothing or 0 is the day off; the number it
   * already had changes nothing; anything else is the rower's own. */
  const onTyped = (d: PlanDay, digits: string) => {
    /* Another square may have been held open as this one was left. */
    setEditing((e) => (e === d.day ? null : e));
    const m = Number(digits || "0");
    if (m === 0) edit((p) => setDay(p, d.day, "off"));
    else if (m !== d.plan || d.off) edit((p) => setDay(p, d.day, m));
  };

  return (
    <>
      <Eye style={{ marginTop: 0 }} left="Planner" right="In development · only you" />
      {/* THE PLANS: one chip each, the one at work filled; + NEW for another. */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {book.plans.map((p) => (
          <Chip key={p.id} label={planName(p)} on={p.id === book.active} onPress={() => open(p.id)} />
        ))}
        {book.plans.length < MAX_PLANS ? <Chip label="+ New" on={false} onPress={add} /> : null}
      </View>
      <Lead value={fmtInt(laid.left)} unit="m to go">
        {`${shortDate(plan.from)} – ${shortDate(plan.to)} · ${daysOn} ${daysOn === 1 ? "day" : "days"} of rowing left`}
      </Lead>
      <View style={{ marginTop: 18 }}>
        <Ledger cells={[[fmtK(plan.goal), "Goal"], [fmtK(laid.rowed), "Rowed"]]} />
      </View>
      {saveErr ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{saveErr}</Text> : null}
      {readErr ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{readErr} The plan counts nothing rowed until they are.</Text> : null}

      {/* THE CALENDAR, first; the one hint line in its head. */}
      <Eye left="The days" right="Tap: off or on · Hold: meters" />
      <Calendar days={laid.days} editing={editing} onDay={onDay} onHold={onHold} onTyped={onTyped} />
      {line ? <Text style={note()}>{line}</Text> : null}
      {Object.keys(plan.set).length || plan.off.length ? (
        <View style={{ marginTop: 16 }}>
          <Ctl label="Every day back on" onPress={() => edit((p) => ({ ...p, set: {}, off: [] }))} />
        </View>
      ) : null}

      {/* THE GOAL: meters and pace, the dates, the spacing, under one head. */}
      <Eye left="The goal" />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={labelStyle(0)}>Meters</Text>
          <MetersField label="Goal" value={plan.goal} onCommit={(m) => edit((p) => ({ ...p, goal: m }))} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={labelStyle(0)}>Pace · optional</Text>
          <PaceField value={plan.pace} onCommit={(v) => edit((p) => ({ ...p, pace: v }))} />
        </View>
      </View>
      {split && rest !== null ? <Text style={note()}>{rest < 60 ? "Out of reach on the rows so far." : `The rest at ${splitClock(rest)} to average it.`}</Text> : null}

      <Text style={labelStyle()}>Dates</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {RANGES.map(([k, label]) => (
          <Chip key={k} label={label} on={plan.range === k} onPress={() => pick(k)} />
        ))}
        <Chip label="Own dates" on={own} onPress={() => edit((p) => ({ ...p, range: "own" }))} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 12 }}>
        <DateBox label="From" value={plan.from} step={own} onChange={setFrom} />
        <View style={{ paddingBottom: own ? 18 : 12 }}>
          <ChevronIcon right size={14} color={C.gray} />
        </View>
        <DateBox label="To" value={plan.to} step={own} onChange={setTo} />
      </View>

      <Text style={labelStyle()}>Spacing</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <Chip label="Even" on={plan.step === 0} onPress={() => edit((p) => ({ ...p, step: 0 }))} />
        <Chip label="In steps of" on={plan.step > 0} onPress={() => edit((p) => ({ ...p, step: p.step > 0 ? p.step : DEFAULT_STEP }))} />
        {plan.step > 0 ? (
          <View style={{ width: 110 }}>
            <MetersField label="Steps of" value={plan.step} onCommit={(m) => edit((p) => ({ ...p, step: m }))} />
          </View>
        ) : null}
      </View>

      {book.plans.length > 1 ? (
        <View style={{ marginTop: 32 }}>
          <Ctl label={sure ? `Delete ${planName(plan)}? Tap again` : "Delete this plan"} onPress={drop} />
        </View>
      ) : null}
    </>
  );
}

const note = () => ({ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 10 }) as const;

/* What the spread could not do, in a line; nothing when it adds up. */
function say(laid: ReturnType<typeof layOut>, plan: MPlan): string {
  if (laid.left === 0) return "The goal is rowed.";
  if (laid.planned < laid.left) return `${fmtInt(laid.left - laid.planned)} m have no day. Tap an OFF day to bring it back.`;
  if (laid.planned > laid.left && plan.step === 0) return `Your days add up to ${fmtInt(laid.planned)} m, over the goal.`;
  return "";
}

/* A WEEK TO A LINE, Sunday first: the days before the range are blank. ONE
 * NUMBER A DAY: rowed on a day gone and on today once rowed (on the wash);
 * planned on a day to come, in the accent when it is the rower's own. OFF
 * is a day turned off; a dash, a day gone with nothing rowed. Today is
 * ringed. */
function Calendar({ days, editing, onDay, onHold, onTyped }: { days: PlanDay[]; editing: string | null; onDay: (d: PlanDay) => void; onHold: (d: PlanDay) => void; onTyped: (d: PlanDay, digits: string) => void }) {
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
          {w.map((d, j) => (d ? <Cell key={d.day} d={d} editing={editing === d.day} onPress={() => onDay(d)} onHold={() => onHold(d)} onTyped={(t) => onTyped(d, t)} /> : <View key={j} style={{ flex: 1 }} />))}
        </View>
      ))}
    </View>
  );
}

const cellBox = (d: PlanDay, done: boolean) => ({ flex: 1, minHeight: 52, paddingVertical: 6, alignItems: "center", borderWidth: d.when === "today" ? 2 : 0, borderColor: C.ink, backgroundColor: done && d.rowed ? C.wash : undefined }) as const;

function Cell({ d, editing, onPress, onHold, onTyped }: { d: PlanDay; editing: boolean; onPress: () => void; onHold: () => void; onTyped: (digits: string) => void }) {
  const done = d.when === "past" || (d.when === "today" && d.rowed > 0);
  const big = done ? (d.rowed ? fmtK(d.rowed) : "—") : d.off ? "OFF" : d.plan ? fmtK(d.plan) : "REST";
  const color = done ? (d.rowed ? C.ink : C.gray) : d.off || !d.plan ? C.gray : d.own ? C.accent : C.ink;
  const date = <Text style={mono(9, false, C.gray, 0.05)}>{Number(d.day.slice(8, 10))}</Text>;
  if (editing) return <EditCell d={d} date={date} onTyped={onTyped} />;
  const label = `${longDate(d.day)}. ${done ? (d.rowed ? `Rowed ${fmtInt(d.rowed)} meters` : "Nothing rowed") : d.off ? "Off. Tap to turn it on" : `${fmtInt(d.plan)} meters${d.own ? ", your own number" : ""}. Tap to turn it off, hold to change the meters`}`;
  return (
    <Pressable
      accessibilityRole={done ? "text" : "button"}
      accessibilityLabel={label}
      accessibilityActions={done ? undefined : [{ name: "longpress", label: "Change the meters" }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === "longpress" && onHold()}
      disabled={done}
      onPress={onPress}
      onLongPress={onHold}
      delayLongPress={HOLD_MS}
      style={({ pressed }) => [cellBox(d, done), { opacity: pressed ? 0.6 : 1 }]}
    >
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
const labelStyle = (top = 18) => [mono(10, false, C.gray, 0.14), { marginTop: top, marginBottom: 6 }];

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
    <TextInput accessibilityLabel={`${label}, in meters`} value={digits ? fmtInt(Number(digits)) : ""} onChangeText={(t) => setDigits(t.replace(/\D/g, "").replace(/^0+/, "").slice(0, 7))} onBlur={done} onSubmitEditing={done} keyboardType="number-pad" returnKeyType="done" placeholder="200,000" placeholderTextColor={C.gray} style={[field(), WEB_NO_RING]} />
  );
}

/* A DAY, HALF THE LINE (owner, 2026-12-09: "the to and the from date is
 * like on 2 different lines. This probably could be side by side"): the
 * label and the weekday over the date. Under OWN DATES the two squares
 * move it a day: the chip's square and ink rule with the app's own chevron
 * (owner, 2026-11-29, of the arrow glyphs they replace: "some weird iPhone
 * left or right buttons"); under a chip the dates are set, and only read. */
function DateBox({ label, value, step, onChange }: { label: string; value: string; step: boolean; onChange: (d: string) => void }) {
  const arrow = (n: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${n < 0 ? "a day earlier" : "a day later"}`} hitSlop={6} onPress={() => onChange(addDays(value, n))} style={({ pressed }) => ({ width: 32, height: 32, borderWidth: 2, borderColor: C.ink, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? C.ink : "transparent" })}>
      {({ pressed }) => <ChevronIcon right={n > 0} size={16} color={pressed ? C.paper : C.ink} />}
    </Pressable>
  );
  return (
    <View style={{ flex: 1, borderBottomWidth: 1, borderColor: C.line, paddingBottom: 8 }}>
      <Text style={mono(10, false, C.gray, 0.14)}>{`${label} · ${longDate(value).split(" · ")[0]}`}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6, gap: 6 }}>
        {step ? arrow(-1) : null}
        <Text accessibilityLiveRegion="polite" numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink, textAlign: step ? "center" : "left", fontVariant: ["tabular-nums"] }}>
          {shortDate(value)}
        </Text>
        {step ? arrow(1) : null}
      </View>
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
