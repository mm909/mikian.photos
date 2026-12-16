import { Pressable, Text, View } from "react-native";
import { Eye } from "../site";
import { C, F } from "../theme";
import { CARD_LOOKS, MONTH_LOOKS, SPLITS, setCardLook, setMonthLook, setSplit, useCardLook, useMonthLook, useSplit } from "./eventsLook";

/* Settings › Developer › Events tab: how Events and Races sit apart, and the race card's look, the one
   in use ticked (as the Spectate look picker). ROW Dev's alone. */
export function EventsLookPicker() {
  const split = useSplit();
  const card = useCardLook();
  const month = useMonthLook();
  const row = (n: number, name: string, sub: string, on: boolean, pick: () => void) => (
    <Pressable key={n} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={pick} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 26, width: 28, color: on ? C.accent : C.ink }}>{n}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{name}</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 2 }}>{sub}</Text>
      </View>
      {on ? <Text style={{ fontFamily: F.monoBold, fontSize: 18, color: C.accent }}>✓</Text> : null}
    </Pressable>
  );
  return (
    <View>
      {/* 12-16: the month's card and its page, as built or as published. */}
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left="The month" />
      {MONTH_LOOKS.map((x) => row(x.n, x.name, x.sub, month === x.n, () => setMonthLook(x.n)))}
      <View style={{ height: 26 }} />
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left="Events and races" />
      {SPLITS.map((x) => row(x.n, x.name, x.sub, split === x.n, () => setSplit(x.n)))}
      <View style={{ height: 26 }} />
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left="Race card" />
      {CARD_LOOKS.map((x) => row(x.n, x.name, x.sub, card === x.n, () => setCardLook(x.n)))}
    </View>
  );
}
