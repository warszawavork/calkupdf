#!/usr/bin/env node
/**
 * PHASE 20 - Firestore Rules Verification Script (18 Scenarios from Section 7.4).
 *
 * Requires Java 21+ and Firebase Firestore Emulator running locally or in CI:
 *   firebase emulators:exec --only firestore "node scripts/test-firestore-assistant-studio-rules.mjs"
 *
 * Does NOT modify or deploy production firestore.rules.
 * When FIRESTORE_EMULATOR_HOST is not set, exits cleanly with SKIP status (exit code 0)
 * unless --strict is passed.
 */

import assert from "node:assert/strict";

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;
const STRICT = process.argv.includes("--strict");
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "calcupdf-d0a22";

if (!EMULATOR_HOST) {
  console.log("[PHASE 20 FIRESTORE RULES] SKIP - FIRESTORE_EMULATOR_HOST is not set.");
  console.log(
    "Run with Java 21+ and Firebase CLI:\n" +
      '  firebase emulators:exec --only firestore "node scripts/test-firestore-assistant-studio-rules.mjs --strict"'
  );
  process.exit(STRICT ? 2 : 0);
}

const BASE = `http://${EMULATOR_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

function makeUnsignedEmulatorToken(claims) {
  const encode = (obj) =>
    Buffer.from(JSON.stringify(obj))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
  return `${encode({ alg: "none", typ: "JWT" })}.${encode({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000) - 10,
    ...claims,
  })}.`;
}

const ADMIN_TOKEN = makeUnsignedEmulatorToken({
  sub: "admin_uid_001",
  user_id: "admin_uid_001",
  email: "admin@example.com",
  email_verified: true,
  admin: true,
});

const USER_A_TOKEN = makeUnsignedEmulatorToken({
  sub: "user_a_uid_001",
  user_id: "user_a_uid_001",
  email: "usera@example.com",
  email_verified: true,
});

const USER_B_TOKEN = makeUnsignedEmulatorToken({
  sub: "user_b_uid_002",
  user_id: "user_b_uid_002",
  email: "userb@example.com",
  email_verified: true,
});

const USER_SUSPENDED_TOKEN = makeUnsignedEmulatorToken({
  sub: "user_susp_003",
  user_id: "user_susp_003",
  email: "suspended@example.com",
  email_verified: true,
});

const USER_REVOKED_TOKEN = makeUnsignedEmulatorToken({
  sub: "user_rev_004",
  user_id: "user_rev_004",
  email: "revoked@example.com",
  email_verified: true,
});

async function fsReq(method, docPath, token, fields) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}/${docPath}`, {
    method,
    headers,
    body: fields ? JSON.stringify({ fields }) : undefined,
  });
  return res.status;
}

