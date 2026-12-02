import AsyncStorage from "@react-native-async-storage/async-storage";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View, type ScrollViewInstance, type NativeScrollEvent, type NativeSyntheticEvent, type TextStyle } from "react-native";
import { buzz } from "./buzz";
import { mono } from "./site";
import { C, F } from "./theme";

/* BIRTHDAY, HEIGHT AND WEIGHT ARE PICKED, NOT TYPED (owner, 2026-12-01: "My
 * birthday on my account edit screen is still a text field ... It should be
 * a date entry. And the 6 foot 0 inches should probably be like one of those
 * scroll bars, right? And then weights needs to be able to be put in
 * kilograms or pounds. And feet should probably be able to be put in
 * centimeters, right? We need both those metrics there").
 *
 * Plain React Native: a column that scrolls and snaps to its line, the one
 * in the band is the value. No date picker from a package, since an update
 * reaches the phone as script only and the builds out there have none. What
 * is kept stays metric, as the site keeps it (heightCm, weightKg, birthday
 * YYYY-MM-DD); the units are only how this phone shows them, and the phone
 * remembers the ones picked. Used by Settings' ACCOUNT and the first-touch
 * SET UP sheet (ProfileSetup.tsx). */

const ROW = 44;
const SHOW = 5;
const PAD = ((SHOW - 1) / 2) * ROW;

/* ---- the units, remembered on this phone ------------------------------ */

export type Units = { height: "ft" | "cm"; weight: "lb" | "kg" };
const UNITS_KEY = "row.units.v1";
let units: Units = { height: "ft", weight: "lb" };
let unitsRead = false;
const unitSubs = new Set<() => void>();
export function useUnits(): [Units, (u: Partial<Units>) => void] {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((x) => x + 1);
    unitSubs.add(f);
    if (!unitsRead) {
      unitsRead = true;
      AsyncStorage.getItem(UNITS_KEY)
        .then((raw) => {
          if (!raw) return;
          const got = JSON.parse(raw) as Partial<Units>;
          units = { height: got.height === "cm" ? "cm" : "ft", weight: got.weight === "kg" ? "kg" : "lb" };
          unitSubs.forEach((g) => g());
        })
        .catch(() => null);
    }
    return () => {
      unitSubs.delete(f);
    };
  }, []);
  const set = (u: Partial<Units>) => {
    units = { ...units, ...u };
    unitSubs.forEach((g) => g());
    AsyncStorage.setItem(UNITS_KEY, JSON.stringify(units)).catch(() => null);
  };
  return [units, set];
}

/* ---- one wheel -------------------------------------------------------- */

const Line = memo(function Line({ label, far, i, onPick }: { label: string; far: number; i: number; onPick: (i: number) => void }) {
  return (
    <Pressable onPress={() => onPick(i)} style={{ height: ROW, alignItems: "center", justifyContent: "center" }}>
      <Text numberOfLines={1} style={{ fontFamily: far === 0 ? F.bold : F.sans, fontSize: far === 0 ? 21 : far === 1 ? 17 : 15, color: far === 0 ? C.ink : far === 1 ? C.soft : C.gray, fontVariant: ["tabular-nums"] }}>
        {label}
      </Text>
    </Pressable>
  );
});

/* A column of `items`; `index` is the one in the band. It tells `onIndex`
 * only when the rower moves it and it comes to rest; a value changed from
 * outside rolls it there without a word back. A tap on a line rolls to it.
 * For a screen reader it is one adjustable control, up and down a line. */
