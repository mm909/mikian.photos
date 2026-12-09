import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { api, type Stories } from "../api";
import { ScrubColumns } from "../charts";
import { mono } from "../site";
import { C, F, fmtInt } from "../theme";
import { Waiting, useLoad } from "../ui";

/* WHO USES THE APP (owner, 2026-11-26: "inside the app, I need like a total
 * number of downloads, total number of users, total number of times used
 * in a day ... I need to know who's using the app because I think someone
 * has downloaded it. So I want to see a count of that somewhere"; and "a
 * place inside of settings that shows me the Android status, like how many
 * people we have and if they've ... downloaded the app"). The owner's
 * alone, in settings. The figures are the site's (row100k/appUsage.ts). */
type Person = { name: string; rowerNumber: number | null; platforms: string[]; firstDay: string; lastDay: string; days: number; opens: number; days28?: number; opens28?: number; acts28?: number; power?: boolean; place?: string | null; vegas?: boolean | null };
type Versus = { key: string; label: string; today: number; avgDay: number | null; week: number; avgWeek: number | null };
type Usage = {
  today: string;
  weekly?: { thisWeek: number; avg4: number; goal: number; weeks: { start: string; end: string; users: number }[] };
  /* Rowers who sent in a row in the last 7 days, and the average of the four weeks before. */
  rowersWeek?: { week: number; avg4: number | null; goal: number };
  powerUses?: number;
  versus?: Versus[];
  since: string | null;
  accounts: number;
  byPlatform: { ios: number; android: number; web: number; phone?: number };
  meterShare?: { today: number | null; week: number | null; prior4: number | null };
  recorded?: { week: number | null; weekRows: number; prior4: number | null; prior4Rows: number };
  panels?: { panel: string; minutes: number; rowers: number }[];
  panelsSince?: string;
  signedOut?: number;
  todayUsers: number;
  todayOpens: number;
  days: { day: string; users: number; opens: number }[];
  people: Person[];
  android: { have: number; goal: number; testers: { name: string; sent: boolean; onApp: boolean }[]; installs: number };
  where?: { places: { place: string; vegas: boolean; rowers: number; active28: number }[]; outside: { rowers: number; active28: number }; inside: { rowers: number; active28: number }; unknown: number };
};
const PATH = "/api/row100k/app/usage";
const STORIES = "/api/row100k/app/stories";
const short = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
/* A moment as its Pacific day: "Nov 29". */
const sinceAt = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" });
/* The live erg view's panels, by the names the top bar gives them. */
/* "show" is the race page's show, seen by every rower; the arcade game on it
 * is the owner's alone (arcade/gate.ts), so it is not called the arcade here
 * (owner, 2026-11-28, seeing "Arcade · 1 rower": "I definitely don't want
 * someone else to have access to the arcade"). */
const PANEL: Record<string, string> = { race: "Race", show: "Show", up: "Up next", pace: "Pace", figures: "Figures", chart: "Chart", splits: "Splits", end: "The end" };
const PLAT: Record<string, string> = { ios: "iPhone", android: "Android", web: "Web", phone: "Phone, kind not known yet" };

/* ROWERS BY THE DAY, THE WEEK AND THE MONTH, off the stats' FAQs (owner,
 * 2026-11-28, of "rowers a week" and the like: "a for me thing"): who
 * logged a row, not who opened the app. */
function Rowing({ head, row }: { head: (s: string, aside?: string) => ReactNode; row: (k: string, v: string, sub?: string) => ReactNode }) {
  const { data } = useLoad(() => api<Stories>(STORIES), [], STORIES);
  if (!data) return null;
  const r = data.rowers;
  const w = data.weekly;
  return (
    <>
      {head("Rowers who rowed")}
      {row("Average a day, last 7 days", fmtInt(r.weeks[0] ?? 0))}
      {w && w.weeks.length ? (
        <View style={{ marginTop: 12 }}>
          <ScrubColumns
            values={w.weeks.map((x) => x.rowers)}
            accent={w.weeks.length - 1}
            say={(i) => (i === null ? "Rowers, week by week" : `${w.weeks[i].live ? "This week" : `Week of ${short(w.weeks[i].start)}`}: ${w.weeks[i].rowers} rowers`)}
          />
        </View>
      ) : null}
      {r.months.map((m) => row(`${m.label} ${m.year}`, `${fmtInt(m.rowers)} rowers`, `${fmtInt(m.rows)} rows`))}
    </>
  );
}

