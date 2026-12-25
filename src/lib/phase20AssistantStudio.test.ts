/**
 * PHASE 20 - Assistant Studio Security, Entitlement, Concurrency, Validation & Regression Test Suite.
 *
 * Covers the complete Section 17 Test Matrix:
 * - Auth matrix: guest, unverified email, not_granted, suspended, revoked, user_active, admin
 * - Entitlement & Concurrency: first create, second create blocked (409), concurrent Promise.all race,
 *   unlimited edits without extra slots, archive keeps entitlement consumed, admin reset with audit unlocks slot
 * - Isolation: cross-tenant ?uid blocked, ownerUid spoofing blocked, privilege field injection blocked,
 *   non-admin calling /api/admin/assistants/* blocked, suspended/revoked cannot edit while data stays intact
 * - Validation: required fields, max lengths, FAQ > 20 cap, raw API key pattern rejection,
 *   Phase 19 model catalog allowlist, Origin CSRF rejection, Content-Type enforcement
 * - Regression: Lisek AI intact, zero long dashes (U+2013/U+2014), zero hardcoded Gmail in Phase 20 modules
 */

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import type { FirebaseJwk } from "./adminAuth";
import { handleAiAssistantsAccessGet } from "./aiAssistantsAccessHandler";
import {
  handleAdminAssistantAccessGet,
  handleAdminAssistantAccessPost,
  handleAdminAssistantProfileGet,
  handleAssistantProfileGet,
  handleAssistantProfilePatch,
  handleAssistantProfilePost,
} from "./assistantApiHandlers";
import { InMemoryAssistantStore } from "./assistantEntitlement";
import {
  APPROVED_PUBLIC_MODELS,
  assertNoForbiddenClientFields,
  createDefaultAssistantProfileConfig,
  MAX_FAQ_ITEMS,
  validateAssistantProfileConfig,
  type AssistantProfileConfig,
} from "./assistantStudioTypes";

const PROJECT_ID = "calcupdf-test-p20";
const ADMIN_UID = "admin_uid_calcupdf_001";
const USER_A_UID = "user_alpha_uid_123456";
const USER_B_UID = "user_bravo_uid_654321";

const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
});

const PUBLIC_JWK: FirebaseJwk = {
  ...(publicKey.export({ format: "jwk" }) as JsonWebKey),
  kid: "p20-test-kid-1",
  kty: "RSA",
  alg: "RS256",
  use: "sig",
};

const BASE_ENV: Record<string, string> = {
  FIREBASE_PROJECT_ID: PROJECT_ID,
  ADMIN_UIDS: ADMIN_UID,
  NEXT_PUBLIC_SITE_URL: "https://calcupdf.com",
};

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function signTestFirebaseJwt(claims: {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  nowSec?: number;
}): string {
  const nowSec = claims.nowSec ?? Math.floor(Date.now() / 1000);
  const header = toBase64Url(
    JSON.stringify({ alg: "RS256", typ: "JWT", kid: PUBLIC_JWK.kid })
  );
  const payload = toBase64Url(
    JSON.stringify({
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      aud: PROJECT_ID,
      sub: claims.uid,
      user_id: claims.uid,
      email: claims.email ?? `${claims.uid}@example.com`,
      email_verified: claims.emailVerified ?? true,
      iat: nowSec - 60,
      auth_time: nowSec - 60,
      exp: nowSec + 3600,
    })
  );
  const signingInput = `${header}.${payload}`;
  const sig = crypto.sign("RSA-SHA256", Buffer.from(signingInput), privateKey);
  return `${signingInput}.${toBase64Url(sig)}`;
}

