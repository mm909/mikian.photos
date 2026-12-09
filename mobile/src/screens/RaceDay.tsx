import { useEffect, useState, type ReactNode } from "react";
import { Linking, Platform, Pressable, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { Eye, mono } from "../site";
import { C, F } from "../theme";
import { BigBtn, Waiting, useLoad } from "../ui";
import { Small } from "./Social";

/* RACE DAY 2 IN THE APP (owner, 2026-12-09). Two pages under Settings:
 *
 *   THE SIGN-UP ("Build a landing page for people to sign up for race day
 *   2, sign up for singles, sign up for doubles. We need it in the app and
 *   on the site"; "They're going to be able to select the time frame, so
 *   they'll know when"): the site's page (src/app/row100k/raceday2) brought
 *   over — the night in three lines, the four waves to press, each with its
 *   time, singles or doubles and its ten places, and the form the wave
 *   needs. It writes through the same route as the site.
 *
 *   THE OWNER'S CONSOLE ("inside of the options menu ... a special race day
 *   section"): each wave's ten ergs in order with who is on them and the
 *   double pairings, arrows to set who is on what erg, the waiver ticks,
 *   each rower's best 5K, and the message to the field, sent only on a
 *   second press that says to how many.
 *
 * Both in development: the console is an admin's; the sign-up answers an
 * admin only in production until race day 2 goes live (the site's
 * raceday2.ts RACE2_LIVE), and nothing links it for rowers yet — the
 * console does, as the owner's preview. */

const PATH = "/api/row100k/raceday2";
const ADMIN = "/api/row100k/raceday2/admin";
const WEB_NO_RING = (Platform.OS === "web" ? { outlineStyle: "none" } : {}) as object;
const field = () => ({ borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderCurve: "continuous", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: F.sans, fontSize: 16, color: C.ink }) as const;
const label = (t: string) => <Text style={[mono(10, false, C.gray, 0.14), { marginTop: 18, marginBottom: 6 }]}>{t}</Text>;

type Format = "single" | "double";
type WaveOpen = { n: number; format: Format; time: string; at: number; places: number; taken: number };
type Mine = { id: string; wave: number; format: Format; time: string; arrive: string; name: string; partnerName: string; partnerEmail: string; waiver: boolean; asPartner: boolean; by: string };
type State = {
  race: { title: string; when: string; year: number; venue: string; room: string; hours: string; meters: number; waiver: string; formats: Record<Format, { word: string; line: string }> };
  open: boolean;
  waves: WaveOpen[];
  mine: Mine | null;
  signedIn: boolean;
  name: string;
};

const errOf = (e: unknown) => (e instanceof Error ? e.message : "That did not work.");

/* ---------------------------------------------------------------- sign-up */

export function RaceDaySignup() {
  const { data, error, reload } = useLoad(() => api<State>(PATH), [], PATH);
  const [s, setS] = useState<State | null>(data);
  const [pick, setPick] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [waiver, setWaiver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    setS(data);
    const m = data.mine;
    setName(m && !m.asPartner ? m.name : data.name);
    setPartnerName(m && !m.asPartner ? m.partnerName : "");
    setPartnerEmail(m && !m.asPartner ? m.partnerEmail : "");
    setWaiver(m?.waiver ?? false);
  }, [data]);

  if (!s) return <Waiting error={error} onRetry={reload} />;
  const { race, mine } = s;

  const send = async (body: Record<string, unknown>) => {
    setBusy(true);
    setBad("");
    try {
      const next = await api<State>(PATH, { body });
      setS(next);
      setPick(null);
      setEditing(false);
      setLeaving(false);
    } catch (e) {
      setBad(errOf(e));
    } finally {
      setBusy(false);
    }
  };

  const choosing = !mine || editing;
  const chosen = s.waves.find((w) => w.n === pick) ?? null;

  return (
    <>
      <Text style={mono(11, true, C.accent, 0.14)}>{`${race.title} · ${race.meters.toLocaleString("en-US")} m`}</Text>
      <Text style={{ fontFamily: F.black, fontSize: 44, lineHeight: 46, color: C.ink, textTransform: "uppercase", marginTop: 8 }}>January 30</Text>
      <Text style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.soft, marginTop: 10 }}>
        {`${race.when.split(",")[0]}, ${race.hours}\n${race.venue}, ${race.room}`}
      </Text>

      {mine && !editing ? (
        <View style={{ marginTop: 26, borderWidth: 1.5, borderColor: C.ink, borderRadius: 12, borderCurve: "continuous", padding: 18 }}>
          <Text style={mono(11, true, C.gray, 0.14)}>{mine.asPartner ? `${mine.by} signed you up` : "You are in"}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 40, color: C.ink, marginTop: 6 }}>{mine.time}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.ink, marginTop: 4 }}>
            {`Wave ${mine.wave}, ${race.formats[mine.format].word.toLowerCase()}${mine.format === "double" && mine.partnerName ? ` with ${mine.partnerName}` : ""}. Be in the door by ${mine.arrive}.`}
          </Text>
          {!mine.waiver ? (
            <Pressable onPress={() => Linking.openURL(race.waiver).catch(() => null)} hitSlop={6}>
              <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.accent, marginTop: 8 }}>The gym's waiver is still to sign →</Text>
            </Pressable>
          ) : null}
          {!mine.asPartner && s.open ? (
            <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
              <Small
                label="Change"
                onPress={() => {
                  setEditing(true);
                  setPick(mine.wave);
                }}
              />
              {leaving ? <Small label={busy ? "Taking out" : "Give up my place"} fill disabled={busy} onPress={() => void send({ action: "withdraw" })} /> : <Small label="Withdraw" onPress={() => setLeaving(true)} />}
            </View>
          ) : null}
        </View>
      ) : null}

      {choosing ? (
        <>
          <Eye left="Pick a wave" right="Ten ergs a wave" style={{ marginTop: 30 }} />
          <View style={{ gap: 10 }}>
            {s.waves.map((w) => {
              const left = w.places - w.taken + (mine && !mine.asPartner && mine.wave === w.n ? 1 : 0);
              const full = left <= 0;
              const on = pick === w.n;
              const fg = on ? C.onAccent : C.ink;
              return (
                <Pressable
                  key={w.n}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on, disabled: full || !s.open }}
                  disabled={full || !s.open}
                  onPress={() => setPick(w.n)}
                  style={({ pressed }) => ({ borderWidth: 1.5, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.accent : C.card, borderRadius: 12, borderCurve: "continuous", padding: 16, opacity: full ? 0.45 : pressed ? 0.8 : 1 })}
                >
                  <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
                    <Text style={{ fontFamily: F.black, fontSize: 30, color: fg }}>{w.time}</Text>
                    <Text style={mono(11, true, fg, 0.14)}>{`Wave ${w.n}`}</Text>
                  </View>
                  <Text style={{ fontFamily: F.bold, fontSize: 16, color: fg, marginTop: 4 }}>{race.formats[w.format].word}</Text>
                  <Text style={{ fontFamily: F.sans, fontSize: 14, color: on ? C.onAccent : C.gray, marginTop: 2 }}>{race.formats[w.format].line}</Text>
                  <Places n={w.places} taken={w.taken} color={fg} />
                  <Text style={mono(10, false, on ? C.onAccent : C.gray, 0.12)}>{full ? "Full" : `${left} of ${w.places} ${w.format === "double" ? "pairs" : "places"} left`}</Text>
                </Pressable>
              );
            })}
          </View>
          {!s.open ? <Text style={[mono(11, false, C.gray, 0.12), { marginTop: 14 }]}>Sign-up is closed.</Text> : null}

          {chosen && s.open ? (
            s.signedIn ? (
              <View style={{ marginTop: 18 }}>
                {label("Your name")}
                <TextInput accessibilityLabel="Your name" value={name} onChangeText={(t) => setName(t.slice(0, 40))} maxLength={40} autoCorrect={false} style={[field(), WEB_NO_RING]} />
                {chosen.format === "double" ? (
                  <>
                    {label("Your partner")}
                    <TextInput accessibilityLabel="Your partner's name" value={partnerName} onChangeText={(t) => setPartnerName(t.slice(0, 40))} maxLength={40} autoCorrect={false} style={[field(), WEB_NO_RING]} />
                    {label("Their email, for the wave note")}
                    <TextInput accessibilityLabel="Your partner's email" value={partnerEmail} onChangeText={setPartnerEmail} maxLength={120} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" style={[field(), WEB_NO_RING]} />
                  </>
                ) : null}
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: waiver }} onPress={() => setWaiver(!waiver)} style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 20 }}>
                  <Tick on={waiver} />
                  <Text style={{ flex: 1, fontFamily: F.sans, fontSize: 15, color: C.ink }}>
                    {"I have signed the gym's "}
                    <Text style={{ color: C.accent }} onPress={() => Linking.openURL(race.waiver).catch(() => null)}>
                      waiver
                    </Text>
                  </Text>
                </Pressable>
                <View style={{ marginTop: 22 }}>
                  <BigBtn label={mine ? "Save" : chosen.format === "double" ? "Sign us up" : "Sign me up"} busy={busy} onPress={() => void send({ action: "enter", wave: chosen.n, name, partnerName, partnerEmail, waiver })} />
                </View>
                {editing ? (
                  <View style={{ marginTop: 10 }}>
                    <BigBtn
                      label="Cancel"
                      quiet
                      onPress={() => {
                        setEditing(false);
                        setPick(null);
                        setBad("");
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ) : (
              <Text style={[mono(11, false, C.gray, 0.12), { marginTop: 18 }]}>Sign in to sign up.</Text>
            )
          ) : null}
        </>
      ) : null}
      {bad ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 12 }]}>{bad}</Text> : null}
    </>
  );
}

