import { Fragment, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Alert, Animated, Easing, Image, Modal, PanResponder, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle } from "react-native";
import { useKeepAwake } from "expo-keep-awake";
import { milestone, projectedMeters } from "../erg/milestone";
import { ERG_STEPS, ErgStepArt } from "../ergSteps";
import type { DemoCtl, Erg } from "../erg/useErg";
import type { TelemetryDoc } from "../pm5/session";
import { arcadeFor, devFor } from "../arcade/gate";
import { LOBBIES_PATH, LobbiesScreen, clock, type LobbyList } from "./Lobbies";
import { WorkoutPicker } from "./WorkoutPicker";
import { Connected } from "./Connected"; /* 12-15 lobby */
import { IntervalBar } from "./Intervals"; /* 12-16 endrow */
import { EndPage, EndSheet, type EndAct, type EndStatus } from "./EndRow"; /* 12-16 endrow */
import { RaceRoom } from "./RaceRoom";
import { choose, keepLast, sendWorkout, type Workout } from "../erg/workout";
import { ArcadeLink, ArcadePage } from "../crawler/ArcadeOptions";
import { useSession } from "../session";
import { panelOff, panelOn } from "../panelTime";
import { liveView } from "../live/watch";
import { mono } from "../site";
import { ApiError, api, onRowsChanged, rowsChanged, type BoardRow } from "../api";
import type { HistRow } from "../erg/highlights";
import { autoOf, onAuto, sendPiece, type Saved } from "../autolog";
import * as ble from "../erg/ble";
import { PENDING_MIN_M, dropPending, loadPending, loadPendingDoc, onPending, type Pending } from "../store";
import { C, F, MONTHS, fmtClock, fmtInt, fmtPace, onLook } from "../theme";
import { Btn, Eyebrow, TelemetryMark, styles, sideways, holdTouches, useKeyboardHeight } from "../ui";
import { FRAME, finishRow, holdRow, logRow, offline, twinOf, localToday, pickPhoto, pickPhotos, shiftDay, type Picked, type Progress } from "../upload";
import { SignIn } from "./Account";
import { EditRow, type Editable } from "./EditRow";
import { GhostRace, useRace } from "./GhostRace";
import { RiverRace } from "./RiverRace";
import { ClubField } from "./ClubField";
import { clubRowing, useClub } from "../club";
import { Produced, useDirector } from "./Produced";
import { bindRow } from "../arcade/games";
import { useCrawler } from "../crawler/useCrawler";
import { CrawlerPage } from "../crawler/Crawler";
import { setBleed } from "../bleed";
import { monitorMounted } from "../orient";
import { useRaceLive } from "../erg/raceDayLive";
import { MAX_W, SHEET_W, monitorScale, sheetLook, useWide } from "../layout";

/* LOG A ROW. Two ways in: connect a Concept2 PM5 and row, or by hand.
 * Both end at the same form: two photos, the day, LOG.
 *
 * A ROW OFF THE MONITOR IS LOGGED BEFORE THE FORM (owner, 2026-11-23:
 * "Strava does this thing where it's like it automatically logs the row and
 * then lets you add the photos ... the intention is that every row gets
 * logged"; autolog.ts has when and which). The monitor says LOGGED at its
 * foot the moment the piece is over, with DONE and ADD PHOTOS under it. The
 * form is the same form, come to with the row already on the board: its
 * photos are two or none, its button adds them, and DELETE THIS ROW at its
 * foot is what DISCARD was. A row typed in by hand still needs its two
 * photos before it is logged at all.
 *
 * THE TWO BUTTONS ARE AT THE FOOT, side by side, under the thumb (owner,
 * 2026-11-21: "should those buttons be down at the bottom, like a connect
 * and then a log by hand, and then the top ... that's where the ...
 * monitors that come up can happen"). The top is how to connect, and the
 * monitors as they are found.
 *
 * THE DEMO ROW IS BACK, as a quiet line under the steps (owner, 2026-11-22,
 * for the App Store's reviewer, who has no rowing machine: "We can bring
 * back the demo row for now"; it had gone on 2026-11-21, "I don't think we
 * need it anymore"). A demo row is never logged outside development, so it
 * ends on its own analytics instead (`onDemoRead`): the read of the piece
 * the simulator rowed, kept nowhere.
 *
 * THERE IS ONE DEMO, 5,000 m at ten times a clock, about two minutes
 * (owner, 2026-11-22: "when I click the plus button, occasionally it brings
 * up like this full animation, and then if I click the plus, after, then it
 * brings me up like a worse demo"). There were two: the address a browser
 * can open the screen with rowed 5,000 m, the distance the field has most
 * rows over, and the line under the steps rowed 2,000 m, which hardly
 * anybody has rowed, so its race page was a lake with nobody on it.
 *
 * THE MONITOR (owner, 2026-11-20): "we don't need an animating wheel. Lets
 * stick to just numbers"; "I would like my avg pace and my current pace. My
 * avg pace should be primary"; "my meters and total time"; "there can be
 * other screens that we can swipe through like a carousel"; "I like the
 * button saying LOG x M"; "Lets make 2 views but should prob be sideways".
 * One monitor for every kind of piece: the four numbers always show; a set
 * distance adds the line to the next 10-second mark (erg/milestone.ts) and
 * the meters to go; a set time shows the meters it is on pace for; a plain
 * row shows the four numbers and no line. */

/* A row on the site already, as EDIT ROW takes it: no photos or words yet. */
const editableOf = (g: Saved): Editable => ({ id: g.rowId, day: g.day, meters: g.meters, seconds: g.seconds, title: g.title, caption: "", photos: [], photoKeys: [], telemetry: g.recorded });

export type Logged = { id: string; meters: number; seconds: number; day: string; doc?: TelemetryDoc; demo: boolean; device: string; strokes: number; avgWatts: number; /* A demo row "logged": what the form had in it, for the page it ends on, which is drawn on the phone. Nothing was sent. */ fake?: Faked };

/* A DEMO ROW GOES THROUGH THE WHOLE LOG (owner, 2026-11-24: "if I submit
 * the demo row, I want to run through like the post screen. Like I want to
 * be able to fake submit a row"). Its form is the real form, its bar runs as
 * if it were sending, and it lands on the page a logged row lands on, with
 * the all-time meters, the bars and the board moving, but nothing leaves the
 * phone: no row, no photos, no recording. The page says so at the top. */
export type Faked = { title: string; caption: string; seconds: number; photos: { full: string; thumb: string | null }[]; /* The day the form had (2026-11-29): the page said today, and read its date off the recording's UTC start, whatever day was picked. */ day?: string; /* The developer's replay of a row's end (erg/replay.ts, 2026-12-14): the board the page climbs and the rows the reading reads against, made up on the phone. */ board?: BoardRow[]; history?: HistRow[] };

/* The demo row's distance, and how many times faster than a clock it runs. */
const DEMO_METERS = 5000;
const DEMO_SPEED = 10;
/* Connect your erg, the three steps (each its picture in ergSteps.tsx). */
const STEPS = ERG_STEPS;

/* WHAT YOU HAVE DONE ON THIS ERG (owner, 2026-11-29: "when we find that
 * monitor, maybe that's where we can display, hey, you've connected to this.
 * You have this many sessions on this erg and this many meters on this
 * erg"). The site already keeps it: every recording is saved under the
 * monitor's name as the phone saw it ("PM5 430123456", RowTelemetry.device),
 * and GET /api/row100k/app/monitors groups the rower's own logged rows by it
 * (the same numbers as MONITORS ROWED ON in the profile's stats). Read when
 * the log is in front and again when a row is saved; by the monitor's name.
 * A monitor never rowed on, or one the phone could only call "PM5", says
 * nothing. */
type Tally = { meters: number; pieces: number };
function useErgTallies(on: boolean): (name: string) => string {
  const [by, setBy] = useState<Record<string, Tally>>({});
  const [news, setNews] = useState(0);
  useEffect(() => onRowsChanged(() => setNews((n) => n + 1)), []);
  useEffect(() => {
    if (!on) return;
    let live = true;
    api<{ ok: boolean; monitors?: { device: string; meters: number; pieces: number }[] }>("/api/row100k/app/monitors")
      .then((r) => {
        if (!live) return;
        const next: Record<string, Tally> = {};
        for (const m of r.monitors ?? []) next[m.device] = { meters: m.meters, pieces: m.pieces };
        setBy(next);
      })
      .catch(() => null);
    return () => {
      live = false;
    };
  }, [on, news]);
  return (name: string) => {
    const t = name && name !== "PM5" ? by[name] : undefined;
    return t && t.pieces > 0 ? `${fmtInt(t.pieces)} ${t.pieces === 1 ? "session" : "sessions"} · ${fmtInt(t.meters)} m on this erg` : "";
  };
}

