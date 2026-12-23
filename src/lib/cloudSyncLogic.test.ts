import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildCloudSnapshotFromStorage,
  computePayloadContentHash,
  computeStorageMutationsFromCloud,
  decideInitialSyncAction,
  hasMeaningfulLocalData,
  isSyncableStorageKey,
  CMR_ROUTES_STORAGE_KEY,
} from "./cloudSyncLogic";
import {
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_DEFAULT_STYLE_ID,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLE,
} from "@/types/offer";
import { CONTRACTORS_STORAGE_KEY } from "./contractors";
import { SELLER_PROFILES_STORAGE_KEY } from "./catalog";
import { STAMP_STORAGE_KEY } from "./stampGenerator";
import { DESK_META_STORAGE_KEY } from "./workspaceDesk";
import { WORKSPACE_CONFIG_KEY } from "./workspaceConfig";
import { ACTIVE_EMPLOYEE_ID_STORAGE_KEY } from "./companyTeam";
import { OFFER_DRAFT_STORAGE_KEY } from "./workspaceShortcuts";

describe("cloudSyncLogic", () => {
  it("strictly allowlists important business keys and ignores device/UI/ephemeral keys", () => {
    assert.equal(isSyncableStorageKey(STORAGE_KEY_COMPANY), true);
    assert.equal(isSyncableStorageKey(CONTRACTORS_STORAGE_KEY), true);
    assert.equal(isSyncableStorageKey(SELLER_PROFILES_STORAGE_KEY), true);
    assert.equal(isSyncableStorageKey(STAMP_STORAGE_KEY), true);
    assert.equal(isSyncableStorageKey(DESK_META_STORAGE_KEY), true);
    assert.equal(isSyncableStorageKey(CMR_ROUTES_STORAGE_KEY), true);
    assert.equal(isSyncableStorageKey(WORKSPACE_CONFIG_KEY), true);

    // Ephemeral / UI / metadata keys must NEVER trigger cloud sync
    assert.equal(isSyncableStorageKey("calcupdf_lang_v1"), false);
    assert.equal(isSyncableStorageKey("calcupdf_theme_v1"), false);
    assert.equal(isSyncableStorageKey("calcupdf_consent_v2"), false);
    assert.equal(isSyncableStorageKey("calcupdf_pwa_dismissed_v1"), false);
    assert.equal(isSyncableStorageKey("calcupdf_chunk_reload_at"), false);
    assert.equal(isSyncableStorageKey("calcupdf_transfer_offer_items_v1"), false);
    assert.equal(isSyncableStorageKey("calcupdf_cloud_last_sync_at"), false);
    assert.equal(isSyncableStorageKey("calcupdf_cloud_pending_push_v1"), false);
  });

  it("collects full workspaceDesk fields and newly added business stores into snapshot", () => {
    const snap = buildCloudSnapshotFromStorage(
      {
        [STORAGE_KEY_COMPANY]: JSON.stringify({ companyName: "BudMax Sp. z o.o." }),
        [CONTRACTORS_STORAGE_KEY]: JSON.stringify([{ id: "c1", name: "Klient A", nip: "123" }]),
        [SELLER_PROFILES_STORAGE_KEY]: JSON.stringify([{ id: "s1", label: "Firma 2", name: "F2" }]),
        [DESK_META_STORAGE_KEY]: JSON.stringify({ statuses: { "offer-1": "paid" }, pinnedIds: ["offer-1"] }),
        [CMR_ROUTES_STORAGE_KEY]: JSON.stringify([{ id: "r1", name: "WAW-BER" }]),
        [WORKSPACE_CONFIG_KEY]: JSON.stringify({
          version: 1,
          deskTitle: "Biuro Pawła",
          layout: "compact",
          pinnedToolIds: ["offer", "invoice"],
          folders: [{ id: "f1", name: "2026", color: "amber", createdAt: "2026-01-01" }],
          notes: [{ id: "n1", title: "Notatka", content: "Treść", folderId: null, updatedAt: "2026-01-01" }],
          showNote: true,
          quickNote: "Zadzwonić do hurtowni",
          showSavedShortcuts: true,
          trash: [],
        }),
      },
      { clientId: "tab-1", nowIso: "2026-12-23T10:00:00.000Z" }
    );

    assert.equal(hasMeaningfulLocalData(snap), true);
    assert.equal(snap.syncMeta?.version, 2);
    assert.equal(snap.syncMeta?.clientId, "tab-1");
    assert.equal(snap.workspaceDesk?.layout, "compact");
    assert.deepEqual(snap.workspaceDesk?.pinnedToolIds, ["offer", "invoice"]);
    assert.equal(snap.workspaceDesk?.quickNote, "Zadzwonić do hurtowni");
    assert.equal(snap.workspaceDesk?.showNote, true);
    assert.ok(snap.workspaceDocuments?.[CONTRACTORS_STORAGE_KEY]);
    assert.ok(snap.workspaceDocuments?.[SELLER_PROFILES_STORAGE_KEY]);
    assert.ok(snap.workspaceDocuments?.[DESK_META_STORAGE_KEY]);
    assert.ok(snap.workspaceDocuments?.[CMR_ROUTES_STORAGE_KEY]);
    assert.equal(Object.keys(snap).length <= 15, true);
  });

  it("produces identical contentHash regardless of timestamps or object key ordering", () => {
    const snapA = buildCloudSnapshotFromStorage(
      {
        [STORAGE_KEY_COMPANY]: JSON.stringify({ companyName: "ACME", companyNip: "111" }),
        [CONTRACTORS_STORAGE_KEY]: JSON.stringify([{ id: "1", name: "A" }]),
      },
      { clientId: "tab-A", nowIso: "2026-12-23T10:00:00.000Z" }
    );
    const snapB = buildCloudSnapshotFromStorage(
      {
        [STORAGE_KEY_COMPANY]: JSON.stringify({ companyNip: "111", companyName: "ACME" }),
        [CONTRACTORS_STORAGE_KEY]: JSON.stringify([{ id: "1", name: "A" }]),
      },
      { clientId: "tab-B", nowIso: "2026-12-23T12:30:00.000Z" }
    );

    assert.equal(snapA.syncMeta?.contentHash, snapB.syncMeta?.contentHash);
    assert.equal(computePayloadContentHash(snapA), computePayloadContentHash(snapB));
  });

  it("propagates deletions cleanly in v2 without wiping keys omitted solely due to budget", () => {
    const cloudPayload = buildCloudSnapshotFromStorage(
      {
        [STORAGE_KEY_COMPANY]: JSON.stringify({ companyName: "Nowa Firma" }),
        [CONTRACTORS_STORAGE_KEY]: JSON.stringify([{ id: "c1", name: "Klient" }]),
      },
      { clientId: "tab-remote", nowIso: "2026-12-23T11:00:00.000Z" }
    );
    // Simulate a key omitted because of budget cap
    cloudPayload.syncMeta = {
      ...cloudPayload.syncMeta!,
      omittedForBudget: [STORAGE_KEY_HISTORY],
    };

    const localBefore = {
      [STORAGE_KEY_COMPANY]: JSON.stringify({ companyName: "Stara Firma" }),
      [ACTIVE_EMPLOYEE_ID_STORAGE_KEY]: "emp_123",
      [STORAGE_KEY_DEFAULT_STYLE_ID]: "style_old",
      [OFFER_DRAFT_STORAGE_KEY]: JSON.stringify({ oldDraft: true }),
      [STORAGE_KEY_HISTORY]: JSON.stringify([{ id: "big-offer" }]),
    };

    const plan = computeStorageMutationsFromCloud(cloudPayload, localBefore);

    // Updated company + added contractors
    assert.ok(plan.sets[STORAGE_KEY_COMPANY]);
    assert.ok(plan.sets[CONTRACTORS_STORAGE_KEY]);

    // Deleted activeEmployeeId, defaultStyleId, and offer draft must be removed!
    assert.ok(plan.removes.includes(ACTIVE_EMPLOYEE_ID_STORAGE_KEY));
    assert.ok(plan.removes.includes(STORAGE_KEY_DEFAULT_STYLE_ID));
    assert.ok(plan.removes.includes(OFFER_DRAFT_STORAGE_KEY));

    // Omitted-for-budget history must NOT be deleted on the receiving device
    assert.equal(plan.removes.includes(STORAGE_KEY_HISTORY), false);
  });

  it("trims history arrays and drops drafts before dropping critical business stores when over budget", () => {
    const bigHistory = Array.from({ length: 40 }, (_, i) => ({
      id: `off_${i}`,
      docNumber: `OF/${i}`,
      notes: "X".repeat(2500),
    }));
    const snap = buildCloudSnapshotFromStorage(
      {
        [CONTRACTORS_STORAGE_KEY]: JSON.stringify([{ id: "c1", name: "Important Client" }]),
        [STORAGE_KEY_HISTORY]: JSON.stringify(bigHistory),
        [OFFER_DRAFT_STORAGE_KEY]: JSON.stringify({ draft: "D".repeat(20_000) }),
      },
      { maxBytes: 45_000 }
    );

    assert.equal(snap.approxBytes <= 45_000, true);
    assert.ok(snap.workspaceDocuments?.[CONTRACTORS_STORAGE_KEY]);
    // History trimmed rather than dropped completely
    const syncedHistory = JSON.parse(snap.workspaceDocuments?.[STORAGE_KEY_HISTORY] || "[]");
    assert.ok(Array.isArray(syncedHistory) && syncedHistory.length > 0 && syncedHistory.length < 40);
  });

  it("decides initial sync action accurately across first login, fresh device, offline edits, and conflicts", () => {
    // 1. First login: empty cloud + local data -> push-local!
    assert.equal(
      decideInitialSyncAction({
        cloudExists: false,
        cloudHash: null,
        cloudUpdatedAt: null,
        localHash: "aaaa",
        localHasData: true,
        lastSyncedHash: null,
        lastSyncedAt: null,
        pendingLocalModifiedAt: null,
      }),
      "push-local"
    );

    // 2. Empty cloud + empty local -> noop
    assert.equal(
      decideInitialSyncAction({
        cloudExists: false,
        cloudHash: null,
        cloudUpdatedAt: null,
        localHash: "0000",
        localHasData: false,
        lastSyncedHash: null,
        lastSyncedAt: null,
        pendingLocalModifiedAt: null,
      }),
      "noop"
    );

    // 3. Fresh device + populated cloud -> pull-cloud
    assert.equal(
      decideInitialSyncAction({
        cloudExists: true,
        cloudHash: "bbbb",
        cloudUpdatedAt: "2026-12-23T10:00:00.000Z",
        localHash: "0000",
        localHasData: false,
        lastSyncedHash: null,
        lastSyncedAt: null,
        pendingLocalModifiedAt: null,
      }),
      "pull-cloud"
    );

    // 4. Matching hashes -> noop
    assert.equal(
      decideInitialSyncAction({
        cloudExists: true,
        cloudHash: "cccc",
        cloudUpdatedAt: "2026-12-23T10:00:00.000Z",
        localHash: "cccc",
        localHasData: true,
        lastSyncedHash: "cccc",
        lastSyncedAt: "2026-12-23T10:00:00.000Z",
        pendingLocalModifiedAt: null,
      }),
      "noop"
    );

    // 5. Offline edit on this device while cloud unchanged -> push-local
    assert.equal(
      decideInitialSyncAction({
        cloudExists: true,
        cloudHash: "base",
        cloudUpdatedAt: "2026-12-23T10:00:00.000Z",
        localHash: "edited_local",
        localHasData: true,
        lastSyncedHash: "base",
        lastSyncedAt: "2026-12-23T10:00:00.000Z",
        pendingLocalModifiedAt: "2026-12-23T10:05:00.000Z",
      }),
      "push-local"
    );

    // 6. Another device pushed newer changes after our offline edit -> pull-cloud
    assert.equal(
      decideInitialSyncAction({
        cloudExists: true,
        cloudHash: "newer_remote",
        cloudUpdatedAt: "2026-12-23T10:10:00.000Z",
        localHash: "older_local",
        localHasData: true,
        lastSyncedHash: "base",
        lastSyncedAt: "2026-12-23T10:00:00.000Z",
        pendingLocalModifiedAt: "2026-12-23T10:05:00.000Z",
      }),
      "pull-cloud"
    );

    // 7. Identical local style key check: empty snapshot reports hasMeaningfulLocalData = false
    const emptySnap = buildCloudSnapshotFromStorage({});
    assert.equal(hasMeaningfulLocalData(emptySnap), false);
    assert.equal(emptySnap.style, null);
    assert.equal(STORAGE_KEY_STYLE.startsWith("calcupdf_"), true);
  });

  it("strips all undefined values recursively (including workspaceDesk.trash) so Firestore setDoc never fails", () => {
    const snap = buildCloudSnapshotFromStorage({
      [WORKSPACE_CONFIG_KEY]: JSON.stringify({
        version: 1,
        deskTitle: "Biuro",
        folders: [{ id: "f1", name: "Klient", color: "amber", createdAt: "2026-01-01" }],
        trash: [
          {
            id: "tr-1",
            kind: "folder",
            title: "Usunięty folder",
            subtitle: "Folder (0)",
            deletedAt: "2026-01-02",
          },
        ],
      }),
    });

    const assertNoUndefined = (node: unknown, path = "root"): void => {
      assert.notEqual(node, undefined, `Found undefined at ${path}`);
      if (Array.isArray(node)) {
        node.forEach((v, idx) => assertNoUndefined(v, `${path}[${idx}]`));
        return;
      }
      if (node && typeof node === "object") {
        for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
          assert.notEqual(v, undefined, `Found undefined property at ${path}.${k}`);
          assertNoUndefined(v, `${path}.${k}`);
        }
      }
    };

    assertNoUndefined(snap);
    assert.equal(snap.workspaceDesk?.trash?.length, 1);
  });
});
