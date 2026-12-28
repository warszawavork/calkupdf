/**
 * Durable Full-Book & Large-Document Storage Adapter (`ai_knowledge_docs` + `ai_knowledge_chunks`).
 *
 * Security & Isolation:
 * - Every document written carries `ownerUid` matching the verified Firebase caller UID,
 *   enforced by Firestore Rules (`resource.data.ownerUid == request.auth.uid || isAdmin()`).
 * - Document IDs are strictly prefixed with `{ownerUid}__{bookId}` to eliminate cross-tenant collisions.
 * - Zero composite Firestore indexes required: reads target exact deterministic bundle IDs
 *   declared in `assistant_profiles/{ownerUid}.profile.knowledgeBooks`.
 */

import {
  ASSISTANT_COLLECTIONS,
  FirestoreRestDocumentClient,
} from "./assistantFirestoreRest";
import type { AssistantKnowledgeBookRef } from "./assistantStudioTypes";
import type { KnowledgeBookChunk } from "./knowledgeBookChunker";

export interface StoredBookMetadataDoc extends AssistantKnowledgeBookRef {
  ownerUid: string;
  assistantId: string;
  createdAt: string;
}

export interface StoredBookBundleDoc {
  ownerUid: string;
  assistantId: string;
  bookId: string;
  bundleIndex: number;
  chunks: KnowledgeBookChunk[];
  updatedAt: string;
}

export interface KnowledgeBookStore {
  saveBundle(bundle: StoredBookBundleDoc): Promise<void>;
  getBundle(ownerUid: string, bookId: string, bundleIndex: number): Promise<StoredBookBundleDoc | null>;
  loadBookChunks(ownerUid: string, bookId: string, bundleCount: number): Promise<KnowledgeBookChunk[]>;
  saveBookMetadata(doc: StoredBookMetadataDoc): Promise<void>;
  deleteBook(ownerUid: string, bookId: string, bundleCount: number): Promise<void>;
}

export function makeBookMetaDocId(ownerUid: string, bookId: string): string {
  return `${ownerUid}__${bookId}`;
}

export function makeBookBundleDocId(ownerUid: string, bookId: string, bundleIndex: number): string {
  return `${ownerUid}__${bookId}__b${bundleIndex}`;
}

export class FirestoreRestKnowledgeBookStore implements KnowledgeBookStore {
  private readonly client: FirestoreRestDocumentClient;

  constructor(params: {
    projectId: string;
    idToken: string;
    fetchImpl?: typeof fetch;
  }) {
    this.client = new FirestoreRestDocumentClient(params);
  }

  async saveBundle(bundle: StoredBookBundleDoc): Promise<void> {
    const docId = makeBookBundleDocId(bundle.ownerUid, bundle.bookId, bundle.bundleIndex);
    await this.client.setDoc(ASSISTANT_COLLECTIONS.knowledgeChunks, docId, bundle);
  }

  async getBundle(
    ownerUid: string,
    bookId: string,
    bundleIndex: number
  ): Promise<StoredBookBundleDoc | null> {
    const docId = makeBookBundleDocId(ownerUid, bookId, bundleIndex);
    return this.client.getDoc<StoredBookBundleDoc>(ASSISTANT_COLLECTIONS.knowledgeChunks, docId);
  }

  async loadBookChunks(
    ownerUid: string,
    bookId: string,
    bundleCount: number
  ): Promise<KnowledgeBookChunk[]> {
    const safeCount = Math.max(0, Math.min(30, Math.floor(bundleCount)));
    if (safeCount === 0) return [];
    const indices = Array.from({ length: safeCount }, (_, i) => i);
    const results = await Promise.all(
      indices.map((idx) =>
        this.getBundle(ownerUid, bookId, idx).catch(() => null)
      )
    );
    const chunks: KnowledgeBookChunk[] = [];
    for (const bundle of results) {
      if (bundle && Array.isArray(bundle.chunks)) {
        for (const ch of bundle.chunks) {
          if (ch && typeof ch.text === "string" && ch.text.trim()) {
            chunks.push(ch);
          }
        }
      }
    }
    chunks.sort((a, b) => a.seq - b.seq);
    return chunks;
  }

  async saveBookMetadata(doc: StoredBookMetadataDoc): Promise<void> {
    const docId = makeBookMetaDocId(doc.ownerUid, doc.id);
    await this.client.setDoc(ASSISTANT_COLLECTIONS.knowledgeDocs, docId, doc);
  }

  async deleteBook(ownerUid: string, bookId: string, bundleCount: number): Promise<void> {
    const safeCount = Math.max(0, Math.min(30, Math.floor(bundleCount)));
    const deletes: Promise<void>[] = [];
    for (let i = 0; i < safeCount; i++) {
      const bId = makeBookBundleDocId(ownerUid, bookId, i);
      deletes.push(
        this.client.deleteDoc(ASSISTANT_COLLECTIONS.knowledgeChunks, bId).catch(() => undefined)
      );
    }
    deletes.push(
      this.client
        .deleteDoc(ASSISTANT_COLLECTIONS.knowledgeDocs, makeBookMetaDocId(ownerUid, bookId))
        .catch(() => undefined)
    );
    await Promise.all(deletes);
  }
}

export class InMemoryKnowledgeBookStore implements KnowledgeBookStore {
  private readonly meta = new Map<string, StoredBookMetadataDoc>();
  private readonly bundles = new Map<string, StoredBookBundleDoc>();

  async saveBundle(bundle: StoredBookBundleDoc): Promise<void> {
    const key = makeBookBundleDocId(bundle.ownerUid, bundle.bookId, bundle.bundleIndex);
    this.bundles.set(key, {
      ...bundle,
      chunks: bundle.chunks.map((c) => ({ ...c })),
    });
  }

  async getBundle(
    ownerUid: string,
    bookId: string,
    bundleIndex: number
  ): Promise<StoredBookBundleDoc | null> {
    const key = makeBookBundleDocId(ownerUid, bookId, bundleIndex);
    const found = this.bundles.get(key);
    return found
      ? { ...found, chunks: found.chunks.map((c) => ({ ...c })) }
      : null;
  }

  async loadBookChunks(
    ownerUid: string,
    bookId: string,
    bundleCount: number
  ): Promise<KnowledgeBookChunk[]> {
    const safeCount = Math.max(0, Math.min(30, Math.floor(bundleCount)));
    const out: KnowledgeBookChunk[] = [];
    for (let i = 0; i < safeCount; i++) {
      const b = await this.getBundle(ownerUid, bookId, i);
      if (b) out.push(...b.chunks);
    }
    out.sort((a, b) => a.seq - b.seq);
    return out;
  }

  async saveBookMetadata(doc: StoredBookMetadataDoc): Promise<void> {
    this.meta.set(makeBookMetaDocId(doc.ownerUid, doc.id), { ...doc });
  }

  async deleteBook(ownerUid: string, bookId: string, bundleCount: number): Promise<void> {
    const safeCount = Math.max(0, Math.min(30, Math.floor(bundleCount)));
    for (let i = 0; i < safeCount; i++) {
      this.bundles.delete(makeBookBundleDocId(ownerUid, bookId, i));
    }
    this.meta.delete(makeBookMetaDocId(ownerUid, bookId));
  }
}