export function RowScreen({ erg, opened, byHand, shown = true, onLogged, onLeave, onDemoRead }: { erg: Erg; /* Counts each time the plus opens this screen (App.tsx). */ opened: number; /* This opening was a LOG BY HAND (the empty profile's, App.tsx openLog): the form at once. */ byHand?: boolean; /* The screen is the one in front (App.tsx logOn); it stays mounted behind. */ shown?: boolean; onLogged: (r: Logged) => void; onLeave: () => void; /* A demo row, finished or left: its analytics open, and nothing is logged. */ onDemoRead: (doc: TelemetryDoc, meters: number) => void }) {
  const { ready, me } = useSession();
  const [arcadeOpen, setArcadeOpen] = useState(false);
  /* A demo's pretend title, the one the form gives it ("November #12"),
   * for a demo DONE from the monitor too (it had none). */
  const demoTitle = me.month && me.totals?.monthSessions !== undefined ? `${me.month.label.split(" ")[0]} #${me.totals.monthSessions + 1}` : "";
  const [form, setForm] = useState<"none" | "manual" | "erg" | "old">("none");
  const ergTally = useErgTallies(shown && !!me.me);
  /* RESUME LATER HOLDS A DEMO STILL (owner, 2026-11-29: "on the demo row, when I clicked resume
   * later, it still rowing"). RESUME LATER and ← APP only put the monitor away (App.tsx back), and
   * the demo's simulator (erg/link.ts simulate) went on rowing behind the app on its own timer. A
   * monitor stops when the rower does, so a real PM5's row is left as it was, recording; the demo
   * is held at II, and its own bar's 1× or 10× rows it on once the row is opened again. */
  const leave = () => {
    if (erg.demoCtl && erg.demoCtl.speed !== 0) erg.demoCtl.setSpeed(0);
    onLeave();
  };
  /* THE PLUS OPENS ON CONNECT YOUR ERG (owner, 2026-11-24: "if I click log
   * by hand and then I go back and then I click the plus again, then I'm
   * still on the manual log ... it should come back to the connect your erg
   * screen"). A row typed in by hand and left is let go of; a form about a
   * row that is on the board already (`erg`, `old`) is kept, as that row is
   * waiting on its photos. */
  useEffect(() => {
    /* OPENED BY HAND (owner, 2026-12-01: "the buttons we can have is like connect to your monitor
     * or log by hand"): a new rower's LOG BY HAND, on their empty profile, opens straight on the
     * form, with no looking for monitors behind it (marked as looked for this opening, so its
     * BACK lands on the connect page as a STOP LOOKING would). A row on the monitor, or a form
     * about a row already on the board, is left in front. */
    if (byHand && (erg.phase === "idle" || erg.phase === "scanning")) {
      lookedFor.current = opened;
      if (erg.phase === "scanning") erg.discard();
      setForm((f) => (f === "none" || f === "manual" ? "manual" : f));
      return;
    }
    setForm((f) => (f === "manual" ? "none" : f));
    // Each opening, with how it was asked for then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);
  /* LOOKING AS IT OPENS (owner, 2026-11-29: "can we just look for
   * Bluetooth in the background and show that page? ... we don't have to
   * click the connect ... if you see a rower, you tap the rower"): each time
   * the plus opens the log on a phone, it starts looking at once, as CONNECT
   * did; a monitor found is tapped to connect. Once per opening, so STOP
   * LOOKING or a failed look is not started again behind the rower's back;
   * CONNECT starts it again. Looking stops when the log is put away. */
  const lookedFor = useRef(-1);
  /* DISCONNECT (owner, 2026-12-13: "maybe I connected to the wrong rower ... I do need an option to
   * like exit this like row screen and go back to the where I was connecting page ... disconnect and
   * then connect to something else"): the monitor let go, the piece on it dropped (a row with
   * meters asks first, on the pause page), and the connect page looks again at once, so the right
   * monitor is a tap away. */
  const disconnect = () => {
    lookedFor.current = -1;
    erg.discard();
  };
  useEffect(() => {
    if (!shown || form !== "none" || !ble.hasScanList || lookedFor.current === opened) return;
    if (erg.phase !== "idle") return;
    lookedFor.current = opened;
    void erg.connect();
  }, [shown, opened, form, erg.phase]);
  /* Not while a race screen is open: the race room connects the PM5 from the events tab, with this
     screen behind it (RaceRoom.tsx, 12-15). */
  const raceOpen = useRaceLive();
  useEffect(() => {
    if (!shown && erg.phase === "scanning" && !raceOpen.watching) erg.discard();
  }, [shown, erg.phase, raceOpen.watching]);
  /* FREE ROW OR THE ARCADE, asked once the rowing machine is connected
   * (owner, 2026-11-24: "After the rowing machine connects, ask what to do:
   * free row, or play the arcade"). Only where there is an arcade, which is
   * the owner's for now (Monitor, showOn); anybody else goes straight to the
   * monitor as before. Asked again for the next connection. */
  const [mode, setMode] = useState<null | "free" | "arcade">(null);
  /* ROW TOGETHER, the lobbies (Lobbies.tsx), over this screen. In development: the owner's. */
  const lobbies = devFor(me);
  const [lobbyOpen, setLobbyOpen] = useState(false);
  /* A RACE PRESSED ON THE CONNECTED SCREEN (Connected.tsx, ROW Dev, 12-15): its race room, held here,
     the first thing under each of this screen's roots, so it lives on while the room has the monitor
     and the connected screen is not drawn. */
  const [room, setRoom] = useState<{ id: string; title: string } | null>(null);
  const roomEl = room ? <RaceRoom lobby={room} onClose={() => setRoom(null)} /> : null;
  /* The arcade's doors: in ROW Dev its switch (arcade/gate.ts arcadeFor); the store app as it was. */
  const arcadeDoor = devFor(me) ? arcadeFor(me) : !!(me.isAdmin || me.isDev);
  /* THE WORKOUT, WRITTEN TO THE PM5 (WorkoutPicker.tsx, erg/workout.ts; owner, 2026-12-14). Live
     for everyone (owner, 2026-12-15: "something I'd like to move to prod today ... is the write back.
     I tested it yesterday and it worked well"). A demo row is not written to (the simulator takes no commands); the
     piece is still named on its recording. */
  const [setting, setSetting] = useState(false);
  const [setSaid, setSetSaid] = useState("");
  const goRow = async (w: Workout) => {
    keepLast(w);
    choose(w);
    if (!erg.demo && !setSaid) {
      setSetting(true);
      try {
        await sendWorkout(erg.send, w, erg.said);
      } catch {
        setSetting(false);
        setSetSaid("Your PM5 didn't take it. Set it on the monitor.");
        return;
      }
      setSetting(false);
    }
    setSetSaid("");
    /* The dummy rower starts rowing what was picked, as a PM5 does once the rower pulls (erg/useErg.ts DUMMY). */
    if (erg.dummy) erg.rowDummy(w);
    setMode("free");
  };
  /* The dummy rower in the list of monitors: ROW Dev only. */
  useEffect(() => erg.allowDummy(devFor(me)), [me, erg]);
  const lobbySheet = lobbyOpen ? (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setLobbyOpen(false)}>
      <LobbiesScreen
        connected={erg.phase === "live" && !erg.demo}
        onClose={() => setLobbyOpen(false)}
        onConnect={() => {
          setLobbyOpen(false);
          if (erg.phase === "idle") erg.connect();
        }}
      />
    </Modal>
  ) : null;
  useEffect(() => {
    if (erg.phase !== "idle") return;
    setMode(null);
    setSetSaid("");
    fromForm.current = false;
  }, [erg.phase]);
  /* The piece as it stood when LOG was pressed: the monitor may still be
   * talking, and the row being logged must not move under the form. */
  const [snap, setSnap] = useState<{ meters: number; seconds: number; strokes: number; avgWatts: number; doc?: TelemetryDoc; /* The row is on the site already (autolog.ts). */ logged?: Saved } | null>(null);
  /* ROWS RECORDED AND NOT LOGGED (store.ts, Pending): read as the screen
   * opens and again whenever one is kept, logged or deleted. */
  const [pending, setPending] = useState<Pending[]>([]);
  /* The one being logged, with its recording read back off the phone. */
  const [old, setOld] = useState<{ p: Pending; doc?: TelemetryDoc; logged?: Saved } | null>(null);
  /* The kept piece LOG was pressed on, while it is on its way in; and a
   * fresh look at the list whenever the sender has news of any of them. */
  const [sending, setSending] = useState("");
  const [, setNews] = useState(0);
  /* The page the monitor was on, so a demo scrubbed elsewhere (the monitor
   * drawn again from nothing) stays on it. */
  const lastPage = useRef(0);
  /* BACK TO THE MONITOR from the form lands on the page LOG was pressed on
   * (2026-11-29, walking the demo row: it came back on the pace, not the
   * pause page the rower had left from). */
  const fromForm = useRef(false);
  useEffect(() => onAuto(() => setNews((n) => n + 1)), []);
  useEffect(() => {
    let on = true;
    const read = () => loadPending().then((list) => on && setPending(list));
    read();
    const off = onPending(read);
    return () => {
      on = false;
      off();
    };
  }, []);
  /* ALREADY LOGGED, GONE FROM HERE (owner, 2026-12-01, of two "Rowed, not logged yet" 329 m lines:
   * "These rows were logged, yeah?" — they were: December #2). The monitor can report a finished
   * piece again under a new id after it is logged (a reconnect), and those copies, totals only,
   * slipped past the logged list, which goes by id. So each time the log opens, the rower's own
   * logged recordings (api/row100k/app/telemetry-log) are read, and a kept piece that is one of
   * them is dropped for good: one that overlaps it in time with the same meters (to 2 m), or one of
   * the same meters and time to the meter and the second. NOT "the same meters within ten minutes":
   * his real rows that night were 330, 329, 331 and 327 m, four to eight minutes apart. A read
   * that fails drops nothing. */
  const pendingCount = pending.length;
  useEffect(() => {
    if (!pendingCount || !me.me) return;
    let on = true;
    api<{ pieces: { entryId: string | null; startedAt: string; meters: number; tenths: number }[] }>("/api/row100k/app/telemetry-log").then(
      (r) => {
        if (!on) return;
        const logged = (r.pieces ?? []).filter((x) => x.entryId).map((x) => ({ at: Date.parse(x.startedAt), m: x.meters, ms: Math.max(1000, x.tenths * 100) }));
        for (const p of pending) {
          const ms = Math.max(1000, p.seconds * 1000);
          const same = logged.some((l) => {
            const dm = Math.abs(l.m - p.meters);
            const overlap = l.at < p.at + ms && p.at < l.at + l.ms;
            return (overlap && dm <= 2) || (dm <= 1 && Math.abs(l.ms - ms) <= 1000 && Math.abs(l.at - p.at) < 24 * 3600e3);
          });
          if (same) void dropPending(p.id).catch(() => null);
        }
      },
      () => null,
    );
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, pendingCount, me.me?.rowerNumber]);
  /* LOG on a kept piece. With its recording it is logged there and then,
   * and the form comes up on a row that exists; a piece the phone kept only
   * the totals of goes in the old way, with its two photos. */
  const openOld = async (p: Pending) => {
    if (sending) return;
    const doc = p.hasDoc ? ((await loadPendingDoc(p.id)) ?? undefined) : undefined;
    if (!doc) {
      setOld({ p, doc });
      setForm("old");
      return;
    }
    setSending(p.id);
    const st = await sendPiece(p.id);
    setSending("");
    if (st.state !== "saved") return;
    setOld({ p, doc, logged: st });
    setForm("old");
  };

  /* A DEMO ROW BY ADDRESS, in a browser only: ?demo=5000 starts the
   * simulator over that distance as this screen opens, and &speed=4 sets
   * how many times faster than a clock it runs. For looking at the
   * monitor's pages with no rowing machine in the room; a demo row is
   * never logged outside development (Monitor, canLog). */
  useEffect(() => {
    if (Platform.OS !== "web" || erg.phase !== "idle" || typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search);
    const m = Number(q.get("demo"));
    if (!(m >= 100 && m <= 100_000)) return;
    const sp = Number(q.get("speed"));
    /* &as=real, in development only (useErg.ts): the simulator's row as a
     * row off a monitor, so a row logging itself can be seen end to end
     * against the sandbox. The site's build ignores it. */
    erg.startDemo(Math.round(m), sp >= 1 && sp <= 40 ? sp : DEMO_SPEED, q.get("as") === "real");
    // Once, as the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (ready && !me.signedIn) return <SignIn why="Logging a row needs your account." />;

  if (form === "erg" && snap) {
    /* Is the piece on the monitor still the one this form is about? A
     * rower who started another piece while the form was open keeps that
     * piece: the monitor is let go of only when it is still on this row. */
    const stillIt = !snap.logged || (erg.auto?.state === "saved" && erg.auto.rowId === snap.logged.rowId);
    /* A row that logged itself opens on EDIT ROW (owner, 2026-11-30): the
     * one page for a row's photos and words, right after and later alike. */
    if (snap.logged && !erg.demo) {
      const g = snap.logged;
      const out = (): Logged => ({ id: g.rowId, meters: g.meters, seconds: g.seconds, day: g.day, doc: snap.doc, demo: false, device: erg.name || "PM5", strokes: snap.strokes, avgWatts: snap.avgWatts });
      return (
        <EditRow
          row={editableOf(g)}
          onClose={() => {
            fromForm.current = true;
            setForm("none");
          }}
          onGone={() => {
            if (stillIt) erg.discard();
            setForm("none");
          }}
          onSaved={() => {
            bindRow(g.rowId, false).catch(() => null);
            if (stillIt) erg.discard();
            setForm("none");
            onLogged(out());
          }}
        />
      );
    }
    return (
      <Col>
      <LogForm
        fixed={{ meters: snap.meters, seconds: snap.seconds }}
        doc={snap.doc}
        fake={erg.demo}
        logged={snap.logged}
        onCancel={() => {
          fromForm.current = true;
          setForm("none");
        }}
        onGone={() => {
          if (stillIt) erg.discard();
          setForm("none");
        }}
        onDone={(id, day, meters, seconds, doc, fake) => {
          bindRow(id, erg.demo).catch(() => null);
          const out: Logged = { id, meters, seconds, day, doc, demo: erg.demo, device: erg.name || "PM5", strokes: snap.strokes, avgWatts: snap.avgWatts, fake };
          if (stillIt) erg.discard();
          setForm("none");
          onLogged(out);
        }}
      />
      </Col>
    );
  }
  if (form === "old" && old) {
    const { p, doc } = old;
    if (old.logged) {
      const g = old.logged;
      return (
        <EditRow
          row={editableOf(g)}
          onClose={() => setForm("none")}
          onGone={() => {
            setForm("none");
            setOld(null);
          }}
          onSaved={() => {
            dropPending(p.id).catch(() => null);
            setForm("none");
            setOld(null);
            onLogged({ id: g.rowId, meters: g.meters, seconds: g.seconds, day: g.day, doc, demo: false, device: p.device || "PM5", strokes: p.strokes, avgWatts: p.avgWatts });
          }}
        />
      );
    }
    return (
      <Col>
      <LogForm
        fixed={{ meters: p.meters, seconds: p.seconds }}
        doc={doc}
        day0={localToday(p.at)}
        logged={old.logged}
        back="Back"
        onCancel={() => setForm("none")}
        onGone={() => {
          setForm("none");
          setOld(null);
        }}
        onDone={(id, day, meters, seconds, d) => {
          dropPending(p.id).catch(() => null);
          setForm("none");
          setOld(null);
          onLogged({ id, meters, seconds, day, doc: d, demo: false, device: p.device || "PM5", strokes: p.strokes, avgWatts: p.avgWatts });
        }}
      />
      </Col>
    );
  }
  /* LOG BY HAND IS THE PAGE A ROW OFF THE MONITOR OPENS ON (owner, 2026-12-15: "the log by hand
   * screen should look very similar to the post row screen. Like these UIs should look pretty much
   * identical"): EDIT ROW, as LOG ROW (EditRow.tsx byHand), for a row not on the site yet. */
  if (form === "manual") {
    return (
      <EditRow
        row={{ id: "", day: localToday(), meters: 0, seconds: 0, title: demoTitle, caption: "", photos: [], photoKeys: [], telemetry: false }}
        onClose={() => setForm("none")}
        onSaved={() => setForm("none")}
        byHand={{
          onLogged: (id, day, meters, seconds) => {
            setForm("none");
            onLogged({ id, meters, seconds, day, demo: false, device: "", strokes: 0, avgWatts: 0 });
          },
        }}
      />
    );
  }
  /* THE RACE ROOM HAS THE MONITOR (RaceRoom.tsx): one monitor, not two. */
  if (erg.phase === "live" && raceOpen.roomMonitor) return <View style={{ flex: 1 }}>{roomEl}</View>;
  if (erg.phase === "live" && mode === null && devFor(me)) {
    return (
      <View style={{ flex: 1 }}>
        {roomEl}
        <Connected
          erg={erg}
          tally={ergTally(erg.name)}
          picker={<WorkoutPicker cta={setSaid ? "Row anyway" : "Row"} busy={setting} said={setSaid} onGo={(w) => void goRow(w)} />}
          onBack={leave}
          onDisconnect={disconnect}
          onRoom={setRoom}
          arcade={arcadeFor(me) ? () => setMode("arcade") : undefined}
        />
      </View>
    );
  }
  if (erg.phase === "live" && mode === null) {
    return (
      /* A phone's width of column on an iPad (src/layout.ts): the monitor takes the whole screen, its picker does not. */
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: 20, justifyContent: "center", width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>
        <Eyebrow>{erg.demo && !erg.dummy ? "Demo" : `Connected · ${erg.name || "PM5"}`}</Eyebrow>
        {!(erg.demo && !erg.dummy) && ergTally(erg.name) ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 4 }}>{ergTally(erg.name)}</Text> : null}
        <Text style={{ fontFamily: F.black, fontSize: 34, lineHeight: 38, color: C.ink, marginTop: 6, marginBottom: 24 }}>
          What are you <Text style={{ color: C.accent }}>rowing</Text>?
        </Text>
        {lobbySheet}
        <WorkoutPicker cta={setSaid ? "Row anyway" : "Row"} busy={setting} said={setSaid} onGo={(w) => void goRow(w)} />
        {lobbies ? (
          <Btn
            label="Race"
            onPress={() => {
              setMode("free");
              setLobbyOpen(true);
            }}
            style={{ marginTop: 12 }}
          />
        ) : null}
        {arcadeFor(me) ? <Btn label="Play the arcade" onPress={() => setMode("arcade")} style={{ marginTop: 12 }} /> : null}
        <Btn label={erg.demo && !erg.dummy ? "Stop the demo" : "Disconnect"} quiet onPress={disconnect} style={{ marginTop: 12 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Back to the app. The row keeps recording." onPress={leave} hitSlop={10} style={{ marginTop: 24, alignSelf: "center", paddingVertical: 8 }}>
          <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2.2, color: C.ink }}>← APP</Text>
        </Pressable>
      </ScrollView>
    );
  }
  if (erg.phase === "live") {
    const l = erg.live;
    /* The monitor went back to its menu, or a new piece has not started:
     * what was rowed before is one press away, over the monitor. */
    const waiting = l.meters < 1 ? pending[pending.length - 1] : undefined;
    /* To the form, with the piece as it stands; `logged` when it is on the
     * site already, whose own count of the meters and the time is the one
     * the form shows. */
    const toForm = (logged?: Saved) => {
      fromForm.current = false;
      setSnap({ meters: logged?.meters ?? Math.floor(l.meters), seconds: logged?.seconds ?? Math.max(1, Math.round(l.elapsedS)), strokes: l.strokes, avgWatts: l.wattN ? Math.round(l.wattSum / l.wattN) : 0, doc: erg.doc(), logged });
      setForm("erg");
    };
    return (
      <View style={{ flex: 1 }}>
        {roomEl}
        {waiting ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Log the ${fmtInt(waiting.meters)} meters you rowed`} onPress={() => openOld(waiting)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 20, minHeight: 52, borderBottomWidth: 1, borderColor: C.line, backgroundColor: C.paper, opacity: pressed ? 0.6 : 1 })}>
            <Text style={[styles.body, { flex: 1, color: C.ink }]} numberOfLines={1}>
              Not logged: <Text style={{ fontFamily: F.bold }}>{fmtInt(waiting.meters)} m</Text> in {fmtClock(waiting.seconds, false)}
            </Text>
            <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2, color: C.accent }}>{sending === waiting.id ? "LOGGING" : "LOG IT"}</Text>
          </Pressable>
        ) : null}
      <Monitor
        key={erg.demoCtl?.run ?? 0}
        erg={erg}
        resumed={opened}
        arcade={mode !== "free"}
        startPage={erg.demoCtl?.run || fromForm.current ? lastPage.current : undefined}
        onPage={(n) => (lastPage.current = n)}
        onLog={async () => {
          /* A piece too short to have a recording (under 100 m, or a few
           * pulls) goes in the old way: the form first, two photos. */
          if (!erg.demo && (l.meters < PENDING_MIN_M || l.strokes < 8)) {
            toForm();
            return;
          }
          const st = await erg.logNow();
          if (st?.state === "saved") toForm(st);
        }}
        onAdd={() => {
          if (erg.auto?.state === "saved") toForm(erg.auto);
        }}
        onDone={() => {
          const a = erg.auto;
          if (a?.state !== "saved") return;
          const out: Logged = { id: a.rowId, meters: a.meters, seconds: a.seconds, day: a.day, doc: erg.doc(), demo: erg.demo, device: erg.name || "PM5", strokes: l.strokes, avgWatts: l.wattN ? Math.round(l.wattSum / l.wattN) : 0, ...(erg.demo ? { fake: { title: demoTitle, caption: "", seconds: a.seconds, photos: [], day: a.day } } : {}) };
          erg.discard();
          onLogged(out);
        }}
        onRead={() => {
          const doc = erg.doc();
          if (!doc) return;
          const meters = Math.floor(l.meters);
          erg.discard();
          onDemoRead(doc, meters);
        }}
        onLeave={leave}
        onDisconnect={disconnect}
        lobby={() => {
          /* BACK TO THE CONNECTED SCREEN, the monitor kept (owner, 2026-12-15: "Discard must NOT
             disconnect"): the piece dropped (a logged one stays logged), the picker again. A demo
             stops, as its Discard always did. LIVE FOR EVERYONE 12-16 (owner: "All this stuff can go
             live"): the END page, ← BACK's sheet, no Resume later; the store app's picker is the
             connected screen's place until that screen is live too. */
          if (erg.demo && !erg.dummy) return disconnect();
          erg.drop();
          setMode(null);
        }}
      />
      </View>
    );
  }

  const looking = erg.phase === "scanning" || erg.phase === "connecting";
  /* A demo row from the connect page: the looking for monitors stopped first. */
  const demoGo = (speed: number) => {
    if (erg.phase === "scanning") erg.discard();
    erg.startDemo(DEMO_METERS, speed);
  };
  /* THE ARCADE'S SCREEN, in place of the connect page (crawler/ArcadeOptions.tsx). The looking
   * for monitors goes on behind it; a demo row stops it first. */
  if (arcadeOpen && arcadeDoor && (erg.phase === "idle" || erg.phase === "scanning")) {
    const demo = (speed: number) => () => {
      setArcadeOpen(false);
      demoGo(speed);
    };
    return (
      <ArcadePage
        admin={!!me.isAdmin}
        onBack={() => setArcadeOpen(false)}
        onDemo={{ fast: demo(DEMO_SPEED), real: demo(1) }}
        pad={(children) => (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        )}
      />
    );
  }
  return (
    <View style={{ flex: 1 }}>
      {roomEl}
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
        {/* THE TELEMETRY BOX (owner, 2026-11-29: "up top where we say
            telemetry. Let's make that in the nice box like we have it on
            the ... homepage"): the same mark a row with a recording wears on
            the feed (ui.tsx TelemetryMark), where the eyebrow "Telemetry ·
            Concept2 PM5" was. */}
        <TelemetryMark />
        <Text style={{ fontFamily: F.black, fontSize: 34, lineHeight: 38, color: C.ink, marginVertical: 6 }}>
          Connect your <Text style={{ color: C.accent }}>erg</Text>
        </Text>
        {/* ONE, TWO, THREE, in the order a first time on a PM5 goes (owner,
            2026-11-29: "Think like 1, 2, 3 instructions for how to ... like
            we're explaining to someone how to do it"): a big number, one
            short line to do, and its picture, bigger (ergSteps.tsx). */}
        {/* ON ONE PAGE (owner, 2026-11-29: "Close but it needs to fit on one
            page"): each step's picture sits beside its line, not under it,
            so the three steps, the demo buttons and a found monitor all show
            without a scroll on a phone. */}
        {STEPS.map((line, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
            <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.accent, width: 22 }}>{i + 1}</Text>
            <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 17, lineHeight: 22, color: C.ink }}>{line}</Text>
            <ErgStepArt step={i as 0 | 1 | 2} height={66} />
          </View>
        ))}
        {/* ARCADE IS ONE ROW (owner, 2026-11-30, of GAME OPTIONS here: "there
            needs to be a button, a screen to take me to a thing with these
            UI elements to change them, not just have them on the main
            screen"): the game's pace, the game without a rower, the demo
            rows and Game tuning are a press away (crawler/ArcadeOptions.tsx).
            The gate GAME OPTIONS had: an admin, or the developer sign-in
            Apple's reviewer uses (owner, 2026-11-26: "Do normal users see
            ... run a demo row real time? Because they probably shouldn't"). */}
        {lobbySheet}
        {lobbies ? <RowTogether onPress={() => setLobbyOpen(true)} /> : null}
        {(erg.phase === "idle" || erg.phase === "scanning") && arcadeDoor ? (
          <View style={{ marginTop: 8 }}>
            <ArcadeLink label="Arcade" onPress={() => setArcadeOpen(true)} />
          </View>
        ) : null}
        {erg.phase === "connecting" ? (
          <View style={[styles.row, { gap: 10, marginTop: 18 }]}>
            <ActivityIndicator color={C.ink} />
            <Text style={styles.body}>Connecting...</Text>
          </View>
        ) : null}
        {erg.phase === "scanning" ? (
          <View style={{ marginTop: 18 }}>
            <View style={[styles.row, { gap: 10, marginBottom: 8 }]}>
              <ActivityIndicator color={C.ink} />
              <Text style={styles.body}>{erg.found.length ? "Tap your monitor" : "Looking for your monitor"}</Text>
            </View>
            {/* WHAT TO DO ABOUT IT (owner, 2026-11-29: a normal rower sees
                only this line; "We need to update our looking for monitors
                little text"): what makes a PM5 show up, and what hides
                one (a monitor talks to one app at a time). */}
            {erg.found.length ? null : <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 19, color: C.gray, marginBottom: 8 }}>Not showing? Press Connect on the PM5, and close ErgData.</Text>}
            {erg.found.map((d) => (
              <Pressable key={d.id} accessibilityRole="button" onPress={() => erg.pick(d)} style={{ borderTopWidth: 1, borderColor: C.line, paddingVertical: 14 }}>
                <Text style={{ fontSize: 17, fontFamily: F.bold, color: C.ink }}>{d.name}</Text>
                {ergTally(d.name) ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 3 }}>{ergTally(d.name)}</Text> : null}
              </Pressable>
            ))}
          </View>
        ) : null}
        {erg.error ? <Text style={[styles.body, { color: C.accent, marginTop: 12 }]}>{erg.error}</Text> : null}
        {/* UNDER THE STEPS (owner, 2026-11-29: "this probably be below the instructions"). */}
        {pending.length ? <View style={{ marginTop: 18 }}><Unlogged rows={pending} sending={sending} onLog={openOld} /></View> : null}
        {/* The monitors rowed on are on the rower's own profile, in the stats (owner, 2026-11-29: "I want to remove the list ... from the connection page"; Profile.tsx MonitorsRowed). */}
      </ScrollView>
      {/* The foot, clear of the app's own bar. */}
      <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 92, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.paper }}>
        {/* BY HAND WHILE IT LOOKS (owner, 2026-11-30: "When we're connecting, we should still allow
            users to log by hand ... they shouldn't have to do stop looking and then log by hand"):
            the press stops the looking itself. */}
        <Btn
          label="Log by hand"
          quiet
          onPress={() => {
            if (erg.phase === "scanning") erg.discard();
            setForm("manual");
          }}
          disabled={erg.phase !== "idle" && erg.phase !== "scanning"}
          style={{ flex: 1 }}
        />
        {looking ? <Btn label="Stop looking" quiet onPress={erg.discard} style={{ flex: 1 }} /> : <Btn label="Connect" onPress={erg.connect} style={{ flex: 1 }} />}
      </View>
    </View>
  );
}

/* ---- row together ------------------------------------------------------ */

/* ROW TOGETHER on the connect page (owner, 2026-12-12: "I want users to be able to see that there's
   lobbies before they connect to a rower. That way, incentivizes to connect"): how many are open and
   the next one's start, a press to all of them. */
function RowTogether({ onPress }: { onPress: () => void }) {
  const [list, setList] = useState<LobbyList | null>(null);
  useEffect(() => {
    let on = true;
    api<LobbyList>(LOBBIES_PATH)
      .then((l) => on && setList(l))
      .catch(() => null);
    return () => {
      on = false;
    };
  }, []);
  const all = list ? [...list.invites, ...list.mine, ...list.open].filter((l) => l.state !== "done") : [];
  const next = all.sort((a, b) => a.startsAt - b.startsAt)[0];
  const line = !list ? "Lobbies" : all.length ? `${all.length} open · next ${clock(next.startsAt)}${list.invites.length ? ` · ${list.invites.length} invite${list.invites.length === 1 ? "" : "s"}` : ""}` : "None open. Start one.";
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16, padding: 16, borderRadius: 14, backgroundColor: C.ink, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.black, fontSize: 20, color: C.paper, textTransform: "uppercase" }}>Races</Text>
        <Text style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: 1.3, color: C.pale, textTransform: "uppercase", marginTop: 4 }}>{line}</Text>
      </View>
      <Text style={{ fontFamily: F.black, fontSize: 22, color: C.paper }}>›</Text>
    </Pressable>
  );
}

/* ---- rows not logged yet ----------------------------------------------- */

/* What the phone recorded off a monitor and the rower never logged (owner,
 * 2026-11-22: "if I go to log a row, maybe there should be a history of all
 * my rows that have been done on a rower"), newest first. A press opens the
 * same form a row ends on, with the meters and the time already in it; the
 * photos are added there. DELETE asks once more in place, and then the
 * recording is gone from the phone. */
function Unlogged({ rows, sending, onLog }: { rows: Pending[]; /* The one LOG was pressed on, on its way in. */ sending: string; onLog: (p: Pending) => void }) {
  const [sure, setSure] = useState("");
  const today = localToday();
  const when = (p: Pending) => {
    const day = localToday(p.at);
    const word = day === today ? "Today" : day === shiftDay(today, -1) ? "Yesterday" : day;
    const d = new Date(p.at);
    const h = d.getHours();
    return `${word}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
  };
  /* WHY IT IS STILL HERE, when there is a reason to give: the site would
   * not take it (its own words), it has not got through yet, or it is the
   * short half of a piece that was logged whole (autolog.ts). */
  const why = (p: Pending) => {
    const st = autoOf(p.id);
    if (st?.state === "saving") return "Logging it now";
    if (p.refused) return p.refused;
    if (st?.state === "refused") return st.error;
    if (st?.state === "waiting") return "Not sent yet. It sends itself when there is a signal.";
    if (p.dup) return "The first part of a longer row that is logged. Delete it, unless it was a row of its own.";
    return "";
  };
  return (
    <View style={{ marginBottom: 26 }}>
      <Eyebrow>Rowed, not logged yet</Eyebrow>
      {[...rows].reverse().map((p) => (
        <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderColor: C.line }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Log ${fmtInt(p.meters)} meters, ${when(p)}`} onPress={() => onLog(p)} style={({ pressed }) => ({ flex: 1, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
              <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(p.meters)} m</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.soft, fontVariant: ["tabular-nums"] }}>
                {fmtClock(p.seconds, false)} · {fmtPace(p.meters > 0 ? (p.seconds / p.meters) * 500 : 0)}
              </Text>
            </View>
            <Text style={[styles.body, { fontSize: 13 }]}>
              {when(p)}
              {p.hasDoc ? "" : " · totals only"}
            </Text>
            {why(p) ? <Text style={[styles.body, { fontSize: 13, color: C.accent }]}>{why(p)}</Text> : null}
          </Pressable>
          <Text accessibilityRole="button" accessibilityLabel={sure === p.id ? "Delete this recording for good" : "Delete this recording"} onPress={() => (sure === p.id ? (setSure(""), void dropPending(p.id).catch(() => null)) : setSure(p.id))} style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2, color: C.soft, paddingVertical: 14 }}>
            {sure === p.id ? "SURE?" : "DELETE"}
          </Text>
          <Text accessibilityRole="button" accessibilityLabel={`Log ${fmtInt(p.meters)} meters`} onPress={() => onLog(p)} style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2, color: C.accent, paddingVertical: 14 }}>
            {sending === p.id ? "LOGGING" : "LOG"}
          </Text>
        </View>
      ))}
    </View>
  );
}

/* ---- the monitor ------------------------------------------------------- */

const signed = (v: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1)} s`;
/* How long the meters stand still before the row counts as stopped. */
const IDLE_MS = 6000;
/* How long the monitor has to have called a piece finished before the
 * buttons come up for it. */
const END_HOLD_MS = 1200;
/* The monitor's pages, in their order, are `order` in Monitor: the pause
 * page, the club's field while in a club row, the pace (the page it opens
 * on), the race (up the page upright, across it on its side), and the show.
 * TITLE names each. */
/* How long the top bar's way back stays after the last touch. */
const BACK_MS = 4000;

/* THE MONITOR IN A RACE (owner, 2026-12-15: "as soon as we go, I need to see obviously my stats, but then
 * also where I'm sitting at in the race. And so that screen is probably just the current screen that
 * we already have ... with some extra information about placement and who's ahead of me and who's
 * behind me ... let's have it as a second screen ... that's the race version of it"). The race room
 * (RaceRoom.tsx) draws this monitor as it is, its pages and all, with the race as the page after the
 * pace, the place on the bar of every page, and ← RACE for ← APP. The row logs itself as any row. */
export function RaceMonitor({ erg, page, badge, strip, onBack, onDone, onLog, onDrop }: { erg: Erg; /* The race page (RaceRoom's placement). */ page: ReactNode; /* "3rd / 12" on the bar. */ badge: string; /* The race on every page (RaceRoom: the race module): over the pages upright, beside them on its side. */ strip?: ReactNode; onBack: () => void; /* DONE or ADD PHOTOS once the row is logged: back to the race's results. */ onDone: () => void; /* LOG and DISCARD mid-race are the race's opt out (RaceRoom). */ onLog?: () => void; onDrop?: () => void }) {
  return (
    <Monitor
      erg={erg}
      resumed={0}
      arcade={false}
      onPage={() => null}
      onLog={
        onLog ??
        (async () => {
          await erg.logNow();
        })
      }
      onAdd={onDone}
      onDone={onDone}
      onRead={() => null}
      onLeave={onBack}
      onDisconnect={onDrop ?? (() => erg.discard())}
      race={{ page, badge, strip }}
    />
  );
}

function Monitor({ erg, resumed, arcade, startPage, onPage, onLog, onAdd, onDone, onRead, onLeave, onDisconnect, lobby: toLobby, race: inRace }: { /* ROW DEV (12-15): back to the connected screen, the monitor kept (RowScreen); the row's end is a page, not buttons over the monitor. */ lobby?: () => void; /* In a race (RaceMonitor): its page after the pace, the place on the bar, ← RACE. */ race?: { page: ReactNode; badge: string; strip?: ReactNode }; erg: Erg; /* Counts each open of the log (RowScreen `opened`): a row held and come back to opens on the pause page. */ resumed: number; /* The arcade was picked over a free row (RowScreen, `mode`); the owner's alone for now. */ arcade: boolean; /* The page to open on, when the monitor is drawn again mid-row (a demo scrubbed). */ startPage?: number; onPage: (n: number) => void; /* LOG, on a piece that has not logged itself. */ onLog: () => void | Promise<void>; /* The row is logged: on to the form for its photos, or straight to its page. */ onAdd: () => void; onDone: () => void; onRead: () => void; onLeave: () => void; /* Let the monitor go, back to the connect page (RowScreen disconnect). */ onDisconnect: () => void }) {
  const { live, name, error, demo, auto } = erg;
  /* The row's game (arcade/games.ts) is told the row's id once it has one. */
  const boundRow = useRef<string | null>(null);
  useEffect(() => {
    if (auto?.state !== "saved" || !auto.rowId || boundRow.current === auto.rowId) return;
    boundRow.current = auto.rowId;
    bindRow(auto.rowId, demo).catch(() => null);
  }, [auto, demo]);
  /* LOG was pressed and the row is on its way in. */
  const [asking, setAsking] = useState(false);
  /* DISCARD on the pause page was pressed once; the second press throws the
   * row away. Off again the moment the page is left. */
  const [sureDrop, setSureDrop] = useState(false);
  const log = async () => {
    if (asking) return;
    setAsking(true);
    try {
      await onLog();
    } finally {
      setAsking(false);
    }
  };
  /* The screen stays on for as long as the monitor is up: a rower's hands
   * are on the handle, not the phone. */
  useKeepAwake();
  /* The phone may turn while these pages are up, and only then (orient.ts). */
  useEffect(() => monitorMounted(), []);
  const win = useWindowDimensions();
  const wide = win.width > win.height;
  /* ON AN IPAD THE MONITOR READS BIGGER (src/layout.ts monitorScale; owner,
   * 2026-11-29: "someone could put their iPad there"): every word and figure
   * on these pages is a phone's times `k`, which is 1 on a phone. */
  const k = monitorScale(win.width, win.height);
  const [w, setW] = useState(0);
  const [h, setH] = useState(0);
  /* THE PAGE IT OPENS ON IS THE SECOND (owner, 2026-11-28: "the page this
   * loads up on should be the pace, but the page before that should
   * probably be a pause menu"): the pause page is the first, one swipe to
   * the left, and the second is the pace, or the club's field while in a
   * club row (the field was the first page before the pause came). */
  const [page, setPage] = useState(startPage ?? 1);
  useEffect(() => {
    onPage(page);
    if (page !== 0) setSureDrop(false);
  }, [page, onPage]);
  /* ← APP GOES WHILE THE PHONE IS LEFT ALONE (owner, 2026-11-28: "can we
   * hide the app back if the phone has been ... not moved in a while ... if
   * I just have this on the rower, there's no reason ... to show ... click
   * the back arrow"). A few seconds after the last touch anywhere on the
   * monitor it fades out, and it takes no press while it is gone, so the
   * touch that brings it back cannot also leave the row. Any touch brings
   * it back for a few seconds. Touch is the sign, not the phone moving:
   * that would need a piece of the phone the app does not carry, and the
   * app is changed over the air. The pause page keeps it, being the page
   * a rower has come to on purpose. */
  const backFade = useRef(new Animated.Value(1)).current;
  const [backOn, setBackOn] = useState(true);
  const backTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backNative = Platform.OS !== "web";
  const touched = () => {
    if (backTimer.current) clearTimeout(backTimer.current);
    setBackOn(true);
    Animated.timing(backFade, { toValue: 1, duration: 150, useNativeDriver: backNative }).start();
    backTimer.current = setTimeout(() => {
      backTimer.current = null;
      setBackOn(false);
      Animated.timing(backFade, { toValue: 0, duration: 600, useNativeDriver: backNative }).start();
    }, BACK_MS);
  };
  useEffect(() => {
    touched();
    return () => {
      if (backTimer.current) clearTimeout(backTimer.current);
    };
    // Once, as the monitor comes up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const backShown = backOn || page === 0;
  const onLayout = (e: LayoutChangeEvent) => {
    setW(Math.round(e.nativeEvent.layout.width));
    setH(Math.round(e.nativeEvent.layout.height));
  };
  /* The width the pages were last put in their place at: while the phone
   * is being turned the pages are a new width and the strip is still where
   * the old one left it, and what it says of itself then is not a swipe. */
  const settled = useRef(0);
  /* Said as it moves and where it comes to rest: the rest is the page,
   * whatever the last word on the way there was. */
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => w && settled.current === w && setPage(Math.round(e.nativeEvent.contentOffset.x / w));
  /* THE PAGE IS TAKEN WHERE THE SWIPE COMES TO REST, NOT HALFWAY (owner,
   * 2026-11-30: "When swiping and switching between the different screens
   * in the live row view it stutters/jitters/jumps back to different
   * screens"). Taken halfway, the whole monitor drew again under the
   * finger, and onto the arcade or the river the bar at the top went away
   * mid-swipe, so the pages moved under it. On a phone the page is said
   * once, at rest; the web build has no rest event and keeps the old way.
   * A swipe is also never a tap (`next`): a quick flick could land as both
   * and turn one page further. */
  const swiping = useRef({ on: false, at: 0 });
  const swipeStart = () => {
    swiping.current = { on: true, at: Date.now() };
  };
  const swipeRest = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    swiping.current = { on: false, at: Date.now() };
    onScroll(e);
  };
  const meters = Math.floor(live.meters);
  /* A demo row is the simulator: it shows the screens, and its LOG walks
   * through the form and the page a row lands on without sending anything
   * (Faked, above). It was never logged outside development, and is not
   * logged in development now either. */
  const canLog = meters >= 1;
  /* HAS THE ROWER STOPPED (owner, 2026-11-20: "have them only pop up when
   * the rower is either just starting or just finished, prob just
   * finished"). The monitor says so itself when a set piece ends; for a
   * plain row, or a piece abandoned, the meters standing still for a few
   * seconds says it. Before the first stroke there is nothing to log, so
   * nothing shows: the way out then is the pause page. */
  const moved = useRef({ m: 0, at: Date.now() });
  if (live.meters !== moved.current.m) moved.current = { m: live.meters, at: Date.now() };
  /* NEVER ON THE FIRST STROKE (owner, 2026-11-23: "As soon as I started
   * rowing on the race view for live, like the first stroke, it pulled up
   * those buttons to like submit and cancel my row, and then they went
   * away. They just flashed for a moment"). What did it: "the meters have
   * stood still" was a note taken once a second, and before a row the
   * meters have stood at nothing for as long as the rower took to sit
   * down, so the note said STILL. The first stroke made the meters 1, the
   * note was up to a second old, and for that long the two together read
   * as a row that had stopped. Now it is worked out as the screen is
   * drawn, off the moment the meters last moved, so the stroke that moves
   * them is the one that clears it; the clock below only has the screen
   * drawn again a few times a second so the six seconds are noticed. And a piece
   * the monitor calls finished has to have been finished for a moment
   * (END_HOLD_MS) before it counts, so one stray word from the monitor as a
   * piece starts cannot bring the buttons up either. */
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 400);
    return () => clearInterval(t);
  }, []);
  const endedSince = useRef(0);
  if (!live.ended) endedSince.current = 0;
  else if (!endedSince.current) endedSince.current = Date.now();
  const at = Date.now();
  /* Not through an interval workout's rest: the meters stand still there on purpose (erg/model.ts). */
  const still = at - moved.current.at > IDLE_MS && live.interval?.phase !== "rest";
  const finished = live.ended && at - endedSince.current >= END_HOLD_MS;
  const over = meters >= 1 && (finished || !!error || still || !!auto);
  /* THE END IS A PAGE (owner, 2026-12-15: "Do NOT show Log/Discard on the monitor when the rower stops
   * (e.g. during rest). Instead, swipe over to an end screen ... total meters, total time, Log or
   * Discard. No stats there"). ROW Dev's: no buttons come up over the monitor when the meters stand
   * still; the end page is a swipe to the left, and the app turns to it when the PM5 says the piece is
   * finished (or the connection goes). The race room's monitor is as it was. */
  const endPage = !!toLobby && !inRace;
  /* ← BACK, TO THE CONNECTED SCREEN: a row with meters on it asks Log or Discard first ("never lose
     the row"). */
  const [askBack, setAskBack] = useState(false);
  const back = () => {
    if (!toLobby) return onLeave();
    if (canLog && auto?.state !== "saved") return setAskBack(true);
    toLobby();
  };
  /* A demo row's LOG is a pretend one (Faked); its analytics on their own
   * are the second line. Eight strokes in, there is a piece to read. */
  const canRead = demo && live.strokes >= 8;
  /* THE FOOT OF A ROW THAT IS OVER. A piece that logs itself (autolog.ts)
   * says so here, big enough to read from the seat: LOGGED, and under it
   * DONE and ADD PHOTOS. While it is on its way in the two wait. A piece
   * that did not get through says why, and keeps DISCARD and a second try.
   * A piece that does not log itself (stopped short of 500 m, or still
   * being rowed) has DISCARD and LOG as it always had, and LOG now logs it
   * there and then. */
  const said = (big: string, small: string, color: string) => (
    <View style={{ marginBottom: 10 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: F.black, fontSize: 24 * k, lineHeight: 28 * k, color, fontVariant: ["tabular-nums"] }}>
        {big}
      </Text>
      {small ? <Text style={{ fontFamily: F.mono, fontSize: 12 * k, lineHeight: 17 * k, color: C.soft, marginTop: 2 }}>{small}</Text> : null}
    </View>
  );
  const analytics = demo ? <Btn label="Just its analytics" quiet onPress={onRead} disabled={!canRead} style={{ marginTop: 10 }} /> : null;
  const ends =
    auto?.state === "saved" || auto?.state === "saving" || asking ? (
      <View>
        {auto?.state === "saved" ? said(`Logged · ${fmtInt(auto.meters)} m`, demo ? "A demo: nothing was saved. The photos are next, or not at all." : "It is on the board. Add the two photos now, or later from the row.", C.good) : said(`Logging ${fmtInt(meters)} m`, "Sending the row.", C.ink)}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Btn label="Done" quiet onPress={onDone} disabled={auto?.state !== "saved"} style={{ flex: 1 }} />
          <Btn label="Add photos" onPress={onAdd} disabled={auto?.state !== "saved"} style={{ flex: 2 }} />
        </View>
        {analytics}
      </View>
    ) : (
      <View>
        {auto?.state === "waiting" ? said("Not sent yet", `${auto.error} The row is kept on this phone and sends itself when it can.`, C.accent) : auto?.state === "refused" ? said("Not logged", auto.error, C.accent) : null}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Btn label={canLog ? "Discard" : "Disconnect"} quiet onPress={onDisconnect} style={{ flex: 1 }} />
          <Btn label={auto ? "Try again" : canLog ? `Log ${fmtInt(meters)} m` : "Log 0 m"} onPress={log} disabled={!canLog} style={{ flex: 2 }} />
        </View>
        {/* THE CONNECTION WENT PART WAY (owner, 2026-11-24: "how does
            progress work when we have to stop in the middle of a row ... we
            need to be able to still log the meters"). The meters so far are
            on the phone already (useErg.ts keeps them as it drops), and LOG
            logs them. RECONNECT finds the monitor again and goes on with the
            piece: the monitor still has its whole count, so the recording
            picked up there is the row, and the part before it is kept on the
            phone, marked as its first half (autolog.ts, NEVER TWICE). */}
        {error && !demo ? <Btn label="Reconnect and go on" quiet onPress={erg.connect} style={{ marginTop: 10 }} /> : null}
        {analytics}
      </View>
    );
  /* THE PACE IS THE FIRST PAGE, THE RACE THE SECOND, FOR EVERY PIECE
   * (owner, 2026-11-28: "The pace screen is really good, actually. That's
   * probably the first page. The first page is the pace screen. Second page
   * is the race screen"). The race used to be first for a set distance
   * (2026-11-22, "let's have that be the main screen") and the pages jumped
   * back to it as the monitor named its distance; with the pace first
   * either way there is nothing to jump to. A plain row or a set time has
   * nobody to race, and the race page says so. */
  const raceFirst = live.targetM > 0;
  const shared = useRace(live.targetM);
  /* ROW CLUB'S FIELD IS THE FIRST PAGE while the club row is on and this
   * phone is in it (owner, 2026-11-28: "Everyone's going to be doing their
   * own thing ... their boat will stop rowing whenever they're done";
   * ClubField.tsx); the pace and the race follow. */
  const inClub = clubRowing(useClub());
  const pages = useRef<ComponentRef<typeof ScrollView>>(null);
  /* The club row starting brings the pages back to its field, the one after
   * the pause. */
  const clubWas = useRef(inClub);
  useEffect(() => {
    if (clubWas.current === inClub) return;
    clubWas.current = inClub;
    pages.current?.scrollTo({ x: w, animated: false });
    setPage(1);
    // Only as the club row starts or stops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inClub]);
  /* A HELD ROW COMES BACK ON ITS PAUSE PAGE (owner, 2026-11-29: "if I
   * click resume later and I click the plus button again, it should know
   * that there's a row there ... it should just resume it ... bring up the
   * pause screen"). RESUME LATER and ← APP leave the row recording on the
   * phone; the plus, or the ROWING strip over the app's bar (App.tsx
   * openLog), brings the monitor back, and it is on the pause page, LOG and
   * RESUME under the thumb. Not as the monitor first comes up: that is the
   * pace (THE PAGE IT OPENS ON, above). */
  const resumedWas = useRef(resumed);
  useEffect(() => {
    if (resumedWas.current === resumed) return;
    resumedWas.current = resumed;
    pages.current?.scrollTo({ x: 0, animated: false });
    setPage(0);
  }, [resumed]);
  /* Edge to edge: the lanes are the width of the page ("let's extend the
   * lanes to be the full width"), and the race page keeps its own margins
   * for its figures. */
  /* ONE RACE PAGE, THE WAY THE PHONE IS HELD (owner, 2026-11-28: "let's do
   * the race upright is just when the phone is vertical, and the race
   * horizontal is when it's horizontal ... I don't want there to be 2 pages
   * of the race ... Vertical will go up and down, and horizontal will go
   * left and right"). It was two pages upright, across and then up the page
   * (2026-11-22); now the one page draws the course up the page while the
   * phone is upright and across it on its side. */
  /* THE PRODUCED ROW is the page after the race (owner, 2026-11-23: "I want
   * to produce a screen that they're looking at ... like a 20-minute
   * television show"; Produced.tsx, and its director in erg/director.ts).
   * One more page, and every page there was is still there. A set distance
   * only, as the race is. The director is held here, beside the race, so
   * it has watched the whole row whichever page was up. MINE: one swipe
   * from the race and not ahead of it, until he has seen it on a phone;
   * the race is the page he said to land on. */
  /* THE SHOW (owner, 2026-11-24, 3 AM: the 5K as a show by the clock, with
   * 159 as a match against bots; arcade/show.ts, screens/Show.tsx). For the
   * owner the produced page IS the show, from the intro to the last chest,
   * and for a plain row too, where it is the page after the numbers. The
   * ready check, the match and its celebration are laid over whichever
   * other page is in view, so they are seen without a swipe; not on the way
   * out, and not once the row has stopped. OWNER ONLY for now: the App
   * Store build has no games, and everybody else's produced page is as it
   * was. (The single-player 159 against rocks, arcade/useArcade.ts, is kept
   * in the code and no longer dropped into the row.) */
  const { me } = useSession();
  const showOn = arcadeFor(me) && arcade;
  const directed = useDirector(erg, shared);
  /* THE ROW CRAWLER IS THE ARCADE (owner, 2026-11-28, of the dungeon-crawler prototype: "I think
   * this is good to go into the app for now ... we can replace [the current game] with this guy";
   * "we don't have to keep the other version"). src/crawler/; the show (arcade/show.ts,
   * screens/Show.tsx) is no longer reached from the row. */
  const crawled = useCrawler(erg, showOn);
  /* THE PAGES IN THEIR ORDER, each with the name the top bar gives it
   * (owner, 2026-11-24: "I want the top of each one of these to show me the
   * title of the screen ... where that live 5000 is, let's show the name of
   * the screen that I'm looking at"). FOUR AT MOST (owner, 2026-11-28: "we
   * don't need the rate watts and heart screen, and I also think we don't
   * want the split chart ... the split chart and the splits I think can be
   * removed"): the pace, the race, the show where there is one (the
   * owner's arcade; for anybody else the produced row of a set distance,
   * as it was). THE WAY OUT IS THE PAUSE PAGE, TO THE LEFT OF THE REST
   * (owner, 2026-11-28: "the page before that should probably be a pause
   * menu, like a pause, submit, stuff like that menu. There could be a
   * resume later function"). It is what the last page, END THE ROW, was,
   * folded in: log it, resume later, discard. */
  /* THE SHOW IS RETIRED (owner, 2026-11-29: "I think we're retiring the show ... For now, we
   * retire the show"): the produced row (Produced.tsx, erg/director.ts) is no page of anybody's
   * row now. The code stays, unused, for when it comes back: put `raceFirst ||` back here. The
   * owner's arcade (the crawler, showOn) keeps the "show" slot. */
  const prodOn = showOn;
  /* THE RIVER RACE, the owner's only (2026-11-29: "I did see a screenshot of the race ... Make
   * sure that's in the UI ... so I can test that"): the race prototype on the race's own field, the
   * page after the race, for a set distance. RiverRace.tsx. */
  const riverOn = arcadeFor(me) && raceFirst;
  const order: PageKey[] = inRace ? ["pause", "pace", "room"] : ["pause", ...(inClub ? (["club"] as const) : []), "pace", "race", ...(riverOn ? (["river"] as const) : []), ...(prodOn ? (["show"] as const) : [])];
  const clubPage = order.indexOf("club");
  /* THE PANEL LOOKED AT (owner, 2026-11-26: "which panel users are
   * spending their time on"), while a monitor is up (panelTime.ts). */
  const panelKey = erg.phase === "live" ? (order[page] ?? null) : null;
  useEffect(() => {
    if (panelKey) panelOn(panelKey);
    else panelOff();
    /* And for whoever is watching this rower (live/watch.ts). */
    liveView.page = panelKey;
  }, [panelKey]);
  useEffect(
    () => () => {
      panelOff();
      liveView.page = null;
    },
    [],
  );
  /* WHERE THE CRAWLER IS, for whoever is watching (live/watch.ts): read as
   * each beat goes, never on a frame. */
  useEffect(() => {
    if (!showOn) return;
    liveView.crawl = () => {
      const c = crawled.crawler.current;
      if (!c) return null;
      const s = c.snapshot();
      return { floor: s.floor, room: s.room, rooms: s.rooms, hp: s.hp, ko: s.ko, mode: s.mode };
    };
    return () => {
      liveView.crawl = null;
    };
  }, [showOn, crawled.crawler]);
  const prodPage = order.indexOf("show");
  const racePage = order.indexOf("race");
  const riverPage = order.indexOf("river");
  const last = order.length - 1;
  /* A PHONE THAT IS TURNED KEEPS ITS PAGE. The pages are as wide as the
   * screen, so turning it left the strip between two of them, or on the
   * first: nothing to notice while the race was the first page and the
   * one looked at, and the produced page is the second. */
  useEffect(() => {
    if (!w) return;
    pages.current?.scrollTo({ x: page * w, animated: false });
    settled.current = w;
    // Only as the width changes; `page` is the one it was on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w]);
  /* A TAP TURNS THE PAGE (owner, 2026-11-23: "Let me just tap the screen
   * instead of swiping to change the view that I'm looking at during the
   * live row"). Anywhere on a page that is not a button goes to the next
   * one, and from the last back to the second. The swipe is as it was: a
   * finger that moves is a swipe and one that does not is a tap, as on any
   * list of rows. The buttons on the pause page, and the ones that come up
   * under the pages when the row stops, are their own presses. A tap never
   * lands on the pause page, whose DISCARD is a press from the row: a swipe
   * to the left is the way there. */
  const next = () => {
    if (!w || swiping.current.on || Date.now() - swiping.current.at < 350) return;
    const n = page >= last || page === 0 ? Math.min(1, last) : page + 1;
    pages.current?.scrollTo({ x: n * w, animated: n > page });
    setPage(n);
  };
  /* THE PIECE IS FINISHED (or the monitor gone): the end page, once each time it happens. */
  const endNow = endPage && meters >= 1 && (finished || !!error);
  useEffect(() => {
    if (!endNow || !w) return;
    pages.current?.scrollTo({ x: 0, animated: true });
    setPage(0);
    // Only as it turns true.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endNow]);
  /* THE ARCADE PICKED, THE ARCADE IN VIEW: before the first stroke the
   * pages sit on it, again as the monitor names its distance and the pages
   * are laid out anew. */
  useEffect(() => {
    if (!showOn || startPage !== undefined || !w || prodPage < 0 || live.meters >= 1) return;
    pages.current?.scrollTo({ x: prodPage * w, animated: false });
    setPage(prodPage);
    // Only as the pages are laid out; a swipe after that is the rower's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, prodPage, raceFirst, showOn]);

  /* THE END PAGE'S WAYS OUT, by where the row is: logged (Add photos, Done), on its way in, or not
     yet (Log, and Discard asked twice; Back with nothing rowed). */
  const endStatus: EndStatus | null =
    auto?.state === "saved" ? { big: "Logged", color: C.good } : auto?.state === "saving" || asking ? { big: `Logging ${fmtInt(meters)} m`, color: C.ink } : auto?.state === "waiting" ? { big: "Not sent yet", small: "Kept on this phone. It sends itself.", color: C.accent } : auto?.state === "refused" ? { big: "Not logged", small: auto.error, color: C.accent } : null;
  const endActs: EndAct[] =
    auto?.state === "saved"
      ? [
          { label: "Add photos", onPress: onAdd, kind: "log" },
          { label: "Done", onPress: onDone, kind: "quiet" },
        ]
      : auto?.state === "saving" || asking
        ? []
        : [
            { label: auto ? "Try again" : canLog ? `Log ${fmtInt(meters)} m` : "Nothing to log", onPress: () => void log(), kind: "log", disabled: !canLog },
            ...(error && !demo ? [{ label: "Reconnect", onPress: () => void erg.connect(), kind: "quiet" as const }] : []),
            canLog
              ? { label: sureDrop ? "Sure? Discard" : "Discard", onPress: () => (sureDrop ? (setSureDrop(false), toLobby ? toLobby() : onDisconnect()) : setSureDrop(true)), kind: "danger" as const, sure: sureDrop }
              : { label: "Back", onPress: () => (toLobby ? toLobby() : onDisconnect()), kind: "quiet" as const },
          ];
  if (demo && endPage) endActs.push({ label: "Just its analytics", onPress: onRead, kind: "quiet", disabled: !canRead });
  const plain = Platform.OS === "web" ? ({ cursor: "auto" } as ViewStyle) : null;
  const leaf = (children: ReactNode, style?: ViewStyle) => (
    <Pressable accessible={false} onPress={next} style={[{ width: w, height: h }, plain, style]}>
      {children}
    </Pressable>
  );
  /* The show has no race on it, so the race page keeps the race going while
   * the show is the page in view. */
  const race = inRace ? null : leaf(<GhostRace erg={erg} width={w} height={h} race={shared} upright={!wide} drive={page !== prodPage || showOn} active={page === racePage} k={k} />);
  const produced = showOn ? leaf(<CrawlerPage crawled={crawled} width={w} height={h} active={page === prodPage} />) : prodPage > 0 ? leaf(<Produced erg={erg} race={shared} directed={directed} width={w} height={h} active={page === prodPage} />) : null;
  /* At the right of the bar, what is rowing: the demo, or the monitor by
   * its name; a monitor that has gone says so there, in the red. */
  const who = error ? "Disconnected" : demo ? "Demo" : live.awake ? name || "PM5" : "Waiting";
  const padX = Math.round((wide ? 28 : 20) * k);
  const node: Record<PageKey, ReactNode> = {
    /* The race room's page (RaceRoom.tsx), a tap on it turning the page as on the others. */
    room: inRace ? leaf(inRace.page, { paddingHorizontal: padX }) : null,
    club: clubPage >= 0 ? leaf(<ClubField erg={erg} width={w} height={h} active={page === clubPage} />) : null,
    race,
    river: riverPage >= 0 ? leaf(<RiverRace erg={erg} race={shared} width={w} height={h} active={page === riverPage} k={k} />) : null,
    show: produced,
    pace: leaf(<Main erg={erg} wide={wide} width={w - padX * 2} k={k} />, { paddingHorizontal: padX }),
    /* THE PAUSE PAGE, the first: the row so far, big, and big buttons under
     * it, few words. LOG (or, once it is logged, ADD PHOTOS and DONE);
     * RESUME LATER, which is what ← APP does: the row stays on the phone,
     * still recording, and the ROWING strip over the app's bar brings it
     * back (App.tsx); DISCARD, asked twice, as it is a press from a row.
     * On its side the figures and the buttons sit side by side. Not a page
     * a tap turns: its presses are its buttons. */
    /* THE END PAGE (12-16, EndRow.tsx): the meters and the time, and the way out; its look picked in
       ROW Dev, look 1 for everybody else. The race room keeps the pause page below. */
    pause: endPage ? (
      <EndPage dev={devFor(me)} meters={meters} seconds={live.elapsedS} demo={demo} status={endStatus} acts={endActs} w={w} h={h} wide={wide} k={k} padX={padX} />
    ) : (
      <ScrollView style={{ width: w, height: h }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: padX, paddingVertical: 12, justifyContent: "center" }} showsVerticalScrollIndicator={false}>
        <View style={wide ? { flexDirection: "row", alignItems: "center", gap: 28 * k } : k > 1 ? { width: "100%", maxWidth: 520 * k, alignSelf: "center" } : undefined}>
          <View style={wide ? { flex: 1 } : { marginBottom: 18 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.black, fontSize: (wide ? 56 : 64) * k, lineHeight: (wide ? 62 : 70) * k, color: C.ink, fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
              {fmtInt(meters)} m
            </Text>
            <Text style={{ fontFamily: F.black, fontSize: 28 * k, lineHeight: 34 * k, color: C.soft, fontVariant: ["tabular-nums"] }}>{fmtClock(live.elapsedS, false)}</Text>
            {demo ? <Text style={[styles.body, { fontSize: 13 * k, lineHeight: 19 * k, marginTop: 4 }]}>A demo: nothing is saved.</Text> : null}
          </View>
          <View style={wide ? { flex: 1.2 } : undefined}>
            {auto?.state === "saved" ? (
              <>
                {said("Logged", "", C.good)}
                <Big label="Add photos" onPress={onAdd} k={k} />
                <Big label="Done" quiet onPress={onDone} k={k} />
              </>
            ) : auto?.state === "saving" || asking ? (
              said(`Logging ${fmtInt(meters)} m`, "", C.ink)
            ) : (
              <>
                {auto?.state === "waiting" ? said("Not sent yet", "Kept on this phone. It sends itself.", C.accent) : auto?.state === "refused" ? said("Not logged", auto.error, C.accent) : null}
                <Big label={auto ? "Try again" : canLog ? `Log ${fmtInt(meters)} m` : "Nothing to log"} onPress={log} disabled={!canLog} k={k} />
                {error && !demo ? <Big label="Reconnect" quiet onPress={erg.connect} k={k} /> : null}
              </>
            )}
            {/* RESUME LATER IS GONE IN ROW DEV (owner, 2026-12-15: "'Resume later' keeps counting on the PM5;
                drop it. Only two ways out: Log it (finish) or Back to the lobby"). */}
            {endPage ? null : <Big label="Resume later" quiet onPress={onLeave} k={k} />}
            {/* NOTHING ROWED, NOTHING TO ASK: DISCONNECT, back to the connect page for another monitor
                (owner, 2026-12-13). With meters on it, DISCARD asks twice and then does the same.
                ROW Dev: DISCARD and BACK keep the monitor, to the connected screen (toLobby). */}
            {auto?.state === "saved" || auto?.state === "saving" || asking ? null : canLog ? <Big label={sureDrop ? "Sure? Discard" : "Discard"} quiet warn={sureDrop} onPress={() => (sureDrop ? (setSureDrop(false), endPage && toLobby ? toLobby() : onDisconnect()) : setSureDrop(true))} k={k} /> : endPage && toLobby ? <Big label="Back" quiet onPress={toLobby} k={k} /> : <Big label={demo ? "Stop the demo" : "Disconnect"} quiet onPress={onDisconnect} k={k} />}
            {analytics}
          </View>
        </View>
      </ScrollView>
    ),
  };

  /* NO DOTS UNDER THE ARCADE WHILE ROWING (owner, 2026-11-24: "hide the
   * page dots while rowing"): they come back as the row stops. */
  /* Nor over the river race (owner, 2026-11-29: "the title of River Race and demo can come off ...
   * all that stuff needs to not only disappear, but the map needs to be extended to that"). */
  const onRiver = order[Math.min(page, last)] === "river";
  const dotsOff = ((showOn && order[Math.min(page, last)] === "show") || onRiver) && !over;
  /* ON ITS SIDE THE CRAWLER (AND THE RIVER) IS EDGE TO EDGE (owner, 2026-11-29; src/bleed.ts, App.tsx). */
  const bleed = dotsOff && wide;
  useEffect(() => {
    setBleed(bleed);
    return () => setBleed(false);
  }, [bleed]);
  const dots = (
    <View accessibilityLabel={`Page ${page + 1} of ${last + 1}`} style={{ flexDirection: "row", justifyContent: "center", gap: 8 * k, opacity: dotsOff ? 0 : 1 }}>
      {Array.from({ length: last + 1 }, (_, i) => i).map((i) => (
        <View key={i} style={{ width: (i === page ? 18 : 6) * k, height: 6 * k, backgroundColor: i === page ? C.accent : C.line }} />
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1 }} onTouchStart={touched}>
      {/* THE BAR: the way back, the name of the page in view, and what is
          rowing. Not over the arcade while rowing (owner, 2026-11-26: "Let's
          make the map fill the whole screen", the strip of "app and arcade
          and ... the rower ID" first to go): a swipe to another page, or the
          row stopping, brings it back. */}
      {dotsOff ? null : (
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: padX, paddingTop: wide ? 2 : 12 }}>
        <Animated.View pointerEvents={backShown ? "auto" : "none"} style={{ flex: 1, alignItems: "flex-start", opacity: page === 0 ? 1 : backFade }}>
          <Pressable accessibilityRole="button" accessibilityLabel={endPage ? "Back to the connected screen" : "Back to the app. The row keeps recording."} onPress={endPage ? back : onLeave} hitSlop={10} style={{ minHeight: (wide ? 34 : 40) * k, minWidth: endPage ? 64 * k : undefined, justifyContent: "center" }}>
            <Text style={{ fontFamily: F.monoBold, fontSize: (endPage ? 14 : 12) * k, letterSpacing: 2.2, color: C.ink }}>{inRace ? "← RACE" : endPage ? "← BACK" : "← APP"}</Text>
          </Pressable>
        </Animated.View>
        <Text accessibilityRole="header" numberOfLines={1} style={{ fontFamily: F.monoBold, fontSize: 13 * k, letterSpacing: 2.4, color: C.ink }}>
          {(order[Math.min(page, last)] === "show" && !showOn ? "Show" : endPage && order[Math.min(page, last)] === "pause" ? "End" : TITLE[order[Math.min(page, last)]]).toUpperCase()}
        </Text>
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Eyebrow style={[{ color: error ? C.accent : inRace?.badge ? C.ink : undefined }, k > 1 ? { fontSize: 11 * k } : null]}>{inRace?.badge && !error ? inRace.badge : who}</Eyebrow>
        </View>
      </View>
      )}

      {/* THE RACE ON EVERY PAGE (RaceRoom.tsx, the race module): over the pages upright, beside them on
          its side; the pages keep the rest. */}
      <View style={{ flex: 1, flexDirection: wide ? "row" : "column" }}>
      {inRace?.strip && !wide ? <View style={{ paddingHorizontal: padX, paddingTop: 6 }}>{inRace.strip}</View> : null}
      <View style={{ flex: 1 }} onLayout={onLayout}>
        {w ? (
          <ScrollView ref={pages} horizontal {...sideways} pagingEnabled showsHorizontalScrollIndicator={false} onScroll={Platform.OS === "web" ? onScroll : undefined} onScrollBeginDrag={swipeStart} onScrollEndDrag={() => (swiping.current = { on: false, at: Date.now() })} onMomentumScrollEnd={swipeRest} scrollEventThrottle={64}>
            {order.map((k) => (
              <Fragment key={k}>{node[k]}</Fragment>
            ))}
          </ScrollView>
        ) : null}
      </View>
      {inRace?.strip && wide ? <View style={{ width: Math.round(win.width * 0.36), paddingRight: padX, justifyContent: "center" }}>{inRace.strip}</View> : null}
      </View>

      {/* On its side a demo's strip and the dots share one line, so the
          pages keep the height (the race's lanes most of all). */}
      {/* On its side over the arcade the demo's strip floats over the foot of
          the crawler instead of taking a line from it (owner, 2026-11-29:
          "the demo bar is causing some issues here. I can't see the full
          screen"); it fades by itself a few seconds after a touch, and the
          crawler keeps nothing at its foot on its side. */}
      {(wide || onRiver) && erg.demoCtl && dotsOff ? (
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
          <DemoBar ctl={erg.demoCtl} meters={live.meters} wide={wide} padX={padX} />
        </View>
      ) : wide && erg.demoCtl ? (
        <DemoBar ctl={erg.demoCtl} meters={live.meters} wide padX={padX} lead={dots} />
      ) : (
        <>
          {dotsOff ? null : <View style={{ alignItems: "center", paddingVertical: wide ? 5 : 10 }}>{dots}</View>}
          {erg.demoCtl ? <DemoBar ctl={erg.demoCtl} meters={live.meters} wide={wide} padX={padX} /> : null}
        </>
      )}
      {error ? <Text style={[styles.body, { color: C.accent, paddingHorizontal: padX, marginBottom: 6 }]}>{error}</Text> : null}
      {/* ← BACK WITH A ROW ON IT (12-16, EndRow.tsx EndSheet): slides up; Log, Discard, Keep rowing. */}
      {askBack ? <EndSheet dev={devFor(me)} meters={meters} seconds={live.elapsedS} k={k} onLog={() => (setAskBack(false), void log())} onDiscard={() => (setAskBack(false), toLobby?.())} onKeep={() => setAskBack(false)} /> : null}
      {/* While the rower is rowing the screen is numbers and nothing else.
          The buttons come up by themselves once the piece is over or the
          handle has been down a few seconds. */}
      {/* The arcade's finish screen has LOG IT of its own, upright. */}
      {/* THE ARCADE'S BUTTONS WAIT FOR THE PHONE TO BE PICKED UP (owner,
          2026-11-28: "the buttons appear before I pick up the phone. And I
          don't need those buttons to appear until I pick up the phone ...
          if the phone is still horizontal, that means I haven't picked it
          up off the rower yet. And if it's vertical, then we can show it").
          On its side in the arcade the foot is empty, no words (owner,
          2026-11-28: "I don't want it to say pick up the phone to log ...
          they're just going to do it anyways"); upright it is the buttons. A phone locked upright is never on its side, so
          its buttons come up as before. */}
      {endPage ? (
        <View style={{ height: wide ? 4 : 8 }} />
      ) : over && showOn && wide && page !== 0 ? (
        <View style={{ height: 8 }} />
      ) : over && page !== 0 ? <View style={{ paddingHorizontal: padX, paddingBottom: wide ? 6 : 16 }}>{wide || k > 1 ? <View style={{ width: Math.min(520 * k, w - padX * 2), alignSelf: "center" }}>{ends}</View> : ends}</View> : dotsOff ? null : <View style={{ height: wide ? 4 : 8 }} />}
    </View>
  );
}

/* THE FORM WHILE THE MONITOR HOLDS THE SCREEN. The app's column is let go
 * for the live row (App.tsx), and the form that follows a piece is still
 * under it: on an iPad it keeps to the column (src/layout.ts), centred. */
function Col({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>{children}</View>;
}

/* What each page is called in the bar. */
type PageKey = "club" | "race" | "river" | "show" | "pace" | "pause" | "room";
const TITLE: Record<PageKey, string> = {
  room: "Race",
  club: "Row Club",
  race: "Race",
  river: "River race",
  /* The owner's arcade; for a free row, or anybody else, the produced row (Produced.tsx), called SHOW in the bar. */
  show: "Arcade",
  pace: "Pace",
  pause: "Pause",
};

/* A PAUSE PAGE BUTTON: the whole width, tall, its word big enough to read
 * from the seat with the phone on the rower (owner, 2026-11-28, of the
 * pause page: big, readable). The blue one acts, the outline is quiet;
 * `warn` is DISCARD asked the second time, outlined in the colour the app
 * says a warning in. */
function Big({ label, onPress, quiet, warn, disabled, k = 1 }: { label: string; onPress: () => void; quiet?: boolean; warn?: boolean; disabled?: boolean; /* An iPad's scale (src/layout.ts monitorScale). */ k?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 64 * k, marginBottom: 10 * k, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, borderWidth: 2, borderColor: warn ? C.accent : quiet ? C.ink : C.accent, backgroundColor: quiet ? "transparent" : C.accent, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 })}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.3} style={{ fontFamily: F.black, fontSize: 22 * k, letterSpacing: 0.5, textTransform: "uppercase", color: warn ? C.accent : quiet ? C.ink : C.onAccent, fontVariant: ["tabular-nums"] }}>
        {label}
      </Text>
    </Pressable>
  );
}

/* A DEMO ROW'S STRIP, under the dots (owner, 2026-11-24: "can we do like a
 * real-time demo versus sped-up demo row? ... I would like to be able to
 * scrub the demo rows, at least for the real-time one for sure"). At the
 * left the speed: hold, a clock's own, ten times. At the right the piece as
 * a line, the blue part rowed: a finger put down anywhere on it and slid
 * shows where it will land, and the row is there when the finger lifts,
 * forward or back. MINE, the three speeds and the scrub landing on the
 * lift rather than as it moves (each landing rows the piece again from its
 * start, which is too much to do under a moving finger). */
/* How long the strip stays after the last touch. */
const HIDE_MS = 3000;
const SPEEDS: { n: number; label: string; say: string }[] = [
  { n: 0, label: "II", say: "Hold the demo still" },
  { n: 1, label: "1×", say: "Real time" },
  { n: 10, label: "10×", say: "Ten times faster" },
];
function DemoBar({ ctl, meters, wide, padX, lead }: { ctl: DemoCtl; meters: number; wide: boolean; padX: number; /* The page dots, at the head of the line on its side. */ lead?: ReactNode }) {
  const [bw, setBw] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  const at = useRef({ bw: 0, ctl });
  at.current = { bw, ctl };
  const toM = (x: number) => {
    const { bw: width, ctl: c } = at.current;
    return width > 0 ? Math.round((Math.max(0, Math.min(width, x)) / width) * c.distanceM) : 0;
  };
  /* Where the finger is along the line: from where it went down and how
   * far it has moved, which holds when it wanders off the line. */
  const x0 = useRef(0);
  /* OUT OF THE WAY WHILE THE ROW PLAYS (owner, 2026-11-24: "I also maybe
   * need that just to disappear, like while it's running, unless I start
   * moving the thing back and forth and maybe it pops back up again"). A
   * few seconds after the last touch the speeds and the line fade to
   * nothing, where they still take a finger: one put down on the line
   * brings them back and scrubs from there; a tap on a hidden speed only
   * brings them back. Held still (II) or under a finger, they stay. */
  const fade = useRef(new Animated.Value(1)).current;
  const hidden = useRef(false);
  const holding = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const native = Platform.OS !== "web";
  const sleep = () => {
    timer.current = null;
    if (holding.current || at.current.ctl.speed === 0) {
      timer.current = setTimeout(sleep, HIDE_MS);
      return;
    }
    hidden.current = true;
    Animated.timing(fade, { toValue: 0, duration: 700, useNativeDriver: native }).start();
  };
  const wake = () => {
    if (timer.current) clearTimeout(timer.current);
    hidden.current = false;
    Animated.timing(fade, { toValue: 1, duration: 150, useNativeDriver: native }).start();
    timer.current = setTimeout(sleep, HIDE_MS);
  };
  const woke = useRef(false);
  useEffect(() => {
    wake();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // As it is drawn, and as the speed changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctl.speed]);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        woke.current = hidden.current;
        holding.current = true;
        wake();
        x0.current = e.nativeEvent.locationX;
        setHeld(toM(x0.current));
      },
      onPanResponderMove: (_e, g) => setHeld(toM(x0.current + g.dx)),
      onPanResponderRelease: (_e, g) => {
        const m = toM(x0.current + g.dx);
        holding.current = false;
        setHeld(null);
        wake();
        /* A tap on the hidden line only brings it back. */
        if (woke.current && Math.abs(g.dx) < 4) return;
        at.current.ctl.seek(m);
      },
      onPanResponderTerminate: () => {
        holding.current = false;
        setHeld(null);
      },
    }),
  ).current;
  const shown = held ?? meters;
  const frac = ctl.distanceM > 0 ? Math.max(0, Math.min(1, shown / ctl.distanceM)) : 0;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: padX, paddingTop: lead ? 4 : 0, paddingBottom: wide ? 4 : 8 }}>
      {lead}
      <Animated.View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, opacity: fade }}>
      <View style={{ flexDirection: "row", borderWidth: 1, borderColor: C.line }}>
        {SPEEDS.map((s, i) => {
          const on = ctl.speed === s.n;
          return (
            <Pressable key={s.n} accessibilityRole="button" accessibilityLabel={s.say} accessibilityState={{ selected: on }} onPress={() => {
                const was = hidden.current;
                wake();
                if (!was) ctl.setSpeed(s.n);
              }} hitSlop={4} style={({ pressed }) => ({ minWidth: 42, height: 30, alignItems: "center", justifyContent: "center", borderLeftWidth: i ? 1 : 0, borderColor: C.line, backgroundColor: on ? C.ink : "transparent", opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1, color: on ? C.paper : C.ink }}>{s.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View accessibilityRole="adjustable" accessibilityLabel={`Demo at ${fmtInt(Math.floor(shown))} of ${fmtInt(ctl.distanceM)} meters`} onLayout={(e) => setBw(Math.round(e.nativeEvent.layout.width))} style={{ flex: 1, height: 30, justifyContent: "center" }} {...pan.panHandlers}>
        <View pointerEvents="none" style={{ height: 4, backgroundColor: C.line }}>
          <View style={{ width: `${frac * 100}%`, height: 4, backgroundColor: C.accent }} />
        </View>
        <View pointerEvents="none" style={{ position: "absolute", left: Math.max(0, frac * bw - 7), top: 8, width: 14, height: 14, borderRadius: 7, backgroundColor: held !== null ? C.accent : C.ink }} />
      </View>
      <Text style={{ fontFamily: F.mono, fontSize: 11, color: held !== null ? C.accent : C.soft, fontVariant: ["tabular-nums"], minWidth: 60, textAlign: "right" }}>{fmtInt(Math.floor(shown))} m</Text>
      </Animated.View>
    </View>
  );
}

/* PAGE ONE: the average split, big, in the blue; under it what it takes to
 * hit the next mark; then the split right now, the meters and the time. */
function Main({ erg, wide, width, k = 1 }: { erg: Erg; wide: boolean; width: number; /* An iPad's scale (src/layout.ts monitorScale). */ k?: number }) {
  const { live } = erg;
  const ms = milestone(live);
  const pm = projectedMeters(live);
  /* THE AVERAGE KEEPS ITS TENTH AND STAYS ON ONE LINE (owner, 2026-11-22,
   * of the phone on its side: "the average pace number has that decimal and
   * it doesn't fit in the box. It's two lines"; "I'd like having the average
   * pace decimal there"). Six characters of Archivo Black run close to four
   * times the type size wide on the phone, wider than the 3.6 this was cut
   * to, and on its side the column is 1.35 parts of 2.35 less the gap. The
   * size is cut for that, and the phone is told to shrink the line, never
   * to break it, should a face come out wider still. */
  const avgBox = wide ? (width * 1.35) / 2.35 - 8 : width;
  const avgSize = Math.min((wide ? 150 : 132) * k, Math.floor(avgBox / 4.05));
  /* The small words over the figures, at an iPad's scale. */
  const eye = k > 1 ? { fontSize: 11 * k } : null;
  /* AN INTERVAL WORKOUT (owner, 2026-12-16: "a horizontal timeline of the interval ... label it with
     colours, work, rest ... show how close they are"): the timeline over the figures, which interval
     and what is left of it big; the pace and the time are the work's and say so, the meters count
     any pulled in a rest ("Total can count the rest meters as well"). */
  const iv = live.interval;
  const avg = (
    <View style={{ flex: wide ? 1.35 : undefined, justifyContent: "center" }}>
      <Eyebrow style={[{ color: C.ink }, eye]}>{iv ? "Work pace" : "Average pace"}</Eyebrow>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.black, fontSize: avgSize, lineHeight: Math.round(avgSize * 1.08), color: C.accent, fontVariant: ["tabular-nums"], letterSpacing: -2 }}>
        {fmtPace(live.avgPace)}
      </Text>
      {live.ended && live.targetM > 0 ? (
        <Eyebrow style={[{ marginTop: 4 }, eye]}>Finished · {fmtInt(live.targetM)} m</Eyebrow>
      ) : (
        <Eyebrow style={[{ marginTop: 4 }, eye]}>{live.targetM > 0 ? `${fmtInt(Math.max(0, live.targetM - live.meters))} m to go` : " "}</Eyebrow>
      )}
    </View>
  );
  /* WHAT THE ROW WILL FINISH IN, AT THE HEAD OF THE FIGURES AT THE RIGHT
   * (owner, 2026-11-22: it was a line under the average, "like subtitle
   * text ... I actually want to move that just on to the right with the
   * other stats there ... the most important stat there is probably that
   * expected finish time"). To the second, as he asked of it the day
   * before ("just the minute second, not the dot"). A set time has no
   * finish to name: its line is the meters it is on pace for. */
  const finish = ms ? fmtClock(ms.projected, false) : pm ? `${fmtInt(pm)} m` : null;
  /* One figure to a line, the word on the left and the number on the right,
   * so each can be as big as the line is tall. */
  const cell = (key: string, v: string, lead = false) => (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: lead ? 2 : 1, borderColor: lead ? C.ink : C.line, paddingVertical: (wide ? (finish ? 2 : 4) : 10) * k }}>
      <Eyebrow style={[lead ? { color: C.ink } : undefined, eye]}>{key}</Eyebrow>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: F.black, fontSize: (wide ? (finish ? 40 : 44) : 52) * k, lineHeight: (wide ? (finish ? 45 : 50) : 58) * k, color: C.ink, fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
        {v}
      </Text>
    </View>
  );
  const three = (
    <View style={wide ? { flex: 1, justifyContent: "center", paddingLeft: 28 * k } : { marginTop: 26 * k }}>
      {finish ? cell("On pace for", finish, true) : null}
      {/* The split right now, to the second: its tenths only flicker. */}
      {cell("Current pace", live.pace > 0 && live.pace < 600 ? fmtClock(live.pace, false) : "-:--")}
      {cell("Meters", fmtInt(Math.floor(live.meters)))}
      {cell(iv ? "Work time" : "Time", fmtClock(live.elapsedS, false))}
    </View>
  );
  const body = (
    <View style={{ flex: wide ? 1 : undefined, flexDirection: wide ? "row" : "column", justifyContent: "center" }}>
      {avg}
      {three}
    </View>
  );
  if (iv) {
    return (
      <View style={{ flex: 1, justifyContent: "center", paddingTop: wide ? 2 : 0 }}>
        <IntervalBar iv={iv} paceS={live.avgPace} k={k} wide={wide} />
        {body}
      </View>
    );
  }
  return (
    <View style={{ flex: 1, flexDirection: wide ? "row" : "column", justifyContent: "center" }}>
      {avg}
      {three}
    </View>
  );
}

/* ---- the form every row ends at ---------------------------------------- */

const fieldOf = () => ({ borderBottomWidth: 1, borderColor: C.ink, fontSize: 30, fontFamily: F.black, paddingVertical: 6, color: C.ink, minWidth: 84 }) as const;
let field = fieldOf();
onLook(() => {
  field = fieldOf();
});

/* A typed time, in seconds: "20:00", "1:02:30", or a bare number for whole
 * minutes. The website's own reading of it (lib/row100k parseDurationText). */
export function parseTime(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const parts = t.split(":").map((p) => p.trim());
  if (parts.length > 3 || parts.some((p) => p === "" || !/^\d+(\.\d+)?$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums.slice(1).some((n) => n >= 60)) return null;
  const seconds = nums.length === 1 ? nums[0] * 60 : nums.length === 2 ? nums[0] * 60 + nums[1] : nums[0] * 3600 + nums[1] * 60 + nums[2];
  return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : null;
}

/* THE TIME TYPED AS DIGITS, PUT IN ITS PLACES FROM THE RIGHT (owner,
 * 2026-11-28: "Just give me a number keyboard ... If it's 3 numbers, it's
 * going to be 1 for the minute and then 2 for the seconds. If it's [4], 2
 * for the minutes, 2 for the seconds. If it's 5, 1 for the hour, 2 for the
 * minutes, 2 for the seconds"). Two digits or fewer are seconds; six at
 * most. "2000" is 20:00, "10230" is 1:02:30. */
export const TIME_DIGITS = 6;
export function timeOfDigits(d: string): string {
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, -2)}:${d.slice(-2)}`;
  return `${d.slice(0, -4)}:${d.slice(-4, -2)}:${d.slice(-2)}`;
}
/* The seconds in those digits, read as parseTime reads the time written
 * out, so the same times are refused (seconds or minutes of 60 or more
 * after the first place); a bare pair is seconds, not minutes, here. */
export function secondsOfDigits(d: string): number | null {
  if (!d) return null;
  if (d.length <= 2) {
    const n = Number(d);
    return n > 0 && n < 60 ? n : null;
  }
  return parseTime(timeOfDigits(d));
}

function LogForm({
  fixed,
  doc,
  day0,
  fake,
  logged,
  back,
  onCancel,
  onGone,
  onDone,
}: {
  fixed?: { meters: number; seconds: number };
  doc?: TelemetryDoc;
  /* The day it was rowed, for a row logged later; today when left out. */
  day0?: string;
  /* A demo row: the form is the same, the photos are not required, and LOG sends nothing (Faked). */
  fake?: boolean;
  /* THE ROW IS ON THE SITE ALREADY (a row off the monitor: autolog.ts). The
   * form adds to it: two photos or none, the title the site gave it there
   * to be typed over, the words, another day. Its button says what it will
   * do, and DELETE THIS ROW is at the foot. */
  logged?: Saved;
  /* The word on the way back out, when it is not the monitor behind it. */
  back?: string;
  onCancel: () => void;
  /* The logged row was deleted from here. */
  onGone?: () => void;
  onDone: (id: string, day: string, meters: number, seconds: number, doc?: TelemetryDoc, fake?: Faked) => void;
}) {
  const kb = useKeyboardHeight();
  const today = localToday();
  const [meters, setMeters] = useState(fixed ? String(fixed.meters) : "");
  /* The time as ONE entry, as the website takes it (owner, 2026-11-21:
   * "let's keep it meters, and then the time is one enter. Don't split up
   * minutes and seconds, just like we do on the website"), typed now as
   * digits on the number pad and put in their places as they come
   * (timeOfDigits): `time` is the digits alone. */
  const [time, setTime] = useState("");
  const typeTime = (text: string) => {
    let d = text.replace(/\D/g, "").replace(/^0+/, "").slice(0, TIME_DIGITS);
    /* A colon rubbed out takes the digit before it with it, so the press
     * does something. */
    if (d === time && text.length < timeOfDigits(time).length) d = d.slice(0, -1);
    setTime(d);
  };
  const [day, setDay] = useState(logged && !fake ? logged.day : day0 && day0 <= today ? day0 : today);
  /* THE TITLE COMES FILLED IN (owner, 2026-11-23: "when I'm manually
   * logging a row, fill in the title as like November number X, and we can
   * leave the description blank"): the month and which row of it this will
   * be, "November #12", the title the site gives a row logged with none
   * (lib/row100k defaultRowTitle), so what is in the field is what the row
   * would have been called anyway, there to be typed over. It is numbered
   * off this month's rows, so a row dated into another month goes without
   * and the site numbers it there. */
  const { me } = useSession();
  const count = me.totals?.monthSessions;
  const auto = me.month && count !== undefined ? `${me.month.label.split(" ")[0]} #${count + 1}` : "";
  /* A row that is logged has the title the site gave it, which is the same
   * count made where the rows are. */
  /* ONE CAPTION, NO TITLE TO TYPE (owner, 2026-11-24: make it feel like
   * writing an Instagram post, not filling out a form; "We just do a
   * caption. Yeah."). The row's title is the one the site gives it, "November
   * #12" (lib/row100k defaultRowTitle, for a row sent with none), and a row
   * already logged keeps the one it has. Only a demo's pretend page needs
   * one here, and it is that same count. */
  const title = logged?.title ? logged.title : auto;
  const pickDay = (d: string) => setDay(d);
  const [picking, setPicking] = useState(false);
  const [caption, setCaption] = useState("");
  const [photos, setPhotos] = useState<(Picked | null)[]>([null, null]);
  /* How far the row has got on its way in, while it is going (upload.ts
   * Progress); null when nothing is being sent. */
  const [busy, setBusy] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  /* The row is kept on the phone for want of a signal (upload.ts holdRow). */
  const [heldNote, setHeldNote] = useState(false);

  const m = fixed ? fixed.meters : Math.round(Number(meters));
  const s = fixed ? fixed.seconds : (secondsOfDigits(time) ?? 0);
  const both = photos[0] !== null && photos[1] !== null;
  const none = photos[0] === null && photos[1] === null;
  /* A row typed in needs its two. A row that is logged, and a demo, take
   * two or none: one photo is neither. */
  const ok = m > 0 && s > 0 && (logged ? both || none : !!fake || both);
  /* What the form would change on a row that is logged. */
  const changed = !!logged && (both || !!caption.trim() || (!fake && day !== logged.day));
  const [sure, setSure] = useState(false);

  /* BOTH PHOTOS IN ONE VISIT to the library: two picked fill both frames;
   * one picked fills the frame that was pressed. The camera takes one, into
   * the first frame still empty. */
  const pick = async (i: number, from: "camera" | "library") => {
    setError("");
    try {
      if (from === "camera") {
        const p = await pickPhoto("camera");
        if (p) setPhotos((prev) => prev.map((x, k) => (k === i ? p : x)));
        return;
      }
      const got = await pickPhotos(2);
      if (got.length >= 2) setPhotos([got[0], got[1]]);
      else if (got.length === 1) setPhotos((prev) => prev.map((x, k) => (k === i ? got[0] : x)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "That photo could not be read.");
    }
  };
  const empty = photos[0] === null ? 0 : 1;

  /* The pretend send: the steps a real one goes through, at about the pace
   * of a good signal, and then the page. */
  const pretend = async () => {
    const shownNow = photos.filter((p): p is Picked => p !== null).map((p) => ({ full: p.uri, thumb: null }));
    /* A demo that is "logged" already and has no photos to pretend to send. */
    if (logged && none) return onDone("demo", day, m, s, doc, { title, caption, seconds: s, photos: shownNow, day });
    const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
    const steps: Progress[] = [
      { at: 0, to: 0.1, word: "Getting photo 1 ready" },
      { at: 0.1, to: 0.2, word: "Getting photo 2 ready" },
      { at: 0.2, to: 0.5, word: "Sending photo 1" },
      { at: 0.5, to: 0.8, word: "Sending photo 2" },
      { at: 0.8, to: 0.95, word: "Saving the row" },
      { at: 1, to: 1, word: "Logged" },
    ];
    for (const p of steps) {
      setBusy(p);
      await wait(p.at === 1 ? 350 : 500);
    }
    setBusy(null);
    const shown = photos.filter((p): p is Picked => p !== null).map((p) => ({ full: p.uri, thumb: null }));
    onDone("demo", day, m, s, doc, { title, caption, seconds: s, photos: shown, day });
  };

  const submit = async () => {
    if (fake) return pretend();
    if (logged) {
      /* Nothing to add: the row is as the site has it. */
      if (!changed) return onDone(logged.rowId, day, m, s, doc);
      setError("");
      setBusy({ at: 0, to: 0.02, word: both ? "Getting photo 1 ready" : "Saving" });
      try {
        await finishRow({ id: logged.rowId, day, meters: m, seconds: s, caption, photos: photos[0] && photos[1] ? [photos[0], photos[1]] : undefined }, setBusy);
        setBusy(null);
        onDone(logged.rowId, day, m, s, doc);
      } catch (err) {
        setBusy(null);
        setError(err instanceof Error ? err.message : "That did not work.");
      }
      return;
    }
    if (!photos[0] || !photos[1]) return;
    setError("");
    /* THE SAME ROW TWICE (owner, 2026-12-01): said before a photo goes up, and logged only if
       the rower says it is another row. */
    const twin = await twinOf(day, m, s);
    if (twin) {
      const go = await new Promise<boolean>((done) => {
        const words = `${twin.title} is already on your board: the same meters and time, the same day.`;
        if (Platform.OS === "web") return done(typeof window !== "undefined" && window.confirm(`Already logged? ${words} Log this one too?`));
        Alert.alert("Already logged?", words, [
          { text: "Don't log", style: "cancel", onPress: () => done(false) },
          { text: "Log it anyway", onPress: () => done(true) },
        ], { cancelable: true, onDismiss: () => done(false) });
      });
      if (!go) return;
    }
    setBusy({ at: 0, to: 0.02, word: "Getting photo 1 ready" });
    const row = { day, meters: m, seconds: s, title: "", caption, photos: [photos[0], photos[1]] as [Picked, Picked], doc, anyway: !!twin };
    try {
      const r = await logRow(row, setBusy);
      setBusy(null);
      onDone(r.id, day, m, s, doc);
    } catch (err) {
      setBusy(null);
      /* No signal: the row waits on the phone and goes up by itself (upload.ts holdRow). */
      if (offline(err) && !fake) {
        await holdRow(row);
        setHeldNote(true);
        return;
      }
      setError(err instanceof Error ? err.message : "That did not work.");
    }
  };

  return (
    /* THE KEYBOARD GOES (a rower, 2026-12-13: "I can't get the keyboard to disappear to click the
       blue button"): a drag down takes it away, the page scrolls clear of it so LOG can be reached,
       and the caption's return key closes it (Comments/EditRow do the same). */
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: (Platform.OS === "ios" ? 0 : kb) + 124 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
      {fake && !logged ? <Text style={[mono(10, true, C.accent, 0.12), { lineHeight: 16, marginBottom: 12 }]}>Demo row · nothing is saved · photos optional</Text> : null}
      {/* WRITTEN AS A POST, NOT FILLED IN AS A FORM (owner, 2026-11-24:
          "like writing an Instagram post"; drop the labels sitting outside
          the boxes). The row in one line at the head, the two photos, the
          caption under them with nothing but its placeholder, and the date
          as one line in a list, as Instagram's own caption screen has its
          rows under the words. */}
      {fixed ? (
        <View style={{ marginBottom: 14 }}>
          {logged ? <Eyebrow style={{ color: C.good, marginBottom: 2 }}>{fake ? "Logged · a demo, nothing was saved" : "Logged · it is on the board"}</Eyebrow> : null}
          <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, fontVariant: ["tabular-nums"] }}>
            {fmtInt(m)} m <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.soft }}>· {fmtClock(s, false)} · {fmtPace(m > 0 ? (s / m) * 500 : 0)}</Text>
          </Text>
        </View>
      ) : (
        /* A row typed in: the meters and the time are what the post is of,
           SIDE BY SIDE (owner, 2026-11-28: "let's make them side by side in
           the UI ... instead of up and down"), each its word over its
           figure, both on the number pad. The time is typed as digits and
           shown with its colons (timeOfDigits). */
        <View style={{ flexDirection: "row", marginBottom: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line }}>
          {[
            { k: "Meters", v: meters, on: setMeters, ph: "5000", say: "Meters" },
            { k: "Time", v: timeOfDigits(time), on: typeTime, ph: "20:00", say: "Time. Type the digits: 2000 is 20 minutes" },
          ].map((r, i) => (
            <View key={r.k} style={{ flex: 1, minWidth: 0, paddingTop: 8, paddingLeft: i ? 12 : 0, paddingRight: i ? 0 : 12, borderLeftWidth: i ? 1 : 0, borderColor: C.line }}>
              {/* THE WORD OVER ITS BOX, NEVER OVER ITS PLACEHOLDER (owner, 2026-12-14: "when I click log by
                  hand, the meters label is covering the placeholder text 5,000 there"): the word has a line
                  of its own, and the box a height that holds the big figure, so iOS does not draw the
                  placeholder up into the word. */}
              <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 18, color: C.soft, marginBottom: 2 }}>{r.k}</Text>
              <TextInput style={{ minWidth: 0, height: 46, fontSize: 28, fontFamily: F.black, color: C.ink, paddingVertical: 0, paddingHorizontal: 0, textAlignVertical: "center", fontVariant: ["tabular-nums"] }} keyboardType="number-pad" autoCorrect={false} maxLength={r.k === "Time" ? TIME_DIGITS + 2 : undefined} value={r.v} onChangeText={r.on} placeholder={r.ph} placeholderTextColor={C.line} accessibilityLabel={r.say} />
            </View>
          ))}
        </View>
      )}

      {/* The two frames, nothing named on them (owner, 2026-11-21); the
          first is the one the feed opens on, SWAP trades them (2026-11-22). */}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[0, 1].map((i) => {
          const p = photos[i];
          return (
            <CropFrame key={i} p={p} label={p ? `Photo ${i + 1}: drag to move it in its frame, tap to change it` : "Choose the two photos: you, and the monitor"} onPress={() => pick(i, "library")} onMove={(fx, fy) => setPhotos((prev) => prev.map((x, k) => (k === i && x ? { ...x, fx, fy } : x)))} />
          );
        })}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 18, minHeight: 36 }}>
        <Text style={[styles.body, { flex: 1, fontSize: 13 }]}>{photos[0] || photos[1] ? "Drag a photo to choose the part that shows." : "You, and the monitor."}</Text>
        {photos[0] && photos[1] ? (
          <Text accessibilityRole="button" accessibilityLabel="Swap which photo is first" onPress={() => setPhotos((prev) => [prev[1], prev[0]])} style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2, color: C.ink }}>
            ⇄ SWAP
          </Text>
        ) : null}
        {Platform.OS !== "web" ? (
          <Text accessibilityRole="button" onPress={() => pick(empty, "camera")} style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2, color: C.accent }}>
            CAMERA
          </Text>
        ) : null}
      </View>

      {/* THE CAPTION: no box and no word over it, only its placeholder. */}
      <TextInput
        style={{ fontSize: 16, lineHeight: 22, fontFamily: F.sans, color: C.ink, minHeight: 96, paddingVertical: 12, textAlignVertical: "top", borderBottomWidth: 1, borderColor: C.line }}
        value={caption}
        onChangeText={setCaption}
        multiline
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        maxLength={500}
        placeholder="Write a caption..."
        placeholderTextColor={C.gray}
        accessibilityLabel="Caption"
      />

      {/* THE DATE as one line of the list, a calendar behind it (owner,
          2026-11-23: a normal date and a date picker). */}
      <Pressable accessibilityRole="button" accessibilityLabel={`Date rowed: ${dateWord(day)}. Change it`} onPress={() => setPicking(true)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 52, borderBottomWidth: 1, borderColor: C.line, marginBottom: 20, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontFamily: F.sans, fontSize: 16, color: C.ink }}>Date rowed</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 16, color: C.soft, fontVariant: ["tabular-nums"] }}>
          {day === today ? "Today" : dateWord(day)} ›
        </Text>
      </Pressable>
      {picking ? <DaySheet day={day} today={today} onPick={pickDay} onClose={() => setPicking(false)} /> : null}

      {error ? <Text style={[styles.body, { color: C.accent, marginBottom: 12 }]}>{error}</Text> : null}
      {/* While the row is going in, the button gives its place to the bar. */}
      {busy ? <Sending p={busy} fake={fake} /> : <Btn label={logged ? (both ? "Add the photos" : changed ? "Save" : "Done") : m > 0 ? `Log ${fmtInt(m)} m` : "Log"} onPress={submit} disabled={!ok || heldNote} />}
      {!ok && !busy ? <Text style={[styles.body, { fontSize: 14, marginTop: 8 }]}>{m > 0 && s > 0 ? (logged ? "Two photos, or none: you, and the monitor." : "Both photos are needed: you, and the monitor.") : "Enter the meters and the time."}</Text> : null}
      <Btn label={heldNote ? "Done" : (back ?? (fixed ? "Back to the monitor" : "Cancel"))} quiet={!heldNote} onPress={onCancel} disabled={!!busy} style={{ marginTop: 10 }} />
      {/* WHAT DISCARD WAS: the row is logged, so throwing it away is
          deleting it, and that is asked twice. */}
      {logged && onGone && !busy ? (
        <Text
          accessibilityRole="button"
          accessibilityLabel={sure ? "Delete this row for good" : "Delete this row"}
          onPress={async () => {
            if (!sure) return setSure(true);
            if (fake) return onGone();
            setError("");
            try {
              await api(`/api/row100k/rows/${logged.rowId}`, { method: "DELETE" });
              rowsChanged();
              onGone();
            } catch (err) {
              /* Gone already is gone. */
              if (err instanceof ApiError && err.status === 404) return onGone();
              setSure(false);
              setError(err instanceof Error ? err.message : "That did not delete. Try again.");
            }
          }}
          suppressHighlighting
          style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2, color: sure ? C.accent : C.soft, textAlign: "center", paddingVertical: 18 }}
        >
          {sure ? "SURE? DELETE THIS ROW" : "DELETE THIS ROW"}
        </Text>
      ) : null}
    </ScrollView>
  );
}

