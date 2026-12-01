import { Alert, Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { SITE, api } from "./api";
import { turnFree } from "./orient";

/* THE TELEMETRY DEMO (owner, 2026-12-01: "Get the telemetry demo in the
 * app ... horizontally as well as vertically"; then "I need to be able to
 * see the game in the app. I don't see it"): the prototype page the site
 * serves an admin (src/app/api/row100k/app/telemetry-demo), opened in the
 * phone's browser sheet, free to turn while it is up. Reached from the
 * Arcade: its row in Settings and its screen on the connect page. */
export async function openTelemetry(): Promise<void> {
  let url: string;
  try {
    const r = await api<{ path: string }>("/api/row100k/app/telemetry-ticket", { body: {} });
    url = SITE + r.path;
  } catch (e) {
    Alert.alert("Telemetry didn't open", e instanceof Error ? e.message : "Try again.");
    return;
  }
  if (Platform.OS === "web") {
    window.open(url, "_blank");
    return;
  }
  const back = turnFree();
  try {
    await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN });
  } catch (e) {
    Alert.alert("Telemetry didn't open", e instanceof Error ? e.message : "Try again.");
  } finally {
    back();
  }
}
