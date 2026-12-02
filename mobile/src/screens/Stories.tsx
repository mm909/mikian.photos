import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";
import { api, type Stories as Base } from "../api";
import { Columns, ScrubColumns } from "../charts";
import { readShape, shapeOf } from "../pm5/shape";
import { Eye, mono } from "../site";
import { C, F, fmtInt } from "../theme";
import { Bar, Waiting, useLoad } from "../ui";
import { IDEAL_LINES, IdealAnswer, idealLine, ShapeChart } from "./forceShapes";
import { Key, Lab } from "./reviewBits";

/* THE FAQS BEHIND THE STATS, called QUESTIONS until 2026-11-23 (owner, 2026-11-21: "there's a desire to
 * look at charts ... if they're answering a cool question"; "the
 * notification button on the stats page gets replaced with like little FAQ
 * button. And then the FAQ button has ... row after row of a question ...
 * And then when you click it ... it'll take you to a new page. It'll kind
 * of show you whatever graph and some explanation for that stat. Let's try
 * it for two of them"; "maybe ... the FAQs are really stories").
 *
 * A LIST of questions, each a line. A question's page: the answer as one
 * big figure, the chart that shows it, and a few plain sentences about
 * what the chart counts. Two to begin with (api/row100k/app/stories):
 * how many people are rowing, and when people row. A third is a line in
 * STORIES and a case in StoryScreen. */
/* THREE MORE (owner, 2026-11-21, of the first two: "in general, these
 * questions are good ... take that as free rein to add a couple more"):
 * who makes the 100K (the question the whole app leans on), how far a
 * typical row is, and how long a 5K takes the field. */
/* THE FAQS (owner, 2026-11-23: "instead of questions, let's just make it
 * FAQs. Still the Q be the thing that is blue"): the page's name in the bar
 * over it (App.tsx, mark.tsx). And two more answers ("spend some time
 * adding some more stats in that FAQ, and like a couple of them I think is
 * appropriate"; a scatter was the kind of picture he named):
 *
 *   slower   do longer rows go slower: every timed row, its length against
 *            its split, a dot the size of how many rows are there, and the
 *            middle split of each thousand meters as the blue line
 *   often    how many days of a week a rower who rows in it rows
 *
 * Absent from a server that has not been updated, as the three before. */
/* HIS READ OF THEM (owner, 2026-12-01): the numbers a chart stands on go in
 * small boxes ("we could show it with just like a box and a number ... 49
 * rowers, 337 sessions, average split 2:15 ... when I'm reading this, my
 * brain is doing a bunch of math, and I want to kind of just consume"), the
 * words stay short, and no figure is said "at the median" or "in the
 * middle" ("I don't like this phrasing of stat comma at the median"): a
 * median is "typical", an average is "average". Days a week is a table of
 * rowers; the force curve page draws the rower's own curve over the ideal
 * and how legs, back and arms add up to it. */
type Slower = { bands: { rows: number; median: number }[]; cells: { b: number; p: number; n: number }[]; paceFrom: number; paceTo: number; paceStep: number; rows: number; short: { rows: number; median: number }; long: { rows: number; median: number } };
/* `people` (2026-12-01): rowers by their usual week, one to seven days;
 * absent from a server that has not been updated. */
type Often = { days: number[]; people?: number[]; weeks: number; median: number; mean: number; rowers: number; spans: number };
type Stories = Base & { slower?: Slower; often?: Often };

export type StoryId = "rowers" | "weekly" | "when" | "club" | "length" | "fivek" | "slower" | "often" | "ideal";
/* ROWERS A DAY AND A WEEK ARE THE OWNER'S (owner, 2026-11-28: "a for me
 * thing"): off this list and on App usage (Usage.tsx). Their pages still
 * open for a link pushed to them. */
const MOVED: { id: StoryId; q: string; sub: string }[] = [
  { id: "rowers", q: "How many people are rowing?", sub: "" },
  { id: "weekly", q: "How many row each week?", sub: "" },
];
const STORIES: { id: StoryId; q: string; sub: string }[] = [
  { id: "club", q: "How many make the 100K?", sub: "Each month, and how many rows it took them" },
  { id: "when", q: "When do people row?", sub: "The hour of the day, and the day of the week" },
  { id: "length", q: "How far is a typical row?", sub: "Every row by its length, a thousand meters at a time" },
  { id: "fivek", q: "How long does a 5K take?", sub: "Every timed 5,000 m, half a minute at a time" },
  { id: "slower", q: "Do longer rows go slower?", sub: "Every timed row, its length against its split" },
  { id: "often", q: "How many days a week do people row?", sub: "Every rower's week, by the days rowed in it" },
  /* (owner, 2026-11-30: "Can we recommend what that should look like for a
   * user, that can sit in the FAQ for now"): the ideal drawn, no figures to
   * fetch (forceShapes.tsx IdealAnswer). */
  { id: "ideal", q: "What should my force curve look like?", sub: "The shape to row toward" },
];
const PATH = "/api/row100k/app/stories";