/* THE BAR WHILE A ROW IS SENT (owner, 2026-11-23: "we need like a animation
 * for loading/sending or a % going up. Whenever we hit the submit row, we
 * need something to indicate like the progress bar or a % ... it's a little
 * unclear, like how long does it have left, or is it working"). A big
 * percentage, the step it is on beside it, and a bar filling under them.
 *
 * WHAT MOVES IT. The count comes from upload.ts (Progress): mostly the
 * bytes of the photos that have left the phone. This draws it so that it
 * is never standing still and never goes back: the fill runs up to what is
 * done for certain, then creeps on along the stretch the running step was
 * given, slower the nearer it gets to the end of it, until the next count
 * comes in. And a light band crosses the whole bar over and over, which is
 * the sign that it is working while a count is slow to come (a weak signal
 * in a gym). */
function Sending({ p, fake }: { p: Progress; fake?: boolean }) {
  const [shown, setShown] = useState(0);
  const now = useRef(p);
  now.current = p;
  useEffect(() => {
    const id = setInterval(() => {
      setShown((v) => {
        const { at, to } = now.current;
        if (at > v) return Math.min(1, v + Math.max(0.004, (at - v) * 0.35));
        if (to > v) return v + (to - v) * 0.03;
        return v;
      });
    }, 80);
    return () => clearInterval(id);
  }, []);
  const [w, setW] = useState(0);
  const band = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(band, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }));
    loop.start();
    return () => loop.stop();
  }, [band]);
  const pct = Math.min(100, Math.floor(shown * 100));
  const BAND = 90;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={`${p.word}, ${pct} percent`} accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ minHeight: 86 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 6 }}>
        <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 44, color: C.ink, fontVariant: ["tabular-nums"] }}>{pct}%</Text>
        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2, color: C.accent }}>
          {p.word.toUpperCase()}
        </Text>
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 16, borderWidth: 2, borderColor: C.ink, overflow: "hidden", backgroundColor: C.paper }}>
        <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.min(100, shown * 100)}%`, backgroundColor: C.accent }} />
        {w > 0 ? <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: BAND, backgroundColor: C.paper, opacity: 0.38, transform: [{ translateX: band.interpolate({ inputRange: [0, 1], outputRange: [-BAND, w] }) }] }} /> : null}
      </View>
      <Text style={[styles.body, { fontSize: 13, marginTop: 8 }]}>{fake ? "A demo: nothing is being sent." : "Keep the app open until this is done."}</Text>
    </View>
  );
}

/* "Nov 23, 2026", off a day written 2026-11-23. */
export function dateWord(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${MONTHS[m - 1].slice(0, 3)} ${d}, ${y}`;
}

