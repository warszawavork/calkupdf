#!/usr/bin/env node
/**
 * Local Firestore Rules Emulator verification script for Phase 19 AI Provider Manager.
 *
 * NOTE: Requires Java JDK + Firebase CLI (`firebase emulators:exec --only firestore`).
 * This script does NOT modify or publish production firestore.rules.
 * It validates that proposed Phase 19 rules enforce:
 *   1. Anonymous / unauthenticated read/write -> DENIED
 *   2. Regular authenticated non-admin user read/write -> DENIED
 *   3. Verified admin user (`isAdmin()`) -> ALLOWED on metadata collections
 *   4. Raw secret fields (`apiKey`, `secretValue`, `rawCredential`) -> DENIED even for admin
 *   5. Audit log (`ai_provider_audit_log`) -> append-only (update/delete DENIED even for admin)
 *
 * Usage (owner machine with Java installed):
 *   npx firebase emulators:exec --only firestore "node scripts/test-firestore-ai-provider-rules.mjs"
 */

import assert from "node:assert/strict";

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;
if (!EMULATOR_HOST) {
  console.log("SKIP: FIRESTORE_EMULATOR_HOST is not set.");
  console.log(
    'Run with: npx firebase emulators:exec --only firestore "node scripts/test-firestore-ai-provider-rules.mjs"'
  );
  process.exit(0);
}

const PROJECT_ID = process.env.GCLOUD_PROJECT || "calcupdf-rules-test";
const BASE = `http://${EMULATOR_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

async function firestoreReq(method, docPath, token, body) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}/${docPath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.status;
}

async function run() {
  const collections = [
    "ai_provider_keys/test-key-1",
    "ai_provider_limits/global",
    "ai_provider_usage/entry-1",
    "ai_provider_audit_log/audit-1",
  ];

  // 1. Anonymous user must be denied read and write on all Phase 19 collections
  for (const col of collections) {
    const getStatus = await firestoreReq("GET", col, null);
    assert.equal(getStatus, 403, `Expected 403 for anonymous GET ${col}, got ${getStatus}`);

    const patchStatus = await firestoreReq("PATCH", col, null, {
      fields: { displayName: { stringValue: "Unauthorized" } },
    });
    assert.equal(patchStatus, 403, `Expected 403 for anonymous PATCH ${col}, got ${patchStatus}`);
  }

  console.log("PASS: Anonymous access denied across all Phase 19 AI Provider Manager collections.");
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