export function StoriesScreen({ onStory }: { onStory: (id: StoryId) => void }) {
  /* Read as the list opens, so a question's page has its answer in hand. */
  useLoad(() => api<Stories>(PATH), [], PATH);
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 140 }}>
      {STORIES.map((s) => (
        <Pressable key={s.id} accessibilityRole="link" accessibilityLabel={s.q} onPress={() => onStory(s.id)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 76, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ flex: 1, paddingVertical: 14 }}>
            <Text style={{ fontFamily: F.black, fontSize: 20, lineHeight: 24, color: C.ink }}>{s.q}</Text>
            <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 4 }}>{s.sub}</Text>
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 16, color: C.gray }}>→</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const hourWord = (h: number) => (h === 0 ? "12 AM" : h === 12 ? "noon" : h < 12 ? `${h} AM` : `${h - 12} PM`);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const short = (day: string) => `${Number(day.slice(5, 7))}/${Number(day.slice(8))}`;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayLong = (day: string) => `${MON[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8))}`;

export function StoryScreen({ id }: { id: StoryId }) {
  const { data, error, reload } = useLoad(() => api<Stories>(PATH), [], PATH);
  const story = [...STORIES, ...MOVED].find((s) => s.id === id) ?? STORIES[0];
  /* The ideal force curve needs nothing from the server. */
  if (id === "ideal")
    return (
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 140 }}>
        <Text style={{ fontFamily: F.black, fontSize: 28, lineHeight: 32, color: C.ink }}>{story.q}</Text>
        <IdealStory />
      </ScrollView>
    );
  if (!data) return <Waiting error={error} onRetry={reload} />;
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 140 }}>
      <Text style={{ fontFamily: F.black, fontSize: 28, lineHeight: 32, color: C.ink }}>{story.q}</Text>
      {id === "rowers" ? <Rowers r={data.rowers} /> : id === "weekly" && data.weekly ? <Weekly w={data.weekly} /> : id === "club" && data.club ? <Club c={data.club} /> : id === "length" && data.length ? <Length l={data.length} /> : id === "fivek" && data.fivek ? <FiveK f={data.fivek} /> : id === "slower" && data.slower ? <SlowerStory s={data.slower} /> : id === "often" && data.often ? <OftenStory o={data.often} /> : id === "when" ? <When w={data.when} /> : <Words>This answer is not here yet. Pull the stats down to refresh and open it again.</Words>}
    </ScrollView>
  );
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/* HOW MANY MAKE THE 100K: the share of the last finished month as the big
 * figure, then every month as a bar of who made it out of who rowed. */
function Club({ c }: { c: NonNullable<Stories["club"]> }) {
  const done = c.months.filter((m) => !m.live);
  const lead = done[done.length - 1] ?? c.months[c.months.length - 1];
  if (!lead) return <Words>Nobody has logged a row yet.</Words>;
  const pct = lead.rowers ? Math.round((lead.made / lead.rowers) * 100) : 0;
  /* (owner, 2026-12-01: "half of those who made it needed 26 rows or
   * fewer, about 3,800 a row" as figures, not a sentence.) */
  return (
    <>
      <Answer value={`${pct}%`} unit={`made it in ${lead.label}`} />
      <Figures
        items={[
          { k: "ROWERS", v: fmtInt(lead.rowers), foot: `logged a row in ${lead.label}` },
          { k: "MADE IT", v: fmtInt(lead.made), foot: `reached ${fmtInt(c.goal)} m` },
          lead.made ? { k: "ROWS NEEDED", v: `~${lead.rowsToMake}`, foot: "half needed this many or fewer" } : null,
          lead.made ? { k: "METERS A ROW", v: `~${fmtInt(Math.round(c.goal / Math.max(1, lead.rowsToMake) / 100) * 100)}`, foot: `${fmtInt(c.goal)} m over that many rows` } : null,
        ]}
      />

      <Eye left="Each month" right={`${fmtInt(c.everMade)} rowers have made one`} />
      {c.months.map((m) => (
        <View key={m.key} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>
              {m.label} <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.gray }}>{m.year}</Text>
            </Text>
            <Text style={{ fontFamily: F.monoBold, fontSize: 14, color: C.ink, fontVariant: ["tabular-nums"] }}>
              {fmtInt(m.made)} <Text style={{ fontFamily: F.mono, color: C.gray }}>of {fmtInt(m.rowers)}</Text>
            </Text>
          </View>
          <Bar value={m.made} goal={m.rowers + 0.001} height={10} />
          <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 8 }]}>{m.live ? "Still being rowed" : m.made ? `Half made it in ${m.rowsToMake} rows or fewer` : "Nobody made it"}</Text>
        </View>
      ))}
      <Words>A rower counts for a month once they have logged one row in it, and makes the 100K when their rows in that month add up to {fmtInt(c.goal)} m. 100,000 m in a thirty-day month is 3,334 m a day, or a 5K two days in three.</Words>
    </>
  );
}

