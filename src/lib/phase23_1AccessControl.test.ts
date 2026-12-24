import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  AccessControlStore,
  canAccessAdminPanel,
  canAssignRole,
  hasPermission,
  isAdminRole,
  maskEmailForAudit,
  normalizeEmailAddress,
} from "./accessControl";
import {
  type FirebaseJwk,
  parseAdminAllowlist,
  requireRoleAuth,
  resetAdminAuthCacheForTest,
  resolveServerPrincipal,
} from "./adminAuth";
import {
  handleAccessInvitesDelete,
  handleAccessInvitesGet,
  handleAccessInvitesPatch,
  handleAccessInvitesPost,
  handleAccessMeGet,
  handleAccessMethodNotAllowed,
} from "./accessApiHandlers";

const PROJECT_ID = "calcupdf-p231-test";
const BASE_URL = "https://calcupdf.com";
const NOW_MS = 1_760_000_000_000;
const NOW_SEC = Math.floor(NOW_MS / 1000);

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function generateKeypair(kid = "p231-kid-1"): Promise<{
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
  kid = "p231-kid-1"
): Promise<string> {
  const h = toBase64Url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT", kid })));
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
    sub: "uid-owner-001",
    email: "owner@example.test",
    email_verified: true,
    iat: NOW_SEC - 60,
    auth_time: NOW_SEC - 60,
    exp: NOW_SEC + 3600,
    ...overrides,
  };
}

function baseEnv(overrides?: Record<string, string | undefined>): Record<string, string | undefined> {
  return {
    NODE_ENV: "production",
    NEXT_PUBLIC_SITE_URL: BASE_URL,
    FIREBASE_PROJECT_ID: PROJECT_ID,
    OWNER_ADMIN_UIDS: "uid-owner-001",
    OWNER_ADMIN_EMAILS: "owner@example.test",
    ADMIN_UIDS: "uid-admin-002",
    ADMIN_EMAILS: "admin@example.test",
    ...overrides,
  };
}

function reqWithToken(
  url: string,
  token: string | null,
  init?: RequestInit & { origin?: string }
): Request {
  const headers = new Headers(init?.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init?.origin) headers.set("Origin", init.origin);
  return new Request(url, { ...init, headers });
}

