import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { api, edits, type SocialSettings } from "../api";
import { PlusIcon } from "../icons";
import { useSession } from "../session";
import { C, F } from "../theme";
import { BigBtn } from "../ui";
import { Sheet } from "./Social";

/* FINISH SETTING UP YOUR PROFILE (owner, 2026-12-01). The first touch
 * makes a rower from a name alone (the join's nameOnly: the overall board,
 * "X"). Set up is a board picked, Men or Women, the join's "M" or "F"; the
 * rest here is optional. Until then the + brings them here (App.tsx), and
 * their own profile carries the card that opens this. */
export const isSetUp = (division: string | undefined | null): boolean => division === "M" || division === "F";

/* WHAT A NEW ROWER LANDS ON, FOR A REPLAY (owner, 2026-12-01: "I then need to be able to see what
 * it looks like on the gallery, like once you finish the first touch"): a replayed first touch
 * ends on his own profile drawn as a new rower's, the card and the first-row callout over an
 * empty grid, until he ends it (its chip) or leaves the profile. */
let demo = false;
const demoSubs = new Set<() => void>();
export function setNewRowerDemo(v: boolean) {
  demo = v;
  demoSubs.forEach((f) => f());
}
export function useNewRowerDemo(): boolean {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((x) => x + 1);
    demoSubs.add(f);
    return () => {
      demoSubs.delete(f);
    };
  }, []);
  return demo;
}

const WEB_NO_RING = (Platform.OS === "web" ? { outlineStyle: "none" } : {}) as object;
const HANDLE = /^@?[a-zA-Z0-9._]{1,30}$/;

/* The card on their own profile, over the rows. */
export function SetupCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Finish setting up your profile" onPress={onPress} style={({ pressed }) => ({ marginHorizontal: 16, marginTop: 4, marginBottom: 12, padding: 18, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 20, color: C.ink }}>Finish setting up your profile</Text>
      <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 6 }}>Pick your board to start logging.</Text>
      <View style={{ alignSelf: "flex-start", marginTop: 14, height: 40, paddingHorizontal: 18, borderRadius: 12, borderCurve: "continuous", justifyContent: "center", backgroundColor: C.accent }}>
        <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.onAccent }}>Set up</Text>
      </View>
    </Pressable>
  );
}

/* Set up, no rows yet: where the first one is logged (owner, 2026-12-01:
 * point at the + at the top; a press opens the log). */
export function FirstRowCallout({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Log your first row" onPress={onPress} style={({ pressed }) => ({ marginHorizontal: 16, marginTop: 4, padding: 18, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, flexDirection: "row", alignItems: "center", gap: 14, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: C.accent }}>
        <PlusIcon color={C.onAccent} size={26} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.black, fontSize: 20, color: C.ink }}>Log your first row</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 4 }}>Tap here, or the + at the top.</Text>
      </View>
    </Pressable>
  );
}

/* The panel: the board, required, two big buttons; then four optional
 * lines, read and saved the way Settings' AccountPage reads them. One
 * SAVE: the board (and the handle) by the join, the rest by the settings. */
