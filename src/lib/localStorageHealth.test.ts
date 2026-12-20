import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  formatBytesLabel,
  humanizeStorageKey,
  isQuotaExceededError,
  measureStorageUsage,
  safeSetLocalStorageItem,
  upsertSavedEntry,
} from "./localStorageHealth";

describe("localStorageHealth", () => {
  it("formats byte sizes cleanly for Polish UI", () => {
    assert.equal(formatBytesLabel(0), "0 KB");
    assert.equal(formatBytesLabel(512), "512 B");
    assert.equal(formatBytesLabel(1024 * 12), "12 KB");
    assert.equal(formatBytesLabel(1024 * 1024 * 1.4), "1,4 MB");
  });

  it("measures calcupdf_* keys and computes warning levels", () => {
    const big = "a".repeat(1024 * 1024 * 2); // 4 MB UTF-16
    const report = measureStorageUsage(
      {
        calcupdf_offer_history_v1: big,
        calcupdf_contractors_v1: "[]",
        other_key: "123",
      },
      5 * 1024 * 1024
    );
    assert.equal(report.level, "warn");
    assert.equal(report.heaviestKeys[0]?.key, "calcupdf_offer_history_v1");
    assert.ok(report.calcupdfBytes > 4 * 1024 * 1024);
  });

  it("marks critical when usage reaches 85%", () => {
    const huge = "x".repeat(500);
    const report = measureStorageUsage({ calcupdf_style_v1: huge }, 1100);
    assert.equal(report.level, "critical");
  });

  it("supports overwrite and copy modes in upsertSavedEntry", () => {
    const initial = [
      { id: "1", title: "A" },
      { id: "2", title: "B" },
    ];
    const overwritten = upsertSavedEntry(
      initial,
      { id: "99", title: "B updated" },
      "overwrite",
      "2",
      10
    );
    assert.equal(overwritten.length, 2);
    assert.equal(overwritten[0]?.id, "2");
    assert.equal(overwritten[0]?.title, "B updated");

    const copied = upsertSavedEntry(
      initial,
      { id: "3", title: "B copy" },
      "copy",
      "2",
      10
    );
    assert.equal(copied.length, 3);
    assert.equal(copied[0]?.id, "3");
    assert.equal(copied[2]?.id, "2");
  });

  it("detects QuotaExceededError variants and humanizes keys", () => {
    assert.equal(isQuotaExceededError({ name: "QuotaExceededError" }), true);
    assert.equal(isQuotaExceededError({ code: 22 }), true);
    assert.equal(isQuotaExceededError(new Error("other")), false);
    assert.equal(humanizeStorageKey("calcupdf_offer_history_v1", true), "Zapisane oferty");
  });

  it("handles safeSetLocalStorageItem success and QuotaExceededError gracefully", () => {
    const map = new Map<string, string>();
    const okRes = safeSetLocalStorageItem("calcupdf_test", "abc", {
      setItem: (k, v) => map.set(k, v),
    });
    assert.deepEqual(okRes, { ok: true, quotaExceeded: false });
    assert.equal(map.get("calcupdf_test"), "abc");

    const fullRes = safeSetLocalStorageItem("calcupdf_test", "xyz", {
      setItem: () => {
        throw { name: "QuotaExceededError" };
      },
    });
    assert.deepEqual(fullRes, { ok: false, quotaExceeded: true });
  });
});
