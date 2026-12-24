import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  AI_MODEL_CATALOG,
  AI_PROVIDER_LIST,
  AI_PROVIDER_PRICING_VERSION,
  AI_PROVIDER_REGISTRY,
  ALLOWLISTED_SECRET_BINDINGS,
  getAllowlistedBindingsForProvider,
  getModelsForProvider,
  isAllowlistedBindingForProvider,
  isKnownCatalogModel,
  isManagedAiProviderId,
} from "./aiProviderRegistry";
import {
  applyAtomicPrimaryKey,
  assertNoSecretFields,
  buildKeyProfileId,
  buildQuotaGroupSummaries,
  containsRawSecretPattern,
  deriveEffectiveKeyStatus,
  transitionProviderKeyState,
  upsertProviderKeyRecord,
  validateProviderKeyInput,
  type BindingRuntimeInfo,
  type ProviderKeyRecord,
  type UsageLedgerEntry,
} from "./aiProviderManagerTypes";
import {
  evaluateFallbackTransition,
  selectProviderKeyRoute,
} from "./aiProviderRouting";
import {
  aggregateUsageLedger,
  DEFAULT_AI_SYSTEM_LIMITS,
  evaluateQuotaSnapshot,
  LIMIT_FIELD_DESCRIPTORS,
  validateAiSystemLimits,
} from "./aiProviderLimits";
import {
  inspectAllAllowlistedBindings,
  inspectAllowlistedBinding,
  resolveAllowlistedSecretHandle,
} from "./aiProviderSecrets";
import {
  handleAdminProvidersGet,
  handleAdminProviderTestPost,
  handleAdminProviderValidatePost,
  isTrustedAdminOrigin,
} from "./aiProviderAdminHandler";
import { resetAdminAuthCacheForTest, type FirebaseJwk } from "./adminAuth";

// ============================================================================
// RS256 Firebase JWT test helpers
// ============================================================================

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function generateTestRsaKeypair(kid = "phase19-kid"): Promise<{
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
  return `${h}.${p}.${toBase64Url(new Uint8Array(sigBuf))}`;
}

async function createAdminAuthFixture() {
  resetAdminAuthCacheForTest();
  const projectId = "calcupdf-phase19-test";
  const nowMs = 1_798_000_000_000;
  const nowSec = Math.floor(nowMs / 1000);
  const { privateKey, publicJwk } = await generateTestRsaKeypair("phase19-kid");
  const adminToken = await signTestJwt(
    privateKey,
    { alg: "RS256", kid: "phase19-kid", typ: "JWT" },
    {
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      sub: "admin-uid-phase19",
      user_id: "admin-uid-phase19",
      email: "owner@calcupdf.com",
      email_verified: true,
      iat: nowSec - 60,
      auth_time: nowSec - 60,
      exp: nowSec + 3600,
    }
  );
  const nonAdminToken = await signTestJwt(
    privateKey,
    { alg: "RS256", kid: "phase19-kid", typ: "JWT" },
    {
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      sub: "regular-user-uid",
      user_id: "regular-user-uid",
      email: "user@example.com",
      email_verified: true,
      iat: nowSec - 60,
      auth_time: nowSec - 60,
      exp: nowSec + 3600,
    }
  );
  const env: Record<string, string | undefined> = {
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: projectId,
    NEXT_PUBLIC_SITE_URL: "https://calcupdf.com",
    ADMIN_UIDS: "admin-uid-phase19",
    ADMIN_EMAILS: "owner@calcupdf.com",
  };
  return {
    nowMs,
    env,
    adminToken,
    nonAdminToken,
    jwksOverride: [publicJwk],
  };
}

function makeKeyRecord(overrides: Partial<ProviderKeyRecord> = {}): ProviderKeyRecord {
  return {
    id: overrides.id ?? "key-gemini-1",
    provider: overrides.provider ?? "gemini",
    displayName: overrides.displayName ?? "Gemini Free - Konto A",
    accountLabel: overrides.accountLabel ?? "Google Cloud Konto A",
    projectLabel: overrides.projectLabel ?? "calcupdf-ai-project-a",
    environment: overrides.environment ?? "production",
    usageRole: overrides.usageRole ?? "primary",
    secretReference: overrides.secretReference ?? "cf-secrets-store://SS_GEMINI_PRIMARY",
    secretBindingName: overrides.secretBindingName ?? "SS_GEMINI_PRIMARY",
    quotaScope: overrides.quotaScope ?? "project",
    quotaGroupId: overrides.quotaGroupId ?? "gcp-project-a",
    quotaGroupLabel: overrides.quotaGroupLabel ?? "GCP Project A",
    enabled: overrides.enabled ?? true,
    isPrimary: overrides.isPrimary ?? true,
    priority: overrides.priority ?? 1,
    allowedModels: overrides.allowedModels ?? ["gemini-2.5-flash"],
    notes: overrides.notes ?? "Primary free project",
    status: overrides.status ?? "active",
    createdAt: overrides.createdAt ?? "2026-12-24T10:00:00.000Z",
    updatedAt: overrides.updatedAt ?? "2026-12-24T12:00:00.000Z",
    lastConnectionTestAt: overrides.lastConnectionTestAt ?? "2026-12-24T12:00:00.000Z",
    lastConnectionTestStatus: overrides.lastConnectionTestStatus ?? "connected",
    lastConnectionLatencyMs: overrides.lastConnectionLatencyMs ?? 120,
    lastUsedAt: overrides.lastUsedAt ?? null,
    lastErrorCode: overrides.lastErrorCode ?? null,
  };
}

// ============================================================================
// 1. Provider Registry & Model Catalog
// ============================================================================