/* HOW FAR A ROW IS: the row in the middle of them all as the big figure,
 * then every row in columns a thousand meters wide. */
function Length({ l }: { l: NonNullable<Stories["length"]> }) {
  const total = Math.max(1, l.rows);
  const share = (n: number) => `${Math.round((n / total) * 100)}%`;
  const peak = l.bins.indexOf(Math.max(...l.bins));
  return (
    <>
      <Answer value={fmtInt(l.median)} unit="meters is a typical row">
        Half of all rows were shorter, half longer.
      </Answer>
      <Figures
        items={[
          { k: "ROWS", v: fmtInt(l.rows), foot: "every row logged" },
          { k: "5,000 M", v: share(l.fives), foot: "of all rows" },
          { k: "10,000 M", v: share(l.tens), foot: "of all rows" },
          { k: "LONGEST", v: fmtInt(l.longest), foot: "meters in one sitting" },
        ]}
      />

      <Eye left="Rows by length" right="A column a thousand meters" />
      <Columns values={l.bins} accent={peak} height={110} />
      <Under labels={["0", "3K", "6K", "9K", "12K+"]} />
      <Words>One column is a thousand meters of length: the first is every row under 1,000 m, the last is every row of 12,000 m or more. The tallest column, in blue, is the length rowed most often.</Words>
    </>
  );
}

/* HOW LONG A 5K TAKES: the time in the middle as the big figure, then
 * every timed 5,000 m in columns half a minute wide. */
function FiveK({ f }: { f: NonNullable<Stories["fivek"]> }) {
  if (!f.rows) return <Words>Nobody has logged a timed 5,000 m yet.</Words>;
  const at = Math.max(0, Math.min(f.bins.length - 1, Math.floor((f.median - f.from) / f.step)));
  const end = f.from + f.bins.length * f.step;
  const marks = [0, 0.25, 0.5, 0.75, 1].map((p) => mmss(f.from + (end - f.from) * p));
  return (
    <>
      <Answer value={mmss(f.median)} unit="is a typical 5K">
        Half of all timed 5Ks were quicker, half slower.
      </Answer>
      <Figures
        items={[
          { k: "5KS", v: fmtInt(f.rows), foot: "timed 5,000 m rows" },
          { k: "ROWERS", v: fmtInt(f.rowers), foot: "who rowed them" },
          { k: "SPLIT", v: mmss(f.median / 10), foot: "a 500, the typical 5K" },
          { k: "UNDER 20 MIN", v: `${Math.round((f.under20 / f.rows) * 100)}%`, foot: "of all timed 5Ks" },
        ]}
      />

      <Eye left="Every 5K by its time" right="A column half a minute" />
      <Columns values={f.bins} accent={at} height={110} />
      <Under labels={marks} />
      <Words>One column is half a minute of finishing time, quicker to the left. The blue one holds the typical 5K. A rower who has rowed forty of them is in here forty times, so this is every 5K rowed and not every rower's best.</Words>
    </>
  );
}

/* DO LONGER ROWS GO SLOWER: how many seconds a 500 the rows of 9,000 m and
 * over give away to the rows under 3,000 m, as the big figure; then every
 * timed row as a field of dots, length across and split up the side, faster
 * at the top. */
