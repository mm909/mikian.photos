import { useState } from "react";
import * as AppleAuthentication from "expo-apple-authentication";
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SAME_ORIGIN, SITE, api } from "../api";
import { useSession } from "../session";
import { useAllTimeMeters, zeroed } from "../splash";
import { C, F, onLook } from "../theme";
import { BigBtn, Btn, Eyebrow, LinkChip, styles } from "../ui";
import { DrawnMark } from "../splash";
import { Wordmark } from "../wordmark";

/* SIGNING IN AND JOINING, the two doors in front of a rower's own screens.
 *
 * The account is the site's Google account (owner, 2026-11-20: "Yes, google
 * logins, same as rowtember"). On the web build served by the site the
 * site's own sign-in is used and its cookie carries over. On the phone the
 * app signs in with Google itself and trades the result for a token
 * (api/row100k/app/session); that button needs the phone's Google client
 * id, which does not exist until the first phone build. In development an
 * existing account can be entered by email. */

const fieldOf = () => ({ borderBottomWidth: 1, borderColor: C.ink, fontSize: 20, fontFamily: F.bold, paddingVertical: 8, color: C.ink, marginBottom: 16 }) as const;
let field = fieldOf();
onLook(() => {
  field = fieldOf();
});

/* SIGNING IN, SAID PLAINLY (owner, 2026-11-24, of the Developer sign-in:
 * "it just like pauses for a bit. There's no loading animation or
 * anything"). From the press until the account is read and the app swaps
 * to it (session.tsx take: the token, then /me), a dark bar with a spinner
 * in place of the quiet button. The first sign-in of a day is the slow
 * one: the server copies the sample rower's rows to the Developer then. */
/* THE LITTLE GRAPHIC: three lines of water under the count, the blue
 * fading as they go down, the way a hull leaves a wake. */
function Water() {
  const wave = (y: number) => `M0 ${y} Q 15 ${y - 5} 30 ${y} T 60 ${y} T 90 ${y} T 120 ${y} T 150 ${y} T 180 ${y}`;
  return (
    <Svg width={180} height={34} viewBox="0 0 180 34" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[8, 18, 28].map((y, i) => (
        <Path key={y} d={wave(y)} stroke={C.accent} strokeOpacity={1 - i * 0.3} strokeWidth={2} strokeLinecap="round" fill="none" />
      ))}
    </Svg>
  );
}

/* THE TOP HALF OF THE SIGN-IN PAGE (owner, 2026-11-24: "login page should
 * probably have the same preview as our splash screen. You should have like
 * the row app name and the total number of meters rowed. Because right now
 * it's kind of bare ... put some header there, do a little graphic"): the
 * splash's mark, its count of every meter logged (still, not rolling: the
 * splash has just rolled it), and the water under it. */
function Masthead() {
  const meters = useAllTimeMeters();
  return (
    <View style={{ alignItems: "center" }}>
      {/* THE WORDMARK (wordmark.tsx; owner, 2026-11-29: "Anywhere where we
          have ROW or our logo, let's replace that there"), at the board's big
          size: caps 48 tall, the mark 84 wide. It was ROW in Archivo Black
          with the O in the blue. */}
      <View accessibilityRole="header" accessibilityLabel="Row" style={{ paddingVertical: 16 }}>
        <Wordmark cap={48} />
      </View>
      <View style={{ height: 58, alignItems: "center", marginTop: 10 }}>
        {meters > 0 ? (
          <>
            <Text accessibilityLabel={`${fmt(meters)} meters rowed`} style={{ fontFamily: F.black, fontSize: 30, lineHeight: 36, color: C.ink, fontVariant: ["tabular-nums"] }}>
              {zeroed(meters, meters)}
              <Text style={{ color: C.accent }}> M</Text>
            </Text>
            <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2.2, color: C.gray, marginTop: 6 }}>METERS ROWED</Text>
          </>
        ) : null}
      </View>
      <View style={{ marginTop: 18 }}>
        <Water />
      </View>
    </View>
  );
}
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

function Working() {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Signing in" style={[styles.btn, { backgroundColor: C.ink, borderColor: C.ink, flexDirection: "row", alignItems: "center", justifyContent: "center", columnGap: 10 }]}>
      <ActivityIndicator color={C.paper} />
      <Text style={[styles.btnText, { color: C.paper }]}>Signing in…</Text>
    </View>
  );
}

