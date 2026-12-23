import test from "node:test";
import assert from "node:assert/strict";
import {
  FirebaseJwk,
  parseAdminAllowlist,
  requireAdminAuth,
  resetAdminAuthCacheForTest,
  verifyFirebaseIdToken,
} from "./adminAuth";
import {
  isBlockedHostnameOrIp,
  isValidTelegramBotToken,
  mapProviderHttpError,
  parseAllowedProvider,
  validateModelName,
  validateTrustedHttpsUrl,
} from "./aiProviderGuard";
import { getClientIp, getTrustedCloudflareIp, isJsonContentType } from "./apiSecurity";

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function generateTestRsaKeypair(kid = "test-kid-1"): Promise<{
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
    publicJwk: {
      ...exported,
      kid,
      kty: "RSA",
      alg: "RS256",
      use: "sig",
    },
  };
}

async function signTestJwt(
  privateKey: CryptoKey,
  header: Record<string, unknown>,
  payload: Record<string, unknown>
): Promise<string> {
  const h = toBase64Url(new TextEncoder().encode(JSON.stringify(header)));
  const p = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sigBuf = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(`${h}.${p}`)
  );
  const s = toBase64Url(new Uint8Array(sigBuf));
  return `${h}.${p}.${s}`;
}

test("verifyFirebaseIdToken accepts valid RS256 signed Firebase ID token and rejects tampered/expired/wrong-claim tokens", async () => {
  resetAdminAuthCacheForTest();
  const projectId = "calcupdf-test";
  const nowMs = 1_750_000_000_000;
  const nowSec = Math.floor(nowMs / 1000);
  const { privateKey, publicJwk } = await generateTestRsaKeypair("kid-valid");
  const { privateKey: wrongPrivKey } = await generateTestRsaKeypair("kid-valid");

  const validClaims = {
    iss: `https://securetoken.google.com/${projectId}`,
    aud: projectId,
    sub: "uid-admin-123456",
    email: "admin@calcupdf.com",
    email_verified: true,
    iat: nowSec - 60,
    auth_time: nowSec - 60,
    exp: nowSec + 3600,
  };

  const validToken = await signTestJwt(
    privateKey,
    { alg: "RS256", typ: "JWT", kid: "kid-valid" },
    validClaims
  );

  const okRes = await verifyFirebaseIdToken(validToken, projectId, {
    nowMs,
    jwksOverride: [publicJwk],
  });
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.claims.uid, "uid-admin-123456");
    assert.equal(okRes.claims.email, "admin@calcupdf.com");
    assert.equal(okRes.claims.emailVerified, true);
  }

  // Wrong signature (signed with different RSA private key)
  const forgedToken = await signTestJwt(
    wrongPrivKey,
    { alg: "RS256", typ: "JWT", kid: "kid-valid" },
    validClaims
  );
  const forgedRes = await verifyFirebaseIdToken(forgedToken, projectId, {
    nowMs,
    jwksOverride: [publicJwk],
  });
  assert.equal(forgedRes.ok, false);

  // Tampered payload after signing
  const parts = validToken.split(".");
  const tamperedPayload = toBase64Url(
    new TextEncoder().encode(JSON.stringify({ ...validClaims, email: "evil@attacker.com" }))
  );
  const tamperedRes = await verifyFirebaseIdToken(
    `${parts[0]}.${tamperedPayload}.${parts[2]}`,
    projectId,
    { nowMs, jwksOverride: [publicJwk] }
  );
  assert.equal(tamperedRes.ok, false);

  // alg=none rejection
  const algNoneToken = `${toBase64Url(new TextEncoder().encode(JSON.stringify({ alg: "none", kid: "kid-valid" })))}.${parts[1]}.${parts[2]}`;
  const algNoneRes = await verifyFirebaseIdToken(algNoneToken, projectId, {
    nowMs,
    jwksOverride: [publicJwk],
  });
  assert.equal(algNoneRes.ok, false);

  // Expired token
  const expiredToken = await signTestJwt(
    privateKey,
    { alg: "RS256", kid: "kid-valid" },
    { ...validClaims, exp: nowSec - 120 }
  );
  const expiredRes = await verifyFirebaseIdToken(expiredToken, projectId, {
    nowMs,
    jwksOverride: [publicJwk],
  });
  assert.equal(expiredRes.ok, false);

  // Future iat
  const futureIatToken = await signTestJwt(
    privateKey,
    { alg: "RS256", kid: "kid-valid" },
    { ...validClaims, iat: nowSec + 300 }
  );
  const futureRes = await verifyFirebaseIdToken(futureIatToken, projectId, {
    nowMs,
    jwksOverride: [publicJwk],
  });
  assert.equal(futureRes.ok, false);

  // Wrong audience / issuer
  const wrongAudToken = await signTestJwt(
    privateKey,
    { alg: "RS256", kid: "kid-valid" },
    { ...validClaims, aud: "other-project" }
  );
  const wrongAudRes = await verifyFirebaseIdToken(wrongAudToken, projectId, {
    nowMs,
    jwksOverride: [publicJwk],
  });
  assert.equal(wrongAudRes.ok, false);

  const wrongIssToken = await signTestJwt(
    privateKey,
    { alg: "RS256", kid: "kid-valid" },
    { ...validClaims, iss: "https://evil.example.com/calcupdf-test" }
  );
  const wrongIssRes = await verifyFirebaseIdToken(wrongIssToken, projectId, {
    nowMs,
    jwksOverride: [publicJwk],
  });
  assert.equal(wrongIssRes.ok, false);
});

