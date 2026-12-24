import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  parseAdminAllowlist,
  requireAdminAuth,
  resetAdminAuthCacheForTest,
  resolveServerPrincipal,
  type FirebaseJwk,
} from "./adminAuth";
import { AccessControlStore } from "./accessControl";

const PROJECT_ID = "calcupdf-test-23-4";

async function createTestKeyPair() {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"]
  );
  const pubJwk = (await crypto.subtle.exportKey("jwk", keyPair.publicKey)) as JsonWebKey;
  const jwk: FirebaseJwk = {
    ...pubJwk,
    kid: "kid-phase23-4",
    kty: "RSA",
    alg: "RS256",
    use: "sig",
  };
  return { privateKey: keyPair.privateKey, jwk };
}

function toBase64Url(input: Uint8Array | string): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function signFirebaseJwt(
  privateKey: CryptoKey,
  payload: Record<string, unknown>,
  kid = "kid-phase23-4"
): Promise<string> {
  const headerB64 = toBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT", kid }));
  const payloadB64 = toBase64Url(JSON.stringify(payload));
  const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const sig = new Uint8Array(
    await crypto.subtle.sign({ name: "RSASSA-PKCS1-v1_5" }, privateKey, data)
  );
  return `${headerB64}.${payloadB64}.${toBase64Url(sig)}`;
}

function makeAuthRequest(token?: string): Request {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  return new Request("https://calcupdf.com/api/admin/access/me", { headers });
}

test("PHASE 23.4: singular OWNER_ADMIN_EMAIL grants OWNER_ADMIN and fails closed when missing", async () => {
  resetAdminAuthCacheForTest();
  const { privateKey, jwk } = await createTestKeyPair();
  const nowSec = Math.floor(Date.now() / 1000);

  const ownerToken = await signFirebaseJwt(privateKey, {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: "uid-owner-001",
    email: "owner.synthetic@gmail.com",
    email_verified: true,
    iat: nowSec - 10,
    exp: nowSec + 3600,
    auth_time: nowSec - 10,
  });

  // 1. Fail-closed when OWNER_ADMIN_EMAIL / ADMIN_EMAILS / ADMIN_UIDS are all empty
  const emptyAllowlist = parseAdminAllowlist({ FIREBASE_PROJECT_ID: PROJECT_ID });
  assert.equal(emptyAllowlist.configured, false);
  const missingCfgRes = await requireAdminAuth(makeAuthRequest(ownerToken), {
    env: { FIREBASE_PROJECT_ID: PROJECT_ID },
    jwksOverride: [jwk],
  });
  assert.equal(missingCfgRes.ok, false);
  if (!missingCfgRes.ok) {
    assert.equal(missingCfgRes.status, 503);
    assert.equal(missingCfgRes.code, "ADMIN_CONFIG_MISSING");
  }

  // 2. Singular OWNER_ADMIN_EMAIL works for both requireAdminAuth and resolveServerPrincipal
  const env = {
    FIREBASE_PROJECT_ID: PROJECT_ID,
    OWNER_ADMIN_EMAIL: "owner.synthetic@gmail.com",
  };
  const allowlist = parseAdminAllowlist(env);
  assert.equal(allowlist.configured, true);
  assert.equal(allowlist.ownerEmails.has("owner.synthetic@gmail.com"), true);

  const store = new AccessControlStore();
  const principalRes = await resolveServerPrincipal(makeAuthRequest(ownerToken), {
    env,
    jwksOverride: [jwk],
    accessStore: store,
  });
  assert.equal(principalRes.ok, true);
  if (principalRes.ok) {
    assert.equal(principalRes.principal.role, "OWNER_ADMIN");
    assert.equal(principalRes.principal.isAdmin, true);
    assert.equal(principalRes.principal.matchedBy, "env_owner_email");
    assert.equal(principalRes.principal.permissions.includes("system_settings"), true);
    assert.equal(principalRes.principal.permissions.includes("manage_invites"), true);
  }

  // 3. Unverified Google account cannot become OWNER_ADMIN
  const unverifiedToken = await signFirebaseJwt(privateKey, {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: "uid-owner-unverified",
    email: "owner.synthetic@gmail.com",
    email_verified: false,
    iat: nowSec - 10,
    exp: nowSec + 3600,
    auth_time: nowSec - 10,
  });
  const unverifiedRes = await requireAdminAuth(makeAuthRequest(unverifiedToken), {
    env,
    jwksOverride: [jwk],
  });
  assert.equal(unverifiedRes.ok, false);
  if (!unverifiedRes.ok) {
    assert.equal(unverifiedRes.status, 403);
    assert.equal(unverifiedRes.code, "EMAIL_NOT_VERIFIED");
  }
});