function SlowerStory({ s }: { s: Slower }) {
  const [w, setW] = useState(0);
  if (!s.rows) return <Words>Nobody has logged a timed row yet.</Words>;
  const both = s.short.rows >= 5 && s.long.rows >= 5;
  const gap = both ? Math.round(s.long.median - s.short.median) : 0;
  const value = !both ? mmss(mid(s.bands)) : gap === 0 ? "0 s" : `${gap > 0 ? "+" : "-"}${Math.abs(gap)} s`;
  const unit = !both ? "is a typical split" : gap > 0 ? "a 500, short rows to long" : gap < 0 ? "a 500: the long rows are quicker" : "a 500: no difference";

  /* The frame: the pace band that has rows in it, a little air either
   * side, to the ten seconds. */
  const used = s.cells.map((c) => s.paceFrom + c.p * s.paceStep);
  const top = used.length ? Math.max(s.paceFrom, Math.floor((Math.min(...used) - 5) / 10) * 10) : s.paceFrom;
  const foot = used.length ? Math.min(s.paceTo, Math.ceil((Math.max(...used) + s.paceStep + 5) / 10) * 10) : s.paceTo;
  const H = 240;
  const L = 40;
  const R = 8;
  const T = 10;
  const B = 8;
  const N = s.bands.length;
  const col = w > L + R ? (w - L - R) / N : 0;
  const cx = (b: number) => L + (b + 0.5) * col;
  const cy = (pace: number) => T + ((pace - top) / Math.max(1, foot - top)) * (H - T - B);
  const most = Math.max(1, ...s.cells.map((c) => c.n));
  const rMax = Math.max(3, Math.min(col / 2 - 0.5, 9));
  const marks: number[] = [];
  const stepY = foot - top > 80 ? 20 : 10;
  for (let v = Math.ceil(top / stepY) * stepY; v <= foot; v += stepY) marks.push(v);
  let line = "";
  s.bands.forEach((b, i) => {
    if (b.rows >= 5) line += `${line ? "L" : "M"}${cx(i).toFixed(1)} ${cy(b.median).toFixed(1)}`;
  });
  const fastest = s.bands.map((b, i) => ({ ...b, i })).filter((b) => b.rows >= 5).sort((a, b) => a.median - b.median)[0];
  const bandWord = (i: number) => (i >= N - 1 ? `${fmtInt(i * 1000)} m and over` : `${fmtInt(i * 1000)} to ${fmtInt((i + 1) * 1000)} m`);
  /* (owner, 2026-12-01: "instead of saying 2:33 of 500 in the middle, you
   * can say the 261 rows under 3,000 meters had an average pace of 2:33").
   * The figures are medians (the route's mid()), so "a typical pace". */
  return (
    <>
      <Answer value={value} unit={unit}>
        {both
          ? `The ${fmtInt(s.short.rows)} rows under 3,000 m had a typical pace of ${mmss(s.short.median)} a 500. The ${fmtInt(s.long.rows)} rows of 9,000 m and over had a typical pace of ${mmss(s.long.median)}.`
          : `There are not yet five timed rows under 3,000 m and five of 9,000 m and over to set against each other, out of ${fmtInt(s.rows)} timed rows.`}
        {fastest ? ` The quickest were the ${fmtInt(fastest.rows)} rows of ${bandWord(fastest.i)}, at a typical pace of ${mmss(fastest.median)}.` : ""}
      </Answer>

      <Eye left="Length against split" right={`${fmtInt(s.rows)} timed rows`} />
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ height: H }}>
        {col > 0 ? (
          <Svg width={w} height={H}>
            {marks.map((v) => (
              <Line key={v} x1={L} x2={w - R} y1={cy(v)} y2={cy(v)} stroke={C.line} strokeWidth={1} />
            ))}
            {marks.map((v) => (
              <SvgText key={`t${v}`} x={L - 6} y={cy(v) + 3.5} textAnchor="end" fontSize={10} fontFamily={F.mono} fill={C.gray}>
                {mmss(v)}
              </SvgText>
            ))}
            <Line x1={L} x2={w - R} y1={H - 1} y2={H - 1} stroke={C.ink} strokeWidth={2} />
            {s.cells.map((c) => {
              const pace = s.paceFrom + (c.p + 0.5) * s.paceStep;
              if (pace < top || pace > foot) return null;
              return <Circle key={`${c.b}:${c.p}`} cx={cx(c.b)} cy={cy(pace)} r={Math.max(1.6, rMax * Math.sqrt(c.n / most))} fill={C.ink} opacity={0.3} />;
            })}
            {line ? <Path d={line} stroke={C.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
            {s.bands.map((b, i) => (b.rows >= 5 ? <Circle key={`m${i}`} cx={cx(i)} cy={cy(b.median)} r={3.2} fill={C.accent} /> : null))}
          </Svg>
        ) : null}
      </View>
      {/* Under the columns: the thousands at their own edges, and the last
          column, which is every row of 12,000 m and more. */}
      <View style={{ height: 18, marginTop: 5 }}>
        {col > 0
          ? [0, 3, 6, 9].map((k) => (
              <Text key={k} style={[mono(10, false, C.gray, 0.1), { position: "absolute", left: L + k * col - 20, width: 40, textAlign: "center" }]}>
                {k ? `${k}K` : "0"}
              </Text>
            ))
          : null}
        {col > 0 ? <Text style={[mono(10, false, C.gray, 0.1), { position: "absolute", right: 0, width: 48, textAlign: "right" }]}>12K+</Text> : null}
      </View>
      <Words>Across is how long the row was, a column a thousand meters; up the side is its split, faster at the top. A dot is every row of that length at that split, five seconds to a step, and a bigger dot is more rows. The blue line joins the typical split of each thousand that has five rows or more. A typical pace is the one half the rows beat and half did not.</Words>
      <Words>It is every row and not every rower: somebody who rows a 10K every morning is in the last columns many times over, so the line says what the rows did, not what a longer row would cost you.</Words>
    </>
  );
}
/* The split in the middle of every timed row, from the thousands' own
 * middles weighted by their rows: only for the figure when the short and
 * the long rows cannot yet be set against each other. */
