import { useEffect, useMemo, useRef, useState } from "react";
import { ActionSheetIOS, Alert, Animated, Easing, Image, Modal, PanResponder, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { api, ApiError, rowsChanged, type Photo } from "../api";
import { CloseIcon } from "../icons";
import { mono } from "../site";
import { forgetStickers } from "../stickers";
import { C, F, fmtInt } from "../theme";
import { TelemetryMark, useKeyboardHeight, useModalHold, holdTouches } from "../ui";
import { holdRow, logRow, offline, pickPhoto, pickPhotos, twinOf, uploadPhoto, localToday, type Picked } from "../upload";
import { DaySheet, TIME_DIGITS, dateWord, parseTime, secondsOfDigits, timeOfDigits } from "./RowScreen";
import { MAX_W } from "../layout";

/* EDIT ROW, ALL OF IT (owner, 2026-11-21: "when I click edit row, I need to
 * be able to edit all of the things about it ... we'll allow them to edit
 * the meters and time, even on telemetry. But I also need to be able to
 * like add and remove photos and edit caption"; and of the sheet this
 * replaces: "it kind of like glitches ... the keyboard is still covering
 * the place where you type").
 *
 * A PAGE, not a sheet: it slides up over the row and fills the screen, so
 * nothing is typed at the foot of the glass where the keyboard lands. The
 * description is first, at the top; then the meters and the time, the
 * title, and the two photos. The keyboard does not come up until a field is
 * pressed, and the page makes room under itself for it.
 *
 * A ROW OFF THE MONITOR can have its meters and time changed too: the row
 * carries what is typed here, and the recording under it keeps what the
 * monitor read.
 *
 * TWO PHOTOS (the site's rule: the rower, and the monitor), or, on a row
 * off the monitor that logged itself (autolog.ts, 2026-11-24), none yet.
 * Either can be swapped for one from the library or the camera; taking one
 * out leaves its place open, and the row saves once both places are full
 * again. A ROW WITH NO PHOTOS OPENS ON ITS PHOTOS: they are what it was
 * opened for, so they are at the top, and one visit to the library fills
 * both places.
 *
 * It saves through the site's own edit (PATCH api/row100k/rows/[id]: the
 * same checks as logging) and the description's own route. */

export type Editable = { id: string; day: string; meters: number; seconds: number; title: string; caption: string; photos: Photo[]; photoKeys: string[]; telemetry: boolean; /* the recording's average rate, for the TELEMETRY line, when known */ spm?: number | null };

const clock = (s: number) => {
  const t = Math.max(0, Math.round(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const ss = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/* A place for a photo: the one the row has (its key kept), a new one picked
 * on the phone, or nothing. */
type Slot = { kind: "kept"; key: string; uri: string } | { kind: "new"; pick: Picked } | null;

/* AFTER A ROW TOO (owner, 2026-11-30, of the post form the monitor used to
 * open: "choose the opposite one from that and make sure it goes to the
 * same page"). A row that logged itself opens here for its photos and
 * words, from the monitor and from a kept piece alike, and `onGone` puts
 * the delete-it-twice line under the page, as that form had.
 *
 * AND A ROW LOGGED BY HAND (owner, 2026-12-15: "the log by hand screen should look very similar to
 * the post row screen. Like these UIs should look pretty much identical. The log by hand and also
 * the screen that we see where we're putting in our photos and stuff. The one that we get post or
 * real row just looks a little better than the one that's currently on the log by hand"). `byHand`:
 * the same page for a row that is not on the site yet, LOG ROW at its head and LOG on its button:
 * the two photos first, the description, the meters and the time (typed as digits on the number
 * pad, as the old form took them), the title filled in as the site would name it, and the day it
 * was rowed. LOG sends it as the old form did (upload.ts logRow: asked first if it is the same row
 * twice; kept on the phone when there is no signal) and lands on the page a row lands on. No
 * recording is behind it, so no TELEMETRY. */
export type ByHand = { onLogged: (id: string, day: string, meters: number, seconds: number) => void };
export function EditRow({ row, onClose, onSaved, onGone, byHand }: { row: Editable; onClose: () => void; onSaved: () => void; onGone?: () => void; byHand?: ByHand }) {
  useModalHold();
  const kb = useKeyboardHeight();
  const [text, setText] = useState(row.caption);
  const [meters, setMeters] = useState(row.meters ? String(row.meters) : "");
  const [time, setTime] = useState(row.seconds ? clock(row.seconds) : "");
  /* By hand: the time as digits put in their places (RowScreen.tsx timeOfDigits), and the day. */
  const [digits, setDigits] = useState("");
  const typeDigits = (t: string) => {
    let d = t.replace(/\D/g, "").replace(/^0+/, "").slice(0, TIME_DIGITS);
    /* A colon rubbed out takes the digit before it with it, so the press does something. */
    if (d === digits && t.length < timeOfDigits(digits).length) d = d.slice(0, -1);
    setDigits(d);
  };
  const today = localToday();
  const [day, setDay] = useState(row.day);
  const [picking, setPicking] = useState(false);
  const [held, setHeld] = useState(false);
  const [title, setTitle] = useState(row.title);
  const [slots, setSlots] = useState<Slot[]>(() => [0, 1].map((i) => (row.photoKeys[i] && row.photos[i] ? { kind: "kept" as const, key: row.photoKeys[i], uri: row.photos[i].full } : null)));
  const [busy, setBusy] = useState("");
  /* SAVING YOU CAN SEE (owner, 2026-12-01: "the saving bar at the bottom it's just like text ...
     We need to see it as like a loading bar"): a bar across the top that fills step by step (each
     photo up, then the row), with a light running along it while a step is under way, and what it
     is doing over it. */
  const [steps, setSteps] = useState({ done: 0, of: 0 });
  const fill = useRef(new Animated.Value(0)).current;
  const run = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fill, { toValue: steps.of ? steps.done / steps.of : 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [steps, fill]);
  useEffect(() => {
    if (!busy) return;
    const loop = Animated.loop(Animated.timing(run, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: false }));
    run.setValue(0);
    loop.start();
    return () => loop.stop();
  }, [busy, run]);
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);

  const m = Number(meters.replace(/[^\d]/g, ""));
  const s = byHand ? secondsOfDigits(digits) : parseTime(time);
  const photosChanged = slots.some((x, i) => (x?.kind === "kept" ? x.key !== row.photoKeys[i] : x !== null || !!row.photoKeys[i]));
  const numbersChanged = m !== row.meters || s !== row.seconds || title.trim() !== row.title;
  const wordsChanged = text.trim() !== row.caption.trim();
  const full = slots.every((x) => x !== null);
  const empty = slots.every((x) => x === null);
  /* A row by hand saves with its two photos or none (owner, 2026-12-17: "allow you to log without
     taking photos now ... we leave the UI as is"); one is neither. */
  const ok = m > 0 && s !== null && s > 0 && (byHand ? full || empty : !photosChanged || full);
  const dirty = byHand ? !held : photosChanged || numbersChanged || wordsChanged;

  const put = (i: number, v: Slot) => setSlots((cur) => cur.map((x, k) => (k === i ? v : x)));
  /* ONE PRESS, THEN WHERE FROM (owner, 2026-12-01: "I don't like how we have camera and library
     for each of these things"): a press on a place asks Library or Camera; on the web, the
     library. */
  const ask = (i: number) => {
    if (Platform.OS === "web") return void choose(i, "library");
    if (Platform.OS === "ios")
      return ActionSheetIOS.showActionSheetWithOptions({ options: ["Library", "Camera", "Cancel"], cancelButtonIndex: 2 }, (k) => {
        if (k === 0) void choose(i, "library");
        else if (k === 1) void choose(i, "camera");
      });
    Alert.alert(slots[i] ? "Change the photo" : "Add a photo", undefined, [
      { text: "Library", onPress: () => void choose(i, "library") },
      { text: "Camera", onPress: () => void choose(i, "camera") },
      { text: "Cancel", style: "cancel" },
    ]);
  };
  /* DRAG ONE ONTO THE OTHER TO SWAP THEM (owner, 2026-12-01: "there's no way for me to swap. I
     don't think we need a button, but I do need to be able to drag it with my thumb"). */
  const swap = () => setSlots((cur) => [cur[1], cur[0]]);
  const [slotW, setSlotW] = useState(0);
  const slotWRef = useRef(0);
  slotWRef.current = slotW;
  const [lifted, setLifted] = useState<number | null>(null);
  const drag = useRef([new Animated.Value(0), new Animated.Value(0)]).current;
  const pans = useMemo(
    () =>
      [0, 1].map((i) =>
        PanResponder.create({
          onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: () => setLifted(i),
          onPanResponderMove: (_e, g) => drag[i].setValue(i === 0 ? Math.max(0, g.dx) : Math.min(0, g.dx)),
          onPanResponderRelease: (_e, g) => {
            const far = Math.abs(g.dx) > slotWRef.current * 0.45;
            if (far && (i === 0 ? g.dx > 0 : g.dx < 0)) {
              drag[i].setValue(0);
              swap();
            } else Animated.spring(drag[i], { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
            setLifted(null);
          },
          onPanResponderTerminate: () => {
            Animated.spring(drag[i], { toValue: 0, useNativeDriver: true }).start();
            setLifted(null);
          },
        }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const choose = async (i: number, from: "library" | "camera") => {
    setError("");
    try {
      if (from === "camera") {
        const p = await pickPhoto("camera");
        if (p) put(i, { kind: "new", pick: p });
        return;
      }
      /* Both places open: two picked fill both, as on the log's own form. */
      const got = await pickPhotos(slots.every((x) => x === null) ? 2 : 1);
      if (got.length >= 2) setSlots([{ kind: "new", pick: got[0] }, { kind: "new", pick: got[1] }]);
      else if (got[0]) put(i, { kind: "new", pick: got[0] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That photo could not be opened.");
    }
  };

  /* LOG, by hand: the row as the old form sent it (upload.ts logRow), the bar told as it goes. */
  const logIt = async (go: ByHand) => {
    const two = !!slots[0] && slots[0].kind === "new" && !!slots[1] && slots[1].kind === "new";
    if (s === null || (!two && !empty)) return;
    setError("");
    /* THE SAME ROW TWICE (owner, 2026-12-01): said before a photo goes up. */
    const twin = await twinOf(day, m, s);
    if (twin) {
      const sure = await new Promise<boolean>((done) => {
        const words = `${twin.title} is already on your board: the same meters and time, the same day.`;
        if (Platform.OS === "web") return done(typeof window !== "undefined" && window.confirm(`Already logged? ${words} Log this one too?`));
        Alert.alert("Already logged?", words, [
          { text: "Don't log", style: "cancel", onPress: () => done(false) },
          { text: "Log it anyway", onPress: () => done(true) },
        ], { cancelable: true, onDismiss: () => done(false) });
      });
      if (!sure) return;
    }
    /* The title as the site would give it goes as none, so the site numbers it where the rows are. */
    const named = title.trim() === row.title ? "" : title.trim();
    const newRow = { day, meters: m, seconds: s, title: named, caption: text, photos: slots[0]?.kind === "new" && slots[1]?.kind === "new" ? ([slots[0].pick, slots[1].pick] as [Picked, Picked]) : null, anyway: !!twin };
    setBusy(empty ? "Saving" : "Getting photo 1 ready");
    setSteps({ done: 0, of: 1000 });
    try {
      const r = await logRow(newRow, (p) => {
        setBusy(p.word);
        setSteps({ done: Math.round(p.at * 1000), of: 1000 });
      });
      go.onLogged(r.id, day, m, s);
    } catch (err) {
      setBusy("");
      setSteps({ done: 0, of: 0 });
      /* No signal: the row waits on the phone and goes up by itself (upload.ts holdRow). */
      if (offline(err)) {
        await holdRow(newRow);
        setHeld(true);
        return;
      }
      setError(err instanceof Error ? err.message : "That did not work.");
    }
  };

  const save = async () => {
    if (!ok || busy) return;
    if (byHand) return logIt(byHand);
    setError("");
    const ups = photosChanged ? slots.filter((x) => x?.kind === "new").length : 0;
    const total = ups + (photosChanged || numbersChanged ? 1 : 0) + (wordsChanged ? 1 : 0);
    let done = 0;
    const step = () => setSteps({ done: ++done, of: total });
    setSteps({ done: 0, of: total });
    try {
      if (photosChanged || numbersChanged) {
        let keys: string[] | undefined;
        if (photosChanged) {
          keys = [];
          for (let i = 0; i < slots.length; i++) {
            const x = slots[i];
            if (!x) continue;
            if (x.kind === "kept") keys.push(x.key);
            else {
              setBusy(ups > 1 ? `Uploading photo ${done + 1} of ${ups}` : "Uploading the photo");
              keys.push(await uploadPhoto(x.pick));
              step();
            }
          }
        }
        setBusy("Saving the row");
        await api(`/api/row100k/rows/${row.id}`, { method: "PATCH", body: { day: row.day, meters: m, seconds: s, ...(title.trim() !== row.title ? { title: title.trim() } : {}), ...(keys ? { photos: keys } : {}) } });
        step();
        /* The stickers print the meters and the time. */
        forgetStickers();
      }
      if (wordsChanged) {
        setBusy("Saving the description");
        await api("/api/row100k/app/row", { body: { id: row.id, caption: text } });
        step();
      }
      rowsChanged();
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not save. Try again.");
      setBusy("");
      setSteps({ done: 0, of: 0 });
    }
  };

  const label = (t: string) => <Text style={[mono(10, false, C.gray, 0.14), { marginBottom: 6 }]}>{t}</Text>;
  const noRing = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null;
  const figure = [{ borderBottomWidth: 1, borderColor: C.ink, fontFamily: F.black, fontSize: 28, paddingVertical: 6, color: C.ink, fontVariant: ["tabular-nums" as const] }, noRing];
  /* The row came with no photos: its photos lead the page. */
  const bare = row.photoKeys.length === 0;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View {...holdTouches} style={{ flex: 1, backgroundColor: C.paper, paddingTop: Platform.OS === "ios" ? 54 : 28 }}>
        <View style={{ width: "100%", maxWidth: MAX_W, alignSelf: "center", flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 10, height: 50 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close without saving" onPress={onClose} hitSlop={8} style={{ width: 64, height: 44, justifyContent: "center", paddingLeft: 6 }}>
              <CloseIcon color={C.ink} size={24} />
            </Pressable>
            <Text style={{ flex: 1, textAlign: "center", fontFamily: F.black, fontSize: 20, color: C.ink }}>
              {byHand ? "LOG" : "EDIT"} ROW
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={byHand ? "Log" : "Save"} disabled={!ok || !dirty || !!busy} onPress={save} hitSlop={8} style={({ pressed }) => ({ width: 64, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: C.accent, opacity: !ok || !dirty || busy ? 0.35 : pressed ? 0.7 : 1 })}>
              <Text style={mono(11, true, C.onAccent, 0.1)}>{byHand ? "Log" : "Save"}</Text>
            </Pressable>
          </View>

          {busy ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 10 }}>
              <Text style={[mono(11, true, C.ink, 0.12), { marginBottom: 8 }]}>{busy}</Text>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: C.line, overflow: "hidden" }}>
                <Animated.View style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 4, backgroundColor: C.accent, width: fill.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
                <Animated.View style={{ position: "absolute", top: 0, bottom: 0, width: "30%", borderRadius: 4, backgroundColor: "rgba(255,255,255,0.45)", left: run.interpolate({ inputRange: [0, 1], outputRange: ["-30%", "100%"] }) }} />
              </View>
            </View>
          ) : null}
          {/* WHY IT WAS REFUSED, UNDER THE HEAD (the usability audit, 2026-12-18, Fig. 500-502): LOG
              and Save are pressed up here, and the reason sat at the foot of the page, where the
              keyboard is. Here it does not scroll away and nothing covers it. */}
          {error && !busy ? (
            <Text accessibilityRole="alert" style={{ fontFamily: F.bold, fontSize: 14, lineHeight: 20, color: C.accent, paddingHorizontal: 20, paddingTop: 2, paddingBottom: 10 }}>
              {error}
            </Text>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: (Platform.OS === "ios" ? 0 : kb) + 60 }}>
            {bare ? <View style={{ marginBottom: 24 }}>{pics()}</View> : null}
            {label("Description")}
            <TextInput
              accessibilityLabel="Description"
              value={text}
              onChangeText={setText}
              multiline
              maxLength={500}
              placeholder="Say something about this row"
              placeholderTextColor={C.gray}
              style={[{ fontFamily: F.sans, fontSize: 16, lineHeight: 22, color: C.ink, minHeight: 92, padding: 12, borderWidth: 1, borderColor: C.line, borderCurve: "continuous", borderRadius: 8, backgroundColor: C.card, textAlignVertical: "top" }, noRing]}
            />
            <Text style={[mono(10, false, C.gray, 0.08), { textAlign: "right", marginTop: 4 }]}>{text.length} / 500</Text>

            {/* THE ROW CAME OFF THE MONITOR, SAID SMALL (owner, 2026-12-01: "We can remove the text
                that says this came off of the monitor ... We could put like the telemetry tag ... above
                the meters and time section ... just a very small stat"). */}
            {row.telemetry ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 18 }}>
                <TelemetryMark />
                {row.spm ? <Text style={mono(10, true, C.gray, 0.12)}>{`${Math.round(row.spm)} SPM AVERAGE`}</Text> : null}
              </View>
            ) : null}
            <View style={{ flexDirection: "row", gap: 18, marginTop: 18 }}>
              <View style={{ flex: 1 }}>
                {label("Meters")}
                <TextInput accessibilityLabel="Meters" value={meters} onChangeText={setMeters} keyboardType="number-pad" placeholder={byHand ? "5000" : undefined} placeholderTextColor={C.line} style={figure} />
              </View>
              <View style={{ flex: 1 }}>
                {label("Time")}
                {byHand ? (
                  <TextInput accessibilityLabel="Time. Type the digits: 2000 is 20 minutes" value={timeOfDigits(digits)} onChangeText={typeDigits} keyboardType="number-pad" autoCorrect={false} maxLength={TIME_DIGITS + 2} placeholder="20:00" placeholderTextColor={C.line} style={figure} />
                ) : (
                  <TextInput accessibilityLabel="Time, as minutes and seconds" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" autoCorrect={false} placeholder="20:00" placeholderTextColor={C.line} style={figure} />
                )}
              </View>
            </View>
            {m > 0 && s ? (
              <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 8 }]}>
                {fmtInt(m)} m · {clock((s / m) * 500)} a 500
              </Text>
            ) : byHand && !meters && !digits ? null : (
              <Text style={[mono(10, false, C.accent, 0.1), { marginTop: 8 }]}>The meters, and a time such as 20:00.</Text>
            )}

            <View style={{ marginTop: 22 }}>
              {label("Title")}
              <TextInput accessibilityLabel="Title" value={title} onChangeText={setTitle} maxLength={60} style={[{ borderBottomWidth: 1, borderColor: C.ink, fontFamily: F.bold, fontSize: 18, paddingVertical: 6, color: C.ink }, noRing]} />
            </View>

            {/* THE DAY IT WAS ROWED, by hand only: a calendar behind it (RowScreen.tsx DaySheet). */}
            {byHand ? (
              <View style={{ marginTop: 22 }}>
                {label("Date rowed")}
                <Pressable accessibilityRole="button" accessibilityLabel={`Date rowed: ${dateWord(day)}. Change it`} onPress={() => setPicking(true)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderColor: C.ink, paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}>
                  <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.ink, fontVariant: ["tabular-nums"] }}>{day === today ? "Today" : dateWord(day)}</Text>
                  <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.soft }}>›</Text>
                </Pressable>
              </View>
            ) : null}
            {picking ? <DaySheet day={day} today={today} onPick={setDay} onClose={() => setPicking(false)} /> : null}

            {bare ? null : <View style={{ marginTop: 24 }}>{pics()}</View>}

            {held ? <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.ink, marginTop: 18 }}>No signal. The row is kept on this phone and goes up by itself.</Text> : null}
            {onGone && !busy ? (
              <Text
                accessibilityRole="button"
                accessibilityLabel={sure ? "Delete this row for good" : "Delete this row"}
                onPress={async () => {
                  if (!sure) return setSure(true);
                  setError("");
                  try {
                    await api(`/api/row100k/rows/${row.id}`, { method: "DELETE" });
                    rowsChanged();
                    onGone();
                  } catch (err) {
                    if (err instanceof ApiError && err.status === 404) return onGone();
                    setSure(false);
                    setError(err instanceof Error ? err.message : "That did not delete. Try again.");
                  }
                }}
                suppressHighlighting
                style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2, color: sure ? C.accent : C.soft, textAlign: "center", paddingVertical: 18, marginTop: 24 }}
              >
                {sure ? "SURE? DELETE THIS ROW" : "DELETE THIS ROW"}
              </Text>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  function pics() {
    return (
            <View>
              {label("Photos · you, and the monitor")}
              <View style={{ flexDirection: "row", gap: 10 }}>
                {slots.map((x, i) => (
                  <Animated.View
                    key={i}
                    {...(x ? pans[i].panHandlers : {})}
                    onLayout={i === 0 ? (e) => setSlotW(e.nativeEvent.layout.width) : undefined}
                    style={{ flex: 1, zIndex: lifted === i ? 2 : 1, transform: [{ translateX: drag[i] }, { scale: lifted === i ? 1.03 : 1 }] }}
                  >
                    <Pressable accessibilityRole="imagebutton" accessibilityLabel={x ? `Change photo ${i + 1}. Drag it onto the other to swap them` : `Add photo ${i + 1}`} onPress={() => ask(i)} style={{ aspectRatio: 4 / 5, borderCurve: "continuous", borderRadius: 8, overflow: "hidden", backgroundColor: C.pale, alignItems: "center", justifyContent: "center", borderWidth: x ? 0 : 1.5, borderStyle: "dashed", borderColor: C.gray }}>
                      {x ? <Image source={{ uri: x.kind === "kept" ? x.uri : x.pick.uri }} resizeMode="cover" style={{ width: "100%", height: "100%" }} /> : <Text style={mono(11, true, C.accent, 0.12)}>Add a photo</Text>}
                      {x ? (
                        <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} onPress={() => put(i, null)} hitSlop={8} style={{ position: "absolute", top: 6, right: 6, width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" }}>
                          <CloseIcon color="#fff" size={16} />
                        </Pressable>
                      ) : null}
                    </Pressable>
                  </Animated.View>
                ))}
              </View>
              {photosChanged && !full ? <Text style={[mono(10, false, C.accent, 0.1), { marginTop: 10 }]}>A row carries two photos. Fill the open place to save.</Text> : null}
            </View>
    );
  }
}
