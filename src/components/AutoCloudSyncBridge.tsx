"use client";

import { useEffect, useRef } from "react";
import type { User } from "firebase/auth";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";
import {
  CLOUD_PENDING_PUSH_KEY,
  isApplyingCloudSnapshot,
  isSyncableStorageKey,
  LOCAL_CLOUD_DIRTY_EVENT,
  markLocalCloudDirty,
  pushCompanyToCloud,
  reconcileCompanyOnSignIn,
  subscribeCompanyCloudRealtime,
} from "@/lib/cloudSync";
import { runLegacySecretScrubMigration } from "@/lib/backupSecurity";

const PUSH_DEBOUNCE_MS = 800;
const PUSH_MAX_WAIT_MS = 6_000;
const WAKEUP_RECONCILE_MIN_GAP_MS = 3_000;
const RETRY_DELAYS_MS = [3_000, 10_000, 30_000] as const;

/**
 * Silent global real-time sync coordinator for signed-in Google accounts.
 * - Watches ONLY allowlisted important CalcuPDF stores (profile, style, team, catalog,
 *   contractors, seller profiles, stamp, desk layout/statuses, and all saved docs/drafts).
 * - Ignores no-op writes (identical values) and ephemeral UI/transfer keys.
 * - Debounces rapid edits (1.2s, max wait 8s), flushes immediately on tab hide/close,
 *   retries transiently failed pushes with exponential backoff, streams live
 *   cross-device updates via Firestore `onSnapshot`, AND reconciles over HTTPS on
 *   mobile wake-up / tab focus / reconnect so laptop <-> phone stay in lockstep.
 */
