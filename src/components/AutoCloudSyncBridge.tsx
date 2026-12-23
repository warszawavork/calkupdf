"use client";

import { useEffect, useRef } from "react";
import type { User } from "firebase/auth";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";
import {
  CLOUD_LAST_SYNC_AT_KEY,
  isApplyingCloudSnapshot,
  pullCompanyFromCloud,
  pushCompanyToCloud,
} from "@/lib/cloudSync";

const IGNORED_KEYS = new Set<string>([
  CLOUD_LAST_SYNC_AT_KEY,
  "calcupdf_consent_v2",
  "calcupdf_admin_ai_slots_v1",
  "calcupdf_lang",
  "calcupdf_theme",
]);

/**
 * Silent global bridge that keeps Moje Biurko + Company Profile + all 14 document stores
 * automatically synced between devices (desktop <-> phone) for signed-in Google accounts.
 */
export function AutoCloudSyncBridge() {
  const userRef = useRef<User | null>(null);
  const pushTimerRef = useRef<number | null>(null);
  const pushingRef = useRef(false);
  const initialPullDoneRef = useRef(false);

  useEffect(() => {
    if (!isFirebaseConfigured() || typeof window === "undefined") return;

    let active = true;
    let unsubAuth: (() => void) | null = null;

    const scheduleAutoPush = () => {
      const uid = userRef.current?.uid;
      if (!uid || !initialPullDoneRef.current || isApplyingCloudSnapshot()) return;
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = window.setTimeout(() => {
        if (!active || !userRef.current?.uid || pushingRef.current) return;
        pushingRef.current = true;
        void pushCompanyToCloud(userRef.current.uid)
          .catch(() => {
            /* silent background retry on next edit */
          })
          .finally(() => {
            pushingRef.current = false;
          });
      }, 3000);
    };

    const pullLatest = (uid: string) => {
      void pullCompanyFromCloud(uid, { force: false })
        .catch(() => {
          /* ignore offline errors */
        })
        .finally(() => {
          initialPullDoneRef.current = true;
        });
    };

    // Intercept localStorage writes for calcupdf_* keys to auto-push 3s after any save
    const origSetItem = Storage.prototype.setItem;
    const origRemoveItem = Storage.prototype.removeItem;

    Storage.prototype.setItem = function patchedSetItem(key: string, value: string) {
      origSetItem.call(this, key, value);
      if (
        this === window.localStorage &&
        key.startsWith("calcupdf_") &&
        !IGNORED_KEYS.has(key) &&
        !isApplyingCloudSnapshot()
      ) {
        scheduleAutoPush();
      }
    };

    Storage.prototype.removeItem = function patchedRemoveItem(key: string) {
      origRemoveItem.call(this, key);
      if (
        this === window.localStorage &&
        key.startsWith("calcupdf_") &&
        !IGNORED_KEYS.has(key) &&
        !isApplyingCloudSnapshot()
      ) {
        scheduleAutoPush();
      }
    };

    void subscribeAuthState((u) => {
      if (!active) return;
      userRef.current = u;
      if (u?.uid) {
        pullLatest(u.uid);
      }
    }).then((fn) => {
      if (active) unsubAuth = fn;
      else fn();
    });

    const onFocusOrOnline = () => {
      if (document.visibilityState === "visible" && userRef.current?.uid) {
        pullLatest(userRef.current.uid);
      }
    };

    document.addEventListener("visibilitychange", onFocusOrOnline);
    window.addEventListener("online", onFocusOrOnline);

    return () => {
      active = false;
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
      if (unsubAuth) unsubAuth();
      Storage.prototype.setItem = origSetItem;
      Storage.prototype.removeItem = origRemoveItem;
      document.removeEventListener("visibilitychange", onFocusOrOnline);
      window.removeEventListener("online", onFocusOrOnline);
    };
  }, []);

  return null;
}
