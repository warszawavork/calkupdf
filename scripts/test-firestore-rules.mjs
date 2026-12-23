#!/usr/bin/env node
/**
 * CalcuPDF.com — P0-03 Firestore Security Rules Emulator Test Suite (17+ Scenarios)
 *
 * Zero-dependency Node 20+ script testing `firestore.rules` directly against a real
 * Firebase Firestore Emulator instance (`firebase emulators:exec`).
 *
 * Prerequisites (local/CI with Java 21+):
 *   1. Java 21+ installed (`java -version`)
 *   2. Firebase CLI installed (`firebase --version`)
 *
 * Run:
 *   firebase emulators:exec --only firestore --project calcupdf-rules-test "node scripts/test-firestore-rules.mjs"
 *
 * Or against an already running Firestore Emulator on 127.0.0.1:8080:
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/test-firestore-rules.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const PROJECT_ID = process.env.GCLOUD_PROJECT || "calcupdf-rules-test";
const BASE_URL = `http://${EMULATOR_HOST}`;
const DOCS_URL = `${BASE_URL}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

const TEST_TALLY_UID = "tally-webhook-tech-uid-001";
const TEST_ADMIN_UID = "admin-uid-001";
const TEST_ADMIN_EMAIL = "warszawa.vork@gmail.com";
const TEST_USER_UID = "regular-user-uid-001";
const TEST_USER_EMAIL = "klient@example.com";
const TEST_OTHER_UID = "other-user-uid-002";
const TEST_OTHER_EMAIL = "inny@example.com";

function base64UrlEncode(obj) {
  return Buffer.from(JSON.stringify(obj))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

/**
 * Generates an unsigned Firebase Emulator Auth JWT recognized by the Firestore Emulator.
 */
function makeEmulatorJwt({ uid, email, emailVerified = true }) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "none", typ: "JWT" };
  const payload = {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    auth_time: now,
    user_id: uid,
    sub: uid,
    iat: now,
    exp: now + 3600,
    email,
    email_verified: emailVerified,
    firebase: {
      identities: { email: [email] },
      sign_in_provider: "password",
    },
  };
  return `${base64UrlEncode(header)}.${base64UrlEncode(payload)}.`;
}

const TOKENS = {
  owner: "owner",
  anonymous: null,
  admin: makeEmulatorJwt({ uid: TEST_ADMIN_UID, email: TEST_ADMIN_EMAIL, emailVerified: true }),
  user: makeEmulatorJwt({ uid: TEST_USER_UID, email: TEST_USER_EMAIL, emailVerified: true }),
  other: makeEmulatorJwt({ uid: TEST_OTHER_UID, email: TEST_OTHER_EMAIL, emailVerified: true }),
  tally: makeEmulatorJwt({
    uid: TEST_TALLY_UID,
    email: "tally-bot@calcupdf.internal",
    emailVerified: false,
  }),
  placeholderSpoof: makeEmulatorJwt({
    uid: "REPLACE_WITH_TALLY_WEBHOOK_UID",
    email: "spoof@example.com",
    emailVerified: true,
  }),
};

