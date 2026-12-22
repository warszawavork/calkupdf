export const CONSENT_STORAGE_KEY = "calcupdf_consent_v2";
export const CONSENT_LEGACY_KEYS = ["calcupdf_consent_v1"] as const;

export type ConsentLevel = "all" | "essential" | "custom" | "unset";

export interface StoredConsent {
  level: "all" | "essential" | "custom";
  ads: boolean;
  analytics: boolean;
  gpcApplied?: boolean;
  acceptedAt: string;
}

export function isGlobalPrivacyControlEnabled(): boolean {
  if (typeof navigator === "undefined") return false;
  return Boolean((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl);
}

export function readStoredConsent(): StoredConsent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredConsent> & { level?: string };
    if (!parsed || typeof parsed !== "object") return null;
    const level =
      parsed.level === "all" || parsed.level === "essential" || parsed.level === "custom"
        ? parsed.level
        : "essential";
    const ads =
      typeof parsed.ads === "boolean" ? parsed.ads : level === "all";
    const analytics =
      typeof parsed.analytics === "boolean" ? parsed.analytics : level === "all";
    return {
      level,
      ads,
      analytics,
      gpcApplied: Boolean(parsed.gpcApplied),
      acceptedAt: typeof parsed.acceptedAt === "string" ? parsed.acceptedAt : "",
    };
  } catch {
    return null;
  }
}

export function pushGtagConsentUpdate(prefs: { ads: boolean; analytics: boolean }) {
  if (typeof window === "undefined") return;
  const w = window as Window & {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  };
  const gpc = isGlobalPrivacyControlEnabled();
  const adState = prefs.ads && !gpc ? "granted" : "denied";
  const analyticsState = prefs.analytics && !gpc ? "granted" : "denied";
  const payload = {
    ad_storage: adState,
    ad_user_data: adState,
    ad_personalization: adState,
    analytics_storage: analyticsState,
  };
  try {
    if (typeof w.gtag === "function") {
      w.gtag("consent", "update", payload);
    } else {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push(["consent", "update", payload]);
    }
  } catch {
    /* ignore */
  }
}