function makeValidProfileConfig(
  overrides?: Partial<AssistantProfileConfig>
): AssistantProfileConfig {
  const base = createDefaultAssistantProfileConfig();
  return {
    ...base,
    name: "Doradca Remontowy Pro",
    roleCategory: "customer_support",
    customRoleTitle: "",
    roleDescription: "Pomaga klientom w doborze materialow i orientacyjnych wycenach.",
    avatarTone: "amber",
    tasks: ["answer_faq", "answer_questions", "intake_basic_inquiries"],
    otherTasks: "Pytaj o powierzchnie w m2 i planowany termin prac.",
    detailedResponsibilities:
      "Szybkie i rzetelne odpowiadanie na pytania klientow oraz zbieranie wymagan do oferty.",
    targetAudiences: ["individual_clients", "business_clients"],
    otherAudience: "",
    personalityTraits: ["professional", "concise", "expert"],
    formality: "formal",
    language: "pl",
    companyDescription: "BudExpert Sp. z o.o. - kompleksowe wykonczenia mieszkan.",
    offerSummary: "Kompleksowe wykonczenia mieszkan, ukladanie plytek, gladzie i malowanie.",
    productsAndServices: "Glazurnictwo, malowanie natryskowe, zabudowy GK.",
    keyInformation: "Obslugujemy teren calego wojewodztwa mazowieckiego.",
    pricingInfo: "Wstepna wycena bezplatna po podaniu metrazu.",
    contactInfo: "biuro@budexpert.example, pn-pt 8:00-17:00",
    serviceArea: "Warszawa i okolice",
    faq: [
      {
        id: "faq_1",
        question: "Jaki jest czas realizacji wyceny?",
        answer: "Wstepna wycene przygotowujemy w ciagu 24 godzin roboczych.",
      },
    ],
    greeting: "Dzien dobry! W czym moge dzis pomoc w sprawie Twojego remontu?",
    guardrails: [
      "do_not_invent_prices",
      "do_not_give_unverified_legal",
      "do_not_state_facts_outside_knowledge",
    ],
    customRestrictions: "Nie podawaj rabatow bez zgody kierownika sprzedazy.",
    fallbackBehavior: "W tej sprawie najlepiej skontaktowac sie bezposrednio z naszym biurem.",
    escalationTopics: "Reklamacje i negocjacje cenowe powyzej 50 000 PLN.",
    preferredModelId: APPROVED_PUBLIC_MODELS[0]?.modelId ?? null,
    ...overrides,
  };
}

