/* The proof a piece was rowed on a monitor (pm5/pm5.ts "THE PROOF", session.ts TelemetryProof),
 * checked on made-up bytes with no phone, no PM5 and no server: `npx tsx scripts/proof-check.ts`
 * in mobile/.
 *
 * Owner, 2026-12-16: "As long as we have the PM5 serial number. Let's see if we can read the
 * verification code over Bluetooth. If we can, let's grab that." The code itself is not sent over
 * Bluetooth; the serial (0x0012), the firmware (0x0014), the logged workout's hash (0x003F), the
 * verification state (0x003E) and the "Workout Verified" nibble (0x003C) are. Each parser is fed
 * the byte layout the CSAFE Communication Definition rev 0.25 gives, then a whole piece goes
 * through the app's own reader (erg/model.ts) into the saved document, and through both copies of
 * the validator (the app's and the site's) that the save route runs. Only a real PM5 can say the
 * bytes really come this way: DESIGN.md "Round 12-16b · PM5 proof" says what the gym test looks for. */
import { createLive } from "../src/erg/model";
import { createPm5Sim } from "../src/pm5/simulate";
import { MUX_ID, PM5_UUID, parseAdditionalStatus3, parseAdditionalSummary2, parseInfoString, parseLoggedWorkout, parseMultiplexed } from "../src/pm5/pm5";
import { validateTelemetryDoc } from "../src/pm5/session";
import { validateTelemetryDoc as validateOnSite } from "../../src/lib/pm5/session";

let failed = 0;
const ok = (what: string, pass: boolean, got?: unknown) => {
  if (!pass) failed++;
  console.log(`${pass ? "ok  " : "FAIL"} ${what}${pass ? "" : ` (got ${JSON.stringify(got)})`}`);
};
const dv = (bytes: number[]) => new DataView(new Uint8Array(bytes).buffer);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/* ---- the information service ---- */
ok("serial: 9 ASCII bytes", parseInfoString(dv(ascii("430343693"))) === "430343693", parseInfoString(dv(ascii("430343693"))));
ok("serial: NUL padding comes off", parseInfoString(dv([...ascii("430343693"), 0, 0, 0])) === "430343693");
ok("firmware: spaces come off", parseInfoString(dv(ascii(" 171.003 "))) === "171.003");
ok("nothing printable: null", parseInfoString(dv([0, 0])) === null && parseInfoString(dv([])) === null);

/* ---- 0x003F logged workout: hash Lo..Hi, log address Lo..Hi, size Lo/Hi, erg model ---- */
const LOGGED = [0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0xf8, 0x78, 0x56, 0x34, 0x12, 0x02, 0x01, 0x00];
const lw = parseLoggedWorkout(dv(LOGGED));
ok("0x3F hash: 16 hex digits, most significant (byte 7) first", lw?.hash === "f807060504030201", lw?.hash);
ok("0x3F log address: 4 bytes little-endian", lw?.logAddress === 0x12345678, lw?.logAddress);
ok("0x3F log size: 2 bytes little-endian", lw?.logSize === 0x0102, lw?.logSize);
ok("0x3F erg model", lw?.ergModel === 0, lw?.ergModel);
ok("0x3F short packet: null", parseLoggedWorkout(dv(LOGGED.slice(0, 14))) === null);
const muxLw = parseMultiplexed(dv([MUX_ID.loggedWorkout, ...LOGGED]));
ok("0x3F on the multiplexed 0x80: same", muxLw?.kind === "loggedWorkout" && muxLw.data.hash === "f807060504030201", muxLw);

/* ---- 0x003E additional status 3: byte 1 is the verification state ---- */
const STATUS3 = [0x02, 0x01, 0x34, 0x12, 0x00, 0x00, 0, 0, 0, 0x03, 0x0a, 0x00];
const s3 = parseAdditionalStatus3(dv(STATUS3));
ok("0x3E operational state (byte 0)", s3?.operationalState === 2, s3);
ok("0x3E verification state (byte 1)", s3?.verificationState === 1, s3);
ok("0x3E screen number (bytes 2-3)", s3?.screenNumber === 0x1234, s3);
ok("0x3E game id, score (9, 10-11)", s3?.gameId === 3 && s3?.gameScore === 10, s3);
ok("0x3E short packet: null", parseAdditionalStatus3(dv(STATUS3.slice(0, 11))) === null);
ok("0x3E on the multiplexed 0x80", parseMultiplexed(dv([MUX_ID.additionalStatus3, ...STATUS3]))?.kind === "additionalStatus3");