test("Phase 23.1 [1-8]: email normalization, alias isolation, and Firebase token identity checks", async () => {
  resetAdminAuthCacheForTest();
  const { privateKey, publicJwk } = await generateKeypair();
  const env = baseEnv();
  const store = new AccessControlStore();

  // Strict email normalization (case/trim only, preserves dots & +tag)
  assert.equal(normalizeEmailAddress("  Alice.Smith+Ops@Example.TEST "), "alice.smith+ops@example.test");
  assert.notEqual(
    normalizeEmailAddress("alice.smith@example.test"),
    normalizeEmailAddress("alicesmith@example.test")
  );
  assert.notEqual(
    normalizeEmailAddress("alice@example.test"),
    normalizeEmailAddress("alice+admin@example.test")
  );
  assert.equal(normalizeEmailAddress("not-an-email"), null);
  assert.equal(normalizeEmailAddress(""), null);
  assert.equal(normalizeEmailAddress(null), null);
  assert.equal(maskEmailForAudit("owner@example.test"), "ow***@example.test");

  // Case 1: missing token -> 401 MISSING_TOKEN
  const rMissing = await resolveServerPrincipal(reqWithToken(`${BASE_URL}/api/admin/access/me`, null), {
    env,
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
    accessStore: store,
  });
  assert.equal(rMissing.ok, false);
  if (!rMissing.ok) {
    assert.equal(rMissing.status, 401);
    assert.equal(rMissing.code, "MISSING_TOKEN");
  }

  // Case 2: invalid token -> 401 INVALID_TOKEN
  const rInvalid = await resolveServerPrincipal(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, "bad.jwt.value"),
    { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore: store }
  );
  assert.equal(rInvalid.ok, false);
  if (!rInvalid.ok) {
    assert.equal(rInvalid.status, 401);
    assert.equal(rInvalid.code, "INVALID_TOKEN");
  }

  // Case 3: expired token (beyond 60s clock-skew leeway) -> 401 TOKEN_EXPIRED
  const expiredJwt = await signJwt(privateKey, makeClaims({ exp: NOW_SEC - 120 }));
  const rExpired = await resolveServerPrincipal(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, expiredJwt),
    { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore: store }
  );
  assert.equal(rExpired.ok, false);
  if (!rExpired.ok) {
    assert.equal(rExpired.status, 401);
    assert.equal(rExpired.code, "TOKEN_EXPIRED");
    assert.equal(rExpired.tokenState, "expired");
  }

  // Case 4: valid verified OWNER_ADMIN token -> 200
  const ownerJwt = await signJwt(privateKey, makeClaims({ email: "  OWNER@Example.TEST " }));
  const rOwner = await resolveServerPrincipal(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, ownerJwt),
    { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore: store }
  );
  assert.equal(rOwner.ok, true);
  if (rOwner.ok) {
    assert.equal(rOwner.principal.role, "OWNER_ADMIN");
    assert.equal(rOwner.principal.email, "owner@example.test");
    assert.equal(rOwner.principal.isAdmin, true);
  }

  // Case 5: unverified email blocked -> 403 EMAIL_NOT_VERIFIED
  const unverifiedJwt = await signJwt(privateKey, makeClaims({ email_verified: false }));
  const rUnverified = await resolveServerPrincipal(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, unverifiedJwt),
    { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore: store }
  );
  assert.equal(rUnverified.ok, false);
  if (!rUnverified.ok) {
    assert.equal(rUnverified.status, 403);
    assert.equal(rUnverified.code, "EMAIL_NOT_VERIFIED");
  }

  // Case 6: wrong Firebase project audience/issuer rejected -> 401
  const wrongProjJwt = await signJwt(
    privateKey,
    makeClaims({ aud: "other-project", iss: "https://securetoken.google.com/other-project" })
  );
  const rWrongProj = await resolveServerPrincipal(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, wrongProjJwt),
    { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore: store }
  );
  assert.equal(rWrongProj.ok, false);
  if (!rWrongProj.ok) {
    assert.equal(rWrongProj.status, 401);
    assert.equal(rWrongProj.code, "INVALID_TOKEN");
  }

  // Case 7: dot / +tag alias does NOT match invited email
  const invRes = store.createInvite({
    actorUid: "uid-owner-001",
    actorRole: "OWNER_ADMIN",
    email: "alice.smith@example.test",
    role: "AI_MANAGER",
    reason: "Operator AI zespolu",
    nowMs: NOW_MS,
  });
  assert.equal(invRes.ok, true);

  const aliasDotJwt = await signJwt(
    privateKey,
    makeClaims({ sub: "uid-dot-01", email: "alicesmith@example.test" })
  );
  const rDot = await resolveServerPrincipal(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, aliasDotJwt),
    { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore: store }
  );
  assert.equal(rDot.ok, true);
  if (rDot.ok) assert.equal(rDot.principal.role, "USER");

  const aliasPlusJwt = await signJwt(
    privateKey,
    makeClaims({ sub: "uid-plus-01", email: "alice.smith+evil@example.test" })
  );
  const rPlus = await resolveServerPrincipal(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, aliasPlusJwt),
    { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore: store }
  );
  assert.equal(rPlus.ok, true);
  if (rPlus.ok) assert.equal(rPlus.principal.role, "USER");

  // Case 8: exact normalized email matches and binds UID
  const exactJwt = await signJwt(
    privateKey,
    makeClaims({ sub: "uid-alice-exact", email: "  Alice.Smith@EXAMPLE.test " })
  );
  const rExact = await resolveServerPrincipal(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, exactJwt),
    { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore: store }
  );
  assert.equal(rExact.ok, true);
  if (rExact.ok) {
    assert.equal(rExact.principal.role, "AI_MANAGER");
    assert.equal(rExact.principal.matchedBy, "invite_bound");
  }
});

