/**
 * Authenticated API Handlers for Full-Book & Large-Document Knowledge Library:
 * `/api/ai-assistants/knowledge/books`
 *
 * Actions:
 * - POST `save_bundle`: stores one ~65 KB bundle of up to 40 chunks into `ai_knowledge_chunks`
 * - POST `commit_book`: stores book metadata into `ai_knowledge_docs` and updates `profile.knowledgeBooks`
 * - GET `?bookId=...&q=...&page=...`: inspects / searches chunks inside a saved book
 * - PATCH: toggles active/paused or renames a saved book
 * - DELETE: removes all chunk bundles, metadata doc, and profile manifest entry
 */

import { NextResponse } from "next/server";
import type { AdminAuthOptions } from "./adminAuth";
import { requireSignedInFirebaseUser } from "./assistantAuth";
import { isTrustedAdminOrigin } from "./aiProviderAdminHandler";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  logApiEvent,
  methodNotAllowedResponse,
  rateLimitHeaders,
  readStreamBoundedJson,
} from "./apiSecurity";
import {
  FirestorePersistenceError,
  FirestoreRestAssistantStore,
} from "./assistantFirestoreRest";
import type { AssistantDataStore } from "./assistantEntitlement";
import { getSharedAiRuntimeStore } from "./aiRuntimePublishing";
import {
  KNOWLEDGE_TILE_CATEGORY_OPTIONS,
  MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT,
  sanitizePlainText,
  type AssistantKnowledgeBookRef,
  type KnowledgeBookFileType,
  type KnowledgeTileCategory,
} from "./assistantStudioTypes";
import { containsRawSecretPattern } from "./aiProviderManagerTypes";
import {
  BOOK_CHUNK_MAX_CHARS,
  BOOK_CHUNKS_PER_BUNDLE,
  MAX_BOOK_BUNDLES,
  MAX_BOOK_CHUNKS,
  MAX_BOOK_OUTLINE_CHARS,
  MAX_BOOK_PAGES,
  type KnowledgeBookChunk,
} from "./knowledgeBookChunker";
import {
  FirestoreRestKnowledgeBookStore,
  type KnowledgeBookStore,
} from "./knowledgeBookStore";

const BOOKS_RATE_LIMIT = 120;
const BOOKS_RATE_WINDOW_MS = 15 * 60_000;
const MAX_BUNDLE_PAYLOAD_BYTES = 180 * 1024;
const VALID_CATEGORIES = new Set<string>(KNOWLEDGE_TILE_CATEGORY_OPTIONS.map((c) => c.id));
const VALID_FILE_TYPES = new Set<KnowledgeBookFileType>(["pdf", "docx", "txt", "md", "csv"]);

function noIndexHeaders(requestId: string, extra?: Record<string, string>): Record<string, string> {
  return {
    ...apiSecurityHeaders(requestId),
    "X-Robots-Tag": "noindex, nofollow",
    "Cache-Control": "no-store, private, max-age=0",
    ...extra,
  };
}

function sanitizeBookId(raw: unknown): string {
  const s = sanitizePlainText(raw, 52).replace(/[^a-zA-Z0-9_-]/g, "");
  return s.length >= 4 ? s : "";
}

function mapPersistenceErr(err: unknown, requestId: string, headers: Record<string, string>): NextResponse {
  if (err instanceof FirestorePersistenceError) {
    return NextResponse.json(
      { ok: false, code: err.code, error: err.message, requestId },
      { status: err.httpStatus, headers }
    );
  }
  return NextResponse.json(
    {
      ok: false,
      code: "BOOKS_STORAGE_ERROR",
      error: "Nie udalo sie zapisac lub odczytac biblioteki dokumentow w chmurze.",
      requestId,
    },
    { status: 503, headers }
  );
}

export interface KnowledgeBooksHandlerDeps extends AdminAuthOptions {
  assistantStore?: AssistantDataStore;
  bookStore?: KnowledgeBookStore;
  fetchImpl?: typeof fetch;
}

function resolveStores(
  deps: KnowledgeBooksHandlerDeps | undefined,
  projectId: string,
  idToken: string
): { assistantStore: AssistantDataStore; bookStore: KnowledgeBookStore } {
  const assistantStore =
    deps?.assistantStore ??
    new FirestoreRestAssistantStore({
      projectId,
      idToken,
      fetchImpl: deps?.fetchImpl,
    });
  const bookStore =
    deps?.bookStore ??
    new FirestoreRestKnowledgeBookStore({
      projectId,
      idToken,
      fetchImpl: deps?.fetchImpl,
    });
  return { assistantStore, bookStore };
}

