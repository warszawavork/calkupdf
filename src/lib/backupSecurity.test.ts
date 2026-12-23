import test from "node:test";
import assert from "node:assert/strict";
import {
  BACKUP_ALLOWED_KEYS_SET,
  classifyAndSanitizeBackupEntries,
  isForbiddenVaultKey,
  LEGACY_ADMIN_AI_SLOTS_KEY,
  parseSafeJsonWithGuards,
  runLegacySecretScrubOnStorage,
  scrubLegacyAdminAiSlotsJson,
  scrubSecretFieldsDeep,
} from "./backupSecurity";

test("Explicit allowlist excludes all admin, auth, consent, sync, and unknown keys", () => {
  const forbidden = [
    LEGACY_ADMIN_AI_SLOTS_KEY,
    "calcupdf_cloud_last_sync_at",
    "calcupdf_cloud_last_hash_v1",
    "calcupdf_cloud_pending_push_v1",
    "calcupdf_cloud_client_id_v1",
    "calcupdf_consent_v1",
    "calcupdf_consent_v2",
    "calcupdf_theme_v1",
    "calcupdf_chunk_reload_at",
    "calcupdf_pwa_dismissed_v1",
    "calcupdf_last_backup_at",
    "calcupdf_transfer_offer_items_v1",
    "calcupdf_transfer_invoice_from_offer_v1",
    "calcupdf_transfer_offer_3d_attach_v1",
    "calcupdf_some_future_secret_key",
    "firebase:authUser:fake",
  ];
  for (const k of forbidden) {
    assert.equal(BACKUP_ALLOWED_KEYS_SET.has(k), false, `Key must be excluded: ${k}`);
  }
  assert.equal(isForbiddenVaultKey(LEGACY_ADMIN_AI_SLOTS_KEY), true);
  assert.equal(isForbiddenVaultKey("calcupdf_last_private_cfg_someone@example.com"), true);
  assert.equal(isForbiddenVaultKey("firebase:authUser:abc"), true);
  assert.equal(isForbiddenVaultKey("calcupdf_offer_history_v1"), false);
});

test("Deep secret scrubber removes exact secret fields without breaking legitimate user fields containing 'key'", () => {
  const raw = {
    name: "Kowalski Meble",
    keyword: "kuchnie na wymiar",
    primaryKey: "doc-123",
    key: "field_1",
    sortKey: "date",
    nested: {
      note: "Zachowaj tę notatkę",
      localTestKey: "FAKE_TEST_KEY",
      apiKey: "FAKE_API_KEY",
      api_key: "FAKE_API_KEY_2",
      accessToken: "FAKE_ACCESS_TOKEN",
      refreshToken: "FAKE_REFRESH_TOKEN",
      idToken: "FAKE_ID_TOKEN",
      password: "FAKE_PASSWORD",
      webhookSecret: "FAKE_SECRET",
      telegramBotToken: "FAKE_TG_TOKEN",
      isAdmin: true,
    },
  };

  const result = scrubSecretFieldsDeep(raw);
  assert.equal(result.removedSecretsCount, 10);
  // Legitimate user fields preserved untouched!
  assert.equal(result.value.name, "Kowalski Meble");
  assert.equal(result.value.keyword, "kuchnie na wymiar");
  assert.equal(result.value.primaryKey, "doc-123");
  assert.equal(result.value.key, "field_1");
  assert.equal(result.value.sortKey, "date");
  assert.equal(result.value.nested.note, "Zachowaj tę notatkę");
  // Secrets strictly removed
  assert.equal("localTestKey" in result.value.nested, false);
  assert.equal("apiKey" in result.value.nested, false);
  assert.equal("api_key" in result.value.nested, false);
  assert.equal("accessToken" in result.value.nested, false);
  assert.equal("refreshToken" in result.value.nested, false);
  assert.equal("idToken" in result.value.nested, false);
  assert.equal("password" in result.value.nested, false);
  assert.equal("webhookSecret" in result.value.nested, false);
  assert.equal("telegramBotToken" in result.value.nested, false);
  assert.equal("isAdmin" in result.value.nested, false);
  // Original input not mutated
  assert.equal(raw.nested.localTestKey, "FAKE_TEST_KEY");
});

