import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { AccessControlStore } from "./accessControl";
import {
  type FirebaseJwk,
  parseAdminAllowlist,
  requireAdminAuth,
  resetAdminAuthCacheForTest,
  resolveServerPrincipal,
} from "./adminAuth";
import { requireSignedInFirebaseUser } from "./assistantAuth";
import { formatFirebaseAuthError } from "./firebase";

const PROJECT_ID = "calcupdf-mp1-test";
const NOW_MS = 1_760_000_000_000;
const NOW_SEC = Math.floor(NOW_MS / 1000);

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function generateKeypair(kid = "mp1-kid-1"): Promise<{
  privateKey: CryptoKey;
  publicJwk: FirebaseJwk;
}> {
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"]
  );
  const exported = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    privateKey: pair.privateKey,
    publicJwk: { ...exported, kid, kty: "RSA", alg: "RS256", use: "sig" },
  };
}

async function signJwt(
  privateKey: CryptoKey,
  payload: Record<string, unknown>,
  kid = "mp1-kid-1"
): Promise<string> {
  const h = toBase64Url(
    new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT", kid }))
  );
  const p = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(`${h}.${p}`)
  );
  return `${h}.${p}.${toBase64Url(new Uint8Array(sig))}`;
}

function makeClaims(overrides?: Record<string, unknown>): Record<string, unknown> {
  return {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: "uid-owner-mp1",
    email: "owner.single@example.test",
    email_verified: true,
    iat: NOW_SEC - 60,
    auth_time: NOW_SEC - 60,
    exp: NOW_SEC + 3600,
    ...overrides,
  };
}

function reqWithBearer(token: string | null): Request {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return new Request("https://calcupdf.com/api/admin/access/me", { headers });
}

test("parseAdminAllowlist supports OWNER_ADMIN_EMAIL (singular) with strict fail-closed defaults", () => {
  const empty = parseAdminAllowlist({ FIREBASE_PROJECT_ID: PROJECT_ID });
  assert.equal(empty.configured, false);
  assert.equal(empty.ownerEmails.size, 0);
  assert.equal(empty.emails.size, 0);

  const single = parseAdminAllowlist({
    FIREBASE_PROJECT_ID: PROJECT_ID,
    OWNER_ADMIN_EMAIL: "  Owner.Single@Example.TEST ",
  });
  assert.equal(single.configured, true);
  assert.equal(single.ownerEmails.has("owner.single@example.test"), true);
  assert.equal(single.emails.has("owner.single@example.test"), true);

  const combined = parseAdminAllowlist({
    FIREBASE_PROJECT_ID: PROJECT_ID,
    OWNER_ADMIN_EMAIL: "owner1@example.test",
    OWNER_ADMIN_EMAILS: "owner2@example.test, owner1@example.test",
  });
  assert.equal(combined.ownerEmails.size, 2);
  assert.equal(combined.emails.size, 2);
});