export async function handleKnowledgeBooksGet(
  req: Request,
  deps?: KnowledgeBooksHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const headers = noIndexHeaders(requestId);
  const auth = await requireSignedInFirebaseUser(req, deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers }
    );
  }

  try {
    const { assistantStore, bookStore } = resolveStores(deps, auth.projectId, auth.token);
    const profileRecord = await assistantStore.getProfile(auth.user.uid);
    if (!profileRecord) {
      return NextResponse.json(
        { ok: false, code: "PROFILE_NOT_FOUND", error: "Najpierw utworz profil asystenta.", requestId },
        { status: 404, headers }
      );
    }

    const books = profileRecord.profile.knowledgeBooks ?? [];
    const url = new URL(req.url);
    const bookId = sanitizeBookId(url.searchParams.get("bookId"));
    if (!bookId) {
      return NextResponse.json({ ok: true, books, requestId }, { status: 200, headers });
    }

    const target = books.find((b) => b.id === bookId);
    if (!target) {
      return NextResponse.json(
        { ok: false, code: "BOOK_NOT_FOUND", error: "Nie znaleziono dokumentu w bibliotece.", requestId },
        { status: 404, headers }
      );
    }

    const allChunks = await bookStore.loadBookChunks(auth.user.uid, target.id, target.bundleCount);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const pageParam = Number.parseInt(url.searchParams.get("page") || "", 10);

    let filtered = allChunks;
    if (Number.isFinite(pageParam) && pageParam > 0) {
      filtered = filtered.filter((c) => c.pageStart <= pageParam && c.pageEnd >= pageParam);
    }
    if (q.length >= 2) {
      filtered = filtered.filter((c) =>
        `${c.sectionTitle ?? ""} ${c.text}`.toLowerCase().includes(q)
      );
    }

    return NextResponse.json(
      {
        ok: true,
        book: target,
        totalChunks: allChunks.length,
        matchedCount: filtered.length,
        chunks: filtered.slice(0, 60),
        requestId,
      },
      { status: 200, headers }
    );
  } catch (err) {
    return mapPersistenceErr(err, requestId, headers);
  }
}