function mid(bands: { rows: number; median: number }[]): number {
  const total = bands.reduce((a, b) => a + b.rows, 0);
  let run = 0;
  for (const b of [...bands].filter((x) => x.rows > 0).sort((a, b) => a.median - b.median)) {
    run += b.rows;
    if (run >= total / 2) return b.median;
  }
  return 0;
}

/* HOW MANY DAYS A WEEK: the typical week as the big figure, its counts in
 * boxes, then a table (owner, 2026-12-01: "I want a table here ... show me
 * how many people ... do 1 day a week versus 7 days a week"): one to seven
 * days, the rowers whose usual week that is, and their share. From a
 * server without `people`, the same table counts weeks instead. */
function OftenStory({ o }: { o: Often }) {
  if (!o.weeks) return <Words>There is not a whole week of rows yet.</Words>;
  const m = Math.round(o.median * 2) / 2;
  const people = o.people && o.people.length === 7 ? o.people : null;
  return (
    <>
      <Answer value={String(m)} unit={m === 1 ? "day in a typical week" : "days in a typical week"} />
      <Figures
        items={[
          { k: "ROWERS", v: fmtInt(o.rowers), foot: "who rowed in a whole week" },
          { k: "WEEKS ROWED", v: fmtInt(o.weeks), foot: "a rower's week each" },
          { k: "AVERAGE", v: o.mean.toFixed(1), foot: "days a week" },
        ]}
      />

      <Eye left={people ? "Rowers by their usual week" : "Weeks by days rowed"} right={`${fmtInt(o.spans)} ${o.spans === 1 ? "week" : "weeks"} so far`} />
      <DaysTable counts={people ?? o.days} noun={people ? "Rowers" : "Weeks"} />
      <Words>
        {people
          ? "A week is Monday to Sunday, and a rower counts in it once they have logged one row in it: a week off is not in here. Each rower is in the table once, at their usual week: half of the weeks they rowed had that many days or fewer. The week still being rowed is left out."
          : "A week is Monday to Sunday, and a rower counts in it once they have logged one row in it: a week off is not in here. Each line is how many of those weeks had that many days with a row. The week still being rowed is left out."}
      </Words>
    </>
  );
}

/* One to seven days a week, a line each: how many, and the share of all.
 * The most usual line's count in the blue. */
function DaysTable({ counts, noun }: { counts: number[]; noun: string }) {
  const total = counts.reduce((a, b) => a + b, 0);
  const peak = counts.indexOf(Math.max(...counts));
  /* A few out of hundreds are not none of them. */
  const share = (n: number) => (!total ? "0%" : n > 0 && n / total < 0.005 ? "under 1%" : `${Math.round((n / total) * 100)}%`);
  const head = [mono(10, true, C.gray, 0.1)];
  const num = { fontFamily: F.monoBold, fontSize: 15, fontVariant: ["tabular-nums" as const] };
  return (
    <View>
      <View style={{ flexDirection: "row", paddingBottom: 8, borderBottomWidth: 1, borderColor: C.line }}>
        <Text style={[...head, { flex: 1 }]}>DAYS A WEEK</Text>
        <Text style={[...head, { width: 84, textAlign: "right" }]}>{noun.toUpperCase()}</Text>
        <Text style={[...head, { width: 76, textAlign: "right" }]}>SHARE</Text>
      </View>
      {counts.map((n, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "baseline", paddingVertical: 11, borderBottomWidth: 1, borderColor: C.line }}>
          <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink }}>
            {i + 1} {i === 0 ? "day" : "days"}
          </Text>
          <Text style={[num, { width: 84, textAlign: "right", color: i === peak && n > 0 ? C.accent : C.ink }]}>{fmtInt(n)}</Text>
          <Text style={[num, { width: 76, textAlign: "right", fontFamily: F.mono, fontSize: 13, color: C.gray }]}>{share(n)}</Text>
        </View>
      ))}
    </View>
  );
}

/* The answer: one figure in the blue, and what it counts. */
function Answer({ value, unit, children }: { value: string; unit: string; children?: ReactNode }) {
  return (
    <View style={{ marginTop: 22, borderTopWidth: 2, borderBottomWidth: 1, borderColor: C.ink, paddingVertical: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <Text style={{ fontFamily: F.black, fontSize: 60, lineHeight: 64, color: C.accent, fontVariant: ["tabular-nums"] }}>{value}</Text>
        <Text style={mono(12, true)}>{unit}</Text>
      </View>
      {children ? <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 8 }}>{children}</Text> : null}
    </View>
  );
}

/* THE NUMBERS A CHART STANDS ON, a small box each (owner, 2026-12-01: "we
 * could show it with just like a box and a number ... 49 rowers, 337
 * sessions, average split 2:15"): a name, the figure, and a few words under
 * it. The look of the stats tab's steadiness tiles (forceShapes.tsx); two
 * or three to a line, four as two by two. */
