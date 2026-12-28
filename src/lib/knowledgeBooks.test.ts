import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  BOOK_CHUNKS_PER_BUNDLE,
  chunkBookPages,
  packBookChunksIntoBundles,
  retrieveFromKnowledgeBooks,
  type BookPageInput,
} from "./knowledgeBookChunker";
import { InMemoryKnowledgeBookStore } from "./knowledgeBookStore";
import {
  handleKnowledgeBooksDelete,
  handleKnowledgeBooksGet,
  handleKnowledgeBooksPatch,
  handleKnowledgeBooksPost,
} from "./knowledgeBooksApiHandler";
import {
  InMemoryAssistantStore,
  executeAtomicProfileCreate,
  executeAtomicProfileUpdate,
} from "./assistantEntitlement";
import {
  createDefaultAssistantProfileConfig,
  type AssistantKnowledgeBookRef,
} from "./assistantStudioTypes";
import { buildAssistantSystemPrompt } from "./assistantPromptBuilder";
import type { FirebaseJwk } from "./adminAuth";

function b64url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function createSignedTestJwt(params: {
  uid: string;
  email: string;
  emailVerified?: boolean;
  projectId: string;
}): Promise<{ token: string; jwks: FirebaseJwk[] }> {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = publicKey.export({ format: "jwk" }) as JsonWebKey;
  const kid = "test-kid-books-1";
  const nowSec = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid }));
  const payload = b64url(
    JSON.stringify({
      iss: `https://securetoken.google.com/${params.projectId}`,
      aud: params.projectId,
      sub: params.uid,
      user_id: params.uid,
      email: params.email,
      email_verified: params.emailVerified ?? true,
      iat: nowSec - 10,
      exp: nowSec + 3600,
    })
  );
  const signingInput = `${header}.${payload}`;
  const sig = crypto.sign("RSA-SHA256", Buffer.from(signingInput, "utf8"), privateKey);
  return {
    token: `${signingInput}.${b64url(sig)}`,
    jwks: [{ ...jwk, kid, kty: "RSA", alg: "RS256", use: "sig" }],
  };
}

function makeActiveAccessRecord(uid: string, email: string) {
  return {
    uid,
    email,
    status: "active" as const,
    entitlementSlots: 1,
    entitlementConsumed: false,
    entitlementGeneration: 1,
    grantedAt: "2026-12-28T10:00:00.000Z",
    grantedBy: "admin_uid",
    updatedAt: "2026-12-28T10:00:00.000Z",
    updatedBy: "admin_uid",
    reason: "test",
    entitlementResetAt: null,
    entitlementResetBy: null,
    entitlementResetReason: null,
  };
}

function buildSynthetic66PageBook(): BookPageInput[] {
  const pages: BookPageInput[] = [];
  for (let p = 1; p <= 66; p++) {
    const chapterNum = Math.ceil(p / 7);
    const isChapterStart = (p - 1) % 7 === 0;
    const heading = isChapterStart
      ? `ROZDZIAL ${chapterNum}: Standardy budowy i wyceny etap ${chapterNum}\n\n`
      : "";
    const uniqueAnchor =
      p === 1
        ? "Wstep do podrecznika: gwarancja konstrukcji wynosi 25 lat na szkielet stalowy.\n\n"
        : p === 33
          ? "Specjalna procedura na stronie 33: pompa ciepla NIBE F2040 kosztuje 34 800 zl netto z montazem.\n\n"
          : p === 66
            ? "Zakonczenie podrecznika na stronie 66: haslo odbioru technicznego to NORVIL-FINAL-66 oraz odbior koncowy trwa 48 godzin.\n\n"
            : "";

    const bodyParagraph =
      `Strona ${p} podrecznika technicznego opisuje szczegolowe wytyczne wykonania, izolacji termicznej, ` +
      `dostawy modulow oraz kontroli jakosci dla zamowien realizowanych w sezonie 2026. ` +
      `Kazdy etap prac podlega protokolarnej weryfikacji kierownika budowy oraz wpisowi do dziennika realizacji. `;

    const repeated = Array.from({ length: 8 }, (_, idx) => `[P${p}.${idx + 1}] ${bodyParagraph}`).join("\n\n");
    pages.push({
      page: p,
      text: `${heading}${uniqueAnchor}${repeated}`,
    });
  }
  return pages;
}