test("Provider Registry covers Gemini, Groq, Cloudflare Workers AI, and OpenRouter with strict allowlists", () => {
  assert.equal(AI_PROVIDER_LIST.length, 4);
  assert.deepEqual(
    AI_PROVIDER_LIST.map((p) => p.id),
    ["gemini", "groq", "cloudflare_workers_ai", "openrouter"]
  );
  assert.equal(isManagedAiProviderId("gemini"), true);
  assert.equal(isManagedAiProviderId("groq"), true);
  assert.equal(isManagedAiProviderId("cloudflare_workers_ai"), true);
  assert.equal(isManagedAiProviderId("openrouter"), true);
  assert.equal(isManagedAiProviderId("openai"), false);
  assert.equal(isManagedAiProviderId(""), false);

  assert.equal(AI_PROVIDER_REGISTRY.gemini.integrationType, "api_key");
  assert.equal(AI_PROVIDER_REGISTRY.groq.integrationType, "api_key");
  assert.equal(AI_PROVIDER_REGISTRY.openrouter.integrationType, "api_key");
  assert.equal(AI_PROVIDER_REGISTRY.cloudflare_workers_ai.integrationType, "cloudflare_binding");

  // Shared quota scopes are accurately modeled per official docs
  assert.equal(AI_PROVIDER_REGISTRY.gemini.defaultQuotaScope, "project");
  assert.equal(AI_PROVIDER_REGISTRY.groq.defaultQuotaScope, "organization");
  assert.equal(AI_PROVIDER_REGISTRY.cloudflare_workers_ai.defaultQuotaScope, "account");
  assert.equal(AI_PROVIDER_REGISTRY.openrouter.defaultQuotaScope, "account");

  // Strict allowlist rejects arbitrary or cross-provider bindings
  assert.equal(isAllowlistedBindingForProvider("SS_GEMINI_PRIMARY", "gemini"), true);
  assert.equal(isAllowlistedBindingForProvider("GEMINI_API_KEY_PRIMARY", "gemini"), true);
  assert.equal(isAllowlistedBindingForProvider("GROQ_API_KEY_PRIMARY", "gemini"), false);
  assert.equal(isAllowlistedBindingForProvider("AI", "cloudflare_workers_ai"), true);
  assert.equal(isAllowlistedBindingForProvider("SS_OPENROUTER_PRIMARY", "openrouter"), true);
  assert.equal(isAllowlistedBindingForProvider("ARBITRARY_ENV_VAR", "openrouter"), false);

  // Every provider has verified models and versioned pricing
  assert.match(AI_PROVIDER_PRICING_VERSION, /^\d{4}-\d{2}-v\d+$/);
  for (const provider of AI_PROVIDER_LIST) {
    const models = getModelsForProvider(provider.id);
    assert.ok(models.length >= 2, `Expected >=2 models for ${provider.id}`);
    assert.ok(getAllowlistedBindingsForProvider(provider.id).length >= 1);
  }
  assert.ok(AI_MODEL_CATALOG.length >= 10);
  assert.equal(isKnownCatalogModel("gemini", "gemini-2.5-flash"), true);
  assert.equal(isKnownCatalogModel("groq", "llama-3.3-70b-versatile"), true);
  assert.equal(isKnownCatalogModel("cloudflare_workers_ai", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"), true);
  assert.equal(isKnownCatalogModel("openrouter", "meta-llama/llama-3.3-70b-instruct"), true);
  assert.equal(isKnownCatalogModel("gemini", "nonexistent-model"), false);
});

// ============================================================================
// 2. Multi-Key Validation & Zero Raw Secret Enforcement
// ============================================================================

test("validateProviderKeyInput supports custom multi-key names and blocks raw secrets or secret fields", () => {
  const validResult = validateProviderKeyInput({
    provider: "gemini",
    displayName: "Gemini Free - Konto A",
    accountLabel: "Konto A",
    projectLabel: "gcp-project-a",
    environment: "production",
    usageRole: "primary",
    secretReference: "cf-secrets-store://SS_GEMINI_PRIMARY",
    secretBindingName: "SS_GEMINI_PRIMARY",
    quotaScope: "project",
    quotaGroupId: "gcp-project-a",
    quotaGroupLabel: "GCP Project A",
    enabled: true,
    isPrimary: true,
    priority: 1,
    allowedModels: ["gemini-2.5-flash", "gemini-2.5-pro"],
    notes: "Primary production pool",
  });
  assert.equal(validResult.ok, true);
  if (validResult.ok) {
    assert.equal(validResult.data.displayName, "Gemini Free - Konto A");
    assert.equal(validResult.data.quotaGroupId, "gcp-project-a");
    assert.deepEqual(validResult.data.allowedModels, ["gemini-2.5-flash", "gemini-2.5-pro"]);
  }

  // Rejects raw secret field names even nested
  const forbiddenField = assertNoSecretFields({
    displayName: "Test",
    apiKey: "should-never-pass",
  });
  assert.equal(forbiddenField.ok, false);

  const nestedForbidden = assertNoSecretFields({
    metadata: { rawCredential: "abc" },
  });
  assert.equal(nestedForbidden.ok, false);

  // Rejects raw API key patterns inside notes / displayName / accountLabel
  assert.equal(containsRawSecretPattern("AIzaSyDummyKeyValue12345678901234567890"), true);
  assert.equal(containsRawSecretPattern("gsk_dummy1234567890123456789012345678"), true);
  assert.equal(containsRawSecretPattern("sk-or-v1-12345678901234567890123456789012"), true);
  assert.equal(containsRawSecretPattern("Gemini Free - Konto A"), false);

  const leakedInNotes = validateProviderKeyInput({
    provider: "gemini",
    displayName: "Gemini Key",
    accountLabel: "Konto A",
    projectLabel: "proj-a",
    environment: "production",
    usageRole: "primary",
    secretReference: "cf-secrets-store://SS_GEMINI_PRIMARY",
    secretBindingName: "SS_GEMINI_PRIMARY",
    quotaScope: "project",
    quotaGroupId: "gcp-a",
    quotaGroupLabel: "GCP A",
    enabled: true,
    isPrimary: false,
    priority: 1,
    allowedModels: ["gemini-2.5-flash"],
    notes: "Backup key AIzaSyDummyKeyValue12345678901234567890",
  });
  assert.equal(leakedInNotes.ok, false);

  // Rejects non-allowlisted binding name
  const badBinding = validateProviderKeyInput({
    provider: "groq",
    displayName: "Groq Custom",
    accountLabel: "Org 1",
    projectLabel: "p1",
    environment: "production",
    usageRole: "backup",
    secretReference: "CUSTOM_UNLISTED_KEY",
    secretBindingName: "CUSTOM_UNLISTED_KEY",
    quotaScope: "organization",
    quotaGroupId: "groq-1",
    quotaGroupLabel: "Groq 1",
    enabled: true,
    isPrimary: false,
    priority: 2,
    allowedModels: [],
  });
  assert.equal(badBinding.ok, false);

  // Rejects Cloudflare Workers AI with wrong binding
  const badCfBinding = validateProviderKeyInput({
    provider: "cloudflare_workers_ai",
    displayName: "CF AI",
    accountLabel: "CF",
    projectLabel: "cf",
    environment: "production",
    usageRole: "primary",
    secretReference: "AI_GEMINI_KEY_1",
    secretBindingName: "AI_GEMINI_KEY_1",
    quotaScope: "account",
    quotaGroupId: "cf-acct",
    quotaGroupLabel: "CF Account",
    enabled: true,
    isPrimary: true,
    priority: 1,
    allowedModels: [],
  });
  assert.equal(badCfBinding.ok, false);
});

// ============================================================================
// 3. Atomic Primary Key Switch & Honest Key Status Lifecycle
// ============================================================================

test("Atomic primary key switch prevents duplicate primaries per (provider, environment) and enforces honest statuses", () => {
  const k1 = makeKeyRecord({
    id: "g-1",
    provider: "gemini",
    environment: "production",
    isPrimary: true,
    priority: 1,
  });
  const k2 = makeKeyRecord({
    id: "g-2",
    provider: "gemini",
    environment: "production",
    displayName: "Gemini Paid - Backup",
    secretBindingName: "AI_GEMINI_KEY_2",
    isPrimary: false,
    priority: 2,
  });
  const kStaging = makeKeyRecord({
    id: "g-stg",
    provider: "gemini",
    environment: "staging",
    displayName: "Gemini Staging",
    secretBindingName: "AI_GEMINI_KEY_3",
    isPrimary: true,
    priority: 1,
  });

  // Switch primary in production from g-1 to g-2
  const switched = applyAtomicPrimaryKey([k1, k2, kStaging], "g-2", "2026-12-24T13:00:00.000Z");
  assert.equal(switched.ok, true);
  if (switched.ok) {
    const prodPrimaries = switched.next.filter(
      (r) => r.provider === "gemini" && r.environment === "production" && r.isPrimary
    );
    assert.equal(prodPrimaries.length, 1);
    assert.equal(prodPrimaries[0].id, "g-2");
    assert.deepEqual(switched.demotedIds, ["g-1"]);
    // Staging primary remains unaffected
    assert.equal(switched.next.find((r) => r.id === "g-stg")?.isPrimary, true);
  }

  // Upsert a new primary key in production demotes existing primary atomically
  const k3 = makeKeyRecord({
    id: buildKeyProfileId("gemini", "Gemini Paid Primary", 1700000000000),
    provider: "gemini",
    environment: "production",
    secretBindingName: "AI_GEMINI_KEY_4",
    isPrimary: true,
    priority: 1,
  });
  const upserted = upsertProviderKeyRecord([k1, k2, kStaging], k3);
  const prodPrimariesAfterUpsert = upserted.filter(
    (r) => r.provider === "gemini" && r.environment === "production" && r.isPrimary
  );
  assert.equal(prodPrimariesAfterUpsert.length, 1);
  assert.equal(prodPrimariesAfterUpsert[0].id, k3.id);

  // Archiving a primary key clears isPrimary and sets enabled=false
  const archived = transitionProviderKeyState(k1, "archive", true, "2026-12-24T13:05:00.000Z");
  assert.equal(archived.status, "archived");
  assert.equal(archived.enabled, false);
  assert.equal(archived.isPrimary, false);

  // Cannot promote archived key to primary
  const promoteArchived = applyAtomicPrimaryKey([archived, k2], "g-1");
  assert.equal(promoteArchived.ok, false);

  // Reactivate with missing binding yields missing_secret (honest, never instant active)
  const reactivatedMissing = transitionProviderKeyState(archived, "reactivate", false);
  assert.equal(reactivatedMissing.enabled, true);
  assert.equal(reactivatedMissing.status, "missing_secret");

  // Honest status derivation: metadata without binding is missing_secret, never active
  const untestedKey = makeKeyRecord({
    enabled: true,
    status: "pending_configuration",
    lastConnectionTestStatus: "not_tested",
  });
  assert.equal(deriveEffectiveKeyStatus(untestedKey, false), "missing_secret");
  assert.equal(deriveEffectiveKeyStatus(untestedKey, null), "pending_configuration");
  assert.equal(deriveEffectiveKeyStatus(untestedKey, true), "configured");
  assert.equal(
    deriveEffectiveKeyStatus(
      makeKeyRecord({ lastConnectionTestStatus: "connected" }),
      true
    ),
    "active"
  );
  assert.equal(
    deriveEffectiveKeyStatus(
      makeKeyRecord({ lastConnectionTestStatus: "rate_limited" }),
      true
    ),
    "rate_limited"
  );
  assert.equal(
    deriveEffectiveKeyStatus(
      makeKeyRecord({ lastConnectionTestStatus: "authentication_failed" }),
      true
    ),
    "authentication_failed"
  );

  // Quota Group summaries correctly detect shared quotas across multiple keys
  const sharedKeys = [
    makeKeyRecord({ id: "a", quotaGroupId: "gcp-shared", quotaGroupLabel: "GCP Shared" }),
    makeKeyRecord({ id: "b", quotaGroupId: "gcp-shared", quotaGroupLabel: "GCP Shared", isPrimary: false }),
    makeKeyRecord({ id: "c", quotaGroupId: "gcp-other", quotaGroupLabel: "GCP Other", isPrimary: false }),
  ];
  const groups = buildQuotaGroupSummaries(sharedKeys);
  const sharedGroup = groups.find((g) => g.quotaGroupId === "gcp-shared");
  assert.ok(sharedGroup);
  assert.equal(sharedGroup.keyIds.length, 2);
  assert.equal(sharedGroup.activeKeyCount, 2);
});

// ============================================================================
// 4. Routing & Quota-Aware Safe Fallback Engine
// ============================================================================

test("Routing selects primary/priority keys, enforces model allowlists, and respects shared Quota Groups", () => {
  const keys: ProviderKeyRecord[] = [
    makeKeyRecord({
      id: "gem-primary-projA",
      provider: "gemini",
      secretBindingName: "AI_GEMINI_KEY_1",
      quotaGroupId: "gcp-proj-a",
      isPrimary: true,
      priority: 1,
      allowedModels: ["gemini-2.5-flash"],
    }),
    makeKeyRecord({
      id: "gem-backup-same-projA",
      provider: "gemini",
      secretBindingName: "AI_GEMINI_KEY_2",
      quotaGroupId: "gcp-proj-a", // SAME Google Cloud project as primary!
      isPrimary: false,
      priority: 2,
      allowedModels: ["gemini-2.5-flash"],
    }),
    makeKeyRecord({
      id: "gem-backup-projB",
      provider: "gemini",
      secretBindingName: "AI_GEMINI_KEY_3",
      quotaGroupId: "gcp-proj-b", // INDEPENDENT project
      isPrimary: false,
      priority: 3,
      allowedModels: ["gemini-2.5-flash"],
    }),
    makeKeyRecord({
      id: "gem-disabled",
      provider: "gemini",
      secretBindingName: "AI_GEMINI_KEY_4",
      quotaGroupId: "gcp-proj-c",
      enabled: false,
      status: "disabled",
      isPrimary: false,
      priority: 4,
      allowedModels: ["gemini-2.5-flash"],
    }),
    makeKeyRecord({
      id: "groq-fallback",
      provider: "groq",
      secretBindingName: "AI_GROQ_KEY_1",
      quotaScope: "organization",
      quotaGroupId: "groq-org-1",
      isPrimary: true,
      priority: 1,
      allowedModels: [],
    }),
  ];

  const bindingAvailability: Record<string, boolean> = {
    AI_GEMINI_KEY_1: true,
    AI_GEMINI_KEY_2: true,
    AI_GEMINI_KEY_3: true,
    AI_GEMINI_KEY_4: true,
    AI_GROQ_KEY_1: true,
  };

  const plan = selectProviderKeyRoute(keys, bindingAvailability, {}, {
    preferredProvider: "gemini",
    environment: "production",
    model: "gemini-2.5-flash",
    allowSameProviderFallback: true,
    allowCrossProviderFallback: true,
    fallbackProviders: ["groq"],
    maxAttempts: 3,
  });

  assert.equal(plan.ok, true);
  assert.equal(plan.candidates[0]?.key.id, "gem-primary-projA");
  assert.ok(plan.rejected.some((r) => r.keyId === "gem-disabled" && r.reason === "disabled"));
  assert.ok(plan.candidates.some((c) => c.key.id === "gem-backup-projB"));

  // CRITICAL: On HTTP 429 on gem-primary-projA, fallback MUST NOT hop to gem-backup-same-projA (same quotaGroupId)!
  const sameProjCandidate = {
    key: keys[1],
    isFallback: true,
    reason: "priority_order" as const,
  };
  const indepCandidate = {
    key: keys[2],
    isFallback: true,
    reason: "independent_quota_fallback" as const,
  };
  const after429 = evaluateFallbackTransition({
    current: plan.candidates[0],
    remainingCandidates: [sameProjCandidate, indepCandidate],
    errorKind: "http_429",
    attemptIndex: 0,
    maxAttempts: 3,
  });
  assert.equal(after429.shouldFallbackToNextKey, true);
  assert.equal(after429.nextCandidate?.key.id, "gem-backup-projB");

  // If ONLY a same-quota-group key remains after 429, fallback MUST be blocked
  const blockedSameGroup429 = evaluateFallbackTransition({
    current: plan.candidates[0],
    remainingCandidates: [sameProjCandidate],
    errorKind: "http_429",
    attemptIndex: 0,
    maxAttempts: 3,
  });
  assert.equal(blockedSameGroup429.shouldFallbackToNextKey, false);
  assert.equal(blockedSameGroup429.shouldRetrySameKey, false);

  // CRITICAL: On 401/403/invalid_key/policy_violation, NEVER retry or loop
  for (const fatalError of ["http_401", "http_403", "invalid_key", "policy_violation"] as const) {
    const decision = evaluateFallbackTransition({
      current: plan.candidates[0],
      remainingCandidates: [indepCandidate],
      errorKind: fatalError,
      attemptIndex: 0,
      maxAttempts: 3,
    });
    assert.equal(decision.shouldRetrySameKey, false, `Must not retry ${fatalError}`);
    assert.equal(decision.shouldFallbackToNextKey, false, `Must not fallback on ${fatalError}`);
  }

  // Transient 5xx applies bounded exponential backoff
  const after5xx = evaluateFallbackTransition({
    current: plan.candidates[0],
    remainingCandidates: [indepCandidate],
    errorKind: "http_5xx",
    attemptIndex: 0,
    maxAttempts: 3,
  });
  assert.ok(after5xx.backoffMs > 0 && after5xx.backoffMs <= 4000);
  assert.equal(after5xx.shouldFallbackToNextKey || after5xx.shouldRetrySameKey, true);

  // When quota group gcp-proj-a is already exhausted in runtime state, both keys in gcp-proj-a are rejected
  const planWithExhaustedGroup = selectProviderKeyRoute(
    keys,
    bindingAvailability,
    {
      "gcp-proj-a": { exhausted: true },
    },
    {
      preferredProvider: "gemini",
      environment: "production",
      model: "gemini-2.5-flash",
      allowSameProviderFallback: true,
      allowCrossProviderFallback: false,
    }
  );
  assert.equal(planWithExhaustedGroup.candidates[0]?.key.id, "gem-backup-projB");
  assert.ok(
    planWithExhaustedGroup.rejected.some(
      (r) => r.keyId === "gem-primary-projA" && r.reason === "quota_group_exhausted"
    )
  );
  assert.ok(
    planWithExhaustedGroup.rejected.some(
      (r) => r.keyId === "gem-backup-same-projA" && r.reason === "quota_group_exhausted"
    )
  );
});

// ============================================================================
// 5. Cloudflare Secrets Store / Worker Secret / Native AI Binding Resolver
// ============================================================================

test("Secret binding resolver supports Cloudflare Secrets Store async .get(), Worker env, and native env.AI without leaking values", async () => {
  const cfEnv = {
    SS_GEMINI_PRIMARY: {
      get: async () => "secret-gemini-value-never-returned-in-inspection",
    },
    GROQ_API_KEY_PRIMARY: "secret-groq-worker-env",
    AI: {
      run: async () => ({ response: "ok" }),
    },
    UNLISTED_SECRET: "must-never-be-read",
  };

  // Inspection returns ONLY presence metadata, NEVER secret values
  const inspected = await inspectAllAllowlistedBindings({ cfEnv, processEnv: {} });
  assert.equal(inspected.length, ALLOWLISTED_SECRET_BINDINGS.length);
  const serialized = JSON.stringify(inspected);
  assert.equal(serialized.includes("secret-gemini-value"), false);
  assert.equal(serialized.includes("secret-groq-worker-env"), false);
  assert.equal(serialized.includes("must-never-be-read"), false);

  const geminiInfo = inspected.find((b) => b.bindingName === "SS_GEMINI_PRIMARY")!;
  assert.equal(geminiInfo.available, true);
  assert.equal(geminiInfo.runtimeSource, "cloudflare_secrets_store");

  const groqInfo = inspected.find((b) => b.bindingName === "GROQ_API_KEY_PRIMARY")!;
  assert.equal(groqInfo.available, true);
  assert.equal(groqInfo.runtimeSource, "worker_env");

  const cfAiInfo = inspected.find((b) => b.bindingName === "AI")!;
  assert.equal(cfAiInfo.available, true);
  assert.equal(cfAiInfo.runtimeSource, "cloudflare_ai_binding");

  const missingInfo = inspected.find((b) => b.bindingName === "SS_OPENROUTER_PRIMARY")!;
  assert.equal(missingInfo.available, false);
  assert.equal(missingInfo.runtimeSource, "missing");

  // Unknown binding rejected
  assert.equal(await inspectAllowlistedBinding("UNLISTED_SECRET", { cfEnv }), null);

  // Server-side handle resolution enforces provider match and allowlist
  const resolvedGemini = await resolveAllowlistedSecretHandle("gemini", "SS_GEMINI_PRIMARY", { cfEnv });
  assert.equal(resolvedGemini.ok, true);
  if (resolvedGemini.ok && resolvedGemini.kind === "api_key") {
    assert.equal(resolvedGemini.runtimeSource, "cloudflare_secrets_store");
    assert.equal(resolvedGemini.secretValue, "secret-gemini-value-never-returned-in-inspection");
  }

  const wrongProvider = await resolveAllowlistedSecretHandle("groq", "SS_GEMINI_PRIMARY", { cfEnv });
  assert.equal(wrongProvider.ok, false);
  if (!wrongProvider.ok) {
    assert.equal(wrongProvider.reason, "PROVIDER_MISMATCH");
  }

  const resolvedCfAi = await resolveAllowlistedSecretHandle("cloudflare_workers_ai", "AI", { cfEnv });
  assert.equal(resolvedCfAi.ok, true);
  if (resolvedCfAi.ok) {
    assert.equal(resolvedCfAi.kind, "cloudflare_ai_binding");
  }
});

// ============================================================================
// 6. Limits Manager & Honest Usage Ledger
// ============================================================================

test("Limits Manager rejects NaN/Infinity/negative/daily>monthly and Usage Ledger reports honest empty/actual/estimated data", () => {
  const defaultValidation = validateAiSystemLimits(DEFAULT_AI_SYSTEM_LIMITS, "admin-uid");
  assert.equal(defaultValidation.ok, true);
  assert.ok(LIMIT_FIELD_DESCRIPTORS.length >= 6);
  assert.ok(LIMIT_FIELD_DESCRIPTORS.every((f) => f.activationState === "configured_for_future_runtime"));

  // Rejects NaN, Infinity, negative, floats, and daily > monthly
  assert.equal(
    validateAiSystemLimits({ ...DEFAULT_AI_SYSTEM_LIMITS, globalDailyRequests: Number.NaN }, "admin-uid").ok,
    false
  );
  assert.equal(
    validateAiSystemLimits(
      { ...DEFAULT_AI_SYSTEM_LIMITS, globalMonthlyRequests: Number.POSITIVE_INFINITY },
      "admin-uid"
    ).ok,
    false
  );
  assert.equal(
    validateAiSystemLimits({ ...DEFAULT_AI_SYSTEM_LIMITS, requestsPerMinute: -5 }, "admin-uid").ok,
    false
  );
  assert.equal(
    validateAiSystemLimits({ ...DEFAULT_AI_SYSTEM_LIMITS, futureUserDailyRequests: 12.5 }, "admin-uid").ok,
    false
  );
  assert.equal(
    validateAiSystemLimits(
      {
        ...DEFAULT_AI_SYSTEM_LIMITS,
        globalDailyRequests: 5000,
        globalMonthlyRequests: 1000,
      },
      "admin-uid"
    ).ok,
    false
  );

  // Zero cap blocks safely (no divide-by-zero)
  const zeroQuota = evaluateQuotaSnapshot({ used: 0, limit: 0 });
  assert.equal(zeroQuota.allowed, false);
  assert.equal(zeroQuota.reason, "LIMIT_SET_TO_ZERO");

  const normalQuota = evaluateQuotaSnapshot({ used: 85, limit: 100 });
  assert.equal(normalQuota.allowed, true);
  assert.equal(normalQuota.remaining, 15);
  assert.equal(normalQuota.reason, null);

  // Honest empty usage ledger -> zero fake numbers, label = "No data"
  const emptySummary = aggregateUsageLedger([], "today", Date.parse("2026-12-24T15:00:00.000Z"));
  assert.equal(emptySummary.hasData, false);
  assert.equal(emptySummary.dataSourceLabel, "No data");
  assert.equal(emptySummary.totalRequests, 0);
  assert.equal(emptySummary.estimatedCostUsd, null);

  // Actual + Estimated rows aggregate accurately with pricing version
  const sampleUsage: UsageLedgerEntry[] = [
    {
      requestId: "u1",
      providerKeyId: "key-1",
      quotaGroupId: "gcp-a",
      provider: "gemini",
      model: "gemini-2.5-flash",
      assistantId: null,
      userUid: "admin-1",
      requestType: "assistant_chat",
      dataSource: "provider_actual",
      inputTokens: 1000,
      outputTokens: 500,
      totalTokens: 1500,
      latencyMs: 320,
      status: "ok",
      errorCode: null,
      createdAt: "2026-12-24T13:00:00.000Z",
      estimatedCostUsd: 0.00155,
      pricingVersion: AI_PROVIDER_PRICING_VERSION,
    },
    {
      requestId: "u2",
      providerKeyId: "key-cf",
      quotaGroupId: "cf-acct",
      provider: "cloudflare_workers_ai",
      model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      assistantId: null,
      userUid: "admin-1",
      requestType: "assistant_chat",
      dataSource: "estimated",
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      latencyMs: 410,
      status: "rate_limited",
      errorCode: "RATE_LIMIT",
      createdAt: "2026-12-24T14:00:00.000Z",
      estimatedCostUsd: 0,
      pricingVersion: AI_PROVIDER_PRICING_VERSION,
    },
  ];
  const populated = aggregateUsageLedger(sampleUsage, "today", Date.parse("2026-12-24T15:00:00.000Z"));
  assert.equal(populated.hasData, true);
  assert.equal(populated.totalRequests, 2);
  assert.equal(populated.errorCount, 1);
  assert.equal(populated.totalTokens, 1500);
  assert.equal(populated.byProvider.length, 2);
});

// ============================================================================
// 7. Server-Side Admin API Handlers (Auth, CSRF, SSRF, Zero-Token Tests)
// ============================================================================

test("Admin AI Providers API enforces RS256 admin auth, CSRF Origin, SSRF block, and zero-token mocked provider tests", async () => {
  const fixture = await createAdminAuthFixture();

  // Origin check
  assert.equal(
    isTrustedAdminOrigin(
      new Request("https://calcupdf.com/api/admin/ai-providers/test", {
        method: "POST",
        headers: { origin: "https://calcupdf.com", host: "calcupdf.com" },
      }),
      fixture.env
    ),
    true
  );
  assert.equal(
    isTrustedAdminOrigin(
      new Request("https://calcupdf.com/api/admin/ai-providers/test", {
        method: "POST",
        headers: { origin: "https://evil.example", host: "calcupdf.com" },
      }),
      fixture.env
    ),
    false
  );

  // 1. Unauthenticated GET -> 401 + noindex + no-store
  const unauthGet = await handleAdminProvidersGet(
    new Request("https://calcupdf.com/api/admin/ai-providers", { method: "GET" }),
    { env: fixture.env, nowMs: fixture.nowMs, jwksOverride: fixture.jwksOverride }
  );
  assert.equal(unauthGet.status, 401);
  assert.equal(unauthGet.headers.get("X-Robots-Tag"), "noindex, nofollow");
  assert.match(unauthGet.headers.get("Cache-Control") || "", /no-store/);

  // 2. Non-admin authenticated GET -> 403
  const nonAdminGet = await handleAdminProvidersGet(
    new Request("https://calcupdf.com/api/admin/ai-providers", {
      method: "GET",
      headers: { Authorization: `Bearer ${fixture.nonAdminToken}` },
    }),
    { env: fixture.env, nowMs: fixture.nowMs, jwksOverride: fixture.jwksOverride }
  );
  assert.equal(nonAdminGet.status, 403);

  // 3. Authenticated Admin GET -> 200 with providers, models, bindings, zero secrets
  const cfEnv = {
    SS_GEMINI_PRIMARY: { get: async () => "AIzaSySuperSecretTestValue1234567890123" },
    GROQ_API_KEY_PRIMARY: "gsk_superSecretGroqValue123456789012345",
    OPENROUTER_API_KEY: "sk-or-v1-superSecretOpenRouterValue1234567890",
    AI: { run: async () => ({ response: "ok" }) },
  };
  const adminGet = await handleAdminProvidersGet(
    new Request("https://calcupdf.com/api/admin/ai-providers", {
      method: "GET",
      headers: { Authorization: `Bearer ${fixture.adminToken}` },
    }),
    { env: fixture.env, nowMs: fixture.nowMs, jwksOverride: fixture.jwksOverride, cfEnv }
  );
  assert.equal(adminGet.status, 200);
  const getJsonText = await adminGet.text();
  assert.equal(getJsonText.includes("SuperSecret"), false);
  assert.equal(getJsonText.includes("gsk_"), false);
  assert.equal(getJsonText.includes("sk-or-v1"), false);
  const getJson = JSON.parse(getJsonText);
  assert.equal(getJson.ok, true);
  assert.equal(getJson.providers.length, 4);
  assert.ok(getJson.bindings.some((b: BindingRuntimeInfo) => b.bindingName === "SS_GEMINI_PRIMARY" && b.available));

  // 4. POST /test rejects untrusted Origin (CSRF) -> 403
  const csrfRes = await handleAdminProviderTestPost(
    new Request("https://calcupdf.com/api/admin/ai-providers/test", {
      method: "POST",
      headers: {
        Origin: "https://attacker.invalid",
        Host: "calcupdf.com",
        "Content-Type": "application/json",
        Authorization: `Bearer ${fixture.adminToken}`,
      },
      body: JSON.stringify({ provider: "gemini", bindingName: "SS_GEMINI_PRIMARY" }),
    }),
    { env: fixture.env, nowMs: fixture.nowMs, jwksOverride: fixture.jwksOverride, cfEnv }
  );
  assert.equal(csrfRes.status, 403);

  // 5. POST /test rejects SSRF baseUrl override & raw apiKey -> 400
  const ssrfRes = await handleAdminProviderTestPost(
    new Request("https://calcupdf.com/api/admin/ai-providers/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fixture.adminToken}`,
      },
      body: JSON.stringify({
        provider: "gemini",
        bindingName: "SS_GEMINI_PRIMARY",
        baseUrl: "http://169.254.169.254/latest/meta-data",
      }),
    }),
    { env: fixture.env, nowMs: fixture.nowMs, jwksOverride: fixture.jwksOverride, cfEnv }
  );
  assert.equal(ssrfRes.status, 400);

  const rawKeyRes = await handleAdminProviderTestPost(
    new Request("https://calcupdf.com/api/admin/ai-providers/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fixture.adminToken}`,
      },
      body: JSON.stringify({
        provider: "gemini",
        bindingName: "SS_GEMINI_PRIMARY",
        apiKey: "AIzaSyForbiddenRawKey",
      }),
    }),
    { env: fixture.env, nowMs: fixture.nowMs, jwksOverride: fixture.jwksOverride, cfEnv }
  );
  assert.equal(rawKeyRes.status, 400);

  // 6. POST /test Gemini zero-token GET /v1beta/models?pageSize=1 using header x-goog-api-key (not URL query)
  let capturedGeminiUrl = "";
  let capturedGeminiMethod = "";
  let capturedGeminiKeyHeader = "";
  const geminiTestRes = await handleAdminProviderTestPost(
    new Request("https://calcupdf.com/api/admin/ai-providers/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fixture.adminToken}`,
      },
      body: JSON.stringify({ provider: "gemini", bindingName: "SS_GEMINI_PRIMARY" }),
    }),
    {
      env: fixture.env,
      nowMs: fixture.nowMs,
      jwksOverride: fixture.jwksOverride,
      cfEnv,
      providerFetchImpl: async (url, init) => {
        capturedGeminiUrl = String(url);
        capturedGeminiMethod = init?.method || "GET";
        capturedGeminiKeyHeader = new Headers(init?.headers).get("x-goog-api-key") || "";
        return new Response(JSON.stringify({ models: [{ name: "models/gemini-2.5-flash" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    }
  );
  assert.equal(geminiTestRes.status, 200);
  const geminiTestBody = await geminiTestRes.json();
  assert.equal(geminiTestBody.result.status, "connected");
  assert.equal(geminiTestBody.result.consumesTokens, false);
  assert.equal(capturedGeminiMethod, "GET");
  assert.equal(capturedGeminiUrl, "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1");
  assert.equal(capturedGeminiUrl.includes("AIza"), false); // Key NEVER in URL
  assert.equal(capturedGeminiKeyHeader, "AIzaSySuperSecretTestValue1234567890123");

  // 7. POST /test OpenRouter zero-token GET /api/v1/key parses safe key metadata without leaking secret
  const orTestRes = await handleAdminProviderTestPost(
    new Request("https://calcupdf.com/api/admin/ai-providers/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fixture.adminToken}`,
      },
      body: JSON.stringify({ provider: "openrouter", bindingName: "OPENROUTER_API_KEY" }),
    }),
    {
      env: fixture.env,
      nowMs: fixture.nowMs,
      jwksOverride: fixture.jwksOverride,
      cfEnv,
      providerFetchImpl: async (url) => {
        assert.equal(String(url), "https://openrouter.ai/api/v1/key");
        return new Response(
          JSON.stringify({
            data: {
              label: "or-prod-key",
              usage: 1.25,
              limit: 20,
              limit_remaining: 18.75,
              is_free_tier: false,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      },
    }
  );
  assert.equal(orTestRes.status, 200);
  const orBody = await orTestRes.json();
  assert.equal(orBody.result.status, "connected");
  assert.equal(orBody.result.providerMetadata.keyLimitUsd, 20);
  assert.equal(orBody.result.providerMetadata.keyLimitRemainingUsd, 18.75);

  // 8. POST /test Groq HTTP 401 maps to authentication_failed and NEVER leaks raw upstream body
  const groq401Res = await handleAdminProviderTestPost(
    new Request("https://calcupdf.com/api/admin/ai-providers/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fixture.adminToken}`,
      },
      body: JSON.stringify({ provider: "groq", bindingName: "GROQ_API_KEY_PRIMARY" }),
    }),
    {
      env: fixture.env,
      nowMs: fixture.nowMs,
      jwksOverride: fixture.jwksOverride,
      cfEnv,
      providerFetchImpl: async () =>
        new Response(JSON.stringify({ error: "SENSITIVE_UPSTREAM_DUMP_XYZ" }), { status: 401 }),
    }
  );
  const groq401Text = await groq401Res.text();
  assert.equal(groq401Text.includes("SENSITIVE_UPSTREAM_DUMP_XYZ"), false);
  assert.equal(JSON.parse(groq401Text).result.status, "authentication_failed");

  // 9. POST /test Cloudflare Workers AI binding check consumes zero Neurons
  const cfTestRes = await handleAdminProviderTestPost(
    new Request("https://calcupdf.com/api/admin/ai-providers/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fixture.adminToken}`,
      },
      body: JSON.stringify({ provider: "cloudflare_workers_ai", bindingName: "AI" }),
    }),
    { env: fixture.env, nowMs: fixture.nowMs, jwksOverride: fixture.jwksOverride, cfEnv }
  );
  const cfBody = await cfTestRes.json();
  assert.equal(cfBody.result.status, "connected");
  assert.equal(cfBody.result.consumesTokens, false);

  // 10. POST /validate validates key profile and limits, rejecting secret payloads
  const valOk = await handleAdminProviderValidatePost(
    new Request("https://calcupdf.com/api/admin/ai-providers/validate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fixture.adminToken}`,
      },
      body: JSON.stringify({
        operation: "validate_key",
        payload: {
          provider: "openrouter",
          displayName: "OpenRouter - Free Fallback",
          accountLabel: "OR Account",
          projectLabel: "calcupdf-or",
          environment: "production",
          usageRole: "backup",
          secretReference: "cf-binding://OPENROUTER_API_KEY",
          secretBindingName: "OPENROUTER_API_KEY",
          quotaScope: "account",
          quotaGroupId: "or-acct-1",
          quotaGroupLabel: "OpenRouter Account 1",
          enabled: true,
          isPrimary: false,
          priority: 2,
          allowedModels: ["meta-llama/llama-3.3-70b-instruct"],
        },
      }),
    }),
    { env: fixture.env, nowMs: fixture.nowMs, jwksOverride: fixture.jwksOverride, cfEnv }
  );
  assert.equal(valOk.status, 200);
  const valOkJson = await valOk.json();
  assert.equal(valOkJson.ok, true);
  assert.equal(valOkJson.bindingAvailable, true);

  const valLimitsBad = await handleAdminProviderValidatePost(
    new Request("https://calcupdf.com/api/admin/ai-providers/validate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fixture.adminToken}`,
      },
      body: JSON.stringify({
        operation: "validate_limits",
        payload: {
          ...DEFAULT_AI_SYSTEM_LIMITS,
          globalDailyRequests: 10000,
          globalMonthlyRequests: 500,
        },
      }),
    }),
    { env: fixture.env, nowMs: fixture.nowMs, jwksOverride: fixture.jwksOverride, cfEnv }
  );
  assert.equal(valLimitsBad.status, 400);
});