test("Blocks prototype pollution, excessive JSON depth, and excessive array lengths", () => {
  const protoRes = parseSafeJsonWithGuards('{"__proto__":{"isAdmin":true},"a":1}');
  assert.equal(protoRes.ok, false);
  if (!protoRes.ok) assert.equal(protoRes.code, "PROTOTYPE_POLLUTION");

  const ctorRes = parseSafeJsonWithGuards('{"constructor":{"prototype":{"x":1}}}');
  assert.equal(ctorRes.ok, false);

  const deepJson = `${'{"a":'.repeat(30)}1${"}".repeat(30)}`;
  const deepRes = parseSafeJsonWithGuards(deepJson);
  assert.equal(deepRes.ok, false);
  if (!deepRes.ok) assert.equal(deepRes.code, "MAX_DEPTH_EXCEEDED");

  const hugeArr = JSON.stringify(Array.from({ length: 5005 }, (_, i) => i));
  const arrRes = parseSafeJsonWithGuards(hugeArr);
  assert.equal(arrRes.ok, false);
  if (!arrRes.ok) assert.equal(arrRes.code, "MAX_RECORDS_EXCEEDED");
});

test("classifyAndSanitizeBackupEntries validates value types and strips invalid/disallowed records", () => {
  const res = classifyAndSanitizeBackupEntries({
    calcupdf_lang_v1: "en",
    calcupdf_desk_large_icons_v1: "invalid-bool",
    calcupdf_offer_history_v1: '{"not":"an-array"}',
    calcupdf_contractors_v1: JSON.stringify([{ id: "c1", name: "ABC", apiKey: "DROP_ME" }]),
    calcupdf_admin_ai_slots_v1: "[]",
    calcupdf_unknown: "nope",
  });
  assert.equal(res.rejectedReason, undefined);
  assert.equal(res.entries.calcupdf_lang_v1, "en");
  assert.equal("calcupdf_desk_large_icons_v1" in res.entries, false);
  assert.equal("calcupdf_offer_history_v1" in res.entries, false);
  assert.equal(res.entries.calcupdf_contractors_v1.includes("DROP_ME"), false);
  assert.equal(res.entries.calcupdf_contractors_v1.includes("ABC"), true);
  assert.equal(res.skippedDisallowedKeysCount, 2);
  assert.equal(res.skippedInvalidEntriesCount, 2);
  assert.equal(res.removedSecretsCount, 1);
});

test("Idempotent legacy localTestKey scrub preserves non-secret metadata and all user documents", () => {
  const store = new Map<string, string>([
    [
      LEGACY_ADMIN_AI_SLOTS_KEY,
      JSON.stringify([
        {
          id: "lisek-gemini",
          department: "lisek",
          label: "Bot Lisek AI — Główny",
          provider: "gemini",
          envVarName: "GEMINI_API_KEY",
          model: "gemini-2.5-flash",
          localTestKey: "AIzaSUPER_OLD_SECRET_12345",
          baseUrl: "https://evil.example.com",
          builtIn: true,
        },
        {
          id: "custom-old",
          department: "extra",
          label: "Legacy custom",
          provider: "custom",
          localTestKey: "OLD_CUSTOM_SECRET",
        },
      ]),
    ],
    ["calcupdf_invoice_history_v1", JSON.stringify([{ id: "fv-1", number: "FV/1/2026" }])],
    ["calcupdf_offer_history_v1", JSON.stringify([{ id: "of-1", title: "Oferta" }])],
  ]);

  const storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };

  // Run 1: scrubs secrets & disallowed custom slot, preserves gemini metadata & user docs
  const run1 = runLegacySecretScrubOnStorage(storage);
  assert.equal(run1.migrated, true);
  assert.ok(run1.removedFieldsCount >= 2);
  assert.equal(run1.droppedUnsafeSlotsCount, 1);

  const after1 = store.get(LEGACY_ADMIN_AI_SLOTS_KEY)!;
  assert.equal(after1.includes("AIzaSUPER_OLD_SECRET_12345"), false);
  assert.equal(after1.includes("evil.example.com"), false);
  assert.equal(after1.includes("OLD_CUSTOM_SECRET"), false);
  assert.equal(after1.includes("gemini-2.5-flash"), true);

  // User documents untouched!
  assert.equal(store.get("calcupdf_invoice_history_v1"), JSON.stringify([{ id: "fv-1", number: "FV/1/2026" }]));
  assert.equal(store.get("calcupdf_offer_history_v1"), JSON.stringify([{ id: "of-1", title: "Oferta" }]));

  // Run 2 (idempotency check): no further changes
  const run2 = runLegacySecretScrubOnStorage(storage);
  assert.equal(run2.migrated, false);
  assert.equal(run2.removedFieldsCount, 0);
  assert.equal(store.get(LEGACY_ADMIN_AI_SLOTS_KEY), after1);

  // Direct pure helper check on malformed JSON
  const bad = scrubLegacyAdminAiSlotsJson("{not-json");
  assert.equal(bad.changed, true);
  assert.equal(bad.cleanedJson, null);
});
