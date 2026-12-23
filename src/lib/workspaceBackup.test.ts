import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyCalcupdfBackupEntriesAtomic,
  BACKUP_FORMAT_ID,
  BACKUP_FORMAT_VERSION,
  BACKUP_SCHEMA_ID,
  buildBackupPayload,
  buildBackupPayloadWithIntegrity,
  computeBackupChecksum,
  MAX_BACKUP_BYTES,
  parseAndValidateBackupPayload,
  verifyBackupSha256IfPresent,
} from "./workspaceBackup";

describe("workspaceBackup (P0-04 v3 + v2/v1 compatibility)", () => {
  it("exports ONLY explicitly allowlisted keys in v3 PLAINTEXT format", async () => {
    const source = {
      calcupdf_offer_company_v1: JSON.stringify({ name: "Test Sp. z o.o." }),
      calcupdf_offer_history_v1: JSON.stringify([{ id: "off-1", title: "Oferta 1" }]),
      calcupdf_invoice_history_v1: JSON.stringify([{ id: "inv-1", number: "FV/2026/01" }]),
      calcupdf_contractors_v1: JSON.stringify([{ id: "c-1", name: "Klient A" }]),
      calcupdf_workspace_config_v1: JSON.stringify({ folders: [{ id: "f1" }], notes: [{ id: "n1" }] }),
      calcupdf_lang_v1: "pl",
      // Must NEVER be exported:
      calcupdf_admin_ai_slots_v1: JSON.stringify([{ id: "lisek-gemini", localTestKey: "AIzaFakeSecret" }]),
      calcupdf_unknown_future_secret_v9: '{"token":"nope"}',
      calcupdf_consent_v2: '{"level":"all"}',
      calcupdf_cloud_pending_push_v1: "2026-12-23T10:00:00Z",
      calcupdf_last_private_cfg_admin: "secret-cfg",
      calcupdf_transfer_offer_items_v1: "[]",
      unrelated_key: "secret",
    };

    const payload = await buildBackupPayloadWithIntegrity(source, "2026-12-23T08:00:00Z");

    assert.equal(payload.format, BACKUP_FORMAT_ID);
    assert.equal(payload.version, BACKUP_FORMAT_VERSION);
    assert.equal(payload.schemaVersion, 3);
    assert.equal(payload.schemaId, BACKUP_SCHEMA_ID);
    assert.equal(payload.backupType, "PLAINTEXT");
    assert.equal(typeof payload.integritySha256, "string");
    assert.equal(payload.integritySha256!.length, 64);

    // Allowed user keys preserved
    assert.ok(payload.entries.calcupdf_offer_company_v1);
    assert.ok(payload.entries.calcupdf_offer_history_v1);
    assert.ok(payload.entries.calcupdf_invoice_history_v1);
    assert.ok(payload.entries.calcupdf_contractors_v1);
    assert.ok(payload.entries.calcupdf_workspace_config_v1);
    assert.equal(payload.entries.calcupdf_lang_v1, "pl");

    // Excluded keys strictly absent
    const exportedKeys = Object.keys(payload.entries);
    assert.equal(exportedKeys.includes("calcupdf_admin_ai_slots_v1"), false);
    assert.equal(exportedKeys.includes("calcupdf_unknown_future_secret_v9"), false);
    assert.equal(exportedKeys.includes("calcupdf_consent_v2"), false);
    assert.equal(exportedKeys.includes("calcupdf_cloud_pending_push_v1"), false);
    assert.equal(exportedKeys.includes("calcupdf_last_private_cfg_admin"), false);
    assert.equal(exportedKeys.includes("calcupdf_transfer_offer_items_v1"), false);
    assert.equal(exportedKeys.includes("unrelated_key"), false);

    // Verify SHA-256 digest & round-trip validation
    const raw = JSON.stringify(payload);
    assert.equal(await verifyBackupSha256IfPresent(raw), true);
    const parsed = parseAndValidateBackupPayload(raw);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.count, 6);
    assert.equal(parsed.isLegacyFormat, false);
    assert.equal(parsed.summary?.offersCount, 2); // company + history both include "offer"
    assert.equal(parsed.summary?.invoicesCount, 1);
    assert.equal(parsed.summary?.contractorsCount, 1);

    // Tampered v3 SHA-256 detected
    const tampered = JSON.stringify({
      ...payload,
      entries: { ...payload.entries, calcupdf_lang_v1: "en" },
    });
    assert.equal(await verifyBackupSha256IfPresent(tampered), false);
  });

  it("reads legacy v2 backups with FNV-1a checksum AND strips old admin/localTestKey safely", () => {
    const legacyEntries = {
      calcupdf_offer_history_v1: JSON.stringify([{ id: "old-offer-1", title: "Stara oferta" }]),
      calcupdf_contractors_v1: JSON.stringify([{ id: "old-c1", name: "Klient Legacy" }]),
      calcupdf_admin_ai_slots_v1: JSON.stringify([
        { id: "lisek-gemini", provider: "gemini", localTestKey: "LEGACY_SECRET_DO_NOT_RESTORE" },
      ]),
    };
    const legacyV2 = {
      format: BACKUP_FORMAT_ID,
      version: 2,
      schemaVersion: 2,
      checksum: computeBackupChecksum(legacyEntries),
      exportedAt: "2026-06-01T12:00:00Z",
      entries: legacyEntries,
    };

    const result = parseAndValidateBackupPayload(JSON.stringify(legacyV2));
    assert.equal(result.ok, true);
    assert.equal(result.isLegacyFormat, true);
    assert.equal(result.schemaVersion, 2);
    assert.equal(result.checksumValid, true);
    assert.equal(result.skippedDisallowedKeysCount, 1);
    assert.ok(result.entries.calcupdf_offer_history_v1);
    assert.ok(result.entries.calcupdf_contractors_v1);
    assert.equal("calcupdf_admin_ai_slots_v1" in result.entries, false);
    assert.equal(JSON.stringify(result.entries).includes("LEGACY_SECRET_DO_NOT_RESTORE"), false);

    // Tampered v2 checksum still rejected
    const badV2 = {
      ...legacyV2,
      entries: {
        ...legacyEntries,
        calcupdf_contractors_v1: JSON.stringify([{ id: "hacked" }]),
      },
    };
    const badResult = parseAndValidateBackupPayload(JSON.stringify(badV2));
    assert.equal(badResult.ok, false);
    assert.equal(badResult.checksumValid, false);
  });

  it("rejects invalid JSON, wrong format, oversized files, and unsupported versions", () => {
    assert.equal(parseAndValidateBackupPayload("{bad").ok, false);
    assert.equal(parseAndValidateBackupPayload(JSON.stringify({ foo: 1 })).ok, false);
    assert.equal(parseAndValidateBackupPayload("x".repeat(MAX_BACKUP_BYTES + 10)).ok, false);

    const futureVer = parseAndValidateBackupPayload(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: 99,
        schemaVersion: 99,
        entries: { calcupdf_lang_v1: "pl" },
      })
    );
    assert.equal(futureVer.ok, false);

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
    assert.equal(injected.skippedDisallowedKeysCount, 1);
  });

  it("does not mutate the source object during export", () => {
    const source = {
      calcupdf_offer_company_v1: JSON.stringify({ name: "Firma", apiKey: "SECRET_SHOULD_STRIP" }),
      calcupdf_admin_ai_slots_v1: "[]",
    };
    const before = { ...source };
    const payload = buildBackupPayload(source, "2026-12-23T08:00:00Z");
    assert.deepEqual(source, before);
    assert.equal(payload.entries.calcupdf_offer_company_v1.includes("SECRET_SHOULD_STRIP"), false);
    assert.equal(payload.entries.calcupdf_offer_company_v1.includes("Firma"), true);
  });

  it("performs atomic restore with full rollback on QuotaExceededError and never touches auth/admin keys", () => {
    const store = new Map<string, string>([
      ["calcupdf_lang_v1", "pl"],
      ["calcupdf_contractors_v1", JSON.stringify([{ id: "orig" }])],
      ["calcupdf_admin_ai_slots_v1", "KEEP_ADMIN_UNTOUCHED"],
      ["calcupdf_consent_v2", "KEEP_CONSENT_UNTOUCHED"],
    ]);

    let failOnWrite = true;
    const mockStorage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        if (failOnWrite && k === "calcupdf_offer_history_v1") {
          const err = new Error("quota exceeded");
          err.name = "QuotaExceededError";
          throw err;
        }
        store.set(k, v);
      },
      removeItem: (k) => {
        store.delete(k);
      },
    };

    const incoming = {
      calcupdf_contractors_v1: JSON.stringify([{ id: "new-contractor" }]),
      calcupdf_offer_history_v1: JSON.stringify([{ id: "new-offer" }]),
      calcupdf_admin_ai_slots_v1: "SHOULD_NEVER_OVERWRITE",
      calcupdf_consent_v2: "SHOULD_NEVER_OVERWRITE",
    };

    const failed = applyCalcupdfBackupEntriesAtomic(incoming, mockStorage, "merge");
    assert.equal(failed.ok, false);
    assert.equal(failed.quotaExceeded, true);
    assert.equal(failed.rolledBack, true);
    // Exact rollback restored!
    assert.equal(store.get("calcupdf_contractors_v1"), JSON.stringify([{ id: "orig" }]));
    assert.equal(store.has("calcupdf_offer_history_v1"), false);
    assert.equal(store.get("calcupdf_admin_ai_slots_v1"), "KEEP_ADMIN_UNTOUCHED");
    assert.equal(store.get("calcupdf_consent_v2"), "KEEP_CONSENT_UNTOUCHED");

    // Now succeed cleanly
    failOnWrite = false;
    const ok = applyCalcupdfBackupEntriesAtomic(incoming, mockStorage, "merge");
    assert.equal(ok.ok, true);
    assert.equal(ok.writtenCount, 2);
    assert.equal(ok.skippedDisallowedCount, 2);
    assert.equal(store.get("calcupdf_contractors_v1"), JSON.stringify([{ id: "new-contractor" }]));
    assert.equal(store.get("calcupdf_admin_ai_slots_v1"), "KEEP_ADMIN_UNTOUCHED");
    assert.equal(store.get("calcupdf_consent_v2"), "KEEP_CONSENT_UNTOUCHED");
  });
});
