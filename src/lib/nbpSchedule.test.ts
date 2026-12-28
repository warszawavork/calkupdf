import test from "node:test";
import assert from "node:assert/strict";
import { getMsUntilNextWarsaw9Am, getWarsawDaily9AmSlotKey } from "./nbpSchedule";

test("nbpSchedule rolls over daily slot key at 09:00 Europe/Warsaw", () => {
  // 2026-12-28 07:30 UTC = 08:30 CET (Warsaw) -> still previous day's 09:00 slot
  const before9 = new Date("2026-12-28T07:30:00Z");
  assert.equal(getWarsawDaily9AmSlotKey(before9), "2026-12-27@09:00");
  const msBefore = getMsUntilNextWarsaw9Am(before9);
  assert.ok(msBefore >= 29 * 60_000 && msBefore <= 31 * 60_000);

  // 2026-12-28 08:05 UTC = 09:05 CET (Warsaw) -> today's 09:00 slot
  const after9 = new Date("2026-12-28T08:05:00Z");
  assert.equal(getWarsawDaily9AmSlotKey(after9), "2026-12-28@09:00");
  const msAfter = getMsUntilNextWarsaw9Am(after9);
  assert.ok(msAfter > 23 * 3600_000 && msAfter <= 24 * 3600_000);
});
