/* Plain-assert script, the src/lib/*.test.ts way (see rowPalette.test.ts):
 *   npx tsx src/lib/santa.test.ts
 * Checks the Secret Santa draw and the pasted-list parser. */
import assert from "node:assert/strict";
import { derange, isTokenShape, newToken, parsePeople } from "./santa";

/* The draw: many runs at every size from 2 to 12 — a permutation of the
 * same people, nobody on themselves. */
for (let n = 2; n <= 12; n++) {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  for (let run = 0; run < 5000; run++) {
    const to = derange(ids);
    assert.equal(to.length, n);
    assert.deepEqual([...to].sort(), [...ids].sort(), "same people, each once");
    to.forEach((t, i) => assert.notEqual(t, ids[i], `n=${n}: ${ids[i]} drew themselves`));
  }
}

/* Two people can only have each other. */
assert.deepEqual(derange(["a", "b"]), ["b", "a"]);

/* Fewer than two is refused. */
assert.throws(() => derange(["solo"]));
assert.throws(() => derange([]));

/* Not stuck on one shape: for five people, both a single 5-cycle and a
 * 2-cycle + 3-cycle turn up (44 derangements; 24 are 5-cycles, 20 split). */
{
  const ids = ["a", "b", "c", "d", "e"];
  const shapes = new Set<string>();
  const seen = new Set<string>();
  for (let run = 0; run < 20000; run++) {
    const to = derange(ids);
    seen.add(to.join(""));
    const mutual = ids.some((id, i) => to[ids.indexOf(to[i])] === id);
    shapes.add(mutual ? "split" : "cycle");
  }
  assert.ok(shapes.has("split") && shapes.has("cycle"), "both cycle shapes appear");
  assert.equal(seen.size, 44, "every derangement of five turns up");
}

/* Tokens. */
for (let i = 0; i < 1000; i++) assert.ok(isTokenShape(newToken()));
assert.ok(!isTokenShape("short"));
assert.ok(!isTokenShape("a".repeat(31) + "/"));

/* The pasted list. */
{
  const r = parsePeople(
    [
      "Mikian Musser, Mikian@Example.com",
      "",
      "Mom <mom@example.com>",
      "dad@example.com, Dad",
      "Sis\tsis@example.com",
      "no email here",
      "Dup, mom@example.com",
    ].join("\n")
  );
  assert.deepEqual(r.people, [
    { name: "Mikian Musser", email: "mikian@example.com" },
    { name: "Mom", email: "mom@example.com" },
    { name: "Dad", email: "dad@example.com" },
    { name: "Sis", email: "sis@example.com" },
  ]);
  assert.equal(r.errors.length, 2);
}

console.log("santa.test.ts: ok");
