import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { LOGO_LENGTH, LOGO_PATH } from "./logo";
import { afterSplash } from "./splash";
import { C, F } from "./theme";
import { BOX, WORD_PATH, Wordmark, lockup } from "./wordmark";

/* THE MARK (owner, 2026-11-14: "change our logo to ROW with the O in the
 * Rowtember color"), and what it becomes (owner, 2026-11-21: "ROW turns
 * into 001 ... a nice little animation"): each letter is a wheel that rolls
 * up to the figure under it, one after the other, as an odometer turns
 * over. A word or a rower's number keeps the blue in its middle; a count of
 * meters is ink with its M in the blue.
 *
 * WHAT WAS THERE LEAVES THE SAME WAY (owner, 2026-11-21: "the old item
 * that was there kind of just leaves ... settings just kind of disappears
 * and it feels like it should either go up the top or go finish its
 * animation"). Two words of the same length turn over wheel for wheel; of
 * different lengths, the old one rolls up and out, letter by letter, while
 * the new one rolls up into its place.
 *
 * EVERY LETTER HAS ITS OWN MOMENT, however long the word (the same day, of
 * NOTIFICATIONS: "that back half, the ATIONS, looks like it comes up
 * almost as one block"): the stagger is spread over the whole word, not
 * stopped at the ninth letter.
 *
 * AND WHAT LEAVES IS GONE BEFORE WHAT COMES ARRIVES (owner, 2026-11-21, of
 * the stats' long count turning into PROFILE: "make sure the animation of
 * the item leaving the top finishes before the animation of something new
 * coming in ... move faster or wait. Probably a combination of both"). So
 * a word of another length leaves quickly, all of it inside a quarter of a
 * second however long it is, and the new word's first letter waits for
 * that before it starts up. Two words of one length still turn over wheel
 * for wheel, at once. */
const WHEEL = 32;
/* STATIC HEADERS (owner, 2026-11-29: "on the homepage the row pops in every
 * time. We don't want that. Same thing with notifications. That one rolls
 * in. When we go to log, that one rolls in ... I just don't want to have to
 * go through every single animation here and pick at it ... we just want to
 * go with static headers"). Every title in a bar is simply there: no wheel,
 * no word rolling out, no check rolling in, no ROW drawn in. This one switch
 * is the whole of it (Mark, RollIn, BadgeSlot, RowLockupIn); the rolling code
 * below is kept for the day he wants it back. */
export const MARKS_STILL = true;
const STILL = MARKS_STILL;
/* The leaving word: every letter under way inside OUT_SPREAD, each taking
 * OUT_MS; the arriving word starts after the last of it. */
const OUT_SPREAD = 100;
const OUT_MS = 150;
const WAIT = OUT_SPREAD + OUT_MS - 20;
/* "month": "11/26", the month's two figures in the blue (2026-11-23). */
/* "money": "$16.38", the dollar sign in the blue (M2D, 2026-11-25). */
export type MarkKind = "word" | "meters" | "month" | "money";

/* How a word is set: its size, and which ONE thing in it is the blue. A
 * count of meters: its M. A rower's number: what is between its first and
 * last figure. A word: its first O, as in ROW and LOG, or failing an O the
 * letter in its middle; and a word that opens on a Q wears it there
 * (owner, 2026-11-21: "let's make the Q on the questions the highlighted
 * thing here"), as FAQS wears its own (2026-11-23: "instead of questions,
 * let's just make it FAQs. Still the Q be the thing that is blue"). */
function setting(word: string, kind: MarkKind) {
  const n = word.length;
  const size = n > 9 ? 20 : n > 5 ? 23 : 26;
  const digits = /^\d+$/.test(word);
  const o = word.indexOf("O");
  const one = word === "FAQS" ? 2 : word[0] === "Q" ? 0 : o >= 0 ? o : Math.floor((n - 1) / 2);
  const blue = (i: number) => (kind === "money" ? i === 0 : kind === "month" ? i < 2 : kind === "meters" ? i === n - 1 : digits ? i > 0 && i < n - 1 : i === one);
  /* The whole word is under way inside about half a second. */
  const step = Math.min(55, 460 / Math.max(1, n));
  /* And on its way out, much faster. */
  const out = Math.min(24, OUT_SPREAD / Math.max(1, n));
  return { size, blue, step, out };
}

/* The word ROW in the bar is the wordmark, at the board's bar size: caps 13
 * tall beside a mark 30 wide (.claude/arcade-art/wordmark-fonts-2.html). */
const isRow = (word: string, kind: MarkKind) => word === "ROW" && kind === "word";
const BAR_CAP = 13;