/* The wave's places as marks, filled as they are taken. */
function Places({ n, taken, color }: { n: number; taken: number; color: string }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 12, marginBottom: 6 }}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: color, backgroundColor: i < taken ? color : "transparent" }} />
      ))}
    </View>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: on ? C.accent : C.gray, backgroundColor: on ? C.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
      {on ? <Text style={{ fontFamily: F.black, fontSize: 13, color: C.onAccent, lineHeight: 15 }}>✓</Text> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- console */

type Person = { name: string; email: string; waiver: boolean; best5k: string | null; rowerNumber: number | null };
type Line = { id: string; slot: number | null; rower: Person; partner: Person | null; note: string; told: boolean; createdAt: number };
type Board = {
  race: { title: string; when: string; year: number; venue: string; hours: string; slots: number };
  waves: (WaveOpen & { lines: Line[] })[];
  withdrawn: (Line & { wave: number })[];
  messages: { id: string; wave: number | null; body: string; pushed: number; emailed: number; at: number }[];
  message: { draft: string; fields: string[] };
  sent?: { people: number; pushed: number; emailed: number; dryRun: boolean };
};
type Preview = { people: number; withEmail: number; withAccount: number; sample: { to: string; subject: string; body: string } };

export function RaceDayAdmin({ onSignup }: { onSignup: () => void }) {
  const { data, error, reload } = useLoad(() => api<Board>(ADMIN), [], ADMIN);
  const [b, setB] = useState<Board | null>(data);
  const [bad, setBad] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data) setB(data);
  }, [data]);
  if (!b) return <Waiting error={error} onRetry={reload} />;

  const act = async (body: Record<string, unknown>): Promise<Board | null> => {
    setBusy(true);
    setBad("");
    try {
      const next = await api<Board>(ADMIN, { body });
      setB(next);
      return next;
    } catch (e) {
      setBad(errOf(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const total = b.waves.reduce((t, w) => t + w.taken, 0);
  const people = b.waves.reduce((t, w) => t + w.lines.reduce((u, l) => u + (l.partner ? 2 : 1), 0), 0);
  const owed = b.waves.reduce((t, w) => t + w.lines.reduce((u, l) => u + (l.rower.waiver ? 0 : 1) + (l.partner && !l.partner.waiver ? 1 : 0), 0), 0);

  return (
    <>
      <Text style={mono(11, true, C.accent, 0.14)}>{`${b.race.when}, ${b.race.year}`}</Text>
      <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.soft, marginTop: 6 }}>{`${b.race.venue} · ${b.race.hours}`}</Text>
      <View style={{ flexDirection: "row", marginTop: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line }}>
        <Fig v={String(total)} k="Places" />
        <Fig v={String(people)} k="Rowers" />
        <Fig v={String(owed)} k="Waivers owed" />
      </View>
      <Pressable accessibilityRole="link" onPress={onSignup} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 56, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>Sign-up page</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 3 }}>As a rower sees it. Not linked for rowers yet.</Text>
        </View>
        <Text style={{ fontFamily: F.black, fontSize: 16, color: C.gray }}>→</Text>
      </Pressable>

      {b.waves.map((w) => (
        <WaveBlock key={w.n} w={w} others={b.waves.filter((x) => x.n !== w.n && x.format === w.format)} busy={busy} act={act} />
      ))}

      {b.withdrawn.length ? (
        <>
          <Eye left="Withdrawn" right={String(b.withdrawn.length)} />
          {b.withdrawn.map((l) => (
            <View key={l.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line, gap: 10 }}>
              <Text style={{ flex: 1, fontFamily: F.sans, fontSize: 15, color: C.gray }}>{`${l.rower.name}${l.partner ? ` & ${l.partner.name}` : ""} · wave ${l.wave}`}</Text>
              <Small label="Put back" disabled={busy} onPress={() => void act({ action: "restore", id: l.id })} />
            </View>
          ))}
        </>
      ) : null}

      <SendBox b={b} busy={busy} setBusy={setBusy} setBad={setBad} onSent={setB} />
      {bad ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 12 }]}>{bad}</Text> : null}
    </>
  );
}