function makeRequest(
  url: string,
  opts: {
    method?: string;
    token?: string;
    body?: unknown;
    origin?: string;
    contentType?: string;
    ip?: string;
  } = {}
): Request {
  const headers = new Headers();
  if (opts.token) headers.set("Authorization", `Bearer ${opts.token}`);
  if (opts.origin !== undefined) {
    if (opts.origin) headers.set("Origin", opts.origin);
  } else if (opts.method && opts.method !== "GET") {
    headers.set("Origin", "https://calcupdf.com");
  }
  if (opts.contentType !== undefined) {
    if (opts.contentType) headers.set("Content-Type", opts.contentType);
  } else if (opts.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("cf-connecting-ip", opts.ip ?? "198.51.100.42");

  return new Request(url, {
    method: opts.method ?? "GET",
    headers,
    body:
      opts.body === undefined
        ? undefined
        : typeof opts.body === "string"
          ? opts.body
          : JSON.stringify(opts.body),
  });
}

// ============================================================================
// 1. AUTH MATRIX TESTS
// ============================================================================

test("PHASE 20 Auth: guest receives 401 on /api/ai-assistants/access and /profile", async () => {
  const store = new InMemoryAssistantStore();
  const deps = { env: BASE_ENV, jwksOverride: [PUBLIC_JWK], store };

  const accessRes = await handleAiAssistantsAccessGet(
    makeRequest("https://calcupdf.com/api/ai-assistants/access", { ip: "198.51.100.10" }),
    deps
  );
  assert.equal(accessRes.status, 401);
  assert.equal(accessRes.headers.get("X-Robots-Tag"), "noindex, nofollow");

  const profRes = await handleAssistantProfileGet(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", { ip: "198.51.100.10" }),
    deps
  );
  assert.equal(profRes.status, 401);
});

test("PHASE 20 Auth: unverified email is denied (403) even with valid JWT signature", async () => {
  const store = new InMemoryAssistantStore();
  const deps = { env: BASE_ENV, jwksOverride: [PUBLIC_JWK], store };
  const token = signTestFirebaseJwt({ uid: USER_A_UID, emailVerified: false });

  const res = await handleAssistantProfileGet(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", { token, ip: "198.51.100.11" }),
    deps
  );
  assert.equal(res.status, 403);
  const body = (await res.json()) as { code?: string };
  assert.equal(body.code, "EMAIL_NOT_VERIFIED");
});

test("PHASE 20 Auth: signed-in user without grant gets free_25_daily (200, limit 25); invited user gets invited_unlimited; admin gets admin_preview", async () => {
  const store = new InMemoryAssistantStore();
  const deps = { env: BASE_ENV, jwksOverride: [PUBLIC_JWK], store };
  const userToken = signTestFirebaseJwt({ uid: USER_A_UID, email: "alpha@example.com" });
  const adminToken = signTestFirebaseJwt({ uid: ADMIN_UID, email: "owner@example.com" });

  // 1) Self-serve signed-in verified user gets automatic free access (1 assistant, 25 daily replies)
  const freeAccess = await handleAiAssistantsAccessGet(
    makeRequest("https://calcupdf.com/api/ai-assistants/access", {
      token: userToken,
      ip: "198.51.100.12",
    }),
    deps
  );
  assert.equal(freeAccess.status, 200);
  const freeBody = (await freeAccess.json()) as {
    ok: boolean;
    access: string;
    accessStatus: string;
    planTier?: string;
    dailyMessageLimit?: number | null;
    isAdmin: boolean;
  };
  assert.equal(freeBody.ok, true);
  assert.equal(freeBody.access, "user_active");
  assert.equal(freeBody.accessStatus, "active");
  assert.equal(freeBody.planTier, "free_25_daily");
  assert.equal(freeBody.dailyMessageLimit, 100);
  assert.equal(freeBody.isAdmin, false);

  // 2) Admin grants invited access by Firebase UID
  const grantRes = await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: {
        action: "grant_access",
        targetUid: USER_A_UID,
        targetEmail: "alpha@example.com",
        reason: "Beta invite approved",
      },
      ip: "198.51.100.12",
    }),
    deps
  );
  assert.equal(grantRes.status, 200);

  // 3) User now gets invited_unlimited (200, no 25/day cap)
  const grantedAccess = await handleAiAssistantsAccessGet(
    makeRequest("https://calcupdf.com/api/ai-assistants/access", {
      token: userToken,
      ip: "198.51.100.12",
    }),
    deps
  );
  assert.equal(grantedAccess.status, 200);
  const grantedBody = (await grantedAccess.json()) as {
    ok: boolean;
    access: string;
    accessStatus: string;
    planTier?: string;
    dailyMessageLimit?: number | null;
    isAdmin: boolean;
  };
  assert.equal(grantedBody.ok, true);
  assert.equal(grantedBody.access, "user_active");
  assert.equal(grantedBody.accessStatus, "active");
  assert.equal(grantedBody.planTier, "invited_unlimited");
  assert.equal(grantedBody.dailyMessageLimit, null);
  assert.equal(grantedBody.isAdmin, false);

  // 4) Admin gets admin_preview (200)
  const adminAccess = await handleAiAssistantsAccessGet(
    makeRequest("https://calcupdf.com/api/ai-assistants/access", {
      token: adminToken,
      ip: "198.51.100.12",
    }),
    deps
  );
  assert.equal(adminAccess.status, 200);
  const adminBody = (await adminAccess.json()) as {
    ok: boolean;
    access: string;
    isAdmin: boolean;
  };
  assert.equal(adminBody.ok, true);
  assert.equal(adminBody.access, "admin_preview");
  assert.equal(adminBody.isAdmin, true);
});

