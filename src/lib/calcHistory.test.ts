import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addCalcHistoryEntry,
  compareCalcHistoryEntries,
  deleteCalcHistoryEntry,
  formatCalcHistorySummaryText,
  MAX_CALC_HISTORY_ENTRIES,
  parseCalcHistory,
} from "./calcHistory";

describe("calcHistory (Local-First Calculation History & Side-by-Side Comparison)", () => {
  it("adds, caps, parses, and deletes calculation entries cleanly", () => {
    assert.deepEqual(parseCalcHistory(null), []);
    assert.deepEqual(parseCalcHistory("not-json"), []);

    let list = addCalcHistoryEntry(
      [],
      {
        calculator: "margin",
        title: "Wariant A",
        primaryLabel: "Marża",
        primaryValue: "25.0%",
        metrics: [
          { key: "profit", labelPl: "Zysk", labelEn: "Profit", value: 250, unit: "PLN", formatted: "250,00 PLN" },
        ],
        inputs: { costNet: 750, sellNet: 1000 },
      },
      1000,
      "id-a"
    );

    list = addCalcHistoryEntry(
      list,
      {
        calculator: "margin",
        title: "Wariant B",
        primaryLabel: "Marża",
        primaryValue: "33.3%",
        metrics: [
          { key: "profit", labelPl: "Zysk", labelEn: "Profit", value: 375, unit: "PLN", formatted: "375,00 PLN" },
        ],
        inputs: { costNet: 750, sellNet: 1125 },
      },
      2000,
      "id-b"
    );

    assert.equal(list.length, 2);
    assert.equal(list[0].id, "id-b");

    const parsed = parseCalcHistory(JSON.stringify(list));
    assert.equal(parsed.length, 2);

    const afterDelete = deleteCalcHistoryEntry(parsed, "id-a");
    assert.equal(afterDelete.length, 1);
    assert.equal(afterDelete[0].id, "id-b");

    // Enforces MAX_CALC_HISTORY_ENTRIES cap
    let capped = parsed;
    for (let i = 0; i < MAX_CALC_HISTORY_ENTRIES + 10; i++) {
      capped = addCalcHistoryEntry(
        capped,
        {
          calculator: "paint",
          title: `Pokój ${i}`,
          primaryLabel: "Litry",
          primaryValue: `${i} L`,
          metrics: [],
          inputs: {},
        },
        3000 + i,
        `cap-${i}`
      );
    }
    assert.equal(capped.length, MAX_CALC_HISTORY_ENTRIES);
  });

  it("compares two saved runs with exact numeric and percentage deltas", () => {
    const [entryB, entryA] = addCalcHistoryEntry(
      addCalcHistoryEntry(
        [],
        {
          calculator: "transport",
          title: "Trasa A (500 km)",
          primaryLabel: "Fracht",
          primaryValue: "3 000 zł",
          metrics: [
            { key: "freight", labelPl: "Fracht netto", labelEn: "Freight", value: 3000, unit: "PLN", formatted: "3 000 zł" },
            { key: "rate", labelPl: "Stawka/km", labelEn: "Rate/km", value: 6, unit: "PLN/km", formatted: "6,00 zł/km" },
          ],
          inputs: { distanceKm: 500 },
        },
        1000,
        "a"
      ),
      {
        calculator: "transport",
        title: "Trasa B (600 km)",
        primaryLabel: "Fracht",
        primaryValue: "3 900 zł",
        metrics: [
          { key: "freight", labelPl: "Fracht netto", labelEn: "Freight", value: 3900, unit: "PLN", formatted: "3 900 zł" },
          { key: "rate", labelPl: "Stawka/km", labelEn: "Rate/km", value: 6.5, unit: "PLN/km", formatted: "6,50 zł/km" },
        ],
        inputs: { distanceKm: 600 },
      },
      2000,
      "b"
    );

    const rows = compareCalcHistoryEntries(entryA, entryB);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].delta, 900);
    assert.equal(rows[0].deltaPercent, 30);
    assert.equal(rows[1].delta, 0.5);

    const summary = formatCalcHistorySummaryText(entryA, "pl");
    assert.match(summary, /Trasa A/);
    assert.match(summary, /Fracht netto: 3 000 zł/);
  });
});