test("requireAdminAuth fails closed when ADMIN_EMAILS and ADMIN_UIDS are missing", async () => {
  const projectId = "calcupdf-test";
  const nowMs = 1_750_000_000_000;
  const nowSec = Math.floor(nowMs / 1000);
  const { privateKey, publicJwk } = await generateTestRsaKeypair("kid-fc");

  const token = await signTestJwt(
    privateKey,
    { alg: "RS256", kid: "kid-fc" },
    {
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      sub: "uid-admin-123456",
      email: "admin@calcupdf.com",
      email_verified: true,
      iat: nowSec - 10,
      exp: nowSec + 3600,
    }
  );

  const req = new Request("https://calcupdf.com/api/admin/test-ai-key", {
    headers: { Authorization: `Bearer ${token}`, "X-Admin": "true" },
  });

  const configEmpty = parseAdminAllowlist({ FIREBASE_PROJECT_ID: projectId });
  assert.equal(configEmpty.configured, false);

  const res = await requireAdminAuth(req, {
    env: { FIREBASE_PROJECT_ID: projectId },
    nowMs,
    jwksOverride: [publicJwk],
  });
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.status, 503);
    assert.equal(res.code, "ADMIN_CONFIG_MISSING");
  }
});

test("SSRF guard blocks localhost, private IPs, cloud metadata, IPv6, non-HTTPS, credentials, and untrusted hosts", () => {
  const blockedHosts = [
    "localhost",
    "sub.localhost",
    "127.0.0.1",
    "127.255.255.1",
    "0.0.0.0",
    "10.0.0.1",
    "172.16.0.1",
    "172.31.255.254",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "[::1]",
    "::1",
    "[fe80::1]",
    "[::ffff:127.0.0.1]",
    "metadata.google.internal",
    "redis.internal",
    "intranet.local",
    "2130706433",
    "0x7f000001",
    "0177.0.0.1",
    "internalhost",
  ];
  for (const h of blockedHosts) {
    assert.equal(isBlockedHostnameOrIp(h), true, `Expected blocked host: ${h}`);
  }

  assert.equal(isBlockedHostnameOrIp("api.openai.com"), false);
  assert.equal(isBlockedHostnameOrIp("generativelanguage.googleapis.com"), false);

  assert.equal(
    validateTrustedHttpsUrl("http://api.openai.com/v1/chat/completions", "api.openai.com").ok,
    false
  );
  assert.equal(
    validateTrustedHttpsUrl("https://user:pass@api.openai.com/v1/chat/completions", "api.openai.com")
      .ok,
    false
  );
  assert.equal(
    validateTrustedHttpsUrl("https://api.openai.com:8443/v1/chat/completions", "api.openai.com").ok,
    false
  );
  assert.equal(
    validateTrustedHttpsUrl("https://169.254.169.254/latest/meta-data/", "api.openai.com").ok,
    false
  );
  assert.equal(
    validateTrustedHttpsUrl("https://evil.example.com/v1/chat/completions", "api.openai.com").ok,
    false
  );
  assert.equal(
    validateTrustedHttpsUrl("https://api.openai.com/v1/chat/completions", "api.openai.com").ok,
    true
  );

  // Provider allowlist blocks "custom" and unknown providers
  assert.equal(parseAllowedProvider("custom"), null);
  assert.equal(parseAllowedProvider("evil"), null);
  assert.equal(parseAllowedProvider("gemini"), "gemini");

  // Model & Telegram token validation block injection payloads
  assert.equal(validateModelName("gemini-flash-lite-latest"), "gemini-flash-lite-latest");
  assert.equal(validateModelName("../admin?key=1"), null);
  assert.equal(validateModelName("model#frag"), null);
  assert.equal(isValidTelegramBotToken("123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ_1234"), true);
  assert.equal(isValidTelegramBotToken("12345:bad/../../sendMessage?x=1"), false);

  // Error mapper never leaks secrets
  const errMsg = mapProviderHttpError("openai", 401);
  assert.ok(errMsg.includes("401"));
  assert.ok(!errMsg.includes("sk-"));
});

test("IP extraction prefers Cloudflare cf-connecting-ip and getTrustedCloudflareIp ignores spoofed X-Forwarded-For", () => {
  const spoofedReq = new Request("https://calcupdf.com/api/admin/test-ai-key", {
    headers: {
      "x-forwarded-for": "1.2.3.4, 5.6.7.8",
      "x-real-ip": "9.9.9.9",
    },
  });
  assert.equal(getTrustedCloudflareIp(spoofedReq), "no-cf-ip");

  const cfReq = new Request("https://calcupdf.com/api/admin/test-ai-key", {
    headers: {
      "cf-connecting-ip": "198.51.100.42",
      "x-forwarded-for": "1.2.3.4",
    },
  });
  assert.equal(getClientIp(cfReq), "198.51.100.42");
  assert.equal(getTrustedCloudflareIp(cfReq), "198.51.100.42");

  assert.equal(
    isJsonContentType(new Request("https://calcupdf.com", { headers: { "content-type": "application/json; charset=utf-8" } })),
    true
  );
  assert.equal(
    isJsonContentType(new Request("https://calcupdf.com", { headers: { "content-type": "text/plain" } })),
    false
  );
});