test("Phase 23.1 [9-16]: 5-role permission matrix and single-owner env compatibility", () => {
  // Hierarchy & admin panel access
  assert.equal(isAdminRole("OWNER_ADMIN"), true);
  assert.equal(isAdminRole("ADMIN"), true);
  assert.equal(isAdminRole("AI_MANAGER"), false);
  assert.equal(isAdminRole("ASSISTANT_USER"), false);
  assert.equal(isAdminRole("USER"), false);

  assert.equal(canAccessAdminPanel("OWNER_ADMIN"), true);
  assert.equal(canAccessAdminPanel("ADMIN"), true);
  assert.equal(canAccessAdminPanel("AI_MANAGER"), true);
  assert.equal(canAccessAdminPanel("ASSISTANT_USER"), false);
  assert.equal(canAccessAdminPanel("USER"), false);

  // Fine-grained permissions
  assert.equal(hasPermission("OWNER_ADMIN", "manage_owners"), true);
  assert.equal(hasPermission("ADMIN", "manage_owners"), false);
  assert.equal(hasPermission("ADMIN", "manage_invites"), true);
  assert.equal(hasPermission("AI_MANAGER", "provider_manager"), true);
  assert.equal(hasPermission("AI_MANAGER", "manage_invites"), false);
  assert.equal(hasPermission("ASSISTANT_USER", "assistant_studio"), true);
  assert.equal(hasPermission("ASSISTANT_USER", "admin_panel"), false);
  assert.equal(hasPermission("USER", "assistant_studio"), false);

  // Role assignment constraints
  assert.equal(canAssignRole("OWNER_ADMIN", "OWNER_ADMIN"), true);
  assert.equal(canAssignRole("ADMIN", "OWNER_ADMIN"), false);
  assert.equal(canAssignRole("ADMIN", "ADMIN"), false);
  assert.equal(canAssignRole("ADMIN", "AI_MANAGER"), true);
  assert.equal(canAssignRole("AI_MANAGER", "ASSISTANT_USER"), false);

  // Legacy single-owner allowlist parsing compatibility
  const allow = parseAdminAllowlist({
    FIREBASE_PROJECT_ID: PROJECT_ID,
    ADMIN_EMAILS: "  SingleOwner@Example.TEST , second@example.test ",
    ADMIN_UIDS: "uid-admin-a, uid-admin-b",
  });
  assert.equal(allow.configured, true);
  assert.equal(allow.emails.has("singleowner@example.test"), true);
  assert.equal(allow.uids.has("uid-admin-a"), true);
  assert.equal(allow.ownerUids.size, 0);
});