export function Wheel({ items, index, onIndex, label, flex = 1 }: { items: string[]; index: number; onIndex: (i: number) => void; label: string; flex?: number }) {
  const ref = useRef<ScrollViewInstance>(null);
  const last = items.length - 1;
  const clamp = (i: number) => Math.max(0, Math.min(last, i));
  const [at, setAt] = useState(clamp(index));
  const y = useRef(clamp(index) * ROW);
  const shown = useRef(clamp(index));
  const dragging = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const want = useRef(index);
  want.current = index;
  const tell = useRef(onIndex);
  tell.current = onIndex;

  /* A value from outside (a unit switched, a day past the month's end). */
  useEffect(() => {
    const i = clamp(index);
    if (i === shown.current) return;
    shown.current = i;
    y.current = i * ROW;
    setAt(i);
    ref.current?.scrollTo({ y: i * ROW, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, last]);
  /* Gone, or not yet rolled to its value: a scroll then is the browser
   * laying the column out or taking it down, never the rower, and says
   * nothing (it once put a cleared weight back at the wheel's top). */
  const alive = useRef(true);
  const placed = useRef(false);
  useEffect(
    () => () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const rest = () => {
    timer.current = null;
    if (!alive.current || dragging.current) return;
    const i = clamp(Math.round(y.current / ROW));
    if (Math.abs(y.current - i * ROW) > 1) {
      ref.current?.scrollTo({ y: i * ROW, animated: true });
      return;
    }
    shown.current = i;
    if (i !== want.current) tell.current(i);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!alive.current || !placed.current) return;
    y.current = e.nativeEvent.contentOffset.y;
    const i = clamp(Math.round(y.current / ROW));
    setAt((was) => {
      if (was !== i) buzz.tick();
      return i;
    });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(rest, 140);
  };
  const pick = (i: number) => ref.current?.scrollTo({ y: i * ROW, animated: true });

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[clamp(index)] }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        const i = clamp(index + (e.nativeEvent.actionName === "increment" ? 1 : -1));
        if (i !== index) onIndex(i);
      }}
      style={{ flex, height: ROW * SHOW }}
    >
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: PAD, height: ROW, borderRadius: 10, borderCurve: "continuous", backgroundColor: C.tint, borderWidth: 1, borderColor: C.line }} />
      <ScrollView
        ref={ref}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentOffset={{ x: 0, y: clamp(index) * ROW }}
        onLayout={() => {
          ref.current?.scrollTo({ y: shown.current * ROW, animated: false });
          y.current = shown.current * ROW;
          setTimeout(() => {
            placed.current = true;
          }, 60);
        }}
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onScrollEndDrag={() => {
          dragging.current = false;
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(rest, 140);
        }}
        contentContainerStyle={{ paddingVertical: PAD }}
      >
        {items.map((t, i) => (
          <Line key={i} label={t} i={i} far={Math.min(2, Math.abs(i - at))} onPick={pick} />
        ))}
      </ScrollView>
    </View>
  );
}

/* ---- the frame each one sits in -------------------------------------- */

const labelLook = (): TextStyle => mono(10, false, C.gray, 0.14);

/* The line's name, the unit switch beside it, CLEAR when there is a value
 * (each is optional), and ADD in place of the wheels when there is none. */
