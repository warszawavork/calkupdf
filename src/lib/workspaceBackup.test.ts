import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  BACKUP_FORMAT_ID,
  buildBackupPayload,
  parseAndValidateBackupPayload,
} from "./workspaceBackup";

describe("workspaceBackup", () => {
  it("exports only calcupdf_* keys and validates clean round-trip", () => {
    const payload = buildBackupPayload(
      {
        calcupdf_contractors_v1: "[]",
        calcupdf_lang_v1: "pl",
        unrelated_key: "secret",
        calcupdf_null_key: null,
      },
      "2026-12-20T08:00:00Z"
    );

    assert.equal(payload.format, BACKUP_FORMAT_ID);
    assert.deepEqual(Object.keys(payload.entries), [
      "calcupdf_contractors_v1",
      "calcupdf_lang_v1",
    ]);

    const parsed = parseAndValidateBackupPayload(JSON.stringify(payload));
    assert.equal(parsed.ok, true);
    assert.equal(parsed.count, 2);
  });

  it("rejects invalid JSON, wrong format, and strips non-calcupdf keys on import", () => {
    assert.equal(parseAndValidateBackupPayload("{bad").ok, false);
    assert.equal(parseAndValidateBackupPayload(JSON.stringify({ foo: 1 })).ok, false);

    const injected = parseAndValidateBackupPayload(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: 1,
        entries: {
          calcupdf_lang_v1: "en",
          evil_other_key: "nope",
        },
      })
    );
    assert.equal(injected.ok, true);
    assert.deepEqual(injected.entries, { calcupdf_lang_v1: "en" });
  });

  it("verifies FNV-1a checksum and rejects tampered v2 backup payloads", () => {
    const payload = buildBackupPayload(
      { calcupdf_offers_v1: '[{"id":1}]', calcupdf_contractors_v1: "[]" },
      "2026-12-20T08:00:00Z"
    );
    assert.equal(payload.schemaVersion, 2);
    assert.equal(typeof payload.checksum, "string");

    const ok = parseAndValidateBackupPayload(JSON.stringify(payload));
    assert.equal(ok.ok, true);
    assert.equal(ok.checksumValid, true);
    assert.equal(ok.summary?.offersCount, 1);

    const tampered = {
      ...payload,
      entries: { ...payload.entries, calcupdf_offers_v1: '[{"id":999}]' },
    };
    const bad = parseAndValidateBackupPayload(JSON.stringify(tampered));
    assert.equal(bad.ok, false);
    assert.equal(bad.checksumValid, false);
  });
});