export async function handleKnowledgeBooksPost(
  req: Request,
  deps?: KnowledgeBooksHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const nowMs = Date.now();
  const baseHeaders = noIndexHeaders(requestId);

  const auth = await requireSignedInFirebaseUser(req, deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: baseHeaders }
    );
  }

  if (!isTrustedAdminOrigin(req, deps?.env ?? (process.env as Record<string, string | undefined>))) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers: baseHeaders }
    );
  }

  const ip = getTrustedCloudflareIp(req) ?? "unknown";
  const rl = checkRateLimit(
    `asst-kb-books:${auth.user.uid}:${ip}`,
    BOOKS_RATE_LIMIT,
    BOOKS_RATE_WINDOW_MS,
    nowMs
  );
  const headers = noIndexHeaders(requestId, rateLimitHeaders(rl, BOOKS_RATE_LIMIT, nowMs));
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", error: "Zbyt wiele operacji zapisu w krotkim czasie.", requestId },
      { status: 429, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONTENT_TYPE", error: "Wymagany format JSON.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, MAX_BUNDLE_PAYLOAD_BYTES);
  if (!parsed.ok || !parsed.data || typeof parsed.data !== "object") {
    return NextResponse.json(
      { ok: false, code: "INVALID_BODY", error: "Nieprawidlowe lub zbyt duze dane paczki.", requestId },
      { status: 400, headers }
    );
  }

  const action = parsed.data.action;

  try {
    const { assistantStore, bookStore } = resolveStores(deps, auth.projectId, auth.token);
    const profileRecord = await assistantStore.getProfile(auth.user.uid);
    if (!profileRecord) {
      return NextResponse.json(
        { ok: false, code: "PROFILE_NOT_FOUND", error: "Najpierw utworz profil asystenta.", requestId },
        { status: 404, headers }
      );
    }

    if (action === "save_bundle") {
      const bookId = sanitizeBookId(parsed.data.bookId);
      const bundleIndex = Math.floor(Number(parsed.data.bundleIndex));
      const rawChunks = parsed.data.chunks;

      if (!bookId) {
        return NextResponse.json(
          { ok: false, code: "INVALID_BOOK_ID", error: "Nieprawidlowy identyfikator dokumentu.", requestId },
          { status: 400, headers }
        );
      }
      if (!Number.isFinite(bundleIndex) || bundleIndex < 0 || bundleIndex >= MAX_BOOK_BUNDLES) {
        return NextResponse.json(
          { ok: false, code: "INVALID_BUNDLE_INDEX", error: "Indeks paczki poza dozwolonym zakresem.", requestId },
          { status: 400, headers }
        );
      }
      if (!Array.isArray(rawChunks) || rawChunks.length === 0 || rawChunks.length > BOOK_CHUNKS_PER_BUNDLE) {
        return NextResponse.json(
          {
            ok: false,
            code: "INVALID_CHUNKS",
            error: `Paczka musi zawierac od 1 do ${BOOK_CHUNKS_PER_BUNDLE} sekcji tekstu.`,
            requestId,
          },
          { status: 400, headers }
        );
      }

      const chunks: KnowledgeBookChunk[] = [];
      for (let i = 0; i < rawChunks.length; i++) {
        const entry = rawChunks[i];
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
        const rec = entry as Record<string, unknown>;
        const text = sanitizePlainText(rec.text, BOOK_CHUNK_MAX_CHARS);
        if (text.length < 4) continue;
        if (containsRawSecretPattern(text)) {
          return NextResponse.json(
            {
              ok: false,
              code: "SECRET_DETECTED",
              error: "Wykryto potencjalny klucz API lub token w tresci dokumentu - zapis zablokowany.",
              requestId,
            },
            { status: 400, headers }
          );
        }
        const seq = Math.max(0, Math.min(MAX_BOOK_CHUNKS - 1, Math.floor(Number(rec.seq) || i)));
        const pageStart = Math.max(1, Math.min(MAX_BOOK_PAGES, Math.floor(Number(rec.pageStart) || 1)));
        const pageEnd = Math.max(
          pageStart,
          Math.min(MAX_BOOK_PAGES, Math.floor(Number(rec.pageEnd) || pageStart))
        );
        const sectionTitle = rec.sectionTitle ? sanitizePlainText(rec.sectionTitle, 110) : null;
        chunks.push({ seq, pageStart, pageEnd, sectionTitle, text });
      }

      if (chunks.length === 0) {
        return NextResponse.json(
          { ok: false, code: "EMPTY_BUNDLE", error: "Paczka nie zawiera czytelnego tekstu.", requestId },
          { status: 400, headers }
        );
      }

      await bookStore.saveBundle({
        ownerUid: auth.user.uid,
        assistantId: profileRecord.assistantId,
        bookId,
        bundleIndex,
        chunks,
        updatedAt: new Date(nowMs).toISOString(),
      });

      return NextResponse.json(
        { ok: true, bookId, bundleIndex, savedChunks: chunks.length, requestId },
        { status: 200, headers }
      );
    }

    if (action === "commit_book") {
      const rawBook = parsed.data.book;
      if (!rawBook || typeof rawBook !== "object" || Array.isArray(rawBook)) {
        return NextResponse.json(
          { ok: false, code: "INVALID_BOOK", error: "Brak metadanych ksiazki/dokumentu.", requestId },
          { status: 400, headers }
        );
      }
      const rec = rawBook as Record<string, unknown>;
      const id = sanitizeBookId(rec.id);
      const title = sanitizePlainText(rec.title, 140);
      const fileName = sanitizePlainText(rec.fileName, 160) || `${title}.pdf`;
      if (!id || title.length < 2) {
        return NextResponse.json(
          { ok: false, code: "INVALID_BOOK_FIELDS", error: "Wymagany jest tytul oraz identyfikator dokumentu.", requestId },
          { status: 400, headers }
        );
      }
      const ftRaw = sanitizePlainText(rec.fileType, 12).toLowerCase() as KnowledgeBookFileType;
      const fileType: KnowledgeBookFileType = VALID_FILE_TYPES.has(ftRaw) ? ftRaw : "pdf";
      const catRaw = sanitizePlainText(rec.category, 24).toLowerCase();
      const category: KnowledgeTileCategory = VALID_CATEGORIES.has(catRaw)
        ? (catRaw as KnowledgeTileCategory)
        : "inne";
      const pageCount = Math.max(1, Math.min(MAX_BOOK_PAGES, Math.floor(Number(rec.pageCount) || 1)));
      const chunkCount = Math.max(1, Math.min(MAX_BOOK_CHUNKS, Math.floor(Number(rec.chunkCount) || 1)));
      const bundleCount = Math.max(1, Math.min(MAX_BOOK_BUNDLES, Math.floor(Number(rec.bundleCount) || 1)));
      const totalChars = Math.max(0, Math.min(2_000_000, Math.floor(Number(rec.totalChars) || 0)));
      const validAsOfRaw = sanitizePlainText(rec.validAsOf, 20);
      const validAsOf = /^\d{4}-\d{2}-\d{2}$/.test(validAsOfRaw)
        ? validAsOfRaw
        : new Date(nowMs).toISOString().slice(0, 10);
      const outline = sanitizePlainText(rec.outline, MAX_BOOK_OUTLINE_CHARS);
      const nowIso = new Date(nowMs).toISOString();

      const existingBooks = profileRecord.profile.knowledgeBooks ?? [];
      const alreadyExists = existingBooks.some((b) => b.id === id);
      if (!alreadyExists && existingBooks.length >= MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT) {
        return NextResponse.json(
          {
            ok: false,
            code: "BOOK_LIMIT_REACHED",
            error: `Osiagnieto limit ${MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT} pelnych dokumentow/ksiazek w bibliotece.`,
            requestId,
          },
          { status: 400, headers }
        );
      }

      const bookRef: AssistantKnowledgeBookRef = {
        id,
        title,
        fileName,
        fileType,
        category,
        pageCount,
        chunkCount,
        bundleCount,
        totalChars,
        validAsOf,
        active: true,
        outline,
        updatedAt: nowIso,
      };

      await bookStore.saveBookMetadata({
        ...bookRef,
        ownerUid: auth.user.uid,
        assistantId: profileRecord.assistantId,
        createdAt: nowIso,
      });

      const nextBooks = [bookRef, ...existingBooks.filter((b) => b.id !== id)];
      const updatedProfileRecord = {
        ...profileRecord,
        profile: {
          ...profileRecord.profile,
          knowledgeBooks: nextBooks,
        },
        updatedAt: nowIso,
      };
      await assistantStore.updateProfile(updatedProfileRecord);
      getSharedAiRuntimeStore().upsertProfileSnapshot(updatedProfileRecord);

      logApiEvent("info", "/api/ai-assistants/knowledge/books", requestId, "Full book committed to knowledge library", {
        uid: auth.user.uid.slice(0, 8),
        bookId: id,
        pageCount,
        chunkCount,
        bundleCount,
        totalChars,
      });

      return NextResponse.json(
        { ok: true, book: bookRef, profile: updatedProfileRecord, requestId },
        { status: 200, headers }
      );
    }

    return NextResponse.json(
      { ok: false, code: "UNKNOWN_ACTION", error: "Nieobslugiwana akcja biblioteki dokumentow.", requestId },
      { status: 400, headers }
    );
  } catch (err) {
    return mapPersistenceErr(err, requestId, headers);
  }
}

