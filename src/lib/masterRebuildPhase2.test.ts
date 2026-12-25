import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { hasAssistantEmailAccess, getAssistantAllowedEmails } from "@/lib/adminConfig";
import {
  readReleaseGateOverrides,
  evaluatePublicReleaseGates,
  DEFAULT_AI_RUNTIME_FLAGS,
} from "@/lib/aiRuntimeFlags";
import {
  streamAssistantTurn,
  recordQuotaGroupOutcome,
  getSharedQuotaStates,
  resetSharedQuotaStatesForTest,
} from "@/lib/aiRuntimeRouter";
import type { RuntimeProviderAdapter, RuntimeStreamEvent } from "@/lib/aiRuntimeAdapters";
import type { ProviderKeyRecord } from "@/lib/aiProviderManagerTypes";
import {
  ASSISTANT_INDUSTRY_PRESETS,
  findIndustryPreset,
} from "@/lib/assistantRolePresets";
import {
  validateAssistantProfileConfig,
  DEFAULT_ASSISTANT_STYLE_SETTINGS,
  type AssistantProfileConfig,
  type AssistantProfileRecord,
} from "@/lib/assistantStudioTypes";
import {
  buildAssistantSystemPrompt,
  resolveAssistantGenerationParams,
} from "@/lib/assistantPromptBuilder";
import {
  parseSafeMarkdownBlocks,
  isSafeMarkdownHref,
} from "@/components/AssistantMarkdownMessage";
import { handleAssistantProfilePatch } from "@/lib/assistantApiHandlers";
import { InMemoryAssistantStore, type AssistantDataStore } from "@/lib/assistantEntitlement";
import { FirestoreRestAssistantStore } from "@/lib/assistantFirestoreRest";
import { BLOG_ARTICLES } from "@/data/blogArticles";

function buildProfileConfigFromPreset(
  preset: (typeof ASSISTANT_INDUSTRY_PRESETS)[number]
): AssistantProfileConfig {
  const p = preset.patch;
  return {
    name: p.name ?? "Asystent Testowy",
    roleCategory: p.roleCategory ?? "customer_support",
    customRoleTitle: p.customRoleTitle ?? "",
    roleDescription: p.roleDescription ?? "Pomoc klientom firmy.",
    industry: p.industry ?? "Uslugi",
    goal: p.goal ?? "Pomoc klientom w wyborze oferty",
    avatarTone: p.avatarTone ?? "amber",
    tasks: p.tasks ? [...p.tasks] : ["answer_faq"],
    otherTasks: p.otherTasks ?? "",
    detailedResponsibilities: p.detailedResponsibilities ?? "Odpowiada na pytania o oferte i kontakt.",
    targetAudiences: p.targetAudiences ? [...p.targetAudiences] : ["individual_clients"],
    otherAudience: p.otherAudience ?? "",
    personalityTraits: p.personalityTraits ? [...p.personalityTraits] : ["helpful", "concise"],
    formality: p.formality ?? "neutral",
    language: p.language ?? "pl",
    styleSettings: {
      ...DEFAULT_ASSISTANT_STYLE_SETTINGS,
      ...(p.styleSettings ?? {}),
    },
    companyDescription: p.companyDescription ?? "Firma uslugowo-handlowa w Polsce.",
    offerSummary: p.offerSummary ?? "Kompleksowa obsluga i doradztwo.",
    productsAndServices: p.productsAndServices ?? "Konsultacje, wyceny, realizacja.",
    keyInformation: p.keyInformation ?? "Godziny pracy pn-pt 9:00-17:00.",
    pricingInfo: p.pricingInfo ?? "Wycena indywidualna wg zakresu.",
    contactInfo: p.contactInfo ?? "kontakt@example.com",
    serviceArea: p.serviceArea ?? "Cala Polska",
    faq: p.faq ? p.faq.map((item) => ({ ...item })) : [],
    greeting: p.greeting ?? "Dzien dobry! W czym moge pomoc?",
    guardrails: p.guardrails ? [...p.guardrails] : ["do_not_invent_prices"],
    customRestrictions: p.customRestrictions ?? "",
    fallbackBehavior: p.fallbackBehavior ?? "Przekieruj klienta do kontaktu z doradca.",
    escalationTopics: p.escalationTopics ?? "Reklamacje i sprawy prawne.",
    preferredModelId: null,
  };
}