const oneDp = (v: number) => (v >= 10 || Number.isInteger(v) ? fmtInt(Math.round(v)) : v.toFixed(1));

/* THE PAGE, AS OF 2026-11-30 (owner, going down it):
 *   the headline is the rowers who sent in a row in the last 7 days, beside
 *   the average of the 4 weeks before ("weekly active rowers should be how
 *   many rowers submitted rows this week, and I want that against the 4-week
 *   average"), in plain labels ("the notation of saying a week, comma, the
 *   last 4, I don't like it ... average over the last 4 weeks, the last 7
 *   days");
 *   the accounts are two numbers ("There's too much text ... Just give me
 *   iPhone, Android");
 *   where they are counts only the rowers active in the last 28 days, with
 *   no text under it ("this number is just active users on the last month
 *   ... outside Vegas versus in Vegas");
 *   the last 24 hours sits low ("it can get moved down in priority");
 *   and Most active rowers, each a press from their profile ("this who comma
 *   something is weird ... let me ... click on them and then go to their
 *   player profile"). */
export function AppUsage({ onRower }: { onRower?: (num: number) => void }) {
  const { data, error, reload } = useLoad(() => api<Usage>(PATH), [], PATH);
  if (!data) return <Waiting error={error} onRetry={reload} />;
  const d = data;
  const head = (s: string, aside?: string) => (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 30, paddingBottom: 6, borderBottomWidth: 2, borderColor: C.ink }}>
      <Text style={{ fontFamily: F.black, fontSize: 17, color: C.ink, textTransform: "uppercase" }}>{s}</Text>
      {aside ? <Text style={mono(9.5, false, C.gray, 0.08)}>{aside}</Text> : null}
    </View>
  );
  const row = (k: string, v: string, sub?: string) => (
    <View key={k} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", columnGap: 10 }}>
        <Text style={{ flex: 1, fontFamily: F.sans, fontSize: 14, color: C.ink }}>{k}</Text>
        <Text style={{ fontFamily: F.monoBold, fontSize: 14, color: C.accent, fontVariant: ["tabular-nums"] }}>{v}</Text>
      </View>
      {sub ? <Text style={[mono(9.5, false, C.gray, 0.08), { marginTop: 3 }]}>{sub}</Text> : null}
    </View>
  );
  /* A figure, its average beside it, and how far off, up in blue. */
  const vs = (k: string, now: number, avg: number | null) => {
    const off = avg != null && avg > 0 ? Math.round((now / avg - 1) * 100) : null;
    return (
      <View key={k} style={{ flexDirection: "row", alignItems: "baseline", columnGap: 10, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
        <Text style={{ flex: 1, fontFamily: F.sans, fontSize: 14, color: C.ink }}>{k}</Text>
        <Text style={{ width: 52, textAlign: "right", fontFamily: F.monoBold, fontSize: 14, color: C.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(now)}</Text>
        <Text style={{ width: 52, textAlign: "right", fontFamily: F.mono, fontSize: 12, color: C.gray, fontVariant: ["tabular-nums"] }}>{avg == null ? "—" : avg >= 10 ? fmtInt(avg) : avg.toFixed(1)}</Text>
        <Text style={{ width: 52, textAlign: "right", fontFamily: F.monoBold, fontSize: 12, color: off == null ? C.gray : off >= 0 ? C.accent : C.ink, fontVariant: ["tabular-nums"] }}>{off == null ? "" : `${off >= 0 ? "+" : ""}${off}%`}</Text>
      </View>
    );
  };
  /* Two big numbers side by side, each with its label under it. */
  const pair = (a: [string, string], b: [string, string]) => (
    <View style={{ flexDirection: "row", columnGap: 18, marginTop: 10 }}>
      {[a, b].map(([n, label], i) => (
        <View key={label} style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 44, color: i ? C.ink : C.accent, fontVariant: ["tabular-nums"] }}>{n}</Text>
          <Text style={mono(10, false, C.gray, 0.08)}>{label}</Text>
        </View>
      ))}
    </View>
  );
  const rw = d.rowersWeek;
  const off = rw && rw.avg4 ? Math.round((rw.week / rw.avg4 - 1) * 100) : null;
  const places = d.where ? d.where.places.filter((p) => p.active28 > 0).sort((a, b) => b.active28 - a.active28) : [];
  return (
    <View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 8 }}>
        <Text style={mono(10, true, C.ink, 0.12)}>Weekly active rowers (rowed)</Text>
        {rw ? <Text style={mono(9.5, false, C.gray, 0.08)}>{`goal ${rw.goal}`}</Text> : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", columnGap: 18, marginTop: 6 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.black, fontSize: 56, lineHeight: 62, color: C.accent, fontVariant: ["tabular-nums"] }}>{rw ? fmtInt(rw.week) : "—"}</Text>
          <Text style={mono(10, false, C.gray, 0.08)}>Last 7 days</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.black, fontSize: 32, lineHeight: 40, color: C.ink, fontVariant: ["tabular-nums"] }}>
            {rw && rw.avg4 != null ? oneDp(rw.avg4) : "—"}
            {off != null ? <Text style={{ fontFamily: F.monoBold, fontSize: 13, color: off >= 0 ? C.accent : C.gray }}>{`  ${off >= 0 ? "+" : ""}${off}%`}</Text> : null}
          </Text>
          <Text style={mono(10, false, C.gray, 0.08)}>Average, last 4 weeks</Text>
        </View>
      </View>
      {rw ? (
        <View style={{ height: 8, backgroundColor: C.line, marginTop: 10 }}>
          <View style={{ height: 8, width: `${Math.min(100, (rw.week / rw.goal) * 100)}%`, backgroundColor: C.accent }} />
        </View>
      ) : null}

      {/* WAU BESIDE WAR (owner, 2026-11-30: "WAU should include those that
          open the app that week. WAR are people who have rowed"): rowing is
          the number above; opening the app, the line under it. */}
      {d.weekly ? row("Opened the app, last 7 days", `${fmtInt(d.weekly.thisWeek)} · avg ${oneDp(d.weekly.avg4)}`) : null}

      <Rowing head={head} row={row} />

      {head("Accounts on the app", fmtInt(d.accounts))}
      {pair([fmtInt(d.byPlatform.ios), "iPhone"], [fmtInt(d.byPlatform.android), "Android"])}

      {/* WHERE THEY ARE (owner, 2026-11-29: "the active users that I have
          ideally are people that I don't know or outside of Vegas"). Each
          account's place at its last open, off the IP (api/row100k/app/seen),
          known from Nov 29 on; only those active in the last 28 days. */}
      {d.where ? (
        <>
          {head("Where they are", "Active, last 28 days")}
          {pair([fmtInt(d.where.outside.active28), "Outside Vegas"], [fmtInt(d.where.inside.active28), "In Vegas"])}
          {places.map((p) => row(p.place, fmtInt(p.active28)))}
        </>
      ) : null}

      {/* AGAINST FOUR WEEKS (owner, 2026-11-26: "include things like likes
          and comments on rows ... compare most of these numbers to a ...
          4-week average"). */}
      {d.versus ? (
        <>
          {head("Last 7 days", "vs average week, last 4 weeks")}
          {d.versus.map((v) => vs(v.label, v.week, v.avgWeek))}
        </>
      ) : null}
      {/* OFF A MONITOR OR TYPED IN (owner, 2026-11-26: "how many rows
          have telemetry data versus are just logged manually"). */}
      {d.recorded ? (
        <>
          {head("Rows with a recording")}
          {row("Last 7 days", d.recorded.week == null ? "—" : `${d.recorded.week}%`, `${d.recorded.weekRows} rows`)}
          {row("The 4 weeks before", d.recorded.prior4 == null ? "—" : `${d.recorded.prior4}%`, `${d.recorded.prior4Rows} rows`)}
        </>
      ) : null}
      {/* THE LIVE ERG VIEW (owner: "which panel users are spending their
          time on"), AS OF THIS UPDATE (2026-11-29: "we can kind of say
          like as of usage as of this update"): counted from the server's
          panelsSince; the lines before it are kept, not shown. */}
      {d.panels ? (
        <>
          {head("The live erg view", `minutes, since ${d.panelsSince ? sinceAt(d.panelsSince) : "Nov 29"}`)}
          {d.panels.length ? (
            d.panels.map((p) => row(PANEL[p.panel] ?? p.panel, `${p.minutes} min`, `${p.rowers} ${p.rowers === 1 ? "rower" : "rowers"}`))
          ) : (
            <Text style={[mono(10, false, C.gray, 0.08), { paddingVertical: 8 }]}>Nobody yet.</Text>
          )}
        </>
      ) : null}

      {head("Rowers in the app", "last 14 days")}
      <View style={{ marginTop: 12 }}>
        <ScrubColumns
          values={d.days.map((x) => x.users)}
          accent={d.days.length - 1}
          say={(i) => (i === null ? "Day by day" : `${short(d.days[i].day)}: ${d.days[i].users} rowers, opened ${d.days[i].opens} times`)}
        />
      </View>

      {/* THE LAST 24 HOURS, NOT THE DAY SO FAR (owner, 2026-11-29: "when
          we say today, it definitely mean the last 24 hours";
          row100k/appUsage.ts). Low on the page since 2026-11-30. */}
      {d.versus ? (
        <>
          {head("Last 24 hours", "vs average day, last 4 weeks")}
          {d.versus.map((v) => vs(v.label, v.today, v.avgDay))}
        </>
      ) : null}

      {/* WHERE THE METERS ARE LOGGED (owner, 2026-11-26: "a percentage of
          meters that happen on the app versus online"). */}
      {d.meterShare ? (
        <>
          {head("Meters logged on the app")}
          {row("Last 24 hours", d.meterShare.today == null ? "—" : `${d.meterShare.today}%`)}
          {row("Last 7 days", d.meterShare.week == null ? "—" : `${d.meterShare.week}%`)}
          {row("The 4 weeks before", d.meterShare.prior4 == null ? "—" : `${d.meterShare.prior4}%`)}
        </>
      ) : null}

      {/* RANKED BY USE (owner, 2026-11-26: "rank each user for how much
          they're using the app ... who are the super users"): the days they
          used the app in the last 28, then the uses (each open, like,
          comment, follow, row logged on the app or recording). A power user
          (the rank in blue) has `powerUses` or more. A rower's line opens
          their profile. Last on the page: the list is as long as the app
          has accounts.
          ONLY WHO USED IT (owner, 2026-12-09: "Why do I have a bunch of these rowers with 0 uses on
          the most active rowers"): an account with no day and no use in the 28 days is left off. */}
      {head("Most active rowers", "last 28 days")}
      {d.people.filter((p) => (p.days28 ?? 0) + (p.opens28 ?? 0) + (p.acts28 ?? 0) > 0).map((p, i) => {
        const num = p.rowerNumber;
        const line = (
          <>
            <View style={{ flexDirection: "row", justifyContent: "space-between", columnGap: 10 }}>
              <Text style={{ width: 24, fontFamily: F.monoBold, fontSize: 13, color: p.power ? C.accent : C.gray }}>{i + 1}</Text>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 14, color: C.ink }}>
                {num != null ? <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.gray }}>{`${String(num).padStart(3, "0")} · `}</Text> : null}
                {p.name}
              </Text>
              <Text style={mono(10, true, C.ink, 0.06)}>{p.platforms.filter((x) => x !== "phone").map((x) => PLAT[x] ?? x).join(" · ")}</Text>
            </View>
            <Text style={[mono(9.5, false, C.gray, 0.06), { marginTop: 3, marginLeft: 24 }]}>
              {`${p.days28 ?? 0} day${p.days28 === 1 ? "" : "s"} · ${(p.opens28 ?? 0) + (p.acts28 ?? 0)} uses · last ${short(p.lastDay)}${p.place ? ` · ${p.place}` : ""}`}
            </Text>
          </>
        );
        const box = { paddingVertical: 9, borderBottomWidth: 1, borderColor: C.line };
        return num != null && onRower ? (
          <Pressable key={`${p.name}${i}`} accessibilityRole="link" accessibilityLabel={`${p.name}, rower ${num}`} onPress={() => onRower(num)} style={({ pressed }) => [box, { opacity: pressed ? 0.6 : 1 }]}>
            {line}
          </Pressable>
        ) : (
          <View key={`${p.name}${i}`} style={box}>
            {line}
          </View>
        );
      })}
    </View>
  );
}
