import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/* THE GLOSSARY (owner, 2026-11-29: "If we're using a rowing term ... we
 * should have a glossary ... put that in settings ... if they click on it
 * once, then we don't highlight it ever again. They can turn it off").
 *
 * Every rowing word the app's analytics use, said plainly. A word here is
 * underlined the first time it shows on a page (term.tsx); a tap opens its
 * line and marks it seen on this phone, and it is never underlined again.
 * SETTINGS, GLOSSARY lists them all, with the switch that turns the
 * underlining off. Kept on the phone, not the account, like the look. */

export type GlossTerm = {
  id: string;
  /* How it is printed at the head of its line. */
  word: string;
  /* The ways it shows up in a sentence, matched whole, any case. */
  forms: string[];
  /* What it is, in a sentence or two. */
  say: string;
};

export const GLOSSARY: GlossTerm[] = [
  { id: "catch", word: "Catch", forms: ["catch"], say: "The front of the stroke: knees up, arms long, the moment the handle starts to take your weight." },
  { id: "drive", word: "Drive", forms: ["drive"], say: "The working half of the stroke, from the catch to the finish: legs push, then the back swings, then the arms pull." },
  { id: "finish", word: "Finish", forms: ["finish"], say: "The end of the drive: legs flat, handle at your ribs, leaning back a little." },
  { id: "recovery", word: "Recovery", forms: ["recovery"], say: "The way back up the slide to the catch, arms first, then body, then knees. You rest here; the flywheel keeps spinning." },
  { id: "split", word: "Split", forms: ["average split", "split", "splits", "per 500 m"], say: "How long 500 meters takes at your speed right now. 2:00 means two minutes for every 500 m. Lower is faster." },
  { id: "rate", word: "Rate (strokes a minute)", forms: ["strokes a minute", "stroke rate", "spm", "rate"], say: "How many strokes you take in a minute. Most steady rowing sits between 18 and 26; a sprint goes past 30. Neither high nor low is better on its own." },
  { id: "rateUp", word: "Rating up", forms: ["rated up", "rating up", "rate up", "rates up"], say: "Taking more strokes a minute. It speeds the boat up only if each stroke keeps its length; otherwise it is the same speed for more effort." },
  { id: "length", word: "Stroke length (meters a stroke)", forms: ["meters a stroke", "meters per stroke", "stroke length", "length"], say: "How far the flywheel carries you with one stroke. Speed is rate times length, so at the same rate a longer stroke is faster." },
  { id: "watts", word: "Watts", forms: ["watts", "watt"], say: "The power you put into the flywheel. It rises with the cube of speed: a little faster costs a lot more watts." },
  { id: "work", word: "Work per stroke (joules)", forms: ["work per stroke", "joules", "joule"], say: "The energy one stroke puts into the flywheel: how hard you pulled, times how far the handle travelled. Watts are this times your rate." },
  /* Matched only as "stroke count": "strokes" is in half the sentences. */
  { id: "strokes", word: "Strokes", forms: ["stroke count"], say: "How many times you pulled the handle in the piece. The same meters in fewer strokes means each stroke went further." },
  { id: "drag", word: "Drag factor", forms: ["drag factor", "drag"], say: "How heavy the flywheel feels, set by the damper (the lever on the fan cage) and how dusty the fan is. Most rowers sit between 110 and 140. It is not a score." },
  { id: "damper", word: "Damper", forms: ["damper"], say: "The lever on the side of the fan cage, 1 to 10. Higher lets in more air and feels heavier; it is gearing, not resistance you get fitter against." },
  { id: "force", word: "Force curve", forms: ["force curve", "force curves"], say: "How hard you pulled at each moment of one drive, the catch at the left and the finish at the right. One smooth hump is the mark." },
  { id: "peak", word: "Peak (of the push)", forms: ["peak", "peaks", "peaked"], say: "The hardest moment of the drive, said as how far through the drive it comes. A third to a half of the way is where the legs and back meet." },
  { id: "spread", word: "Split spread", forms: ["split spread", "spread"], say: "How far your stroke-by-stroke split wandered from its average, in seconds. About two strokes in three fall inside it. Smaller is steadier." },
  { id: "negative", word: "Negative split", forms: ["negative split", "negative splits"], say: "Rowing the second half quicker than the first. A small one is a well-paced piece." },
  { id: "steadyState", word: "Steady state", forms: ["steady state"], say: "Long rowing at an easy, even effort you could hold a conversation through. Most of a rower's meters are this." },
  { id: "ratio", word: "Drive to recovery", forms: ["drive to recovery"], say: "How long the recovery takes against the drive. 1 : 2 or slower is the rhythm to row: quick drive, slow way back." },
  { id: "moving", word: "Moving average", forms: ["moving average"], say: "Each point is the average of the strokes around it, so the line shows the trend and not every wobble." },
  { id: "middle", word: "The rower in the middle", forms: ["the rower in the middle", "the middle"], say: "The median of everybody's recordings: half the rowers are above, half below. One figure a rower, so nobody counts twice." },
  { id: "grade", word: "Grade", forms: ["grade", "grades"], say: "A to F, from where you stand among every rower: A is the top fifth, B the next fifth, and so on down to F." },
];

const BY_ID = new Map(GLOSSARY.map((t) => [t.id, t]));
export const termOf = (id: string) => BY_ID.get(id) ?? null;

/* Every form, longest first so "average split" is taken before "split". */
const FORMS = GLOSSARY.flatMap((t) => t.forms.map((f) => ({ f, id: t.id }))).sort((a, b) => b.f.length - a.f.length);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const FORM_RE = new RegExp(`\\b(${FORMS.map((x) => esc(x.f)).join("|")})\\b`, "gi");
const ID_OF = new Map(FORMS.map((x) => [x.f.toLowerCase(), x.id]));

/* A sentence cut into its plain runs and its known words. */
export function splitTerms(text: string): ({ text: string; id?: string })[] {
  const out: { text: string; id?: string }[] = [];
  let at = 0;
  FORM_RE.lastIndex = 0;
  for (let m = FORM_RE.exec(text); m; m = FORM_RE.exec(text)) {
    const i = m.index;
    if (i > at) out.push({ text: text.slice(at, i) });
    out.push({ text: m[0], id: ID_OF.get(m[0].toLowerCase()) });
    at = i + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/* ---- what this phone has seen, and the switch -------------------------- */

const KEY = "glossary/1";
type State = { on: boolean; seen: string[] };
let state: State = { on: true, seen: [] };
let loaded = false;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
const save = () => AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => null);

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as Partial<State>) : null;
    if (v) state = { on: v.on !== false, seen: Array.isArray(v.seen) ? v.seen.filter((x) => typeof x === "string") : [] };
  } catch {
    /* A phone that will not say keeps the defaults: on, nothing seen. */
  }
  tell();
}

export function markSeen(id: string): void {
  if (state.seen.includes(id)) return;
  state = { ...state, seen: [...state.seen, id] };
  tell();
  save();
}
export function setHighlight(on: boolean): void {
  state = { ...state, on };
  tell();
  save();
}
/* Every word underlined again, for a rower who turned it back on. */
export function forgetSeen(): void {
  state = { ...state, seen: [] };
  tell();
  save();
}

export function useGloss(): State {
  const [s, setS] = useState(state);
  useEffect(() => {
    const f = () => setS(state);
    subs.add(f);
    load();
    f();
    return () => {
      subs.delete(f);
    };
  }, []);
  return s;
}