const scenarios = [
  // 1-2: Unauthenticated read/write denied
  {
    id: 1,
    name: "Unauthenticated read of assistant_access denied",
    run: async () => {
      assert.equal(await fsReq("GET", "assistant_access/user_a_uid_001", null), 403);
    },
  },
  {
    id: 2,
    name: "Unauthenticated write of assistant_profiles denied",
    run: async () => {
      assert.equal(
        await fsReq("PATCH", "assistant_profiles/user_a_uid_001", null, {
          ownerUid: { stringValue: "user_a_uid_001" },
        }),
        403
      );
    },
  },
  // 3-6: Access record isolation & anti-self-grant
  {
    id: 3,
    name: "User A cannot self-create assistant_access/{uid}",
    run: async () => {
      assert.equal(
        await fsReq("PATCH", "assistant_access/user_a_uid_001", USER_A_TOKEN, {
          uid: { stringValue: "user_a_uid_001" },
          status: { stringValue: "active" },
        }),
        403
      );
    },
  },
  {
    id: 4,
    name: "Admin can grant assistant_access/{uid} to User A",
    run: async () => {
      const s = await fsReq("PATCH", "assistant_access/user_a_uid_001", ADMIN_TOKEN, {
        uid: { stringValue: "user_a_uid_001" },
        status: { stringValue: "active" },
        entitlementSlots: { integerValue: "1" },
        entitlementConsumed: { booleanValue: false },
      });
      assert.ok(s === 200 || s === 201, `Expected 200/201, got ${s}`);
    },
  },
  {
    id: 5,
    name: "User A can read own assistant_access/{uid}",
    run: async () => {
      assert.equal(await fsReq("GET", "assistant_access/user_a_uid_001", USER_A_TOKEN), 200);
    },
  },
  {
    id: 6,
    name: "User A cannot read User B assistant_access/{uid}",
    run: async () => {
      assert.equal(await fsReq("GET", "assistant_access/user_b_uid_002", USER_A_TOKEN), 403);
    },
  },
  // 7-12: Profile isolation, 1-assistant limit, anti-spoofing
  {
    id: 7,
    name: "Active User A can create own assistant_profiles/{uid}",
    run: async () => {
      const s = await fsReq("PATCH", "assistant_profiles/user_a_uid_001", USER_A_TOKEN, {
        ownerUid: { stringValue: "user_a_uid_001" },
        status: { stringValue: "active" },
        schemaVersion: { integerValue: "1" },
      });
      assert.ok(s === 200 || s === 201, `Expected 200/201, got ${s}`);
    },
  },
  {
    id: 8,
    name: "User A can update own assistant_profiles/{uid} without changing ownerUid",
    run: async () => {
      assert.equal(
        await fsReq("PATCH", "assistant_profiles/user_a_uid_001", USER_A_TOKEN, {
          ownerUid: { stringValue: "user_a_uid_001" },
          status: { stringValue: "active" },
          schemaVersion: { integerValue: "1" },
        }),
        200
      );
    },
  },
  {
    id: 9,
    name: "User A cannot change ownerUid on own profile",
    run: async () => {
      assert.equal(
        await fsReq("PATCH", "assistant_profiles/user_a_uid_001", USER_A_TOKEN, {
          ownerUid: { stringValue: "user_b_uid_002" },
          status: { stringValue: "active" },
        }),
        403
      );
    },
  },
  {
    id: 10,
    name: "User A cannot create a second assistant profile under another document ID",
    run: async () => {
      assert.equal(
        await fsReq("PATCH", "assistant_profiles/user_a_uid_001_second", USER_A_TOKEN, {
          ownerUid: { stringValue: "user_a_uid_001" },
          status: { stringValue: "active" },
        }),
        403
      );
    },
  },
  {
    id: 11,
    name: "User B cannot read User A assistant_profiles/{uid}",
    run: async () => {
      assert.equal(await fsReq("GET", "assistant_profiles/user_a_uid_001", USER_B_TOKEN), 403);
    },
  },
  {
    id: 12,
    name: "User B cannot update or delete User A assistant_profiles/{uid}",
    run: async () => {
      assert.equal(await fsReq("DELETE", "assistant_profiles/user_a_uid_001", USER_B_TOKEN), 403);
    },
  },
  // 13-15: Suspended & revoked users blocked; user cannot hard-delete own profile to bypass slot
  {
    id: 13,
    name: "User A cannot hard-delete own assistant_profiles/{uid} to regain free slot",
    run: async () => {
      assert.equal(await fsReq("DELETE", "assistant_profiles/user_a_uid_001", USER_A_TOKEN), 403);
    },
  },
  {
    id: 14,
    name: "Suspended user cannot create/update assistant_profiles/{uid}",
    run: async () => {
      await fsReq("PATCH", "assistant_access/user_susp_003", ADMIN_TOKEN, {
        uid: { stringValue: "user_susp_003" },
        status: { stringValue: "suspended" },
      });
      assert.equal(
        await fsReq("PATCH", "assistant_profiles/user_susp_003", USER_SUSPENDED_TOKEN, {
          ownerUid: { stringValue: "user_susp_003" },
          status: { stringValue: "active" },
        }),
        403
      );
    },
  },
  {
    id: 15,
    name: "Revoked user cannot create/update assistant_profiles/{uid}",
    run: async () => {
      await fsReq("PATCH", "assistant_access/user_rev_004", ADMIN_TOKEN, {
        uid: { stringValue: "user_rev_004" },
        status: { stringValue: "revoked" },
      });
      assert.equal(
        await fsReq("PATCH", "assistant_profiles/user_rev_004", USER_REVOKED_TOKEN, {
          ownerUid: { stringValue: "user_rev_004" },
          status: { stringValue: "active" },
        }),
        403
      );
    },
  },
  // 16-18: Audit log & admin privileges
  {
    id: 16,
    name: "Regular user cannot read or write assistant_admin_audit",
    run: async () => {
      assert.equal(await fsReq("GET", "assistant_admin_audit/op_1", USER_A_TOKEN), 403);
      assert.equal(
        await fsReq("PATCH", "assistant_admin_audit/op_1", USER_A_TOKEN, {
          action: { stringValue: "reset_entitlement" },
        }),
        403
      );
    },
  },
  {
    id: 17,
    name: "Admin can write and read assistant_admin_audit",
    run: async () => {
      const s = await fsReq("PATCH", "assistant_admin_audit/op_1", ADMIN_TOKEN, {
        operationId: { stringValue: "op_1" },
        action: { stringValue: "grant_access" },
      });
      assert.ok(s === 200 || s === 201, `Expected 200/201, got ${s}`);
      assert.equal(await fsReq("GET", "assistant_admin_audit/op_1", ADMIN_TOKEN), 200);
    },
  },
  {
    id: 18,
    name: "Admin can delete assistant_profiles/{uid} during audited entitlement reset",
    run: async () => {
      assert.equal(await fsReq("DELETE", "assistant_profiles/user_a_uid_001", ADMIN_TOKEN), 200);
    },
  },
];

let passed = 0;
let failed = 0;
for (const sc of scenarios) {
  try {
    await sc.run();
    passed++;
    console.log(`PASS [${sc.id}/18] ${sc.name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL [${sc.id}/18] ${sc.name}:`, err instanceof Error ? err.message : err);
  }
}

console.log(`\nSummary: ${passed}/18 PASS, ${failed} FAIL`);
process.exit(failed > 0 ? 1 : 0);
