import AsyncStorage from "@react-native-async-storage/async-storage";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, Text, View, type ScrollViewInstance, type NativeScrollEvent, type NativeSyntheticEvent, type TextStyle } from "react-native";
import { buzz } from "./buzz";
import { sheetLook, useWide } from "./layout";
import { mono } from "./site";
import { C, F } from "./theme";
import { BigBtn, holdTouches, useModalHold } from "./ui";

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
 * SET UP sheet (ProfileSetup.tsx). Each is one closed line until tapped;
 * see "one line each" below. */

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

/* ---- one line each, the wheels only when opened ----------------------- */

/* CLOSED UNTIL TAPPED (owner, 2026-12-01: "It's good that they're now
 * pickers, but ... I don't need them open all the time. Also, if I
 * accidentally scroll on some of them, then it changes it ... it's got to be
 * something that I open up and close, like whenever I'm done inserting it
 * ... These three menus for these pickers, scroll pickers, can't be open on
 * top of each other"). Each is one line, its name and its value (or ADD);
 * a tap raises a sheet with the wheels, the unit switch and CLEAR, and DONE
 * puts it down. The page scrolling past never touches a wheel, and only one
 * sheet is up at a time. */

let openKey = 0;
let nextKey = 1;
const openSubs = new Set<() => void>();
function useOpen(): [boolean, (on: boolean) => void] {
  const key = useRef(0);
  if (!key.current) key.current = nextKey++;
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((x) => x + 1);
    openSubs.add(f);
    return () => {
      openSubs.delete(f);
      if (openKey === key.current) openKey = 0;
    };
  }, []);
  const set = (on: boolean) => {
    const k = on ? key.current : openKey === key.current ? 0 : openKey;
    if (k === openKey) return;
    openKey = k;
    openSubs.forEach((g) => g());
  };
  return [openKey === key.current, set];
}

const labelLook = (): TextStyle => mono(10, false, C.gray, 0.14);

/* The closed line: the name on the left, the value (or ADD) on the right. */
function Field({ title, titleStyle, shown, onOpen }: { title: string; titleStyle?: TextStyle; shown: string | null; onOpen: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${shown ?? "not set"}`}
      accessibilityHint={`Opens the ${title.toLowerCase()} picker`}
      onPress={onOpen}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 52, marginTop: 8, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={titleStyle ?? labelLook()}>{title}</Text>
      <Text numberOfLines={1} style={{ fontFamily: shown ? F.bold : F.semi, fontSize: 16, color: shown ? C.ink : C.accent, fontVariant: ["tabular-nums"] }}>
        {shown ?? "Add"}
      </Text>
    </Pressable>
  );
}

/* The opened sheet. It holds its own value while the wheels move; DONE
 * gives it back (a first value too, the one shown, when there was none). A
 * tap on the shade, or Back, puts it down keeping what was moved, and
 * nothing if nothing was. CLEAR empties the line and puts it down. */
function Pick<T extends string | number>({
  title,
  value,
  start,
  show,
  units,
  onChange,
  onClose,
  wheels,
}: {
  title: string;
  value: T | null;
  start: () => T;
  show: (v: T) => string;
  units?: ReactNode;
  onChange: (v: T | null) => void;
  onClose: () => void;
  wheels: (v: T, set: (v: T) => void) => ReactNode;
}) {
  const [draft, setDraft] = useState<T>(() => value ?? start());
  const moved = useRef(false);
  const set = (v: T) => {
    moved.current = true;
    setDraft(v);
  };
  const close = (keep: boolean) => {
    if ((keep || moved.current) && draft !== value) onChange(draft);
    onClose();
  };
  useModalHold();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
  }, [a]);
  const wide = useWide();
  const look = sheetLook(wide);
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close(false)}>
      <View {...holdTouches} style={look.frame}>
        <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.5)", opacity: a }}>
          <Pressable accessibilityLabel="Close" onPress={() => close(false)} style={{ flex: 1 }} />
        </Animated.View>
        <Animated.View style={[{ backgroundColor: C.paper, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 20, paddingTop: 18, paddingBottom: wide ? 14 : 34, width: "100%", maxWidth: 560, alignSelf: "center", opacity: wide ? a : 1, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [look.rise, 0] }) }] }, look.card]}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", borderBottomWidth: 1, borderColor: C.ink, paddingBottom: 8, marginBottom: 6 }}>
            <Text style={mono(11, true)}>{title}</Text>
            <Text numberOfLines={1} style={[mono(11, false, C.gray), { flexShrink: 1, marginLeft: 12 }]}>
              {show(draft)}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44, marginBottom: 8 }}>
            {units ?? <View />}
            {value != null ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Clear ${title.toLowerCase()}`}
                onPress={() => {
                  onChange(null);
                  onClose();
                }}
                hitSlop={12}
              >
                <Text style={mono(10, true, C.accent, 0.12)}>Clear</Text>
              </Pressable>
            ) : null}
          </View>
          {wheels(draft, set)}
          <View style={{ marginTop: 18 }}>
            <BigBtn label="Done" onPress={() => close(true)} />
          </View>
        </Animated.View>
      </View>
    </Modal>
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
const ymd = (v: string | null) => {
  const m = v ? /^(\d{4})-(\d{2})-(\d{2})/.exec(v) : null;
  return m ? { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) } : null;
};
const showBirthday = (v: string) => {
  const p = ymd(v);
  return p ? `${MONTHS[p.mo - 1]} ${p.d}, ${p.y}` : v;
};