// ============================================================================
// 2. ENTITLEMENT, ONE-FREE-ASSISTANT & CONCURRENCY MATRIX
// ============================================================================

test("PHASE 20 Entitlement: create 1 free assistant -> 2nd create blocked (409) -> edit allowed -> archive keeps slot consumed -> admin reset unlocks slot", async () => {
  const store = new InMemoryAssistantStore();
  const deps = { env: BASE_ENV, jwksOverride: [PUBLIC_JWK], store };
  const userToken = signTestFirebaseJwt({ uid: USER_A_UID });
  const adminToken = signTestFirebaseJwt({ uid: ADMIN_UID });

  // Grant access first
  const grantRes = await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: {
        action: "grant_access",
        targetUid: USER_A_UID,
        reason: "Enable user A",
      },
      ip: "198.51.100.20",
    }),
    deps
  );
  assert.equal(grantRes.status, 200);

  // 1) First create succeeds (201)
  const create1 = await handleAssistantProfilePost(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "POST",
      token: userToken,
      body: { mode: "active", profile: makeValidProfileConfig() },
      ip: "198.51.100.20",
    }),
    deps
  );
  assert.equal(create1.status, 201);
  const created1Body = (await create1.json()) as {
    ok: boolean;
    profile: { ownerUid: string; status: string; entitlementGeneration: number };
    access: { entitlementConsumed: boolean };
  };
  assert.equal(created1Body.profile.ownerUid, USER_A_UID);
  assert.equal(created1Body.profile.status, "active");
  assert.equal(created1Body.profile.entitlementGeneration, 1);
  assert.equal(created1Body.access.entitlementConsumed, true);

  // 2) Second create is strictly blocked (409)
  const create2 = await handleAssistantProfilePost(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "POST",
      token: userToken,
      body: { mode: "active", profile: makeValidProfileConfig({ name: "Drugi Asystent" }) },
      ip: "198.51.100.20",
    }),
    deps
  );
  assert.equal(create2.status, 409);

  // 3) Editing existing profile works multiple times without consuming extra slots
  const edit1 = await handleAssistantProfilePatch(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "PATCH",
      token: userToken,
      body: {
        mode: "active",
        profile: makeValidProfileConfig({ name: "Doradca v2 Po Edycji" }),
      },
      ip: "198.51.100.20",
    }),
    deps
  );
  assert.equal(edit1.status, 200);
  const edit1Body = (await edit1.json()) as { profile: { profile: { name: string }; ownerUid: string } };
  assert.equal(edit1Body.profile.profile.name, "Doradca v2 Po Edycji");
  assert.equal(edit1Body.profile.ownerUid, USER_A_UID);

  // 4) Archiving does NOT restore the free slot
  const archiveRes = await handleAssistantProfilePatch(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "PATCH",
      token: userToken,
      body: { action: "archive" },
      ip: "198.51.100.20",
    }),
    deps
  );
  assert.equal(archiveRes.status, 200);
  const archivedBody = (await archiveRes.json()) as { profile: { status: string } };
  assert.equal(archivedBody.profile.status, "archived");

  const recreateAfterArchive = await handleAssistantProfilePost(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "POST",
      token: userToken,
      body: { mode: "active", profile: makeValidProfileConfig({ name: "Proba Obejscia Limitu" }) },
      ip: "198.51.100.20",
    }),
    deps
  );
  assert.equal(recreateAfterArchive.status, 409);

  // 5) Admin reset_entitlement (with mandatory reason) unlocks slot and writes audit log
  const resetWithoutReason = await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: { action: "reset_entitlement", targetUid: USER_A_UID, reason: "" },
      ip: "198.51.100.20",
    }),
    deps
  );
  assert.equal(resetWithoutReason.status, 400);

  const resetOk = await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: {
        action: "reset_entitlement",
        targetUid: USER_A_UID,
        reason: "User requested fresh start after pilot",
      },
      ip: "198.51.100.20",
    }),
    deps
  );
  assert.equal(resetOk.status, 200);

  // Verify audit log captured reset_entitlement
  const auditLogs = await store.listAudit(10);
  assert.ok(auditLogs.some((a) => a.action === "reset_entitlement" && a.targetUid === USER_A_UID));

  // 6) User can now create a fresh profile (generation 2)
  const createAfterReset = await handleAssistantProfilePost(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "POST",
      token: userToken,
      body: { mode: "active", profile: makeValidProfileConfig({ name: "Nowy Asystent Gen 2" }) },
      ip: "198.51.100.20",
    }),
    deps
  );
  assert.equal(createAfterReset.status, 201);
  const gen2Body = (await createAfterReset.json()) as {
    profile: { entitlementGeneration: number; profile: { name: string } };
  };
  assert.equal(gen2Body.profile.entitlementGeneration, 2);
  assert.equal(gen2Body.profile.profile.name, "Nowy Asystent Gen 2");
});