// ============================================================================
// 8. Regression Checks: Lisek AI Isolation & Zero Long Dashes
// ============================================================================

test("Lisek AI route remains completely untouched and Phase 19 files contain zero U+2013/U+2014 dashes", () => {
  const root = process.cwd();
  const lisekRoute = fs.readFileSync(path.join(root, "src/app/api/ai/route.ts"), "utf8");
  assert.ok(lisekRoute.includes("GEMINI_API_KEY"));
  assert.ok(lisekRoute.includes("GROQ_API_KEY"));
  assert.ok(lisekRoute.includes("gemini-flash-lite-latest"));
  assert.ok(lisekRoute.includes("openai/gpt-oss-20b"));

  const phase19Files = [
    "src/lib/aiProviderRegistry.ts",
    "src/lib/aiProviderManagerTypes.ts",
    "src/lib/aiProviderRouting.ts",
    "src/lib/aiProviderLimits.ts",
    "src/lib/aiProviderSecrets.ts",
    "src/lib/aiProviderAdminHandler.ts",
    "src/lib/aiProviderFirestore.ts",
    "src/components/AdminAiKeyFormDrawer.tsx",
    "src/components/AdminAiProviderManager.tsx",
    "src/app/api/admin/ai-providers/route.ts",
    "src/app/api/admin/ai-providers/test/route.ts",
    "src/app/api/admin/ai-providers/validate/route.ts",
  ];

  for (const rel of phase19Files) {
    const content = fs.readFileSync(path.join(root, rel), "utf8");
    assert.equal(content.includes("\u2013"), false, `Found U+2013 en-dash in ${rel}`);
    assert.equal(content.includes("\u2014"), false, `Found U+2014 em-dash in ${rel}`);
  }
});