type Fig = { k: string; v: string; foot?: string };
function Figures({ items }: { items: (Fig | null)[] }) {
  const shown = items.filter((f): f is Fig => f !== null);
  if (!shown.length) return null;
  const pairs = shown.length === 4;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
      {shown.map((f) => (
        <View key={f.k} style={{ flexGrow: 1, flexBasis: pairs ? "40%" : 0, minWidth: 0, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, padding: 12 }}>
          <Text numberOfLines={2} style={mono(10, true, C.gray, 0.14)}>{f.k}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 24, lineHeight: 30, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 6 }}>
            {f.v}
          </Text>
          {f.foot ? <Text numberOfLines={2} style={[mono(9, false, C.gray, 0.06), { marginTop: 4 }]}>{f.foot}</Text> : null}
        </View>
      ))}
    </View>
  );
}
const Words = ({ children }: { children: ReactNode }) => <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 22, color: C.soft, marginTop: 14 }}>{children}</Text>;
/* Labels under a chart's columns, the first, the middle ones and the last. */
function Under({ labels }: { labels: string[] }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 5 }}>
      {labels.map((l, i) => (
        <Text key={i} style={mono(10, false, C.gray, 0.1)}>
          {l}
        </Text>
      ))}
    </View>
  );
}

function Rowers({ r }: { r: Stories["rowers"] }) {
  const [now, last, before] = r.weeks;
  const diff = now - last;
  const pct = last > 0 ? Math.round((Math.abs(diff) / last) * 100) : 0;
  const trend = last === 0 && now === 0 ? "the same as" : Math.abs(diff) < 0.05 ? "level with" : diff > 0 ? `up ${pct}% on` : `down ${pct}% on`;
  const most = Math.max(1, ...r.months.map((m) => m.rowers));
  return (
    <>
      <Answer value={String(now)} unit="rowers a day">
        The average over the last seven whole days. That is {trend} the week before ({last} a day), and the week before that was {before} a day.
      </Answer>

      <Eye left="Each day, the last four weeks" right={`${r.today} so far today`} />
      <ScrubColumns
        values={r.days.map((d) => d.rowers)}
        accent={r.days.length - 1}
        height={110}
        say={(i) => {
          if (i === null) return "Hold a column to read it";
          const d = r.days[i];
          return `${i === r.days.length - 1 ? "Today" : dayLong(d.day)} · ${d.rowers} ${d.rowers === 1 ? "rower" : "rowers"}`;
        }}
      />
      <Under labels={[short(r.days[0].day), short(r.days[9].day), short(r.days[18].day), "Today"]} />
      <Words>One column is one day: how many different rowers logged at least one row on it. Today is the last one, in blue, and it is still filling.</Words>

      <Eye left="Each month" right={`${fmtInt(r.everyone)} rowers in all`} />
      {r.months.map((m) => (
        <View key={m.key} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>
              {m.label} <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.gray }}>{m.year}</Text>
            </Text>
            <Text style={{ fontFamily: F.monoBold, fontSize: 14, color: C.ink, fontVariant: ["tabular-nums"] }}>
              {fmtInt(m.rowers)} <Text style={{ fontFamily: F.mono, color: C.gray }}>rowers</Text>
            </Text>
          </View>
          <Bar value={m.rowers} goal={most + 0.001} height={10} />
          <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 8 }]}>
            {fmtInt(m.rows)} rows · {fmtInt(m.meters)} m
          </Text>
        </View>
      ))}
      <Words>A rower counts for a month once they have logged one row in it, however many more they log.</Words>
    </>
  );
}

/* HOW MANY ROW EACH WEEK (owner, 2026-11-26: "Avg weekly rowers, 4 week
 * avg"): the average of the last four whole weeks as the big figure, then
 * every week as a column a finger can read. */