/* THE SIGN-IN, REDONE (owner, 2026-11-30: "terrible login screen. So bad
 * ... Fix the login screen"): the two sign-ins as the first touch's big
 * rounded buttons, centred where the thumbs are, the developer's door and
 * the terms small under them. `bare` (the first touch) leaves the
 * masthead out: the intro opened on the count already. */
/* GOOGLE'S OWN BUTTON (owner, 2026-12-01: "I don't like the color on the
 * button for sign in for Google ... What is it normally? Whatever it
 * normally is, let's do that"): Google's light button, white with a grey
 * edge, its four-colour G, dark words; the corners round as Apple's beside it. */
function GoogleBtn({ onPress, busy }: { onPress: () => void; busy?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Sign in with Google" disabled={busy} onPress={onPress} style={({ pressed }) => ({ height: 64, borderRadius: 18, borderCurve: "continuous", borderWidth: 1, borderColor: "#747775", backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", justifyContent: "center", columnGap: 12, opacity: pressed || busy ? 0.7 : 1 })}>
      {busy ? (
        <ActivityIndicator color="#1F1F1F" />
      ) : (
        <Svg width={22} height={22} viewBox="0 0 48 48">
          <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </Svg>
      )}
      <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: F.bold, fontSize: 19, color: "#1F1F1F" }}>Sign in with Google</Text>
    </Pressable>
  );
}