export async function handleKnowledgeBooksPatch(
  req: Request,
  deps?: KnowledgeBooksHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const headers = noIndexHeaders(requestId);
  const auth = await requireSignedInFirebaseUser(req, deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers }
    );
  }

  if (!isTrustedAdminOrigin(req, deps?.env ?? (process.env as Record<string, string | undefined>))) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONTENT_TYPE", error: "Wymagany format JSON.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 16 * 1024);
  if (!parsed.ok || !parsed.data) {
    return NextResponse.json(
      { ok: false, code: "INVALID_BODY", error: "Nieprawidlowe dane aktualizacji.", requestId },
      { status: 400, headers }
    );
  }

  const bookId = sanitizeBookId(parsed.data.bookId);
  if (!bookId) {
    return NextResponse.json(
      { ok: false, code: "INVALID_BOOK_ID", error: "Brak identyfikatora dokumentu.", requestId },
      { status: 400, headers }
    );
  }

  try {
    const { assistantStore, bookStore } = resolveStores(deps, auth.projectId, auth.token);
    const profileRecord = await assistantStore.getProfile(auth.user.uid);
    if (!profileRecord) {
      return NextResponse.json(
        { ok: false, code: "PROFILE_NOT_FOUND", error: "Nie znaleziono profilu asystenta.", requestId },
        { status: 404, headers }
      );
    }

    const books = profileRecord.profile.knowledgeBooks ?? [];
    const existing = books.find((b) => b.id === bookId);
    if (!existing) {
      return NextResponse.json(
        { ok: false, code: "BOOK_NOT_FOUND", error: "Nie znaleziono dokumentu w bibliotece.", requestId },
        { status: 404, headers }
      );
    }

    const nowIso = new Date().toISOString();
    const nextTitle =
      typeof parsed.data.title === "string" && parsed.data.title.trim().length >= 2
        ? sanitizePlainText(parsed.data.title, 140)
        : existing.title;
    const catRaw =
      typeof parsed.data.category === "string"
        ? sanitizePlainText(parsed.data.category, 24).toLowerCase()
        : existing.category;
    const nextCategory: KnowledgeTileCategory = VALID_CATEGORIES.has(catRaw)
      ? (catRaw as KnowledgeTileCategory)
      : existing.category;
    const nextActive = typeof parsed.data.active === "boolean" ? parsed.data.active : existing.active;
    const validRaw = typeof parsed.data.validAsOf === "string" ? sanitizePlainText(parsed.data.validAsOf, 20) : "";
    const nextValidAsOf = /^\d{4}-\d{2}-\d{2}$/.test(validRaw) ? validRaw : existing.validAsOf;

    const updatedBook: AssistantKnowledgeBookRef = {
      ...existing,
      title: nextTitle,
      category: nextCategory,
      active: nextActive,
      validAsOf: nextValidAsOf,
      updatedAt: nowIso,
    };

    await bookStore.saveBookMetadata({
      ...updatedBook,
      ownerUid: auth.user.uid,
      assistantId: profileRecord.assistantId,
      createdAt: existing.updatedAt || nowIso,
    });

    const nextBooks = books.map((b) => (b.id === bookId ? updatedBook : b));
    const updatedProfileRecord = {
      ...profileRecord,
      profile: {
        ...profileRecord.profile,
        knowledgeBooks: nextBooks,
      },
      updatedAt: nowIso,
    };
    await assistantStore.updateProfile(updatedProfileRecord);
    getSharedAiRuntimeStore().upsertProfileSnapshot(updatedProfileRecord);

    return NextResponse.json(
      { ok: true, book: updatedBook, profile: updatedProfileRecord, requestId },
      { status: 200, headers }
    );
  } catch (err) {
    return mapPersistenceErr(err, requestId, headers);
  }
}

