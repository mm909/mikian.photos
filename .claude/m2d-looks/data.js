/* M2D as the live site had it on the evening of Dec 16, 2026 (GET www.rowtember.com/api/row100k/app/m2d,
 * and api/row100k/stats ?m=2026-11 / 2026-12 for the meters by day; they add up to the same 515,408 m).
 * Seen as rower 001. Day 21 of 29. */
const T = { total: 22.82, c2: 2.22, rt: 20.6, meters: 515408, rate: 4, day: 21, days: 29, left: 9, registered: 21 };
const CHARITIES = [
  { key: "candlelighters", name: "Candlelighters", ini: "C", what: "Kids with cancer and their families." },
  { key: "shine", name: "Shine A Light", ini: "S", what: "Outreach in the Las Vegas flood tunnels." },
  { key: "inclusion", name: "Project Inclusion", ini: "PI", what: "Neurodivergent and disabled adults, Southern Nevada." },
];
const ROWS = [
  [96, "Anthony", 105377, 6.44], [1, "Mikian", 90000, 3.6], [131, "Matthew", 65870, 2.63], [80, "Sue", 63784, 2.55],
  [133, "Gage", 37919, 1.52], [126, "Kitija", 35787, 1.43], [5, "Abraham", 15792, 0.63], [141, "Ben", 15572, 0.62],
  [142, "Lorenzo", 15497, 0.62], [125, "Jack", 14715, 0.59], [42, "Brandy", 10072, 0.4], [66, "VIRI", 10043, 0.4],
  [145, "alexis_145", 8844, 0.35], [23, "AmyBOOTS", 7501, 0.3], [143, "Audrey", 6500, 0.26], [135, "Charity", 6004, 0.24],
  [16, "Karla", 3606, 0.14], [25, "Zach", 2011, 0.08], [148, "Carolina", 514, 0.02],
].map(([n, name, m, d]) => ({ n, name, m, d }));
const ME = 1;
const me = ROWS.find((r) => r.n === ME);
/* Every meter of the window, by day, Nov 26 to Dec 16 (Dec 16 so far). */
const DAILY = [37476, 39332, 37027, 28359, 74874, 44198, 40786, 13231, 24055, 1835, 3510, 28805, 32981, 37023, 12473, 10486, 0, 3138, 26509, 12060, 7250];

const f = (n) => Math.round(n).toLocaleString("en-US");
const usd = (d) => (d >= 1000 ? `$${f(d)}` : `$${d.toFixed(2)}`);
const p3 = (n) => String(n).padStart(3, "0");
/* The date of day i of the window (0 = Nov 26). */
const dayDate = (i) => (i < 5 ? { mo: "Nov", d: 26 + i } : { mo: "Dec", d: i - 4 });