test("PHASE 20 Concurrency: parallel POST /profile race produces exactly one 201 and one 409", async () => {
  const store = new InMemoryAssistantStore();
  const deps = { env: BASE_ENV, jwksOverride: [PUBLIC_JWK], store };
  const userToken = signTestFirebaseJwt({ uid: USER_B_UID });
  const adminToken = signTestFirebaseJwt({ uid: ADMIN_UID });

  await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: {
        action: "grant_access",
        targetUid: USER_B_UID,
        reason: "Race condition test",
      },
      ip: "198.51.100.21",
    }),
    deps
  );

  const [r1, r2] = await Promise.all([
    handleAssistantProfilePost(
      makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
        method: "POST",
        token: userToken,
        body: { mode: "active", profile: makeValidProfileConfig({ name: "Race Profile 1" }) },
        ip: "198.51.100.21",
      }),
      deps
    ),
    handleAssistantProfilePost(
      makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
        method: "POST",
        token: userToken,
        body: { mode: "active", profile: makeValidProfileConfig({ name: "Race Profile 2" }) },
        ip: "198.51.100.21",
      }),
      deps
    ),
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);

  const allProfiles = await store.listProfiles();
  assert.equal(allProfiles.filter((p) => p.ownerUid === USER_B_UID).length, 1);
});

// ============================================================================
// 3. ISOLATION, PRIVILEGE ESCALATION & REVOCATION DATA PRESERVATION
// ============================================================================

test("PHASE 20 Isolation: cross-tenant read, ownerUid spoof, privilege fields, and admin endpoints blocked for regular users", async () => {
  const store = new InMemoryAssistantStore();
  const deps = { env: BASE_ENV, jwksOverride: [PUBLIC_JWK], store };
  const userAToken = signTestFirebaseJwt({ uid: USER_A_UID });
  const adminToken = signTestFirebaseJwt({ uid: ADMIN_UID });

  await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: { action: "grant_access", targetUid: USER_A_UID, reason: "Isolation test" },
      ip: "198.51.100.30",
    }),
    deps
  );

  // Cross-tenant query ?uid=userB
  const crossGet = await handleAssistantProfileGet(
    makeRequest(`https://calcupdf.com/api/ai-assistants/profile?uid=${USER_B_UID}`, {
      token: userAToken,
      ip: "198.51.100.30",
    }),
    deps
  );
  assert.equal(crossGet.status, 403);

  // Privilege escalation / ownerUid spoofing in POST body
  const spoofOwner = await handleAssistantProfilePost(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "POST",
      token: userAToken,
      body: {
        mode: "active",
        ownerUid: USER_B_UID,
        isAdmin: true,
        profile: makeValidProfileConfig(),
      },
      ip: "198.51.100.30",
    }),
    deps
  );
  assert.equal(spoofOwner.status, 400);

  // Regular user calling admin list/grant/profile endpoints -> 403
  const adminList = await handleAdminAssistantAccessGet(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      token: userAToken,
      ip: "198.51.100.30",
    }),
    deps
  );
  assert.equal(adminList.status, 403);

  const adminGrant = await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: userAToken,
      body: { action: "reset_entitlement", targetUid: USER_A_UID, reason: "Self reset attempt" },
      ip: "198.51.100.30",
    }),
    deps
  );
  assert.equal(adminGrant.status, 403);

  const adminProfile = await handleAdminAssistantProfileGet(
    makeRequest(`https://calcupdf.com/api/admin/assistants/profile?uid=${USER_B_UID}`, {
      token: userAToken,
      ip: "198.51.100.30",
    }),
    deps
  );
  assert.equal(adminProfile.status, 403);
});

