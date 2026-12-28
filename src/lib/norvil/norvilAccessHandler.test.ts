import test from "node:test";
import assert from "node:assert/strict";
import {
  handleNorvilBootstrapGet,
  handleNorvilMethodNotAllowed,
} from "./norvilAccessHandler";
import { resetAdminAuthCacheForTest, type FirebaseJwk } from "../adminAuth";

const PROJECT_ID = "calcupdf-test";
const KID = "test-norvil-key-1";

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function createRsaTestPair() {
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
  const pubJwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as FirebaseJwk;
  pubJwk.kid = KID;
  pubJwk.alg = "RS256";
  pubJwk.use = "sig";

  const signToken = async (claims: Record<string, unknown>) => {
    const header = toBase64Url(
      new TextEncoder().encode(JSON.stringify({ alg: "RS256", kid: KID, typ: "JWT" }))
    );
    const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(claims)));
    const input = new TextEncoder().encode(`${header}.${payload}`);
    const sig = new Uint8Array(
      await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, input)
    );
    return `${header}.${payload}.${toBase64Url(sig)}`;
  };

  return { jwks: [pubJwk], signToken };
}

test("norvilAccessHandler enforces fail-closed RS256 access strictly for norvil.ndm.pl@gmail.com and owner admin", async () => {
  resetAdminAuthCacheForTest();
  const { jwks, signToken } = await createRsaTestPair();
  const nowSec = Math.floor(Date.now() / 1000);
  const env = {
    FIREBASE_PROJECT_ID: PROJECT_ID,
    OWNER_ADMIN_EMAIL: "warszawa.vork@gmail.com",
  };

  const makeReq = (token?: string) =>
    new Request("https://calcupdf.com/api/norvil-configurator/bootstrap", {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

  // 1. Missing token -> 401
  const resNoToken = await handleNorvilBootstrapGet(makeReq(), { env, jwksOverride: jwks });
  assert.equal(resNoToken.status, 401);
  assert.equal(resNoToken.headers.get("cache-control"), "private, no-store, max-age=0");

  // 2. Malformed token -> 401
  const resBad = await handleNorvilBootstrapGet(makeReq("not.a.jwt"), { env, jwksOverride: jwks });
  assert.equal(resBad.status, 401);

  // 3. Unverified norvil.ndm.pl@gmail.com -> 403
  const unverifiedTok = await signToken({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: "uid-norvil-unverified",
    email: "norvil.ndm.pl@gmail.com",
    email_verified: false,
    iat: nowSec - 10,
    auth_time: nowSec - 10,
    exp: nowSec + 3600,
  });
  const resUnverified = await handleNorvilBootstrapGet(makeReq(unverifiedTok), {
    env,
    jwksOverride: jwks,
  });
  assert.equal(resUnverified.status, 403);

  // 4. Regular Google user -> 403 and ZERO price/company leak
  const otherTok = await signToken({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: "uid-stranger",
    email: "klient.obcy@gmail.com",
    email_verified: true,
    iat: nowSec - 10,
    auth_time: nowSec - 10,
    exp: nowSec + 3600,
  });
  const resOther = await handleNorvilBootstrapGet(makeReq(otherTok), { env, jwksOverride: jwks });
  assert.equal(resOther.status, 403);
  const otherText = await resOther.text();
  assert.equal(otherText.includes("3150"), false);
  assert.equal(otherText.includes("Krakowska"), false);

  // 5. Verified norvil.ndm.pl@gmail.com -> 200 OK with role norvil_company
  const norvilTok = await signToken({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: "uid-norvil-real",
    email: "NORVIL.NDM.PL@GMAIL.COM",
    email_verified: true,
    iat: nowSec - 10,
    auth_time: nowSec - 10,
    exp: nowSec + 3600,
  });
  const resNorvil = await handleNorvilBootstrapGet(makeReq(norvilTok), {
    env,
    jwksOverride: jwks,
  });
  assert.equal(resNorvil.status, 200);
  const norvilJson = (await resNorvil.json()) as {
    authorized: boolean;
    role: string;
    canEditPricing: boolean;
    defaultPricingRates: { baseM2Price: { pod_klucz: number } };
    houseModels: unknown[];
    logoDataUrl: string;
  };
  assert.equal(norvilJson.authorized, true);
  assert.equal(norvilJson.role, "norvil_company");
  assert.equal(norvilJson.canEditPricing, false);
  assert.equal(norvilJson.defaultPricingRates.baseM2Price.pod_klucz, 3150);
  assert.equal(norvilJson.houseModels.length, 8);
  assert.ok(norvilJson.logoDataUrl.startsWith("data:image/png;base64,"));

  // 6. Verified Owner Admin (warszawa.vork@gmail.com) -> 200 OK with role owner_admin + canEditPricing=true
  const adminTok = await signToken({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: "uid-owner-admin",
    email: "warszawa.vork@gmail.com",
    email_verified: true,
    iat: nowSec - 10,
    auth_time: nowSec - 10,
    exp: nowSec + 3600,
  });
  const resAdmin = await handleNorvilBootstrapGet(makeReq(adminTok), { env, jwksOverride: jwks });
  assert.equal(resAdmin.status, 200);
  const adminJson = (await resAdmin.json()) as {
    authorized: boolean;
    role: string;
    canEditPricing: boolean;
  };
  assert.equal(adminJson.authorized, true);
  assert.equal(adminJson.role, "owner_admin");
  assert.equal(adminJson.canEditPricing, true);

  // 7. Disallowed method -> 405
  const res405 = handleNorvilMethodNotAllowed("GET");
  assert.equal(res405.status, 405);
  assert.equal(res405.headers.get("allow"), "GET");
});