/* A SHEET'S TITLE ROLLS IN AS IT OPENS (owner, 2026-11-29: "When I open
 * the shareables menu from the profile, the shareables icon at the top
 * doesn't animate ... Like it doesn't animate when it pops up, but before
 * it used to"). The bar's mark is drawn once and only rolls when its word
 * changes, so a first draw is still; SHAREABLES was a page under that bar,
 * where the word changing to it rolled it in, and is now a sheet with a
 * mark of its own, new each time it opens. `enter`: the first draw rolls in
 * from nothing, letter by letter, as a word of another length would. */
export function Mark(p: { label: string; kind: MarkKind; enter?: boolean }) {
  return STILL ? <StillMark label={p.label} kind={p.kind} /> : <RollingMark {...p} />;
}

/* The word as it is, at once. */
function StillMark({ label, kind }: { label: string; kind: MarkKind }) {
  const now = setting(label, kind);
  return (
    <View accessibilityRole="header" accessibilityLabel={label === "ROW" ? "Row" : label} style={{ height: WHEEL, alignItems: "center" }}>
      <View style={{ flexDirection: "row", height: WHEEL, alignItems: "center" }}>
        {isRow(label, kind) ? (
          <Wordmark cap={BAR_CAP} />
        ) : (
          label.split("").map((ch, i) => (
            <Text key={i} style={face(now.size, now.blue(i))}>
              {ch}
            </Text>
          ))
        )}
      </View>
    </View>
  );
}

function RollingMark({ label, kind, enter = false }: { label: string; kind: MarkKind; enter?: boolean }) {
  const [pair, setPair] = useState({ from: enter ? "" : label, fromKind: kind, to: label, turn: enter ? 1 : 0 });
  const kindRef = useRef(kind);
  useEffect(() => {
    setPair((p) => (p.to === label ? p : { from: p.to, fromKind: kindRef.current, to: label, turn: p.turn + 1 }));
    kindRef.current = kind;
  }, [label, kind]);
  const chars = pair.to.split("");
  /* ROW IS THE WORDMARK (wordmark.tsx; owner, 2026-11-29: "Anywhere where
     we have ROW or our logo, let's replace that there"): the curve and the
     word roll in and out as one piece, the way a word of another length
     does, never wheel for wheel. */
  const toMark = isRow(pair.to, kind);
  const fromMark = isRow(pair.from, pair.fromKind);
  const same = !toMark && !fromMark && pair.from.length === pair.to.length;
  const now = setting(pair.to, kind);
  const was = setting(pair.from, pair.fromKind);
  return (
    <View accessibilityRole="header" accessibilityLabel={pair.to === "ROW" ? "Row" : pair.to} style={{ height: WHEEL, alignItems: "center" }}>
      <View style={{ flexDirection: "row", height: WHEEL }}>
        {toMark ? (
          <RollIn key={`mark-${pair.turn}`} after={0} roll={pair.turn > 0}>
            <Wordmark cap={BAR_CAP} />
          </RollIn>
        ) : (
          chars.map((ch, i) => (
            <Wheel key={`${pair.turn}-${i}`} from={same ? pair.from[i] : ""} to={ch} roll={pair.turn > 0} delay={(same ? 0 : WAIT) + i * now.step} blue={now.blue(i)} fromBlue={was.blue(i)} size={now.size} />
          ))
        )}
      </View>
      {pair.turn > 0 && !same ? (
        /* The word that was here, on its way up and out. Wider than the new
           word or not, it stays centred on the same spot. */
        <View key={`out-${pair.turn}`} pointerEvents="none" style={{ position: "absolute", top: 0, left: -160, right: -160, height: WHEEL, flexDirection: "row", justifyContent: "center" }}>
          {fromMark ? (
            <View style={{ height: WHEEL, overflow: "hidden", justifyContent: "center" }}>
              <GoneBadge delay={0}>
                <Wordmark cap={BAR_CAP} />
              </GoneBadge>
            </View>
          ) : (
            pair.from.split("").map((ch, i) => <Gone key={i} ch={ch} delay={i * was.out} blue={was.blue(i)} size={was.size} />)
          )}
        </View>
      ) : null}
    </View>
  );
}

const face = (size: number, blue: boolean) => ({ fontFamily: F.black, fontSize: size, lineHeight: WHEEL, letterSpacing: 0.5, color: blue ? C.accent : C.ink, fontVariant: ["tabular-nums" as const], textAlign: "center" as const });
const EASE = Easing.bezier(0.2, 0.7, 0.2, 1);