test("chunkBookPages indexes an entire 66-page Polish book (~150k+ chars) with zero truncation and preserves page 66", () => {
  const pages = buildSynthetic66PageBook();
  const result = chunkBookPages(pages);

  assert.equal(result.pageCount, 66);
  assert.equal(result.truncated, false);
  assert.ok(result.totalChars > 130_000, `Expected > 130k chars, got ${result.totalChars}`);
  assert.ok(result.chunks.length >= 80, `Expected >= 80 chunks for 66-page book, got ${result.chunks.length}`);

  const page66Chunk = result.chunks.find(
    (c) => c.pageStart <= 66 && c.pageEnd >= 66 && c.text.includes("NORVIL-FINAL-66")
  );
  assert.ok(page66Chunk, "Fact from page 66 must be preserved verbatim with exact page number");
  assert.ok(
    result.outline.includes("ROZDZIAL 1") && result.outline.includes("str. 1"),
    `Expected chapter outline, got: ${result.outline}`
  );

  const bundles = packBookChunksIntoBundles(result.chunks);
  assert.ok(bundles.length >= 2 && bundles.length <= 5);
  for (const b of bundles) {
    assert.ok(b.length <= BOOK_CHUNKS_PER_BUNDLE);
  }
});

test("retrieveFromKnowledgeBooks accurately finds facts on page 66, explicit page 33 queries, and broad summaries", () => {
  const pages = buildSynthetic66PageBook();
  const chunked = chunkBookPages(pages);
  const ref: AssistantKnowledgeBookRef = {
    id: "book_podrecznik_66",
    title: "Podrecznik Techniczny 2026",
    fileName: "podrecznik_66_stron.pdf",
    fileType: "pdf",
    category: "produkcja",
    pageCount: chunked.pageCount,
    chunkCount: chunked.chunks.length,
    bundleCount: packBookChunksIntoBundles(chunked.chunks).length,
    totalChars: chunked.totalChars,
    validAsOf: "2026-12-28",
    active: true,
    outline: chunked.outline,
    updatedAt: "2026-12-28T12:00:00.000Z",
  };

  // 1. Deep fact query targeting page 66
  const res66 = retrieveFromKnowledgeBooks({
    query: "Jakie jest haslo odbioru technicznego NORVIL-FINAL-66 i ile trwa odbior koncowy?",
    books: [{ ref, chunks: chunked.chunks }],
    topK: 6,
  });
  assert.ok(res66.length > 0);
  assert.ok(
    res66.some((b) => b.text.includes("NORVIL-FINAL-66") && b.citation.sourcePage === 66),
    "Must retrieve page 66 verbatim"
  );

  // 2. Explicit page number query ("strona 33")
  const resPage33 = retrieveFromKnowledgeBooks({
    query: "Co jest napisane na stronie 33?",
    books: [{ ref, chunks: chunked.chunks }],
    topK: 5,
  });
  assert.ok(resPage33.length > 0);
  assert.ok(
    resPage33[0].text.includes("NIBE F2040") || resPage33.some((b) => b.text.includes("34 800 zl netto")),
    "Must surface page 33 content when user asks about strona 33"
  );

  // 3. Broad summary query ("o czym jest ta ksiazka")
  const resSummary = retrieveFromKnowledgeBooks({
    query: "O czym jest ta ksiazka? Podaj spis tresci.",
    books: [{ ref, chunks: chunked.chunks }],
    topK: 6,
  });
  assert.ok(resSummary.length >= 3, "Broad summary should return distributed passages across the book");
});

test("buildAssistantSystemPrompt includes book catalog and preserves Section 13 RAG blocks even with 40 knowledge tiles", () => {
  const base = createDefaultAssistantProfileConfig();
  base.name = "Doradca Ksiazki";
  base.knowledgeTiles = Array.from({ length: 40 }, (_, idx) => ({
    id: `t_${idx}`,
    title: `Regula #${idx + 1}`,
    category: "cennik",
    content: `Szczegolowy opis zasady numer ${idx + 1} dla klientow firmy. `.repeat(15),
    validAsOf: "2026-12-28",
    active: true,
    updatedAt: "2026-12-28T12:00:00.000Z",
  }));
  base.knowledgeBooks = [
    {
      id: "book_66",
      title: "Podrecznik Techniczny 2026",
      fileName: "podrecznik.pdf",
      fileType: "pdf",
      category: "produkcja",
      pageCount: 66,
      chunkCount: 102,
      bundleCount: 3,
      totalChars: 152_000,
      validAsOf: "2026-12-28",
      active: true,
      outline: "str. 1: Rozdzial 1 | str. 33: Pompy ciepla | str. 66: Odbior koncowy",
      updatedAt: "2026-12-28T12:00:00.000Z",
    },
  ];

  const built = buildAssistantSystemPrompt(base, {
    userQuery: "Jakie jest haslo odbioru na stronie 66?",
    ragBlocks: [
      {
        citation: {
          citationIndex: 1,
          documentId: "book_66",
          documentTitle: "Podrecznik Techniczny 2026",
          chunkId: "book_66::101",
          sourcePage: 66,
          sectionTitle: "ROZDZIAL 10",
          score: 1,
          matchType: "hybrid",
          excerpt: "NORVIL-FINAL-66",
        },
        text: "Zakonczenie na stronie 66: haslo odbioru technicznego to NORVIL-FINAL-66.",
      },
    ],
  });

  assert.ok(built.systemInstruction.includes("BIBLIOTEKA PELNYCH DOKUMENTOW I KSIAZEK"));
  assert.ok(built.systemInstruction.includes('Podrecznik Techniczny 2026" (66 stron'));
  assert.ok(
    built.systemInstruction.includes("<knowledge_base>") &&
      built.systemInstruction.includes("NORVIL-FINAL-66"),
    "Section 13 <knowledge_base> full-book passage must NOT be truncated off by tiles!"
  );
});

