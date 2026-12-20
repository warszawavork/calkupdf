import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildSalesRegisterCsv,
  computeDeskFinancialSummary,
  getDaysSinceBackup,
  incrementDocNumberForClone,
  parseDeskMeta,
  setDeskBulkStatus,
  setDeskItemStatus,
  shouldShowBackupReminder,
  sortDeskEntries,
  toggleDeskItemPin,
} from "./workspaceDesk";

describe("workspaceDesk helpers", () => {
  it("parses valid desk statuses and strips invalid entries", () => {
    const parsed = parseDeskMeta({
      statuses: {
        a: "sent",
        b: "paid",
        c: "bogus",
        d: "none",
      },
      updatedAt: { a: "2026-12-01T10:00:00.000Z", bad: 123 },
      pinnedIds: ["a", "a", "b"],
      viewMode: "table",
    });
    assert.deepEqual(parsed.statuses, { a: "sent", b: "paid" });
    assert.deepEqual(parsed.updatedAt, { a: "2026-12-01T10:00:00.000Z" });
    assert.deepEqual(parsed.pinnedIds, ["a", "b"]);
    assert.equal(parsed.viewMode, "table");
  });

  it("updates, bulk-updates, pins, and clears item status immutably", () => {
    const s1 = setDeskItemStatus({ statuses: {} }, "offer-1", "sent", "2026-12-10T00:00:00.000Z");
    assert.equal(s1.statuses["offer-1"], "sent");
    const s2 = setDeskItemStatus(s1, "offer-1", "none", "2026-12-11T00:00:00.000Z");
    assert.equal(s2.statuses["offer-1"], undefined);

    const sBulk = setDeskBulkStatus(s2, ["inv-1", "inv-2"], "paid");
    assert.equal(sBulk.statuses["inv-1"], "paid");
    assert.equal(sBulk.statuses["inv-2"], "paid");

    const pinned = toggleDeskItemPin(sBulk, "inv-2");
    assert.deepEqual(pinned.pinnedIds, ["inv-2"]);
    const unpinned = toggleDeskItemPin(pinned, "inv-2");
    assert.deepEqual(unpinned.pinnedIds, []);
  });

  it("computes days since backup and triggers reminder after 30 days", () => {
    const now = Date.parse("2026-12-20T00:00:00.000Z");
    assert.equal(getDaysSinceBackup("2026-11-15T00:00:00.000Z", now), 35);
    assert.equal(shouldShowBackupReminder(2, null, now), false);
    assert.equal(shouldShowBackupReminder(5, null, now), true);
    assert.equal(shouldShowBackupReminder(5, "2026-12-10T00:00:00.000Z", now), false);
    assert.equal(shouldShowBackupReminder(5, "2026-11-01T00:00:00.000Z", now), true);
  });

  it("sorts desk entries with pinned items first, then newest, name, or type", () => {
    const items = [
      { id: "1", title: "Zofia Oferta", badgeText: "OFERTA", orderIndex: 0 },
      { id: "2", title: "Adam Faktura", badgeText: "VAT", orderIndex: 1 },
      { id: "3", title: "Borys CMR", badgeText: "CMR", orderIndex: 2, pinned: true },
    ];
    assert.deepEqual(
      sortDeskEntries(items, "name", "pl").map((x) => x.id),
      ["3", "2", "1"]
    );
    assert.deepEqual(
      sortDeskEntries(items, "newest", "pl").map((x) => x.id),
      ["3", "1", "2"]
    );
  });

  it("computes financial summary and builds accountant CSV register", () => {
    const snapshot = {
      calcupdf_invoice_history_v1: JSON.stringify([
        {
          id: "i1",
          docNumber: "FV/2026/12/001",
          buyerName: "Klient A",
          currency: "zł",
          totalGross: 1230,
          data: { issueDate: "2026-12-15", buyerNip: "5260250995", paymentStatus: "Do zapłaty" },
        },
        {
          id: "i2",
          docNumber: "FV/2026/12/002",
          buyerName: "Klient B",
          currency: "zł",
          totalGross: 2460,
          data: { issueDate: "2026-12-18", buyerNip: "1234563218", paymentStatus: "Zapłacono" },
        },
      ]),
      calcupdf_offer_history_v1: JSON.stringify([
        {
          id: "o1",
          docNumber: "OF/2026/12/001",
          clientName: "Klient C",
          currency: "zł",
          totalGross: 5000,
          data: { issueDate: "2026-12-19" },
        },
      ]),
    };

    const summary = computeDeskFinancialSummary(snapshot, {}, "2026-12");
    assert.equal(summary.totalMonthPln, 8690);
    assert.equal(summary.paidPln, 2460);
    assert.equal(summary.unpaidPln, 1230);

    const csv = buildSalesRegisterCsv(snapshot, { "invoice-i1": "sent" });
    assert.ok(csv.startsWith("\uFEFFData;Numer dokumentu;"));
    assert.ok(csv.includes("FV/2026/12/001"));
    assert.ok(csv.includes("1230,00"));
    assert.ok(csv.includes("OF/2026/12/001"));
  });

  it("increments document numbers cleanly for cloning", () => {
    assert.equal(incrementDocNumberForClone("FV/2026/12/009"), "FV/2026/12/010");
    assert.equal(incrementDocNumberForClone("OF/2026/01"), "OF/2026/02");
  });
});

