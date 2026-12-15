import { Pressable, Text, View } from "react-native";
import type { Best, BestKey } from "../erg/highlights";
import { mono } from "../site";
import { C, F } from "../theme";

/* NEW BEST, the stamp at the head of the page a row lands on (owner, 2026-12-15: "It needs to feel
 * cool when you get a new best pace, right? Or it just needs to be noted a little better. Right
 * now, I think it's like in the analytics, like text, but instead, like we should have an
 * indicator, that you rode your fastest pace or things like that").
 *
 * The first best is the stamp: what (5K), the figure now, big, and under it the gain and the
 * figure it beat. Any other best the row set is one line under a rule in the same box. Ink and the
 * one accent; no praise. Nothing at all when the row set no best (erg/highlights.ts bestsOf).
 *
 * QUIET (owner, 2026-12-15: "I don't like the banging in on the animation of the new best ... I do
 * like the call out of new best though"): it is simply there with the page, no slam, no tap. The
 * blue rule along its top runs the full width of the box ("the blue bar at the top stops like 90%
 * or 95% of the way there"): a plain bar inside the border, not a drawn one.
 *
 * A PRESS OPENS THE LIST (owner, 2026-12-15: "if I click on the new best 5K, it should take me to
 * my list of 5Ks rowed, right? Like that records page"): the rower's bests page at that best
 * (Profile.tsx BestsScreen), the stamp for the first, each line for its own. */
export function NewBest({ bests, onOpen }: { bests: Best[]; onOpen?: (key: BestKey) => void }) {
  if (!bests.length) return null;
  const [top, ...rest] = bests;
  const more = (
    <Text style={{ fontFamily: F.monoBold, fontSize: 14, color: C.ink }}>{onOpen ? "  ›" : ""}</Text>
  );
  return (
    <View style={{ marginTop: 18, borderWidth: 2.5, borderColor: C.ink }}>
      <View style={{ height: 5, backgroundColor: C.accent }} />
      <Pressable accessibilityRole={onOpen ? "link" : undefined} accessibilityLabel={`New best. ${top.what}, ${top.now}, ${top.gain}, was ${top.was}.${onOpen ? " Opens your list." : ""}`} disabled={!onOpen} onPress={() => onOpen?.(top.key)} style={({ pressed }) => ({ paddingHorizontal: 14, paddingTop: 10, paddingBottom: rest.length ? 0 : 12, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 }}>
          <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.6, color: C.onAccent, backgroundColor: C.accent, paddingHorizontal: 8, paddingVertical: 3 }}>NEW BEST</Text>
          <Text style={mono(12, true, C.ink, 0.14)}>
            {top.what}
            {more}
          </Text>
        </View>
        <Text style={{ fontFamily: F.black, fontSize: 46, lineHeight: 52, letterSpacing: -1, color: C.ink, marginTop: 8, fontVariant: ["tabular-nums"] }}>{top.now}</Text>
        <Text style={{ fontFamily: F.mono, fontSize: 13, color: C.gray, marginTop: 2, fontVariant: ["tabular-nums"] }}>
          <Text style={{ fontFamily: F.monoBold, color: C.ink }}>{top.gain}</Text>  was {top.was}
        </Text>
      </Pressable>
      {rest.map((b, i) => (
        <Pressable key={b.key} accessibilityRole={onOpen ? "link" : undefined} accessibilityLabel={`New best. ${b.what}, ${b.now}, ${b.gain}.`} disabled={!onOpen} onPress={() => onOpen?.(b.key)} style={({ pressed }) => ({ marginHorizontal: 14, marginTop: 12, paddingTop: 10, paddingBottom: i === rest.length - 1 ? 12 : 0, borderTopWidth: 1, borderColor: C.line, flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", opacity: pressed ? 0.6 : 1 })}>
          <Text style={mono(11, true, C.ink, 0.12)}>{b.what}</Text>
          <Text style={{ fontFamily: F.mono, fontSize: 13, color: C.gray, fontVariant: ["tabular-nums"] }}>
            <Text style={{ fontFamily: F.black, fontSize: 17, color: C.ink }}>{b.now}</Text>  {b.gain}
            {more}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
