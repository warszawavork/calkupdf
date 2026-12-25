import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { AccessControlStore, type AccessInviteRecord, type UserRoleRecord } from "./accessControl";
import { encodeDocument } from "./assistantFirestoreRest";
import {
  handleAccessInvitesDelete,
  handleAccessInvitesGet,
  handleAccessInvitesPatch,
  handleAccessInvitesPost,
} from "./accessApiHandlers";
import { resolveServerPrincipal, type VerifiedFirebaseToken } from "./adminAuth";
import { getFoxContextGuide } from "./foxContextGuide";

const OWNER_CLAIMS: VerifiedFirebaseToken = {
  uid: "owner_uid_p4_001",
  email: "owner@calcupdf.com",
  emailVerified: true,
  issuer: "https://securetoken.google.com/calcupdf-prod",
  audience: "calcupdf-prod",
  issuedAt: Math.floor(Date.now() / 1000) - 30,
  expiresAt: Math.floor(Date.now() / 1000) + 3600,
};

const TEST_ENV: Record<string, string> = {
  FIREBASE_PROJECT_ID: "calcupdf-prod",
  OWNER_ADMIN_EMAILS: "owner@calcupdf.com",
  NEXT_PUBLIC_SITE_URL: "https://calcupdf.com",
};

test("Phase 4 P0-6: AccessControlStore safely hydrates from Firestore without overwriting newer or env_bootstrap records", () => {
  const store = new AccessControlStore();
  store.ensureEnvOwnerUid("owner_uid_p4_001", "owner@calcupdf.com");

  const validRole: UserRoleRecord = {
    uid: "beta_user_uid_1",
    emailNormalized: "beta@example.com",
    displayName: "Beta Tester",
    role: "ASSISTANT_USER",
    status: "active",
    roleVersion: 2,
    source: "invite_activated",
    grantedByUid: "owner_uid_p4_001",
    reason: "Zaproszenie beta",
    createdAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-25T10:00:00.000Z",
  };

  const validInvite: AccessInviteRecord = {
    inviteId: "inv_p4_001",
    emailNormalized: "invited@example.com",
    displayName: "Invited",
    role: "ASSISTANT_USER",
    status: "pending",
    boundUid: null,
    reason: "Dostep testowy",
    expiresAt: null,
    createdByUid: "owner_uid_p4_001",
    createdAt: "2026-12-25T09:00:00.000Z",
    updatedAt: "2026-12-25T09:00:00.000Z",
    activatedAt: null,
  };

  const envOverwriteAttempt: UserRoleRecord = {
    ...validRole,
    uid: "owner_uid_p4_001",
    role: "USER",
    status: "revoked",
    updatedAt: "2099-01-01T00:00:00.000Z",
  };

  const summary = store.hydrateFromFirestore({
    invites: [validInvite],
    roles: [validRole, envOverwriteAttempt],
  });

  assert.equal(summary.invitesHydrated, 1);
  assert.equal(summary.rolesHydrated, 1);
  assert.equal(store.getUserRole("beta_user_uid_1")?.role, "ASSISTANT_USER");
  assert.equal(store.getUserRole("owner_uid_p4_001")?.role, "OWNER_ADMIN");
  assert.equal(store.getInviteByEmail("INVITED@EXAMPLE.COM")?.inviteId, "inv_p4_001");
});

