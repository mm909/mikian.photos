import { Component, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { F } from "../theme";

/* A GAME THAT BREAKS SAYS SO, AND THE APP STAYS UP (owner, 2026-12-01: "when I try to open the
 * Mario Kart one ... it crashes the app"). An error drawing a game in development is caught here:
 * the screen shows what went wrong, to screenshot, and Close takes him back, where a release build
 * would otherwise close the whole app. */
export class Catch extends Component<{ name: string; onClose: () => void; children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  componentDidCatch(err: Error) {
    console.warn(`${this.props.name} broke:`, err);
  }
  render() {
    const { err } = this.state;
    if (!err) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: "#0B0D12", paddingTop: 70, paddingHorizontal: 20 }}>
        <Text style={{ fontFamily: F.black, fontSize: 26, color: "#FFFFFF" }}>{`${this.props.name} broke`}</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 15, color: "rgba(255,255,255,0.7)", marginTop: 6 }}>Screenshot this and send it over.</Text>
        <ScrollView style={{ flex: 1, marginTop: 16 }}>
          <Text selectable style={{ fontFamily: F.mono, fontSize: 13, color: "#FF8A1F" }}>{String(err.message || err)}</Text>
          <Text selectable style={{ fontFamily: F.mono, fontSize: 11, color: "rgba(255,255,255,0.6)", marginTop: 12 }}>{String(err.stack ?? "").slice(0, 1800)}</Text>
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={this.props.onClose} style={{ minHeight: 52, marginVertical: 30, borderRadius: 12, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: 18, color: "#0B0D12" }}>Close</Text>
        </Pressable>
      </View>
    );
  }
}
