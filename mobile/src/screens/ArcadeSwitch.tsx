import { Switch, Text, View } from "react-native";
import { C, F } from "../theme";
import { setArcadeOn, useArcadeOn } from "../arcade/gate";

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
