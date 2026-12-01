import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { mono } from "../site";
import { C, F } from "../theme";
import { PacePicker } from "./PacePicker";
import { useGamePace } from "./pace";
import { TUNE_DEFAULTS, TUNE_LIMIT, resetTuning, setTuning, tuningChanged, useTuning, type TuneKey, type Tuning } from "./tuning";

/* GAME TUNING (owner, 2026-11-30: "we need like a tuning page for the arcade. It can be inside of
 * my settings ... I'm really caring about tuning like the casting times ... The thing that I ...
 * need fine control of ... is the pacing that things happen at ... I need to be able to say light
 * strokes happen between 2 minutes and 1:58, and heavy strokes happen between this and this").
 * Each number a minus, the value and a plus; the value pressed is typed. A changed one carries
 * what it was. The same rows sit under the Playtest (Playtest.tsx), over the one stored tuning
 * (tuning.ts). The bands are kept as seconds from the game's pace and shown as paces at it. */

type RowDef = { k: TuneKey; label: string; said?: string; pace?: boolean; restart?: boolean; fmt?: (v: number) => string };
type Group = { head: string; rows: RowDef[] };
const x2 = (v: number) => v.toFixed(2);
const GROUPS: Group[] = [
  {
    head: "Pace bands",
    rows: [
      { k: "lightSlow", label: "Light, slow end", pace: true },
      { k: "lightFast", label: "Light, fast end", pace: true },
      { k: "heavySlow", label: "Heavy, slow end", pace: true },
      { k: "heavyFast", label: "Heavy, fast end", pace: true },
    ],
  },
  {
    head: "Casting, in pulls",
    rows: [
      { k: "jabCharge", label: "Jab", said: "Jab cast" },
      { k: "slamCharge", label: "Slam", said: "Slam cast" },
    ],
  },
  {
    head: "Damage",
    rows: [
      { k: "jabHit", label: "Jab", said: "Jab damage" },
      { k: "slamHit", label: "Slam", said: "Slam damage" },
      { k: "lastSlam", label: "Last boss slam ×", fmt: x2 },
      { k: "mob", label: "Big mob hits ×", fmt: (v) => v.toFixed(1) },
    ],
  },
  {
    head: "Shield and health",
    rows: [
      { k: "shieldPulls", label: "Shield turns" },
      { k: "boss", label: "Boss health", restart: true },
      { k: "roomFit", label: "Room health ×", fmt: x2, restart: true },
    ],
  },
];
const ROWS = GROUPS.flatMap((g) => g.rows);

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
/* "1:58", "158" or "118" (seconds) typed as a pace: whole seconds a 500, or null. */
function paceTyped(raw: string): number | null {
  const t = raw.trim();
  const m = /^(\d):?([0-5]\d)$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const n = Number(t);
  return Number.isFinite(n) && n >= 60 && n <= 300 ? Math.round(n) : null;
}

/* The target the bands are shown against: the game pace picked, or 2:00 for Mine. */
export function useTuneTarget(): number {
  const p = useGamePace();
  return typeof p === "number" ? p : 120;
}
const say = (r: RowDef, v: number, target: number) => (r.pace ? clock(target + v) : r.fmt ? r.fmt(v) : String(v));
/* What is changed, to read out: "Two pulls · Slam 18 · Light, fast end 1:57". */
export const tuningSaid = (t: Tuning, target: number): string =>
  [
    ...(tuningChanged(t).includes("casting") ? [castingSaid(t.casting)] : []),
    ...ROWS.filter((r) => tuningChanged(t).includes(r.k)).map((r) => `${r.said ?? r.label} ${say(r, t[r.k], target)}`),
  ].join(" · ");
const castingSaid = (v: number) => (v >= 2 ? "Two pulls" : "One pull");

/* CASTING: ONE PULL / TWO PULLS (owner, 2026-11-30, mobile/BUG-JUICE.md section 4: "sketch what a
 * two-slot casting game would look like"; built behind a switch so he can play one against the
 * other). One pull is the game as it was; two pulls reads a spell off a pair of pulls (cast.ts).
 * Stored with the rest of the tuning (tuning.ts `casting`); the next pull reads it. */