export async function handleKnowledgeBooksDelete(
  req: Request,
  deps?: KnowledgeBooksHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const headers = noIndexHeaders(requestId);
  const auth = await requireSignedInFirebaseUser(req, deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers }
    );
  }

  if (!isTrustedAdminOrigin(req, deps?.env ?? (process.env as Record<string, string | undefined>))) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers }
    );
  }

  const url = new URL(req.url);
  let bookId = sanitizeBookId(url.searchParams.get("bookId"));
  if (!bookId && isJsonContentType(req)) {
    const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 4 * 1024);
    if (parsed.ok && parsed.data) {
      bookId = sanitizeBookId(parsed.data.bookId);
    }
  }
  if (!bookId) {
    return NextResponse.json(
      { ok: false, code: "INVALID_BOOK_ID", error: "Brak identyfikatora dokumentu do usuniecia.", requestId },
      { status: 400, headers }
    );
  }

  try {
    const { assistantStore, bookStore } = resolveStores(deps, auth.projectId, auth.token);
    const profileRecord = await assistantStore.getProfile(auth.user.uid);
    if (!profileRecord) {
      return NextResponse.json(
        { ok: false, code: "PROFILE_NOT_FOUND", error: "Nie znaleziono profilu asystenta.", requestId },
        { status: 404, headers }
      );
    }

    const books = profileRecord.profile.knowledgeBooks ?? [];
    const target = books.find((b) => b.id === bookId);
    if (!target) {
      return NextResponse.json(
        { ok: false, code: "BOOK_NOT_FOUND", error: "Nie znaleziono dokumentu w bibliotece.", requestId },
        { status: 404, headers }
      );
    }

    await bookStore.deleteBook(auth.user.uid, target.id, target.bundleCount);

    const nowIso = new Date().toISOString();
    const nextBooks = books.filter((b) => b.id !== bookId);
    const updatedProfileRecord = {
      ...profileRecord,
      profile: {
        ...profileRecord.profile,
        knowledgeBooks: nextBooks,
      },
      updatedAt: nowIso,
    };
    await assistantStore.updateProfile(updatedProfileRecord);
    getSharedAiRuntimeStore().upsertProfileSnapshot(updatedProfileRecord);

    logApiEvent("info", "/api/ai-assistants/knowledge/books", requestId, "Full book deleted from knowledge library", {
      uid: auth.user.uid.slice(0, 8),
      bookId: target.id,
      bundleCount: target.bundleCount,
    });

    return NextResponse.json(
      { ok: true, deletedBookId: target.id, profile: updatedProfileRecord, requestId },
      { status: 200, headers }
    );
  } catch (err) {
    return mapPersistenceErr(err, requestId, headers);
  }
}

export function handleKnowledgeBooksMethodNotAllowed(): Response {
  return methodNotAllowedResponse(["GET", "POST", "PATCH", "DELETE"]);
}