/* ---- 0x003C byte 6: game id low nibble, Workout Verified high nibble ---- */
const SUM2 = [0x10, 0x2c, 0x00, 0x0c, 0xb0, 0x04, 0x13, 0x00, 0x00, 0x00];
const s2 = parseAdditionalSummary2(dv(SUM2));
ok("0x3C verified = upper nibble of byte 6", s2?.workoutVerified === 1 && s2?.gameId === 3, s2);

/* ---- a whole piece through the app's reader ---- */
const piece = (name: string, ident: { serial: string | null; firmware: string | null } | null, proof: boolean) => {
  const model = createLive();
  model.sign(name, false);
  if (ident) model.identify(ident);
  const sim = createPm5Sim({ distanceM: 500, seed: 7 });
  for (let n = 0; n < 2000 && !sim.done; n++) for (const p of sim.step(1000)) model.feed(p);
  if (proof) {
    model.feed({ uuid: PM5_UUID.additionalStatus3, dv: dv(STATUS3) });
    model.feed({ uuid: PM5_UUID.additionalWorkoutSummary2, dv: dv(SUM2) });
  }
  const dueBefore = model.proofDue();
  if (proof) model.feed({ uuid: PM5_UUID.loggedWorkout, dv: dv(LOGGED) });
  return { model, dueBefore, doc: model.toDoc(name, false) };
};

const a = piece("PM5 430343693 Row", { serial: "430343694", firmware: "171.003" }, true);
ok("the piece ended and has strokes", a.model.get().ended && a.model.get().strokes >= 8, a.model.get());
ok("serial off 0x0012 beats the name's", a.doc.device.serial === "430343694", a.doc.device);
ok("firmware off 0x0014 saved", a.doc.device.firmware === "171.003", a.doc.device);
ok("proof: serialFrom monitor", a.doc.proof?.serialFrom === "monitor", a.doc.proof);
ok("proof: hash, address, size", a.doc.proof?.hash === "f807060504030201" && a.doc.proof?.logAddress === 0x12345678 && a.doc.proof?.logSize === 0x0102, a.doc.proof);
ok("proof: verified flag off 0x3C", a.doc.proof?.verified === 1, a.doc.proof);
ok("proof: verification state off 0x3E", a.doc.proof?.verifyState === 1, a.doc.proof);
ok("a monitor that speaks the proof is due a hash until 0x3F comes", a.dueBefore && !a.model.proofDue());

const b = piece("PM5 530724321 Row", null, false);
ok("no 0x0012: the serial falls back to the name", b.doc.device.serial === "530724321" && b.doc.proof?.serialFrom === "name", b.doc);
ok("no 0x0012: firmware absent", b.doc.device.firmware === undefined, b.doc.device);
ok("an older monitor (no 0x3E/0x3F): no hash, nothing waited for", !b.doc.proof?.hash && !b.dueBefore && !b.model.proofDue(), b.doc.proof);
ok("ident() falls back to the name too", b.model.ident().serial === "530724321");

/* reset() keeps who the monitor is (a discard on a connected monitor); sign() forgets it. */
a.model.reset();
ok("reset() keeps the serial and firmware", a.model.ident().serial === "430343694" && a.model.ident().firmware === "171.003", a.model.ident());
a.model.sign("PM5 111111111 Row", false);
ok("sign() (a new monitor) forgets them", a.model.ident().serial === "111111111" && a.model.ident().firmware === null, a.model.ident());

/* ---- the save: both validators keep the proof and nothing else in it ---- */
for (const [where, validate] of [["app", validateTelemetryDoc], ["site", validateOnSite]] as const) {
  const v = validate(JSON.parse(JSON.stringify(a.doc)));
  ok(`${where} validator keeps the proof`, typeof v !== "string" && JSON.stringify(v.proof) === JSON.stringify(a.doc.proof), v);
  ok(`${where} validator keeps serial and firmware`, typeof v !== "string" && v.device.serial === "430343694" && v.device.firmware === "171.003");
  const junk = validate({ ...JSON.parse(JSON.stringify(a.doc)), proof: { hash: "nothex!", logAddress: -1, verified: 1.5, evil: "x", serialFrom: "guess" } });
  ok(`${where} validator drops a malformed proof`, typeof junk !== "string" && junk.proof === undefined, typeof junk === "string" ? junk : junk.proof);
  const old = validate({ ...JSON.parse(JSON.stringify(b.doc)), proof: undefined });
  ok(`${where} validator: a row from before 12-16 (no proof) still saves`, typeof old !== "string" && old.proof === undefined, old);
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
