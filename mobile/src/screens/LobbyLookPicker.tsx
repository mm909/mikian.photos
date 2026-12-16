import { Pressable, Switch, Text, View } from "react-native";
import { Eye } from "../site";
import { C, F } from "../theme";
import { LOBBY_LOOKS, setLobbyLook, useLobbyLook } from "./lobbyLook";
import { setArcadeOn, useArcadeOn } from "../arcade/gate";

/* Settings › Developer › Connected screen: the two looks, the one in use ticked (as the Events tab
   picker). ROW Dev's alone. */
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

/* Settings › Developer: the arcade, on or off (arcade/gate.ts). */
export function ArcadeSwitch() {
  const on = useArcadeOn();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={() => setArcadeOn(!on)} style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 66, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>Arcade</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 2 }}>{on ? "Shown" : "Hidden everywhere"}</Text>
      </View>
      <Switch accessibilityLabel="Arcade" value={on} onValueChange={setArcadeOn} trackColor={{ false: C.line, true: C.accent }} ios_backgroundColor={C.line} />
    </Pressable>
  );
}
