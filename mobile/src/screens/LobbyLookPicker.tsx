import { Pressable, Switch, Text, View } from "react-native";
import { Eye } from "../site";
import { C, F } from "../theme";
import { LOBBY_LOOKS, setLobbyLook, useLobbyLook } from "./lobbyLook";
import { setArcadeOn, useArcadeOn } from "../arcade/gate";

/* Settings › Developer › Connected screen: the six looks, the one in use ticked (as the Events tab
   picker). ROW Dev's alone; look 1 is the store app's. */
export function LobbyLookPicker() {
  const look = useLobbyLook();
  return (
    <View>
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left="Connected screen" />
      {LOBBY_LOOKS.map((x) => {
        const on = look === x.n;
        return (
          <Pressable key={x.n} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setLobbyLook(x.n)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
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
