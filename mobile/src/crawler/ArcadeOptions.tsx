import { useState, type ReactNode } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { BugJuicePlaytest } from "../arcade/BugJuiceScreen";
import { mono } from "../site";
import { C, F } from "../theme";
import { Btn } from "../ui";
import { openTelemetry } from "../telemetryDemo";
import { KartPlaytest } from "../arcade/KartRace";
import { Catch } from "../arcade/Catch";
import { GameTuning } from "./GameTuning";
import { PacePicker } from "./PacePicker";
import { Playtest } from "./Playtest";

/* ARCADE, ONE SCREEN (owner, 2026-11-30: "for now we can call it just arcade"; of GAME OPTIONS on
 * the connect page: "there needs to be a button, a screen to take me to a thing with these UI
 * elements to change them, not just have them on the main screen ... the game tuning section ...
 * That should be a link to game tuning"). What the game is set by before a row: its pace, the
 * game without a rower (Playtest.tsx), a row to Game tuning (GameTuning.tsx), and the demo rows
 * where a monitor is at hand (the connect page). The same rows on the connect page (ArcadePage,
 * below) and in Settings → Arcade (Settings.tsx). */

/* A row that leads to a page: Settings' own (Settings.tsx Go). */
export function ArcadeLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 60, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink }}>{label}</Text>
      <Text style={{ fontFamily: F.black, fontSize: 16, color: C.gray }}>→</Text>
    </Pressable>
  );
}

type Demo = { fast: () => void; real: () => void };

export function ArcadeOptions({ onTuning, onDemo, telemetry, admin }: { /* Game tuning, the owner's alone: no row without it. */ onTuning?: () => void; /* A demo row, sped up or at a clock's pace. */ onDemo?: Demo; /* The Telemetry demo, the owner's alone (../telemetryDemo.ts). */ telemetry?: boolean; /* The owner: what is in development is his alone (the kart race). */ admin?: boolean }) {
  const [playtest, setPlaytest] = useState(false);
  /* THE KART RACE WITHOUT A ROWER (owner, 2026-11-30: the race screen played like Mario Kart; in
   * development, so the owner's alone): arcade/KartRace.tsx. */
  const [kart, setKart] = useState(false);
  /* BUG JUICE, IN DEVELOPMENT (owner, 2026-11-30, mobile/BUG-JUICE.md; single player built 2026-12-01): ../arcade/BugJuiceScreen.tsx, the owner's alone. */
  const [juice, setJuice] = useState(false);
  return (
    <View>
      <Text style={[mono(11, true), { marginBottom: 8 }]}>Game pace</Text>
      <PacePicker />
      <Btn label="Play without rowing" quiet onPress={() => setPlaytest(true)} style={{ marginTop: 18 }} />
      {admin ? <Btn label="Kart race" quiet onPress={() => setKart(true)} style={{ marginTop: 10 }} /> : null}
      {admin ? <Btn label="Bug Juice" quiet onPress={() => setJuice(true)} style={{ marginTop: 10 }} /> : null}
      {telemetry ? <Btn label="Telemetry demo" onPress={() => void openTelemetry()} style={{ marginTop: 10 }} /> : null}
      <Modal visible={playtest} animationType="none" onRequestClose={() => setPlaytest(false)}>
        <Playtest onClose={() => setPlaytest(false)} />
      </Modal>
      {admin ? (
        <Modal visible={kart} animationType="none" supportedOrientations={["portrait", "landscape-left", "landscape-right"]} onRequestClose={() => setKart(false)}>
          <Catch name="Kart race" onClose={() => setKart(false)}>
            <KartPlaytest onClose={() => setKart(false)} />
          </Catch>
        </Modal>
      ) : null}
      {admin ? (
        <Modal visible={juice} animationType="none" supportedOrientations={["portrait", "landscape-left", "landscape-right"]} onRequestClose={() => setJuice(false)}>
          <Catch name="Bug Juice" onClose={() => setJuice(false)}>
            <BugJuicePlaytest onClose={() => setJuice(false)} />
          </Catch>
        </Modal>
      ) : null}
      {onDemo ? (
        <>
          <Text style={[mono(11, true), { marginTop: 26, marginBottom: 8 }]}>Demo row</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Btn label="Sped up" quiet onPress={onDemo.fast} style={{ flex: 1 }} />
            <Btn label="Real time" quiet onPress={onDemo.real} style={{ flex: 1 }} />
          </View>
        </>
      ) : null}
      {onTuning ? (
        <View style={{ marginTop: 14 }}>
          <ArcadeLink label="Game tuning" onPress={onTuning} />
        </View>
      ) : null}
    </View>
  );
}

/* The screen where there is no stack to push on (the connect page): a way back at its head, and
 * Game tuning opened in its place. */
export function ArcadePage({ admin, onBack, onDemo, pad }: { /* The owner: Game tuning is his alone. */ admin: boolean; onBack: () => void; onDemo?: Demo; /* The scroller it sits in. */ pad: (children: ReactNode) => ReactNode }) {
  const [tuning, setTuning] = useState(false);
  const back = () => (tuning ? setTuning(false) : onBack());
  return pad(
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={10} style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{tuning ? "← Arcade" : "← Back"}</Text>
      </Pressable>
      <Text style={{ fontFamily: F.black, fontSize: 34, lineHeight: 38, color: C.ink, marginTop: 2, marginBottom: 18 }}>{tuning ? "Game tuning" : "Arcade"}</Text>
      {tuning ? <GameTuning /> : <ArcadeOptions onTuning={admin ? () => setTuning(true) : undefined} onDemo={onDemo} telemetry={admin} admin={admin} />}
    </>,
  );
}
