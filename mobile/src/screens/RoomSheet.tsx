import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Linking, PanResponder, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { SITE, api } from "../api";
import { copyLink, shareLink } from "../files";
import { F } from "../theme";

/* THE RACE ROOM'S SHEETS (owner, 2026-12-17): its one menu, a racer's line, and "you can't join". Drawn IN
 * the room, over it, not a Modal on its Modal: the phone's own share sheet can then come up over it, and
 * nothing native is taken down under it (the freeze, 2026-12-16). White on black, as the room is. */

const K = { ink: "#F5F5F5", gray: "#8C8C8C", line: "#262626", red: "#ff3b30", warn: "#ff8a80", green: "#7CE38B", bg: "#000000" };
const kmono = (size: number, color = K.gray, track = 0.12) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });

/* Up from the foot; a tap above it or a drag down puts it away. `children(close)`: `then` runs once it is down. */
export function RoomSheet({ onClose, children }: { onClose: () => void; children: (close: (then?: () => void) => void) => ReactNode }) {
  const h = useWindowDimensions().height;
  const native = Platform.OS !== "web";
  const y = useRef(new Animated.Value(h)).current;
  const dim = useRef(new Animated.Value(0)).current;
  const going = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    Animated.parallel([Animated.timing(y, { toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: native }), Animated.timing(dim, { toValue: 1, duration: 200, useNativeDriver: native })]).start();
  }, [y, dim, native]);
  const close = useRef((then?: () => void) => {
    if (going.current) return;
    going.current = true;
    Animated.parallel([Animated.timing(y, { toValue: h, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: native }), Animated.timing(dim, { toValue: 0, duration: 180, useNativeDriver: native })]).start(() => {
      closeRef.current();
      then?.();
    });
  }).current;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dy > 8 && g.dy > Math.abs(g.dx) * 1.5,
      onPanResponderMove: (_e, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_e, g) => {
        if (g.dy > 90 || g.vy > 0.6) close();
        else Animated.spring(y, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
      },
      onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start(),
    }),
  ).current;
  return (
    <View accessibilityViewIsModal style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "flex-end" }}>
      <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)", opacity: dim }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => close()} style={{ flex: 1 }} />
      </Animated.View>
      <Animated.View {...pan.panHandlers} style={{ backgroundColor: "#0b0b0b", borderTopLeftRadius: 16, borderTopRightRadius: 16, borderWidth: 1, borderBottomWidth: 0, borderColor: K.line, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 34, transform: [{ translateY: y }] }}>
        <View style={{ alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: "#3a3a3a", marginBottom: 10 }} />
        <View style={{ width: "100%", maxWidth: 520, alignSelf: "center" }}>{children(close)}</View>
      </Animated.View>
    </View>
  );
}

export function Line({ label, onPress, color = K.ink, right }: { label: string; onPress?: () => void; color?: string; right?: ReactNode }) {
  return (
    <Pressable accessibilityRole={onPress ? "button" : undefined} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 50, borderBottomWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color }}>{label}</Text>
      {right ?? null}
    </Pressable>
  );
}
export function Chip({ label, onPress, fill }: { label: string; onPress: () => void; fill?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ height: 32, minWidth: 62, alignItems: "center", paddingHorizontal: 11, borderRadius: 8, borderWidth: 1, borderColor: fill ? K.ink : "#5c5c5c", backgroundColor: fill ? K.ink : "transparent", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={kmono(10, fill ? K.bg : K.ink, 0.1)}>{label}</Text>
    </Pressable>
  );
}
function Btn({ label, onPress, ghost, color = K.ink, flex }: { label: string; onPress: () => void; ghost?: boolean; color?: string; flex?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ ...(flex ? { flex: 1 } : {}), height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: color, backgroundColor: ghost ? "transparent" : color, alignItems: "center", justifyContent: "center", paddingHorizontal: 10, opacity: pressed ? 0.75 : 1 })}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 15, color: ghost ? color : color === K.ink ? K.bg : "#FFFFFF", textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}

/* THE ROOM'S ONE MENU (owner's review, 2026-12-17: settings and share in one menu button, top right): share,
 * the links, the ergs, the director's change and cancel. Each is here only for who may use it (the room
 * leaves out what is not theirs). A link is buttons, no address shown (2026-12-16). */
export function RaceMenu({ code, follow, tv, overlay, onErgs, onChange, onCancel, onClose }: { code?: string; follow?: string; tv?: string; overlay?: string; onErgs?: () => void; onChange?: () => void; /* Answers what went wrong, or nothing. */ onCancel?: () => Promise<string | null>; onClose: () => void }) {
  const [copied, setCopied] = useState("");
  const [sure, setSure] = useState(false);
  const [said, setSaid] = useState("");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const after = (ms: number, f: () => void) => void timers.current.push(setTimeout(f, ms));
  const link = (label: string, path?: string) =>
    path ? (
      <Line
        key={label}
        label={label}
        right={
          <>
            <Chip label={copied === label ? "Copied" : "Copy"} fill onPress={() => void copyLink(`${SITE}${path}`).then(() => (setCopied(label), after(2000, () => setCopied(""))))} />
            <Chip label="Open" onPress={() => void Linking.openURL(`${SITE}${path}`).catch(() => null)} />
          </>
        }
      />
    ) : null;
  return (
    <RoomSheet onClose={onClose}>
      {(close) => (
        <>
          {code ? <Text style={[kmono(11, K.ink, 0.2), { marginBottom: 4 }]}>{`Code ${code}`}</Text> : null}
          {follow ? <Line label="Share" onPress={() => void shareLink("", `${SITE}${follow}`).catch(() => null)} /> : null}
          {link("Follow link", follow)}
          {link("TV wall", tv)}
          {link("Stream overlay", overlay)}
          {onErgs ? <Line label="Add ergs or rowers" onPress={() => close(onErgs)} /> : null}
          {onChange ? <Line label="Change" onPress={() => close(onChange)} /> : null}
          {onCancel ? (
            <Line
              label={sure ? "Sure? Cancel it" : "Cancel the race"}
              color={K.red}
              onPress={() => {
                if (!sure) return setSure(true), after(4000, () => setSure(false));
                void onCancel().then((bad) => setSaid(bad ?? ""));
              }}
            />
          ) : null}
          {said ? <Text style={[kmono(10, K.warn, 0.06), { marginTop: 10 }]}>{said}</Text> : null}
        </>
      )}
    </RoomSheet>
  );
}