export function AutoCloudSyncBridge() {
  const userRef = useRef<User | null>(null);
  const pushTimerRef = useRef<number | null>(null);
  const maxWaitTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryAttemptRef = useRef(0);
  const realtimeReadyRef = useRef(false);
  const dirtyRef = useRef(false);
  const lastWakeupReconcileRef = useRef(0);
  const unsubRealtimeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Idempotent P0-04 startup cleanup: scrub any historical localTestKey from localStorage & IndexedDB
    void runLegacySecretScrubMigration();
    if (!isFirebaseConfigured()) return;

    let active = true;
    let unsubAuth: (() => void) | null = null;

    const clearPushTimers = () => {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      if (maxWaitTimerRef.current !== null) {
        window.clearTimeout(maxWaitTimerRef.current);
        maxWaitTimerRef.current = null;
      }
    };

    const clearRetryTimer = () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };

    const flushPushNow = () => {
      clearPushTimers();
      clearRetryTimer();

      const uid = userRef.current?.uid;
      if (!active || !uid || !realtimeReadyRef.current || isApplyingCloudSnapshot()) {
        return;
      }
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return;
      }

      dirtyRef.current = false;
      void pushCompanyToCloud(uid)
        .then(() => {
          retryAttemptRef.current = 0;
        })
        .catch(() => {
          if (!active || !userRef.current?.uid) return;
          dirtyRef.current = true;
          const attempt = retryAttemptRef.current;
          if (attempt < RETRY_DELAYS_MS.length) {
            const delay = RETRY_DELAYS_MS[attempt];
            retryAttemptRef.current = attempt + 1;
            clearRetryTimer();
            retryTimerRef.current = window.setTimeout(() => {
              retryTimerRef.current = null;
              if (dirtyRef.current) flushPushNow();
            }, delay);
          }
        });
    };

    const reconcileOnWakeUp = () => {
      const uid = userRef.current?.uid;
      if (!active || !uid || !realtimeReadyRef.current || isApplyingCloudSnapshot()) {
        return;
      }
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return;
      }
      if (dirtyRef.current || localStorage.getItem(CLOUD_PENDING_PUSH_KEY)) {
        flushPushNow();
        return;
      }
      const now = Date.now();
      if (now - lastWakeupReconcileRef.current < WAKEUP_RECONCILE_MIN_GAP_MS) {
        return;
      }
      lastWakeupReconcileRef.current = now;
      void reconcileCompanyOnSignIn(uid).catch(() => {
        /* non-blocking background wakeup sync */
      });
    };

    const scheduleAutoPush = () => {
      const uid = userRef.current?.uid;
      if (!uid || isApplyingCloudSnapshot()) return;

      dirtyRef.current = true;
      markLocalCloudDirty();

      if (!realtimeReadyRef.current) {
        // Initial HTTPS reconciliation will pick up the pending dirty flag automatically
        return;
      }

      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
      pushTimerRef.current = window.setTimeout(() => {
        pushTimerRef.current = null;
        flushPushNow();
      }, PUSH_DEBOUNCE_MS);

      if (maxWaitTimerRef.current === null) {
        maxWaitTimerRef.current = window.setTimeout(() => {
          maxWaitTimerRef.current = null;
          if (dirtyRef.current) flushPushNow();
        }, PUSH_MAX_WAIT_MS);
      }
    };

    const stopRealtime = () => {
      if (unsubRealtimeRef.current) {
        unsubRealtimeRef.current();
        unsubRealtimeRef.current = null;
      }
      realtimeReadyRef.current = false;
    };

    const startRealtimeForUser = (uid: string) => {
      stopRealtime();
      retryAttemptRef.current = 0;

      void subscribeCompanyCloudRealtime(uid, {
        onReady: () => {
          if (!active || userRef.current?.uid !== uid) return;
          realtimeReadyRef.current = true;
          lastWakeupReconcileRef.current = Date.now();
          const hasPending =
            dirtyRef.current || Boolean(localStorage.getItem(CLOUD_PENDING_PUSH_KEY));
          if (hasPending) {
            flushPushNow();
          }
        },
      }).then((unsub) => {
        if (!active || userRef.current?.uid !== uid) {
          unsub();
          return;
        }
        unsubRealtimeRef.current = unsub;
      });
    };

    // Intercept localStorage writes ONLY for allowlisted important keys + actual value changes
    const origGetItem = Storage.prototype.getItem;
    const origSetItem = Storage.prototype.setItem;
    const origRemoveItem = Storage.prototype.removeItem;

    Storage.prototype.setItem = function patchedSetItem(key: string, value: string) {
      let prevValue: string | null = null;
      const shouldCheck =
        this === window.localStorage &&
        !isApplyingCloudSnapshot() &&
        isSyncableStorageKey(key);

      if (shouldCheck) {
        try {
          prevValue = origGetItem.call(this, key);
        } catch {
          prevValue = null;
        }
      }

      origSetItem.call(this, key, value);

      if (shouldCheck && prevValue !== value) {
        scheduleAutoPush();
      }
    };

    Storage.prototype.removeItem = function patchedRemoveItem(key: string) {
      let hadValue = false;
      const shouldCheck =
        this === window.localStorage &&
        !isApplyingCloudSnapshot() &&
        isSyncableStorageKey(key);

      if (shouldCheck) {
        try {
          hadValue = origGetItem.call(this, key) !== null;
        } catch {
          hadValue = true;
        }
      }

      origRemoveItem.call(this, key);

      if (shouldCheck && hadValue) {
        scheduleAutoPush();
      }
    };

    void subscribeAuthState((u) => {
      if (!active) return;
      const prevUid = userRef.current?.uid ?? null;
      const nextUid = u?.uid ?? null;
      userRef.current = u;

      if (prevUid !== nextUid) {
        clearPushTimers();
        clearRetryTimer();
        stopRealtime();
        if (nextUid) {
          startRealtimeForUser(nextUid);
        }
      }
    }).then((fn) => {
      if (active) unsubAuth = fn;
      else fn();
    });

    // Flush on tab hide/close; reconcile over HTTPS on tab/phone wake-up
    const onVisibilityChange = () => {
      if (!userRef.current?.uid) return;
      if (document.visibilityState === "hidden") {
        if (dirtyRef.current || localStorage.getItem(CLOUD_PENDING_PUSH_KEY)) {
          flushPushNow();
        }
      } else if (document.visibilityState === "visible") {
        reconcileOnWakeUp();
      }
    };

    const onWindowFocus = () => {
      if (!userRef.current?.uid) return;
      reconcileOnWakeUp();
    };

    const onPageHide = () => {
      if (
        userRef.current?.uid &&
        (dirtyRef.current || localStorage.getItem(CLOUD_PENDING_PUSH_KEY))
      ) {
        flushPushNow();
      }
    };

    const onOnline = () => {
      if (!userRef.current?.uid) return;
      retryAttemptRef.current = 0;
      reconcileOnWakeUp();
    };

    const onPageShow = () => {
      if (!userRef.current?.uid) return;
      reconcileOnWakeUp();
    };

    const onExplicitLocalDirty = () => {
      scheduleAutoPush();
    };

    // Keep same-browser open tabs synchronized when another tab changes syncable keys
    const onCrossTabStorage = (ev: StorageEvent) => {
      if (!ev.key || !isSyncableStorageKey(ev.key)) return;
      window.dispatchEvent(new Event("calcupdf-workspace-sync"));
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onWindowFocus);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("online", onOnline);
    window.addEventListener("storage", onCrossTabStorage);
    window.addEventListener(LOCAL_CLOUD_DIRTY_EVENT, onExplicitLocalDirty);

    return () => {
      active = false;
      clearPushTimers();
      clearRetryTimer();
      stopRealtime();
      if (unsubAuth) unsubAuth();
      Storage.prototype.setItem = origSetItem;
      Storage.prototype.removeItem = origRemoveItem;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onWindowFocus);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("storage", onCrossTabStorage);
      window.removeEventListener(LOCAL_CLOUD_DIRTY_EVENT, onExplicitLocalDirty);
    };
  }, []);

  return null;
}