function CastingSwitch({ t }: { t: Tuning }) {
  const opt = (v: number) => {
    const on = (t.casting >= 2 ? 2 : 1) === v;
    return (
      <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => void setTuning({ casting: v })} style={({ pressed }) => ({ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 8, borderWidth: 2, borderColor: C.ink, backgroundColor: on ? C.ink : "transparent", opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 17, color: on ? C.paper : C.ink }}>{castingSaid(v)}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ marginBottom: 26 }}>
      <View style={{ borderBottomWidth: 1, borderColor: C.ink, paddingBottom: 6, marginBottom: 12 }}>
        <Text style={mono(11, true)}>Casting</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>{[1, 2].map(opt)}</View>
    </View>
  );
}

function Step({ r, t, target }: { r: RowDef; t: Tuning; target: number }) {
  const [typing, setTyping] = useState<string | null>(null);
  const v = t[r.k];
  const lim = TUNE_LIMIT[r.k];
  const was = TUNE_DEFAULTS[r.k];
  const changed = Math.abs(v - was) > 1e-9;
  const put = (n: number) => void setTuning({ [r.k]: n });
  const done = () => {
    if (typing != null) {
      const n = r.pace ? paceTyped(typing) : Number(typing.trim());
      if (n != null && typing.trim() !== "" && Number.isFinite(n)) put(r.pace ? n - target : n);
    }
    setTyping(null);
  };
  const btn = (label: string, d: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${r.label} ${d < 0 ? "down" : "up"}`} onPress={() => put(v + d)} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 8, borderWidth: 2, borderColor: C.ink, opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 20, color: C.ink }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 58, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{r.label}</Text>
        {r.restart ? <Text style={mono(9.5, false, C.gray, 0.08)}>next dive</Text> : null}
      </View>
      {btn("−", -lim.step)}
      <View style={{ width: 72, alignItems: "center" }}>
        {typing != null ? (
          <TextInput
            autoFocus
            value={typing}
            onChangeText={setTyping}
            onBlur={done}
            onSubmitEditing={done}
            keyboardType="numbers-and-punctuation"
            returnKeyType="done"
            selectTextOnFocus
            style={{ fontFamily: F.black, fontSize: 20, color: C.ink, textAlign: "center", minWidth: 64, paddingVertical: 4, borderBottomWidth: 2, borderColor: C.accent }}
          />
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={`${r.label}, ${say(r, v, target)}. Type a value`} onPress={() => setTyping(say(r, v, target))} hitSlop={8}>
            <Text style={{ fontFamily: F.black, fontSize: 20, color: changed ? C.accent : C.ink, fontVariant: ["tabular-nums"] }}>{say(r, v, target)}</Text>
          </Pressable>
        )}
        {changed ? <Text style={mono(9.5, false, C.gray, 0.06)}>{`was ${say(r, was, target)}`}</Text> : null}
      </View>
      {btn("+", lim.step)}
    </View>
  );
}

/* The rows, in their groups: the tuning page's, and the Playtest's panel. */
export function TuningRows({ target }: { target: number }) {
  const t = useTuning();
  const anyChanged = tuningChanged(t).length > 0;
  return (
    <View>
      <CastingSwitch t={t} />
      {GROUPS.map((g, i) => (
        <View key={g.head} style={{ marginTop: i ? 26 : 0 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", borderBottomWidth: 1, borderColor: C.ink, paddingBottom: 6 }}>
            <Text style={mono(11, true)}>{g.head}</Text>
            {i === 0 ? <Text style={mono(11, false, C.gray)}>{`at ${clock(target)}`}</Text> : null}
          </View>
          {i === 0 ? (
            <Text style={{ fontFamily: F.black, fontSize: 18, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 12, marginBottom: 4 }}>
              {`Light ${clock(target + t.lightSlow)} – ${clock(target + t.lightFast)}\nHeavy ${clock(target + t.heavySlow)} – ${clock(target + t.heavyFast)}`}
            </Text>
          ) : null}
          {g.rows.map((r) => (
            <Step key={r.k} r={r} t={t} target={target} />
          ))}
        </View>
      ))}
      <Pressable accessibilityRole="button" disabled={!anyChanged} onPress={() => void resetTuning()} style={({ pressed }) => ({ minHeight: 52, justifyContent: "center", marginTop: 20, opacity: !anyChanged ? 0.35 : pressed ? 0.6 : 1 })}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.accent }}>Reset to defaults</Text>
      </Pressable>
    </View>
  );
}

/* Settings → Game tuning: the game's pace, then the rows. */
export function GameTuning() {
  const target = useTuneTarget();
  return (
    <View>
      <Text style={[mono(11, true), { marginBottom: 8 }]}>Game pace</Text>
      <PacePicker />
      <View style={{ height: 26 }} />
      <TuningRows target={target} />
    </View>
  );
}