/* A RACER'S LINE, THE DIRECTOR'S (owner's review, 2026-12-17: the director must be able to remove people from the lobby): asked once more
 * before it is done. The site checks who asks (lobbies `remove`). */
export function RemoveRacer({ lobbyId, name, num, onDone, onClose }: { lobbyId: string; name: string; num: number; onDone: () => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  return (
    <RoomSheet onClose={onClose}>
      {(close) => (
        <>
          <Text style={{ fontFamily: F.black, fontSize: 20, lineHeight: 25, color: K.ink, marginTop: 4, marginBottom: 16 }}>{`Remove ${name} from the race?`}</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Btn
              flex
              color={K.red}
              label={busy ? "Removing" : "Remove"}
              onPress={() => {
                if (busy) return;
                setBusy(true);
                setSaid("");
                api("/api/row100k/app/lobbies", { body: { action: "remove", id: lobbyId, rowerNumber: num } })
                  .then(() => close(onDone))
                  .catch((e) => (setBusy(false), setSaid(e instanceof Error ? e.message : "Not removed.")));
              }}
            />
            <Btn flex ghost label="Keep" onPress={() => close()} />
          </View>
          {said ? <Text style={[kmono(10, K.warn, 0.06), { marginTop: 10 }]}>{said}</Text> : null}
        </>
      )}
    </RoomSheet>
  );
}

/* A WAVE OF RACE DAY: WHERE ARE YOU RACING? (owner, 2026-12-17: "whenever we click this opt-in for the race on
 * race day, it needs to have a prompt that's like race remotely or race in the room"; "what I don't want to
 * have happen is someone go to this place ... click opt in, and think that they're signed up"). In the room
 * is race day's own sign-up; from home is this race. */
export function WhereRacing({ wave, when, onRoom, onHome, onClose }: { wave: number; /* "Sat, Jan 30 · 6:15 PM" */ when: string; onRoom: () => void; onHome: () => void; onClose: () => void }) {
  return (
    <RoomSheet onClose={onClose}>
      {(close) => (
        <>
          <Text style={[kmono(11, K.gray, 0.12), { marginTop: 4 }]}>{`Race day · Wave ${wave} · ${when}`}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 24, color: K.ink, textTransform: "uppercase", marginTop: 6 }}>Where are you racing?</Text>
          <View style={{ gap: 10, marginTop: 16 }}>
            <Pick title="In the room" sub="At the gym. Sign up for race day." onPress={() => close(onRoom)} />
            <Pick title="From home" sub="On your own PM5. Opt in to this race as a remote racer." onPress={() => close(onHome)} />
          </View>
        </>
      )}
    </RoomSheet>
  );
}
function Pick({ title, sub, onPress }: { title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 14, borderWidth: 1.5, borderColor: K.ink, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.black, fontSize: 18, color: K.ink, textTransform: "uppercase" }}>{title}</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 19, color: K.gray, marginTop: 3 }}>{sub}</Text>
      </View>
      <Text style={{ fontFamily: F.black, fontSize: 22, color: K.ink }}>›</Text>
    </Pressable>
  );
}

/* OPT IN, WHILE IN ANOTHER RACE THEN (owner, 2026-12-17: nothing said until OPT IN is pressed; then an error,
 * and "Look at that race" or "Opt out of it"; opted out of it, OPT IN is there again). */
export function CantJoin({ race, when, onLook, onOptedOut, onClose }: { race: { id: string; title: string }; /* "3:50 PM · 5,000 m" */ when: string; onLook: () => void; onOptedOut: () => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  return (
    <RoomSheet onClose={onClose}>
      {(close) => (
        <>
          <Text style={{ fontFamily: F.black, fontSize: 22, color: K.warn, textTransform: "uppercase", marginTop: 4 }}>You can't join</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.ink, marginTop: 8 }}>You're already racing in</Text>
          <Text style={{ fontFamily: F.black, fontSize: 18, lineHeight: 23, color: K.ink, marginTop: 4 }}>{race.title}</Text>
          <Text style={[kmono(11, K.ink, 0.08), { marginTop: 3, marginBottom: 16 }]}>{when}</Text>
          <View style={{ gap: 10 }}>
            <Btn label="Look at that race" onPress={() => close(onLook)} />
            <Btn
              ghost
              label={busy ? "Opting out" : "Opt out of it"}
              onPress={() => {
                if (busy) return;
                setBusy(true);
                setSaid("");
                api("/api/row100k/app/lobbies", { body: { action: "leave", id: race.id } })
                  .then(() => close(onOptedOut))
                  .catch((e) => (setBusy(false), setSaid(e instanceof Error ? e.message : "That didn't work.")));
              }}
            />
          </View>
          {said ? <Text style={[kmono(10, K.warn, 0.06), { marginTop: 10 }]}>{said}</Text> : null}
        </>
      )}
    </RoomSheet>
  );
}