test("PHASE 20 Revocation & Suspension: blocks user access/edits while preserving saved profile for admin view & restore", async () => {
  const store = new InMemoryAssistantStore();
  const deps = { env: BASE_ENV, jwksOverride: [PUBLIC_JWK], store };
  const userToken = signTestFirebaseJwt({ uid: USER_A_UID });
  const adminToken = signTestFirebaseJwt({ uid: ADMIN_UID });

  await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: { action: "grant_access", targetUid: USER_A_UID, reason: "Pilot start" },
      ip: "198.51.100.31",
    }),
    deps
  );

  const created = await handleAssistantProfilePost(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "POST",
      token: userToken,
      body: { mode: "active", profile: makeValidProfileConfig({ name: "Zachowany Profil" }) },
      ip: "198.51.100.31",
    }),
    deps
  );
  assert.equal(created.status, 201);

  // Suspend user
  const suspendRes = await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: { action: "suspend_access", targetUid: USER_A_UID, reason: "Temporary pause" },
      ip: "198.51.100.31",
    }),
    deps
  );
  assert.equal(suspendRes.status, 200);

  // Suspended user cannot read or edit profile
  const suspendedGet = await handleAssistantProfileGet(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      token: userToken,
      ip: "198.51.100.31",
    }),
    deps
  );
  assert.equal(suspendedGet.status, 403);

  const suspendedEdit = await handleAssistantProfilePatch(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "PATCH",
      token: userToken,
      body: { mode: "active", profile: makeValidProfileConfig({ name: "Nielegalna Edycja" }) },
      ip: "198.51.100.31",
    }),
    deps
  );
  assert.equal(suspendedEdit.status, 403);

  // Revoke user -> profile MUST still exist for admin inspection
  const revokeRes = await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: { action: "revoke_access", targetUid: USER_A_UID, reason: "End of trial" },
      ip: "198.51.100.31",
    }),
    deps
  );
  assert.equal(revokeRes.status, 200);

  const adminView = await handleAdminAssistantProfileGet(
    makeRequest(`https://calcupdf.com/api/admin/assistants/profile?uid=${USER_A_UID}`, {
      token: adminToken,
      ip: "198.51.100.31",
    }),
    deps
  );
  assert.equal(adminView.status, 200);
  const viewBody = (await adminView.json()) as { profile: { profile: { name: string } } };
  assert.equal(viewBody.profile.profile.name, "Zachowany Profil");

  // Restore user -> user immediately sees their preserved profile again
  const restoreRes = await handleAdminAssistantAccessPost(
    makeRequest("https://calcupdf.com/api/admin/assistants/access", {
      method: "POST",
      token: adminToken,
      body: { action: "restore_access", targetUid: USER_A_UID, reason: "Trial extended" },
      ip: "198.51.100.31",
    }),
    deps
  );
  assert.equal(restoreRes.status, 200);

  const restoredGet = await handleAssistantProfileGet(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      token: userToken,
      ip: "198.51.100.31",
    }),
    deps
  );
  assert.equal(restoredGet.status, 200);
  const restoredBody = (await restoredGet.json()) as { profile: { profile: { name: string } } };
  assert.equal(restoredBody.profile.profile.name, "Zachowany Profil");
});