test("Phase 4 P0-6: resolveServerPrincipal cold-start hydrates user_roles/{uid} from Firestore when durableSync is enabled", async () => {
  const coldStore = new AccessControlStore();
  const betaClaims: VerifiedFirebaseToken = {
    uid: "uid_beta_cold_1",
    email: "beta.cold@example.com",
    emailVerified: true,
    issuer: "https://securetoken.google.com/calcupdf-prod",
    audience: "calcupdf-prod",
    issuedAt: Math.floor(Date.now() / 1000) - 10,
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
  };

  const storedRole: UserRoleRecord = {
    uid: "uid_beta_cold_1",
    emailNormalized: "beta.cold@example.com",
    displayName: "Cold Hydrated User",
    role: "AI_MANAGER",
    status: "active",
    roleVersion: 3,
    source: "invite_activated",
    grantedByUid: "owner_uid_p4_001",
    reason: "Operator AI",
    createdAt: "2026-12-20T08:00:00.000Z",
    updatedAt: "2026-12-25T08:00:00.000Z",
  };

  const calls: string[] = [];
  const mockFetch: typeof fetch = async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    calls.push(url);
    if (url.includes("/documents/user_roles/uid_beta_cold_1")) {
      return new Response(JSON.stringify(encodeDocument(storedRole)), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("Not Found", { status: 404 });
  };

  const req = new Request("https://calcupdf.com/api/admin/access/me", {
    method: "GET",
    headers: { Authorization: "Bearer mock.firebase.token" },
  });

  const result = await resolveServerPrincipal(req, {
    env: TEST_ENV,
    accessStore: coldStore,
    verifiedUser: betaClaims,
    durableSync: true,
    fetchImpl: mockFetch,
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.principal.role, "AI_MANAGER");
    assert.equal(result.principal.matchedBy, "role_store_uid");
    assert.equal(result.principal.roleVersion, 3);
  }
  assert.ok(calls.some((u) => u.includes("/documents/user_roles/uid_beta_cold_1")));
});

test("Phase 4 P0-6: accessApiHandlers write-through persist POST/PATCH/DELETE and hydrate on GET cleanly", async () => {
  const store = new AccessControlStore();
  const firestoreState = new Map<string, object>();

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = (init?.method || "GET").toUpperCase();
    const match = url.match(/\/documents\/([^/?]+)(?:\/([^/?]+))?/);
    if (!match) return new Response("Bad Request", { status: 400 });
    const [, col, docId] = match;

    if (method === "PATCH" && docId) {
      const parsed = JSON.parse(String(init?.body || "{}")) as object;
      firestoreState.set(`${col}/${docId}`, parsed);
      return new Response(JSON.stringify(parsed), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (method === "GET" && !docId) {
      const docs = Array.from(firestoreState.entries())
        .filter(([k]) => k.startsWith(`${col}/`))
        .map(([, v]) => v);
      return new Response(JSON.stringify({ documents: docs }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("Not Found", { status: 404 });
  };

  // 1. POST creates invite and writes through to Firestore
  const postReq = new Request("https://calcupdf.com/api/admin/access/invites", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock.owner.token",
      "Content-Type": "application/json",
      Origin: "https://calcupdf.com",
    },
    body: JSON.stringify({
      email: "durable.invite@example.com",
      role: "ASSISTANT_USER",
      displayName: "Durable Invite",
      reason: "Test trwalosci",
    }),
  });

  const postRes = await handleAccessInvitesPost(postReq, {
    env: TEST_ENV,
    accessStore: store,
    verifiedUser: OWNER_CLAIMS,
    durableSync: true,
    fetchImpl: mockFetch,
  });
  assert.equal(postRes.status, 201);
  const postJson = (await postRes.json()) as {
    ok: boolean;
    invite: AccessInviteRecord;
    durableSync: { persisted: boolean };
  };
  assert.equal(postJson.ok, true);
  assert.equal(postJson.durableSync.persisted, true);
  assert.ok(firestoreState.has(`access_invites/${postJson.invite.inviteId}`));

  // 2. Fresh cold-start store hydrates the invite on GET
  const freshStore = new AccessControlStore();
  const getReq = new Request("https://calcupdf.com/api/admin/access/invites", {
    method: "GET",
    headers: { Authorization: "Bearer mock.owner.token" },
  });
  const getRes = await handleAccessInvitesGet(getReq, {
    env: TEST_ENV,
    accessStore: freshStore,
    verifiedUser: OWNER_CLAIMS,
    durableSync: true,
    fetchImpl: mockFetch,
  });
  assert.equal(getRes.status, 200);
  const getJson = (await getRes.json()) as {
    ok: boolean;
    invites: AccessInviteRecord[];
    durableSync: { hydrated: boolean };
  };
  assert.equal(getJson.ok, true);
  assert.equal(getJson.durableSync.hydrated, true);
  assert.ok(getJson.invites.some((i) => i.emailNormalized === "durable.invite@example.com"));

  // 3. Activate invite into freshStore, PATCH role, and verify write-through
  freshStore.reconcileIdentity({
    uid: "uid_activated_p4",
    email: "durable.invite@example.com",
    emailVerified: true,
  });

  const patchReq = new Request("https://calcupdf.com/api/admin/access/invites", {
    method: "PATCH",
    headers: {
      Authorization: "Bearer mock.owner.token",
      "Content-Type": "application/json",
      Origin: "https://calcupdf.com",
    },
    body: JSON.stringify({
      targetUid: "uid_activated_p4",
      nextRole: "AI_MANAGER",
      reason: "Awans do AI Manager",
    }),
  });
  const patchRes = await handleAccessInvitesPatch(patchReq, {
    env: TEST_ENV,
    accessStore: freshStore,
    verifiedUser: OWNER_CLAIMS,
    durableSync: true,
    fetchImpl: mockFetch,
  });
  assert.equal(patchRes.status, 200);
  const patchJson = (await patchRes.json()) as { ok: boolean; durableSync: { persisted: boolean } };
  assert.equal(patchJson.ok, true);
  assert.equal(patchJson.durableSync.persisted, true);
  assert.ok(firestoreState.has("user_roles/uid_activated_p4"));

  // 4. DELETE revokes invite and persists revoked state cleanly (even if Firestore returns 403 rules pending -> reports honest metadata)
  const rulesPendingFetch: typeof fetch = async () =>
    new Response("Permission denied", { status: 403 });
  const delReq = new Request(
    `https://calcupdf.com/api/admin/access/invites?inviteId=${encodeURIComponent(postJson.invite.inviteId)}&reason=Test`,
    {
      method: "DELETE",
      headers: {
        Authorization: "Bearer mock.owner.token",
        Origin: "https://calcupdf.com",
      },
    }
  );
  const delRes = await handleAccessInvitesDelete(delReq, {
    env: TEST_ENV,
    accessStore: freshStore,
    verifiedUser: OWNER_CLAIMS,
    durableSync: true,
    fetchImpl: rulesPendingFetch,
  });
  assert.equal(delRes.status, 200);
  const delJson = (await delRes.json()) as {
    ok: boolean;
    durableSync: { persisted: boolean; reason?: string };
  };
  assert.equal(delJson.ok, true);
  assert.equal(delJson.durableSync.persisted, false);
  assert.equal(delJson.durableSync.reason, "firestore_rules_pending");
});

test("Phase 4 Lisek Contextual Guide: adapts to every core route in PL and EN without long dashes", () => {
  const routes = [
    "/",
    "/en",
    "/generator-ofert",
    "/generator-faktur",
    "/generator-cmr",
    "/protokol-odbioru",
    "/umowa-kupna-sprzedazy-samochodu",
    "/dokumenty",
    "/kalkulatory",
    "/kalkulator-marzy-vat",
    "/blog",
    "/asystenci-ai",
  ];

  const seenPlSections = new Set<string>();
  for (const route of routes) {
    for (const lang of ["pl", "en"] as const) {
      const guide = getFoxContextGuide(route, lang);
      assert.ok(guide.sectionLabel.length > 4, `sectionLabel missing for ${route}/${lang}`);
      assert.ok(guide.greeting.length > 15, `greeting missing for ${route}/${lang}`);
      assert.equal(guide.quickPrompts.length, 2);
      assert.equal(guide.links.length, 2);
      for (const link of guide.links) {
        assert.ok(link.href.startsWith("/"), `invalid link href ${link.href}`);
      }
      const combined = [
        guide.sectionLabel,
        guide.greeting,
        ...guide.quickPrompts,
        ...guide.links.map((l) => l.label),
      ].join(" ");
      assert.ok(
        !/[\u2013\u2014]/.test(combined),
        `Long dash found in Lisek guide for ${route}/${lang}`
      );
      if (lang === "pl") seenPlSections.add(guide.sectionLabel);
    }
  }
  assert.ok(seenPlSections.size >= 8, `Expected at least 8 distinct route contexts, got ${seenPlSections.size}`);
});

test("Phase 4 Gold Design System 2.0 invariants: CarSaleContractGenerator, GlobalSearchModal, and zero long dashes", () => {
  const root = process.cwd();
  const filesToInspect = [
    "src/components/CarSaleContractGenerator.tsx",
    "src/components/GlobalSearchModal.tsx",
    "src/components/CalculatorsHubClient.tsx",
    "src/components/DocumentsHubClient.tsx",
    "src/components/FoxHelperWidget.tsx",
    "src/components/SiteNavbar.tsx",
    "src/components/Navbar.tsx",
    "src/components/SiteFooter.tsx",
    "src/components/AssistantWorkspaceView.tsx",
    "src/components/InteractiveFoxHero.tsx",
    "src/components/calculators/CalculatorHeader.tsx",
    "src/components/ui/WorkspaceQuickGuide.tsx",
    "src/lib/foxContextGuide.ts",
  ];

  for (const rel of filesToInspect) {
    const content = fs.readFileSync(path.join(root, rel), "utf8");
    assert.ok(
      !/[\u2013\u2014]/.test(content),
      `Found forbidden long dash (U+2013/U+2014) in ${rel}`
    );
  }

  const carGen = fs.readFileSync(path.join(root, "src/components/CarSaleContractGenerator.tsx"), "utf8");
  assert.ok(carGen.includes("DocumentPreviewPanel"), "CarSaleContractGenerator must use DocumentPreviewPanel");
  assert.ok(carGen.includes("SaveStatusIndicator"), "CarSaleContractGenerator must use SaveStatusIndicator");
  assert.ok(carGen.includes("WorkspaceQuickGuide"), "CarSaleContractGenerator must use WorkspaceQuickGuide");

  const searchModal = fs.readFileSync(path.join(root, "src/components/GlobalSearchModal.tsx"), "utf8");
  assert.ok(searchModal.includes('href: "/asystenci-ai"'), "GlobalSearchModal must index /asystenci-ai");
  assert.ok(searchModal.includes('href: "/ustawienia-firmy"'), "GlobalSearchModal must index /ustawienia-firmy");
  assert.ok(searchModal.includes("scrollIntoView"), "GlobalSearchModal must scroll active keyboard result into view");

  const assistantWs = fs.readFileSync(path.join(root, "src/components/AssistantWorkspaceView.tsx"), "utf8");
  assert.ok(assistantWs.includes("aria-label={`Zmień nazwę rozmowy:"), "Thread rename button must have aria-label");
  assert.ok(assistantWs.includes("aria-label={`Usuń rozmowę:"), "Thread delete button must have aria-label");
});

test("Audit fix: POST/PATCH/DELETE hydrate from Firestore on cold isolates and respect timezone-aware timestamps", async () => {
  // 1. Timezone-aware ISO timestamp comparison
  const tsStore = new AccessControlStore();
  assert.equal(
    tsStore.hydrateUserRole({
      uid: "uid_tz_test",
      emailNormalized: "tz@example.com",
      displayName: "TZ Test",
      role: "ASSISTANT_USER",
      status: "active",
      roleVersion: 1,
      source: "invite_activated",
      grantedByUid: "owner",
      reason: "Init",
      createdAt: "2026-12-25T10:00:00.000Z",
      updatedAt: "2026-12-25T12:00:00+02:00", // 10:00 UTC
    }),
    true
  );
  // 11:30+01:00 === 10:30 UTC (newer than 10:00 UTC even though string "11:30" < "12:00")
  assert.equal(
    tsStore.hydrateUserRole({
      uid: "uid_tz_test",
      emailNormalized: "tz@example.com",
      displayName: "TZ Test",
      role: "AI_MANAGER",
      status: "active",
      roleVersion: 2,
      source: "invite_activated",
      grantedByUid: "owner",
      reason: "Newer UTC",
      createdAt: "2026-12-25T10:00:00.000Z",
      updatedAt: "2026-12-25T11:30:00+01:00",
    }),
    true
  );
  assert.equal(tsStore.getUserRole("uid_tz_test")?.role, "AI_MANAGER");

  // 2. Shared mock Firestore with 1 pre-existing invite & 1 bound role
  const firestoreState = new Map<string, object>();
  const seedStore = new AccessControlStore();
  const seeded = seedStore.createInvite({
    actorUid: OWNER_CLAIMS.uid,
    actorRole: "OWNER_ADMIN",
    email: "cold.ops@example.com",
    role: "ASSISTANT_USER",
    displayName: "Cold Ops",
    reason: "Seed",
  });
  assert.equal(seeded.ok, true);
  if (!seeded.ok) return;
  seedStore.reconcileIdentity({
    uid: "uid_cold_ops",
    email: "cold.ops@example.com",
    emailVerified: true,
  });
  const seededInvite = seedStore.getInviteByEmail("cold.ops@example.com")!;
  const seededRole = seedStore.getUserRole("uid_cold_ops")!;

  const toFsDoc = (col: string, id: string, obj: object) => {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v === null) fields[k] = { nullValue: null };
      else if (typeof v === "boolean") fields[k] = { booleanValue: v };
      else if (typeof v === "number") fields[k] = { integerValue: String(Math.round(v)) };
      else if (typeof v === "string") fields[k] = { stringValue: v };
    }
    return { name: `projects/calcupdf-test-audit/databases/(default)/documents/${col}/${id}`, fields };
  };

  firestoreState.set(
    `access_invites/${seededInvite.inviteId}`,
    toFsDoc("access_invites", seededInvite.inviteId, seededInvite)
  );
  firestoreState.set(
    `user_roles/${seededRole.uid}`,
    toFsDoc("user_roles", seededRole.uid, seededRole)
  );

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = (init?.method || "GET").toUpperCase();
    const match = url.match(/\/documents\/([^/?]+)(?:\/([^/?]+))?/);
    if (!match) return new Response("Bad Request", { status: 400 });
    const [, col, docId] = match;
    if (method === "GET" && !docId) {
      const docs = Array.from(firestoreState.entries())
        .filter(([k]) => k.startsWith(`${col}/`))
        .map(([, v]) => v);
      return new Response(JSON.stringify({ documents: docs }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (method === "PATCH" && docId) {
      const parsed = JSON.parse(String(init?.body || "{}")) as object;
      firestoreState.set(`${col}/${docId}`, parsed);
      return new Response(JSON.stringify(parsed), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("Not Found", { status: 404 });
  };

  // POST on a brand-new cold store detects duplicate invite from Firestore (409)
  const coldPostRes = await handleAccessInvitesPost(
    new Request("https://calcupdf.com/api/admin/access/invites", {
      method: "POST",
      headers: {
        Authorization: "Bearer mock.owner.token",
        "Content-Type": "application/json",
        Origin: "https://calcupdf.com",
      },
      body: JSON.stringify({
        email: "cold.ops@example.com",
        role: "ASSISTANT_USER",
        reason: "Duplicate check",
      }),
    }),
    {
      env: TEST_ENV,
      accessStore: new AccessControlStore(),
      verifiedUser: OWNER_CLAIMS,
      durableSync: true,
      fetchImpl: mockFetch,
    }
  );
  assert.equal(coldPostRes.status, 409);

  // PATCH on a brand-new cold store updates role without prior GET (200)
  const coldPatchRes = await handleAccessInvitesPatch(
    new Request("https://calcupdf.com/api/admin/access/invites", {
      method: "PATCH",
      headers: {
        Authorization: "Bearer mock.owner.token",
        "Content-Type": "application/json",
        Origin: "https://calcupdf.com",
      },
      body: JSON.stringify({
        targetUid: "uid_cold_ops",
        nextRole: "AI_MANAGER",
        reason: "Cold isolate patch",
      }),
    }),
    {
      env: TEST_ENV,
      accessStore: new AccessControlStore(),
      verifiedUser: OWNER_CLAIMS,
      durableSync: true,
      fetchImpl: mockFetch,
    }
  );
  assert.equal(coldPatchRes.status, 200);

  // DELETE on a brand-new cold store revokes invite without prior GET (200)
  const coldDelRes = await handleAccessInvitesDelete(
    new Request(
      `https://calcupdf.com/api/admin/access/invites?inviteId=${encodeURIComponent(seededInvite.inviteId)}&reason=ColdRevoke`,
      {
        method: "DELETE",
        headers: {
          Authorization: "Bearer mock.owner.token",
          Origin: "https://calcupdf.com",
        },
      }
    ),
    {
      env: TEST_ENV,
      accessStore: new AccessControlStore(),
      verifiedUser: OWNER_CLAIMS,
      durableSync: true,
      fetchImpl: mockFetch,
    }
  );
  assert.equal(coldDelRes.status, 200);
});