test("Phase 23.1 [17-25]: invitation lifecycle, unverified gating, self-escalation & last-owner protection", () => {
  const store = new AccessControlStore();
  store.ensureEnvOwnerUid("uid-owner-1", "owner1@example.test");

  // Default role is least privilege ASSISTANT_USER
  const c1 = store.createInvite({
    actorUid: "uid-owner-1",
    actorRole: "OWNER_ADMIN",
    email: "member@example.test",
    reason: "Nowy uzytkownik asystenta",
    nowMs: NOW_MS,
  });
  assert.equal(c1.ok, true);
  if (c1.ok) {
    assert.equal(c1.invite.role, "ASSISTANT_USER");
    assert.equal(c1.invite.status, "pending");
  }

  // Duplicate invite rejected (409)
  const dup = store.createInvite({
    actorUid: "uid-owner-1",
    actorRole: "OWNER_ADMIN",
    email: "MEMBER@example.test",
    reason: "Duplikat",
    nowMs: NOW_MS,
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.status, 409);

  // Invalid email / short reason / past expiry rejected (400)
  assert.equal(
    store.createInvite({
      actorUid: "uid-owner-1",
      actorRole: "OWNER_ADMIN",
      email: "bad",
      reason: "Test",
      nowMs: NOW_MS,
    }).ok,
    false
  );
  assert.equal(
    store.createInvite({
      actorUid: "uid-owner-1",
      actorRole: "OWNER_ADMIN",
      email: "valid@example.test",
      reason: "ab",
      nowMs: NOW_MS,
    }).ok,
    false
  );
  assert.equal(
    store.createInvite({
      actorUid: "uid-owner-1",
      actorRole: "OWNER_ADMIN",
      email: "past@example.test",
      reason: "Wygasla data",
      expiresAt: new Date(NOW_MS - 1000).toISOString(),
      nowMs: NOW_MS,
    }).ok,
    false
  );

  // Unverified user stays blocked and transitions invite to awaiting_email_verification
  const unv = store.reconcileIdentity({
    uid: "uid-member-1",
    email: "member@example.test",
    emailVerified: false,
    nowMs: NOW_MS,
  });
  assert.equal(unv.status, "unverified_invite");
  assert.equal(unv.role, "USER");
  assert.equal(unv.inviteStatus, "awaiting_email_verification");

  // Once email is verified, invite binds permanently to Firebase UID
  const act = store.reconcileIdentity({
    uid: "uid-member-1",
    email: "member@example.test",
    emailVerified: true,
    nowMs: NOW_MS,
  });
  assert.equal(act.status, "active");
  assert.equal(act.role, "ASSISTANT_USER");
  assert.equal(act.matchedBy, "invite_bound");

  // Expiring invite before verification blocks activation
  const expInv = store.createInvite({
    actorUid: "uid-owner-1",
    actorRole: "OWNER_ADMIN",
    email: "temp@example.test",
    role: "AI_MANAGER",
    reason: "Tymczasowy dostep",
    expiresAt: new Date(NOW_MS + 60_000).toISOString(),
    nowMs: NOW_MS,
  });
  assert.equal(expInv.ok, true);
  const afterExp = store.reconcileIdentity({
    uid: "uid-temp-1",
    email: "temp@example.test",
    emailVerified: true,
    nowMs: NOW_MS + 120_000,
  });
  assert.equal(afterExp.status, "expired");
  assert.equal(afterExp.role, "USER");

  // Self-escalation blocked
  const selfEsc = store.updateRoleOrStatus({
    actorUid: "uid-member-1",
    actorRole: "ASSISTANT_USER",
    targetUid: "uid-member-1",
    nextRole: "OWNER_ADMIN",
    reason: "Proba eskalacji",
  });
  assert.equal(selfEsc.ok, false);
  if (!selfEsc.ok) assert.equal(selfEsc.code, "SELF_ESCALATION_FORBIDDEN");

  // Unauthorized ADMIN trying to assign ADMIN or OWNER_ADMIN is blocked
  const adminGrantOwner = store.createInvite({
    actorUid: "uid-admin-1",
    actorRole: "ADMIN",
    email: "nope@example.test",
    role: "OWNER_ADMIN",
    reason: "Nieuprawniona rola",
    nowMs: NOW_MS,
  });
  assert.equal(adminGrantOwner.ok, false);
  if (!adminGrantOwner.ok) assert.equal(adminGrantOwner.status, 403);

  // Last active OWNER_ADMIN protection
  const demoteLast = store.updateRoleOrStatus({
    actorUid: "uid-owner-1",
    actorRole: "OWNER_ADMIN",
    targetUid: "uid-owner-1",
    nextRole: "ADMIN",
    reason: "Proba degradacji jedynego wlasciciela",
  });
  assert.equal(demoteLast.ok, false);
  if (!demoteLast.ok) {
    assert.equal(demoteLast.status, 409);
    assert.equal(demoteLast.code, "LAST_OWNER_PROTECTED");
  }

  // With second owner registered, demoting one owner succeeds
  store.ensureEnvOwnerUid("uid-owner-2", "owner2@example.test");
  const demoteOne = store.updateRoleOrStatus({
    actorUid: "uid-owner-2",
    actorRole: "OWNER_ADMIN",
    targetUid: "uid-owner-1",
    nextRole: "ADMIN",
    reason: "Przekazanie roli wlasciciela",
  });
  assert.equal(demoteOne.ok, true);

  // Audit log masks email addresses (zero raw emails in audit)
  const audit = store.listAudit(50);
  assert.ok(audit.length >= 4);
  for (const row of audit) {
    if (row.targetEmailMasked) {
      assert.equal(row.targetEmailMasked.includes("***@"), true);
    }
  }
});

test("Phase 23.1 [26-35]: API routes authorization matrix, 503 diagnostics, CSRF, 405, spoof defense, and live suspension", async () => {
  resetAdminAuthCacheForTest();
  const { privateKey, publicJwk } = await generateKeypair();
  const store = new AccessControlStore();
  const env = baseEnv();
  const deps = { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore: store };

  const ownerJwt = await signJwt(privateKey, makeClaims({ sub: "uid-owner-001", email: "owner@example.test" }));
  const adminJwt = await signJwt(privateKey, makeClaims({ sub: "uid-admin-002", email: "admin@example.test" }));
  const aiMgrJwt = await signJwt(privateKey, makeClaims({ sub: "uid-mgr-003", email: "mgr@example.test" }));
  const plainJwt = await signJwt(privateKey, makeClaims({ sub: "uid-user-004", email: "plain@example.test" }));

  // Missing allowlist config returns 503 ADMIN_CONFIG_MISSING with zero secret leaks
  const missingEnvRes = await handleAccessMeGet(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, plainJwt),
    {
      env: { NODE_ENV: "production", FIREBASE_PROJECT_ID: PROJECT_ID },
      nowMs: NOW_MS,
      jwksOverride: [publicJwk],
      accessStore: new AccessControlStore(),
    }
  );
  assert.equal(missingEnvRes.status, 503);
  assert.equal(missingEnvRes.headers.get("X-Robots-Tag"), "noindex, nofollow");
  assert.match(missingEnvRes.headers.get("Cache-Control") || "", /no-store/);
  const missingBody = (await missingEnvRes.json()) as {
    ok: boolean;
    code: string;
    authDiag: { projectConfigured: boolean; allowlistConfigured: boolean };
  };
  assert.equal(missingBody.ok, false);
  assert.equal(missingBody.code, "ADMIN_CONFIG_MISSING");
  assert.equal(missingBody.authDiag.projectConfigured, true);
  assert.equal(missingBody.authDiag.allowlistConfigured, false);

  // Missing token -> 401 on /me and /invites
  assert.equal(
    (await handleAccessMeGet(reqWithToken(`${BASE_URL}/api/admin/access/me`, null), deps)).status,
    401
  );
  assert.equal(
    (await handleAccessInvitesGet(reqWithToken(`${BASE_URL}/api/admin/access/invites`, null), deps)).status,
    401
  );

  // 405 Method Not Allowed
  const mna = handleAccessMethodNotAllowed("GET");
  assert.equal(mna.status, 405);
  assert.equal(mna.headers.get("Allow"), "GET");

  // Single-owner fallback: ADMIN_EMAILS without OWNER_ADMIN_* grants OWNER_ADMIN
  const singleOwnerJwt = await signJwt(
    privateKey,
    makeClaims({ sub: "uid-solo-1", email: "solo@example.test" })
  );
  const soloMe = await handleAccessMeGet(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, singleOwnerJwt),
    {
      env: {
        NODE_ENV: "production",
        FIREBASE_PROJECT_ID: PROJECT_ID,
        ADMIN_EMAILS: "solo@example.test",
      },
      nowMs: NOW_MS,
      jwksOverride: [publicJwk],
      accessStore: new AccessControlStore(),
    }
  );
  assert.equal(soloMe.status, 200);
  const soloBody = (await soloMe.json()) as { principal: { role: string } };
  assert.equal(soloBody.principal.role, "OWNER_ADMIN");

  // CSRF untrusted Origin rejected with 403
  const csrfRes = await handleAccessInvitesPost(
    reqWithToken(`${BASE_URL}/api/admin/access/invites`, ownerJwt, {
      method: "POST",
      origin: "https://evil.example",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "mgr@example.test", role: "AI_MANAGER", reason: "CSRF test" }),
    }),
    deps
  );
  assert.equal(csrfRes.status, 403);

  // Non-JSON Content-Type rejected with 415
  const ctRes = await handleAccessInvitesPost(
    reqWithToken(`${BASE_URL}/api/admin/access/invites`, ownerJwt, {
      method: "POST",
      origin: BASE_URL,
      headers: { "Content-Type": "text/plain" },
      body: "{}",
    }),
    deps
  );
  assert.equal(ctRes.status, 415);

  // Owner invites AI_MANAGER (201)
  const createRes = await handleAccessInvitesPost(
    reqWithToken(`${BASE_URL}/api/admin/access/invites`, ownerJwt, {
      method: "POST",
      origin: BASE_URL,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "mgr@example.test",
        role: "AI_MANAGER",
        displayName: "Marek AI",
        reason: "Zarzadzanie modelami",
        // Spoofed fields ignored:
        isAdmin: true,
        uid: "uid-owner-001",
      }),
    }),
    deps
  );
  assert.equal(createRes.status, 201);
  const createdJson = (await createRes.json()) as { invite: { inviteId: string; role: string } };
  assert.equal(createdJson.invite.role, "AI_MANAGER");

  // Duplicate invite rejected with 409
  const dupRes = await handleAccessInvitesPost(
    reqWithToken(`${BASE_URL}/api/admin/access/invites`, ownerJwt, {
      method: "POST",
      origin: BASE_URL,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "mgr@example.test", role: "AI_MANAGER", reason: "Duplikat" }),
    }),
    deps
  );
  assert.equal(dupRes.status, 409);

  // AI_MANAGER activates via /me -> 200 with role AI_MANAGER, can access admin panel, NOT manage_invites
  const mgrMe = await handleAccessMeGet(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, aiMgrJwt),
    deps
  );
  assert.equal(mgrMe.status, 200);
  const mgrBody = (await mgrMe.json()) as {
    principal: { role: string; isAdmin: boolean; canAccessAdminPanel: boolean };
  };
  assert.equal(mgrBody.principal.role, "AI_MANAGER");
  assert.equal(mgrBody.principal.isAdmin, false);
  assert.equal(mgrBody.principal.canAccessAdminPanel, true);

  // AI_MANAGER blocked from /api/admin/access/invites (403 INSUFFICIENT_ROLE)
  const mgrInvites = await handleAccessInvitesGet(
    reqWithToken(`${BASE_URL}/api/admin/access/invites`, aiMgrJwt),
    deps
  );
  assert.equal(mgrInvites.status, 403);

  // ADMIN can list invites (200)
  const adminInvites = await handleAccessInvitesGet(
    reqWithToken(`${BASE_URL}/api/admin/access/invites`, adminJwt),
    deps
  );
  assert.equal(adminInvites.status, 200);

  // Plain user attempting to spoof isAdmin/uid in body is denied (403)
  const plainSpoof = await handleAccessInvitesPost(
    reqWithToken(`${BASE_URL}/api/admin/access/invites`, plainJwt, {
      method: "POST",
      origin: BASE_URL,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "attacker@example.test",
        role: "OWNER_ADMIN",
        isAdmin: true,
        uid: "uid-owner-001",
        reason: "Spoof attempt",
      }),
    }),
    deps
  );
  assert.equal(plainSpoof.status, 403);

  // requireRoleAuth check: AI_MANAGER allowed provider_manager, denied manage_invites
  const canProv = await requireRoleAuth(
    reqWithToken(`${BASE_URL}/api/admin/ai-providers`, aiMgrJwt),
    ["provider_manager"],
    deps
  );
  assert.equal(canProv.ok, true);
  const noInv = await requireRoleAuth(
    reqWithToken(`${BASE_URL}/api/admin/access/invites`, aiMgrJwt),
    ["manage_invites"],
    deps
  );
  assert.equal(noInv.ok, false);

  // Live suspension invalidates still-valid token immediately (403 ACCOUNT_SUSPENDED)
  const suspendRes = await handleAccessInvitesPatch(
    reqWithToken(`${BASE_URL}/api/admin/access/invites`, ownerJwt, {
      method: "PATCH",
      origin: BASE_URL,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetUid: "uid-mgr-003",
        nextStatus: "suspended",
        reason: "Tymczasowe zawieszenie konta",
      }),
    }),
    deps
  );
  assert.equal(suspendRes.status, 200);

  const suspendedMe = await handleAccessMeGet(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, aiMgrJwt),
    deps
  );
  assert.equal(suspendedMe.status, 403);
  const suspJson = (await suspendedMe.json()) as { code: string };
  assert.equal(suspJson.code, "ACCOUNT_SUSPENDED");

  // Revoke invite via DELETE -> 403 INVITE_REVOKED for still-valid token
  const delRes = await handleAccessInvitesDelete(
    reqWithToken(
      `${BASE_URL}/api/admin/access/invites?inviteId=${encodeURIComponent(
        createdJson.invite.inviteId
      )}&reason=Zakonczenie%20wspolpracy`,
      ownerJwt,
      { method: "DELETE", origin: BASE_URL }
    ),
    deps
  );
  assert.equal(delRes.status, 200);

  const revokedMe = await handleAccessMeGet(
    reqWithToken(`${BASE_URL}/api/admin/access/me`, aiMgrJwt),
    deps
  );
  assert.equal(revokedMe.status, 403);
  const revJson = (await revokedMe.json()) as { code: string };
  assert.equal(revJson.code, "INVITE_REVOKED");
});

test("Phase 23.1 hygiene: zero long dashes (U+2013/U+2014) and zero @gmail.com literals in new files", () => {
  const files = [
    "src/lib/accessControl.ts",
    "src/lib/accessApiHandlers.ts",
    "src/app/api/admin/access/me/route.ts",
    "src/app/api/admin/access/invites/route.ts",
    "src/components/AdminAccessManagerTab.tsx",
    ".env.example",
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.equal(
      /[\u2013\u2014]/.test(content),
      false,
      `Found prohibited U+2013/U+2014 dash in ${rel}`
    );
    assert.equal(
      /@gmail\.com/i.test(content),
      false,
      `Found prohibited @gmail.com literal in ${rel}`
    );
  }
});