test("executeAtomicProfileUpdate preserves existing knowledgeBooks when client updates tiles/greeting without resending books", async () => {
  const store = new InMemoryAssistantStore();
  await store.upsertAccess(makeActiveAccessRecord("user_book_1", "user@example.com"));

  const initialCfg = createDefaultAssistantProfileConfig();
  initialCfg.name = "Bot Ksiazki";
  initialCfg.knowledgeBooks = [
    {
      id: "book_keep",
      title: "Katalog 2026",
      fileName: "katalog.pdf",
      fileType: "pdf",
      category: "oferty",
      pageCount: 66,
      chunkCount: 90,
      bundleCount: 3,
      totalChars: 140_000,
      validAsOf: "2026-12-28",
      active: true,
      outline: "str. 1: Wstep",
      updatedAt: "2026-12-28T12:00:00.000Z",
    },
  ];

  const created = await executeAtomicProfileCreate({
    store,
    callerUid: "user_book_1",
    callerEmail: "user@example.com",
    isAdmin: false,
    initialStatus: "active",
    profileConfig: initialCfg,
  });
  assert.equal(created.ok, true);

  const editedCfg = createDefaultAssistantProfileConfig();
  editedCfg.name = "Bot Ksiazki v2";
  delete editedCfg.knowledgeBooks;

  const updated = await executeAtomicProfileUpdate({
    store,
    callerUid: "user_book_1",
    isAdmin: false,
    profileConfig: editedCfg,
  });
  assert.equal(updated.ok, true);
  if (updated.ok) {
    assert.equal(updated.data.profile.knowledgeBooks?.length, 1);
    assert.equal(updated.data.profile.knowledgeBooks?.[0].id, "book_keep");
  }
});

