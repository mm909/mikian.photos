import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import * as Updates from "expo-updates";
import type { Me } from "../api";

/* WHO SEES THE ARCADE: the owner, and nobody else until he opens it
 * (owner, 2026-11-24: "Wait until January to launch it, if not later. But
 * I'll be playing it the whole time"; "Don't disable it ... we can just
 * hide it"). Hidden, not switched off: the game, the locker and what is kept
 * on the phone are all there, only no door to them is drawn for anybody else
 * (the profile's arcade panel, FREE ROW or PLAY THE ARCADE on connect, the
 * game's summary on a row's page, the wiki, the locker, the developer
 * buttons). The day it opens is this one line: ARCADE_OPEN = true. */
export const ARCADE_OPEN = false;

/* Admin is the owner's accounts (src/lib/row100k.ts ADMIN_EMAILS). */
/* RETIRED FROM THE STORE APP (owner, 2026-12-12: "let's retire any of the arcade stuff from the
 * production version ... We can keep that on dev for now"): the owner sees it in ROW Dev (the
 * preview channel) and in local development, never in the App Store app. */
const inDevApp = (): boolean => Updates.channel !== "production";
export const arcadeFor = (me: Pick<Me, "isAdmin">): boolean => ARCADE_OPEN || (!!me.isAdmin && inDevApp() && arcadeOn);

/* THE ARCADE SWITCH, ROW DEV'S (owner, 2026-12-15: "a switch (in dev) that hides EVERYTHING arcade:
 * every screen, the player profile, all of it. Keep the code, hide the UI. Turn it off in dev so he
 * sees the app without it"). Settings › Developer › Arcade; off until he turns it on, kept on the
 * phone. Every door `arcadeFor` draws goes with it. */
const ARCADE_KEY = "dev/arcade/1";
let arcadeOn = false;
const arcadeSubs = new Set<(v: boolean) => void>();
void AsyncStorage.getItem(ARCADE_KEY)
  .then((raw) => {
    if (raw !== "1") return;
    arcadeOn = true;
    arcadeSubs.forEach((f) => f(true));
  })
  .catch(() => null);
export function setArcadeOn(v: boolean): void {
  arcadeOn = v;
  arcadeSubs.forEach((f) => f(v));
  void AsyncStorage.setItem(ARCADE_KEY, v ? "1" : "0").catch(() => null);
}
/* The switch as it stands; held at the app's root so every screen draws again when it moves. */
export function useArcadeOn(): boolean {
  const [v, setV] = useState(arcadeOn);
  useEffect(() => {
    setV(arcadeOn);
    arcadeSubs.add(setV);
    return () => {
      arcadeSubs.delete(setV);
    };
  }, []);
  return v;
}

/* THE OWNER'S DEV APP: what is built and not yet live (the events tab, lobbies under the plus,
   2026-12-12) shows only to an admin on a channel other than production. */
export const devFor = (me: Pick<Me, "isAdmin">): boolean => !!me.isAdmin && inDevApp();
