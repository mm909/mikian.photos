import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { C } from "./theme";
import { TelemetryMark } from "./ui";

/* A TELEMETRY BOX: what the recording says, set apart as a textbook sets a sidebar apart (owner,
 * 2026-12-15, of the row's reading: "should be a little more like telemetry ID'd. Like the product
 * ultimately is to sell telemetry ... in textbooks, how there's little boxes that are different
 * colored and called out for specific things ... certain boxes that are called out for being like
 * the telemetry boxes. On this first pass, let's just make sure that this section gets its own,
 * becomes more of a section and less of just text that's flat on the page ... the most that it
 * would be is putting that logo and name telemetry there, kind of like how we have it on the home
 * page").
 *
 * A grey panel with an ink rule down its left, the TELEMETRY mark at its head (ui.tsx
 * TelemetryMark, the one the feed's rows wear), and whatever was read from the recording under
 * it. Made to be used again by any screen that says something only the recording can. */
export function TelemetryBox({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: C.pale, borderLeftWidth: 4, borderColor: C.ink, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 }, style]}>
      <TelemetryMark />
      <View style={{ marginTop: 10 }}>{children}</View>
    </View>
  );
}