function Fig({ v, k }: { v: string; k: string }) {
  return (
    <View style={{ flex: 1, paddingVertical: 12 }}>
      <Text style={{ fontFamily: F.black, fontSize: 26, color: C.ink }}>{v}</Text>
      <Text style={mono(9, false, C.gray, 0.14)}>{k}</Text>
    </View>
  );
}

/* ONE WAVE: its ten ergs, in the owner's order. A line is a single rower,
 * or a pair one above the other with a bracket; the arrows move it an erg
 * up or down (and the whole order is saved, so the numbers are always
 * 1..n with no holes); the ticks are the waivers; the figure on the right
 * is the best 5K. The ergs nobody has are drawn as OPEN, to ten. */
function WaveBlock({ w, others, busy, act }: { w: WaveOpen & { lines: Line[] }; others: WaveOpen[]; busy: boolean; act: (b: Record<string, unknown>) => Promise<unknown> }) {
  const [open, setOpen] = useState<string | null>(null);
  const ids = w.lines.map((l) => l.id);
  const swap = (i: number, j: number) => {
    if (j < 0 || j >= ids.length) return;
    const next = [...ids];
    [next[i], next[j]] = [next[j], next[i]];
    void act({ action: "order", wave: w.n, ids: next });
  };
  const empty = Math.max(0, w.places - w.lines.length);
  return (
    <>
      <Eye left={`Wave ${w.n} · ${w.time} · ${w.format === "double" ? "Doubles" : "Singles"}`} right={`${w.taken} of ${w.places}`} />
      {w.lines.map((l, i) => (
        <View key={l.id} style={{ borderBottomWidth: 1, borderColor: C.line, paddingVertical: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ width: 30, fontFamily: F.black, fontSize: 20, color: l.slot ? C.ink : C.line }}>{String(i + 1)}</Text>
            <View style={{ flex: 1, gap: 6 }}>
              <PersonRow p={l.rower} onWaiver={(on) => void act({ action: "waiver", id: l.id, who: "rower", on })} disabled={busy} />
              {l.partner ? <PersonRow p={l.partner} onWaiver={(on) => void act({ action: "waiver", id: l.id, who: "partner", on })} disabled={busy} /> : null}
            </View>
            <View style={{ gap: 4 }}>
              <Arrow label="▲" a11y="Up an erg" disabled={busy || i === 0} onPress={() => swap(i, i - 1)} />
              <Arrow label="▼" a11y="Down an erg" disabled={busy || i === w.lines.length - 1} onPress={() => swap(i, i + 1)} />
            </View>
          </View>
          <Pressable onPress={() => setOpen(open === l.id ? null : l.id)} hitSlop={6} style={{ marginLeft: 40, marginTop: 6 }}>
            <Text style={mono(9, false, C.gray, 0.12)}>{`${l.told ? "Told · " : ""}${open === l.id ? "Less" : "More"}`}</Text>
          </Pressable>
          {open === l.id ? (
            <View style={{ marginLeft: 40, marginTop: 8, flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {others.map((o) => (
                <Small key={o.n} label={`To wave ${o.n}`} disabled={busy || o.taken >= o.places} onPress={() => void act({ action: "move", id: l.id, wave: o.n })} />
              ))}
              <Small label="Take out" disabled={busy} onPress={() => void act({ action: "withdraw", id: l.id })} />
            </View>
          ) : null}
        </View>
      ))}
      {Array.from({ length: empty }, (_, k) => (
        <View key={`open${k}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40, borderBottomWidth: 1, borderColor: C.line }}>
          <Text style={{ width: 30, fontFamily: F.black, fontSize: 20, color: C.line }}>{String(w.lines.length + k + 1)}</Text>
          <Text style={mono(10, false, C.gray, 0.14)}>Open</Text>
        </View>
      ))}
    </>
  );
}

function PersonRow({ p, onWaiver, disabled }: { p: Person; onWaiver: (on: boolean) => void; disabled: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`Waiver, ${p.name}`} accessibilityState={{ checked: p.waiver, disabled }} disabled={disabled} onPress={() => onWaiver(!p.waiver)} hitSlop={8}>
        <Tick on={p.waiver} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>
          {p.name}
          {p.rowerNumber !== null ? <Text style={{ fontFamily: F.sans, color: C.gray }}>{`  ${String(p.rowerNumber).padStart(3, "0")}`}</Text> : null}
        </Text>
        {p.email ? <Text numberOfLines={1} style={{ fontFamily: F.sans, fontSize: 12, color: C.gray }}>{p.email}</Text> : null}
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={{ fontFamily: F.black, fontSize: 15, color: p.best5k ? C.ink : C.line }}>{p.best5k ?? "—"}</Text>
        <Text style={mono(8, false, C.gray, 0.12)}>5K</Text>
      </View>
    </View>
  );
}

function Arrow({ label: l, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled} onPress={onPress} hitSlop={4} style={({ pressed }) => ({ width: 32, height: 28, borderWidth: 1, borderColor: C.line, borderRadius: 6, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.3 : pressed ? 0.6 : 1 })}>
      <Text style={{ fontSize: 11, color: C.ink }}>{l}</Text>
    </Pressable>
  );
}

/* THE MESSAGE (owner, 2026-12-09: "the ability to send out"). Written
 * here, words in braces filled in per rower ({name}, {wave}, {time},
 * {arrive}, {format}, {erg}); to every wave or one. PREVIEW shows how it
 * reads for the first rower and to how many it goes; only then does SEND
 * TO N appear, and that second press is what sends — a push to each phone
 * with the app, and the email to every address. Rowers outside the app get
 * mail from this, so it never goes on one press. */
function SendBox({ b, busy, setBusy, setBad, onSent }: { b: Board; busy: boolean; setBusy: (v: boolean) => void; setBad: (v: string) => void; onSent: (b: Board) => void }) {
  const [text, setText] = useState(b.message.draft);
  const [wave, setWave] = useState<number | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [done, setDone] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setBad("");
    try {
      await fn();
    } catch (e) {
      setBad(errOf(e));
    } finally {
      setBusy(false);
    }
  };
  const change = (f: () => void) => {
    f();
    setPreview(null);
    setDone("");
  };
  const chips: ReactNode[] = [null, ...b.waves.map((w) => w.n)].map((n) => (
    <Small key={String(n)} label={n === null ? "Every wave" : `Wave ${n}`} fill={wave === n} onPress={() => change(() => setWave(n))} />
  ));
  return (
    <>
      <Eye left="Send to the field" right="Push and email" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{chips}</View>
      {label(`The message · ${b.message.fields.join(" ")}`)}
      <TextInput accessibilityLabel="The message" value={text} onChangeText={(t) => change(() => setText(t.slice(0, 600)))} multiline maxLength={600} style={[field(), { minHeight: 110, textAlignVertical: "top" }, WEB_NO_RING]} />
      {preview ? (
        <View style={{ marginTop: 16, backgroundColor: C.tint, borderRadius: 10, borderCurve: "continuous", padding: 14 }}>
          <Text style={mono(10, true, C.gray, 0.12)}>{`To ${preview.sample.to} · ${preview.sample.subject}`}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.ink, marginTop: 8 }}>{preview.sample.body}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 10 }}>
            {`${preview.people} people: ${preview.withEmail} by email, a push to any of ${preview.withAccount} with an account and the app.`}
          </Text>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
        {preview ? (
          <>
            <Small label="Change" onPress={() => setPreview(null)} />
            <Small
              label={busy ? "Sending" : `Send to ${preview.people}`}
              fill
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  const next = await api<Board>(ADMIN, { body: { action: "send", text, wave, people: preview.people, confirm: true } });
                  onSent(next);
                  setPreview(null);
                  const s = next.sent;
                  setDone(s ? `${s.dryRun ? "Not sent (not production): would have been " : "Sent: "}${s.pushed} pushes, ${s.emailed} emails, ${s.people} people.` : "Sent.");
                })
              }
            />
          </>
        ) : (
          <Small
            label="Preview"
            disabled={busy}
            onPress={() =>
              void run(async () => {
                const r = await api<{ preview: Preview }>(ADMIN, { body: { action: "preview", text, wave } });
                setPreview(r.preview);
              })
            }
          />
        )}
      </View>
      {done ? <Text style={[mono(11, false, C.good, 0.1), { marginTop: 12 }]}>{done}</Text> : null}
      {b.messages.length ? (
        <>
          <Eye left="Sent" style={{ marginTop: 30 }} />
          {b.messages.map((m) => (
            <View key={m.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
              <Text style={mono(9, false, C.gray, 0.12)}>{`${new Date(m.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · ${m.wave ? `wave ${m.wave}` : "every wave"} · ${m.pushed} pushes · ${m.emailed} emails`}</Text>
              <Text numberOfLines={3} style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 19, color: C.ink, marginTop: 4 }}>{m.body}</Text>
            </View>
          ))}
        </>
      ) : null}
    </>
  );
}