test("requireAdminAuth & resolveServerPrincipal recognize OWNER_ADMIN_EMAIL and emit granular diagnostics", async () => {
  resetAdminAuthCacheForTest();
  const { privateKey, publicJwk } = await generateKeypair();

  // 1. Missing token
  const missingRes = await requireAdminAuth(reqWithBearer(null), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID, OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(missingRes.ok, false);
  if (!missingRes.ok) {
    assert.equal(missingRes.status, 401);
    assert.equal(missingRes.code, "MISSING_TOKEN");
  }

  const validToken = await signJwt(privateKey, makeClaims());

  // 2. Missing FIREBASE_PROJECT_ID -> 503 PROJECT_ID_MISSING
  const noProj = await requireAdminAuth(reqWithBearer(validToken), {
    env: { OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(noProj.ok, false);
  if (!noProj.ok) {
    assert.equal(noProj.status, 503);
    assert.equal(noProj.code, "ADMIN_CONFIG_MISSING");
    assert.equal(noProj.detailCode, "PROJECT_ID_MISSING");
  }

  // 3. Missing allowlist -> 503 ALLOWLIST_MISSING
  const noAllow = await requireAdminAuth(reqWithBearer(validToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(noAllow.ok, false);
  if (!noAllow.ok) {
    assert.equal(noAllow.status, 503);
    assert.equal(noAllow.code, "ADMIN_CONFIG_MISSING");
    assert.equal(noAllow.detailCode, "ALLOWLIST_MISSING");
  }

  // 4. Expired token -> 401 TOKEN_EXPIRED (not collapsed into generic INVALID_TOKEN)
  const expiredToken = await signJwt(
    privateKey,
    makeClaims({ iat: NOW_SEC - 7200, auth_time: NOW_SEC - 7200, exp: NOW_SEC - 600 })
  );
  const expiredAdmin = await requireAdminAuth(reqWithBearer(expiredToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID, OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(expiredAdmin.ok, false);
  if (!expiredAdmin.ok) {
    assert.equal(expiredAdmin.status, 401);
    assert.equal(expiredAdmin.code, "TOKEN_EXPIRED");
    assert.equal(expiredAdmin.detailCode, "EXPIRED");
  }

  // 5. Wrong audience -> 401 INVALID_TOKEN
  const badAudToken = await signJwt(privateKey, makeClaims({ aud: "other-project" }));
  const badAud = await requireAdminAuth(reqWithBearer(badAudToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID, OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(badAud.ok, false);
  if (!badAud.ok) {
    assert.equal(badAud.status, 401);
    assert.equal(badAud.code, "INVALID_TOKEN");
    assert.equal(badAud.detailCode, "WRONG_AUDIENCE");
  }

  // 6. Unverified email -> 403 EMAIL_NOT_VERIFIED
  const unverifiedToken = await signJwt(privateKey, makeClaims({ email_verified: false }));
  const unverified = await requireAdminAuth(reqWithBearer(unverifiedToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID, OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(unverified.ok, false);
  if (!unverified.ok) {
    assert.equal(unverified.status, 403);
    assert.equal(unverified.code, "EMAIL_NOT_VERIFIED");
  }

  // 7. Wrong account -> 403 FORBIDDEN
  const strangerToken = await signJwt(
    privateKey,
    makeClaims({ sub: "uid-stranger", email: "stranger@example.test" })
  );
  const stranger = await requireAdminAuth(reqWithBearer(strangerToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID, OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(stranger.ok, false);
  if (!stranger.ok) {
    assert.equal(stranger.status, 403);
    assert.equal(stranger.code, "FORBIDDEN");
  }

  // 8. Verified OWNER_ADMIN_EMAIL -> 200 ok in requireAdminAuth & resolveServerPrincipal
  const okAdmin = await requireAdminAuth(reqWithBearer(validToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID, OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(okAdmin.ok, true);
  if (okAdmin.ok) {
    assert.equal(okAdmin.admin.matchedBy, "email");
    assert.equal(okAdmin.admin.uid, "uid-owner-mp1");
  }

  const store = new AccessControlStore();
  const okPrincipal = await resolveServerPrincipal(reqWithBearer(validToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID, OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
    accessStore: store,
  });
  assert.equal(okPrincipal.ok, true);
  if (okPrincipal.ok) {
    assert.equal(okPrincipal.principal.role, "OWNER_ADMIN");
    assert.equal(okPrincipal.principal.matchedBy, "env_owner_email");
    assert.equal(okPrincipal.principal.isAdmin, true);
  }
});

test("assistantAuth preserves TOKEN_EXPIRED and recognizes OWNER_ADMIN_EMAIL", async () => {
  resetAdminAuthCacheForTest();
  const { privateKey, publicJwk } = await generateKeypair("mp1-kid-2");

  const expiredToken = await signJwt(
    privateKey,
    makeClaims({ iat: NOW_SEC - 7200, auth_time: NOW_SEC - 7200, exp: NOW_SEC - 300 }),
    "mp1-kid-2"
  );
  const expiredRes = await requireSignedInFirebaseUser(reqWithBearer(expiredToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID, OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(expiredRes.ok, false);
  if (!expiredRes.ok) {
    assert.equal(expiredRes.status, 401);
    assert.equal(expiredRes.code, "TOKEN_EXPIRED");
  }

  const validToken = await signJwt(privateKey, makeClaims(), "mp1-kid-2");
  const okRes = await requireSignedInFirebaseUser(reqWithBearer(validToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID, OWNER_ADMIN_EMAIL: "owner.single@example.test" },
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.isAdmin, true);
    assert.equal(okRes.matchedAdminBy, "email");
  }
});

test("Gmail invite lifecycle enforces verification, UID binding, duplicate prevention, revoke & audit", () => {
  const store = new AccessControlStore();
  store.ensureEnvOwnerUid("uid-owner-1", "owner@example.test");

  const created = store.createInvite({
    actorUid: "uid-owner-1",
    actorRole: "OWNER_ADMIN",
    email: "Invited.User@gmail.com",
    role: "AI_MANAGER",
    displayName: "Operator",
    reason: "Wsparcie panelu AI",
    nowMs: NOW_MS,
  });
  assert.equal(created.ok, true);

  // Duplicate rejected
  const dup = store.createInvite({
    actorUid: "uid-owner-1",
    actorRole: "OWNER_ADMIN",
    email: "invited.user@gmail.com",
    role: "ASSISTANT_USER",
    reason: "Duplikat test",
    nowMs: NOW_MS,
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.code, "INVITE_DUPLICATE");

  // Unverified email waits
  const unv = store.reconcileIdentity({
    uid: "uid-op-1",
    email: "invited.user@gmail.com",
    emailVerified: false,
    nowMs: NOW_MS,
  });
  assert.equal(unv.status, "unverified_invite");
  assert.equal(unv.role, "USER");

  // Verified email binds permanently to UID
  const bound = store.reconcileIdentity({
    uid: "uid-op-1",
    email: "invited.user@gmail.com",
    emailVerified: true,
    nowMs: NOW_MS,
  });
  assert.equal(bound.status, "active");
  assert.equal(bound.role, "AI_MANAGER");
  assert.equal(bound.matchedBy, "invite_bound");

  // Revoke blocks access immediately even for valid UID
  if (created.ok) {
    const rev = store.revokeInvite({
      actorUid: "uid-owner-1",
      actorRole: "OWNER_ADMIN",
      inviteId: created.invite.inviteId,
      reason: "Zakonczenie wspolpracy",
    });
    assert.equal(rev.ok, true);
  }
  const afterRevoke = store.reconcileIdentity({
    uid: "uid-op-1",
    email: "invited.user@gmail.com",
    emailVerified: true,
    nowMs: NOW_MS,
  });
  assert.equal(afterRevoke.status, "revoked");
  assert.equal(afterRevoke.role, "USER");

  // Audit entries mask emails
  const audit = store.listAudit(10);
  assert.ok(audit.length >= 3);
  for (const entry of audit) {
    if (entry.targetEmailMasked) {
      assert.equal(entry.targetEmailMasked.includes("***@"), true);
    }
  }
});

test("formatFirebaseAuthError maps popup, domain, network and fallback errors cleanly", () => {
  assert.match(formatFirebaseAuthError({ code: "auth/popup-blocked" }, "pl"), /zablokowala/i);
  assert.match(formatFirebaseAuthError({ code: "auth/popup-closed-by-user" }, "pl"), /anulowane/i);
  assert.match(formatFirebaseAuthError({ code: "auth/unauthorized-domain" }, "pl"), /domena/i);
  assert.match(formatFirebaseAuthError({ code: "auth/network-request-failed" }, "en"), /network/i);
  assert.equal(formatFirebaseAuthError(new Error("Custom error"), "pl"), "Custom error");
});

test("Hygiene: .env.example documents OWNER_ADMIN_EMAIL empty, AdminAiProviderManager avoids fake Connected, and edits avoid en/em dashes", () => {
  const root = process.cwd();
  const envExample = fs.readFileSync(path.join(root, ".env.example"), "utf8");
  assert.match(envExample, /^OWNER_ADMIN_EMAIL=\s*$/m);

  const provUi = fs.readFileSync(
    path.join(root, "src/components/AdminAiProviderManager.tsx"),
    "utf8"
  );
  assert.equal(provUi.includes("hasVerifiedConnection"), true);
  assert.equal(provUi.includes("Configured - Not tested"), true);

  const adminUi = fs.readFileSync(
    path.join(root, "src/components/AdminDashboardClient.tsx"),
    "utf8"
  );
  assert.equal(adminUi.includes("isAdminEmail("), false);
  assert.equal(adminUi.includes("OWNER_ADMIN_EMAIL"), true);
  assert.equal(adminUi.includes("Brak uprawnień administratora po stronie serwera."), false);

  const touched = [
    ".env.example",
    "src/lib/adminAuth.ts",
    "src/lib/assistantAuth.ts",
    "src/lib/firebase.ts",
  ];
  for (const rel of touched) {
    const text = fs.readFileSync(path.join(root, rel), "utf8");
    assert.equal(text.includes("\u2013"), false, `${rel} must not contain en dash`);
    assert.equal(text.includes("\u2014"), false, `${rel} must not contain em dash`);
  }
});