export function SignIn({ bare }: { why: string; bare?: boolean }) {
  const { signInDev, signInSite, signInApple, signInReview } = useSession();
  const [email, setEmail] = useState("");
  /* The Developer's sign-in, a password alone, folded away until asked
     for: Apple's reviewer and the owner's own testing (2026-11-23). */
  const [review, setReview] = useState(false);
  const [pass, setPass] = useState("");
  const asReviewer = async () => {
    setBusy(true);
    setError("");
    try {
      await signInReview(pass);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work.");
    }
    setBusy(false);
  };
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dev = async () => {
    setBusy(true);
    setError("");
    try {
      await signInDev(email);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work.");
    }
    setBusy(false);
  };
  return (
    /* THE BUTTONS AND NOTHING ELSE (owner, 2026-11-23: "remove the copy at
       the top. On the sign-in page, it's just sign with Apple, sign with
       Google, and then the developer sign in, and then the terms and
       policy. We also don't need to say by signing in you agree"). The
       heading, the line of why, and the line on abusive content are gone. */
    /* THE BUTTONS NEAR THE MIDDLE (owner, 2026-11-24: "let's put the
       buttons closer to the center of the screen"): the masthead fills the
       top half and stands on the middle; the buttons start just under it.
       A scroll, so the Developer's field is never under the keyboard. */
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, padding: 20, paddingBottom: 96 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      {bare ? (
        /* THE LOGO, NO WORDS (owner, 2026-12-01: "instead of sign in to keep
           your rows ... we just need to show our logo"). */
        <View style={{ flex: 1, justifyContent: "flex-end", alignItems: "center", paddingBottom: 36 }}>
          {/* the splash's mark, drawing itself in (owner, 2026-12-01: "when I hit next to go to the
              login page, let's draw the logo") */}
          <DrawnMark count={false} />
        </View>
      ) : (
        <View style={{ flex: 1, justifyContent: "flex-end", paddingTop: 24, paddingBottom: 34 }}>
          {/* ONE COUNT (owner, 2026-12-09: "it lists our total numbers twice ... we have total
              meters rowed and then waves and then meters rowed and the same number ... We can
              remove the second one below it and just keep the top"). */}
          <Masthead />
        </View>
      )}
      <View style={{ flex: 1, width: "100%", maxWidth: 400, alignSelf: "center", rowGap: 12 }}>
      {/* SIGN IN WITH APPLE, on an iPhone (2026-11-21: Apple asks for it
          beside any other sign-in). Apple's own button, as Apple draws it.
          Closing the sheet is not an error. */}
      {Platform.OS === "ios" ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={18}
          style={{ height: 64 }}
          onPress={async () => {
            setBusy(true);
            setError("");
            try {
              const got = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL] });
              if (!got.identityToken) throw new Error("Apple did not finish that sign-in. Try again.");
              await signInApple(got.identityToken, [got.fullName?.givenName, got.fullName?.familyName].filter(Boolean).join(" "));
            } catch (err) {
              if ((err as { code?: string }).code !== "ERR_REQUEST_CANCELED") setError(err instanceof Error ? err.message : "That did not work.");
            }
            setBusy(false);
          }}
        />
      ) : null}
      {SAME_ORIGIN ? (
        <GoogleBtn
          onPress={() => {
            const back = typeof window !== "undefined" ? window.location.pathname : "/row100k/app/";
            /* Same host as the page, so the cookie it sets is the one this
               build reads. */
            Linking.openURL(`/sign-in?callbackUrl=${encodeURIComponent(back)}`);
          }}
        />
      ) : Platform.OS !== "web" ? (
        /* ON A PHONE: the site's own sign-in, in the phone's sign-in sheet,
           which hands the app its token when it is done. */
        <GoogleBtn
          busy={busy}
          onPress={async () => {
            setBusy(true);
            setError("");
            try {
              await signInSite();
            } catch (err) {
              setError(err instanceof Error ? err.message : "That did not work.");
            }
            setBusy(false);
          }}
        />
      ) : null}
      {Platform.OS !== "web" || !SAME_ORIGIN ? <EmailSignIn /> : null}
      {/* APP REVIEW SIGN-IN (owner, 2026-11-22: "Add a reviewer login").
          Apple's reviewer is handed a name and a password in the review
          notes; nobody else has them, and with none set on the server the
          door is shut. A quiet line until it is pressed. */}
      {review ? (
        <View style={{ marginTop: 22 }}>
          <Eyebrow>Developer sign-in</Eyebrow>
          <TextInput style={field} value={pass} onChangeText={setPass} autoCapitalize="none" autoCorrect={false} secureTextEntry placeholder="Password" placeholderTextColor={C.gray} accessibilityLabel="Developer password" onSubmitEditing={asReviewer} />
          {busy ? <Working /> : <Btn label="Sign in" quiet disabled={pass.length < 8} onPress={asReviewer} />}
        </View>
      ) : (
        <LinkChip label="Developer sign-in" tone="quiet" mark="" onPress={() => setReview(true)} style={{ alignSelf: "center", marginTop: 18 }} />
      )}
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 18, marginTop: 22 }}>
        <Text accessibilityRole="link" suppressHighlighting style={[styles.body, { fontSize: 13, textDecorationLine: "underline" }]} onPress={() => Linking.openURL(SITE + "/row100k/app-terms").catch(() => null)}>
          Terms
        </Text>
        <Text accessibilityRole="link" suppressHighlighting style={[styles.body, { fontSize: 13, textDecorationLine: "underline" }]} onPress={() => Linking.openURL(SITE + "/row100k/app-privacy").catch(() => null)}>
          Privacy policy
        </Text>
      </View>
      {__DEV__ ? (
        <View style={{ marginTop: 22 }}>
          <Eyebrow>Development: an existing account's email</Eyebrow>
          <TextInput style={field} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" accessibilityLabel="Account email" onSubmitEditing={dev} />
          <Btn label={busy ? "Signing in" : "Dev sign in"} quiet disabled={busy || !email.includes("@")} onPress={dev} />
        </View>
      ) : null}
      {error ? <Text style={[styles.body, { color: C.accent, marginTop: 12 }]}>{error}</Text> : null}
      </View>
    </ScrollView>
  );
}

/* SIGN IN WITH EMAIL (owner, 2026-12-12: a rower whose account was made with another address only
 * had Apple to choose, "I don't think it is possible to log in with like a Yahoo account ... if
 * there's any way we can reduce the number of duplicates"). Any email: six digits are sent to it,
 * typed back here, and the rower is in as the account that already has that address (Google's,
 * Apple's, or one made here), so an old account is found by its email instead of a new one made.
 * Google's light button beside the others until pressed; then the email, then the code. */