async function loadRules(rulesSource) {
  const res = await fetch(`${BASE_URL}/emulator/v1/projects/${PROJECT_ID}:securityRules`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      rules: {
        files: [{ name: "firestore.rules", content: rulesSource }],
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Failed to load Firestore rules (${res.status}): ${await res.text()}`);
  }
}

async function clearFirestore() {
  const res = await fetch(`${BASE_URL}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(`Failed to clear Firestore emulator (${res.status}): ${await res.text()}`);
  }
}

async function fsRequest(method, relPath, token, body) {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${DOCS_URL}/${relPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return res.status;
}

function validTallySubmissionFields(subId = "sub_valid_001", overrides = {}) {
  const base = {
    id: { stringValue: subId },
    eventId: { stringValue: "evt_001" },
    formId: { stringValue: "wL2aB9" },
    formName: { stringValue: "Konfigurator Kuchni" },
    cfgSlug: { stringValue: "kuchnia" },
    company: { stringValue: "Firma Testowa Sp. z o.o." },
    userEmail: { stringValue: "klient@example.com" },
    clientName: { stringValue: "Jan Kowalski" },
    clientPhone: { stringValue: "+48500600700" },
    status: { stringValue: "new" },
    submittedAt: { stringValue: "2026-04-10T10:15:00.000Z" },
    source: { stringValue: "calcupdf-tally-webhook" },
    answers: {
      arrayValue: {
        values: [
          {
            mapValue: {
              fields: {
                key: { stringValue: "q1" },
                label: { stringValue: "Szerokość" },
                value: { stringValue: "300 cm" },
                type: { stringValue: "INPUT_TEXT" },
              },
            },
          },
        ],
      },
    },
    ...overrides,
  };
  return { fields: base };
}

function assertAllowed(status, label) {
  assert.ok(status >= 200 && status < 300, `Expected ALLOW (2xx) for [${label}], got HTTP ${status}`);
}

function assertDenied(status, label) {
  assert.equal(status, 403, `Expected DENY (403) for [${label}], got HTTP ${status}`);
}

async function run() {
  const rulesPath = path.join(process.cwd(), "firestore.rules");
  const rawRules = fs.readFileSync(rulesPath, "utf8");

  let passed = 0;
  const check = async (name, fn) => {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  console.log(`Testing firestore.rules against Emulator at ${BASE_URL} (project: ${PROJECT_ID})...`);

  // Scenario 0: Verify unmodified firestore.rules with placeholder UID is FAIL CLOSED
  await loadRules(rawRules);
  await clearFirestore();
  await check("0. Unreplaced placeholder REPLACE_WITH_TALLY_WEBHOOK_UID fails closed", async () => {
    assertDenied(
      await fsRequest("POST", "tally_submissions?documentId=sub_p0", TOKENS.placeholderSpoof, validTallySubmissionFields("sub_p0")),
      "placeholder spoof create"
    );
    assertDenied(
      await fsRequest("POST", "tally_submissions?documentId=sub_p1", TOKENS.tally, validTallySubmissionFields("sub_p1")),
      "tally create before UID replacement"
    );
  });

  // Load rules with substituted test Tally UID
  const activeRules = rawRules.replace(
    'return "REPLACE_WITH_TALLY_WEBHOOK_UID";',
    `return "${TEST_TALLY_UID}";`
  );
  await loadRules(activeRules);
  await clearFirestore();

  // Seed baseline documents with owner bypass
  assertAllowed(
    await fsRequest("POST", "tally_submissions?documentId=sub_existing", TOKENS.owner, validTallySubmissionFields("sub_existing")),
    "seed tally_submissions"
  );
  assertAllowed(
    await fsRequest("POST", `companies?documentId=${TEST_USER_UID}`, TOKENS.owner, {
      fields: { name: { stringValue: "User Company" } },
    }),
    "seed user company"
  );
  assertAllowed(
    await fsRequest("POST", `companies?documentId=${TEST_OTHER_UID}`, TOKENS.owner, {
      fields: { name: { stringValue: "Other Company" } },
    }),
    "seed other company"
  );
  assertAllowed(
    await fsRequest("POST", `companies?documentId=${TEST_TALLY_UID}`, TOKENS.owner, {
      fields: { name: { stringValue: "Blocked Tech Doc" } },
    }),
    "seed tally uid company doc"
  );
  assertAllowed(
    await fsRequest("POST", "private_configurators?documentId=cfg_vip", TOKENS.owner, {
      fields: {
        title: { stringValue: "VIP Configurator" },
        allowedEmails: { arrayValue: { values: [{ stringValue: TEST_USER_EMAIL }] } },
      },
    }),
    "seed private_configurators"
  );
  assertAllowed(
    await fsRequest("POST", "app_settings?documentId=global", TOKENS.owner, {
      fields: { configuratorsLocked: { booleanValue: true } },
    }),
    "seed app_settings"
  );
  assertAllowed(
    await fsRequest("POST", "admin_audit_log?documentId=log_1", TOKENS.owner, {
      fields: { action: { stringValue: "seed" } },
    }),
    "seed admin_audit_log"
  );

  // 1-3: Anonymous on tally_submissions
  await check("1. Anonymous create on tally_submissions -> DENY", async () => {
    assertDenied(
      await fsRequest("POST", "tally_submissions?documentId=sub_anon", TOKENS.anonymous, validTallySubmissionFields("sub_anon")),
      "anon create"
    );
  });
  await check("2. Anonymous read on tally_submissions -> DENY", async () => {
    assertDenied(await fsRequest("GET", "tally_submissions/sub_existing", TOKENS.anonymous), "anon read");
  });
  await check("3. Anonymous update/delete on tally_submissions -> DENY", async () => {
    assertDenied(
      await fsRequest("PATCH", "tally_submissions/sub_existing?updateMask.fieldPaths=status", TOKENS.anonymous, {
        fields: { status: { stringValue: "quoted" } },
      }),
      "anon update"
    );
    assertDenied(await fsRequest("DELETE", "tally_submissions/sub_existing", TOKENS.anonymous), "anon delete");
  });

  // 4-5: Regular logged-in user on tally_submissions
  await check("4. Regular logged-in user create on tally_submissions -> DENY", async () => {
    assertDenied(
      await fsRequest("POST", "tally_submissions?documentId=sub_user", TOKENS.user, validTallySubmissionFields("sub_user")),
      "user create"
    );
  });
  await check("5. Regular logged-in user read/update/delete on tally_submissions -> DENY", async () => {
    assertDenied(await fsRequest("GET", "tally_submissions/sub_existing", TOKENS.user), "user read");
    assertDenied(
      await fsRequest("PATCH", "tally_submissions/sub_existing?updateMask.fieldPaths=status", TOKENS.user, {
        fields: { status: { stringValue: "quoted" } },
      }),
      "user update"
    );
    assertDenied(await fsRequest("DELETE", "tally_submissions/sub_existing", TOKENS.user), "user delete");
  });

  // 6-8: Dedicated Tally technical account on tally_submissions
  await check("6. Tally technical account create valid 13-field doc -> ALLOW", async () => {
    assertAllowed(
      await fsRequest("POST", "tally_submissions?documentId=sub_tech_ok", TOKENS.tally, validTallySubmissionFields("sub_tech_ok")),
      "tally valid create"
    );
  });
  await check("7. Tally technical account create invalid docs -> DENY", async () => {
    // Extra field
    assertDenied(
      await fsRequest("POST", "tally_submissions?documentId=sub_bad_1", TOKENS.tally, validTallySubmissionFields("sub_bad_1", { extraField: { stringValue: "nope" } })),
      "extra field"
    );
    // Wrong status
    assertDenied(
      await fsRequest("POST", "tally_submissions?documentId=sub_bad_2", TOKENS.tally, validTallySubmissionFields("sub_bad_2", { status: { stringValue: "quoted" } })),
      "wrong status"
    );
    // Wrong source
    assertDenied(
      await fsRequest("POST", "tally_submissions?documentId=sub_bad_3", TOKENS.tally, validTallySubmissionFields("sub_bad_3", { source: { stringValue: "spoof" } })),
      "wrong source"
    );
    // Mismatched id != subId
    assertDenied(
      await fsRequest("POST", "tally_submissions?documentId=sub_bad_4", TOKENS.tally, validTallySubmissionFields("different_id")),
      "mismatched id"
    );
    // >60 answers
    const tooManyAnswers = Array.from({ length: 61 }, (_, i) => ({
      mapValue: { fields: { key: { stringValue: `k${i}` }, label: { stringValue: "L" }, value: { stringValue: "V" }, type: { stringValue: "T" } } },
    }));
    assertDenied(
      await fsRequest("POST", "tally_submissions?documentId=sub_bad_5", TOKENS.tally, validTallySubmissionFields("sub_bad_5", { answers: { arrayValue: { values: tooManyAnswers } } })),
      ">60 answers"
    );
  });
  await check("8. Tally technical account read/update/delete on tally_submissions -> DENY", async () => {
    assertDenied(await fsRequest("GET", "tally_submissions/sub_tech_ok", TOKENS.tally), "tally read");
    assertDenied(
      await fsRequest("PATCH", "tally_submissions/sub_tech_ok?updateMask.fieldPaths=status", TOKENS.tally, {
        fields: { status: { stringValue: "quoted" } },
      }),
      "tally update"
    );
    assertDenied(await fsRequest("DELETE", "tally_submissions/sub_tech_ok", TOKENS.tally), "tally delete");
  });

  // 9: Cross-collection isolation for Tally technical account
  await check("9. Tally technical account DENIED on companies (even own UID), private_configurators, app_settings, admin_audit_log", async () => {
    assertDenied(await fsRequest("GET", `companies/${TEST_USER_UID}`, TOKENS.tally), "tally read user company");
    assertDenied(await fsRequest("GET", `companies/${TEST_TALLY_UID}`, TOKENS.tally), "tally read own uid company");
    assertDenied(
      await fsRequest("PATCH", `companies/${TEST_TALLY_UID}`, TOKENS.tally, { fields: { name: { stringValue: "x" } } }),
      "tally write own uid company"
    );
    assertDenied(await fsRequest("GET", "private_configurators/cfg_vip", TOKENS.tally), "tally read private_configurators");
    assertDenied(await fsRequest("GET", "app_settings/global", TOKENS.tally), "tally read app_settings");
    assertDenied(
      await fsRequest("PATCH", "app_settings/global", TOKENS.tally, { fields: { configuratorsLocked: { booleanValue: false } } }),
      "tally write app_settings"
    );
    assertDenied(await fsRequest("GET", "admin_audit_log/log_1", TOKENS.tally), "tally read admin_audit_log");
  });

  // 10-12: Admin full lifecycle on tally_submissions
  await check("10. Admin read tally_submissions -> ALLOW", async () => {
    assertAllowed(await fsRequest("GET", "tally_submissions/sub_tech_ok", TOKENS.admin), "admin read");
  });
  await check("11. Admin update status on tally_submissions -> ALLOW", async () => {
    assertAllowed(
      await fsRequest("PATCH", "tally_submissions/sub_tech_ok?updateMask.fieldPaths=status", TOKENS.admin, {
        fields: { status: { stringValue: "quoted" } },
      }),
      "admin update status"
    );
  });
  await check("12. Admin delete tally_submissions -> ALLOW", async () => {
    assertAllowed(await fsRequest("DELETE", "tally_submissions/sub_tech_ok", TOKENS.admin), "admin delete");
  });

  // 13-17: Existing collection rules preserved
  await check("13. Regular user read/write own companies/{uid} -> ALLOW", async () => {
    assertAllowed(await fsRequest("GET", `companies/${TEST_USER_UID}`, TOKENS.user), "user read own company");
    assertAllowed(
      await fsRequest("PATCH", `companies/${TEST_USER_UID}`, TOKENS.user, {
        fields: { name: { stringValue: "Updated Company" } },
      }),
      "user update own company"
    );
  });
  await check("14. Regular user read/write other companies/{otherUid} -> DENY", async () => {
    assertDenied(await fsRequest("GET", `companies/${TEST_OTHER_UID}`, TOKENS.user), "user read other company");
    assertDenied(
      await fsRequest("PATCH", `companies/${TEST_OTHER_UID}`, TOKENS.user, {
        fields: { name: { stringValue: "Hacked" } },
      }),
      "user write other company"
    );
  });
  await check("15. Allowed user reads private_configurators -> ALLOW; non-allowed -> DENY", async () => {
    assertAllowed(await fsRequest("GET", "private_configurators/cfg_vip", TOKENS.user), "allowed user read cfg");
    assertDenied(await fsRequest("GET", "private_configurators/cfg_vip", TOKENS.other), "non-allowed user read cfg");
  });
  await check("16. Anonymous & regular user read app_settings -> ALLOW; write -> DENY", async () => {
    assertAllowed(await fsRequest("GET", "app_settings/global", TOKENS.anonymous), "anon read app_settings");
    assertAllowed(await fsRequest("GET", "app_settings/global", TOKENS.user), "user read app_settings");
    assertDenied(
      await fsRequest("PATCH", "app_settings/global", TOKENS.user, { fields: { x: { stringValue: "y" } } }),
      "user write app_settings"
    );
  });
  await check("17. Admin audit log allowed for Admin, denied for regular user & anonymous", async () => {
    assertAllowed(await fsRequest("GET", "admin_audit_log/log_1", TOKENS.admin), "admin read audit log");
    assertDenied(await fsRequest("GET", "admin_audit_log/log_1", TOKENS.user), "user read audit log");
    assertDenied(await fsRequest("GET", "admin_audit_log/log_1", TOKENS.anonymous), "anon read audit log");
  });

  console.log(`\nALL ${passed} FIRESTORE EMULATOR SECURITY RULES CHECKS PASSED.`);
}

run().catch((err) => {
  console.error("Firestore rules test failed:", err);
  process.exit(1);
});