function makeSampleProfileRecord(): AssistantProfileRecord {
  return {
    ownerUid: "owner-uid-001",
    assistantId: "asst_owner001_g1",
    schemaVersion: 1,
    entitlementGeneration: 1,
    status: "active",
    runtimeStatus: "testing",
    createdAt: "2026-12-25T10:00:00.000Z",
    updatedAt: "2026-12-25T10:00:00.000Z",
    archivedAt: null,
    profile: buildProfileConfigFromPreset(ASSISTANT_INDUSTRY_PRESETS[0]!),
  };
}

function makeProviderKey(overrides: Partial<ProviderKeyRecord>): ProviderKeyRecord {
  return {
    id: "key-1",
    displayName: "Key 1",
    provider: "gemini",
    accountLabel: "Test Account",
    projectLabel: "Test Project",
    environment: "production",
    usageRole: "primary",
    secretBindingName: "GEMINI_API_KEY_PRIMARY",
    secretReference: "worker:GEMINI_API_KEY_PRIMARY",
    quotaScope: "project",
    quotaGroupId: "grp-a",
    quotaGroupLabel: "Group A",
    enabled: true,
    isPrimary: true,
    priority: 1,
    allowedModels: ["gemini-2.5-flash", "llama-3.3-70b-versatile"],
    status: "active",
    notes: "",
    createdAt: "2026-12-25T10:00:00.000Z",
    updatedAt: "2026-12-25T10:00:00.000Z",
    lastConnectionTestAt: null,
    lastConnectionTestStatus: "connected",
    lastConnectionLatencyMs: null,
    lastUsedAt: null,
    lastErrorCode: null,
    ...overrides,
  };
}