function EmailSignIn() {
  const { emailCode, signInEmail } = useSession();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [ticket, setTicket] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async (f: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await f();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work.");
    }
    setBusy(false);
  };
  const send = () => go(async () => setTicket(await emailCode(email.trim())));
  const enter = () => go(() => signInEmail(ticket, code));
  if (!open)
    return (
      <Pressable accessibilityRole="button" accessibilityLabel="Sign in with email" onPress={() => setOpen(true)} style={({ pressed }) => ({ height: 64, borderRadius: 18, borderCurve: "continuous", borderWidth: 1, borderColor: "#747775", backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
        <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: F.bold, fontSize: 19, color: "#1F1F1F" }}>Sign in with email</Text>
      </Pressable>
    );
  return (
    <View>
      {!ticket ? (
        <>
          <TextInput style={field} value={email} onChangeText={setEmail} autoFocus autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" autoComplete="email" placeholder="Your email" placeholderTextColor={C.gray} accessibilityLabel="Your email" onSubmitEditing={send} />
          {busy ? <Working /> : <BigBtn label="Send me a code" disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())} onPress={send} />}
        </>
      ) : (
        <>
          <Text style={[styles.body, { marginBottom: 8 }]}>{`We sent six digits to ${email.trim()}.`}</Text>
          <TextInput style={[field, { fontSize: 24, letterSpacing: 8, textAlign: "center" }]} value={code} onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))} autoFocus keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" placeholder="000000" placeholderTextColor={C.gray} accessibilityLabel="The code from the email" onSubmitEditing={enter} />
          {busy ? <Working /> : <BigBtn label="Sign in" disabled={code.length !== 6} onPress={enter} />}
          <LinkChip
            label="Use another email"
            tone="quiet"
            mark=""
            onPress={() => {
              setTicket("");
              setCode("");
              setError("");
            }}
            style={{ alignSelf: "center", marginTop: 12 }}
          />
        </>
      )}
      {error ? <Text style={[styles.body, { color: C.accent, marginTop: 10 }]}>{error}</Text> : null}
    </View>
  );
}

/* A signed-in account that has no rower yet: the three things the site's
 * join needs, sent to the same route.
 *
 * NO INSTAGRAM AT SIGN-UP (owner, 2026-11-28: "We don't need to ask for
 * Instagram when we first sign up ... I like having their Instagram because
 * I want to be able to see who they are ... But we don't have to"): the
 * handle is an optional line on Settings, Account; the join route has taken
 * none since 2026-09-24 and stores "". */
/* In a replay of the first touch (Intro.tsx) JOIN only steps on: nothing
 * is sent, and SIGN OUT is not drawn. */
export function Join({ preview, onPreviewJoin }: { preview?: boolean; onPreviewJoin?: () => void } = {}) {
  const { me, refresh, signOut } = useSession();
  /* YOUR NAME, AND THAT IS ALL (owner, 2026-11-30: "Let's just get their
   * name on the board. No man, woman, just their name"; "why am I typing in
   * a birthday on a keyboard"; "Why are we so high on the screen? Get me in
   * the middle where my thumbs are"; "no one more step"). The name the
   * sign-in gave (Google's, Apple's) is in the field already; the board and
   * the birthday are for settings, later (join route `nameOnly`). */
  const [name, setName] = useState(me.name ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = name.trim().length >= 2;
  const join = async () => {
    if (preview) return onPreviewJoin?.();
    setBusy(true);
    setError("");
    try {
      await api("/api/row100k/join", { body: { displayName: name, nameOnly: true } });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work.");
    }
    setBusy(false);
  };
  return (
    /* CALMER (owner, 2026-12-01: "this is looking a little cartoonish"): the
       words to the left, the name on a line, no box. */
    <View style={{ flex: 1, justifyContent: "center", padding: 24, paddingTop: 80, width: "100%", maxWidth: 440, alignSelf: "center" }}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 13, letterSpacing: 1.6, color: C.gray }}>YOUR NAME ON THE BOARD</Text>
      <TextInput
        style={[{ marginTop: 10, marginBottom: 26, paddingVertical: 10, borderBottomWidth: 2, borderColor: C.ink, fontFamily: F.black, fontSize: 30, color: C.ink }, Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null]}
        value={name}
        onChangeText={setName}
        maxLength={40}
        placeholder="Your name"
        placeholderTextColor={C.gray}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="done"
        onSubmitEditing={() => ok && join()}
        accessibilityLabel="Name on the board"
      />
      <BigBtn label={busy ? "Opting in" : "Opt in"} busy={busy} disabled={!ok} onPress={join} />
      {error ? <Text style={[styles.body, { color: C.accent, marginTop: 12, textAlign: "center" }]}>{error}</Text> : null}
      {preview ? null : (
        <Text accessibilityRole="button" onPress={signOut} suppressHighlighting style={{ textAlign: "center", fontFamily: F.bold, fontSize: 15, color: C.gray, paddingVertical: 18 }}>
          Sign out
        </Text>
      )}
    </View>
  );
}