function Frame({ title, titleStyle, set, onClear, units, children, onAdd, addLabel }: { title: string; titleStyle?: TextStyle; set: boolean; onClear: () => void; units?: ReactNode; children: ReactNode; onAdd: () => void; addLabel: string }) {
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 18, marginBottom: 8, minHeight: 36 }}>
        <Text style={titleStyle ?? labelLook()}>{title}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          {units}
          {set ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${title.toLowerCase()}`} onPress={onClear} hitSlop={12}>
              <Text style={mono(10, true, C.accent, 0.12)}>Clear</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {set ? (
        children
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={addLabel} onPress={onAdd} style={({ pressed }) => ({ height: 52, borderRadius: 10, borderCurve: "continuous", borderWidth: 1, borderColor: C.line, backgroundColor: C.card, justifyContent: "center", paddingHorizontal: 14, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: F.semi, fontSize: 16, color: C.gray }}>{addLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

/* The two units, a small pill pair. */
function UnitSwitch<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.tint, padding: 2 }}>
      {options.map(([v, t]) => {
        const on = v === value;
        return (
          <Pressable key={v} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={t} onPress={() => onChange(v)} hitSlop={6} style={{ minWidth: 48, height: 32, paddingHorizontal: 10, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.accent : "transparent" }}>
            <Text style={mono(10, true, on ? C.onAccent : C.ink, 0.1)}>{t}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---- birthday --------------------------------------------------------- */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FIRST_YEAR = 1920;
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const pad2 = (n: number) => String(n).padStart(2, "0");

/* Month, day, year; `value` is YYYY-MM-DD or null (none given). */
export function BirthdayPicker({ value, onChange, titleStyle }: { value: string | null; onChange: (v: string | null) => void; titleStyle?: TextStyle }) {
  const thisYear = new Date().getFullYear();
  const years = useRef<string[]>([]);
  if (!years.current.length) for (let y = FIRST_YEAR; y <= thisYear; y++) years.current.push(String(y));
  const m = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
  const y = m ? Number(m[1]) : 1995;
  const mo = m ? Number(m[2]) : 1;
  const d = m ? Number(m[3]) : 1;
  const dim = daysIn(y, mo);
  const days = Array.from({ length: dim }, (_, i) => String(i + 1));
  const put = (ny: number, nm: number, nd: number) => onChange(`${ny}-${pad2(nm)}-${pad2(Math.min(nd, daysIn(ny, nm)))}`);
  return (
    <Frame title="Birthday" titleStyle={titleStyle} set={!!m} onClear={() => onChange(null)} onAdd={() => put(1995, 1, 1)} addLabel="Add your birthday">
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Wheel label="Birthday, month" items={MONTHS} index={mo - 1} onIndex={(i) => put(y, i + 1, d)} flex={1.1} />
        <Wheel label="Birthday, day" items={days} index={Math.min(d, dim) - 1} onIndex={(i) => put(y, mo, i + 1)} flex={0.8} />
        <Wheel label="Birthday, year" items={years.current} index={y - FIRST_YEAR} onIndex={(i) => put(FIRST_YEAR + i, mo, d)} flex={1.1} />
      </View>
    </Frame>
  );
}

/* ---- height ----------------------------------------------------------- */

const FT = [3, 4, 5, 6, 7];
const FT_ITEMS = FT.map((f) => `${f} ft`);
const IN_ITEMS = Array.from({ length: 12 }, (_, i) => `${i} in`);
const CM_LO = 100;
const CM_HI = 230;
const CM_ITEMS = Array.from({ length: CM_HI - CM_LO + 1 }, (_, i) => `${CM_LO + i} cm`);

/* `value` in centimeters, or null. Feet and inches, or centimeters. */
export function HeightPicker({ value, onChange, titleStyle }: { value: number | null; onChange: (cm: number | null) => void; titleStyle?: TextStyle }) {
  const [u, setU] = useUnits();
  const cm = value ?? 178;
  const inches = Math.round(cm / 2.54);
  const ft = Math.max(FT[0], Math.min(FT[FT.length - 1], Math.floor(inches / 12)));
  const inch = inches - Math.floor(inches / 12) * 12;
  const fromIn = (total: number) => onChange(Math.round(total * 2.54));
  return (
    <Frame
      title="Height"
      titleStyle={titleStyle}
      set={value != null}
      onClear={() => onChange(null)}
      onAdd={() => onChange(u.height === "cm" ? 175 : 178)}
      addLabel="Add your height"
      units={<UnitSwitch label="Height unit" value={u.height} options={[["ft", "ft/in"], ["cm", "cm"]]} onChange={(v) => setU({ height: v })} />}
    >
      {u.height === "ft" ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Wheel label="Height, feet" items={FT_ITEMS} index={ft - FT[0]} onIndex={(i) => fromIn(FT[i] * 12 + inch)} />
          <Wheel label="Height, inches" items={IN_ITEMS} index={inch} onIndex={(i) => fromIn(ft * 12 + i)} />
        </View>
      ) : (
        <View style={{ flexDirection: "row" }}>
          <Wheel label="Height, centimeters" items={CM_ITEMS} index={Math.round(cm) - CM_LO} onIndex={(i) => onChange(CM_LO + i)} />
        </View>
      )}
    </Frame>
  );
}

/* ---- weight ----------------------------------------------------------- */

const LB_LO = 60;
const LB_HI = 450;
const LB_ITEMS = Array.from({ length: LB_HI - LB_LO + 1 }, (_, i) => `${LB_LO + i} lb`);
const KG_LO = 27;
const KG_HI = 205;
/* Half a kilo a line. */
const KG_ITEMS = Array.from({ length: (KG_HI - KG_LO) * 2 + 1 }, (_, i) => `${(KG_LO + i / 2).toFixed(1)} kg`);
const LB_PER_KG = 2.2046;

/* `value` in kilograms (kept to a tenth, as before), or null. */
export function WeightPicker({ value, onChange, titleStyle }: { value: number | null; onChange: (kg: number | null) => void; titleStyle?: TextStyle }) {
  const [u, setU] = useUnits();
  const kg = value ?? 77;
  return (
    <Frame
      title="Weight"
      titleStyle={titleStyle}
      set={value != null}
      onClear={() => onChange(null)}
      onAdd={() => onChange(u.weight === "kg" ? 75 : Math.round((170 / LB_PER_KG) * 10) / 10)}
      addLabel="Add your weight"
      units={<UnitSwitch label="Weight unit" value={u.weight} options={[["lb", "lb"], ["kg", "kg"]]} onChange={(v) => setU({ weight: v })} />}
    >
      <View style={{ flexDirection: "row" }}>
        {u.weight === "lb" ? (
          <Wheel label="Weight, pounds" items={LB_ITEMS} index={Math.round(kg * LB_PER_KG) - LB_LO} onIndex={(i) => onChange(Math.round(((LB_LO + i) / LB_PER_KG) * 10) / 10)} />
        ) : (
          <Wheel label="Weight, kilograms" items={KG_ITEMS} index={Math.round((kg - KG_LO) * 2)} onIndex={(i) => onChange(KG_LO + i / 2)} />
        )}
      </View>
    </Frame>
  );
}
