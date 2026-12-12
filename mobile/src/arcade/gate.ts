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
export const arcadeFor = (me: Pick<Me, "isAdmin">): boolean => ARCADE_OPEN || (!!me.isAdmin && inDevApp());

/* THE OWNER'S DEV APP: what is built and not yet live (the events tab, lobbies under the plus,
   2026-12-12) shows only to an admin on a channel other than production. */
export const devFor = (me: Pick<Me, "isAdmin">): boolean => !!me.isAdmin && inDevApp();
