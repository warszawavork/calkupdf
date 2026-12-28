/**
 * Fail-closed server-side authorization for the closed NORVIL company configurator.
 *
 * Strictly permits ONLY:
 * 1. Verified Google account `norvil.ndm.pl@gmail.com` (role: "norvil_company")
 * 2. Verified Owner Admin account configured on server (role: "owner_admin", e.g. warszawa.vork@gmail.com)
 *
 * Every other account or unauthenticated request receives HTTP 401/403 with zero data leakage.
 */

import {
  extractBearerToken,
  parseAdminAllowlist,
  verifyFirebaseIdToken,
  type AdminAuthOptions,
} from "../adminAuth";
import { normalizeEmailAddress } from "../accessControl";
import { FirestoreRestDocumentClient } from "../assistantFirestoreRest";
import {
  DEFAULT_OFFER_DESIGN,
  sanitizeOfferDesign,
  type ConfiguratorOfferDesign,
} from "../offerDesignConfig";
import {
  mergeConfiguratorOfferStyle,
  sanitizeOfferOverrides,
  type ConfiguratorOfferOverrides,
} from "../configuratorOfferAdapter";
import type { OfferStyle } from "@/types/offer";
import { sanitizeNorvilPricingRates } from "./norvilEngine";
import {
  NORVIL_COMPANY_ALLOWED_EMAILS,
  NORVIL_SERVER_COMPANY_DATA,
  NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES,
  NORVIL_SERVER_DEFAULT_PRICING_RATES,
  NORVIL_SERVER_HOUSE_MODELS,
  NORVIL_SERVER_LOGO_DATA_URL,
} from "./norvilServerData";
import type { NorvilBootstrapPayload, NorvilPricingRates } from "./norvilTypes";

const NORVIL_FIRESTORE_DOC_ID = "norvil-domy-modulowe";

interface FirestoreNorvilConfigDoc {
  active?: boolean;
  allowedEmails?: string[];
  norvilRatesOverride?: Partial<NorvilPricingRates>;
  norvilDesignOverride?: Partial<ConfiguratorOfferDesign>;
  norvilOfferStyle?: Partial<OfferStyle>;
  norvilOfferOverrides?: ConfiguratorOfferOverrides;
}

function jsonNoStore(body: unknown, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      "CDN-Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      ...extraHeaders,
    },
  });
}

function parseNorvilAllowedEmails(env?: Record<string, string | undefined>): Set<string> {
  const out = new Set<string>();
  for (const email of NORVIL_COMPANY_ALLOWED_EMAILS) {
    const norm = normalizeEmailAddress(email);
    if (norm) out.add(norm);
  }
  const extraRaw = env?.NORVIL_ALLOWED_EMAILS ?? process.env.NORVIL_ALLOWED_EMAILS ?? "";
  for (const part of extraRaw.split(",")) {
    const norm = normalizeEmailAddress(part);
    if (norm) out.add(norm);
  }
  return out;
}

