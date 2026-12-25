import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/accessControl";
import {
  resolveServerPrincipal,
  type AdminAuthOptions,
  type AdminAuthResult,
} from "@/lib/adminAuth";
import { requireSignedInFirebaseUser } from "@/lib/assistantAuth";
import type { AssistantDataStore } from "@/lib/assistantEntitlement";
import {
  FirestorePersistenceError,
  FirestoreRestAssistantStore,
} from "@/lib/assistantFirestoreRest";
import {
  FREE_USER_DAILY_MESSAGE_LIMIT,
  type AiAccessStatusResponse,
} from "@/lib/aiAssistantsContracts";

export interface AiAccessHandlerDeps extends AdminAuthOptions {
  verifyAdmin?: (req: Request) => Promise<AdminAuthResult>;
  store?: AssistantDataStore;
  firestoreFetchImpl?: typeof fetch;
}

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
};

/**
 * Server-side fail-closed access gate for /asystenci-ai.
 * - Preserves Phase 18 admin_preview verification via RS256 Firebase ID Token + ADMIN_UIDS/ADMIN_EMAILS.
 * - In Phase 20, also checks `assistant_access/{uid}` for authenticated non-admin Firebase users:
 *   - `active` -> 200 `{ ok: true, access: "user_active", accessStatus: "active" }`
 *   - `suspended` / `revoked` / `not_granted` -> 403 `{ ok: false, access: "locked", accessStatus }`
 * - Never exposes secrets, never hardcodes owner emails, never trusts client-supplied roles/UIDs.
 */
