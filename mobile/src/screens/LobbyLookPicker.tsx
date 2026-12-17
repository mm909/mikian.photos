import { Pressable, Switch, Text, View } from "react-native";
import { Eye } from "../site";
import { C, F } from "../theme";
import { LOBBY_LOOKS, setLobbyLook, useLobbyLook } from "./lobbyLook";
import { NONE_LOOKS, START_LOOKS, STEPS_LOOKS, setNoneLook, setStartLook, setStepsLook, useNoneLook, useStartLook, useStepsLook } from "./logLooks";
import { setArcadeOn, useArcadeOn } from "../arcade/gate";

/* Settings › Developer › Connected screen: the connected screen's four looks, and (12-16c) the log
   screen's: how to connect (five), No PM5 found (three), Workout or race (three). The one in use
   ticked; ROW Dev's alone; look 1 of each is the store app's. */
export function LobbyLookPicker() {
  const look = useLobbyLook();
  const steps = useStepsLook();
  const none = useNoneLook();
  const start = useStartLook();
  return (
    <View>
      <Group title="Connected screen" looks={LOBBY_LOOKS} on={look} set={(n) => setLobbyLook(n as 1 | 2 | 3 | 4)} />
      <Group title="How to connect" looks={STEPS_LOOKS} on={steps} set={setStepsLook} />
      <Group title="No PM5 found" looks={NONE_LOOKS} on={none} set={setNoneLook} />
      <Group title="Workout or race" looks={START_LOOKS} on={start} set={setStartLook} />
    </View>
  );
}

function Group({ title, looks, on: picked, set }: { title: string; looks: { n: number; name: string; sub: string }[]; on: number; set: (n: number) => void }) {
  return (
    <View style={{ marginBottom: 28 }}>
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left={title} />
      {looks.map((x) => {
        const on = picked === x.n;
        return (
          <Pressable key={x.n} accessibilityRole="radio" accessibilityLabel={`${title}: ${x.name}`} accessibilityState={{ checked: on }} onPress={() => set(x.n)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.black, fontSize: 26, width: 28, color: on ? C.accent : C.ink }}>{x.n}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{x.name}</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 2 }}>{x.sub}</Text>
            </View>
            {on ? <Text style={{ fontFamily: F.monoBold, fontSize: 18, color: C.accent }}>✓</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/* Settings › Developer: the arcade, on or off (arcade/gate.ts).
   ONE LINE, THE SWITCH ON IT (owner, 2026-12-16: "the button to hide or show the arcade is not
   horizontally aligned with the text"): the word and the switch share a line, centred on each other;
   the line under the word that said Shown or Hidden is gone (the switch says it). The switch is not
   inside a press any more: on a phone the row's own press and the switch's fought over the touch. */
export function ArcadeSwitch() {
  const on = useArcadeOn();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 60, borderBottomWidth: 1, borderColor: C.line }}>
      <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, lineHeight: 20, color: C.ink }}>Arcade</Text>
      <View style={{ height: 32, justifyContent: "center" }}>
        <Switch accessibilityLabel={on ? "Arcade, shown" : "Arcade, hidden"} value={on} onValueChange={setArcadeOn} trackColor={{ false: C.line, true: C.accent }} ios_backgroundColor={C.line} />
      </View>
    </View>
  );
}