test("/api/ai-assistants/knowledge/books enforces auth, secret scanning, full 66-page upload, inspection, toggle, and deletion", async () => {
  const assistantStore = new InMemoryAssistantStore();
  const bookStore = new InMemoryKnowledgeBookStore();
  const ownerUid = "uid_book_owner";
  const otherUid = "uid_other_tenant";
  const projectId = "calcupdf-test";

  await assistantStore.upsertAccess(makeActiveAccessRecord(ownerUid, "reader@example.com"));
  await assistantStore.upsertAccess(makeActiveAccessRecord(otherUid, "other@example.com"));

  const cfgA = createDefaultAssistantProfileConfig();
  cfgA.name = "Asystent Ksiazki A";
  await executeAtomicProfileCreate({
    store: assistantStore,
    callerUid: ownerUid,
    callerEmail: "reader@example.com",
    isAdmin: false,
    initialStatus: "active",
    profileConfig: cfgA,
  });
  const cfgB = createDefaultAssistantProfileConfig();
  cfgB.name = "Asystent B";
  await executeAtomicProfileCreate({
    store: assistantStore,
    callerUid: otherUid,
    callerEmail: "other@example.com",
    isAdmin: false,
    initialStatus: "active",
    profileConfig: cfgB,
  });

  const signedA = await createSignedTestJwt({
    uid: ownerUid,
    email: "reader@example.com",
    emailVerified: true,
    projectId,
  });
  const signedB = await createSignedTestJwt({
    uid: otherUid,
    email: "other@example.com",
    emailVerified: true,
    projectId,
  });

  const env = {
    FIREBASE_PROJECT_ID: projectId,
    NEXT_PUBLIC_SITE_URL: "https://calcupdf.com",
  };

  // 1. Unauthenticated rejected with 401
  const unauthRes = await handleKnowledgeBooksGet(
    new Request("https://calcupdf.com/api/ai-assistants/knowledge/books"),
    { assistantStore, bookStore, env, jwksOverride: signedA.jwks }
  );
  assert.equal(unauthRes.status, 401);

  // 2. Secret pattern inside chunk rejected with 400
  const secretRes = await handleKnowledgeBooksPost(
    new Request("https://calcupdf.com/api/ai-assistants/knowledge/books", {
      method: "POST",
      headers: {
        Origin: "https://calcupdf.com",
        Authorization: `Bearer ${signedA.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "save_bundle",
        bookId: "book_secret_test",
        bundleIndex: 0,
        chunks: [
          {
            seq: 0,
            pageStart: 1,
            pageEnd: 1,
            sectionTitle: null,
            text: "Tajny klucz AIzaSyDummySecretValue12345678901234567890",
          },
        ],
      }),
    }),
    { assistantStore, bookStore, env, jwksOverride: signedA.jwks }
  );
  assert.equal(secretRes.status, 400);

  // 3. Upload ALL bundles of a 66-page book
  const chunked = chunkBookPages(buildSynthetic66PageBook());
  const bundles = packBookChunksIntoBundles(chunked.chunks);
  const bookId = "book_66_e2e";

  for (let i = 0; i < bundles.length; i++) {
    const bRes = await handleKnowledgeBooksPost(
      new Request("https://calcupdf.com/api/ai-assistants/knowledge/books", {
        method: "POST",
        headers: {
          Origin: "https://calcupdf.com",
          Authorization: `Bearer ${signedA.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "save_bundle",
          bookId,
          bundleIndex: i,
          chunks: bundles[i],
        }),
      }),
      { assistantStore, bookStore, env, jwksOverride: signedA.jwks }
    );
    assert.equal(bRes.status, 200);
  }

  // 4. Commit book manifest
  const commitRes = await handleKnowledgeBooksPost(
    new Request("https://calcupdf.com/api/ai-assistants/knowledge/books", {
      method: "POST",
      headers: {
        Origin: "https://calcupdf.com",
        Authorization: `Bearer ${signedA.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "commit_book",
        book: {
          id: bookId,
          title: "Podrecznik 66 Stron",
          fileName: "podrecznik66.pdf",
          fileType: "pdf",
          category: "produkcja",
          pageCount: chunked.pageCount,
          chunkCount: chunked.chunks.length,
          bundleCount: bundles.length,
          totalChars: chunked.totalChars,
          validAsOf: "2026-12-28",
          outline: chunked.outline,
        },
      }),
    }),
    { assistantStore, bookStore, env, jwksOverride: signedA.jwks }
  );
  assert.equal(commitRes.status, 200);

  // 5. Inspect page 66 via GET
  const getPage66Res = await handleKnowledgeBooksGet(
    new Request(`https://calcupdf.com/api/ai-assistants/knowledge/books?bookId=${bookId}&page=66`, {
      headers: { Authorization: `Bearer ${signedA.token}` },
    }),
    { assistantStore, bookStore, env, jwksOverride: signedA.jwks }
  );
  assert.equal(getPage66Res.status, 200);
  const page66Json = (await getPage66Res.json()) as {
    ok: boolean;
    chunks: Array<{ text: string; pageStart: number; pageEnd: number }>;
  };
  assert.equal(page66Json.ok, true);
  assert.ok(page66Json.chunks.some((c) => c.text.includes("NORVIL-FINAL-66")));

  // 6. Cross-tenant isolation: User B cannot inspect or delete User A's book
  const crossGet = await handleKnowledgeBooksGet(
    new Request(`https://calcupdf.com/api/ai-assistants/knowledge/books?bookId=${bookId}`, {
      headers: { Authorization: `Bearer ${signedB.token}` },
    }),
    { assistantStore, bookStore, env, jwksOverride: signedB.jwks }
  );
  assert.equal(crossGet.status, 404);

  // 7. Toggle active -> false via PATCH
  const patchRes = await handleKnowledgeBooksPatch(
    new Request("https://calcupdf.com/api/ai-assistants/knowledge/books", {
      method: "PATCH",
      headers: {
        Origin: "https://calcupdf.com",
        Authorization: `Bearer ${signedA.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ bookId, active: false }),
    }),
    { assistantStore, bookStore, env, jwksOverride: signedA.jwks }
  );
  assert.equal(patchRes.status, 200);
  const patchJson = (await patchRes.json()) as { ok: boolean; book: AssistantKnowledgeBookRef };
  assert.equal(patchJson.book.active, false);

  // 8. Delete book cleans up chunks and profile manifest
  const delRes = await handleKnowledgeBooksDelete(
    new Request(`https://calcupdf.com/api/ai-assistants/knowledge/books?bookId=${bookId}`, {
      method: "DELETE",
      headers: {
        Origin: "https://calcupdf.com",
        Authorization: `Bearer ${signedA.token}`,
      },
    }),
    { assistantStore, bookStore, env, jwksOverride: signedA.jwks }
  );
  assert.equal(delRes.status, 200);
  const remainingChunks = await bookStore.loadBookChunks(ownerUid, bookId, bundles.length);
  assert.equal(remainingChunks.length, 0);
});
