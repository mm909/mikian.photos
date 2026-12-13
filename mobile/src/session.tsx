import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import { STAMP } from "./splash";
import * as WebBrowser from "expo-web-browser";
import { API, ME_PATH, api, forgetReads, loadToken, peek, setToken, viewAs, type Me } from "./api";
import { buzz } from "./buzz";
import AsyncStorage from "@react-native-async-storage/async-storage";

/* The phone's own id, made once and kept: counts a phone that never signs in. */
const DEVICE_KEY = "row.device";
async function deviceId(): Promise<string> {
  try {
    const had = await AsyncStorage.getItem(DEVICE_KEY);
    if (had) return had;
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    await AsyncStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return "";
  }
}

/* WHO IS HOLDING THE PHONE. One read of /api/row100k/app/me when the app
 * opens and after anything that changes it (a sign-in, a join, a logged
 * row). Signed out is a state the app works in: the feed, the board, the
 * stats and anybody's profile are public, as they are on the site. */

type Session = {
  ready: boolean;
  me: Me;
  refresh: () => Promise<void>;
  /* DEVELOPMENT: sign in as an existing account by email (the server only
   * honours this outside a production build). */
  signInDev: (email: string) => Promise<void>;
  signInGoogle: (idToken: string) => Promise<void>;
  /* SIGN IN WITH APPLE: the token Apple's own sheet handed over, and the
   * name, which Apple gives only the first time. */
  signInApple: (appleToken: string, name: string) => Promise<void>;
  /* THE APP STORE REVIEWER'S SIGN-IN: a name and a password the owner sets
   * on the server and writes in the review notes (lib/appReview.ts). */
  signInReview: (pass: string) => Promise<void>;
  /* ON A PHONE: sign in through the site, in the phone's own sign-in sheet
   * (the site's /api/row100k/app/session/handoff says how). */
  signInSite: () => Promise<void>;
  signOut: () => Promise<void>;
  /* VIEWING AS A ROWER: the owner's own account with no admin, nothing
   * saved. `canView`: the account really is an admin. */
  asRower: boolean;
  canView: boolean;
  flipView: () => void;
};