export async function handleAiAssistantsAccessGet(
  req: Request,
  deps: AiAccessHandlerDeps = {}
): Promise<NextResponse<AiAccessStatusResponse>> {
  const env = deps.env ?? process.env;

  // Backward-compatible path when callers inject a custom verifyAdmin stub (e.g. Phase 18 tests)
  if (deps.verifyAdmin) {
    const auth = await deps.verifyAdmin(req);
    if (!auth.ok) {
      const access = auth.status === 503 ? "unconfigured" : "locked";
      return NextResponse.json(
        {
          ok: false,
          access,
          accessStatus: "not_granted",
          error: auth.error,
        },
        { status: auth.status, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        access: "admin_preview",
        accessStatus: "active",
        mode: "preview",
        uid: auth.admin.uid,
        isAdmin: true,
        matchedBy: auth.admin.matchedBy,
        providersConfigured: {
          gemini: Boolean(env.GEMINI_API_KEY?.trim() || env.GEMINI_API_KEY_PRIMARY?.trim()),
          groq: Boolean(env.GROQ_API_KEY?.trim() || env.GROQ_API_KEY_PRIMARY?.trim()),
          openrouter: Boolean(env.OPENROUTER_API_KEY?.trim()),
          cloudflareAi: Boolean(
            env.CLOUDFLARE_AI_API_TOKEN?.trim() || env.CLOUDFLARE_API_TOKEN?.trim()
          ),
        },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  // Standard Phase 20 path: verify Firebase RS256 ID Token for any signed-in user or admin
  const userAuth = await requireSignedInFirebaseUser(req, {
    env,
    nowMs: deps.nowMs,
    fetchImpl: deps.fetchImpl,
    jwksOverride: deps.jwksOverride,
  });

  if (!userAuth.ok) {
    // Preserve exact 503 unconfigured semantics when server Firebase project/admin config is absent
    if (userAuth.status === 503) {
      return NextResponse.json(
        {
          ok: false,
          access: "unconfigured",
          error: userAuth.error,
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        access: "locked",
        accessStatus: "not_granted",
        error: userAuth.error,
      },
      { status: userAuth.status, headers: NO_STORE_HEADERS }
    );
  }

  // Resolve unified RBAC role/revocation once reusing the verified Firebase claims
  const principalRes = await resolveServerPrincipal(req, {
    env,
    nowMs: deps.nowMs,
    fetchImpl: deps.fetchImpl,
    jwksOverride: deps.jwksOverride,
    accessStore: deps.accessStore,
    verifiedUser: userAuth.user,
  });

  if (principalRes.ok && hasPermission(principalRes.principal.role, "assistant_access")) {
    return NextResponse.json(
      {
        ok: true,
        access: "admin_preview",
        accessStatus: "active",
        mode: "preview",
        uid: principalRes.principal.uid,
        isAdmin: true,
        matchedBy: principalRes.principal.matchedBy.includes("email") ? "email" : "uid",
        providersConfigured: {
          gemini: Boolean(env.GEMINI_API_KEY?.trim() || env.GEMINI_API_KEY_PRIMARY?.trim()),
          groq: Boolean(env.GROQ_API_KEY?.trim() || env.GROQ_API_KEY_PRIMARY?.trim()),
          openrouter: Boolean(env.OPENROUTER_API_KEY?.trim()),
          cloudflareAi: Boolean(
            env.CLOUDFLARE_AI_API_TOKEN?.trim() || env.CLOUDFLARE_API_TOKEN?.trim()
          ),
        },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  if (!principalRes.ok) {
    if (
      principalRes.code === "ACCOUNT_SUSPENDED" ||
      principalRes.code === "INVITE_REVOKED" ||
      principalRes.code === "INVITE_EXPIRED"
    ) {
      return NextResponse.json(
        {
          ok: false,
          access: "locked",
          accessStatus:
            principalRes.code === "ACCOUNT_SUSPENDED"
              ? "suspended"
              : principalRes.code === "INVITE_REVOKED"
                ? "revoked"
                : "not_granted",
          uid: userAuth.user.uid,
          isAdmin: false,
          error: principalRes.error,
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  }

  // Non-admin verified Firebase user: preserve explicit suspended/revoked blocks,
  // grant unlimited access to invited/active RBAC users, and automatically grant
  // free self-serve access (1 assistant, 25 daily AI replies) to everyone else.
  const store: AssistantDataStore =
    deps.store ??
    new FirestoreRestAssistantStore({
      projectId: userAuth.projectId,
      idToken: userAuth.token,
      fetchImpl: deps.firestoreFetchImpl ?? deps.fetchImpl,
    });

  try {
    const [accessRec, profileRec] = await Promise.all([
      store.getAccess(userAuth.user.uid),
      store.getProfile(userAuth.user.uid).catch(() => null),
    ]);

    const explicitStatus = accessRec?.status ?? "not_granted";

    if (explicitStatus === "suspended" || explicitStatus === "revoked") {
      const errorMsg =
        explicitStatus === "suspended"
          ? "Dostęp do modułu Asystenci AI jest tymczasowo zawieszony. Dane Twojego profilu pozostają zachowane."
          : "Dostęp do modułu Asystenci AI został cofnięty przez administratora.";

      return NextResponse.json(
        {
          ok: false,
          access: "locked",
          accessStatus: explicitStatus,
          uid: userAuth.user.uid,
          isAdmin: false,
          error: errorMsg,
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const isInvitedUnlimited =
      explicitStatus === "active" ||
      (principalRes.ok &&
        (principalRes.principal.role === "ASSISTANT_USER" ||
          principalRes.principal.role === "AI_MANAGER"));

    return NextResponse.json(
      {
        ok: true,
        access: "user_active",
        accessStatus: "active",
        mode: "studio",
        planTier: isInvitedUnlimited ? "invited_unlimited" : "free_25_daily",
        dailyMessageLimit: isInvitedUnlimited ? null : FREE_USER_DAILY_MESSAGE_LIMIT,
        uid: userAuth.user.uid,
        isAdmin: false,
        entitlementConsumed: Boolean(accessRec?.entitlementConsumed || profileRec),
        hasAssistant: Boolean(profileRec),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    const isRulesPending =
      err instanceof FirestorePersistenceError && err.code === "FIRESTORE_RULES_PENDING";
    if (isRulesPending) {
      return NextResponse.json(
        {
          ok: true,
          access: "user_active",
          accessStatus: "active",
          mode: "studio",
          planTier: "free_25_daily",
          dailyMessageLimit: FREE_USER_DAILY_MESSAGE_LIMIT,
          uid: userAuth.user.uid,
          isAdmin: false,
          entitlementConsumed: false,
          hasAssistant: false,
          firestoreRulesPending: true,
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        access: "locked",
        accessStatus: "not_granted",
        uid: userAuth.user.uid,
        isAdmin: false,
        error: "Nie udało się zweryfikować statusu dostępu w bazie danych.",
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }
}