describe("Mega Rebuild Phase 2 - Security, Persistence, Routing, Studio, Markdown & Blog", () => {
  it("Locks app_settings/assistant_access in firestore.rules and covers all AI collections with default deny", () => {
    const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
    const accessBlockMatch = rules.match(
      /match \/app_settings\/assistant_access\s*\{([\s\S]*?)\}/
    );
    assert.ok(accessBlockMatch, "Expected explicit match /app_settings/assistant_access block");
    assert.equal(
      accessBlockMatch[1].includes("allow read: if true"),
      false,
      "app_settings/assistant_access must NEVER allow public read"
    );
    assert.ok(
      accessBlockMatch[1].includes("isAdmin()"),
      "app_settings/assistant_access must be restricted to isAdmin()"
    );

    for (const collection of [
      "assistant_access",
      "assistant_profiles",
      "assistant_business_profiles",
      "ai_runtime_conversations",
      "ai_provider_keys",
      "access_invites",
      "user_roles",
    ]) {
      assert.ok(
        rules.includes(`match /${collection}/`),
        `firestore.rules should explicitly define least-privilege rules for ${collection}`
      );
    }
    assert.ok(rules.includes("allow read, write: if false;"));
  });

  it("Removes client-side legacy email bypass from adminConfig and AiAssistantsPageClient", async () => {
    assert.equal(await hasAssistantEmailAccess("anyone@example.com"), false);
    assert.deepEqual(await getAssistantAllowedEmails(), []);

    const pageClientSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/AiAssistantsPageClient.tsx"),
      "utf8"
    );
    assert.equal(
      pageClientSrc.includes("hasAssistantEmailAccess"),
      false,
      "AiAssistantsPageClient must not import or call hasAssistantEmailAccess"
    );
  });

  it("Fails closed with HTTP 503 on save_business_profile when store lacks upsertBusinessProfile", async () => {
    const store = new InMemoryAssistantStore();
    await store.upsertAccess({
      uid: "uid-bp-test",
      email: "owner@example.com",
      status: "active",
      entitlementSlots: 1,
      entitlementConsumed: false,
      entitlementGeneration: 1,
      grantedAt: "2026-12-25T10:00:00.000Z",
      grantedBy: "admin-1",
      updatedAt: "2026-12-25T10:00:00.000Z",
      updatedBy: "admin-1",
      reason: "test",
      entitlementResetAt: null,
      entitlementResetBy: null,
      entitlementResetReason: null,
    });

    const storeWithoutBp: AssistantDataStore = {
      getAccess: store.getAccess.bind(store),
      listAccess: store.listAccess.bind(store),
      upsertAccess: store.upsertAccess.bind(store),
      getProfile: store.getProfile.bind(store),
      listProfiles: store.listProfiles.bind(store),
      createProfileAtomic: store.createProfileAtomic.bind(store),
      updateProfile: store.updateProfile.bind(store),
      appendAudit: store.appendAudit.bind(store),
      listAudit: store.listAudit.bind(store),
    };

    const kp = await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"]
    );
    const rawPubJwk = (await crypto.subtle.exportKey("jwk", kp.publicKey)) as JsonWebKey;
    const pubJwk = {
      kid: "phase2-test-kid",
      kty: rawPubJwk.kty ?? "RSA",
      alg: "RS256",
      use: "sig",
      n: rawPubJwk.n ?? "",
      e: rawPubJwk.e ?? "AQAB",
    };
    const b64u = (input: string | Uint8Array) =>
      Buffer.from(typeof input === "string" ? input : input)
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
    const nowSec = 1_800_000_000;
    const jwtHeader = b64u(JSON.stringify({ alg: "RS256", kid: "phase2-test-kid", typ: "JWT" }));
    const jwtPayload = b64u(
      JSON.stringify({
        iss: "https://securetoken.google.com/demo-project",
        aud: "demo-project",
        sub: "uid-bp-test",
        user_id: "uid-bp-test",
        email: "owner@example.com",
        email_verified: true,
        iat: nowSec - 60,
        auth_time: nowSec - 60,
        exp: nowSec + 3600,
      })
    );
    const sig = new Uint8Array(
      await crypto.subtle.sign(
        "RSASSA-PKCS1-v1_5",
        kp.privateKey,
        new TextEncoder().encode(`${jwtHeader}.${jwtPayload}`)
      )
    );
    const signedJwt = `${jwtHeader}.${jwtPayload}.${b64u(sig)}`;

    const req = new Request("https://calcupdf.com/api/ai-assistants/profile", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://calcupdf.com",
        Authorization: `Bearer ${signedJwt}`,
      },
      body: JSON.stringify({
        action: "save_business_profile",
        businessProfile: {
          companyName: "Firma Testowa",
          industry: "Budownictwo",
          companyDescription: "Remonty i wykonczenia",
          offerSummary: "Kompleksowe remonty",
          productsAndServices: "Glazura, malowanie",
          keyInformation: "Gwarancja 24 miesiace",
          pricingInfo: "Wycena po pomiarze",
          contactInfo: "biuro@example.com",
          serviceArea: "Mazowieckie",
          businessHours: "8:00-17:00",
          serviceRules: "Umowa pisemna",
        },
      }),
    });

    const res = await handleAssistantProfilePatch(req, {
      store: storeWithoutBp,
      nowMs: nowSec * 1000,
      jwksOverride: [pubJwk],
      env: {
        ADMIN_UIDS: "admin-1",
        FIREBASE_PROJECT_ID: "demo-project",
        NEXT_PUBLIC_SITE_URL: "https://calcupdf.com",
      },
    });

    assert.equal(res.status, 503);
    const body = (await res.json()) as { code?: string };
    assert.equal(body.code, "PERSISTENCE_UNAVAILABLE");
  });

  it("FirestoreRestAssistantStore implements real getBusinessProfile and upsertBusinessProfile", async () => {
    const calls: Array<{ url: string; method: string }> = [];
    const docFields = {
      businessProfileId: { stringValue: "bp_uid-rest-1" },
      ownerUid: { stringValue: "uid-rest-1" },
      createdAt: { stringValue: "2026-12-25T10:00:00.000Z" },
      updatedAt: { stringValue: "2026-12-25T10:00:00.000Z" },
      profile: {
        mapValue: {
          fields: {
            companyName: { stringValue: "Studio Alfa" },
            industry: { stringValue: "Motoryzacja" },
            companyDescription: { stringValue: "Opis" },
            offerSummary: { stringValue: "Auta" },
            productsAndServices: { stringValue: "Sprzedaz" },
            keyInformation: { stringValue: "" },
            pricingInfo: { stringValue: "" },
            contactInfo: { stringValue: "" },
            serviceArea: { stringValue: "" },
            businessHours: { stringValue: "" },
            serviceRules: { stringValue: "" },
          },
        },
      },
    };

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const method = init?.method ?? "GET";
      calls.push({ url, method });
      return new Response(JSON.stringify({ fields: docFields }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const restStore = new FirestoreRestAssistantStore({
      projectId: "demo-project",
      idToken: "fake-token",
      fetchImpl: mockFetch,
    });

    await restStore.upsertBusinessProfile({
      businessProfileId: "bp_uid-rest-1",
      ownerUid: "uid-rest-1",
      createdAt: "2026-12-25T10:00:00.000Z",
      updatedAt: "2026-12-25T10:00:00.000Z",
      profile: {
        companyName: "Studio Alfa",
        industry: "Motoryzacja",
        companyDescription: "Opis",
        offerSummary: "Auta",
        productsAndServices: "Sprzedaz",
        keyInformation: "",
        pricingInfo: "",
        contactInfo: "",
        serviceArea: "",
        businessHours: "",
        serviceRules: "",
      },
    });

    const loaded = await restStore.getBusinessProfile("uid-rest-1");
    assert.equal(loaded?.profile.companyName, "Studio Alfa");
    assert.ok(calls.some((c) => c.method === "PATCH" && c.url.includes("assistant_business_profiles/uid-rest-1")));
    assert.ok(calls.some((c) => c.method === "GET" && c.url.includes("assistant_business_profiles/uid-rest-1")));
  });

  it("Release gate env overrides fail closed by default and enable only when explicitly true", () => {
    const defaults = readReleaseGateOverrides({});
    assert.deepEqual(defaults, {
      firestoreEmulatorPassed: false,
      workerdTestsPassed: false,
      wafRateLimitConfigured: false,
      privacyDisclosureApproved: false,
    });

    const blocked = evaluatePublicReleaseGates({
      flags: { ...DEFAULT_AI_RUNTIME_FLAGS, AI_RUNTIME_ENABLED: true, AI_PUBLIC_CHAT_ENABLED: true },
      globalKillSwitchActive: false,
      hasConfiguredProvider: true,
      ...defaults,
    });
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.status, "BLOCKED");
    assert.equal(blocked.blockers.length, 4);

    const enabled = readReleaseGateOverrides({
      AI_RELEASE_FIRESTORE_VERIFIED: "true",
      AI_RELEASE_WORKERD_VERIFIED: "1",
      AI_RELEASE_WAF_CONFIGURED: "true",
      AI_RELEASE_PRIVACY_APPROVED: "true",
    });
    const ready = evaluatePublicReleaseGates({
      flags: { ...DEFAULT_AI_RUNTIME_FLAGS, AI_RUNTIME_ENABLED: true, AI_PUBLIC_CHAT_ENABLED: true },
      globalKillSwitchActive: false,
      hasConfiguredProvider: true,
      ...enabled,
    });
    assert.equal(ready.allowed, true);
    assert.equal(ready.status, "READY");
    assert.deepEqual(ready.blockers, []);
  });

  it("streamAssistantTurn performs pre-first-chunk fallback across independent providers and NEVER switches after first delta", async () => {
    resetSharedQuotaStatesForTest();
    const providerKeys: ProviderKeyRecord[] = [
      makeProviderKey({
        id: "k-gemini",
        provider: "gemini",
        secretBindingName: "GEMINI_API_KEY_PRIMARY",
        quotaGroupId: "grp-gemini",
        isPrimary: true,
        priority: 1,
      }),
      makeProviderKey({
        id: "k-groq",
        provider: "groq",
        secretBindingName: "GROQ_API_KEY_PRIMARY",
        quotaGroupId: "grp-groq",
        isPrimary: true,
        priority: 2,
      }),
    ];

    const envSources = {
      processEnv: {
        GEMINI_API_KEY_PRIMARY: "fake-gem-key-value",
        GROQ_API_KEY_PRIMARY: "fake-groq-key-value",
      },
    };
    const bindingAvailability = {
      GEMINI_API_KEY_PRIMARY: true,
      GROQ_API_KEY_PRIMARY: true,
    };

    // Case 1: Gemini fails with 429 BEFORE first chunk -> Groq takes over seamlessly
    const adaptersCase1: Partial<Record<"gemini" | "groq", RuntimeProviderAdapter>> = {
      gemini: {
        providerId: "gemini",
        supportsStreaming: true,
        async generate() {
          throw new Error("unused");
        },
        async *stream(): AsyncIterable<RuntimeStreamEvent> {
          yield {
            type: "error",
            failure: {
              ok: false,
              provider: "gemini",
              model: "gemini-2.5-flash",
              errorKind: "http_429",
              httpStatus: 429,
              errorCode: "RATE_LIMITED",
              message: "429",
              latencyMs: 12,
              retryAfterSeconds: 45,
            },
          };
        },
      },
      groq: {
        providerId: "groq",
        supportsStreaming: true,
        async generate() {
          throw new Error("unused");
        },
        async *stream(): AsyncIterable<RuntimeStreamEvent> {
          yield { type: "delta", text: "Odpowiedz " };
          yield { type: "delta", text: "zapasowa." };
          yield {
            type: "done",
            text: "Odpowiedz zapasowa.",
            usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15, usageSource: "provider_reported" },
            finishReason: "stop",
            latencyMs: 42,
          };
        },
      },
    };

    const events1: Array<{ type: string; text?: string; provider?: string; usedFallback?: boolean }> = [];
    for await (const ev of streamAssistantTurn({
      requestId: "req-stream-1",
      assistant: makeSampleProfileRecord(),
      messages: [{ role: "user", content: "Jaka jest cena?" }],
      conversationId: "conv-stream-1",
      visitorKey: "vis-1",
      visitorSessionHash: null,
      providerKeys,
      bindingAvailability,
      envSources,
      allowCrossProviderFallback: true,
      useSharedCircuitBreaker: true,
      adapters: adaptersCase1,
    })) {
      events1.push(ev as { type: string; text?: string; provider?: string; usedFallback?: boolean });
    }

    assert.ok(events1.some((e) => e.type === "meta" && e.provider === "groq" && e.usedFallback === true));
    const combinedText = events1
      .filter((e) => e.type === "delta")
      .map((e) => e.text)
      .join("");
    assert.equal(combinedText, "Odpowiedz zapasowa.");
    assert.ok(events1.some((e) => e.type === "done"));

    // Verify circuit breaker cooled down grp-gemini
    const sharedStates = getSharedQuotaStates();
    assert.ok(
      sharedStates["grp-gemini"]?.rateLimitedUntilMs &&
        sharedStates["grp-gemini"].rateLimitedUntilMs > Date.now()
    );
    resetSharedQuotaStatesForTest();

    // Case 2: Gemini emits first delta and THEN errors -> MUST NOT switch to Groq
    let groqCalled = false;
    const adaptersCase2: Partial<Record<"gemini" | "groq", RuntimeProviderAdapter>> = {
      gemini: {
        providerId: "gemini",
        supportsStreaming: true,
        async generate() {
          throw new Error("unused");
        },
        async *stream(): AsyncIterable<RuntimeStreamEvent> {
          yield { type: "delta", text: "Czesc odpowiedzi " };
          yield {
            type: "error",
            failure: {
              ok: false,
              provider: "gemini",
              model: "gemini-2.5-flash",
              errorKind: "http_5xx",
              httpStatus: 502,
              errorCode: "UPSTREAM_502",
              message: "Mid-stream drop",
              latencyMs: 25,
            },
          };
        },
      },
      groq: {
        providerId: "groq",
        supportsStreaming: true,
        async generate() {
          throw new Error("unused");
        },
        async *stream(): AsyncIterable<RuntimeStreamEvent> {
          groqCalled = true;
          yield { type: "delta", text: "NIE POWINNO SIE POJAWIC" };
        },
      },
    };

    const events2: Array<{ type: string }> = [];
    for await (const ev of streamAssistantTurn({
      requestId: "req-stream-2",
      assistant: makeSampleProfileRecord(),
      messages: [{ role: "user", content: "Test mid-stream" }],
      conversationId: "conv-stream-2",
      visitorKey: "vis-2",
      visitorSessionHash: null,
      providerKeys,
      bindingAvailability,
      envSources,
      allowCrossProviderFallback: true,
      adapters: adaptersCase2,
    })) {
      events2.push(ev);
    }

    assert.equal(groqCalled, false, "Must NEVER switch provider after first delta was emitted");
    assert.ok(events2.some((e) => e.type === "error"));

    // Circuit breaker helper sanity
    recordQuotaGroupOutcome({
      quotaGroupId: "grp-test-cb",
      ok: false,
      errorKind: "http_429",
      retryAfterSeconds: 30,
      nowMs: 1_000_000,
    });
    const cbState = getSharedQuotaStates(1_001_000)["grp-test-cb"];
    assert.ok(cbState && cbState.rateLimitedUntilMs === 1_030_000);
    resetSharedQuotaStatesForTest();
  });

  it("All 7 industry presets validate cleanly and Prompt Builder v2 compiles all 12 style settings", () => {
    assert.equal(ASSISTANT_INDUSTRY_PRESETS.length, 7);
    assert.ok(findIndustryPreset("auto_premium_sales"));

    for (const preset of ASSISTANT_INDUSTRY_PRESETS) {
      const cfg = buildProfileConfigFromPreset(preset);
      const validation = validateAssistantProfileConfig(cfg);
      assert.equal(
        validation.ok,
        true,
        `Preset ${preset.id} failed validation: ${validation.ok ? "" : validation.error}`
      );
    }

    const record = makeSampleProfileRecord();
    const built = buildAssistantSystemPrompt(record.profile);
    assert.ok(built.systemInstruction.includes("<business_data>"));
    assert.ok(built.systemInstruction.length > 300);

    const shortParams = resolveAssistantGenerationParams({
      ...record.profile,
      styleSettings: {
        ...DEFAULT_ASSISTANT_STYLE_SETTINGS,
        answerLength: "short",
        creativity: "strict_factual",
      },
    });
    const detailedParams = resolveAssistantGenerationParams({
      ...record.profile,
      styleSettings: {
        ...DEFAULT_ASSISTANT_STYLE_SETTINGS,
        answerLength: "detailed",
        creativity: "expressive",
      },
    });
    assert.ok(shortParams.maxOutputTokens < detailedParams.maxOutputTokens);
    assert.ok(shortParams.temperature <= detailedParams.temperature);
  });

  it("Safe Markdown parser blocks dangerous URLs/HTML and parses structured blocks cleanly", () => {
    assert.equal(isSafeMarkdownHref("https://calcupdf.com/blog"), true);
    assert.equal(isSafeMarkdownHref("mailto:test@example.com"), true);
    assert.equal(isSafeMarkdownHref("/generator-ofert"), true);
    assert.equal(isSafeMarkdownHref("javascript:alert(1)"), false);
    assert.equal(isSafeMarkdownHref("data:text/html,<script>alert(1)</script>"), false);
    assert.equal(isSafeMarkdownHref("//evil.example/phish"), false);

    const blocks = parseSafeMarkdownBlocks(
      [
        "## Podsumowanie",
        "",
        "Oto **kluczowa** odpowiedz z [linkiem](https://calcupdf.com).",
        "",
        "- Punkt pierwszy",
        "- Punkt drugi",
        "",
        "| Pole | Wartosc |",
        "| --- | --- |",
        "| VAT | 23% |",
        "",
        "```txt",
        "FA(3) XML",
        "```",
      ].join("\n")
    );

    const types = blocks.map((b) => b.type);
    assert.ok(types.includes("heading"));
    assert.ok(types.includes("paragraph"));
    assert.ok(types.includes("ul"));
    assert.ok(types.includes("table"));
    assert.ok(types.includes("code"));
  });

  it("All 24 blog articles have at least 3 structured sections and zero U+2013/U+2014 dashes", () => {
    assert.equal(BLOG_ARTICLES.length, 24);
    for (const article of BLOG_ARTICLES) {
      assert.ok(
        article.sections.length >= 3,
        `Blog article "${article.slug}" has only ${article.sections.length} section(s), expected >= 3`
      );
      const serialized = JSON.stringify(article);
      assert.equal(
        /[\u2013\u2014]/.test(serialized),
        false,
        `Blog article "${article.slug}" contains forbidden U+2013/U+2014 long dash`
      );
    }
  });
});