const OUT: Me = { signedIn: false };
const Ctx = createContext<Session>({ ready: false, me: OUT, refresh: async () => {}, signInDev: async () => {}, signInGoogle: async () => {}, signInApple: async () => {}, signInReview: async () => {}, signInSite: async () => {}, signOut: async () => {}, asRower: false, canView: false, flipView: () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me>(OUT);
  const [ready, setReady] = useState(false);

  /* SIGNED IN STAYS SIGNED IN (owner, 2026-12-13: "when I booted up the app this morning. I was,
   * like, logged out ... I had to log back in"). A launch with no signal, or a site that did not
   * answer, used to open the app signed out though the phone still held the account. Now the
   * account the phone last read stands, and it is read again when the app comes back to the
   * front. Only the site saying "not signed in" signs the app out. */
  const shaky = useRef(false);
  const refresh = useCallback(async () => {
    try {
      const t = await loadToken();
      try {
        setMe(await api<Me>(ME_PATH));
        shaky.current = false;
      } catch {
        const last = t ? peek<Me>(ME_PATH) : null;
        if (last?.signedIn) setMe(last);
        shaky.current = !!t;
      }
    } catch {
      /* Nothing on the phone could be read: the app opens signed out. */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active" && shaky.current) void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /* THE APP, OPENED (owner, 2026-11-26: "I need to know who's using the
   * app"): once signed in, and each time the app comes back to the front,
   * the site counts a day of use (api/row100k/app/seen). Nothing waits on
   * it and nothing is said if it fails. */
  /* EVERY PHONE (owner, 2026-11-26: "Let's make sure we know about all
   * phones"): signed in or not, counted by the phone's own id when there
   * is no account. Not while the owner views as a rower: that is him. */
  const signedIn = me.signedIn;
  const lastSeen = useRef(0);
  useEffect(() => {
    if (!ready) return;
    const seen = () => {
      const now = Date.now();
      if (now - lastSeen.current < 60_000 || viewAs.rower) return;
      lastSeen.current = now;
      void deviceId().then((device) => api("/api/row100k/app/seen", { body: { platform: Platform.OS, version: STAMP, device } }).catch(() => null));
    };
    seen();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") seen();
    });
    return () => sub.remove();
  }, [signedIn, ready]);

  const take = useCallback(
    async (body: Record<string, string>) => {
      const r = await api<{ token: string }>("/api/row100k/app/session", { body });
      await setToken(r.token);
      await refresh();
    },
    [refresh],
  );

  const signInSite = useCallback(async () => {
    /* WHERE IT STOPS (2026-12-12: Google came back signed out and said nothing): each step is told
       to the site's log (session route, `note`), never the token itself. */
    const note = (text: string) => void fetch(`${API}/api/row100k/app/session`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: `${Platform.OS} ${text}`.slice(0, 300) }) }).catch(() => null);
    note("google: opening the sheet");
    const res = await WebBrowser.openAuthSessionAsync(`${API}/api/row100k/app/session/handoff`, "rowtember://auth");
    const back = "url" in res && typeof res.url === "string" ? res.url.replace(/token=[^&]+/, (m) => `token=<${m.length - 6} chars>`) : "";
    note(`google: sheet closed type=${res.type} url=${back}`);
    /* Closed without finishing: nothing happened, and that is not an error. */
    if (res.type !== "success") return;
    /* Nothing after a "#" is ours (Google's chooser leaves one, and the browser carries it to the
       end of this address), and a token is only its own letters. */
    const q = (res.url.split("#")[0] ?? "").split("?")[1] ?? "";
    const got = Object.fromEntries(q.split("&").map((p) => p.split("=").map(decodeURIComponent) as [string, string]));
    if (got.error) throw new Error(got.error);
    const clean = (got.token ?? "").match(/^[A-Za-z0-9._-]+/)?.[0] ?? "";
    if (!clean) throw new Error("Sign-in did not finish. Try again.");
    await setToken(clean);
    await refresh();
    /* Said out loud when the token did not open the account, in place of the page just staying. */
    const now = await api<Me>("/api/row100k/app/me").catch((e) => ({ signedIn: false, why: e instanceof Error ? e.message : "?" }) as Me & { why?: string });
    note(`google: token kept, signedIn=${now.signedIn}${"why" in now ? ` why=${(now as { why?: string }).why}` : ""}`);
    if (!now.signedIn) throw new Error("Google signed you in, but the app could not open your account. Try again.");
  }, [refresh]);

  /* VIEWING AS A ROWER (owner, 2026-11-26: "if I double tap my profile icon
   * on the bottom ... it just swaps my profile, kind of like Instagram ...
   * and it shows me the app as if I had the same account, but I was just a
   * user instead of an admin ... it needs to not make any permanent
   * changes"). The app's answers are read again as a rower's (api.ts
   * viewAs), and every save is stopped. Not kept: the app opens as the
   * owner again. */
  const [asRower, setAsRower] = useState(false);
  const [canView, setCanView] = useState(false);
  useEffect(() => {
    if (!asRower) setCanView(!!me.isAdmin);
    if (!me.signedIn) {
      setCanView(false);
      setAsRower(false);
      viewAs.rower = false;
    }
  }, [me, asRower]);
  const flipView = useCallback(() => {
    if (!canView) return;
    const next = !viewAs.rower;
    viewAs.rower = next;
    forgetReads();
    setAsRower(next);
    buzz.thud();
    void refresh();
  }, [canView, refresh]);

  const signOut = useCallback(async () => {
    viewAs.rower = false;
    setAsRower(false);
    await setToken(null);
    setMe(OUT);
    await refresh();
  }, [refresh]);

  return <Ctx.Provider value={{ ready, me, refresh, signInDev: (email) => take({ devEmail: email }), signInGoogle: (idToken) => take({ idToken }), signInApple: (appleToken, name) => take({ appleToken, name }), signInReview: (reviewPass) => take({ reviewPass }), signInSite, signOut, asRower, canView, flipView }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);