function Wheel({ from, to, roll, delay, blue, fromBlue, size }: { from: string; to: string; roll: boolean; delay: number; blue: boolean; fromBlue: boolean; size: number }) {
  const a = useRef(new Animated.Value(roll ? 0 : 1)).current;
  useEffect(() => {
    if (roll) Animated.timing(a, { toValue: 1, duration: 380, delay, easing: EASE, useNativeDriver: Platform.OS !== "web" }).start();
  }, [a, roll, delay]);
  return (
    <View style={{ height: WHEEL, overflow: "hidden" }}>
      <Animated.Text style={[face(size, blue), { transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [WHEEL, 0] }) }] }]}>{to}</Animated.Text>
      {roll && from ? <Animated.Text style={[face(size, fromBlue), { position: "absolute", left: 0, right: 0, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -WHEEL] }) }] }]}>{from}</Animated.Text> : null}
    </View>
  );
}

/* One letter of the word that is leaving: up and out of its window. */
function Gone({ ch, delay, blue, size }: { ch: string; delay: number; blue: boolean; size: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: OUT_MS, delay, easing: Easing.in(Easing.quad), useNativeDriver: Platform.OS !== "web" }).start();
  }, [a, delay]);
  return (
    <View style={{ height: WHEEL, overflow: "hidden" }}>
      <Animated.Text style={[face(size, blue), { transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -WHEEL] }) }] }]}>{ch}</Animated.Text>
    </View>
  );
}

/* WHAT RIDES BESIDE THE MARK ROLLS IN WITH IT (owner, 2026-11-23: "the
 * verified icon doesn't animate in with the rower ... number, and I think
 * that it should"): up into its own window, the way a letter does, as the
 * mark's last letter lands. Keyed on the mark's word by the caller, so it
 * rolls again each time the word changes. `after` is how many letters the
 * word has. */
export function RollIn({ children, after, roll: asked = true }: { children: ReactNode; after: number; /* false: simply there, as on the first draw. */ roll?: boolean }) {
  const roll = asked && !STILL;
  const a = useRef(new Animated.Value(roll ? 0 : 1)).current;
  useEffect(() => {
    if (!roll) return;
    const step = Math.min(55, 460 / Math.max(1, after));
    Animated.timing(a, { toValue: 1, duration: 380, delay: WAIT + after * step, easing: EASE, useNativeDriver: Platform.OS !== "web" }).start();
  }, [a, after, roll]);
  return (
    <View style={{ height: WHEEL, overflow: "hidden", justifyContent: "center" }}>
      <Animated.View style={{ transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [WHEEL, 0] }) }] }}>{children}</Animated.View>
    </View>
  );
}

/* THE CHECK GOES WITH THE NUMBER TOO (owner, 2026-11-23: "where it's
 * transitioning that top title, and we're going from profile to something
 * else, the verified badge disappears on the leaving animation. It should
 * probably stay and leave with the 001 or whatever it is"). The slot beside
 * the mark: when the word changes, a check that was there rolls up and out
 * with the old word's letters, and one that belongs to the new word rolls
 * in after its letters (RollIn). `word` is the mark's word; `on`, whether
 * this word wears the check. */
export function BadgeSlot({ word, on, children }: { word: string; on: boolean; children: ReactNode }) {
  const [s, setS] = useState({ word, on, turn: 0, was: false });
  useEffect(() => {
    setS((p) => (p.word === word && p.on === on ? p : { word, on, turn: p.turn + 1, was: p.on }));
  }, [word, on]);
  /* Static: the check is there with its word, or it is not. */
  if (STILL) return on ? <View style={{ height: WHEEL, justifyContent: "center" }}>{children}</View> : null;
  const leaving = s.turn > 0 && s.was;
  if (!s.on && !leaving) return null;
  return (
    <View style={{ height: WHEEL, overflow: "hidden", justifyContent: "center" }}>
      {leaving ? (
        <View key={`out-${s.turn}`} pointerEvents="none" style={s.on ? { position: "absolute", left: 0, top: 0, bottom: 0, justifyContent: "center" } : { justifyContent: "center" }}>
          <GoneBadge delay={Math.min(OUT_SPREAD, 24 * 3)}>{children}</GoneBadge>
        </View>
      ) : null}
      {s.on ? (
        <RollIn key={`in-${s.turn}`} after={s.word.length}>
          {children}
        </RollIn>
      ) : null}
    </View>
  );
}

function GoneBadge({ children, delay }: { children: ReactNode; delay: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: OUT_MS, delay, easing: Easing.in(Easing.quad), useNativeDriver: Platform.OS !== "web" }).start();
  }, [a, delay]);
  return <Animated.View style={{ opacity: a.interpolate({ inputRange: [0, 0.9, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -WHEEL] }) }] }}>{children}</Animated.View>;
}