function Weekly({ w }: { w: NonNullable<Stories["weekly"]> }) {
  const whole = w.weeks.filter((x) => !x.live);
  const live = w.weeks.find((x) => x.live);
  const last4 = whole.slice(-4);
  const trend = w.prev4 === null ? "" : w.avg4 === w.prev4 ? ` That is level with the four weeks before (${w.prev4}).` : ` That is ${w.avg4 > w.prev4 ? "up" : "down"} from ${w.prev4} in the four weeks before.`;
  if (!w.weeks.length) return <Words>Nobody has logged a row yet.</Words>;
  return (
    <>
      <Answer value={String(w.avg4)} unit="rowers a week, the last four weeks">
        On average, that many different rowers logged at least one row each week over the last four whole weeks{last4.length ? ` (${last4.map((x) => x.rowers).join(", ")})` : ""}.{trend}
      </Answer>

      <Eye left="The goal" right={`${w.goal} a week`} />
      <Bar value={Math.min(w.avg4, w.goal)} goal={w.goal} height={10} />
      <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 8 }]}>{w.avg4 >= w.goal ? "Made it" : `${fmtInt(Math.ceil(w.goal - w.avg4))} more a week to go`}</Text>

      <Eye left="Each week" right={live ? `${live.rowers} so far this week` : ""} />
      <ScrubColumns
        values={w.weeks.map((x) => x.rowers)}
        accent={w.weeks.length - 1}
        height={110}
        say={(i) => {
          if (i === null) return "Hold a column to read it";
          const x = w.weeks[i];
          return `${x.live ? "This week" : `Week of ${dayLong(x.start)}`} · ${x.rowers} ${x.rowers === 1 ? "rower" : "rowers"}`;
        }}
      />
      <Under labels={[short(w.weeks[0].start), short(w.weeks[Math.floor((w.weeks.length - 1) / 2)].start), "This week"]} />
      <Words>A week is Monday to Sunday. A rower counts once in a week if they logged at least one row in it, however many more they log. This week is the last column, in blue, and it is still filling, so the average leaves it out.</Words>
    </>
  );
}

function When({ w }: { w: Stories["when"] }) {
  const peak = w.hours.indexOf(Math.max(...w.hours));
  const total = Math.max(1, w.rows);
  const before9 = w.hours.slice(0, 9).reduce((a, b) => a + b, 0);
  const after5 = w.hours.slice(17).reduce((a, b) => a + b, 0);
  const share = (n: number) => `${Math.round((n / total) * 100)}%`;
  const topDay = w.weekdays.indexOf(Math.max(...w.weekdays));
  /* The week from Monday, as a rower plans it. */
  const week = [1, 2, 3, 4, 5, 6, 0];
  return (
    <>
      <Answer value={hourWord(peak).toUpperCase()} unit="is the busiest hour">
        {share(w.hours[peak])} of all rows were logged in the hour from {hourWord(peak)}.
      </Answer>
      <Figures
        items={[
          { k: "ROWS", v: fmtInt(w.rows), foot: "every row logged" },
          { k: "BEFORE 9 AM", v: share(before9), foot: "of all rows" },
          { k: "AFTER 5 PM", v: share(after5), foot: "of all rows" },
        ]}
      />

      <Eye left="Rows by hour of the day" right="Pacific time" />
      <Columns values={w.hours} accent={peak} height={110} />
      <Under labels={["12 AM", "6 AM", "Noon", "6 PM", "12 AM"]} />
      <Words>One column is one hour of the day, every row ever logged. The hour is when the row was logged, which for most rows is a few minutes after the last stroke.</Words>

      <Eye left="Rows by day of the week" right={`${DAYS[topDay]} leads`} />
      <Columns values={week.map((d) => w.weekdays[d])} accent={week.indexOf(topDay)} height={90} />
      <Under labels={week.map((d) => DAYS[d].slice(0, 3))} />
      <Words>The day is the one the rower put the row under.</Words>
    </>
  );
}

/* ---- what should my force curve look like ------------------------------- */

/* THE IDEAL, AND YOURS OVER IT (owner, 2026-12-01: "whenever the user is
 * looking at this and we have their curve data, show it on there, overlay
 * it"): signed in with recorded strokes, the rower's own average stroke
 * (api/row100k/app/force with no num, the viewer's own: the same mean the
 * stats tab draws) in the blue over the ideal in the grey, and the one line
 * on how they differ. Signed out, or nothing recorded: the ideal alone. */
const MY_FORCE = "/api/row100k/app/force";
function IdealStory() {
  const [w, setW] = useState(0);
  const { data } = useLoad(() => api<{ force?: { mean: number[] } | null }>(MY_FORCE), [], MY_FORCE);
  const mine = data?.force?.mean ? shapeOf(data.force.mean) : null;
  const read = mine ? readShape(mine) : null;
  return (
    <>
      {mine ? (
        <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ marginTop: 18 }}>
          {w > 0 ? <ShapeChart mean={mine} ideal w={w} h={190} /> : null}
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 2, marginTop: 4 }}>
            <Key color={C.accent} label="You" />
            <Key color={C.gray} label="Ideal" />
          </View>
          {read ? <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 8 }}>{idealLine(read)}</Text> : null}
          <View style={{ marginTop: 14, gap: 8 }}>
            {IDEAL_LINES.map((l) => (
              <Text key={l} style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.soft }}>
                {l}
              </Text>
            ))}
          </View>
        </View>
      ) : (
        <IdealAnswer />
      )}
      <Phases />
    </>
  );
}

