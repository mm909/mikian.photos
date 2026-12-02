import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { api, edits, type SocialSettings } from "../api";
import { ERG_STEPS, ErgStepArt } from "../ergSteps";
import { BirthdayPicker, HeightPicker, WeightPicker } from "../pickers";
import { useSession } from "../session";
import { C, F } from "../theme";
import { BigBtn } from "../ui";
import { Sheet } from "./Social";

/* FINISH SETTING UP YOUR PROFILE (owner, 2026-12-01). The first touch
 * makes a rower from a name alone (the join's nameOnly: the overall board,
 * "X"). Set up is a board picked, Men or Women, the join's "M" or "F"; the
 * rest here is optional. Until then the + brings them here (App.tsx), and
 * their own profile carries a small FINISH SETTING UP that opens this. */
export const isSetUp = (division: string | undefined | null): boolean => division === "M" || division === "F";

/* WHAT A NEW ROWER LANDS ON, FOR A REPLAY (owner, 2026-12-01: "I then need to be able to see what
 * it looks like on the gallery, like once you finish the first touch"): a replayed first touch
 * ends on his own profile drawn as a new rower's, FINISH SETTING UP and LOG YOUR FIRST ROW in place of an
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

/* LOG YOUR FIRST ROW (owner, 2026-12-01: "this landing page can just be honestly like the log
 * instructions and also a call to manually log a row ... connect your erg on the monitor, press
 * this, tap this, select workouts, and then the buttons we can have is like connect to your
 * monitor or log by hand"). Setting up moved into the first touch, so a new rower's own empty
 * profile is the log's three steps, the same lines and pictures as its connect page
 * (ergSteps.tsx), then the two ways in: CONNECT TO YOUR MONITOR opens the log, which looks for
 * monitors as it opens; LOG BY HAND opens it on the form. Sized to sit under the profile's head
 * on a phone without a scroll. */
export function LogFirstRow({ onConnect, onByHand }: { onConnect: () => void; onByHand: () => void }) {
  return (
    <View style={{ marginHorizontal: 16, marginTop: 8, marginBottom: 16 }}>
      <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 28, color: C.ink, marginBottom: 2 }}>
        Log your first <Text style={{ color: C.accent }}>row</Text>
      </Text>
      {ERG_STEPS.map((line, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
          <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 28, color: C.accent, width: 18 }}>{i + 1}</Text>
          <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 15, lineHeight: 20, color: C.ink }}>{line}</Text>
          <ErgStepArt step={i as 0 | 1 | 2} height={48} />
        </View>
      ))}
      <View style={{ marginTop: 14, gap: 10 }}>
        <BigBtn label="Connect to your monitor" onPress={onConnect} />
        <BigBtn label="Log by hand" quiet onPress={onByHand} />
      </View>
    </View>
  );
}

/* FINISH SETTING UP, small, over LogFirstRow, for the rare rower with no board yet (the first
 * touch asks for it now, owner, 2026-12-01). The + still brings them to the panel (App.tsx). */
export function SetupLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ alignSelf: "flex-start", marginHorizontal: 16, marginTop: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: C.ink, opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.4, color: C.paper }}>FINISH SETTING UP</Text>
    </Pressable>
  );
}

/* The panel: the board, required, two big buttons; then four optional
 * lines, read and saved the way Settings' AccountPage reads them. One
 * SAVE: the board (and the handle) by the join, the rest by the settings.
 * Birthday, height and weight are the same wheels as ACCOUNT (owner,
 * 2026-12-01: "It should be a date entry"; src/pickers.tsx). */
export function SetupSheet({ onClose }: { onClose: () => void }) {
  const { me, refresh } = useSession();
  const [div, setDiv] = useState<"M" | "F" | null>(isSetUp(me.me?.division) ? (me.me!.division as "M" | "F") : null);
  const [ig, setIg] = useState(me.me?.instagram ?? "");
  const [born, setBorn] = useState<string | null>(null);
  const [cm, setCm] = useState<number | null>(null);
  const [kg, setKg] = useState<number | null>(null);
  /* What was kept, so a line cleared here is cleared there too. */
  const had = useRef({ born: false, cm: false, kg: false });
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  /* What is already kept fills the lines in. */
  useEffect(() => {
    let on = true;
    api<{ settings: SocialSettings }>("/api/row100k/app/settings").then(
      ({ settings: s }) => {
        if (!on) return;
        had.current = { born: !!s.birthday, cm: !!s.heightCm, kg: !!s.weightKg };
        if (s.heightCm) setCm((v) => v ?? s.heightCm!);
        if (s.weightKg) setKg((v) => v ?? s.weightKg!);
        if (s.birthday) setBorn((v) => v ?? s.birthday!.slice(0, 10));
      },
      () => null,
    );
    return () => {
      on = false;
    };
  }, []);

  const save = async () => {
    if (!div || !me.me) return;
    const cleanIg = ig.trim().replace(/^@+/, "");
    if (cleanIg && !HANDLE.test(cleanIg)) return setBad("That Instagram handle does not look right.");
    const body: Record<string, unknown> = {};
    if (cm) body.heightCm = Math.round(cm);
    else if (had.current.cm) body.heightCm = null;
    if (kg) body.weightKg = Math.round(kg * 10) / 10;
    else if (had.current.kg) body.weightKg = null;
    if (born) body.birthday = born;
    else if (had.current.born) body.birthday = null;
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
  const head = { fontFamily: F.semi, fontSize: 13, color: C.gray } as const;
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
        {label("Instagram")}
        <TextInput accessibilityLabel="Instagram handle, optional" value={ig} onChangeText={setIg} autoCapitalize="none" autoCorrect={false} maxLength={31} placeholder="@yourhandle" placeholderTextColor={C.gray} style={[field, WEB_NO_RING]} />
        <BirthdayPicker value={born} onChange={setBorn} titleStyle={head} />
        <HeightPicker value={cm} onChange={setCm} titleStyle={head} />
        <WeightPicker value={kg} onChange={setKg} titleStyle={head} />
      </ScrollView>
      {bad ? <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.accent, marginTop: 10 }}>{bad}</Text> : null}
      <View style={{ marginTop: 14 }}>
        <BigBtn label={div ? "Save" : "Pick your board"} disabled={!div} busy={busy} onPress={save} />
      </View>
    </Sheet>
  );
}
