import test from "node:test";
import assert from "node:assert/strict";
import { migrera } from "../js/lagring.js";
import { tolkaGlosor } from "../js/api.js";

test("glosor får listans id, så varje lista har egen statistik", () => {
  const a = tolkaGlosor('[{"m":"le chat","s":"katten"}]', "fr", "7");
  const b = tolkaGlosor('[{"m":"le chat","s":"katten"}]', "fr", "8");
  assert.equal(a[0].id, "7#fr|le chat|katten");
  assert.notEqual(a[0].id, b[0].id);
});

test("migrering: framsteg följer bara med om ordet övats efter att listan lades till", () => {
  const stat = (senast) => ({ pass: 1, senast, nasta: "2026-12-20" });
  const g = (m, s) => ({ id: `fr|${m}|${s}`, mal: m, sv: s, sprak: "fr" });
  const d = migrera({
    version: 2,
    grupper: {},
    ord: { "fr|le chat|katten": stat("2026-12-10"), "fr|le chien|hunden": stat("2026-12-16") },
    listor: {
      1: { id: "1", tillagd: "2026-12-01T08:00:00Z", glosor: [g("le chat", "katten")] },
      2: { id: "2", tillagd: "2026-12-15T08:00:00Z", glosor: [g("le chat", "katten"), g("le chien", "hunden")] },
    },
  });
  assert.equal(d.version, 3);
  assert.equal(d.listor[1].glosor[0].id, "1#fr|le chat|katten");
  assert.ok(d.ord["1#fr|le chat|katten"]); // övat i lista 1
  assert.equal(d.ord["2#fr|le chat|katten"], undefined); // övat före lista 2 lades till: nytt ord där
  assert.ok(d.ord["2#fr|le chien|hunden"]);
  assert.equal(d.ord["fr|le chat|katten"], undefined);
  assert.deepEqual(migrera(d), d); // redan migrerad
});