/* HOW THE CURVE IS BUILT (owner, 2026-12-01: "dive into the construction of
 * this force curve ... what parts come from just your legs ... just your
 * hips and then just your arms, and then how do they add up together"): the
 * drive as three pushes stacked, the legs first and biggest, the back's
 * swing through the middle, the arms last and small, their sum the one
 * smooth hump. AN ILLUSTRATION, NOT A MEASUREMENT: the monitor reads the
 * handle, never which muscle pulled it. Each push is a smooth bump over its
 * stretch of the drive, sized so the sum peaks near the ideal's 40% (within
 * about 0.08 of the ideal's shape, root-mean-square). */
type Phase = { name: string; from: number; to: number; a: number; b: number; amp: number; say: string };
const PHASES: Phase[] = [
  { name: "Legs", from: 0, to: 0.72, a: 1.5, b: 1.9, amp: 0.75, say: "Legs: the drive starts here. The biggest push, from the catch to about two thirds of the way." },
  { name: "Back", from: 0.12, to: 0.86, a: 2, b: 2, amp: 0.42, say: "Back: the hips swing open as the legs near flat, carrying the push through the middle." },
  { name: "Arms", from: 0.45, to: 1, a: 2.2, b: 1.6, amp: 0.2, say: "Arms: last and smallest, the draw to the body that finishes the stroke." },
];
const PHASE_N = 64;
const bumpAt = (x: number, p: Phase) => {
  if (x <= p.from || x >= p.to) return 0;
  const u = (x - p.from) / (p.to - p.from);
  const pk = p.a / (p.a + p.b);
  return (p.amp * u ** p.a * (1 - u) ** p.b) / (pk ** p.a * (1 - pk) ** p.b);
};
/* The running sums: layer k is the top of the first k + 1 pushes, every
 * figure a share of the whole sum's peak. */
const LAYERS: number[][] = (() => {
  const own = PHASES.map((p) => Array.from({ length: PHASE_N }, (_, i) => bumpAt(i / (PHASE_N - 1), p)));
  const sums = own.map((_, k) => Array.from({ length: PHASE_N }, (_, i) => own.slice(0, k + 1).reduce((t, o) => t + o[i], 0)));
  const top = Math.max(...sums[sums.length - 1]);
  return sums.map((s) => s.map((v) => v / top));
})();

function Phases() {
  const [w, setW] = useState(0);
  const H = 190;
  const pad = { l: 8, r: 8, t: 8, b: 20 };
  const pw = w - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const sx = (i: number) => pad.l + (i / (PHASE_N - 1)) * pw;
  const sy = (v: number) => pad.t + (1 - v / 1.08) * ph;
  const fills = [C.accent, C.accentLight, C.gray];
  const opac = [0.9, 0.75, 0.45];
  const edge = (pts: number[]) => pts.map((v, i) => `${i ? "L" : "M"}${sx(i).toFixed(1)} ${sy(v).toFixed(1)}`).join(" ");
  const band = (k: number) => {
    const down = k ? LAYERS[k - 1] : LAYERS[0].map(() => 0);
    const back = down
      .map((v, i) => ({ v, i }))
      .reverse()
      .map(({ v, i }) => `L${sx(i).toFixed(1)} ${sy(v).toFixed(1)}`)
      .join(" ");
    return `${edge(LAYERS[k])} ${back} Z`;
  };
  return (
    <>
      <Eye left="How the curve is built" right="An illustration" />
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
        {pw > 30 ? (
          <Svg width={w} height={H}>
            <Path d={`M${pad.l} ${sy(0)} L${w - pad.r} ${sy(0)}`} stroke={C.ink} strokeWidth={1.5} />
            {PHASES.map((p, k) => (
              <Path key={p.name} d={band(k)} fill={fills[k]} opacity={opac[k]} />
            ))}
            <Path d={edge(LAYERS[LAYERS.length - 1])} stroke={C.ink} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
            {[0, 50, 100].map((p) => (
              <Lab key={p} x={pad.l + (p / 100) * pw} y={H - 6} anchor={p === 0 ? "start" : p === 100 ? "end" : "middle"}>
                {p === 100 ? "100% OF THE DRIVE" : `${p}%`}
              </Lab>
            ))}
          </Svg>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 14, rowGap: 2, marginTop: 4 }}>
          {PHASES.map((p, k) => (
            <View key={p.name} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: fills[k], opacity: opac[k] }} />
              <Text style={mono(10, false, C.gray, 0.1)}>{p.name.toUpperCase()}</Text>
            </View>
          ))}
          <Key color={C.ink} label="ADDED UP" />
        </View>
      </View>
      <View style={{ marginTop: 14, gap: 8 }}>
        {PHASES.map((p) => (
          <Text key={p.name} style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.soft }}>
            {p.say}
          </Text>
        ))}
        <Text style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.soft }}>Added up, one smooth hump. When one push starts late or stops early, the gap shows as a dip.</Text>
      </View>
      <Words>A drawing of how the three combine, not a measurement: the monitor reads the force on the handle, never which muscle pulled it.</Words>
    </>
  );
}