/* THE CALENDAR BEHIND THE DATE: a sheet up from the foot with one month on
 * it, a week to a line, the arrows at its head going a month back or on.
 * A press on a day takes it and puts the sheet away. No day after today
 * can be taken, and no month after this one is shown; how far back a row
 * may be dated is the site's to say, as it was with the arrows. Made here
 * and not with the phone's own date wheel: that is a piece of the phone the
 * app would have to be built again to carry. */
export function DaySheet({ day, today, onPick, onClose }: { day: string; today: string; onPick: (d: string) => void; onClose: () => void }) {
  const calWide = useWide();
  const cal = { wide: calWide, look: sheetLook(calWide) };
  const [ym, setYm] = useState(day.slice(0, 7));
  const [y, m] = ym.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const step = (by: number) => {
    const d = new Date(Date.UTC(y, m - 1 + by, 1));
    setYm(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  };
  const cells: (number | null)[] = [...Array.from({ length: firstDow }, () => null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const atEnd = ym >= today.slice(0, 7);
  const arrow = (label: string, glyph: string, by: number, off: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={() => step(by)} hitSlop={8} style={{ width: 52, height: 48, alignItems: "center", justifyContent: "center", opacity: off ? 0.2 : 1 }}>
      <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink }}>{glyph}</Text>
    </Pressable>
  );
  return (
    <Modal visible transparent animationType={cal.wide ? "fade" : "slide"} onRequestClose={onClose} statusBarTranslucent>
      <View {...holdTouches} style={cal.look.frame}>
      <Pressable accessibilityLabel="Close the calendar" onPress={onClose} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.35)" }} />
      {/* On an iPad a card in the middle (src/layout.ts), its corners square as the sheet's are. */}
      <View style={[{ width: "100%", backgroundColor: C.paper, borderTopWidth: 2, borderColor: C.ink, paddingHorizontal: 16, paddingTop: 8, paddingBottom: cal.wide ? 16 : 34 }, cal.wide ? { maxWidth: SHEET_W, borderWidth: 2 } : null]}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          {arrow("The month before", "←", -1, false)}
          <Text style={{ fontFamily: F.black, fontSize: 20, color: C.ink }}>
            {MONTHS[m - 1]} {y}
          </Text>
          {arrow("The month after", "→", 1, atEnd)}
        </View>
        <View style={{ flexDirection: "row" }}>
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <Text key={i} style={{ flex: 1, textAlign: "center", fontFamily: F.mono, fontSize: 11, letterSpacing: 1.5, color: C.gray, paddingVertical: 6 }}>
              {d}
            </Text>
          ))}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, r) => (
          <View key={r} style={{ flexDirection: "row" }}>
            {cells.slice(r * 7, r * 7 + 7).map((n, i) => {
              if (n === null) return <View key={i} style={{ flex: 1, height: 46 }} />;
              const d = `${ym}-${String(n).padStart(2, "0")}`;
              const off = d > today;
              const on = d === day;
              return (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={`${dateWord(d)}${d === today ? ", today" : ""}`}
                  accessibilityState={{ selected: on, disabled: off }}
                  disabled={off}
                  onPress={() => {
                    onPick(d);
                    onClose();
                  }}
                  style={{ flex: 1, height: 46, alignItems: "center", justifyContent: "center" }}
                >
                  <View style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.ink : "transparent", borderWidth: d === today && !on ? 1 : 0, borderColor: C.ink }}>
                    <Text style={{ fontFamily: on ? F.black : F.bold, fontSize: 17, color: on ? C.paper : C.ink, opacity: off ? 0.22 : 1, fontVariant: ["tabular-nums"] }}>{n}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
          <Btn label="Cancel" quiet onPress={onClose} style={{ flex: 1 }} />
          <Btn
            label="Today"
            onPress={() => {
              onPick(today);
              onClose();
            }}
            style={{ flex: 1 }}
          />
        </View>
      </View>
      </View>
    </Modal>
  );
}

/* ONE OF THE TWO FRAMES, the shape a row's photo is shown in everywhere,
 * three by four (owner, 2026-11-22: "we also need to be considerate now
 * of crop whenever we upload ... let's allow a nice user interface for
 * that"; and, reading that it had not been built: "why do we not build
 * cropping on upload?"). The photo fills the frame and what does not fit
 * hangs over two of its edges; A DRAG SLIDES THE PHOTO under the frame, so
 * the rower chooses which part is kept, and what is in the frame as LOG is
 * pressed is the picture that is sent (upload.ts frameOf). A tap, as
 * before, goes to the library for another photo. It does not zoom: a
 * photo is as large as fills the frame and no larger. */
function CropFrame({ p, label, onPress, onMove }: { p: Picked | null; label: string; onPress: () => void; onMove: (fx: number, fy: number) => void }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const fx = p?.fx ?? 0.5;
  const fy = p?.fy ?? 0.5;
  /* How the photo sits: as wide or as tall as the frame, whichever makes
   * it cover, and how much of it hangs over each way. */
  const r = p && p.height > 0 ? p.width / p.height : FRAME;
  const wider = r > FRAME;
  const iw = wider ? box.h * r : box.w;
  const ih = wider ? box.h : r > 0 ? box.w / r : box.h;
  const overX = Math.max(0, iw - box.w);
  const overY = Math.max(0, ih - box.h);
  const now = useRef({ fx, fy, overX, overY, onMove });
  now.current = { fx, fy, overX, overY, onMove };
  const from = useRef({ fx: 0.5, fy: 0.5 });
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 5 && now.current.overX + now.current.overY > 0,
      onPanResponderGrant: () => {
        from.current = { fx: now.current.fx, fy: now.current.fy };
      },
      onPanResponderMove: (_, g) => {
        const c = now.current;
        const clamp = (v: number) => Math.min(1, Math.max(0, v));
        c.onMove(c.overX > 0 ? clamp(from.current.fx - g.dx / c.overX) : 0.5, c.overY > 0 ? clamp(from.current.fy - g.dy / c.overY) : 0.5);
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;
  return (
    <View {...(p ? pan.panHandlers : {})} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, aspectRatio: FRAME, backgroundColor: C.pale, borderWidth: 1, borderColor: p ? C.ink : C.line, borderStyle: p ? "solid" : "dashed", overflow: "hidden" }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        {p && box.w ? <Image source={{ uri: p.uri }} resizeMode="cover" style={{ position: "absolute", left: -overX * fx, top: -overY * fy, width: iw, height: ih }} /> : p ? null : <Text style={{ fontFamily: F.black, fontSize: 34, color: C.ink }}>+</Text>}
      </Pressable>
    </View>
  );
}