/* THE FEED'S ROW DRAWS ITSELF IN (owner, 2026-11-29: "when we're loading up
 * the row icon at the top, like on the home page ... we need to have the
 * letters come in one by one. Or ... the little swoosh drawn out ... it just
 * needs to animate when we go to this page"). The bar's lockup (wordmark.tsx,
 * the same sizes), taken apart: the curve is laid down from the catch to the
 * finish, as the splash draws it, and R, O and W roll up into their windows
 * one after the other as it goes, the way the mark's letters do. `play`
 * counts arrivals on the feed: each new one plays it again; 0 is simply
 * there. The first waits for the splash to go (splash.tsx afterSplash). */
const APath = Animated.createAnimatedComponent(Path);
/* The word's path is five outlines: R and its counter, O and its counter, W. */
const LETTERS = (() => {
  const s = WORD_PATH.match(/M[^Z]*Z/g) ?? [];
  return s.length === 5 ? [s[0] + s[1], s[2] + s[3], s[4]] : [WORD_PATH];
})();
const DRAW_MS = 560;
const LETTER_AT = 160;
const LETTER_STEP = 110;
const LETTER_MS = 380;
const RISE_MS = LETTER_AT + (LETTERS.length - 1) * LETTER_STEP + LETTER_MS;

export function RowLockupIn({ play }: { play: number }) {
  if (STILL)
    return (
      <View accessibilityRole="header" accessibilityLabel="Row" style={{ height: WHEEL, justifyContent: "center" }}>
        <Wordmark cap={BAR_CAP} />
      </View>
    );
  return <RowLockupDrawn play={play} />;
}

function RowLockupDrawn({ play }: { play: number }) {
  const l = lockup(BAR_CAP);
  const native = Platform.OS !== "web";
  const draw = useRef(new Animated.Value(play > 0 ? 0 : 1)).current;
  const rise = useRef(new Animated.Value(play > 0 ? 0 : 1)).current;
  useEffect(() => {
    if (play <= 0) return;
    draw.stopAnimation();
    rise.stopAnimation();
    draw.setValue(0);
    rise.setValue(0);
    const runs: Animated.CompositeAnimation[] = [];
    const off = afterSplash(() => {
      /* A dash offset is not a style the native driver carries; the letters' rise is. */
      runs.push(Animated.timing(draw, { toValue: 1, duration: DRAW_MS, easing: EASE, useNativeDriver: false }));
      runs.push(Animated.timing(rise, { toValue: 1, duration: RISE_MS, easing: Easing.linear, useNativeDriver: native }));
      runs.forEach((r) => r.start());
    });
    return () => {
      off();
      runs.forEach((r) => r.stop());
    };
  }, [play, draw, rise, native]);
  const top = (WHEEL - l.height) / 2;
  const ms = l.markW / BOX.w;
  const wx = l.markW + l.gap;
  const box = `0 0 ${l.width} ${l.height}`;
  return (
    <View accessibilityRole="header" accessibilityLabel="Row" style={{ width: l.width, height: WHEEL }}>
      <Svg width={l.width} height={l.height} viewBox={box} style={{ position: "absolute", left: 0, top }}>
        <G transform={`translate(0 ${(l.height - l.markH) / 2}) scale(${ms}) translate(${-BOX.x} ${-BOX.y})`}>
          <APath
            d={LOGO_PATH}
            fill="none"
            stroke={C.accent}
            strokeWidth={l.stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[LOGO_LENGTH, LOGO_LENGTH * 2]}
            strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [LOGO_LENGTH, 0] })}
            /* A dash of no length still wears its round cap: the dot waits for the line. */
            opacity={draw.interpolate({ inputRange: [0, 0.03, 1], outputRange: [0, 1, 1] })}
          />
        </G>
      </Svg>
      {LETTERS.map((d, i) => {
        const a = (LETTER_AT + i * LETTER_STEP) / RISE_MS;
        const b = (LETTER_AT + i * LETTER_STEP + LETTER_MS) / RISE_MS;
        return (
          <View key={i} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: l.width, height: WHEEL, overflow: "hidden" }}>
            <Animated.View style={{ transform: [{ translateY: rise.interpolate({ inputRange: [0, a, b, 1], outputRange: [WHEEL, WHEEL, 0, 0], easing: EASE, extrapolate: "clamp" }) }] }}>
              <Svg width={l.width} height={l.height} viewBox={box} style={{ marginTop: top }}>
                <G transform={`translate(${wx} ${l.wordY}) scale(${l.s})`}>
                  <Path d={d} fill={C.ink} />
                </G>
              </Svg>
            </Animated.View>
          </View>
        );
      })}
    </View>
  );
}