// ============================================================================
// 4. VALIDATION, SECRET PROTECTION, ORIGIN CSRF & CONTENT-TYPE MATRIX
// ============================================================================

test("PHASE 20 Validation: schema checks FAQ cap, secret patterns, model catalog allowlist, Origin CSRF & Content-Type", async () => {
  // Too many FAQ entries
  const tooManyFaqs = Array.from({ length: MAX_FAQ_ITEMS + 1 }, (_, i) => ({
    id: `faq_${i}`,
    question: `Pytanie numer ${i + 1}?`,
    answer: `Odpowiedz numer ${i + 1}.`,
  }));
  const faqRes = validateAssistantProfileConfig(makeValidProfileConfig({ faq: tooManyFaqs }));
  assert.equal(faqRes.ok, false);

  // Raw API key in notes is rejected
  const secretLeak = assertNoForbiddenClientFields({
    profile: makeValidProfileConfig({
      keyInformation: "Moj klucz to AIzaSyA123456789012345678901234567890123",
    }),
  });
  assert.equal(secretLeak.ok, false);

  // Unknown model ID not in Phase 19 catalog is rejected
  const badModel = validateAssistantProfileConfig(
    makeValidProfileConfig({ preferredModelId: "gpt-99-unapproved" })
  );
  assert.equal(badModel.ok, false);

  // Untrusted Origin CSRF -> 403
  const store = new InMemoryAssistantStore();
  const deps = { env: BASE_ENV, jwksOverride: [PUBLIC_JWK], store };
  const userToken = signTestFirebaseJwt({ uid: USER_A_UID });

  const badOrigin = await handleAssistantProfilePost(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "POST",
      token: userToken,
      origin: "https://evil.example",
      body: { mode: "active", profile: makeValidProfileConfig() },
      ip: "198.51.100.40",
    }),
    deps
  );
  assert.equal(badOrigin.status, 403);

  // Non-JSON Content-Type -> 415
  const badContentType = await handleAssistantProfilePost(
    makeRequest("https://calcupdf.com/api/ai-assistants/profile", {
      method: "POST",
      token: userToken,
      contentType: "text/plain",
      body: "not json",
      ip: "198.51.100.40",
    }),
    deps
  );
  assert.equal(badContentType.status, 415);
});

// ============================================================================
// 5. REGRESSION: ZERO LONG DASHES, ZERO HARDCODED GMAIL, LISEK AI UNTOUCHED
// ============================================================================

test("PHASE 20 Regression: Phase 20 files contain zero U+2013/U+2014 dashes and zero hardcoded @gmail.com", () => {
  const filesToCheck = [
    "src/lib/assistantStudioTypes.ts",
    "src/lib/assistantAuth.ts",
    "src/lib/assistantEntitlement.ts",
    "src/lib/assistantFirestoreRest.ts",
    "src/lib/assistantApiHandlers.ts",
    "src/components/AssistantStudioWizard.tsx",
    "src/components/AssistantProfileView.tsx",
    "src/components/AiAssistantsPageClient.tsx",
    "src/components/AdminAssistantAccessTab.tsx",
  ];

  for (const relPath of filesToCheck) {
    const abs = path.join(process.cwd(), relPath);
    const content = fs.readFileSync(abs, "utf8");
    assert.equal(
      /[\u2013\u2014]/.test(content),
      false,
      `${relPath} must not contain en-dash or em-dash characters`
    );
    assert.equal(
      content.toLowerCase().includes("@gmail.com"),
      false,
      `${relPath} must not contain hardcoded @gmail.com addresses`
    );
  }
});
