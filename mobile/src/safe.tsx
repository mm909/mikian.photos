import type { ComponentType } from "react";
import { Platform, SafeAreaView as PhoneSafeAreaView, type ViewProps } from "react-native";

/* CLEAR OF THE CAMERA, ON ANDROID TOO (owner, 2026-12-17, his photo of a racer's telemetry on his Android
 * phone, "The UI here is a little cut off": the camera's hole was over TELEMETRY and the clock over
 * \u2190 RACE). React Native's SafeAreaView does nothing on Android, and a sheet over the app (a Modal) is
 * outside the app's own padding (insets.tsx), so every full-screen sheet drew under the status bar. This is
 * the one to use in a sheet: on an iPhone React Native's, as before; on Android padded by what the phone
 * reports, read from the app's root (insets.tsx). Loaded on Android only, as insets.tsx is. */
export const SafeAreaView: ComponentType<ViewProps> = Platform.OS === "android" ? require("./insets").SheetSafe : PhoneSafeAreaView;