export function SetupSheet({ onClose }: { onClose: () => void }) {
  const { me, refresh } = useSession();
  const [div, setDiv] = useState<"M" | "F" | null>(isSetUp(me.me?.division) ? (me.me!.division as "M" | "F") : null);
  const [ig, setIg] = useState(me.me?.instagram ?? "");
  const [born, setBorn] = useState("");
  const [ft, setFt] = useState("");
  const [inch, setInch] = useState("");
  const [lb, setLb] = useState("");
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  /* What is already kept fills the lines in. */
  useEffect(() => {
    let on = true;
    api<{ settings: SocialSettings }>("/api/row100k/app/settings").then(
      ({ settings: s }) => {
        if (!on) return;
        const inches = s.heightCm ? Math.round(s.heightCm / 2.54) : 0;
        if (inches) {
          setFt((v) => v || String(Math.floor(inches / 12)));
          setInch((v) => v || String(inches % 12));
        }
        if (s.weightKg) setLb((v) => v || String(Math.round(s.weightKg! * 2.2046)));
        if (s.birthday) setBorn((v) => v || `${s.birthday!.slice(5, 7)}/${s.birthday!.slice(8, 10)}/${s.birthday!.slice(0, 4)}`);
      },
      () => null,
    );
    return () => {
      on = false;
    };
  }, []);

  const save = async () => {
    if (!div || !me.me) return;
    const b = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(born.trim());
    if (born.trim() && !b) return setBad("Birthday as month/day/year: 04/23/1994.");
    const cleanIg = ig.trim().replace(/^@+/, "");
    if (cleanIg && !HANDLE.test(cleanIg)) return setBad("That Instagram handle does not look right.");
    const total = (Number(ft) || 0) * 12 + (Number(inch) || 0);
    const body: Record<string, unknown> = {};
    if (total > 0) body.heightCm = Math.round(total * 2.54);
    if (Number(lb) > 0) body.weightKg = Math.round((Number(lb) / 2.2046) * 10) / 10;
    if (b) body.birthday = `${b[3]}-${b[1].padStart(2, "0")}-${b[2].padStart(2, "0")}`;
    setBad("");
    setBusy(true);
    try {
      await api("/api/row100k/join", { body: { displayName: me.me.displayName, instagram: cleanIg, division: div } });
      if (Object.keys(body).length) await api("/api/row100k/app/settings", { body });
      edits.n++;
      await refresh();
      onClose();
    } catch (err) {
      setBad(err instanceof Error ? err.message : "That did not save.");
    }
    setBusy(false);
  };

  const field = { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderCurve: "continuous", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontFamily: F.sans, fontSize: 16, color: C.ink } as const;
  const label = (t: string) => <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.gray, marginTop: 14, marginBottom: 6 }}>{t}</Text>;
  const board = (v: "M" | "F", t: string) => {
    const on = div === v;
    return (
      <Pressable key={v} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={t} onPress={() => setDiv(v)} style={({ pressed }) => ({ flex: 1, height: 64, borderRadius: 18, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: on ? C.accent : C.tint, borderWidth: 2, borderColor: on ? C.accent : C.line, opacity: pressed ? 0.75 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 20, color: on ? C.onAccent : C.ink }}>{t}</Text>
      </Pressable>
    );
  };

  return (
    <Sheet title="SET UP YOUR PROFILE" onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 520 }} contentContainerStyle={{ paddingTop: 10, paddingBottom: 4 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ink, marginBottom: 10 }}>Your board</Text>
        <View style={{ flexDirection: "row", gap: 12 }}>
          {board("M", "Men")}
          {board("F", "Women")}
        </View>

        <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ink, marginTop: 24 }}>
          Optional <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.gray }}>· only you see these</Text>
        </Text>
        {label("Birthday")}
        <TextInput accessibilityLabel="Birthday, month, day, year, optional" value={born} onChangeText={setBorn} keyboardType="numbers-and-punctuation" placeholder="MM/DD/YYYY" placeholderTextColor={C.gray} style={[field, WEB_NO_RING]} />
        {label("Instagram")}
        <TextInput accessibilityLabel="Instagram handle, optional" value={ig} onChangeText={setIg} autoCapitalize="none" autoCorrect={false} maxLength={31} placeholder="@yourhandle" placeholderTextColor={C.gray} style={[field, WEB_NO_RING]} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            {label("Height · ft")}
            <TextInput accessibilityLabel="Height, feet, optional" value={ft} onChangeText={(t) => setFt(t.replace(/\D/g, "").slice(0, 1))} keyboardType="number-pad" placeholder="5" placeholderTextColor={C.gray} style={[field, WEB_NO_RING]} />
          </View>
          <View style={{ flex: 1 }}>
            {label("in")}
            <TextInput accessibilityLabel="Height, inches, optional" value={inch} onChangeText={(t) => setInch(t.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" placeholder="10" placeholderTextColor={C.gray} style={[field, WEB_NO_RING]} />
          </View>
          <View style={{ flex: 1.3 }}>
            {label("Weight · lb")}
            <TextInput accessibilityLabel="Weight in pounds, optional" value={lb} onChangeText={(t) => setLb(t.replace(/\D/g, "").slice(0, 3))} keyboardType="number-pad" placeholder="180" placeholderTextColor={C.gray} style={[field, WEB_NO_RING]} />
          </View>
        </View>
      </ScrollView>
      {bad ? <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.accent, marginTop: 10 }}>{bad}</Text> : null}
      <View style={{ marginTop: 14 }}>
        <BigBtn label={div ? "Save" : "Pick your board"} disabled={!div} busy={busy} onPress={save} />
      </View>
    </Sheet>
  );
}