/* Month, day, year; `value` is YYYY-MM-DD or null (none given). */
export function BirthdayPicker({ value, onChange, titleStyle }: { value: string | null; onChange: (v: string | null) => void; titleStyle?: TextStyle }) {
  const [open, setOpen] = useOpen();
  const p = ymd(value);
  return (
    <>
      <Field title="Birthday" titleStyle={titleStyle} shown={p ? showBirthday(value!) : null} onOpen={() => setOpen(true)} />
      {open ? <Pick<string> title="Birthday" value={p ? value : null} start={() => "1995-01-01"} show={showBirthday} onChange={onChange} onClose={() => setOpen(false)} wheels={(v, set) => <BirthdayWheels value={v} onChange={set} />} /> : null}
    </>
  );
}

/* The sheet alone, for a page that draws its own line: race day 2's
 * white-on-black sign-up (screens/RaceDay.tsx; owner, 2026-12-10: "we used
 * to have like a calendar that was brought up whenever we put in our
 * birthday ... Let's have a calendar entry"). */
export function BirthdaySheet({ value, onChange, onClose }: { value: string | null; onChange: (v: string | null) => void; onClose: () => void }) {
  return <Pick<string> title="Birthday" value={ymd(value) ? value : null} start={() => "1995-01-01"} show={showBirthday} onChange={onChange} onClose={onClose} wheels={(v, set) => <BirthdayWheels value={v} onChange={set} />} />;
}
export { showBirthday };

function BirthdayWheels({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const thisYear = new Date().getFullYear();
  const years = useRef<string[]>([]);
  if (!years.current.length) for (let y = FIRST_YEAR; y <= thisYear; y++) years.current.push(String(y));
  const { y, mo, d } = ymd(value) ?? { y: 1995, mo: 1, d: 1 };
  const dim = daysIn(y, mo);
  const days = Array.from({ length: dim }, (_, i) => String(i + 1));
  const put = (ny: number, nm: number, nd: number) => onChange(`${ny}-${pad2(nm)}-${pad2(Math.min(nd, daysIn(ny, nm)))}`);
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Wheel label="Birthday, month" items={MONTHS} index={mo - 1} onIndex={(i) => put(y, i + 1, d)} flex={1.1} />
      <Wheel label="Birthday, day" items={days} index={Math.min(d, dim) - 1} onIndex={(i) => put(y, mo, i + 1)} flex={0.8} />
      <Wheel label="Birthday, year" items={years.current} index={y - FIRST_YEAR} onIndex={(i) => put(FIRST_YEAR + i, mo, d)} flex={1.1} />
    </View>
  );
}

/* ---- height ----------------------------------------------------------- */

const FT = [3, 4, 5, 6, 7];
const FT_ITEMS = FT.map((f) => `${f} ft`);
const IN_ITEMS = Array.from({ length: 12 }, (_, i) => `${i} in`);
const CM_LO = 100;
const CM_HI = 230;
const CM_ITEMS = Array.from({ length: CM_HI - CM_LO + 1 }, (_, i) => `${CM_LO + i} cm`);
const showHeight = (cm: number, unit: Units["height"]) => {
  if (unit === "cm") return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
};