export async function handleNorvilBootstrapGet(
  req: Request,
  options?: AdminAuthOptions
): Promise<Response> {
  const token = extractBearerToken(req);
  if (!token) {
    return jsonNoStore(
      {
        ok: false,
        authorized: false,
        code: "MISSING_TOKEN",
        error: "Wymagane logowanie uprawnionym kontem Google firmy NORVIL.",
      },
      401
    );
  }

  const allowlist = parseAdminAllowlist(options?.env);
  if (!allowlist.projectId) {
    return jsonNoStore(
      {
        ok: false,
        authorized: false,
        code: "FIREBASE_PROJECT_MISSING",
        error: "Brak konfiguracji projektu Firebase po stronie serwera.",
      },
      503
    );
  }

  const verified = await verifyFirebaseIdToken(token, allowlist.projectId, {
    nowMs: options?.nowMs,
    fetchImpl: options?.fetchImpl,
    jwksOverride: options?.jwksOverride,
  });

  if (!verified.ok) {
    if (verified.code === "AUTH_SERVICE_UNAVAILABLE") {
      return jsonNoStore(
        {
          ok: false,
          authorized: false,
          code: "AUTH_SERVICE_UNAVAILABLE",
          error: "Usluga weryfikacji konta Google jest chwilowo niedostepna.",
        },
        503
      );
    }
    return jsonNoStore(
      {
        ok: false,
        authorized: false,
        code: verified.detailCode === "EXPIRED" ? "TOKEN_EXPIRED" : "INVALID_TOKEN",
        error: "Sesja Google wygasla lub token jest nieprawidlowy. Zaloguj sie ponownie.",
      },
      401
    );
  }

  if (!verified.claims.emailVerified || !verified.claims.email) {
    return jsonNoStore(
      {
        ok: false,
        authorized: false,
        code: "EMAIL_NOT_VERIFIED",
        error: "To konto Google nie ma zweryfikowanego adresu e-mail.",
      },
      403
    );
  }

  const email = verified.claims.email;
  const norvilEmails = parseNorvilAllowedEmails(options?.env);
  const isHardcodedNorvilUser = norvilEmails.has(email);
  const isOwnerAdmin =
    allowlist.ownerEmails.has(email) ||
    allowlist.emails.has(email) ||
    allowlist.ownerUids.has(verified.claims.uid) ||
    allowlist.uids.has(verified.claims.uid);

  // Check Firestore `private_configurators/norvil-domy-modulowe` using caller's own verified ID Token:
  // 1. Supports Multi-Access (extra advisor emails granted by Admin in "Przypisany dostep").
  // 2. Loads Admin-edited official NORVIL unit prices (`norvilRatesOverride`).
  // Firestore Security Rules strictly enforce `isAdmin() || userEmail() in resource.data.allowedEmails`.
  let firestoreNorvilDoc: FirestoreNorvilConfigDoc | null = null;
  const canQueryFirestore =
    options?.durableSync === true ||
    (options?.durableSync !== false && !options?.jwksOverride);
  if (canQueryFirestore && allowlist.projectId) {
    try {
      const client = new FirestoreRestDocumentClient({
        projectId: allowlist.projectId,
        idToken: token,
        fetchImpl: options?.fetchImpl,
      });
      firestoreNorvilDoc = await client.getDoc<FirestoreNorvilConfigDoc>(
        "private_configurators",
        NORVIL_FIRESTORE_DOC_ID
      );
    } catch {
      /* Firestore rules denied read or doc not yet initialized - fail closed for non-allowlisted users */
      firestoreNorvilDoc = null;
    }
  }

  const isMultiAccessAllowed = Boolean(
    firestoreNorvilDoc &&
      firestoreNorvilDoc.active !== false &&
      Array.isArray(firestoreNorvilDoc.allowedEmails) &&
      firestoreNorvilDoc.allowedEmails.some((e) => normalizeEmailAddress(e) === email)
  );

  // If Admin explicitly created the NORVIL doc and toggled it inactive, block non-admins
  const explicitlyDeactivatedByAdmin =
    Boolean(firestoreNorvilDoc) && firestoreNorvilDoc?.active === false && !isOwnerAdmin;

  const isNorvilUser = !explicitlyDeactivatedByAdmin && (isHardcodedNorvilUser || isMultiAccessAllowed);

  if (!isNorvilUser && !isOwnerAdmin) {
    return jsonNoStore(
      {
        ok: false,
        authorized: false,
        code: "FORBIDDEN",
        error: "To konto Google nie ma dostepu do zamknietego konfiguratora firmowego.",
      },
      403
    );
  }

  const effectiveRates = firestoreNorvilDoc?.norvilRatesOverride
    ? sanitizeNorvilPricingRates(
        firestoreNorvilDoc.norvilRatesOverride,
        NORVIL_SERVER_DEFAULT_PRICING_RATES
      )
    : NORVIL_SERVER_DEFAULT_PRICING_RATES;

  const effectiveDesign = sanitizeOfferDesign(
    firestoreNorvilDoc?.norvilDesignOverride,
    {
      ...DEFAULT_OFFER_DESIGN,
      documentBadge: "KOSZTORYS INWESTORSKI",
      signatureLabel: "Podpis opiekuna oferty NORVIL",
      watermarkText: "NORVIL",
    }
  );

  const effectiveOfferStyle = mergeConfiguratorOfferStyle({
    companyStyle: firestoreNorvilDoc?.norvilOfferStyle,
    legacyDesign: effectiveDesign,
    fallbackLogoUrl: NORVIL_SERVER_LOGO_DATA_URL,
    defaultWatermarkText: "NORVIL",
  });

  const effectiveOfferOverrides = firestoreNorvilDoc?.norvilOfferOverrides
    ? sanitizeOfferOverrides(firestoreNorvilDoc.norvilOfferOverrides)
    : undefined;

  const payload: NorvilBootstrapPayload = {
    authorized: true,
    role: isOwnerAdmin ? "owner_admin" : "norvil_company",
    canEditPricing: isOwnerAdmin,
    userEmail: email,
    companyData: NORVIL_SERVER_COMPANY_DATA,
    houseModels: NORVIL_SERVER_HOUSE_MODELS,
    defaultPricingRates: effectiveRates,
    defaultItemVatRates: NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES,
    offerDesign: effectiveDesign,
    offerStyle: effectiveOfferStyle,
    ...(effectiveOfferOverrides && Object.keys(effectiveOfferOverrides).length > 0
      ? { offerOverrides: effectiveOfferOverrides }
      : {}),
    logoDataUrl: NORVIL_SERVER_LOGO_DATA_URL,
  };

  return jsonNoStore(payload, 200);
}

export function handleNorvilMethodNotAllowed(allowed = "GET"): Response {
  return jsonNoStore(
    { ok: false, code: "METHOD_NOT_ALLOWED", error: "Niedozwolona metoda HTTP." },
    405,
    { Allow: allowed }
  );
}