test("PHASE 23.4: Gmail invite auto-binds Firebase UID on first login and revokes cleanly", async () => {
  resetAdminAuthCacheForTest();
  const { privateKey, jwk } = await createTestKeyPair();
  const nowSec = Math.floor(Date.now() / 1000);
  const env = {
    FIREBASE_PROJECT_ID: PROJECT_ID,
    OWNER_ADMIN_EMAIL: "owner.synthetic@gmail.com",
  };
  const store = new AccessControlStore();

  // Admin creates Gmail invite without knowing user's Firebase UID
  const inviteRes = store.createInvite({
    email: "botuser.synthetic@gmail.com",
    role: "ASSISTANT_USER",
    actorUid: "uid-owner-001",
    actorRole: "OWNER_ADMIN",
    reason: "Test dostepu Asystenci AI",
  });
  assert.equal(inviteRes.ok, true);
  if (!inviteRes.ok) return;
  assert.equal(inviteRes.invite.status, "pending");
  assert.equal(inviteRes.invite.boundUid, null);

  // User logs in via Google (verified email) -> UID auto-binds
  const userToken = await signFirebaseJwt(privateKey, {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: "uid-botuser-777",
    email: "botuser.synthetic@gmail.com",
    email_verified: true,
    iat: nowSec - 10,
    exp: nowSec + 3600,
    auth_time: nowSec - 10,
  });

  const firstLogin = await resolveServerPrincipal(makeAuthRequest(userToken), {
    env,
    jwksOverride: [jwk],
    accessStore: store,
  });
  assert.equal(firstLogin.ok, true);
  if (firstLogin.ok) {
    assert.equal(firstLogin.principal.role, "ASSISTANT_USER");
    assert.equal(firstLogin.principal.isAdmin, false);
    assert.equal(firstLogin.principal.permissions.includes("assistant_studio"), true);
    assert.equal(firstLogin.principal.permissions.includes("admin_panel"), false);
  }

  // Repeat login does not create duplicate profile
  const secondLogin = await resolveServerPrincipal(makeAuthRequest(userToken), {
    env,
    jwksOverride: [jwk],
    accessStore: store,
  });
  assert.equal(secondLogin.ok, true);
  assert.equal(store.listInvites().filter((i) => i.boundUid === "uid-botuser-777").length, 1);

  // Admin revokes invite -> user loses access immediately
  const revokeRes = store.revokeInvite({
    inviteId: inviteRes.invite.inviteId,
    actorUid: "uid-owner-001",
    actorRole: "OWNER_ADMIN",
    reason: "Cofniecie testowego dostepu",
  });
  assert.equal(revokeRes.ok, true);

  const afterRevoke = await resolveServerPrincipal(makeAuthRequest(userToken), {
    env,
    jwksOverride: [jwk],
    accessStore: store,
  });
  assert.equal(afterRevoke.ok, false);
  if (!afterRevoke.ok) {
    assert.equal(afterRevoke.status, 403);
  }
});

test("PHASE 23.4: ASCII hyphen rule regression check for Phase 23.4 report", () => {
  const reportPath = join(process.cwd(), "docs", "PHASE23-4-ADMIN-ACCESS-RECOVERY.md");
  const content = readFileSync(reportPath, "utf8");
  assert.equal(content.includes("\u2014"), false, "Report must not contain em-dash (U+2014)");
  assert.equal(content.includes("\u2013"), false, "Report must not contain en-dash (U+2013)");
});