/* `value` in centimeters, or null. Feet and inches, or centimeters. */
export function HeightPicker({ value, onChange, titleStyle }: { value: number | null; onChange: (cm: number | null) => void; titleStyle?: TextStyle }) {
  const [u, setU] = useUnits();
  const [open, setOpen] = useOpen();
  return (
    <>
      <Field title="Height" titleStyle={titleStyle} shown={value != null ? showHeight(value, u.height) : null} onOpen={() => setOpen(true)} />
      {open ? (
        <Pick<number>
          title="Height"
          value={value}
          start={() => (u.height === "cm" ? 175 : 178)}
          show={(v) => showHeight(v, u.height)}
          units={<UnitSwitch label="Height unit" value={u.height} options={[["ft", "ft/in"], ["cm", "cm"]]} onChange={(v) => setU({ height: v })} />}
          onChange={onChange}
          onClose={() => setOpen(false)}
          wheels={(v, set) => <HeightWheels cm={v} unit={u.height} onChange={set} />}
        />
      ) : null}
    </>
  );
}

function HeightWheels({ cm, unit, onChange }: { cm: number; unit: Units["height"]; onChange: (cm: number) => void }) {
  const inches = Math.round(cm / 2.54);
  const ft = Math.max(FT[0], Math.min(FT[FT.length - 1], Math.floor(inches / 12)));
  const inch = inches - Math.floor(inches / 12) * 12;
  const fromIn = (total: number) => onChange(Math.round(total * 2.54));
  return unit === "ft" ? (
    <View key="ft" style={{ flexDirection: "row", gap: 8 }}>
      <Wheel label="Height, feet" items={FT_ITEMS} index={ft - FT[0]} onIndex={(i) => fromIn(FT[i] * 12 + inch)} />
      <Wheel label="Height, inches" items={IN_ITEMS} index={inch} onIndex={(i) => fromIn(ft * 12 + i)} />
    </View>
  ) : (
    <View key="cm" style={{ flexDirection: "row" }}>
      <Wheel label="Height, centimeters" items={CM_ITEMS} index={Math.round(cm) - CM_LO} onIndex={(i) => onChange(CM_LO + i)} />
    </View>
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
const showWeight = (kg: number, unit: Units["weight"]) => {
  if (unit === "lb") return `${Math.round(kg * LB_PER_KG)} lb`;
  const half = Math.round(kg * 2) / 2;
  return `${half % 1 ? half.toFixed(1) : String(half)} kg`;
};

/* `value` in kilograms (kept to a tenth, as before), or null. */
export function WeightPicker({ value, onChange, titleStyle }: { value: number | null; onChange: (kg: number | null) => void; titleStyle?: TextStyle }) {
  const [u, setU] = useUnits();
  const [open, setOpen] = useOpen();
  return (
    <>
      <Field title="Weight" titleStyle={titleStyle} shown={value != null ? showWeight(value, u.weight) : null} onOpen={() => setOpen(true)} />
      {open ? (
        <Pick<number>
          title="Weight"
          value={value}
          start={() => (u.weight === "kg" ? 75 : Math.round((170 / LB_PER_KG) * 10) / 10)}
          show={(v) => showWeight(v, u.weight)}
          units={<UnitSwitch label="Weight unit" value={u.weight} options={[["lb", "lb"], ["kg", "kg"]]} onChange={(v) => setU({ weight: v })} />}
          onChange={onChange}
          onClose={() => setOpen(false)}
          wheels={(kg, set) => (
            <View key={u.weight} style={{ flexDirection: "row" }}>
              {u.weight === "lb" ? (
                <Wheel label="Weight, pounds" items={LB_ITEMS} index={Math.round(kg * LB_PER_KG) - LB_LO} onIndex={(i) => set(Math.round(((LB_LO + i) / LB_PER_KG) * 10) / 10)} />
              ) : (
                <Wheel label="Weight, kilograms" items={KG_ITEMS} index={Math.round((kg - KG_LO) * 2)} onIndex={(i) => set(KG_LO + i / 2)} />
              )}
            </View>
          )}
        />
      ) : null}
    </>
  );
}
